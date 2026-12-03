import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../auth/AuthContext';
import { STORAGE_KEY, type UsuarioLogado } from '../auth/authStore';
import { AprovacaoUsuariosRoute } from './AprovacaoUsuariosRoute';

function renderRota(profileType: UsuarioLogado['profileType']) {
  const usuario: UsuarioLogado = {
    id: 'user-test',
    email: 'teste@exemplo.com',
    full_name: 'Usuário de Teste',
    profileType,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(usuario));

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/aprovacoes']}>
        <Routes>
          <Route path="/dashboard" element={<div>Dashboard</div>} />
          <Route path="/admin/aprovacoes" element={<AprovacaoUsuariosRoute />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AprovacaoUsuariosRoute', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('redireciona usuários que não são administradores', () => {
    renderRota('STUDENT');

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Aprovação de Usuários')).not.toBeInTheDocument();
  });

  it('permite que um administrador abra a tela', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    );
    renderRota('ADMIN');

    expect(
      await screen.findByRole('heading', { name: 'Aprovação de Usuários' }),
    ).toBeInTheDocument();
  });
});
