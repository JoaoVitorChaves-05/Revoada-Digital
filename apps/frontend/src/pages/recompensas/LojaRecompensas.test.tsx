import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LojaRecompensas } from './LojaRecompensas';

vi.mock('../../hooks/useSaldoCoins', () => ({
  useSaldoCoins: () => ({
    saldo: null,
    carregando: false,
    erro: false,
    recarregar: vi.fn(),
  }),
}));

describe('LojaRecompensas', () => {
  it('permite selecionar recompensa quando o saldo cobre o custo', () => {
    render(<LojaRecompensas saldoPontos={300} />);

    expect(screen.getByRole('button', { name: 'Resgatar recompensa' })).toBeEnabled();
    expect(screen.getByText('Após o resgate: 0 pontos no saldo.')).toBeInTheDocument();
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
    expect(screen.queryByRole('heading', { name: 'Vale-livro de R$ 50' })).not.toBeInTheDocument();
  });
});
