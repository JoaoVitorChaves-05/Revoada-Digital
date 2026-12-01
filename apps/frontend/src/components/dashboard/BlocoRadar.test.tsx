import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlocoRadar } from './BlocoRadar';

describe('BlocoRadar', () => {
  it('mostra o item de revisão como placeholder quando não há handler', () => {
    render(<BlocoRadar />);
    // O texto aparece, mas não como botão clicável de revisão.
    expect(screen.getByText('Revisão recomendada de questões erradas')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Revisão recomendada de questões erradas/i }),
    ).not.toBeInTheDocument();
  });

  it('torna o item de revisão clicável e aciona o handler', () => {
    const onRevisarErradas = vi.fn();
    render(<BlocoRadar onRevisarErradas={onRevisarErradas} />);

    const botao = screen.getByRole('button', {
      name: /Revisão recomendada de questões erradas/i,
    });
    fireEvent.click(botao);
    expect(onRevisarErradas).toHaveBeenCalledTimes(1);
  });

  it('aciona onMontarSimulado no botão "Montar meu simulado"', () => {
    const onMontarSimulado = vi.fn();
    render(<BlocoRadar onMontarSimulado={onMontarSimulado} />);

    fireEvent.click(screen.getByRole('button', { name: 'Montar meu simulado' }));
    expect(onMontarSimulado).toHaveBeenCalledTimes(1);
  });
});
