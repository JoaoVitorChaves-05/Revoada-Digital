import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlocoRadar } from './BlocoRadar';

describe('BlocoRadar', () => {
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

    expect(screen.queryByText('EM BREVE')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico de Simulados' }));
    expect(onVerHistoricoQuestoes).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Simulados em andamento' }));
    expect(onVerSimuladosEmAndamento).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Montar meu simulado' })).toBeInTheDocument();
  });
});
