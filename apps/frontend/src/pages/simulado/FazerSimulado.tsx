import { useState, useEffect } from 'react';
import './FazerSimulado.css';
import { simuladoService, type AttemptApi } from '../../services/simulado.service';
import { TextoComImagem } from '../../components/TextoComImagem';

// Transforma minutos restantes num texto amigável (ex: "2 h e 15 min").
function formatarTempoRestante(minutos: number): string {
  if (minutos <= 0) return 'menos de 1 minuto';
  const horas = Math.floor(minutos / 60);
  const min = minutos % 60;
  if (horas === 0) return `${min} min`;
  if (min === 0) return `${horas} h`;
  return `${horas} h e ${min} min`;
}

type FazerSimuladoProps = {
  attemptId: string;
  onFinalizar: (attemptId: string) => void;
};

export function FazerSimulado({ attemptId, onFinalizar }: FazerSimuladoProps) {
  const [attempt, setAttempt] = useState<AttemptApi | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const [indiceQuestaoAtual, setIndiceQuestaoAtual] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [tempoSegundos, setTempoSegundos] = useState(0);
  // O aluno escolhe se quer creditar os coins deste simulado (padrao: nao).
  const [creditarCoins, setCreditarCoins] = useState(false);
  // Mensagem de erro quando o aluno nao pode creditar (limite diario etc).
  const [erroCoins, setErroCoins] = useState<string | null>(null);
  // Evita cliques repetidos enquanto consulta a elegibilidade.
  const [verificandoCoins, setVerificandoCoins] = useState(false);

  // Carrega a tentativa (questoes reais) ao montar
  useEffect(() => {
    async function carregar() {
      try {
        const dados = await simuladoService.getTentativa(attemptId);
        setAttempt(dados);
      } catch (err: any) {
        setErro(err?.response?.data?.error || 'Não foi possível carregar o simulado.');
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [attemptId]);

  // Cronometro
  useEffect(() => {
    const timer = setInterval(() => setTempoSegundos((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatarTempo = (segundos: number) => {
    const min = Math.floor(segundos / 60).toString().padStart(2, '0');
    const seg = (segundos % 60).toString().padStart(2, '0');
    return `${min}:${seg}`;
  };

  if (carregando) return <div style={{ padding: 30 }}>Carregando simulado...</div>;
  if (erro) return <div style={{ padding: 30, color: '#b91c1c' }}>Erro: {erro}</div>;
  if (!attempt || attempt.mockExam.questions.length === 0) {
    return <div style={{ padding: 30 }}>Este simulado não possui questões.</div>;
  }

  const questoes = [...attempt.mockExam.questions].sort((a, b) => a.position - b.position);
  const total = questoes.length;
  const atual = questoes[indiceQuestaoAtual].question;
  const isUltima = indiceQuestaoAtual === total - 1;
  const marcada = respostas[atual.id];

  const selecionar = (alternativaId: string) => {
    setRespostas({ ...respostas, [atual.id]: alternativaId });
  };

  // Ao marcar a caixa, confirma no backend se o aluno pode creditar coins.
  // Se nao puder, mostra o motivo (e o tempo para reiniciar) e mantem desmarcada.
  async function alternarCreditarCoins(marcar: boolean) {
    if (!marcar) {
      setCreditarCoins(false);
      setErroCoins(null);
      return;
    }
    setVerificandoCoins(true);
    setErroCoins(null);
    try {
      const info = await simuladoService.verificarElegibilidadeCoins();
      if (info.podeCreditar) {
        setCreditarCoins(true);
      } else {
        let msg = info.mensagem || 'Você não pode creditar coins neste simulado.';
        if (info.reiniciaEmMinutos && info.reiniciaEmMinutos > 0) {
          msg += ` Você poderá creditar novamente em ${formatarTempoRestante(info.reiniciaEmMinutos)}.`;
        }
        setErroCoins(msg);
        setCreditarCoins(false);
      }
    } catch (err: any) {
      setErroCoins(err?.response?.data?.error || 'Não foi possível verificar se você pode creditar coins.');
      setCreditarCoins(false);
    } finally {
      setVerificandoCoins(false);
    }
  }

  async function handleProxima() {
    if (!isUltima) {
      setIndiceQuestaoAtual((p) => p + 1);
      return;
    }
    // Finalizar: envia todas as respostas
    setEnviando(true);
    setErro(null);
    try {
      const answers = questoes.map((mq) => ({
        questionId: mq.question.id,
        selectedAlternativeId: respostas[mq.question.id] ?? null,
      }));
      await simuladoService.submeter(attemptId, answers, creditarCoins);
      onFinalizar(attemptId);
    } catch (err: any) {
      setErro(err?.response?.data?.error || 'Não foi possível enviar o simulado.');
      setEnviando(false);
    }
  }

  return (
    <div className="fazer-simulado-container">
      <header className="fazer-simulado-header">
        <div className="logo-container">
          <span className="logo-revoada">Revoada</span>
          <span className="logo-digital">Digital</span>
        </div>
        <div className="cronometro">Tempo: {formatarTempo(tempoSegundos)}</div>
      </header>

      <main className="fazer-simulado-main">
        <div className="progresso-container">
          <span>Progresso: {indiceQuestaoAtual + 1} de {total}</span>
          <div className="barra-fundo">
            <div className="barra-preenchimento" style={{ width: `${((indiceQuestaoAtual + 1) / total) * 100}%` }}></div>
          </div>
        </div>

        <div className="questao-card">
          <h2 className="questao-header">Questão {indiceQuestaoAtual + 1}</h2>
          <TextoComImagem conteudo={atual.text} className="questao-enunciado" />

          <div className="alternativas-container">
            {atual.alternatives.map((alt, i) => {
              const letra = String.fromCharCode(65 + i);
              return (
                <label key={alt.id} className={`alternativa-item ${marcada === alt.id ? 'selecionada' : ''}`}>
                  <input
                    type="radio"
                    name={`questao-${atual.id}`}
                    value={alt.id}
                    checked={marcada === alt.id}
                    onChange={() => selecionar(alt.id)}
                  />
                  <span className="alternativa-letra">{letra})</span>
                  <TextoComImagem conteudo={alt.text} className="alternativa-texto" />
                </label>
              );
            })}
          </div>

          {isUltima && (
            <>
              <label className="creditar-coins-item">
                <input
                  type="checkbox"
                  checked={creditarCoins}
                  disabled={enviando || verificandoCoins}
                  onChange={(e) => alternarCreditarCoins(e.target.checked)}
                />
                <span>
                  {verificandoCoins ? 'Verificando...' : 'Creditar coins da minha tentativa'}
                </span>
              </label>
              {erroCoins && <p className="creditar-coins-erro">{erroCoins}</p>}
            </>
          )}

          {erro && <p style={{ color: '#b91c1c', marginTop: 10 }}>{erro}</p>}

          <div className="acoes-container">
            <button className="btn-proxima" onClick={handleProxima} disabled={!marcada || enviando}>
              {enviando ? 'Enviando...' : isUltima ? 'Finalizar Simulado' : 'Próxima Questão'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}