import { useState, useEffect } from 'react';
import { isAxiosError } from 'axios';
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

function mensagemErroSalvarResposta(error: unknown): string {
  const fallback = 'Não foi possível salvar sua resposta.';
  if (!isAxiosError<{ error?: unknown; details?: unknown }>(error)) return fallback;

  if (error.response?.status === 404) {
    return 'A API ainda não reconhece o salvamento de respostas. Reinicie ou atualize o backend.';
  }

  const details = error.response?.data?.details;
  if (typeof details === 'string') return details;
  if (Array.isArray(details)) {
    const messages = details.flatMap((detail) => {
      if (
        typeof detail === 'object'
        && detail !== null
        && 'message' in detail
        && typeof detail.message === 'string'
      ) {
        return [detail.message];
      }
      return [];
    });
    if (messages.length > 0) return messages.join(' ');
  }

  const apiError = error.response?.data?.error;
  if (typeof apiError === 'string') return apiError;
  if (!error.response) return 'Não foi possível conectar ao servidor para salvar sua resposta.';
  return fallback;
}

type FazerSimuladoProps = {
  attemptId: string;
  onFinalizar: (attemptId: string) => void;
  onVoltar: () => void;
};

export function FazerSimulado({ attemptId, onFinalizar, onVoltar }: FazerSimuladoProps) {
  const [attempt, setAttempt] = useState<AttemptApi | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [salvandoResposta, setSalvandoResposta] = useState(false);

  const [indiceQuestaoAtual, setIndiceQuestaoAtual] = useState(0);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [questoesPuladas, setQuestoesPuladas] = useState<Set<string>>(new Set());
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
        const respostasSalvas = dados.answers.reduce<Record<string, string>>((respostasAtuais, answer) => {
          if (answer.selectedAlternativeId) {
            respostasAtuais[answer.questionId] = answer.selectedAlternativeId;
          }
          return respostasAtuais;
        }, {});
        setRespostas(respostasSalvas);
        const questoesOrdenadas = [...dados.mockExam.questions].sort((a, b) => a.position - b.position);
        const primeiraPendente = questoesOrdenadas.findIndex(
          (item) => !respostasSalvas[item.question.id],
        );
        setIndiceQuestaoAtual(
          primeiraPendente >= 0 ? primeiraPendente : Math.max(questoesOrdenadas.length - 1, 0),
        );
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

  useEffect(() => {
    if (!attempt) return;
    const startedAt = Date.parse(attempt.startedAt);
    if (!Number.isNaN(startedAt)) {
      setTempoSegundos(Math.floor((Date.now() - startedAt) / 1000));
    }
  }, [attempt]);

  const formatarTempo = (segundos: number) => {
    const min = Math.floor(segundos / 60).toString().padStart(2, '0');
    const seg = (segundos % 60).toString().padStart(2, '0');
    return `${min}:${seg}`;
  };

  const botaoVoltar = (
    <button
      type="button"
      className="btn-voltar-simulado"
      onClick={onVoltar}
      disabled={salvandoResposta || enviando}
    >
      {salvandoResposta ? 'Salvando...' : '← Voltar'}
    </button>
  );

  if (carregando) {
    return <div style={{ padding: 30 }}>{botaoVoltar}<p>Carregando simulado...</p></div>;
  }
  if (erro && !attempt) {
    return <div style={{ padding: 30, color: '#b91c1c' }}>{botaoVoltar}<p>Erro: {erro}</p></div>;
  }
  if (!attempt || attempt.mockExam.questions.length === 0) {
    return <div style={{ padding: 30 }}>{botaoVoltar}<p>Este simulado não possui questões.</p></div>;
  }

  const questoes = [...attempt.mockExam.questions].sort((a, b) => a.position - b.position);
  const total = questoes.length;
  const atual = questoes[indiceQuestaoAtual].question;
  const isUltima = indiceQuestaoAtual === total - 1;
  const marcada = respostas[atual.id];
  const respondidas = questoes.filter(({ question }) => respostas[question.id]).length;
  const puladas = questoes.filter(
    ({ question }) => !respostas[question.id] && questoesPuladas.has(question.id),
  ).length;
  const naoRespondidas = total - respondidas - puladas;

  const selecionar = async (alternativaId: string) => {
    setRespostas((atuais) => ({ ...atuais, [atual.id]: alternativaId }));
    setQuestoesPuladas((atuais) => {
      const atualizadas = new Set(atuais);
      atualizadas.delete(atual.id);
      return atualizadas;
    });
    setSalvandoResposta(true);
    setErro(null);
    try {
      await simuladoService.salvarResposta(attemptId, atual.id, alternativaId);
    } catch (err: unknown) {
      setErro(mensagemErroSalvarResposta(err));
    } finally {
      setSalvandoResposta(false);
    }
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

  function handlePular() {
    setQuestoesPuladas((atuais) => new Set(atuais).add(atual.id));
    if (!isUltima) {
      setIndiceQuestaoAtual((indice) => indice + 1);
      return;
    }

    const proximaPendente = questoes.findIndex(
      ({ question }, indice) => (
        indice !== indiceQuestaoAtual
        && !respostas[question.id]
        && !questoesPuladas.has(question.id)
      ),
    );
    if (proximaPendente >= 0) setIndiceQuestaoAtual(proximaPendente);
  }

  async function handleProxima() {
    if (!isUltima) {
      setIndiceQuestaoAtual((p) => p + 1);
      return;
    }
    const semResposta = total - respondidas;
    if (semResposta > 0 && !window.confirm(
      `Ainda há ${semResposta} ${semResposta === 1 ? 'questão sem resposta' : 'questões sem resposta'}. Deseja finalizar mesmo assim?`,
    )) {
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
        <div className="fazer-simulado-header-left">
          {botaoVoltar}
          <div className="logo-container">
            <span className="logo-revoada">Revoada</span>
            <span className="logo-digital">Digital</span>
          </div>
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
                    disabled={salvandoResposta || enviando}
                    onChange={() => void selecionar(alt.id)}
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
            <button
              type="button"
              className="btn-pular"
              onClick={handlePular}
              disabled={enviando || salvandoResposta}
            >
              Pular questão
            </button>
            <button
              type="button"
              className="btn-proxima"
              onClick={handleProxima}
              disabled={(!marcada && !isUltima) || enviando || salvandoResposta}
            >
              {enviando ? 'Enviando...' : isUltima ? 'Finalizar Simulado' : 'Próxima Questão'}
            </button>
          </div>
        </div>

        <section className="questoes-simulado-card" aria-label="Acompanhamento de questões">
          <div className="questoes-simulado-cabecalho">
            <h2>Questões do simulado</h2>
            <span>{total} questões</span>
          </div>

          <div className="questoes-contadores" aria-live="polite">
            <span className="questoes-contador respondida">{respondidas} respondidas</span>
            <span className="questoes-contador pulada">{puladas} puladas</span>
            <span className="questoes-contador pendente">{naoRespondidas} não respondidas</span>
          </div>

          <div className="questoes-navegacao-grid">
            {questoes.map(({ question }, indice) => {
              const status = indice === indiceQuestaoAtual
                ? 'atual'
                : respostas[question.id]
                  ? 'respondida'
                  : questoesPuladas.has(question.id)
                    ? 'pulada'
                    : 'pendente';
              const statusLabel = {
                atual: 'Atual',
                respondida: 'Respondida',
                pulada: 'Pulada',
                pendente: 'Não respondida',
              }[status];

              return (
                <button
                  key={question.id}
                  type="button"
                  className={`questao-numero ${status}`}
                  onClick={() => setIndiceQuestaoAtual(indice)}
                  disabled={enviando || salvandoResposta}
                  aria-label={`Questão ${indice + 1}: ${statusLabel}`}
                  aria-current={status === 'atual' ? 'step' : undefined}
                >
                  {indice + 1}
                </button>
              );
            })}
          </div>

          <div className="questoes-legenda" aria-label="Legenda do acompanhamento">
            <span><i className="respondida" />Respondida</span>
            <span><i className="pulada" />Pulada</span>
            <span><i className="pendente" />Não respondida</span>
            <span><i className="atual" />Atual</span>
          </div>
          <p className="questoes-ajuda">Acompanhe seu andamento e identifique as questões que ficaram para depois.</p>
        </section>
      </main>
    </div>
  );
}