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
    // Permite gerar com menos de 8 questões quando o aluno aceita fazer só com
    // as erradas disponíveis (em vez de completar). fillWithOthers tem prioridade.
    allowFewer: z.boolean().default(false),
});

export const generateSimuladoSchema = z.object({
    studentId: z.string().trim().min(1, 'ID do aluno é obrigatório'),
    subject: z.string().trim().min(1, 'A matéria é obrigatória').optional(),
    subjects: z.array(z.string().trim().min(1)).min(1).optional(),
    concept: z.string().trim().min(1, 'O conceito é obrigatório').optional(),
    difficulty: z.number().int().positive().optional(),
    onlyMistakes: onlyMistakesSchema.optional(),
    questionCount: z.number().int().min(1).max(90).optional(),
}).refine((data) => !(data.subject && data.subjects), {
    message: 'Informe matéria ou lista de matérias, não ambos',
});

export type GenerateSimuladoInput = z.infer<typeof generateSimuladoSchema>;
export type MistakeSourceInput = z.infer<typeof mistakeSourceSchema>;
