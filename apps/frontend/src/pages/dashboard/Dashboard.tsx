import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
// CSS específico da página (layout/espaçamento/responsividade e anéis de foco).
// As cores continuam vindo de `theme` (colors.ts) via estilos inline.
import './Dashboard.css';
import { theme } from '../../utils/colors';
import { sessao } from '../../utils/sessao';
import { buscarAttempts } from '../../utils/attemptsClient';
import { buscarDesempenhoAreas } from '../../utils/desempenhoAreasClient';
import { derivarMetricas } from '../../utils/derivadorMetricas';
import type { MetricasDashboard } from '../../types/dashboard.types';
import type { DesempenhoArea } from '../../types/desempenhoAreas.types';
import { formatarTempoTotalEstudo } from '../../utils/tempoSimulado';
import { Saudacao } from '../../components/dashboard/Saudacao';
import { CardMetrica } from '../../components/dashboard/CardMetrica';
import { GraficoFrequencia } from '../../components/dashboard/GraficoFrequencia';
import { ContinueDeOndeParou } from '../../components/dashboard/ContinueDeOndeParou';
import { BlocoDesempenhoAreas } from '../../components/dashboard/BlocoDesempenhoAreas';
import { BlocoDisciplinas } from '../../components/dashboard/BlocoDisciplinas';
import { BlocoRadar } from '../../components/dashboard/BlocoRadar';
import { RodapeInstitucional } from '../../components/dashboard/RodapeInstitucional';
import { Placeholder } from '../../components/dashboard/Placeholder';
import { HeaderApp } from '../../components/HeaderApp';

/**
 * Dashboard do Aluno ("Início"), página rica com `fetch` espelhando o padrão de
 * `PainelDesempenho.page.tsx` (R3). A página orquestra as consultas do aluno
 * e deriva métricas de tentativas com funções puras do Derivador_Metricas.
 * Ela escolhe entre os estados de UI carregamento/erro/vazio/sucesso (R3.2–R3.5)
 * e distribui as métricas e os dados por área aos blocos de apresentação.
 */

export interface DashboardPageProps {
  /** Aciona a navegação para o painel de estatísticas/desempenho (R12.4). */
  onVerEstatisticas: () => void;
  /** Navegação do bloco de disciplinas (clique no card). */
  onNavigate?: (destino: string) => void;
  /** Gera um simulado filtrado pela área selecionada no bloco de disciplinas. */
  onEstudar?: (area: string) => void;
  /** Abre a geração automática sem filtros de área. */
  onMontarSimulado?: () => void;
  onContinueAttempt?: (attemptId: string) => void;
  onVerHistoricoQuestoes?: () => void;
  onVerSimuladosEmAndamento?: () => void;
  /** Navegação do bloco de disciplinas (clique no card "ver disciplinas"). */
  onVerDisciplinas?: () => void;
  /** Atalho "Revisão recomendada": abre a geração já em modo questões erradas. */
  onRevisarErradas?: () => void;
  /** Navegação ao clicar em "Estudar" em uma disciplina do bloco. */
  onEstudarDisciplina?: (disciplina: string) => void;
}



const statusStyle: CSSProperties = {
  color: theme.text.subtitle,
  fontSize: 16,
  lineHeight: 1.5,
};

const erroStyle: CSSProperties = {
  color: '#b91c1c',
  fontWeight: 600,
};

const botaoStyle: CSSProperties = {
  marginTop: 12,
  background: theme.accent.primary,
  color: theme.background.card,
  border: 'none',
  padding: '10px 16px',
  borderRadius: 8,
  cursor: 'pointer',
  fontSize: 14,
};

const vazioStyle: CSSProperties = {
  color: theme.text.subtitle,
  fontSize: 16,
  lineHeight: 1.5,
  margin: '0 0 1rem',
};

const metricasGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '1rem',
};

const colunasStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1rem',
};

function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-700">
      <HeaderApp />
      <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-10 lg:px-[6%]">
        {children}
      </main>
    </div>
  );
}

export function Dashboard({
  onVerEstatisticas,
  onNavigate,
  onEstudar,
  onMontarSimulado,
  onVerDisciplinas,
  onRevisarErradas,
  onEstudarDisciplina,
  onVerHistoricoQuestoes,
  onVerSimuladosEmAndamento,
  onContinueAttempt,
}: DashboardPageProps) {
  const [metricas, setMetricas] = useState<MetricasDashboard | null>(null);
  const [areas, setAreas] = useState<DesempenhoArea[] | null>(null);
  const [areasLoading, setAreasLoading] = useState(true);
  const [areasError, setAreasError] = useState(false);
  const [areasReloadKey, setAreasReloadKey] = useState(0);
  const [totalTentativas, setTotalTentativas] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  function carregar() {
    const userId = sessao.getUserId();
    void buscarAttempts(userId, sessao.getAuthToken())
      .then((attempts) => {
      setTotalTentativas(attempts.length);
      setMetricas(derivarMetricas(attempts, new Date()));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Erro inesperado.');
      })
      .finally(() => {
        setLoading(false);
      });
  }

  function recarregar() {
    setLoading(true);
    setError(null);
    carregar();
  }

  useEffect(() => {
    carregar();
  }, []);

  useEffect(() => {
    let ativo = true;
    buscarDesempenhoAreas(sessao.getUserId(), sessao.getAuthToken())
      .then((dados) => {
        if (ativo) setAreas(dados);
      })
      .catch(() => {
        if (ativo) setAreasError(true);
      })
      .finally(() => {
        if (ativo) setAreasLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [areasReloadKey]);

  function recarregarAreas() {
    setAreas(null);
    setAreasError(false);
    setAreasLoading(true);
    setAreasReloadKey((key) => key + 1);
  }

  if (loading) {
    return (
      <DashboardLayout>
        <p className="dashboard__status" style={statusStyle} role="status" aria-live="polite">
          Carregando seu painel...
        </p>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <p className="dashboard__erro" style={erroStyle} role="alert">
          Erro: {error}
        </p>
        <button type="button" className="dashboard__botao" style={botaoStyle} onClick={recarregar}>
          Tentar novamente
        </button>
      </DashboardLayout>
    );
  }

  // A partir daqui `metricas` está sempre definido (sem erro e sem loading).
  const m = metricas as MetricasDashboard;
  const estadoVazio = totalTentativas === 0;

  // Valor da taxa de acerto: null => Estado_Vazio (R6.3) representado por Placeholder.
  const valorTaxaAcerto =
    m.taxaAcerto === null ? (
      <Placeholder descricaoAcessivel="Taxa de acerto estará disponível após o primeiro simulado." />
    ) : (
      `${Math.round(m.taxaAcerto)}%`
    );

  return (
    <DashboardLayout>
      <Saudacao nome={sessao.getNomeAluno()} agora={new Date()} />

      {estadoVazio ? (
        <section className="dashboard__vazio" aria-label="Comece seu primeiro simulado">
          <p className="dashboard__vazio-texto" style={vazioStyle}>
            Você ainda não tem tentativas registradas. Faça seu primeiro simulado
            para começar a acompanhar suas métricas de estudo. Enquanto isso, seus
            números aparecem zerados aqui.
          </p>
        </section>
      ) : null}

      <section className="dashboard__metricas" aria-label="Métricas de estudo" style={{ marginTop: '1.5rem' }}>
        <div style={metricasGridStyle}>
          <CardMetrica titulo="Questões resolvidas" valor={m.questoesResolvidas} />
          <CardMetrica titulo="Taxa de acerto" valor={valorTaxaAcerto} />
          <CardMetrica
            titulo="Tempo de estudo"
            valor={formatarTempoTotalEstudo(m.tempoTotalSimuladosSegundos)}
          />
          <CardMetrica
            titulo="Sequência atual"
            valor={`${m.streakDias} ${m.streakDias === 1 ? 'dia' : 'dias'}`}
            variacao={
              <Placeholder
                rotulo="aproximada"
                descricaoAcessivel="Medida aproximada; o recorde de sequência estará disponível em breve."
              />
            }
          />
        </div>
      </section>

      <section
        className="dashboard__frequencia"
        aria-label="Frequência de estudos dos últimos 7 dias"
        style={{ marginTop: '1.5rem' }}
      >
        <GraficoFrequencia dias={m.frequencia7Dias} diasComEstudo={m.diasComEstudo} />
      </section>

      <div className="dashboard__blocos" style={{ ...colunasStyle, marginTop: '1.5rem' }}>
        <ContinueDeOndeParou
          userId={onContinueAttempt ? sessao.getUserId() : undefined}
          onContinue={onContinueAttempt}
        />
        <BlocoDesempenhoAreas
          areas={areas}
          loading={areasLoading}
          error={areasError}
          onRetry={recarregarAreas}
          onVerEstatisticas={onVerEstatisticas}
        />
        <BlocoDisciplinas
          areas={areas}
          loading={areasLoading}
          error={areasError}
          onRetry={recarregarAreas}
          onVerDisciplinas={onVerDisciplinas ?? (() => onNavigate?.('disciplinas'))}
          onEstudar={onEstudar ?? onEstudarDisciplina}
        />
        <BlocoRadar
          onRevisarErradas={onRevisarErradas}
          onMontarSimulado={onMontarSimulado}
          onVerHistoricoQuestoes={onVerHistoricoQuestoes}
          onVerSimuladosEmAndamento={onVerSimuladosEmAndamento}
        />
      </div>

      <RodapeInstitucional />
    </DashboardLayout>
  );
}
