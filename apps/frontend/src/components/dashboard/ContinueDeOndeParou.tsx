import { useEffect, useState, type CSSProperties } from 'react';
import { theme } from '../../utils/colors';
import { simuladoService, type HistoricoItem } from '../../services/simulado.service';

const botaoStyle: CSSProperties = {
  alignSelf: 'flex-start',
  padding: '0.5rem 1rem',
  borderRadius: 6,
  border: 'none',
  backgroundColor: theme.accent.primary,
  color: theme.background.card,
  fontWeight: 600,
  cursor: 'pointer',
};

const secaoStyle: CSSProperties = {
  backgroundColor: theme.background.card,
  border: `1px solid ${theme.border.card}`,
  borderRadius: 8,
  boxShadow: theme.shadow.card,
  padding: '1rem',
};

const tituloStyle: CSSProperties = {
  margin: '0 0 0.75rem',
  fontSize: '1rem',
  fontWeight: 600,
  color: theme.text.title,
};

const corpoStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
};

export function ContinueDeOndeParou({
  userId,
  onContinue,
}: {
  userId?: string;
  onContinue?: (attemptId: string) => void;
}) {
  const [attempt, setAttempt] = useState<HistoricoItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;

    let active = true;

    simuladoService.listarHistorico(userId)
      .then((attempts) => {
        if (active) {
          setAttempt(attempts.find((item) => item.status === 'IN_PROGRESS') ?? null);
        }
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar seu simulado em andamento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <section className="continue-de-onde-parou" aria-label="Continue de onde parou">
      <h2 style={tituloStyle}>Continue de onde parou</h2>
      <div style={secaoStyle}>
        <div style={corpoStyle}>
          {loading && userId && <p>Carregando simulado em andamento...</p>}
          {error && <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>{error}</p>}
          {!userId && <p>Entre na sua conta para ver simulados em andamento.</p>}
          {userId && !loading && !error && !attempt && <p>Nenhum simulado em andamento.</p>}
          {!loading && !error && attempt && (
            <>
              <p style={{ margin: 0, color: theme.text.subtitle }}>
                {attempt.mockExam.name}
              </p>
              {onContinue && (
                <button
                  type="button"
                  className="continue-de-onde-parou__botao"
                  style={botaoStyle}
                  onClick={() => onContinue(attempt.id)}
                >
                  Continuar
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
