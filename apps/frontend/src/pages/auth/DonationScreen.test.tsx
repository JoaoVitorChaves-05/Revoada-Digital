import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { doacaoService } from '../../services/doacao.service';
import { DonationScreen } from './DonationScreen';

vi.mock('../../services/doacao.service', () => ({
  doacaoService: {
    criarCheckout: vi.fn(),
  },
}));

describe('DonationScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envia os dados do formulário e encaminha ao checkout hospedado', async () => {
    vi.mocked(doacaoService.criarCheckout).mockResolvedValue({
      checkoutUrl: 'https://www.mercadopago.com.br/checkout/test',
    });
    const onCheckout = vi.fn();

    render(<DonationScreen onBack={vi.fn()} onCheckout={onCheckout} />);
    fireEvent.change(screen.getByLabelText('Nome completo'), {
      target: { value: 'Ana Teste' },
    });
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Valor da doação (R$)'), {
      target: { value: '25.50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar para pagamento' }));

    await waitFor(() => {
      expect(doacaoService.criarCheckout).toHaveBeenCalledWith({
        donorName: 'Ana Teste',
        donorEmail: 'ana@example.com',
        amount: '25.50',
      });
    });
    expect(onCheckout).toHaveBeenCalledWith(
      'https://www.mercadopago.com.br/checkout/test',
    );
  });

  it('exibe o erro do backend sem esconder a falha', async () => {
    vi.mocked(doacaoService.criarCheckout).mockRejectedValue(
      new Error('Checkout indisponível.'),
    );

    render(<DonationScreen onBack={vi.fn()} onCheckout={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nome completo'), {
      target: { value: 'Ana Teste' },
    });
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Valor da doação (R$)'), {
      target: { value: '10.00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar para pagamento' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Checkout indisponível.');
  });
});
