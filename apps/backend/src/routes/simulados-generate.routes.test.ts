import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import simuladosRouter from './simulados.routes';
import { simuladoGenerationService } from '../services/simulado-generation.service';
import { SimuladoError } from '../errors/simulado.error';

vi.mock('../services/simulado-generation.service', () => ({
    simuladoGenerationService: {
        generate: vi.fn(),
    },
}));

const generateMock = vi.mocked(simuladoGenerationService.generate);

const app = express();
app.use(express.json());
app.use('/simulados', simuladosRouter);

describe('POST /simulados/generate', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it('retorna 201 com o simulado gerado', async () => {
        const simulado = { id: 's1', name: 'Revisão de erros' };
        generateMock.mockResolvedValue(simulado as never);

        const response = await request(app)
            .post('/simulados/generate')
            .send({ studentId: 'aluno-1', onlyMistakes: { source: 'ALL' } });

        expect(response.status).toBe(201);
        expect(response.body).toEqual(simulado);
    });

    it('retorna 400 quando o corpo falha na validação do schema', async () => {
        const response = await request(app)
            .post('/simulados/generate')
            .send({ concept: 'Função Afim' }); // sem studentId e sem subject

        expect(response.status).toBe(400);
        expect(generateMock).not.toHaveBeenCalled();
    });

    it('retorna 422 e o code NO_MISTAKES_FOUND quando não há erradas', async () => {
        generateMock.mockRejectedValue(
            new SimuladoError('NO_MISTAKES_FOUND', 'Não foram encontradas questões erradas', 0),
        );

        const response = await request(app)
            .post('/simulados/generate')
            .send({ studentId: 'aluno-1', onlyMistakes: { source: 'LAST' } });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe('NO_MISTAKES_FOUND');
    });

    it('retorna 422 com availableCount quando há poucas erradas', async () => {
        generateMock.mockRejectedValue(
            new SimuladoError('FEW_MISTAKES', 'Há poucas questões erradas', 3),
        );

        const response = await request(app)
            .post('/simulados/generate')
            .send({ studentId: 'aluno-1', onlyMistakes: { source: 'ALL' } });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe('FEW_MISTAKES');
        expect(response.body.availableCount).toBe(3);
    });

    it('retorna 422 para INSUFFICIENT_QUESTIONS', async () => {
        generateMock.mockRejectedValue(
            new SimuladoError('INSUFFICIENT_QUESTIONS', 'Questões insuficientes para gerar o simulado'),
        );

        const response = await request(app)
            .post('/simulados/generate')
            .send({ studentId: 'aluno-1', subject: 'Matemática', concept: 'Função Afim' });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe('INSUFFICIENT_QUESTIONS');
        expect(response.body).not.toHaveProperty('availableCount');
    });

    it('retorna 500 para erro inesperado', async () => {
        generateMock.mockRejectedValue(new Error('falha de banco'));

        const response = await request(app)
            .post('/simulados/generate')
            .send({ studentId: 'aluno-1', onlyMistakes: { source: 'ALL' } });

        expect(response.status).toBe(500);
    });
});
