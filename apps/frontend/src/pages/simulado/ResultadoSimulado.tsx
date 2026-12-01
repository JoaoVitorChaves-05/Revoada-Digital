import { useEffect, useState } from 'react';
import type { AttemptApi } from '../../services/simulado.service';
import { simuladoService } from '../../services/simulado.service';
import { ResultQuestionCard } from '../../components/ResultQuestionCard';
import { PontosGanhosToast } from '../../components/PontosGanhosToast';
import {
  calcularTempoDecorridoSegundos,
  formatarTempoSimulado,
} from '../../utils/tempoSimulado';

interface ResultPageProps {
  attemptId: string;
}

export function ResultadoSimulado({ attemptId }: ResultPageProps) {
  const [result, setResult] = useState<AttemptApi | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchResult() {
      try {
        const data = await simuladoService.getTentativa(attemptId);
        setResult(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchResult();
  }, [attemptId]);

  if (loading) return <div className="p-5">Carregando resultados...</div>;
  if (error) return <div className="p-5 text-red-600">Erro: {error}</div>;
  if (!result) return <div className="p-5">Nenhum resultado encontrado.</div>;

  const attempt = result;
  const questions = [...attempt.mockExam.questions]
    .sort((a, b) => a.position - b.position)
    .map(({ position, question }) => {
      const answer = attempt.answers.find((item) => item.questionId === question.id);
      const selectedAlternative = question.alternatives.find(
        (alternative) => alternative.id === answer?.selectedAlternativeId,
      );

      return {
        questionId: question.id,
        questionNumber: position,
        text: question.text,
        alternatives: question.alternatives,
        selectedAlternativeId: answer?.selectedAlternativeId ?? null,
        isCorrect: selectedAlternative ? selectedAlternative.isCorrect : null,
      };
    });

  const tempoGasto =
    calcularTempoDecorridoSegundos(attempt.startedAt, attempt.submittedAt);

  return (
    <div style={{ padding: '32px', fontFamily: 'sans-serif', maxWidth: '672px', margin: '0 auto' }}>
      <PontosGanhosToast pontos={attempt.earnedPoints ?? 0} />
      <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px', color: '#1e3a8a' }}>
        Desempenho no Simulado: {attempt.mockExam.name}
      </h1>
      
      <div style={{ backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', padding: '24px', borderRadius: '8px', marginBottom: '32px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p><strong>Status:</strong> {attempt.status === 'SUBMITTED' ? 'Concluído' : attempt.status}</p>
        <p><strong>Tempo gasto:</strong> {formatarTempoSimulado(tempoGasto)}</p>
        <p><strong>Acertos:</strong> {attempt.correctAnswers ?? 0} de {attempt.totalQuestions ?? questions.length}</p>
        <p><strong>Nota Final:</strong> {attempt.score ?? 0}</p>
        <p><strong>Pontos Conquistados:</strong> +{attempt.earnedPoints ?? 0} pts</p>
      </div>

      <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '16px', color: '#1e3a8a' }}>Gabarito</h2>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {questions.map((q) => (
          <ResultQuestionCard key={q.questionId} question={q} />
        ))}
      </div>
    </div>
  );
}

export const ResultPage = ResultadoSimulado;
