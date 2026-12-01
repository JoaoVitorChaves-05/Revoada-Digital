import { describe, expect, it } from 'vitest';
import { generateSimuladoSchema } from './simulado-generate.schema';

describe('generateSimuladoSchema', () => {
    const request = {
        studentId: 'student-1',
    };

    it('aceita geração geral com até 90 questões', () => {
        expect(
            generateSimuladoSchema.safeParse({
                ...request,
                questionCount: 90,
            }).success,
        ).toBe(true);
    });

    it.each([0, 91, 1.5])('rejeita quantidade inválida: %s', (questionCount) => {
        expect(
            generateSimuladoSchema.safeParse({
                ...request,
                questionCount,
            }).success,
        ).toBe(false);
    });

    it('rejeita conceito sem matéria e filtros conflitantes', () => {
        expect(
            generateSimuladoSchema.safeParse({
                ...request,
                concept: 'Função Afim',
            }).success,
        ).toBe(false);

        expect(
            generateSimuladoSchema.safeParse({
                ...request,
                subject: 'Matemática',
                subjects: ['Matemática', 'Física'],
            }).success,
        ).toBe(false);
    });
});
