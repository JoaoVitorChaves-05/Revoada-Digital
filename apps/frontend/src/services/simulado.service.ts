import { api } from './api';

// Fonte das questões erradas no modo "apenas questões que errei".
export type FonteErradas = 'LAST' | 'LAST_3' | 'ALL';

// Opções de personalização enviadas ao backend em /simulados/generate.
// subject/concept/difficulty são filtros livres e combináveis.
export interface OpcoesGerarSimulado {
  subject?: string;
  subjects?: string[];
  concept?: string;
  difficulty?: number; // 1=Fácil, 2=Médio, 3=Difícil
  questionCount?: number;
  onlyMistakes?: {
    source: FonteErradas;
    fillWithOthers: boolean;
    allowFewer?: boolean;
  };
}

// Códigos de negócio devolvidos pelo backend (ver SimuladoError no backend).
export type SimuladoErroCode =
  | 'INSUFFICIENT_QUESTIONS'
  | 'NO_MISTAKES_FOUND'
  | 'FEW_MISTAKES';

// Erro tipado de geração, para a tela decidir qual aviso mostrar.
export class SimuladoGeracaoError extends Error {
  readonly code: SimuladoErroCode;
  readonly availableCount?: number;

  constructor(code: SimuladoErroCode, message: string, availableCount?: number) {
    super(message);
    this.name = 'SimuladoGeracaoError';
    this.code = code;
    this.availableCount = availableCount;
  }
}

// Tipos do fluxo de simulado (alinhados ao backend).
export interface AlternativaApi {
  id: string;
  text: string;
  isCorrect: boolean;
  questionId: string;
}

export interface QuestaoApi {
  id: string;
  text: string;
  // subject/concept sao listas no backend (uma questao pode ser multi-materia).
  subject: string[];
  concept: string[];
  alternatives: AlternativaApi[];
}

export interface MockExamQuestionApi {
  position: number;
  question: QuestaoApi;
}

export interface AttemptApi {
  id: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  correctAnswers: number | null;
  totalQuestions: number | null;
  earnedPoints: number | null;
  answers: Array<{
    questionId: string;
    selectedAlternativeId: string | null;
    isCorrect: boolean | null;
  }>;
  mockExam: {
    id: string;
    name: string;
    questions: MockExamQuestionApi[];
  };
}

export interface CoinsElegibilidade {
  podeCreditar: boolean;
  motivo?: string;
  mensagem?: string;
  pontuadasNaJanela: number;
  limiteDiario: number;
  reiniciaEm?: string;
  reiniciaEmMinutos?: number;
}

export interface RespostaSubmit {
  questionId: string;
  selectedAlternativeId: string | null;
}

export interface HistoricoItem {
  id: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';
  score: number | null;
  correctAnswers: number | null;
  totalQuestions: number | null;
  earnedPoints: number | null;
  submittedAt: string | null;
  mockExam: { id: string; name: string };
}

class SimuladoService {
  // Descobre o studentId (StudentProfile) a partir do userId logado.
  async getStudentId(userId: string): Promise<string | null> {
    const resp = await api.get(`/users/${userId}`);
    return resp.data?.studentProfile?.id ?? null;
  }

  // Lista conceitos distintos de uma materia (extraidos das questoes do banco).
  // O backend nao filtra por subject, entao buscamos um lote grande e filtramos no cliente.
  async listarConceitos(subject: string): Promise<string[]> {
    const resp = await api.get('/questions', { params: { page: 1, limit: 1000 } });
    const corpo = resp.data;
    // subject/concept sao arrays (String[]): a questao entra se a lista de
    // materias contiver a materia pedida; os conceitos sao achatados numa lista.
    const questoes = (Array.isArray(corpo) ? corpo : corpo?.data ?? []) as Array<{
      subject?: string[];
      concept?: string[];
    }>;
    const conceitos = questoes
      .filter((q) => Array.isArray(q.subject) && q.subject.includes(subject))
      .flatMap((q) => (Array.isArray(q.concept) ? q.concept : []));
    return Array.from(new Set(conceitos)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  async gerar(studentId: string, opcoes: OpcoesGerarSimulado) {
    try {
      const corpo = {
        studentId,
        ...(opcoes.subject ? { subject: opcoes.subject } : {}),
        ...(opcoes.subjects ? { subjects: opcoes.subjects } : {}),
        ...(opcoes.concept ? { concept: opcoes.concept } : {}),
        ...(opcoes.difficulty !== undefined ? { difficulty: opcoes.difficulty } : {}),
        ...(opcoes.questionCount !== undefined ? { questionCount: opcoes.questionCount } : {}),
        ...(opcoes.onlyMistakes ? { onlyMistakes: opcoes.onlyMistakes } : {}),
      };
      const resp = await api.post('/simulados/generate', corpo);
      return resp.data as { id: string };
    } catch (err: unknown) {
      const data = (err as { response?: { data?: unknown } })?.response?.data as
        | { code?: SimuladoErroCode; error?: string; availableCount?: number }
        | undefined;
      if (data?.code) {
        throw new SimuladoGeracaoError(
          data.code,
          data.error ?? 'Não foi possível gerar o simulado.',
          data.availableCount,
        );
      }
      throw err;
    }
  }

  // Cria uma tentativa a partir do mockExamId.
  async criarTentativa(mockExamId: string) {
    const resp = await api.post('/attempts', { mockExamId });
    return resp.data as { id: string };
  }

  async criarSimuladoComQuestoes(studentId: string, name: string, questionIds: string[]) {
    const resp = await api.post('/simulados', { studentId, name, questionIds });
    return resp.data as { id: string };
  }

  // Busca a tentativa com as questoes para responder.
  async getTentativa(attemptId: string): Promise<AttemptApi> {
    const resp = await api.get(`/attempts/${attemptId}`);
    return resp.data as AttemptApi;
  }

  async salvarResposta(
    attemptId: string,
    questionId: string,
    selectedAlternativeId: string,
  ) {
    const resp = await api.put(`/attempts/${attemptId}/answers`, {
      questionId,
      selectedAlternativeId,
    });
    return resp.data;
  }

  // Historico de tentativas do aluno (pelo userId do usuario logado).
  async listarHistorico(userId: string): Promise<HistoricoItem[]> {
    const resp = await api.get('/attempts', { params: { userId } });
    const corpo = resp.data;
    return (Array.isArray(corpo) ? corpo : corpo?.data ?? []) as HistoricoItem[];
  }

  // Submete as respostas e recebe o resultado (score, acertos, pontos).
  // creditarCoins: quando false, o aluno optou por nao creditar coins deste simulado.
  async submeter(attemptId: string, answers: RespostaSubmit[], creditarCoins = true) {
    const resp = await api.post(`/attempts/${attemptId}/submit`, { answers, creditarCoins });
    return resp.data;
  }

  // Verifica se o aluno pode creditar coins agora (limite de 2 por 24h).
  async verificarElegibilidadeCoins(): Promise<CoinsElegibilidade> {
    const resp = await api.get('/attempts/coins/elegibilidade');
    return resp.data as CoinsElegibilidade;
  }
}

export const simuladoService = new SimuladoService();