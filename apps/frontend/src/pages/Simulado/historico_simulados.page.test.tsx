import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { simuladoService } from '../../services/simulado.service';
import { buscarAttempts } from '../../utils/attemptsClient';
import type { Attempt } from '../../types/attempts.types';
import { HistoryPage } from './historico_simulados.page';

vi.mock('../../utils/sessao', () => ({
  sessao: {
    getUserId: () => 'user-1',
    getAuthToken: () => null,
  },
}));

vi.mock('../../utils/attemptsClient', () => ({
  buscarAttempts: vi.fn(),
}));

vi.mock('../../services/simulado.service', () => ({
  simuladoService: {
    getStudentId: vi.fn(),
    criarSimuladoComQuestoes: vi.fn(),
    criarTentativa: vi.fn(),
  },
}));

const tentativa: Attempt = {
  id: 'attempt-1',
  mockExamId: 'exam-1',
  status: 'SUBMITTED',
  startedAt: '2026-01-01T10:00:00.000Z',
  submittedAt: '2026-01-01T11:00:00.000Z',
  score: 33,
  correctAnswers: 1,
  totalQuestions: 3,
  earnedPoints: 10,
  answers: [
    {
      id: 'answer-wrong',
      attemptId: 'attempt-1',
      questionId: 'question-wrong',
      selectedAlternativeId: 'alternative-wrong',
      isCorrect: false,
      answeredAt: '2026-01-01T10:10:00.000Z',
    },
    {
      id: 'answer-blank',
      attemptId: 'attempt-1',
      questionId: 'question-blank',
      selectedAlternativeId: null,
      isCorrect: false,
      answeredAt: null,
    },
    {
      id: 'answer-correct',
      attemptId: 'attempt-1',
      questionId: 'question-correct',
      selectedAlternativeId: 'alternative-correct',
      isCorrect: true,
      answeredAt: '2026-01-01T10:20:00.000Z',
    },
  ],
  mockExam: {
    id: 'exam-1',
    name: 'Simulado de teste',
    studentId: 'student-1',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
  },
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T11:00:00.000Z',
};

describe('HistoryPage refazer questões erradas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buscarAttempts).mockResolvedValue([tentativa]);
    vi.mocked(simuladoService.getStudentId).mockResolvedValue('student-profile-1');
    vi.mocked(simuladoService.criarSimuladoComQuestoes).mockResolvedValue({ id: 'exam-retry' });
    vi.mocked(simuladoService.criarTentativa).mockResolvedValue({ id: 'attempt-retry' });
  });

  it('cria nova tentativa contendo somente questões respondidas incorretamente', async () => {
    const onContinue = vi.fn();
    render(<HistoryPage onContinue={onContinue} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Refazer questões erradas' }));

    await waitFor(() => {
      expect(onContinue).toHaveBeenCalledWith('attempt-retry');
    });
    expect(simuladoService.criarSimuladoComQuestoes).toHaveBeenCalledWith(
      'student-profile-1',
      'Revisão de questões erradas - Simulado de teste',
      ['question-wrong'],
    );
    expect(simuladoService.criarTentativa).toHaveBeenCalledWith('exam-retry');
  });

  it('permite abrir o gabarito de um simulado concluído', async () => {
    const onVerGabarito = vi.fn();
    render(<HistoryPage onVerGabarito={onVerGabarito} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ver gabarito' }));

    expect(onVerGabarito).toHaveBeenCalledWith('attempt-1');
  });
});
