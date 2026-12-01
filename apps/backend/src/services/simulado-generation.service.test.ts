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
        findWrongQuestionIds: vi.fn(),
        findFillerQuestionIds: vi.fn(),
        createWithQuestions: vi.fn(),
    };
}

const eightIds = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];

describe('SimuladoGenerationService', () => {
    let repository: ReturnType<typeof createRepositoryMock>;
    let service: SimuladoGenerationService;

    beforeEach(() => {
        repository = createRepositoryMock();
        service = new SimuladoGenerationService(
            repository as unknown as SimuladoGenerationRepository,
        );
    });

    it('gera um simulado por tema usando 8 questões por padrão', async () => {
        const createdSimulado = { id: 'simulado-1' };
        repository.findRandomQuestionIds.mockResolvedValue(eightIds);
        repository.createWithQuestions.mockResolvedValue(createdSimulado);

        const result = await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
        });

        expect(result).toEqual(createdSimulado);
        expect(repository.findRandomQuestionIds).toHaveBeenCalledWith(
            {
                subject: 'Matemática',
                subjects: undefined,
                concept: 'Função Afim',
                difficulty: undefined,
            },
            8,
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Matemática - Função Afim',
            eightIds,
        );
    });

    it('respeita a quantidade selecionada e as matérias da área', async () => {
        const questionIds = Array.from({ length: 12 }, (_, index) => `q${index}`);
        repository.findRandomQuestionIds.mockResolvedValue(questionIds);

        await service.generate({
            studentId: 'aluno-1',
            subjects: ['História', 'Geografia'],
            questionCount: 12,
        });

        expect(repository.findRandomQuestionIds).toHaveBeenCalledWith(
            {
                subject: undefined,
                subjects: ['História', 'Geografia'],
                concept: undefined,
                difficulty: undefined,
            },
            12,
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'História, Geografia - 12 questões',
            questionIds,
        );
    });

    it('usa fallback interdisciplinar preservando conceito e dificuldade', async () => {
        repository.findRandomQuestionIds.mockResolvedValue(['q1']);
        repository.findRandomQuestionIdsAcrossSubjects.mockResolvedValue(eightIds);

        await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
            difficulty: 2,
            questionCount: 8,
        });

        expect(repository.findRandomQuestionIdsAcrossSubjects)
            .toHaveBeenCalledWith('Função Afim', 8, 2);
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Simulado interdisciplinar - Função Afim',
            eightIds,
        );
    });

    it('amplia para todos os conceitos quando ainda faltam questões', async () => {
        repository.findRandomQuestionIds.mockResolvedValue([]);
        repository.findRandomQuestionIdsAcrossSubjects
            .mockResolvedValueOnce(['q1'])
            .mockResolvedValueOnce(eightIds);

        await service.generate({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
            difficulty: 1,
            questionCount: 8,
        });

        expect(repository.findRandomQuestionIdsAcrossSubjects)
            .toHaveBeenNthCalledWith(1, 'Função Afim', 8, 1);
        expect(repository.findRandomQuestionIdsAcrossSubjects)
            .toHaveBeenNthCalledWith(2, undefined, 8, 1);
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Simulado interdisciplinar - 8 questões',
            eightIds,
        );
    });

    it('lança INSUFFICIENT_QUESTIONS quando não há questões suficientes', async () => {
        repository.findRandomQuestionIds.mockResolvedValue([]);

        await expect(service.generate({
            studentId: 'aluno-1',
            questionCount: 4,
        })).rejects.toMatchObject({ code: 'INSUFFICIENT_QUESTIONS' });
        expect(repository.createWithQuestions).not.toHaveBeenCalled();
    });

    it('gera com as erradas, limitando ao tamanho escolhido', async () => {
        repository.findWrongQuestionIds.mockResolvedValue([...eightIds, 'q9']);

        await service.generate({
            studentId: 'aluno-1',
            questionCount: 4,
            onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
        });

        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Revisão de erros',
            eightIds.slice(0, 4),
        );
        expect(repository.findFillerQuestionIds).not.toHaveBeenCalled();
    });

    it('lança NO_MISTAKES_FOUND quando não há questões erradas', async () => {
        repository.findWrongQuestionIds.mockResolvedValue([]);

        await expect(service.generate({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'LAST', fillWithOthers: true, allowFewer: false },
        })).rejects.toMatchObject({ code: 'NO_MISTAKES_FOUND' });
    });

    it('lança FEW_MISTAKES com a contagem quando não completa nem aceita menos', async () => {
        repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);

        await expect(service.generate({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
        })).rejects.toMatchObject({ code: 'FEW_MISTAKES', availableCount: 3 });
    });

    it('pode gerar somente com as questões erradas disponíveis', async () => {
        repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);

        await service.generate({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: true },
        });

        expect(repository.findFillerQuestionIds).not.toHaveBeenCalled();
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Revisão de erros',
            ['q1', 'q2', 'q3'],
        );
    });

    it('completa a quantidade selecionada com outras questões', async () => {
        repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2']);
        repository.findFillerQuestionIds.mockResolvedValue(['f1', 'f2']);

        await service.generate({
            studentId: 'aluno-1',
            questionCount: 4,
            onlyMistakes: { source: 'ALL', fillWithOthers: true, allowFewer: false },
        });

        expect(repository.findFillerQuestionIds).toHaveBeenCalledWith(
            ['q1', 'q2'],
            2,
            {
                subject: undefined,
                subjects: undefined,
                concept: undefined,
                difficulty: undefined,
            },
        );
        expect(repository.createWithQuestions).toHaveBeenCalledWith(
            'aluno-1',
            'Revisão de erros',
            ['q1', 'q2', 'f1', 'f2'],
        );
    });
});
