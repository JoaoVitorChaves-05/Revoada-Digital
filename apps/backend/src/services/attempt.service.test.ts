import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptRepository } from '../repositories/attempt.repository';
import { AttemptService } from './attempt.service';

vi.mock('../repositories/attempt.repository', () => ({
  AttemptRepository: class {},
}));

function createRepositoryMock() {
  return {
    findByUserId: vi.fn(),
    findById: vi.fn(),
    saveAnswer: vi.fn(),
  };
}

describe('AttemptService', () => {
  let repository: ReturnType<typeof createRepositoryMock>;
  let service: AttemptService;

  beforeEach(() => {
    repository = createRepositoryMock();
    service = new AttemptService(repository as unknown as AttemptRepository);
  });

  it('busca todas as tentativas do usuário', async () => {
    const attempts = [
      { id: 'tentativa-1', mockExamId: 'simulado-1' },
      { id: 'tentativa-2', mockExamId: 'simulado-2' },
    ];
    repository.findByUserId.mockResolvedValue(attempts);

    await expect(service.getUserAttempts('usuario-1')).resolves.toEqual(attempts);
    expect(repository.findByUserId).toHaveBeenCalledOnce();
    expect(repository.findByUserId).toHaveBeenCalledWith('usuario-1');
  });

  it('salva uma resposta válida de uma tentativa em andamento', async () => {
    repository.findById.mockResolvedValue({
      status: 'IN_PROGRESS',
      mockExam: {
        questions: [{
          questionId: 'questao-1',
          question: {
            alternatives: [{ id: 'alternativa-1' }],
          },
        }],
      },
    });
    repository.saveAnswer.mockResolvedValue({ id: 'resposta-1' });

    await expect(service.saveAnswer('tentativa-1', {
      questionId: 'questao-1',
      selectedAlternativeId: 'alternativa-1',
    })).resolves.toEqual({ id: 'resposta-1' });
    expect(repository.saveAnswer).toHaveBeenCalledWith({
      attemptId: 'tentativa-1',
      questionId: 'questao-1',
      selectedAlternativeId: 'alternativa-1',
    });
  });

  it('rejeita uma alternativa que não pertence à questão', async () => {
    repository.findById.mockResolvedValue({
      status: 'IN_PROGRESS',
      mockExam: {
        questions: [{
          questionId: 'questao-1',
          question: { alternatives: [] },
        }],
      },
    });

    await expect(service.saveAnswer('tentativa-1', {
      questionId: 'questao-1',
      selectedAlternativeId: 'alternativa-estranha',
    })).rejects.toThrow('A alternativa selecionada não pertence a esta questão.');
    expect(repository.saveAnswer).not.toHaveBeenCalled();
  });
});
