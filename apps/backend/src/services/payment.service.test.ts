import { createHmac } from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../lib/prisma';
import { PaymentService } from './payment.service';

vi.mock('../lib/prisma', () => ({
	prisma: {
		paymentEvent: {
			findUnique: vi.fn(),
			create: vi.fn(),
		},
		payment: {
			create: vi.fn(),
			findFirst: vi.fn(),
			update: vi.fn(),
			upsert: vi.fn(),
		},
	},
}));

describe('PaymentService - Mercado Pago webhook', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		process.env.MERCADO_PAGO_WEBHOOK_SECRET = 'test-secret';
		process.env.MERCADO_PAGO_ACCESS_TOKEN = 'test-token';
		process.env.FRONTEND_URL = 'http://localhost:5173';
	});

	function signature(paymentId: string, requestId: string, timestamp: string) {
		const manifest = `id:${paymentId};request-id:${requestId};ts:${timestamp};`;
		const v1 = createHmac('sha256', 'test-secret').update(manifest).digest('hex');
		return `ts=${timestamp},v1=${v1}`;
	}

	it('consulta e confirma um pagamento aprovado', async () => {
		vi.mocked(prisma.paymentEvent.findUnique).mockResolvedValue(null);
		vi.mocked(prisma.payment.findFirst).mockResolvedValue(null);
		vi.mocked(prisma.payment.upsert).mockResolvedValue({
			id: 'payment-db-1',
		} as never);
		vi.mocked(prisma.paymentEvent.create).mockResolvedValue({ id: 'event-1' } as never);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({
				id: 123,
				status: 'approved',
				transaction_amount: 49.9,
				currency_id: 'BRL',
				external_reference: 'redemption-1',
			}),
		}));

		const timestamp = '1700000000';
		const requestId = 'request-1';
		const result = await new PaymentService().processMercadoPagoWebhook(
			{ action: 'payment.updated', data: { id: 123 } },
			requestId,
			signature('123', requestId, timestamp),
		);

		expect(result).toEqual({ processed: true, status: 'APPROVED' });
		expect(prisma.payment.upsert).toHaveBeenCalledWith(expect.objectContaining({
			where: { externalId: '123' },
			create: expect.objectContaining({
				status: 'APPROVED',
				providerStatus: 'approved',
				externalReference: 'redemption-1',
			}),
		}));
	});

	it('registra os dados do doador e cria um checkout hospedado', async () => {
		vi.mocked(prisma.payment.create).mockResolvedValue({
			id: 'donation-1',
		} as never);
		vi.mocked(prisma.payment.update).mockResolvedValue({
			id: 'donation-1',
		} as never);
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 201,
			json: async () => ({
				id: 'preference-1',
				init_point: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=preference-1',
			}),
		});
		vi.stubGlobal('fetch', fetchMock);

		const result = await new PaymentService().createDonation({
			donorName: 'Ana Teste',
			donorEmail: 'ana@example.com',
			amount: 25.5,
		});

		expect(result.checkoutUrl).toContain('mercadopago.com.br');
		expect(prisma.payment.create).toHaveBeenCalledWith({
			data: expect.objectContaining({
				externalId: null,
				status: 'PENDING',
				amount: 25.5,
				currency: 'BRL',
				donorName: 'Ana Teste',
				donorEmail: 'ana@example.com',
			}),
		});
		const preferenceRequest = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
		expect(preferenceRequest).toEqual(expect.objectContaining({
			items: [expect.objectContaining({ unit_price: 25.5, currency_id: 'BRL' })],
			payer: { name: 'Ana Teste', email: 'ana@example.com' },
		}));
		expect(preferenceRequest).not.toHaveProperty('back_urls');
		expect(preferenceRequest).not.toHaveProperty('auto_return');
		expect(prisma.payment.update).toHaveBeenCalledWith({
			where: { id: 'donation-1' },
			data: { preferenceId: 'preference-1' },
		});
	});

	it('configura retorno automático apenas com URL pública HTTPS', async () => {
		process.env.FRONTEND_URL = 'https://revoada.example';
		vi.mocked(prisma.payment.create).mockResolvedValue({
			id: 'donation-2',
		} as never);
		vi.mocked(prisma.payment.update).mockResolvedValue({
			id: 'donation-2',
		} as never);
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 201,
			json: async () => ({
				id: 'preference-2',
				init_point: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=preference-2',
			}),
		});
		vi.stubGlobal('fetch', fetchMock);

		await new PaymentService().createDonation({
			donorName: 'Ana Teste',
			donorEmail: 'ana@example.com',
			amount: 10,
		});

		const preferenceRequest = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
		expect(preferenceRequest.back_urls).toEqual({
			success: 'https://revoada.example',
			pending: 'https://revoada.example',
			failure: 'https://revoada.example',
		});
		expect(preferenceRequest.auto_return).toBe('approved');
	});

	it('vincula o webhook à doação que já foi registrada', async () => {
		vi.mocked(prisma.paymentEvent.findUnique).mockResolvedValue(null);
		vi.mocked(prisma.payment.findFirst).mockResolvedValue({
			id: 'donation-1',
		} as never);
		vi.mocked(prisma.payment.update).mockResolvedValue({
			id: 'donation-1',
		} as never);
		vi.mocked(prisma.paymentEvent.create).mockResolvedValue({ id: 'event-1' } as never);
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({
				id: 'provider-payment-1',
				status: 'approved',
				transaction_amount: 25.5,
				currency_id: 'BRL',
				external_reference: 'donation-reference-1',
			}),
		}));

		const timestamp = '1700000000';
		const requestId = 'request-1';
		await new PaymentService().processMercadoPagoWebhook(
			{ action: 'payment.updated', data: { id: 'provider-payment-1' } },
			requestId,
			signature('provider-payment-1', requestId, timestamp),
		);

		expect(prisma.payment.update).toHaveBeenCalledWith({
			where: { id: 'donation-1' },
			data: expect.objectContaining({
				externalId: 'provider-payment-1',
				externalReference: 'donation-reference-1',
				status: 'APPROVED',
			}),
		});
		expect(prisma.payment.upsert).not.toHaveBeenCalled();
	});

	it('rejeita uma assinatura inválida', async () => {
		await expect(new PaymentService().processMercadoPagoWebhook(
			{ action: 'payment.updated', data: { id: '123' } },
			'request-1',
			'ts=1700000000,v1=assinatura-invalida',
		)).rejects.toThrow('Assinatura inválida');

		expect(prisma.paymentEvent.findUnique).not.toHaveBeenCalled();
	});

	it('não processa novamente um evento já registrado', async () => {
		vi.mocked(prisma.paymentEvent.findUnique).mockResolvedValue({
			id: 'event-existing',
		} as never);

		const timestamp = '1700000000';
		const requestId = 'request-1';
		const result = await new PaymentService().processMercadoPagoWebhook(
			{ action: 'payment.updated', data: { id: '123' } },
			requestId,
			signature('123', requestId, timestamp),
		);

		expect(result).toEqual({ ignored: true, reason: 'Evento já processado' });
		expect(prisma.payment.upsert).not.toHaveBeenCalled();
	});
});
