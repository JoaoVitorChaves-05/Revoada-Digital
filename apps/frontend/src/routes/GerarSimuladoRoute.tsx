import { useLocation, useNavigate } from 'react-router-dom';
import { GerarSimulado } from '../pages/simulado/GerarSimulado';
import { useAuth } from '../auth/useAuth';

/**
 * Rota de geração de simulado (/simulado/gerar). O userId vem do AuthContext;
 * ao iniciar, navega para a tela de execução com o attemptId na URL.
 */
export function GerarSimuladoRoute() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { usuario } = useAuth();
  return (
    <GerarSimulado
      userId={usuario?.id ?? ''}
      automatico={state?.automatico === true}
      subjects={Array.isArray(state?.subjects) ? state.subjects : undefined}
      onBack={() => navigate('/dashboard')}
      onIniciar={(attemptId) => navigate(`/simulado/fazer/${attemptId}`)}
    />
  );
}
