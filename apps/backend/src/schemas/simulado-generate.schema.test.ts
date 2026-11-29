import { describe, expect, it } from 'vitest';
import { generateSimuladoSchema } from './simulado-generate.schema';

describe('generateSimuladoSchema', () => {
    it('aceita um simulado por tema (subject + concept)', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
        });

        expect(result.success).toBe(true);
    });

    it('aceita um simulado geral (sem subject nem concept)', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
        });

        expect(result.success).toBe(true);
    });

    it('aceita o modo apenas questões erradas', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'LAST_3' },
        });

        expect(result.success).toBe(true);
    });

    it('aplica fillWithOthers=false por padrão quando omitido', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'ALL' },
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.onlyMistakes?.fillWithOthers).toBe(false);
        }
    });

    it('exige studentId', () => {
        const result = generateSimuladoSchema.safeParse({
            subject: 'Matemática',
            concept: 'Função Afim',
        });

        expect(result.success).toBe(false);
    });

    it('rejeita conceito sem matéria', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            concept: 'Função Afim',
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].path).toEqual(['subject']);
        }
    });

    it('rejeita uma fonte de erros inválida', () => {
        const result = generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'LAST_10' },
        });

        expect(result.success).toBe(false);
    });

    it('rejeita dificuldade não inteira ou não positiva', () => {
        expect(
            generateSimuladoSchema.safeParse({
                studentId: 'aluno-1',
                difficulty: 0,
            }).success,
        ).toBe(false);

        expect(
            generateSimuladoSchema.safeParse({
                studentId: 'aluno-1',
                difficulty: 1.5,
            }).success,
        ).toBe(false);
    });
});
