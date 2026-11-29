import type { Request, Response } from 'express';
import { donationSchema } from '../schemas/donation.schema';
import { paymentService } from '../services/payment.service';

export async function createDonation(req: Request, res: Response) {
	const parsed = donationSchema.safeParse(req.body);
	if (!parsed.success) {
		return res.status(400).json({ error: 'Informe nome, e-mail e valor válidos.' });
	}

	try {
		const checkout = await paymentService.createDonation(parsed.data);
		return res.status(201).json(checkout);
	} catch (error) {
		if (error instanceof Error && error.message === 'MERCADO_PAGO_ACCESS_TOKEN não configurado') {
			return res.status(503).json({
				error: 'Checkout não configurado. Defina o token do Mercado Pago no backend.',
			});
		}
		if (
			error instanceof Error &&
			error.message === 'Resposta inválida do Mercado Pago'
		) {
			return res.status(502).json({
				error: 'O Mercado Pago não retornou um link de checkout válido.',
			});
		}
		const providerStatus = error instanceof Error
			? /^Mercado Pago retornou (\d+)$/.exec(error.message)?.[1]
			: undefined;
		if (providerStatus) {
			const status = Number(providerStatus);
			console.error('Erro do Mercado Pago ao criar preferência de doação', { status });
			if (status === 401 || status === 403) {
				return res.status(502).json({
					error: 'O Mercado Pago rejeitou as credenciais de acesso configuradas.',
				});
			}
			if (status === 400) {
				return res.status(502).json({
					error: 'O Mercado Pago rejeitou a solicitação de checkout (HTTP 400). Verifique os dados e a configuração da integração.',
				});
			}
			return res.status(502).json({
				error: `O Mercado Pago não iniciou o checkout (HTTP ${status}).`,
			});
		}

		console.error('Erro ao criar pagamento de doação:', error);
		return res.status(500).json({ error: 'Não foi possível registrar a doação.' });
	}
}

export async function mercadoPagoWebhook(req: Request, res: Response) {
	try {
		await paymentService.processMercadoPagoWebhook(
			req.body,
			req.headers['x-request-id']?.toString(),
			req.headers['x-signature']?.toString(),
		);
		return res.status(200).json({ received: true });
	} catch (error) {
		if (error instanceof Error && error.message === 'Assinatura inválida') {
			return res.status(401).json({ error: 'Assinatura inválida' });
		}
		if (error instanceof Error && error.message === 'Webhook não configurado') {
			return res.status(503).json({ error: 'Webhook não configurado' });
		}
		if (error instanceof Error && error.message === 'MERCADO_PAGO_ACCESS_TOKEN não configurado') {
			return res.status(503).json({ error: 'Access token do Mercado Pago não configurado' });
		}
		if (error instanceof Error && error.message.startsWith('Mercado Pago retornou ')) {
			return res.status(502).json({ error: 'Não foi possível consultar o pagamento no Mercado Pago' });
		}

		console.error('Erro ao processar webhook de pagamento:', error);
		return res.status(500).json({ error: 'Erro ao processar webhook' });
	}
}
