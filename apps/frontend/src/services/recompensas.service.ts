import { api } from './api';

// Id fixo do reward "Planner de estudos digital" (ver seed planner-reward.ts
// no backend). O frontend usa este id para identificar o planner no catalogo e
// nos resgates. Precisa bater exatamente com o id do seed.
export const PLANNER_REWARD_ID = '00000000-0000-4000-8000-000000000214';

// Caminho do PDF do planner servido como asset estatico (apps/frontend/public).
export const PLANNER_PDF_URL = '/PlannerRevoada.pdf';

export interface RewardApi {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
}

export interface RedemptionApi {
  id: string;
  rewardId: string;
  pointsSpent: number;
  createdAt: string;
}

export interface RedeemResultApi {
  redemption: RedemptionApi;
  balance: number;
}

// Codigos de erro de negocio do backend (ver reward.error.ts).
export type RecompensaErroCode =
  | 'INSUFFICIENT_POINTS'
  | 'REWARD_NOT_FOUND'
  | 'REWARD_INACTIVE'
  | 'OUT_OF_STOCK'
  | 'STUDENT_NOT_FOUND'
  | 'REWARD_CHANGED';

export class RecompensaError extends Error {
  readonly code: RecompensaErroCode;

  constructor(code: RecompensaErroCode, message: string) {
    super(message);
    this.name = 'RecompensaError';
    this.code = code;
  }
}

class RecompensasService {
  // Catalogo de recompensas disponiveis.
  async listarCatalogo(): Promise<RewardApi[]> {
    const resp = await api.get('/rewards/catalog');
    return resp.data as RewardApi[];
  }

  // Resgates do aluno logado.
  async listarResgates(): Promise<RedemptionApi[]> {
    const resp = await api.get('/rewards/redemptions');
    return resp.data as RedemptionApi[];
  }

  // Resgata uma recompensa; desconta os pontos no backend.
  // Em erro de negocio, lanca RecompensaError com o code do backend.
  async resgatar(rewardId: string): Promise<RedeemResultApi> {
    try {
      const resp = await api.post('/rewards/redeem', { rewardId });
      return resp.data as RedeemResultApi;
    } catch (err: unknown) {
      const data = (err as { response?: { data?: unknown } })?.response?.data as
        | { code?: RecompensaErroCode; error?: string }
        | undefined;
      if (data?.code) {
        throw new RecompensaError(data.code, data.error ?? 'Não foi possível resgatar.');
      }
      throw err;
    }
  }

  // Dispara o download do PDF do planner no navegador.
  baixarPlanner(): void {
    const link = document.createElement('a');
    link.href = PLANNER_PDF_URL;
    link.download = 'PlannerRevoada.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export const recompensasService = new RecompensasService();
