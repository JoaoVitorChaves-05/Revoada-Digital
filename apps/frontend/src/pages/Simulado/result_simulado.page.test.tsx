import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { simuladoService, type AttemptApi } from '../../services/simulado.service';
import { ResultPage } from './result_simulado.page';

vi.mock('../../services/simulado.service', () => ({
  simuladoService: {
    getTentativa: vi.fn(),
  },
}));

vi.mock('../../components/PontosGanhosToast', () => ({
  PontosGanhosToast: () => null,
}));

const tentativa: AttemptApi = {
  id: 'attempt-1',
  status: 'SUBMITTED',
  startedAt: '2026-01-01T10:00:00.000Z',
  submittedAt: '2026-01-01T10:05:00.000Z',
  score: 0,
  correctAnswers: 0,
  totalQuestions: 1,
  earnedPoints: 0,
  answers: [{
    questionId: 'question-1',
    selectedAlternativeId: 'alternative-wrong',
    isCorrect: false,
  }],
  mockExam: {
    id: 'exam-1',
    name: 'Simulado de revisão',
    questions: [{
      position: 1,
      question: {
        id: 'question-1',
        text: 'Qual alternativa está correta?',
        subject: ['Matemática'],
        concept: [],
        alternatives: [
          {
            id: 'alternative-wrong',
            text: 'Resposta marcada incorretamente',
            isCorrect: false,
            questionId: 'question-1',
          },
          {
            id: 'alternative-correct',
            text: 'Resposta correta do gabarito',
            isCorrect: true,
            questionId: 'question-1',
          },
        ],
      },
    }],
  },
};

describe('ResultPage gabarito', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(simuladoService.getTentativa).mockResolvedValue(tentativa);
  });

  it('mostra o enunciado e destaca as alternativas sem rótulos redundantes', async () => {
    render(<ResultPage attemptId="attempt-1" />);

    expect(await screen.findByText('Qual alternativa está correta?')).toBeInTheDocument();
    expect(screen.getByText('Resposta correta do gabarito')).toBeInTheDocument();
    expect(screen.getByText('Resposta marcada incorretamente')).toBeInTheDocument();
    expect(screen.getByText('Incorreta')).toBeInTheDocument();
    expect(screen.queryByText(/Sua resposta|Resposta correta:/)).not.toBeInTheDocument();
  });
});
