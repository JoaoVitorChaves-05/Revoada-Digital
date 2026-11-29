import type { CSSProperties } from 'react';
import { theme } from '../../utils/colors';

export interface BlocoRadarProps {
  onMontarSimulado?: () => void;
  onVerHistoricoQuestoes?: () => void;
  onVerSimuladosEmAndamento?: () => void;
}

const secaoStyle: CSSProperties = {
  backgroundColor: theme.background.card,
  border: `1px solid ${theme.border.card}`,
  borderRadius: 8,
  boxShadow: theme.shadow.card,
  padding: '1rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
};

const tituloStyle: CSSProperties = {
  margin: '0 0 0.25rem',
  fontSize: '1rem',
  fontWeight: 600,
  color: theme.text.title,
};

const acoesStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.75rem',
};

const botaoStyle: CSSProperties = {
  alignSelf: 'flex-start',
  padding: '0.5rem 1rem',
  borderRadius: 6,
  border: `1px solid ${theme.accent.primary}`,
  backgroundColor: theme.accent.primary,
  color: theme.background.card,
  fontWeight: 600,
  cursor: 'pointer',
};

const botaoHistoricoStyle: CSSProperties = {
  ...botaoStyle,
  border: `1px solid ${theme.accent.primary}`,
  backgroundColor: theme.background.card,
  color: theme.accent.primary,
};

export function BlocoRadar({
  onMontarSimulado,
  onVerHistoricoQuestoes,
  onVerSimuladosEmAndamento,
}: BlocoRadarProps) {
  return (
    <section className="bloco-radar" aria-label="No seu radar" style={secaoStyle}>
      <h2 style={tituloStyle}>No seu radar</h2>

      <div className="bloco-radar__acoes" style={acoesStyle}>
        <button
          type="button"
          className="bloco-radar__historico-questoes"
          style={botaoHistoricoStyle}
          onClick={onVerHistoricoQuestoes}
        >
          Histórico de Simulados
        </button>
        <button
          type="button"
          className="bloco-radar__simulados-em-andamento"
          style={botaoHistoricoStyle}
          onClick={onVerSimuladosEmAndamento}
        >
          Simulados em andamento
        </button>
        <button
          type="button"
          className="bloco-radar__montar-simulado"
          style={botaoStyle}
          onClick={onMontarSimulado}
        >
          Montar meu simulado
        </button>
      </div>
    </section>
  );
}
