import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { PaymentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { DonationInput } from '../schemas/donation.schema';

type MercadoPagoWebhook = {
	action?: string;
	type?: string;
	id?: string | number;
	data?: { id?: string | number };
};

type MercadoPagoPayment = {
	id?: number | string;
	status?: string;
	status_detail?: string;
	transaction_amount?: number;
	currency_id?: string;
	external_reference?: string;
};

type MercadoPagoPreference = {
	id?: string;
	init_point?: string;
	sandbox_init_point?: string;
};

function parseHeader(header: string | undefined, name: 'ts' | 'v1') {
	if (!header) return undefined;
	const item = header
		.split(',')
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${name}=`));
	return item?.slice(name.length + 1);
}

function verifySignature(
	signatureHeader: string | undefined,
	requestId: string | undefined,
	dataId: string,
	secret: string,
) {
	const timestamp = parseHeader(signatureHeader, 'ts');
	const signature = parseHeader(signatureHeader, 'v1');
	if (!timestamp || !signature || !requestId) return false;

	const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
	const expected = createHmac('sha256', secret).update(manifest).digest('hex');
	const expectedBuffer = Buffer.from(expected);
	const signatureBuffer = Buffer.from(signature);

	return (
		expectedBuffer.length === signatureBuffer.length &&
		timingSafeEqual(expectedBuffer, signatureBuffer)
	);
}

function mapStatus(status?: string): PaymentStatus {
	switch (status) {
		case 'approved':
			return PaymentStatus.APPROVED;
		case 'refunded':
		case 'charged_back':
			return PaymentStatus.REFUNDED;
		case 'rejected':
		case 'cancelled':
			return PaymentStatus.FAILED;
		default:
			return PaymentStatus.PENDING;
	}
}

function isMercadoPagoCheckoutUrl(value: string) {
	try {
		const url = new URL(value);
		return (
			url.protocol === 'https:' &&
			['mercadopago.com', 'mercadopago.com.br'].some(
				(domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`),
			)
		);
	} catch {
		return false;
	}
}

function buildBackUrls(frontendUrl: string) {
	try {
		const url = new URL(frontendUrl);
		const localHosts = ['localhost', '127.0.0.1', '::1', '[::1]'];
		if (url.protocol !== 'https:' || localHosts.includes(url.hostname)) {
			return undefined;
		}

		const returnUrl = url.toString().replace(/\/+$/, '');
		return {
			success: returnUrl,
			pending: returnUrl,
			failure: returnUrl,
		};
	} catch {
		return undefined;
	}
}

export class PaymentService {
	async createDonation(input: DonationInput) {
		const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
		if (!accessToken) throw new Error('MERCADO_PAGO_ACCESS_TOKEN não configurado');

		const externalReference = randomUUID();
		const donation = await prisma.payment.create({
			data: {
				externalId: null,
				status: PaymentStatus.PENDING,
				amount: input.amount,
				currency: 'BRL',
				externalReference,
				donorName: input.donorName,
				donorEmail: input.donorEmail,
			},
		});

		try {
			const frontendUrl = (
				process.env.FRONTEND_URL ?? 'http://localhost:5173'
			).replace(/\/+$/, '');
			const backUrls = buildBackUrls(frontendUrl);
			const notificationUrl = process.env.MERCADO_PAGO_WEBHOOK_URL?.trim();
			const response = await fetch(
				'https://api.mercadopago.com/checkout/preferences',
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${accessToken}`,
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						items: [{
							id: donation.id,
							title: 'Doação para Revoada Digital',
							quantity: 1,
							unit_price: input.amount,
							currency_id: 'BRL',
						}],
						payer: {
							name: input.donorName,
							email: input.donorEmail,
						},
						external_reference: externalReference,
						...(backUrls
							? { back_urls: backUrls, auto_return: 'approved' }
							: {}),
						...(notificationUrl ? { notification_url: notificationUrl } : {}),
					}),
				},
			);
			if (!response.ok) {
				throw new Error(`Mercado Pago retornou ${response.status}`);
			}

			const preference = await response.json() as MercadoPagoPreference;
			const checkoutUrl = preference.init_point ?? preference.sandbox_init_point;
			if (
				!preference.id ||
				!checkoutUrl ||
				!isMercadoPagoCheckoutUrl(checkoutUrl)
			) {
				throw new Error('Resposta inválida do Mercado Pago');
			}

			await prisma.payment.update({
				where: { id: donation.id },
				data: { preferenceId: preference.id },
			});
			return { checkoutUrl };
		} catch (error) {
			await prisma.payment.update({
				where: { id: donation.id },
				data: {
					status: PaymentStatus.FAILED,
					providerStatus: 'preference_creation_failed',
				},
			});
			throw error;
		}
	}

	async processMercadoPagoWebhook(
		body: MercadoPagoWebhook,
		requestId?: string,
		signatureHeader?: string,
	) {
		const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
		if (!secret) throw new Error('Webhook não configurado');

		if (body?.data?.id === undefined || body.data.id === null) return { ignored: true };
		const dataId = String(body.data.id).trim();
		if (!dataId) return { ignored: true };

		if (!verifySignature(signatureHeader, requestId, dataId, secret)) {
			throw new Error('Assinatura inválida');
		}

		const notificationId = body.id === undefined || body.id === null
			? `${body.action ?? body.type ?? 'notification'}:${dataId}`
			: String(body.id);
		const providerEventId = `mercado-pago:${notificationId}`;
		const existingEvent = await prisma.paymentEvent.findUnique({
			where: { providerEventId },
		});
		if (existingEvent) return { ignored: true, reason: 'Evento já processado' };

		const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
		if (!accessToken) throw new Error('MERCADO_PAGO_ACCESS_TOKEN não configurado');

		const response = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
			headers: { Authorization: `Bearer ${accessToken}` },
		});
		if (!response.ok) throw new Error(`Mercado Pago retornou ${response.status}`);

		const payment = await response.json() as MercadoPagoPayment;
		const status = mapStatus(payment.status);
		const paymentData = {
			externalId: dataId,
			status,
			providerStatus: payment.status,
			amount: payment.transaction_amount,
			currency: payment.currency_id ?? 'BRL',
			externalReference: payment.external_reference,
		};
		const pendingDonation = payment.external_reference
			? await prisma.payment.findFirst({
				where: {
					externalReference: payment.external_reference,
					externalId: null,
				},
			})
			: null;

		const savedPayment = pendingDonation
			? await prisma.payment.update({
				where: { id: pendingDonation.id },
				data: paymentData,
			})
			: await prisma.payment.upsert({
				where: { externalId: dataId },
				create: paymentData,
				update: paymentData,
			});

		await prisma.paymentEvent.create({
			data: {
				paymentId: savedPayment.id,
				providerEventId,
				action: body.action ?? body.type,
				payload: body as object,
			},
		});

		return { processed: true, status };
	}
}

export const paymentService = new PaymentService();
