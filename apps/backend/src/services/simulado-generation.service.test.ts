import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SimuladoGenerationRepository } from '../repositories/simulado-generation.repository';
import { SimuladoGenerationService } from './simulado-generation.service';
import { SimuladoError } from '../errors/simulado.error';

vi.mock('../repositories/simulado-generation.repository', () => ({
    SimuladoGenerationRepository: class { },
}));

function createRepositoryMock() {
    return {
        findRandomQuestionIds: vi.fn(),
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

    describe('simulado por tema', () => {
        it('gera um simulado quando existem questões suficientes', async () => {
            const createdSimulado = { id: 'simulado-1', name: 'Matemática - Função Afim' };
            repository.findRandomQuestionIds.mockResolvedValue(eightIds);
            repository.createWithQuestions.mockResolvedValue(createdSimulado);

            const result = await service.generate({
                studentId: 'aluno-1',
                subject: 'Matemática',
                concept: 'Função Afim',
            });

            expect(result).toEqual(createdSimulado);
            expect(repository.findRandomQuestionIds).toHaveBeenCalledWith(
                { subject: 'Matemática', concept: 'Função Afim', difficulty: undefined },
                8,
            );
            expect(repository.createWithQuestions).toHaveBeenCalledWith(
                'aluno-1',
                'Matemática - Função Afim',
                eightIds,
            );
        });

        it('lança INSUFFICIENT_QUESTIONS quando há menos de 8 questões', async () => {
            repository.findRandomQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);

            await expect(
                service.generate({
                    studentId: 'aluno-1',
                    subject: 'Matemática',
                    concept: 'Função Afim',
                }),
            ).rejects.toMatchObject({ code: 'INSUFFICIENT_QUESTIONS' });

            expect(repository.createWithQuestions).not.toHaveBeenCalled();
        });

        it('lança INSUFFICIENT_QUESTIONS quando falta subject/concept', async () => {
            await expect(
                service.generate({ studentId: 'aluno-1' }),
            ).rejects.toBeInstanceOf(SimuladoError);
        });
    });

    describe('simulado apenas de questões erradas', () => {
        it('gera com as erradas quando há pelo menos 8', async () => {
            repository.findWrongQuestionIds.mockResolvedValue([
                ...eightIds,
                'q9',
                'q10',
            ]);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
            });

            expect(repository.findWrongQuestionIds).toHaveBeenCalledWith(
                'aluno-1',
                'ALL',
                { subject: undefined, concept: undefined, difficulty: undefined },
            );
            // Usa só as 8 mais recentes, descarta o excedente.
            expect(repository.createWithQuestions).toHaveBeenCalledWith(
                'aluno-1',
                'Revisão de erros',
                eightIds,
            );
            expect(repository.findFillerQuestionIds).not.toHaveBeenCalled();
        });

        it('lança NO_MISTAKES_FOUND quando o aluno não tem erradas', async () => {
            repository.findWrongQuestionIds.mockResolvedValue([]);

            await expect(
                service.generate({
                    studentId: 'aluno-1',
                    onlyMistakes: { source: 'LAST', fillWithOthers: true, allowFewer: false },
                }),
            ).rejects.toMatchObject({ code: 'NO_MISTAKES_FOUND' });

            expect(repository.createWithQuestions).not.toHaveBeenCalled();
        });

        it('lança FEW_MISTAKES com a contagem quando há poucas e não mescla', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);

            await expect(
                service.generate({
                    studentId: 'aluno-1',
                    onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
                }),
            ).rejects.toMatchObject({ code: 'FEW_MISTAKES', availableCount: 3 });

            expect(repository.createWithQuestions).not.toHaveBeenCalled();
        });

        it('gera só com as erradas disponíveis quando allowFewer=true', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: true },
            });

            // Não completa; usa exatamente as 3 erradas.
            expect(repository.findFillerQuestionIds).not.toHaveBeenCalled();
            expect(repository.createWithQuestions).toHaveBeenCalledWith(
                'aluno-1',
                'Revisão de erros',
                ['q1', 'q2', 'q3'],
            );
        });

        it('prioriza completar sobre allowFewer quando ambos são true', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);
            repository.findFillerQuestionIds.mockResolvedValue(['f1', 'f2', 'f3', 'f4', 'f5']);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                onlyMistakes: { source: 'ALL', fillWithOthers: true, allowFewer: true },
            });

            expect(repository.findFillerQuestionIds).toHaveBeenCalled();
        });

        it('completa com outras questões quando há poucas e fillWithOthers=true', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(['q1', 'q2', 'q3']);
            repository.findFillerQuestionIds.mockResolvedValue(['f1', 'f2', 'f3', 'f4', 'f5']);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                onlyMistakes: { source: 'ALL', fillWithOthers: true, allowFewer: false },
            });

            expect(repository.findFillerQuestionIds).toHaveBeenCalledWith(
                ['q1', 'q2', 'q3'],
                5,
                { subject: undefined, concept: undefined, difficulty: undefined },
            );
            expect(repository.createWithQuestions).toHaveBeenCalledWith(
                'aluno-1',
                'Revisão de erros',
                ['q1', 'q2', 'q3', 'f1', 'f2', 'f3', 'f4', 'f5'],
            );
        });

        it('passa a disciplina adiante e usa no nome quando informada', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(eightIds);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                subject: 'História',
                onlyMistakes: { source: 'LAST_3', fillWithOthers: false, allowFewer: false },
            });

            expect(repository.findWrongQuestionIds).toHaveBeenCalledWith(
                'aluno-1',
                'LAST_3',
                { subject: 'História', concept: undefined, difficulty: undefined },
            );
            expect(repository.createWithQuestions).toHaveBeenCalledWith(
                'aluno-1',
                'Revisão de erros - História',
                eightIds,
            );
        });

        it('repassa disciplina, conteúdo e dificuldade combinados na busca de erradas', async () => {
            repository.findWrongQuestionIds.mockResolvedValue(eightIds);
            repository.createWithQuestions.mockResolvedValue({ id: 's1' });

            await service.generate({
                studentId: 'aluno-1',
                subject: 'Matemática',
                concept: 'Função Afim',
                difficulty: 5,
                onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
            });

            expect(repository.findWrongQuestionIds).toHaveBeenCalledWith(
                'aluno-1',
                'ALL',
                { subject: 'Matemática', concept: 'Função Afim', difficulty: 5 },
            );
        });
    });
});
