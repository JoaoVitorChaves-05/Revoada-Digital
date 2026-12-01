import { prisma } from '../lib/prisma';
import { AttemptStatus } from '@prisma/client';

export class AttemptRepository {
  async findByUserId(userId: string) {
    return prisma.attempt.findMany({
      where: {
        mockExam: {
          student: {
            userId,
          },
        },
      },
      include: {
        answers: true,
        mockExam: {
          select: {
            id: true,
            name: true,
            studentId: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: {
        startedAt: 'desc',
      },
    });
  }

  async create(mockExamId: string) {
    return prisma.attempt.create({
      data: {
        mockExamId,
        status: AttemptStatus.IN_PROGRESS,
      },
    });
  }

  async findById(id: string) {
    return prisma.attempt.findUnique({
      where: { id },
      include: {
        answers: true,
        mockExam: {
          include: {
            student: true,
            questions: {
              include: {
                question: {
                  include: {
                    alternatives: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async saveAnswer(data: {
    attemptId: string;
    questionId: string;
    selectedAlternativeId: string;
  }) {
    return prisma.attemptAnswer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: data.attemptId,
          questionId: data.questionId,
        },
      },
      create: {
        ...data,
        isCorrect: null,
        answeredAt: new Date(),
      },
      update: {
        selectedAlternativeId: data.selectedAlternativeId,
        isCorrect: null,
        answeredAt: new Date(),
      },
    });
  }

  /**
   * Executa a entrega da avaliação dentro de uma transação:
   * 1. Registra as respostas individuais em AttemptAnswer.
   * 2. Atualiza o status do Attempt para SUBMITTED com nota e estatísticas.
   * 3. Atualiza o saldo de pontos do StudentProfile quando houver crédito.
   */
  async submitAttemptTransaction(data: {
    attemptId: string;
    studentId: string;
    score: number;
    correctAnswers: number;
    totalQuestions: number;
    earnedPoints: number;
    coinsCredited: boolean;
    answers: {
      questionId: string;
      selectedAlternativeId?: string | null;
      isCorrect: boolean;
    }[];
  }) {
    return prisma.$transaction(async (tx) => {
      // 1. Gravar as respostas do aluno
      for (const answer of data.answers) {
        await tx.attemptAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: data.attemptId,
              questionId: answer.questionId,
            },
          },
          create: {
            attemptId: data.attemptId,
            questionId: answer.questionId,
            selectedAlternativeId: answer.selectedAlternativeId || null,
            isCorrect: answer.isCorrect,
            answeredAt: new Date(),
          },
          update: {
            selectedAlternativeId: answer.selectedAlternativeId || null,
            isCorrect: answer.isCorrect,
            answeredAt: new Date(),
          },
        });
      }

      // 2. Atualizar o registro da tentativa
      const updatedAttempt = await tx.attempt.update({
        where: { id: data.attemptId },
        data: {
          status: AttemptStatus.SUBMITTED,
          submittedAt: new Date(),
          score: data.score,
          correctAnswers: data.correctAnswers,
          totalQuestions: data.totalQuestions,
          earnedPoints: data.earnedPoints,
          coinsCredited: data.coinsCredited,
        },
      });

      // 3. Creditar pontos na mesma transação que entrega a tentativa
      if (data.earnedPoints > 0) {
        await tx.studentProfile.update({
          where: { id: data.studentId },
          data: {
            points: {
              increment: data.earnedPoints,
            },
          },
        });
      }

      return updatedAttempt;
    });
  }

  async delete(id: string) {
    return prisma.attempt.delete({ where: { id } });
  }
}