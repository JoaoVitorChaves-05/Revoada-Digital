import { Request, Response } from 'express';
import { simuladoGenerationService } from '../services/simulado-generation.service';
import { SimuladoError } from '../errors/simulado.error';

export async function generateSimulado(req: Request, res: Response) {
    try {
        const simulado = await simuladoGenerationService.generate(req.body);
        return res.status(201).json(simulado);
    } catch (error) {
        if (error instanceof SimuladoError) {
            // Todos os erros de negócio aqui são 422: a requisição está bem-formada,
            // mas uma regra impede gerar o simulado. O front distingue pelo `code`.
            return res.status(422).json({
                code: error.code,
                error: error.message,
                // Presente em FEW_MISTAKES: quantas erradas o aluno tem.
                ...(error.availableCount !== undefined
                    ? { availableCount: error.availableCount }
                    : {}),
            });
        }
        return res.status(500).json({ error: 'Erro ao gerar simulado' });
    }
}
