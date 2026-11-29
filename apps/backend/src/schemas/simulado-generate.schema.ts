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
    // Filtros opcionais e livres: podem ser usados em qualquer combinação.
    // Se a combinação não encontrar questões, o service responde com o
    // aviso adequado (sem questões / poucas questões) em vez de bloquear aqui.
    subject: z.string().trim().min(1, 'A matéria é obrigatória').optional(),
    concept: z.string().trim().min(1, 'O conceito é obrigatório').optional(),
    difficulty: z.number().int().positive().optional(),
    // Quando presente, gera o simulado a partir das questões erradas do aluno.
    onlyMistakes: onlyMistakesSchema.optional(),
});

export type GenerateSimuladoInput = z.infer<typeof generateSimuladoSchema>;
export type MistakeSourceInput = z.infer<typeof mistakeSourceSchema>;
