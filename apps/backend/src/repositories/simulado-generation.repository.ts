import { prisma } from '../lib/prisma';
import type { GenerateSimuladoInput } from '../schemas/simulado-generate.schema';

export class SimuladoGenerationRepository {
    async findRandomQuestionIds(
        filters: Pick<GenerateSimuladoInput, 'subject' | 'subjects' | 'concept'>,
        count: number,
    ): Promise<string[]> {
        const matches = await prisma.question.findMany({
            where: {
                ...(filters.subjects
                    ? { subject: { hasSome: filters.subjects } }
                    : filters.subject
                        ? { subject: { has: filters.subject } }
                        : {}),
                ...(filters.concept
                    ? { concept: { has: filters.concept } }
                    : {}),
            },
            select: { id: true },
        });

        const ids = matches.map((q) => q.id);
        return this.shuffle(ids).slice(0, count);
    }

    async findRandomQuestionIdsAcrossSubjects(
        concept: string | undefined,
        count: number,
    ): Promise<string[]> {
        const matches = await prisma.question.findMany({
            where: concept ? { concept: { has: concept } } : {},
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