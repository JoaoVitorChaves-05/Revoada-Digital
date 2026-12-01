import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { GerarSimulado } from '../pages/simulado/GerarSimulado';
import { useAuth } from '../auth/useAuth';

/**
 * Rota de geração de simulado (/simulado/gerar). O userId vem do AuthContext;
 * ao iniciar, navega para a tela de execução com o attemptId na URL.
 *
 * O atalho "Revisão recomendada" da Dashboard entra por ?modo=erradas, que
 * abre a tela já com o modo "apenas questões erradas" marcado.
 */
export function GerarSimuladoRoute() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const { usuario } = useAuth();
  const iniciarComErradas = searchParams.get('modo') === 'erradas';
  return (
    <GerarSimulado
      userId={usuario?.id ?? ''}
      iniciarComErradas={iniciarComErradas}
      automatico={state?.automatico === true}
      subjects={Array.isArray(state?.subjects) ? state.subjects : undefined}
      onBack={() => navigate('/dashboard')}
      onIniciar={(attemptId) => navigate(`/simulado/fazer/${attemptId}`)}
    />
  );
}
