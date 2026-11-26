import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SimuladoGenerationRepository } from '../repositories/simulado-generation.repository';
import { SimuladoGenerationService } from './simulado-generation.service';

vi.mock('../repositories/simulado-generation.repository', () => ({
    SimuladoGenerationRepository: class { },
}));

function createRepositoryMock() {
    return {
        findRandomQuestionIds: vi.fn(),
        findRandomQuestionIdsAcrossSubjects: vi.fn(),
        createWithQuestions: vi.fn(),
    };
}

describe('SimuladoGenerationService', () => {
    let repository: ReturnType<typeof createRepositoryMock>;
    let service: SimuladoGenerationService;

    beforeEach(() => {
        repository = createRepositoryMock();
        service = new SimuladoGenerationService(
            repository as unknown as SimuladoGenerationRepository,
        );
    });

    it('gera um simulado quando existem questões suficientes', async () => {
        const questionIds = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];
        const createdSimulado = { id: 'simulado-1', name: 'Matemática - Função Afim' };

        repository.findRandomQuestionIds.mockResolvedValue(questionIds);
        repository.createWithQuestions.mockResolvedValue(createdSimulado);

        const result = await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
            questionCount: 8,
        });

        expect(result).toEqual(createdSimulado);
        expect(repository.findRandomQuestionIds).toHaveBeenCalledWith(
            {
                studentId: 'aluno-1',
                subject: 'Matemática',
                concept: 'Função Afim',
                questionCount: 8,
            },
            8,
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Matemática - Função Afim',
            questionIds,
        );
    });

    it('gera pela área e respeita a quantidade escolhida', async () => {
        const questionIds = Array.from({ length: 12 }, (_, index) => `q${index}`);
        repository.findRandomQuestionIds.mockResolvedValue(questionIds);
        repository.createWithQuestions.mockResolvedValue({ id: 'simulado-2' });

        await service.generate({
            studentId: 'aluno-1',
            subjects: ['História', 'Geografia', 'Filosofia', 'Sociologia'],
            questionCount: 12,
        });

        expect(repository.findRandomQuestionIds).toHaveBeenCalledWith(
            {
                studentId: 'aluno-1',
                subjects: ['História', 'Geografia', 'Filosofia', 'Sociologia'],
                questionCount: 12,
            },
            12,
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'História, Geografia, Filosofia, Sociologia - 12 questões',
            questionIds,
        );
    });

    it('rejeita a geração quando há menos questões disponíveis do que o solicitado', async () => {
        const questionIds = ['q1', 'q2', 'q3']; // só 3, menos que o mínimo

        repository.findRandomQuestionIds.mockResolvedValue(questionIds);
        repository.findRandomQuestionIdsAcrossSubjects.mockResolvedValue([]);

        await expect(
            service.generate({
                studentId: 'aluno-1',
                subject: 'Matemática',
                concept: 'Função Afim',
                questionCount: 4,
            }),
        ).rejects.toThrow('Questões insuficientes para gerar o simulado');

        expect(repository.createWithQuestions).not.toHaveBeenCalled();
    });

    it('completa com questões de outras matérias, mantendo o conceito selecionado', async () => {
        const questionIds = ['q1', 'q2', 'q3', 'q4'];
        repository.findRandomQuestionIds.mockResolvedValue(['q1', 'q2']);
        repository.findRandomQuestionIdsAcrossSubjects.mockResolvedValue(questionIds);
        repository.createWithQuestions.mockResolvedValue({ id: 'simulado-3' });

        await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
            questionCount: 4,
        });

        expect(repository.findRandomQuestionIdsAcrossSubjects).toHaveBeenCalledWith(
            'Função Afim',
            4,
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Simulado interdisciplinar - Função Afim',
            questionIds,
        );
    });

    it('amplia para todos os conceitos quando ainda faltam questões', async () => {
        const questionIds = ['q1', 'q2', 'q3', 'q4'];
        repository.findRandomQuestionIds.mockResolvedValue([]);
        repository.findRandomQuestionIdsAcrossSubjects
            .mockResolvedValueOnce(['q1'])
            .mockResolvedValueOnce(questionIds);
        repository.createWithQuestions.mockResolvedValue({ id: 'simulado-4' });

        await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
            questionCount: 4,
        });

        expect(repository.findRandomQuestionIdsAcrossSubjects)
            .toHaveBeenNthCalledWith(1, 'Função Afim', 4);
        expect(repository.findRandomQuestionIdsAcrossSubjects)
            .toHaveBeenNthCalledWith(2, undefined, 4);
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Simulado interdisciplinar - 4 questões',
            questionIds,
        );
    });
});