import { useNavigate } from 'react-router-dom';
import { Dashboard } from '../pages/dashboard/Dashboard';

/**
 * Wrapper de rota do Dashboard ("Início"). O cabeçalho e o menu de conta
 * navegam sozinhos (HeaderApp/UserMenu); aqui só ligamos as ações internas da
 * página (ver estatísticas, ver disciplinas, estudar) à navegação por URL.
 */
export function DashboardRoute() {
  const navigate = useNavigate();

  function estudar(disciplina: string) {
    const materiasPorArea: Record<string, string[]> = {
      Linguagens: ['Língua Portuguesa', 'Literatura', 'Inglês', 'Espanhol', 'Artes', 'Educação Física'],
      'Ciências Humanas': ['História', 'Geografia', 'Filosofia', 'Sociologia'],
      Matemática: ['Matemática'],
      'Ciências da Natureza': ['Biologia', 'Química', 'Física'],
    };
    navigate('/simulado/gerar', {
      state: { automatico: true, subjects: materiasPorArea[disciplina] },
    });
  }

  return (
    <Dashboard
      onVerEstatisticas={() => navigate('/desempenho')}
      onVerDisciplinas={() => navigate('/disciplinas')}
      onRevisarErradas={() => navigate('/simulado/gerar?modo=erradas')}
      onEstudarDisciplina={estudar}
      onMontarSimulado={() => navigate('/simulado/gerar', { state: { automatico: true } })}
      onContinueAttempt={(attemptId) => navigate(`/simulado/fazer/${attemptId}`)}
      onVerHistoricoQuestoes={() => navigate('/simulado/historico')}
      onVerSimuladosEmAndamento={() => navigate('/simulado/historico')}
    />
  );
}