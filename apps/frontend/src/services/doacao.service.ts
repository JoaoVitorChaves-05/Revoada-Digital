import { api } from './api';

export interface DoacaoInput {
  donorName: string;
  donorEmail: string;
  amount: string;
}

class DoacaoService {
  async criarCheckout(input: DoacaoInput): Promise<{ checkoutUrl: string }> {
    const response = await api.post('/payments/donations', input);
    return response.data as { checkoutUrl: string };
  }
}

export const doacaoService = new DoacaoService();
