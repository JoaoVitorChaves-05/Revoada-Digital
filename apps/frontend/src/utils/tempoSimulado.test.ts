import { describe, expect, it } from 'vitest';
import type { Attempt } from '../types/attempts.types';
import {
  calcularTempoDecorridoSegundos,
  formatarTempoSimulado,
  formatarTempoTotalEstudo,
} from './tempoSimulado';
import {
  calcularTempoTotalSimuladosSegundos,
  derivarMetricas,
} from './derivadorMetricas';

function criarAttempt(overrides: Partial<Attempt> = {}): Attempt {
  const startedAt = '2026-11-25T10:00:00.000Z';
  return {
    id: 'attempt-1',
    mockExamId: 'mock-1',
    status: 'SUBMITTED',
    startedAt,
    submittedAt: '2026-11-25T10:30:45.000Z',
    score: 80,
    correctAnswers: 2,
    totalQuestions: 3,
    earnedPoints: 20,
    answers: [],
    mockExam: {
      id: 'mock-1',
      name: 'Simulado',
      studentId: 'student-1',
      createdAt: startedAt,
      updatedAt: startedAt,
    },
    createdAt: startedAt,
    updatedAt: startedAt,
    ...overrides,
  };
}

describe('tempo dos simulados', () => {
  it('soma apenas a duração de tentativas submetidas', () => {
    const attempts = [
      criarAttempt(),
      criarAttempt({
        id: 'attempt-2',
        startedAt: '2026-11-25T11:00:00.000Z',
        submittedAt: '2026-11-25T11:10:00.000Z',
      }),
      criarAttempt({
        id: 'attempt-3',
        status: 'IN_PROGRESS',
        submittedAt: null,
      }),
    ];

    expect(calcularTempoTotalSimuladosSegundos(attempts)).toBe(2445);
    expect(derivarMetricas(attempts, new Date()).tempoTotalSimuladosSegundos)
      .toBe(2445);
  });

  it('ignora datas inválidas ou duração negativa', () => {
    expect(
      calcularTempoDecorridoSegundos('data-invalida', '2026-11-25T10:00:00Z'),
    ).toBeNull();
    expect(
      calcularTempoDecorridoSegundos(
        '2026-11-25T10:01:00Z',
        '2026-11-25T10:00:00Z',
      ),
    ).toBeNull();
    expect(
      calcularTempoTotalSimuladosSegundos([
        criarAttempt({ submittedAt: null }),
        criarAttempt({ submittedAt: 'data-invalida' }),
      ]),
    ).toBe(0);
  });

  it('formata durações totais e duração de uma prova', () => {
    expect(formatarTempoTotalEstudo(0)).toBe('0 min');
    expect(formatarTempoTotalEstudo(3660)).toBe('1h 1min');
    expect(formatarTempoSimulado(65)).toBe('01:05');
    expect(formatarTempoSimulado(3665)).toBe('01:01:05');
    expect(formatarTempoSimulado(null)).toBe('--:--');
  });
});
