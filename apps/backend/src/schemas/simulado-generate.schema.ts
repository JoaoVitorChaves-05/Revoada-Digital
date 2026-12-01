import { z } from 'zod';

export const generateSimuladoSchema = z.object({
    studentId: z.string().trim().min(1, 'ID do aluno é obrigatório'),
    subject: z.string().trim().min(1, 'A matéria é obrigatória').optional(),
    subjects: z.array(z.string().trim().min(1)).min(1).optional(),
    concept: z.string().trim().min(1, 'O conceito é obrigatório').optional(),
    questionCount: z.number().int().min(1).max(90).optional(),
}).refine((data) => !(data.subject && data.subjects), {
    message: 'Informe matéria ou lista de matérias, não ambos',
}).refine((data) => !data.concept || data.subject, {
    message: 'A matéria é obrigatória quando um conceito é informado',
});

export type GenerateSimuladoInput = z.infer<typeof generateSimuladoSchema>;