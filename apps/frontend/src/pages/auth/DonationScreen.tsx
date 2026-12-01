import { useState } from 'react';
import { isAxiosError } from 'axios';
import { doacaoService } from '../../services/doacao.service';
import './DonationScreen.css';

type DonationScreenProps = {
  onBack: () => void;
  onCheckout: (url: string) => void;
};

export function DonationScreen({ onBack, onCheckout }: DonationScreenProps) {
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { checkoutUrl } = await doacaoService.criarCheckout({
        donorName,
        donorEmail,
        amount,
      });
      onCheckout(checkoutUrl);
    } catch (caught: unknown) {
      const message =
        isAxiosError<{ error?: unknown }>(caught) &&
        typeof caught.response?.data?.error === 'string'
          ? caught.response.data.error
          : caught instanceof Error
            ? caught.message
            : 'Não foi possível iniciar o pagamento.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="donation-screen">
      <header className="topbar donation-screen__header">
        <button type="button" className="btn btn-link" onClick={onBack}>
          Voltar
        </button>
        <div className="donation-screen__brand" aria-label="Revoada Digital">
          <span className="text-orange">Revoada</span>{' '}
          <span className="text-blue">Digital</span>
        </div>
      </header>

      <main className="donation-screen__main">
        <section className="donation-card" aria-labelledby="donation-title">
          <p className="donation-card__eyebrow">Apoie a educação</p>
          <h1 id="donation-title">Faça uma doação</h1>
          <p className="donation-card__description">
            Sua contribuição ajuda a manter a Revoada Digital gratuita para
            estudantes. O pagamento será concluído com segurança no Mercado Pago.
          </p>

          <form className="donation-form" onSubmit={handleSubmit}>
            <label htmlFor="donor-name">Nome completo</label>
            <input
              id="donor-name"
              name="donorName"
              type="text"
              autoComplete="name"
              minLength={2}
              maxLength={120}
              required
              value={donorName}
              onChange={(event) => setDonorName(event.target.value)}
            />

            <label htmlFor="donor-email">E-mail</label>
            <input
              id="donor-email"
              name="donorEmail"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={donorEmail}
              onChange={(event) => setDonorEmail(event.target.value)}
            />

            <label htmlFor="donation-amount">Valor da doação (R$)</label>
            <input
              id="donation-amount"
              name="amount"
              type="number"
              min="0.01"
              max="9999999999.99"
              step="0.01"
              inputMode="decimal"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />

            {error && <p className="donation-form__error" role="alert">{error}</p>}

            <button type="submit" className="donation-form__submit" disabled={loading}>
              {loading ? 'Preparando pagamento...' : 'Continuar para pagamento'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
