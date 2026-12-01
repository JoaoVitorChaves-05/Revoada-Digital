import { prisma } from '../lib/prisma';

/**
 * Janela de tentativas considerada ao buscar questões erradas do aluno.
 * - LAST: apenas a tentativa submetida mais recente.
 * - LAST_3: as três tentativas submetidas mais recentes.
 * - ALL: todo o histórico de tentativas submetidas.
 */
export type MistakeSource = 'LAST' | 'LAST_3' | 'ALL';

const MISTAKE_SOURCE_LIMIT: Record<MistakeSource, number | undefined> = {
    LAST: 1,
    LAST_3: 3,
    ALL: undefined,
};

/**
 * Filtros opcionais de questão. Todos são livres e combináveis:
 * cada um presente adiciona uma condição "E" à busca.
 * - subject/concept são arrays (String[]) na Question: usa 'has'.
 * - difficulty é um Int: compara por igualdade.
 */
export interface QuestionFilters {
    subject?: string;
    subjects?: string[];
    concept?: string;
    difficulty?: number;
}

/**
 * Monta a parte do `where` de Question correspondente aos filtros informados.
 * Filtros ausentes simplesmente não entram na cláusula.
 */
function buildQuestionWhere(filters: QuestionFilters = {}) {
    const where: {
        subject?: { has?: string; hasSome?: string[] };
        concept?: { has: string };
        difficulty?: number;
    } = {};

    if (filters.subjects) {
        where.subject = { hasSome: filters.subjects };
    } else if (filters.subject) {
        where.subject = { has: filters.subject };
    }
    if (filters.concept) {
        where.concept = { has: filters.concept };
    }
    if (filters.difficulty !== undefined) {
        where.difficulty = filters.difficulty;
    }

    return where;
}

export class SimuladoGenerationRepository {
    async findRandomQuestionIds(
        filters: QuestionFilters,
        count: number,
    ): Promise<string[]> {
        const matches = await prisma.question.findMany({
            where: buildQuestionWhere(filters),
            select: { id: true },
        });

        const ids = matches.map((q) => q.id);
        return this.shuffle(ids).slice(0, count);
    }

    /**
     * Retorna os IDs das questões que o aluno errou ou deixou em branco,
     * considerando a janela de tentativas pedida (source).
     *
     * Regras:
     * - "errou" = AttemptAnswer.isCorrect === false.
     * - "em branco" = AttemptAnswer.isCorrect === null (conta como ponto a revisar).
     * - a mesma questão errada em tentativas diferentes é contada uma única vez (distinct).
     * - subject é opcional: quando informado, filtra questões que contenham a disciplina.
     *
     * Observação: a janela recorta as tentativas MAIS RECENTES do aluno e,
     * dentro delas, coleta as questões erradas/brancas.
     */
    async findWrongQuestionIds(
        studentId: string,
        source: MistakeSource,
        filters: QuestionFilters = {},
    ): Promise<string[]> {
        const limit = MISTAKE_SOURCE_LIMIT[source];

        // 1. Seleciona as tentativas submetidas do aluno, da mais recente para a mais antiga.
        const attempts = await prisma.attempt.findMany({
            where: {
                status: 'SUBMITTED',
                mockExam: { studentId },
            },
            orderBy: { submittedAt: 'desc' },
            ...(limit ? { take: limit } : {}),
            select: { id: true },
        });

        if (attempts.length === 0) {
            return [];
        }

        const attemptIds = attempts.map((attempt) => attempt.id);

        const questionWhere = buildQuestionWhere(filters);
        const hasQuestionFilter = Object.keys(questionWhere).length > 0;

        // 2. Coleta as questões erradas/brancas dentro dessas tentativas, sem repetir questão.
        const answers = await prisma.attemptAnswer.findMany({
            where: {
                attemptId: { in: attemptIds },
                // errou (false) OU em branco (null)
                OR: [{ isCorrect: false }, { isCorrect: null }],
                ...(hasQuestionFilter ? { question: questionWhere } : {}),
            },
            distinct: ['questionId'],
            select: { questionId: true },
        });

        return answers.map((answer) => answer.questionId);
    }

    /**
     * Retorna IDs de questões que NÃO estão na lista de exclusão, para completar
     * ("mesclar") um simulado de questões erradas quando há poucas disponíveis.
     * Respeita o filtro opcional de disciplina.
     */
    async findFillerQuestionIds(
        excludeQuestionIds: string[],
        count: number,
        filters: QuestionFilters = {},
    ): Promise<string[]> {
        if (count <= 0) {
            return [];
        }

        const matches = await prisma.question.findMany({
            where: {
                id: { notIn: excludeQuestionIds },
                ...buildQuestionWhere(filters),
            },
            select: { id: true },
        });

        const ids = matches.map((question) => question.id);
        return this.shuffle(ids).slice(0, count);
    }

    async findRandomQuestionIdsAcrossSubjects(
        concept: string | undefined,
        count: number,
        difficulty?: number,
    ): Promise<string[]> {
        const matches = await prisma.question.findMany({
            where: {
                ...(concept ? { concept: { has: concept } } : {}),
                ...(difficulty !== undefined ? { difficulty } : {}),
            },
            select: { id: true, subject: true },
        });
        const questionsBySubject = new Map<string, string[]>();

        for (const question of matches) {
            const subjects = question.subject.length > 0
                ? question.subject
                : ['Outras'];
            for (const subject of subjects) {
                const questionIds = questionsBySubject.get(subject) ?? [];
                questionIds.push(question.id);
                questionsBySubject.set(subject, questionIds);
            }
        }

        const groups = this.shuffle(
            Array.from(questionsBySubject.values(), (ids) => this.shuffle(ids)),
        );
        const selectedIds: string[] = [];
        const selected = new Set<string>();

        while (selectedIds.length < count) {
            let selectedInRound = false;
            for (const group of groups) {
                const nextId = group.find((id) => !selected.has(id));
                if (!nextId) continue;

                selected.add(nextId);
                selectedIds.push(nextId);
                selectedInRound = true;
                if (selectedIds.length === count) break;
            }
            if (!selectedInRound) break;
        }

        return selectedIds;
    }

    private shuffle<T>(items: T[]): T[] {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    async createWithQuestions(studentId: string, name: string, questionIds: string[]) {
        return prisma.mockExam.create({
            data: {
                studentId,
                name,
                questions: {
                    create: questionIds.map((questionId, index) => ({
                        questionId,
                        position: index + 1,
                    })),
                },
            },
            include: {
                questions: { include: { question: true } },
            },
        });
    }
}