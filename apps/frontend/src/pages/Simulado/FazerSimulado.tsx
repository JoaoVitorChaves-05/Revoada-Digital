import { useState, useEffect } from 'react';
import './FazerSimulado.css';
import { simuladoService, type AttemptApi } from '../../services/simulado.service';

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
  const [tempoSegundos, setTempoSegundos] = useState(0);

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

  const selecionar = async (alternativaId: string) => {
    setRespostas((atuais) => ({ ...atuais, [atual.id]: alternativaId }));
    setSalvandoResposta(true);
    setErro(null);
    try {
      await simuladoService.salvarResposta(attemptId, atual.id, alternativaId);
    } catch (err: any) {
      setErro(err?.response?.data?.details || err?.response?.data?.error || 'Não foi possível salvar sua resposta.');
    } finally {
      setSalvandoResposta(false);
    }
  };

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
      await simuladoService.submeter(attemptId, answers);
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
          <p className="questao-enunciado">{atual.text}</p>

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
                  <span className="alternativa-texto">{alt.text}</span>
                </label>
              );
            })}
          </div>

          {erro && <p style={{ color: '#b91c1c', marginTop: 10 }}>{erro}</p>}

          <div className="acoes-container">
            <button className="btn-proxima" onClick={handleProxima} disabled={!marcada || enviando || salvandoResposta}>
              {enviando ? 'Enviando...' : isUltima ? 'Finalizar Simulado' : 'Próxima Questão'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}