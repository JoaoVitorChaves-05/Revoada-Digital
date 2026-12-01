import { useEffect, useState } from 'react';
import { sessao } from '../../utils/sessao';
import { buscarAttempts } from '../../utils/attemptsClient';
import { simuladoService } from '../../services/simulado.service';
import type { Attempt } from '../../types/attempts.types';

interface HistoryPageProps {
  onBack?: () => void;
  onContinue?: (attemptId: string) => void;
  onVerGabarito?: (attemptId: string) => void;
}

export function HistoricoSimulados({ onBack, onContinue, onVerGabarito }: HistoryPageProps) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [refazendoId, setRefazendoId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchHistory() {
      setLoading(true);
      setError(null);
      try {
        // Endpoint correto: GET /attempts?userId= (via Cliente_Attempts da feature Dashboard).
        const data = await buscarAttempts(sessao.getUserId(), sessao.getAuthToken());
        setAttempts(data);
      } catch (err: any) {
        setError(err?.message ?? 'Falha ao carregar o histórico.');
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, []);

  const inProgressAttempts = attempts.filter((attempt) => attempt.status === 'IN_PROGRESS');
  const filteredAttempts = attempts.filter((attempt) => {
    if (attempt.status !== 'SUBMITTED') return false;
    if (!attempt.submittedAt) return false;
    const attemptDate = new Date(attempt.submittedAt).getTime();
    const start = startDate ? new Date(startDate + 'T00:00:00').getTime() : 0;
    const end = endDate ? new Date(endDate + 'T23:59:59').getTime() : Infinity;
    return attemptDate >= start && attemptDate <= end;
  });

  async function refazerQuestoesErradas(attempt: Attempt) {
    const questionIds = attempt.answers
      .filter((answer) => answer.isCorrect === false && answer.selectedAlternativeId !== null)
      .map((answer) => answer.questionId);

    if (questionIds.length === 0) return;

    setRefazendoId(attempt.id);
    setError(null);
    try {
      const studentId = await simuladoService.getStudentId(sessao.getUserId());
      if (!studentId) {
        throw new Error('Não foi possível localizar o perfil de estudante.');
      }

      const simulado = await simuladoService.criarSimuladoComQuestoes(
        studentId,
        `Revisão de questões erradas - ${attempt.mockExam?.name ?? 'Simulado'}`,
        questionIds,
      );
      const novaTentativa = await simuladoService.criarTentativa(simulado.id);
      onContinue?.(novaTentativa.id);
    } catch (err: any) {
      setError(
        err?.response?.data?.error
        || err?.message
        || 'Não foi possível criar um simulado com as questões erradas.',
      );
    } finally {
      setRefazendoId(null);
    }
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f9fafb', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '32px' }}>
      <div style={{ width: '100%', maxWidth: '800px', padding: '0 32px', fontFamily: 'sans-serif' }}>
        {onBack && (
          <button onClick={onBack} className="btn-voltar-laranja" style={{ marginBottom: '24px' }}>
            ← Voltar para o painel
          </button>
        )}
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px', color: '#1e3a8a' }}>
          Histórico de questões
        </h1>
        <p style={{ marginTop: '-16px', marginBottom: '24px', color: '#4b5563' }}>
          Escolha um simulado concluído para revisar suas respostas e o gabarito.
        </p>
        {inProgressAttempts.length > 0 && (
          <section aria-label="Simulados em andamento" style={{ marginBottom: '24px' }}>
            <h2 style={{ fontSize: '18px', color: '#1e3a8a', marginBottom: '12px' }}>
              Simulados em andamento
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {inProgressAttempts.map((attempt) => (
                <div key={attempt.id} style={{ padding: '16px', backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontWeight: 'bold', margin: 0 }}>
                    {attempt.mockExam?.name ?? 'Simulado'}
                  </p>
                  {onContinue && (
                    <button
                      type="button"
                      onClick={() => onContinue(attempt.id)}
                      className="btn-voltar-laranja"
                    >
                      Continuar
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', padding: '16px', backgroundColor: '#e5e7eb', borderRadius: '8px', border: 'none' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>Data Inicial</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', backgroundColor: '#ffffff' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>Data Final</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)}
              style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', backgroundColor: '#ffffff' }} />
          </div>
        </div>
        {loading && <p>Carregando histórico...</p>}
        {error && <p style={{ color: 'red' }}>{error}</p>}
        {!loading && !error && filteredAttempts.length === 0 && inProgressAttempts.length === 0 && (
          <p>Nenhum simulado encontrado para este período.</p>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredAttempts.map((attempt) => {
            const possuiQuestoesErradas = attempt.answers.some(
              (answer) => answer.isCorrect === false && answer.selectedAlternativeId !== null,
            );
            return (
              <div key={attempt.id} style={{ padding: '16px', backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <div>
                  <p style={{ fontWeight: 'bold', margin: 0 }}>
                    {attempt.mockExam?.name ?? 'Simulado'} — {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleDateString('pt-BR') : ''}
                  </p>
                  <p style={{ fontSize: '14px', color: '#4b5563', margin: '4px 0 0 0' }}>
                    Acertos: {attempt.correctAnswers ?? 0} / {attempt.totalQuestions ?? 0} · +{attempt.earnedPoints ?? 0} pts
                  </p>
                </div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#15803d' }}>
                  Nota: {attempt.score ?? 0}
                </div>
                {onVerGabarito && (
                  <button
                    type="button"
                    onClick={() => onVerGabarito(attempt.id)}
                    className="btn-voltar-laranja"
                  >
                    Ver gabarito
                  </button>
                )}
                {onContinue && (
                  <button
                    type="button"
                    onClick={() => void refazerQuestoesErradas(attempt)}
                    className="btn-voltar-laranja"
                    disabled={refazendoId !== null || !possuiQuestoesErradas}
                  >
                    {refazendoId === attempt.id
                      ? 'Criando simulado...'
                      : possuiQuestoesErradas
                        ? 'Refazer questões erradas'
                        : 'Sem questões erradas'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const HistoryPage = HistoricoSimulados;