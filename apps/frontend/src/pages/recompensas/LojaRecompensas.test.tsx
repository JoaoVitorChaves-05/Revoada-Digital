import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LojaRecompensas } from './LojaRecompensas';
import {
  recompensasService,
  RecompensaError,
  PLANNER_REWARD_ID,
} from '../../services/recompensas.service';

const recarregarSaldoMock = vi.fn();

// HeaderApp depende de router/auth e nao e o foco destes testes: stub simples.
vi.mock('../../components/HeaderApp', () => ({
  HeaderApp: () => null,
}));

vi.mock('../../hooks/useSaldoCoins', () => ({
  useSaldoCoins: () => ({
    saldo: null,
    carregando: false,
    erro: false,
    recarregar: recarregarSaldoMock,
  }),
}));

vi.mock('../../services/recompensas.service', async () => {
  const actual = await vi.importActual<typeof import('../../services/recompensas.service')>(
    '../../services/recompensas.service',
  );
  return {
    ...actual,
    recompensasService: {
      listarResgates: vi.fn(),
      resgatar: vi.fn(),
      baixarPlanner: vi.fn(),
      listarCatalogo: vi.fn(),
    },
  };
});

const listarResgates = vi.mocked(recompensasService.listarResgates);
const resgatar = vi.mocked(recompensasService.resgatar);
const baixarPlanner = vi.mocked(recompensasService.baixarPlanner);

function resgateDoPlanner() {
  return {
    id: 'rg-1',
    rewardId: PLANNER_REWARD_ID,
    pointsSpent: 300,
    createdAt: '2026-11-08T12:00:00.000Z',
  };
}

describe('LojaRecompensas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Por padrao: aluno ainda nao resgatou nada.
    listarResgates.mockResolvedValue([]);
  });

  it('bloqueia recompensas sem pontos suficientes ou esgotadas', () => {
    render(<LojaRecompensas saldoPontos={499} />);

    expect(screen.getByRole('button', { name: 'Faltam 1 pontos' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Indisponível' })).toBeDisabled();
  });

  it('filtra a loja para mostrar somente recompensas resgatáveis', () => {
    render(<LojaRecompensas saldoPontos={300} />);

    fireEvent.click(screen.getByLabelText('Apenas as que posso resgatar'));

    expect(screen.getByRole('heading', { name: 'Planner de estudos digital' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Mentoria individual · 30 min' })).not.toBeInTheDocument();
  });

  it('resgata o planner, atualiza o saldo e baixa o PDF', async () => {
    resgatar.mockResolvedValue({ redemption: resgateDoPlanner(), balance: 0 });
    render(<LojaRecompensas saldoPontos={300} />);

    // Filtra para isolar o card do planner e evitar ambiguidade de botoes.
    fireEvent.click(screen.getByLabelText('Apenas as que posso resgatar'));
    fireEvent.click(screen.getByRole('button', { name: 'Resgatar recompensa' }));

    await waitFor(() => expect(resgatar).toHaveBeenCalledWith(PLANNER_REWARD_ID));
    expect(baixarPlanner).toHaveBeenCalledOnce();
    expect(recarregarSaldoMock).toHaveBeenCalled();
    // Apos resgatar, o botao vira "Baixar planner".
    expect(await screen.findByRole('button', { name: 'Baixar planner' })).toBeInTheDocument();
  });

  it('mostra "Baixar planner" quando o aluno já resgatou (sem cobrar)', async () => {
    listarResgates.mockResolvedValue([resgateDoPlanner()]);
    render(<LojaRecompensas saldoPontos={0} />);

    const botao = await screen.findByRole('button', { name: 'Baixar planner' });
    fireEvent.click(botao);

    expect(baixarPlanner).toHaveBeenCalledOnce();
    expect(resgatar).not.toHaveBeenCalled();
  });

  it('avisa quando faltam pontos para resgatar o planner', async () => {
    resgatar.mockRejectedValue(new RecompensaError('INSUFFICIENT_POINTS', 'sem pontos'));
    render(<LojaRecompensas saldoPontos={300} />);

    fireEvent.click(screen.getByLabelText('Apenas as que posso resgatar'));
    fireEvent.click(screen.getByRole('button', { name: 'Resgatar recompensa' }));

    expect(await screen.findByText(/não tem pontos suficientes/i)).toBeInTheDocument();
    expect(baixarPlanner).not.toHaveBeenCalled();
  });
});
