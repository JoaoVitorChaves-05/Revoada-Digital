import { z } from 'zod';

/**
 * Fonte das questões erradas consideradas no modo "apenas questões que errei":
 * - LAST: apenas a tentativa submetida mais recente.
 * - LAST_3: as três tentativas submetidas mais recentes.
 * - ALL: todo o histórico de tentativas submetidas.
 */
export const mistakeSourceSchema = z.enum(['LAST', 'LAST_3', 'ALL']);

const onlyMistakesSchema = z.object({
    source: mistakeSourceSchema,
    // Quando há poucas questões erradas, completa o simulado com outras questões.
    fillWithOthers: z.boolean().default(false),
});

export const generateSimuladoSchema = z
    .object({
        studentId: z.string().trim().min(1, 'ID do aluno é obrigatório'),
        // Opcionais: ausência de subject/concept gera um simulado geral.
        subject: z.string().trim().min(1, 'A matéria é obrigatória').optional(),
        concept: z.string().trim().min(1, 'O conceito é obrigatório').optional(),
        // Filtro opcional de dificuldade (Question.difficulty é Int).
        difficulty: z.number().int().positive().optional(),
        // Quando presente, gera o simulado a partir das questões erradas do aluno.
        onlyMistakes: onlyMistakesSchema.optional(),
    })
    .superRefine((data, context) => {
        // Conceito depende de matéria: não há busca de conceito sem a disciplina.
        if (data.concept && !data.subject) {
            context.addIssue({
                code: 'custom',
                path: ['subject'],
                message: 'A matéria é obrigatória quando um conceito é informado',
            });
        }
    });

export type GenerateSimuladoInput = z.infer<typeof generateSimuladoSchema>;
export type MistakeSourceInput = z.infer<typeof mistakeSourceSchema>;
