import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../lib/prisma';
import { SimuladoGenerationRepository } from './simulado-generation.repository';

vi.mock('../lib/prisma', () => ({
    prisma: {
        attempt: {
            findMany: vi.fn(),
        },
        attemptAnswer: {
            findMany: vi.fn(),
        },
        question: {
            findMany: vi.fn(),
        },
    },
}));

const attemptFindMany = prisma.attempt.findMany as unknown as ReturnType<typeof vi.fn>;
const answerFindMany = prisma.attemptAnswer.findMany as unknown as ReturnType<typeof vi.fn>;
const questionFindMany = prisma.question.findMany as unknown as ReturnType<typeof vi.fn>;

describe('SimuladoGenerationRepository.findRandomQuestionIds', () => {
    let repository: SimuladoGenerationRepository;

    beforeEach(() => {
        vi.clearAllMocks();
        repository = new SimuladoGenerationRepository();
    });

    it('aplica os filtros informados na busca de questões', async () => {
        questionFindMany.mockResolvedValue([{ id: 'q1' }, { id: 'q2' }]);

        await repository.findRandomQuestionIds(
            { subject: 'Matemática', concept: 'Função Afim', difficulty: 4 },
            8,
        );

        expect(questionFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    subject: { has: 'Matemática' },
                    concept: { has: 'Função Afim' },
                    difficulty: 4,
                },
            }),
        );
    });

    it('não impõe filtros quando nenhum é informado', async () => {
        questionFindMany.mockResolvedValue([]);

        await repository.findRandomQuestionIds({}, 8);

        expect(questionFindMany).toHaveBeenCalledWith(
            expect.objectContaining({ where: {} }),
        );
    });

    it('filtra por uma lista de matérias', async () => {
        questionFindMany.mockResolvedValue([{ id: 'q1' }]);

        await repository.findRandomQuestionIds(
            { subjects: ['Matemática', 'Física'] },
            8,
        );

        expect(questionFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { subject: { hasSome: ['Matemática', 'Física'] } },
            }),
        );
    });
});

describe('SimuladoGenerationRepository.findWrongQuestionIds', () => {
    let repository: SimuladoGenerationRepository;

    beforeEach(() => {
        vi.clearAllMocks();
        repository = new SimuladoGenerationRepository();
    });

    it('busca apenas tentativas submetidas do aluno, da mais recente para a mais antiga', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }, { id: 'a2' }]);
        answerFindMany.mockResolvedValue([{ questionId: 'q1' }]);

        await repository.findWrongQuestionIds('aluno-1', 'ALL');

        expect(attemptFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { status: 'SUBMITTED', mockExam: { studentId: 'aluno-1' } },
                orderBy: { submittedAt: 'desc' },
            }),
        );
    });

    it('limita a 1 tentativa quando a fonte é LAST', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'LAST');

        expect(attemptFindMany).toHaveBeenCalledWith(
            expect.objectContaining({ take: 1 }),
        );
    });

    it('limita a 3 tentativas quando a fonte é LAST_3', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'LAST_3');

        expect(attemptFindMany).toHaveBeenCalledWith(
            expect.objectContaining({ take: 3 }),
        );
    });

    it('não aplica take quando a fonte é ALL', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'ALL');

        const callArg = attemptFindMany.mock.calls[0][0];
        expect(callArg).not.toHaveProperty('take');
    });

    it('retorna vazio sem consultar respostas quando o aluno não tem tentativas', async () => {
        attemptFindMany.mockResolvedValue([]);

        const result = await repository.findWrongQuestionIds('aluno-1', 'ALL');

        expect(result).toEqual([]);
        expect(answerFindMany).not.toHaveBeenCalled();
    });

    it('coleta questões erradas (false) e em branco (null) sem repetir', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }, { id: 'a2' }]);
        answerFindMany.mockResolvedValue([
            { questionId: 'q1' },
            { questionId: 'q2' },
        ]);

        const result = await repository.findWrongQuestionIds('aluno-1', 'ALL');

        expect(result).toEqual(['q1', 'q2']);
        expect(answerFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    attemptId: { in: ['a1', 'a2'] },
                    OR: [{ isCorrect: false }, { isCorrect: null }],
                }),
                distinct: ['questionId'],
            }),
        );
    });

    it('filtra por disciplina quando subject é informado', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'ALL', { subject: 'Matemática' });

        expect(answerFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    question: { subject: { has: 'Matemática' } },
                }),
            }),
        );
    });

    it('combina disciplina, conteúdo e dificuldade quando todos são informados', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'ALL', {
            subject: 'Matemática',
            concept: 'Função Afim',
            difficulty: 3,
        });

        expect(answerFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    question: {
                        subject: { has: 'Matemática' },
                        concept: { has: 'Função Afim' },
                        difficulty: 3,
                    },
                }),
            }),
        );
    });

    it('não aplica filtro de questão quando nenhum filtro é informado', async () => {
        attemptFindMany.mockResolvedValue([{ id: 'a1' }]);
        answerFindMany.mockResolvedValue([]);

        await repository.findWrongQuestionIds('aluno-1', 'ALL');

        const where = answerFindMany.mock.calls[0][0].where;
        expect(where).not.toHaveProperty('question');
    });
});

describe('SimuladoGenerationRepository.findFillerQuestionIds', () => {
    let repository: SimuladoGenerationRepository;

    beforeEach(() => {
        vi.clearAllMocks();
        repository = new SimuladoGenerationRepository();
    });

    it('não consulta o banco quando count é zero ou negativo', async () => {
        const result = await repository.findFillerQuestionIds(['q1'], 0);

        expect(result).toEqual([]);
        expect(questionFindMany).not.toHaveBeenCalled();
    });

    it('exclui as questões informadas e respeita os filtros', async () => {
        questionFindMany.mockResolvedValue([{ id: 'q10' }, { id: 'q11' }]);

        await repository.findFillerQuestionIds(['q1', 'q2'], 5, {
            subject: 'História',
            difficulty: 2,
        });

        expect(questionFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    id: { notIn: ['q1', 'q2'] },
                    subject: { has: 'História' },
                    difficulty: 2,
                },
            }),
        );
    });

    it('nunca retorna mais do que o count pedido', async () => {
        questionFindMany.mockResolvedValue([
            { id: 'q10' },
            { id: 'q11' },
            { id: 'q12' },
        ]);

        const result = await repository.findFillerQuestionIds([], 2);

        expect(result).toHaveLength(2);
    });
});

describe('SimuladoGenerationRepository.findRandomQuestionIdsAcrossSubjects', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(Math, 'random').mockReturnValue(0);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('distribui o fallback entre matérias e preserva conceito e dificuldade', async () => {
        const questions = [
            { id: 'math-1', subject: ['Matemática'] },
            { id: 'math-2', subject: ['Matemática'] },
            { id: 'bio-1', subject: ['Biologia'] },
            { id: 'geo-1', subject: ['Geografia'] },
        ];
        questionFindMany.mockResolvedValue(questions);

        const repository = new SimuladoGenerationRepository();
        const ids = await repository.findRandomQuestionIdsAcrossSubjects(
            'Função Afim',
            3,
            2,
        );
        const selectedSubjects = new Set(
            ids.flatMap(
                (id) => questions.find((question) => question.id === id)?.subject ?? [],
            ),
        );

        expect(ids).toHaveLength(3);
        expect(selectedSubjects.size).toBeGreaterThan(1);
        expect(questionFindMany).toHaveBeenCalledWith({
            where: {
                concept: { has: 'Função Afim' },
                difficulty: 2,
            },
            select: { id: true, subject: true },
        });
    });
});
