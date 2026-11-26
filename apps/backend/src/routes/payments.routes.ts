import { Router } from 'express';
import { createDonation, mercadoPagoWebhook } from '../controllers/payments.controller';

const paymentsRouter = Router();

paymentsRouter.post('/donations', createDonation);
paymentsRouter.post('/webhook/mercado-pago', mercadoPagoWebhook);

export default paymentsRouter;
