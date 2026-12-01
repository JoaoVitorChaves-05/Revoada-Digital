import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlocoRadar } from './BlocoRadar';

describe('BlocoRadar', () => {
  it('mostra o item de revisão como placeholder quando não há handler', () => {
    render(<BlocoRadar />);
    expect(screen.getByText('Revisão recomendada de questões erradas')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Revisão recomendada de questões erradas/i }),
    ).not.toBeInTheDocument();
  });

  it('torna o item de revisão clicável e aciona o handler', () => {
    const onRevisarErradas = vi.fn();
    render(<BlocoRadar onRevisarErradas={onRevisarErradas} />);

    fireEvent.click(screen.getByRole('button', {
      name: /Revisão recomendada de questões erradas/i,
    }));
    expect(onRevisarErradas).toHaveBeenCalledTimes(1);
  });

  it('mostra ações para histórico e simulados em andamento', () => {
    const onVerHistoricoQuestoes = vi.fn();
    const onVerSimuladosEmAndamento = vi.fn();
    render(
      <BlocoRadar
        onVerHistoricoQuestoes={onVerHistoricoQuestoes}
        onVerSimuladosEmAndamento={onVerSimuladosEmAndamento}
        onMontarSimulado={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Histórico de Simulados' }));
    expect(onVerHistoricoQuestoes).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Simulados em andamento' }));
    expect(onVerSimuladosEmAndamento).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Montar meu simulado' })).toBeInTheDocument();
  });

  it('aciona onMontarSimulado no botão "Montar meu simulado"', () => {
    const onMontarSimulado = vi.fn();
    render(<BlocoRadar onMontarSimulado={onMontarSimulado} />);

    fireEvent.click(screen.getByRole('button', { name: 'Montar meu simulado' }));
    expect(onMontarSimulado).toHaveBeenCalledTimes(1);
  });
});
