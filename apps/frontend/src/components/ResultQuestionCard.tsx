import type { QuestionResult } from '../types/resultado_simulado.types';
import { TextoComImagem } from './TextoComImagem';
import './ResultQuestionCard.css';

interface QuestionCardProps {
  question: QuestionResult;
}

export function ResultQuestionCard({ question }: QuestionCardProps) {
  const isCorrect = question.isCorrect === true;
  const notAnswered = question.isCorrect === null;
  const tone = isCorrect
    ? { border: '#bbf7d0', background: '#f0fdf4', text: '#15803d' }
    : notAnswered
      ? { border: '#e5e7eb', background: '#f9fafb', text: '#64748b' }
      : { border: '#fecaca', background: '#fef2f2', text: '#b91c1c' };

  return (
    <div style={{
      padding: '16px',
      border: `1px solid ${tone.border}`,
      borderRadius: '8px',
      marginBottom: '12px',
      backgroundColor: tone.background,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 'bold' }}>Questão {question.questionNumber}</span>
        <span style={{ fontWeight: 'bold', color: tone.text }}>
          {isCorrect ? 'Correta' : notAnswered ? 'Não respondida' : 'Incorreta'}
        </span>
      </div>
      <TextoComImagem
        conteudo={question.text}
        className="result-question-text"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {question.alternatives.map((alternative, index) => {
          const isSelected = alternative.id === question.selectedAlternativeId;
          const isWrongSelection = isSelected && !alternative.isCorrect;
          const optionTone = alternative.isCorrect
            ? { border: '#86efac', background: '#dcfce7', color: '#166534' }
            : isWrongSelection
              ? { border: '#fca5a5', background: '#fee2e2', color: '#991b1b' }
              : { border: '#e5e7eb', background: '#ffffff', color: '#374151' };

          return (
            <div
              key={alternative.id}
              style={{
                padding: '8px 10px',
                border: `1px solid ${optionTone.border}`,
                borderRadius: '6px',
                backgroundColor: optionTone.background,
                color: optionTone.color,
                fontSize: '14px',
              }}
            >
              <strong>{String.fromCharCode(65 + index)})</strong>{' '}
              <TextoComImagem conteudo={alternative.text} />
            </div>
          );
        })}
      </div>
    </div>
  );
}