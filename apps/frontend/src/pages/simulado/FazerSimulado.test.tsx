import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { simuladoService, type AttemptApi } from '../../services/simulado.service';
import { FazerSimulado } from './FazerSimulado';

vi.mock('../../services/simulado.service', () => ({
  simuladoService: {
    getTentativa: vi.fn(),
    salvarResposta: vi.fn(),
    submeter: vi.fn(),
  },
}));

const tentativa: AttemptApi = {
  id: 'attempt-1',
  status: 'IN_PROGRESS',
  startedAt: new Date().toISOString(),
  submittedAt: null,
  score: null,
  correctAnswers: null,
  totalQuestions: 3,
  earnedPoints: null,
  answers: [],
  mockExam: {
    id: 'exam-1',
    name: 'Simulado de teste',
    questions: [1, 2, 3].map((position) => ({
      position,
      question: {
        id: `question-${position}`,
        text: `Enunciado ${position}`,
        subject: [],
        concept: [],
        alternatives: [{
          id: `alternative-${position}`,
          text: `Alternativa ${position}`,
          isCorrect: false,
          questionId: `question-${position}`,
        }],
      },
    })),
  },
};

describe('FazerSimulado acompanhamento de questões', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(simuladoService.getTentativa).mockResolvedValue(tentativa);
    vi.mocked(simuladoService.salvarResposta).mockResolvedValue({});
  });

  it('exibe a quantidade dinâmica e permite navegar diretamente para uma questão', async () => {
    render(<FazerSimulado attemptId="attempt-1" onFinalizar={vi.fn()} onVoltar={vi.fn()} />);

    expect(await screen.findByText('Enunciado 1')).toBeInTheDocument();
    expect(screen.getByText('3 questões')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Questão \d:/ })).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Questão 3: Não respondida' }));

    expect(screen.getByText('Enunciado 3')).toBeInTheDocument();
  });

  it('marca uma questão como pulada e avança para a próxima', async () => {
    render(<FazerSimulado attemptId="attempt-1" onFinalizar={vi.fn()} onVoltar={vi.fn()} />);

    expect(await screen.findByText('Enunciado 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pular questão' }));

    await waitFor(() => {
      expect(screen.getByText('Enunciado 2')).toBeInTheDocument();
    });
    expect(screen.getByText('1 puladas')).toBeInTheDocument();
  });
});
