import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../lib/prisma';
import { SimuladoGenerationRepository } from './simulado-generation.repository';

vi.mock('../lib/prisma', () => ({
    prisma: {
        question: { findMany: vi.fn() },
    },
}));

describe('SimuladoGenerationRepository', () => {
    const questions = [
        { id: 'math-1', subject: ['Matemática'] },
        { id: 'math-2', subject: ['Matemática'] },
        { id: 'bio-1', subject: ['Biologia'] },
        { id: 'geo-1', subject: ['Geografia'] },
    ];

    beforeEach(() => {
        vi.mocked(prisma.question.findMany).mockResolvedValue(questions as never);
        vi.spyOn(Math, 'random').mockReturnValue(0);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('distribui o fallback entre matérias e preserva o conceito', async () => {
        const repository = new SimuladoGenerationRepository();

        const ids = await repository.findRandomQuestionIdsAcrossSubjects(
            'Função Afim',
            3,
        );
        const selectedSubjects = new Set(
            ids.flatMap(
                (id) => questions.find((question) => question.id === id)?.subject ?? [],
            ),
        );

        expect(ids).toHaveLength(3);
        expect(selectedSubjects.size).toBeGreaterThan(1);
        expect(prisma.question.findMany).toHaveBeenCalledWith({
            where: { concept: { has: 'Função Afim' } },
            select: { id: true, subject: true },
        });
    });
});
