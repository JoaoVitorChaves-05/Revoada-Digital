import { Request, Response } from 'express';
import { attemptService } from '../services/attempt.service';
import { prisma } from '../lib/prisma';

const LIMITE_DIARIO = 2;
const JANELA_MS = 24 * 60 * 60 * 1000;

// Informa se o aluno pode creditar coins agora. Quando não pode por limite
// diário, diz quando a janela reinicia (24h após a tentativa pontuada mais
// antiga ainda dentro da janela). Mesma regra do creditarCoinsMiddleware.
export async function getCoinsElegibilidade(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Usuário não autenticado.' });
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!studentProfile) {
      return res.status(404).json({ error: 'Perfil de estudante não encontrado para este usuário.' });
    }

    const desdeInicioJanela = new Date(Date.now() - JANELA_MS);
    const tentativasPontuadas = await prisma.attempt.findMany({
      where: {
        mockExam: { studentId: studentProfile.id },
        coinsCredited: true,
        updatedAt: { gte: desdeInicioJanela },
      },
      select: { updatedAt: true },
      orderBy: { updatedAt: 'asc' },
    });

    if (tentativasPontuadas.length < LIMITE_DIARIO) {
      return res.status(200).json({
        podeCreditar: true,
        pontuadasNaJanela: tentativasPontuadas.length,
        limiteDiario: LIMITE_DIARIO,
      });
    }

    // Já atingiu o limite: a janela reinicia 24h após a pontuação mais antiga.
    const maisAntiga = tentativasPontuadas[0].updatedAt;
    const reiniciaEm = new Date(maisAntiga.getTime() + JANELA_MS);
    const faltaMs = Math.max(0, reiniciaEm.getTime() - Date.now());
    const faltaMinutos = Math.ceil(faltaMs / 60000);

    return res.status(200).json({
      podeCreditar: false,
      motivo: 'LIMITE_DIARIO',
      mensagem: `Você já creditou coins em ${LIMITE_DIARIO} simulados nas últimas 24 horas.`,
      pontuadasNaJanela: tentativasPontuadas.length,
      limiteDiario: LIMITE_DIARIO,
      reiniciaEm: reiniciaEm.toISOString(),
      reiniciaEmMinutos: faltaMinutos,
    });
  } catch (error: any) {
    return res.status(500).json({
      error: 'Erro ao verificar elegibilidade de coins.',
      details: error instanceof Error ? error.message : 'Erro desconhecido',
    });
  }
}

export async function createAttempt(req: Request, res: Response) {
  try {
    const result = await attemptService.createAttempt(req.body);
    return res.status(201).json(result);
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao criar tentativa', details: error.message });
  }
}

export async function getAttemptsFromUser(req: Request, res: Response) {
  try {
    const userId = req.query.userId as string | undefined;

    if (userId) {
      const attempts = await attemptService.getUserAttempts(userId);
      return res.status(200).json(attempts);
    }
    
    return res.status(400).json({ error: 'Parâmetro userId é obrigatório' });
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao buscar tentativas', details: error.message });
  }
}

export async function readAttempt(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  try {
    const attempt = await attemptService.readAttempt(id);
    return res.status(200).json(attempt);
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao buscar tentativa', details: error.message });
  }
}

export async function saveAttemptAnswer(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  try {
    const result = await attemptService.saveAnswer(id, req.body);
    return res.status(200).json(result);
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao salvar resposta', details: error.message });
  }
}

export async function submitAttempt(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  try {
    const result = await attemptService.submitAttempt(id, req.body);
    const totalCoinsGanho = result.coinsCredited
      ? result.earnedPoints
      : undefined;
    return res.status(200).json({ ...result, totalCoinsGanho });
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao entregar avaliação', details: error.message });
  }
}

export async function deleteAttempt(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  try {
    await attemptService.deleteAttempt(id);
    return res.status(204).send();
  } catch (error: any) {
    return res.status(400).json({ error: 'Erro ao remover tentativa', details: error.message });
  }
}