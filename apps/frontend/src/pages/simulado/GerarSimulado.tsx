import { useState, useEffect } from 'react';
import './GerarSimulado.css';
import {
  simuladoService,
  SimuladoGeracaoError,
  type FonteErradas,
  type OpcoesGerarSimulado,
} from '../../services/simulado.service';

type GerarSimuladoProps = {
  userId: string;
  onIniciar: (attemptId: string) => void;
  onBack?: () => void;
  iniciarComErradas?: boolean;
  automatico?: boolean;
  subjects?: string[];
};

const MATERIAS = [
  { value: 'Matemática', label: 'Matemática' },
  { value: 'Língua Portuguesa', label: 'Língua Portuguesa' },
  { value: 'Literatura', label: 'Literatura' },
  { value: 'Física', label: 'Física' },
  { value: 'Química', label: 'Química' },
  { value: 'Biologia', label: 'Biologia' },
  { value: 'História', label: 'História' },
  { value: 'Geografia', label: 'Geografia' },
  { value: 'Filosofia', label: 'Filosofia' },
  { value: 'Sociologia', label: 'Sociologia' },
  { value: 'Artes', label: 'Artes' },
  { value: 'Educação Física', label: 'Educação Física' },
  { value: 'Inglês', label: 'Inglês' },
  { value: 'Espanhol', label: 'Espanhol' },
];

const DIFICULDADES = [
  { value: '', label: 'Qualquer dificuldade' },
  { value: '1', label: 'Fácil' },
  { value: '2', label: 'Médio' },
  { value: '3', label: 'Difícil' },
];

const FONTES: { value: FonteErradas; label: string }[] = [
  { value: 'LAST', label: 'Apenas o último simulado' },
  { value: 'LAST_3', label: 'Os últimos 3 simulados' },
  { value: 'ALL', label: 'Todos os simulados que já fiz' },
];

export function GerarSimulado({
  userId,
  onIniciar,
  onBack,
  iniciarComErradas = false,
  automatico = false,
  subjects,
}: GerarSimuladoProps) {
  const [materia, setMateria] = useState('');
  const [concept, setConcept] = useState('');
  const [quantidadeQuestoes, setQuantidadeQuestoes] = useState('8');
  const [conceitos, setConceitos] = useState<string[]>([]);
  const [carregandoConceitos, setCarregandoConceitos] = useState(false);
  const [dificuldade, setDificuldade] = useState('');
  const [apenasErradas, setApenasErradas] = useState(iniciarComErradas);
  const [fonte, setFonte] = useState<FonteErradas>('ALL');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [poucasErradas, setPoucasErradas] = useState<number | null>(null);

  useEffect(() => {
    if (automatico || !materia) {
      setConceitos([]);
      setConcept('');
      return;
    }
    let ativo = true;
    setCarregandoConceitos(true);
    setConcept('');
    simuladoService
      .listarConceitos(materia)
      .then((lista) => { if (ativo) setConceitos(lista); })
      .catch(() => { if (ativo) setConceitos([]); })
      .finally(() => { if (ativo) setCarregandoConceitos(false); });
    return () => { ativo = false; };
  }, [materia, automatico]);

  function montarOpcoes(
    questionCount: number,
    extra: { fillWithOthers?: boolean; allowFewer?: boolean },
  ): OpcoesGerarSimulado {
    return {
      questionCount,
      ...(automatico
        ? subjects?.length
          ? { subjects }
          : {}
        : materia
          ? { subject: materia }
          : {}),
      concept: concept || undefined,
      difficulty: dificuldade ? Number(dificuldade) : undefined,
      onlyMistakes: apenasErradas
        ? {
            source: fonte,
            fillWithOthers: extra.fillWithOthers ?? false,
            allowFewer: extra.allowFewer ?? false,
          }
        : undefined,
    };
  }

  async function gerarEComecar(extra: { fillWithOthers?: boolean; allowFewer?: boolean }) {
    setErro(null);
    setPoucasErradas(null);
    const questionCount = Number(quantidadeQuestoes);
    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 90) {
      setErro('Escolha uma quantidade entre 1 e 90 questões.');
      return;
    }

    setCarregando(true);
    try {
      const studentId = await simuladoService.getStudentId(userId);
      if (!studentId) {
        throw new Error('Apenas alunos podem gerar simulados.');
      }
      const simulado = await simuladoService.gerar(
        studentId,
        montarOpcoes(questionCount, extra),
      );
      const tentativa = await simuladoService.criarTentativa(simulado.id);
      onIniciar(tentativa.id);
    } catch (err: unknown) {
      tratarErro(err);
    } finally {
      setCarregando(false);
    }
  }

  function tratarErro(err: unknown) {
    if (err instanceof SimuladoGeracaoError) {
      if (err.code === 'FEW_MISTAKES') {
        setPoucasErradas(err.availableCount ?? 0);
        return;
      }
      if (err.code === 'NO_MISTAKES_FOUND') {
        setErro('Não encontramos questões erradas com esses filtros. Tente ampliar a fonte ou remover filtros.');
        return;
      }
      if (err.code === 'INSUFFICIENT_QUESTIONS') {
        setErro(`Não há questões suficientes para esses filtros (são necessárias ${quantidadeQuestoes}). Tente outros.`);
        return;
      }
    }
    const msg =
      (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
      (err as Error)?.message ??
      'Não foi possível gerar o simulado.';
    setErro(msg);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    gerarEComecar({});
  }

  const conceitoObrigatorio = !automatico && !apenasErradas;
  const podeEnviar = !carregando &&
    (automatico || apenasErradas || Boolean(concept));

  return (
    <div className="gerar-simulado-container">
      <header className="gerar-simulado-header">
        <div className="logo-container">
          <span className="logo-revoada">Revoada</span>
          <span className="logo-digital">Digital</span>
        </div>
        <nav className="header-nav">
          {onBack && <a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>Voltar</a>}
          <a href="#simulados" className="ativo">Simulados</a>
        </nav>
      </header>

      <main className="gerar-simulado-main">
        <div className="apresentacao">
          <h1>A sua aprovação no ENEM começa praticando.</h1>
          <p>
            {automatico
              ? subjects?.length
                ? 'Gere um simulado aleatório da área escolhida.'
                : 'Gere um simulado aleatório com questões de todas as áreas.'
              : 'Personalize seu treino: escolha matéria, conteúdo, dificuldade ou revise seus erros.'}
          </p>
        </div>

        <div className="configuracao-card">
          <h2>{automatico ? 'Gerar Novo Simulado' : 'Personalizar simulado'}</h2>
          <form onSubmit={handleSubmit}>
            {automatico ? (
              <p>
                {subjects?.length
                  ? `Área selecionada: ${subjects.join(', ')}`
                  : 'Questões aleatórias de todas as áreas'}
              </p>
            ) : (
              <>
                <div className="form-group">
                  <label htmlFor="materia">Matéria</label>
                  <select id="materia" value={materia} onChange={(e) => setMateria(e.target.value)}>
                    <option value="">Todas as matérias</option>
                    {MATERIAS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="concept">Conteúdo</label>
                  <select
                    id="concept"
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    required={conceitoObrigatorio}
                    disabled={!materia || carregandoConceitos}
                  >
                    <option value="">
                      {!materia
                        ? 'Escolha a matéria primeiro...'
                        : carregandoConceitos
                          ? 'Carregando conteúdos...'
                          : conceitos.length === 0
                            ? 'Nenhum conteúdo disponível'
                            : apenasErradas
                              ? 'Qualquer conteúdo'
                              : 'Selecione um conteúdo...'}
                    </option>
                    {conceitos.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="question-count">Quantidade de questões (1 a 90)</label>
              <input
                id="question-count"
                name="questionCount"
                type="number"
                min={1}
                max={90}
                step={1}
                required
                value={quantidadeQuestoes}
                onChange={(event) => setQuantidadeQuestoes(event.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="dificuldade">Dificuldade</label>
              <select id="dificuldade" value={dificuldade} onChange={(e) => setDificuldade(e.target.value)}>
                {DIFICULDADES.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="toggle-linha">
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={apenasErradas}
                    onChange={(e) => {
                      setApenasErradas(e.target.checked);
                      setPoucasErradas(null);
                      setErro(null);
                    }}
                  />
                  <span className="toggle-trilho" aria-hidden="true" />
                </span>
                <span className="toggle-texto">Apenas questões que eu errei ou deixei em branco</span>
              </label>
            </div>

            {apenasErradas && (
              <div className="form-group fonte-erradas">
                <label htmlFor="fonte">Considerar erros de</label>
                <select id="fonte" value={fonte} onChange={(e) => setFonte(e.target.value as FonteErradas)}>
                  {FONTES.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            )}

            {erro && <p className="gerar-simulado-erro" role="alert">{erro}</p>}

            {poucasErradas !== null && (
              <div className="gerar-simulado-aviso" role="alert">
                <p>
                  Você tem apenas {poucasErradas} {poucasErradas === 1 ? 'questão errada' : 'questões erradas'} com
                  esses filtros, menos do que as {quantidadeQuestoes} de um simulado. O que você prefere?
                </p>
                <div className="gerar-simulado-aviso-acoes">
                  <button
                    type="button"
                    className="btn-secundario"
                    disabled={carregando}
                    onClick={() => gerarEComecar({ allowFewer: true })}
                  >
                    Fazer só com as {poucasErradas} disponíveis
                  </button>
                  <button
                    type="button"
                    className="btn-gerar"
                    disabled={carregando}
                    onClick={() => gerarEComecar({ fillWithOthers: true })}
                  >
                    Completar até {quantidadeQuestoes} com outras questões
                  </button>
                </div>
              </div>
            )}

            {poucasErradas === null && (
              <button type="submit" className="btn-gerar" disabled={!podeEnviar}>
                {carregando
                  ? 'Gerando...'
                  : automatico
                    ? 'Gerar e iniciar simulado'
                    : 'Começar a Praticar'}
              </button>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
