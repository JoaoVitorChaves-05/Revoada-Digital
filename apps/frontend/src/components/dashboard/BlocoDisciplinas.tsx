import type { CSSProperties } from 'react';
import { theme } from '../../utils/colors';
import type { DesempenhoArea } from '../../types/desempenhoAreas.types';

// Bloco "O que vamos estudar hoje?" (R13). Os indicadores são derivados das
// mesmas estatísticas reais por área exibidas no bloco de desempenho.

// As quatro grandes areas do ENEM — lista real/estatica nesta fase (R13.1).
const DISCIPLINAS = [
  'Linguagens',
  'Ciências Humanas',
  'Matemática',
  'Ciências da Natureza',
] as const;

export interface BlocoDisciplinasProps {
  areas: DesempenhoArea[] | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  /** Handler acionado ao estudar uma disciplina; recebe o nome da disciplina. */
  onEstudar?: (disciplina: string) => void;
  /** Handler acionado pelo link "Ver disciplinas". */
  onVerDisciplinas?: () => void;
}

const secaoStyle: CSSProperties = {
  backgroundColor: theme.background.card,
  border: `1px solid ${theme.border.card}`,
  borderRadius: 8,
  boxShadow: theme.shadow.card,
  padding: '1rem',
};

const cabecalhoStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
  marginBottom: '0.75rem',
};

const tituloStyle: CSSProperties = {
  margin: 0,
  fontSize: '1rem',
  fontWeight: 600,
  color: theme.text.title,
};

const listaStyle: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'grid',
  gap: '0.75rem',
};

const cardStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
  border: `1px solid ${theme.border.card}`,
  borderRadius: 8,
  padding: '0.75rem',
  backgroundColor: theme.background.grid,
};

const nomeDisciplinaStyle: CSSProperties = {
  margin: '0 0 0.5rem',
  fontSize: '0.95rem',
  fontWeight: 600,
  color: theme.text.subtitle,
};

const numerosStyle: CSSProperties = {
  display: 'flex',
  gap: '0.75rem',
  fontSize: '0.8rem',
  color: theme.text.subtitle,
};

const botaoEstudarStyle: CSSProperties = {
  flexShrink: 0,
  padding: '0.45rem 0.9rem',
  borderRadius: 6,
  border: `1px solid ${theme.accent.primary}`,
  backgroundColor: theme.accent.primary,
  color: theme.background.card,
  fontWeight: 600,
  cursor: 'pointer',
};

const linkStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: '0.25rem 0.5rem',
  fontSize: '0.85rem',
  fontWeight: 600,
  color: theme.accent.primary,
  textDecoration: 'underline',
  cursor: 'pointer',
};

export function BlocoDisciplinas({
  areas,
  loading,
  error,
  onRetry,
  onEstudar,
  onVerDisciplinas,
}: BlocoDisciplinasProps) {
  return (
    <section className="bloco-disciplinas" aria-label="O que vamos estudar hoje?" style={secaoStyle}>
      <div style={cabecalhoStyle}>
        <h2 style={tituloStyle}>O que vamos estudar hoje?</h2>
        <button
          type="button"
          className="bloco-disciplinas__ver"
          style={linkStyle}
          onClick={onVerDisciplinas}
        >
          Ver disciplinas
        </button>
      </div>

      {loading ? (
        <p role="status">Carregando estatísticas por área...</p>
      ) : error || areas === null ? (
        <div role="alert">
          <p>Não foi possível carregar as estatísticas por área.</p>
          <button type="button" onClick={onRetry}>Tentar novamente</button>
        </div>
      ) : null}

      <ul className="bloco-disciplinas__lista" style={listaStyle}>
        {DISCIPLINAS.map((disciplina) => {
          const area = areas?.find((item) => item.area === disciplina);
          const indisponivel = loading || error || areas === null;
          const temDados =
            !indisponivel &&
            area !== undefined &&
            area.questoesResolvidas > 0;
          const questoes = loading
            ? 'Carregando...'
            : error || areas === null
              ? 'Indisponível'
              : temDados
                ? `${area.questoesResolvidas} questões resolvidas`
                : 'Sem dados';
          const taxaAcerto = loading
            ? 'Carregando...'
            : error || areas === null
              ? 'Indisponível'
              : temDados
                ? `${area.taxaAcerto}% de acerto`
                : 'Taxa de acerto: --';
          return (
            <li key={disciplina} className="bloco-disciplinas__item" style={cardStyle}>
              <div>
                <p style={nomeDisciplinaStyle}>{disciplina}</p>
                <span className="bloco-disciplinas__numeros" style={numerosStyle}>
                  <span>{questoes}</span>
                  <span>{taxaAcerto}</span>
                </span>
              </div>
              <button
                type="button"
                className="bloco-disciplinas__estudar"
                style={botaoEstudarStyle}
                onClick={onEstudar ? () => onEstudar(disciplina) : undefined}
                aria-label={`Estudar ${disciplina}`}
              >
                Estudar
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
