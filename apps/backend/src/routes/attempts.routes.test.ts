import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// --- Mock do Prisma usado pelo creditar-coins.middleware ---
vi.mock('../lib/prisma', () => ({
  prisma: {
    studentProfile: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    attempt: {
      count: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

// --- Mock do service usado pelo attempt.controller ---
vi.mock('../services/attempt.service', () => ({
  attemptService: {
    submitAttempt: vi.fn(),
  },
}));

// Importa a rota e os módulos mockados só depois dos mocks registrados
import attemptsRouter from './attempts.routes';
import { prisma } from '../lib/prisma';
import { attemptService } from '../services/attempt.service';

const prismaMock = vi.mocked(prisma, true);
const submitAttemptMock = vi.mocked(attemptService.submitAttempt);

const JWT_SECRET_TEST = 'chave-jwt-apenas-para-testes';

// UUIDs v4 válidos exigidos pelo submitAttemptSchema (zod v4 valida a versão)
const QUESTION_ID = '11111111-1111-4111-8111-111111111111';
const ALTERNATIVE_ID = '22222222-2222-4222-8222-222222222222';
const ATTEMPT_ID = '33333333-3333-4333-8333-333333333333';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/attempts', attemptsRouter);
  return app;
}

function tokenFor(userId: string) {
  return jwt.sign({}, JWT_SECRET_TEST, {
    subject: userId,
    expiresIn: '24h',
    algorithm: 'HS256',
  });
}

function corpoValido(extra: Record<string, unknown> = {}) {
  return {
    answers: [
      { questionId: QUESTION_ID, selectedAlternativeId: ALTERNATIVE_ID },
    ],
    ...extra,
  };
}

describe('POST /attempts/:id/submit (rota + middleware de coins + controller)', () => {
  let app: express.Express;

  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', JWT_SECRET_TEST);
    vi.clearAllMocks();
    app = buildApp();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('credita coins, chama o service e devolve o total ganho', async () => {
    const studentProfile = { id: 'student-1', userId: 'user-1' };

    prismaMock.studentProfile.findUnique.mockResolvedValue(studentProfile);
    prismaMock.attempt.count.mockResolvedValue(0);
    prismaMock.attempt.findUnique.mockResolvedValue({
      id: ATTEMPT_ID,
      coinsCredited: false,
      mockExam: { studentId: 'student-1' },
      answers: [],
    });
    submitAttemptMock.mockResolvedValue({
      score: 50,
      earnedPoints: 4,
      coinsCredited: true,
    });

    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send(corpoValido());

    expect(res.status).toBe(200);
    // 1 (fácil) + 3 (difícil) = 4
    expect(res.body.totalCoinsGanho).toBe(4);
    expect(res.body.score).toBe(50);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.studentProfile.update).not.toHaveBeenCalled();
    expect(prismaMock.attempt.update).not.toHaveBeenCalled();
    expect(submitAttemptMock).toHaveBeenCalledOnce();
    expect(submitAttemptMock).toHaveBeenCalledWith(
      ATTEMPT_ID,
      expect.objectContaining({ answers: expect.any(Array) }),
    );
  });

  it('sem token retorna 401 e não chama o service', async () => {
    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .send(corpoValido());

    expect(res.status).toBe(401);
    expect(submitAttemptMock).not.toHaveBeenCalled();
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('corpo inválido (sem answers) retorna 400 antes do middleware de coins', async () => {
    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Dados inválidos');
    expect(prismaMock.studentProfile.findUnique).not.toHaveBeenCalled();
    expect(submitAttemptMock).not.toHaveBeenCalled();
  });

  it('quando creditarCoins=false pula o crédito mas ainda chama o service', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({
      id: 'student-1',
      userId: 'user-1',
    });
    prismaMock.attempt.findUnique.mockResolvedValue({
      id: ATTEMPT_ID,
      coinsCredited: false,
      mockExam: { studentId: 'student-1' },
      answers: [],
    });
    submitAttemptMock.mockResolvedValue({
      score: 70,
      earnedPoints: 0,
      coinsCredited: false,
    });

    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send(corpoValido({ creditarCoins: false }));

    expect(res.status).toBe(200);
    expect(res.body.totalCoinsGanho).toBeUndefined();
    expect(prismaMock.attempt.count).not.toHaveBeenCalled();
    expect(submitAttemptMock).toHaveBeenCalledOnce();
    expect(submitAttemptMock).toHaveBeenCalledWith(
      ATTEMPT_ID,
      expect.objectContaining({ creditarCoins: false }),
    );
  });

  it('bloqueia com 400 quando já pontuou 2 vezes em 24h', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({
      id: 'student-1',
      userId: 'user-1',
    });
    prismaMock.attempt.count.mockResolvedValue(2);
    prismaMock.attempt.findUnique.mockResolvedValue({
      id: ATTEMPT_ID,
      coinsCredited: false,
      mockExam: { studentId: 'student-1' },
      answers: [],
    });

    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send(corpoValido());

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Limite diário atingido');
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.studentProfile.update).not.toHaveBeenCalled();
    expect(prismaMock.attempt.update).not.toHaveBeenCalled();
    expect(submitAttemptMock).not.toHaveBeenCalled();
  });

  it('retorna 403 quando a tentativa é de outro estudante', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({
      id: 'student-1',
      userId: 'user-1',
    });
    prismaMock.attempt.count.mockResolvedValue(0);
    prismaMock.attempt.findUnique.mockResolvedValue({
      id: ATTEMPT_ID,
      coinsCredited: false,
      mockExam: { studentId: 'outro-student' },
      answers: [],
    });

    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send(corpoValido());

    expect(res.status).toBe(403);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(submitAttemptMock).not.toHaveBeenCalled();
  });

  it('retorna 400 quando os coins já foram creditados antes', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({
      id: 'student-1',
      userId: 'user-1',
    });
    prismaMock.attempt.count.mockResolvedValue(0);
    prismaMock.attempt.findUnique.mockResolvedValue({
      id: ATTEMPT_ID,
      coinsCredited: true,
      mockExam: { studentId: 'student-1' },
      answers: [],
    });

    const res = await request(app)
      .post(`/attempts/${ATTEMPT_ID}/submit`)
      .set('Authorization', `Bearer ${tokenFor('user-1')}`)
      .send(corpoValido());

    expect(res.status).toBe(400);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(submitAttemptMock).not.toHaveBeenCalled();
  });
});

describe('GET /attempts/coins/elegibilidade', () => {
  let app: express.Express;

  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', JWT_SECRET_TEST);
    vi.clearAllMocks();
    app = buildApp();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sem token retorna 401', async () => {
    const res = await request(app).get('/attempts/coins/elegibilidade');

    expect(res.status).toBe(401);
    expect(prismaMock.studentProfile.findUnique).not.toHaveBeenCalled();
  });

  it('retorna 404 quando o perfil de estudante não existe', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .get('/attempts/coins/elegibilidade')
      .set('Authorization', `Bearer ${tokenFor('user-1')}`);

    expect(res.status).toBe(404);
    expect(prismaMock.attempt.findMany).not.toHaveBeenCalled();
  });

  it('podeCreditar=true quando ainda não pontuou nas últimas 24h', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({ id: 'student-1', userId: 'user-1' });
    prismaMock.attempt.findMany.mockResolvedValue([]);

    const res = await request(app)
      .get('/attempts/coins/elegibilidade')
      .set('Authorization', `Bearer ${tokenFor('user-1')}`);

    expect(res.status).toBe(200);
    expect(res.body.podeCreditar).toBe(true);
    expect(res.body.pontuadasNaJanela).toBe(0);
    expect(res.body.limiteDiario).toBe(2);
  });

  it('podeCreditar=true quando pontuou apenas 1 vez na janela', async () => {
    prismaMock.studentProfile.findUnique.mockResolvedValue({ id: 'student-1', userId: 'user-1' });
    prismaMock.attempt.findMany.mockResolvedValue([
      { updatedAt: new Date() },
    ]);

    const res = await request(app)
      .get('/attempts/coins/elegibilidade')
      .set('Authorization', `Bearer ${tokenFor('user-1')}`);

    expect(res.status).toBe(200);
    expect(res.body.podeCreditar).toBe(true);
    expect(res.body.pontuadasNaJanela).toBe(1);
  });

  it('podeCreditar=false com motivo e tempo para reiniciar quando pontuou 2 vezes', async () => {
    // A pontuação mais antiga foi há 10h; a janela reinicia em ~14h.
    const dezHorasAtras = new Date(Date.now() - 10 * 60 * 60 * 1000);
    prismaMock.studentProfile.findUnique.mockResolvedValue({ id: 'student-1', userId: 'user-1' });
    prismaMock.attempt.findMany.mockResolvedValue([
      { updatedAt: dezHorasAtras },
      { updatedAt: new Date() },
    ]);

    const res = await request(app)
      .get('/attempts/coins/elegibilidade')
      .set('Authorization', `Bearer ${tokenFor('user-1')}`);

    expect(res.status).toBe(200);
    expect(res.body.podeCreditar).toBe(false);
    expect(res.body.motivo).toBe('LIMITE_DIARIO');
    expect(res.body.pontuadasNaJanela).toBe(2);
    expect(typeof res.body.reiniciaEm).toBe('string');
    // Resta ~14h (840 min). Verifica a faixa para não depender do relógio exato.
    expect(res.body.reiniciaEmMinutos).toBeGreaterThan(800);
    expect(res.body.reiniciaEmMinutos).toBeLessThanOrEqual(840);
  });
});
