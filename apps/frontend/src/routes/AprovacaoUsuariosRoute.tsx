import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { AprovacaoUsuarios } from '../pages/Admin/AprovacaoUsuarios';

export function AprovacaoUsuariosRoute() {
  const navigate = useNavigate();
  const { usuario } = useAuth();

  if (!usuario || usuario.profileType !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AprovacaoUsuarios
      adminId={usuario.id}
      onBack={() => navigate('/dashboard')}
    />
  );
}
