import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeaderApp } from './HeaderApp';
import { renderComProviders, seedUsuario } from '../test/router';

vi.mock('../hooks/useSaldoCoins', () => ({
  useSaldoCoins: () => ({
    saldo: null,
    carregando: false,
    erro: false,
    recarregar: vi.fn(),
  }),
}));

describe('HeaderApp', () => {
  afterEach(() => localStorage.clear());

  it('exibe o acesso às aprovações para administradores', () => {
    seedUsuario({ profileType: 'ADMIN' });
    renderComProviders(<HeaderApp />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));

    expect(screen.getByRole('button', { name: 'Aprovações' })).toBeInTheDocument();
  });

  it('não exibe o acesso às aprovações para estudantes', () => {
    seedUsuario({ profileType: 'STUDENT' });
    renderComProviders(<HeaderApp />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));

    expect(screen.queryByRole('button', { name: 'Aprovações' })).not.toBeInTheDocument();
  });
});
