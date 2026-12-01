import { describe, expect, it } from 'vitest';
import { generateSimuladoSchema } from './simulado-generate.schema';

describe('generateSimuladoSchema', () => {
    it('aceita um simulado por tema (subject + concept)', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            subject: 'Matemática',
            concept: 'Função Afim',
        }).success).toBe(true);
    });

    it('aceita geração geral com até 90 questões', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            questionCount: 90,
        }).success).toBe(true);
    });

    it('aceita o modo apenas questões erradas', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'LAST_3' },
        }).success).toBe(true);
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
        expect(generateSimuladoSchema.safeParse({
            subject: 'Matemática',
            concept: 'Função Afim',
        }).success).toBe(false);
    });

    it('aceita conteúdo e dificuldade como filtros livres', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            concept: 'Função Afim',
            difficulty: 3,
        }).success).toBe(true);
    });

    it('rejeita uma fonte de erros inválida', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            onlyMistakes: { source: 'LAST_10' },
        }).success).toBe(false);
    });

    it('rejeita dificuldade não inteira ou não positiva', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            difficulty: 0,
        }).success).toBe(false);
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            difficulty: 1.5,
        }).success).toBe(false);
    });

    it.each([0, 91, 1.5])('rejeita quantidade inválida: %s', (questionCount) => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            questionCount,
        }).success).toBe(false);
    });

    it('rejeita matéria individual e lista de matérias ao mesmo tempo', () => {
        expect(generateSimuladoSchema.safeParse({
            studentId: 'aluno-1',
            subject: 'Matemática',
            subjects: ['Matemática', 'Física'],
        }).success).toBe(false);
    });
});
