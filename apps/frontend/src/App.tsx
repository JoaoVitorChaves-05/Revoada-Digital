import { useState } from 'react'
import './App.css'
import { HomeScreen } from './screens/HomeScreen'
import { CadastroScreen } from './screens/CadastroScreen'
import { LoginScreen, type UsuarioLogado } from './screens/LoginScreen'
import { RedefinirScreen } from './screens/RedefinirScreen'
import { VerificarEmailScreen } from './screens/VerificarEmailScreen'
import ComunidadePostScreen from './screens/comunidadepostscreen'
import PostDetalheScreen from './screens/PostDetalheScreen'
import { ResultPage } from './pages/Simulado/result_simulado.page'
import { HistoryPage } from './pages/Simulado/historico_simulados.page'
import { PainelDesempenhoPage } from './pages/PainelDesempenho.page'
import { ChatPage } from './pages/Chat/ChatPage'
import { DashboardPage } from './pages/Dashboard.page'
import { GerarSimulado } from './pages/Simulado/GerarSimulado'
import { FazerSimulado } from './pages/Simulado/FazerSimulado'
import { PerfilScreen } from './screens/PerfilScreen'
import { ConfiguracoesScreen } from './screens/ConfiguracoesScreen'
import { DisciplinasScreen } from './screens/DisciplinasScreen'
import { LojaRecompensas } from './pages/Recompensas/LojaRecompensas'
import { MeusResgates } from './pages/Recompensas/MeusResgates'
import { DonationScreen } from './screens/DonationScreen'


// Identidade de teste do chat (6=a): usuários fixos para simular as duas pontas
// na demo. Substituir pelo usuário autenticado (JWT) no Bloco B (6=b).
// IDs reais de estudantes de teste existentes no banco (seed-chat-students).
// Provisório para testar a conversa; substituir pelo usuário autenticado.
const CHAT_TEST_USERS = [
  { id: 'a6e67b2b-788f-4674-908f-a96f5b0338ab', label: 'Aluno Teste Um' },
  { id: '56c04b54-4763-4147-bbbf-7335784f7ec7', label: 'Aluno Teste Dois' },
]

type Screen =
  | 'home'
  | 'cadastro'
  | 'login'
  | 'redefinir'
  | 'result'
  | 'desempenho'
  | 'dashboard'
  | 'verificar-email'
  | 'comunidade'
  | 'chat'
  | 'post-detalhe'
  | 'gerar-simulado'
  | 'fazer-simulado'
  | 'historico'
  | 'perfil'
  | 'configuracoes'
  | 'disciplinas'
  | 'recompensas'
  | 'meus-resgates'
  | 'doacao'

const MATERIAS_POR_AREA: Record<string, string[]> = {
  Linguagens: ['Língua Portuguesa', 'Literatura', 'Inglês', 'Espanhol', 'Artes', 'Educação Física'],
  'Ciências Humanas': ['História', 'Geografia', 'Filosofia', 'Sociologia'],
  Matemática: ['Matemática'],
  'Ciências da Natureza': ['Biologia', 'Química', 'Física'],
}

function telaInicial(): Screen {
  if (typeof window !== 'undefined' && window.location.pathname === '/verificar-email') {
    return 'verificar-email'
  }
  return 'home'
}

function tokenDaUrl(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('token')
}

function App() {
  const [screen, setScreen] = useState<Screen>(telaInicial())
  const [emailToken] = useState<string | null>(tokenDaUrl())
  const [usuario, setUsuario] = useState<UsuarioLogado | null>(null)
  const [postSelecionado, setPostSelecionado] = useState<string | null>(null)
  const [attemptAtivo, setAttemptAtivo] = useState<string | null>(null)
  const [chatUserId, setChatUserId] = useState<string>(CHAT_TEST_USERS[0].id)
  const [geradorAutomatico, setGeradorAutomatico] = useState(false)
  const [materiasGerador, setMateriasGerador] = useState<string[] | undefined>()
  const [voltarGeradorPara, setVoltarGeradorPara] = useState<Screen>('home')
  const [voltarSimuladoPara, setVoltarSimuladoPara] = useState<Screen>('home')
  const [voltarResultadoPara, setVoltarResultadoPara] = useState<Screen>('home')

  const estaLogado = usuario !== null

  function abrirGeradorSimulado(
    automatico: boolean,
    subjects?: string[],
    voltarPara: Screen = 'home',
  ) {
    setGeradorAutomatico(automatico)
    setMateriasGerador(subjects)
    setVoltarGeradorPara(voltarPara)
    setScreen('gerar-simulado')
  }

  function estudarArea(area: string) {
    abrirGeradorSimulado(true, MATERIAS_POR_AREA[area], 'dashboard')
  }

  function logout() {
    localStorage.removeItem('usuarioLogado')
    setUsuario(null)
    setScreen('home')
  }

  const menuProps = {
    onPerfil: () => setScreen('perfil'),
    onConfiguracoes: () => setScreen('configuracoes'),
    onMeusResgates: () => setScreen('meus-resgates'),
    onLogout: logout,
  }

  function navegarMenu(destino: string) {
    if (destino === 'simulados') {
      abrirGeradorSimulado(false, undefined, screen)
      return
    }
    const rotas: Record<string, Screen> = {
      inicio: 'dashboard',
      disciplinas: 'disciplinas',
      comunidade: 'comunidade',
      chat: 'chat',
      recompensas: 'recompensas',
    }
    const proxima = rotas[destino]
    if (proxima) setScreen(proxima)
  }

  if (screen === 'verificar-email') {
    return (
      <VerificarEmailScreen
        token={emailToken}
        onIrParaLogin={() => {
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', '/')
          }
          setScreen('login')
        }}
      />
    )
  }

  if (screen === 'cadastro') return <CadastroScreen onBack={() => setScreen('home')} />
  if (screen === 'login') {
    return (
      <LoginScreen
        onBack={() => setScreen('home')}
        onForgot={() => setScreen('redefinir')}
        onLoginSuccess={(user) => {
          setUsuario(user)
          setScreen('dashboard')
        }}
      />
    )
  }
  if (screen === 'redefinir') return <RedefinirScreen onBack={() => setScreen('login')} />
  if (screen === 'doacao') {
    return (
      <DonationScreen
        onBack={() => setScreen('home')}
        onCheckout={(url) => window.location.assign(url)}
      />
    )
  }

  // --- Area logada: Comunidade / Chat / Detalhe do post ---
  if (screen === 'comunidade') {
    return (
      <ComunidadePostScreen
        isLoggedIn={estaLogado}
        userName={usuario?.full_name}
        userId={usuario?.id}
        onBack={() => setScreen('home')}
        onInicio={() => setScreen('dashboard')}
        onDisciplinas={() => setScreen('disciplinas')}
        onChat={() => setScreen('chat')}
        onSimulados={() => abrirGeradorSimulado(false, undefined, 'comunidade')}
        onRecompensas={() => setScreen('recompensas')}
        onMeusResgates={() => setScreen('meus-resgates')}
        onViewPost={(postId: string) => { setPostSelecionado(postId); setScreen('post-detalhe') }}
        onPerfil={menuProps.onPerfil}
        onConfiguracoes={menuProps.onConfiguracoes}
        onLogout={menuProps.onLogout}
      />
    )
  }

  if (screen === 'chat') {
    return (
      <ChatPage
        onBack={() => setScreen('comunidade')}
        currentUserId={chatUserId}
        testUsers={CHAT_TEST_USERS}
        onSwitchUser={setChatUserId}
      />
    )
  }

  if (screen === 'post-detalhe' && postSelecionado) {
    return (
      <PostDetalheScreen
        postId={postSelecionado}
        isLoggedIn={estaLogado}
        userName={usuario?.full_name}
        userId={usuario?.id}
        onBack={() => setScreen('comunidade')}
        onInicio={() => setScreen('dashboard')}
        onDisciplinas={() => setScreen('disciplinas')}
        onSimulados={() => abrirGeradorSimulado(false, undefined, 'post-detalhe')}
        onComunidade={() => setScreen('comunidade')}
        onChat={() => setScreen('chat')}
        onRecompensas={() => setScreen('recompensas')}
        onMeusResgates={() => setScreen('meus-resgates')}
        onPerfil={menuProps.onPerfil}
        onConfiguracoes={menuProps.onConfiguracoes}
        onLogout={menuProps.onLogout}
      />
    )
  }

  if (screen === 'desempenho') {
    return <PainelDesempenhoPage onBack={() => setScreen('dashboard')} />
  }
  
if (screen === 'disciplinas') {
  if (!usuario) { setScreen('login'); return null }
  return (
    <DisciplinasScreen
      userName={usuario.full_name}
      onNavigate={navegarMenu}
      onMeusResgates={() => setScreen('meus-resgates')}
      onEstudar={(disciplinaId) => console.log('estudar', disciplinaId)} // ligar à tela de questões depois
      onPraticarRedacao={() => console.log('redação')}                   // idem
      onPerfil={menuProps.onPerfil}
      onConfiguracoes={menuProps.onConfiguracoes}
      onLogout={menuProps.onLogout}
    />
  )
}

  if (screen === 'recompensas') {
    if (!usuario) { setScreen('login'); return null }
    return (
      <LojaRecompensas
        userName={usuario.full_name}
        onMeusResgates={() => setScreen('meus-resgates')}
        onInicio={() => setScreen('dashboard')}
        onDisciplinas={() => setScreen('disciplinas')}
        onSimulados={() => abrirGeradorSimulado(false, undefined, 'recompensas')}
        onComunidade={() => setScreen('comunidade')}
        onChat={() => setScreen('chat')}
        onPerfil={menuProps.onPerfil}
        onConfiguracoes={menuProps.onConfiguracoes}
        onLogout={menuProps.onLogout}
      />
    )
  }

  if (screen === 'meus-resgates') {
    if (!usuario) { setScreen('login'); return null }
    return (
      <MeusResgates
        userName={usuario.full_name}
        onVoltar={() => setScreen('recompensas')}
        onInicio={() => setScreen('dashboard')}
        onDisciplinas={() => setScreen('disciplinas')}
        onSimulados={() => abrirGeradorSimulado(false, undefined, 'meus-resgates')}
        onComunidade={() => setScreen('comunidade')}
        onChat={() => setScreen('chat')}
        onPerfil={menuProps.onPerfil}
        onConfiguracoes={menuProps.onConfiguracoes}
        onLogout={menuProps.onLogout}
      />
    )
  }

  if (screen === 'dashboard') {
    return (
      <DashboardPage
        onBack={() => setScreen('comunidade')}
        onVerEstatisticas={() => setScreen('desempenho')}
        userName={usuario?.full_name}
        userId={usuario?.id}
        onContinueAttempt={(attemptId) => {
          setAttemptAtivo(attemptId)
          setVoltarSimuladoPara('dashboard')
          setScreen('fazer-simulado')
        }}
        onSimulados={() => abrirGeradorSimulado(false, undefined, 'dashboard')}
        onComunidade={() => setScreen('comunidade')}
        onChat={() => setScreen('chat')}
        onDisciplinas={() => setScreen('disciplinas')}
        onRecompensas={() => setScreen('recompensas')}
        onMeusResgates={() => setScreen('meus-resgates')}
        onPerfil={menuProps.onPerfil}
        onConfiguracoes={menuProps.onConfiguracoes}
        onLogout={menuProps.onLogout}
        onNavigate={navegarMenu}
        onEstudar={estudarArea}
        onMontarSimulado={() => abrirGeradorSimulado(true, undefined, 'dashboard')}
        onVerHistoricoQuestoes={() => setScreen('historico')}
        onVerSimuladosEmAndamento={() => setScreen('historico')}
      />
    )
  }

  // --- Fluxo de simulado (apenas aluno logado) ---
  if (screen === 'gerar-simulado') {
    if (!usuario) { setScreen('login'); return null }
    return (
      <GerarSimulado
        userId={usuario.id}
        automatico={geradorAutomatico}
        subjects={materiasGerador}
        onBack={() => setScreen(voltarGeradorPara)}
        onIniciar={(attemptId) => {
          setAttemptAtivo(attemptId)
          setVoltarSimuladoPara('gerar-simulado')
          setScreen('fazer-simulado')
        }}
      />
    )
  }

  if (screen === 'fazer-simulado' && attemptAtivo) {
    return (
      <FazerSimulado
        attemptId={attemptAtivo}
        onFinalizar={(attemptId) => {
          setAttemptAtivo(attemptId)
          setVoltarResultadoPara(voltarSimuladoPara)
          setScreen('result')
        }}
        onVoltar={() => setScreen(voltarSimuladoPara)}
      />
    )
  }

  if (screen === 'historico') {
    if (!usuario) { setScreen('login'); return null }
    // Usa a tela de historico da feature Dashboard (HistoryPage), que resolve o
    // aluno via Servico_Sessao (agora conectado ao usuario logado).
    return (
      <HistoryPage
        onBack={() => setScreen('dashboard')}
        onContinue={(attemptId) => {
          setAttemptAtivo(attemptId)
          setVoltarSimuladoPara('historico')
          setScreen('fazer-simulado')
        }}
        onVerGabarito={(attemptId) => {
          setAttemptAtivo(attemptId)
          setVoltarResultadoPara('historico')
          setScreen('result')
        }}
      />
    )
  }

  if (screen === 'perfil') {
    if (!usuario) { setScreen('login'); return null }
    return <PerfilScreen userId={usuario.id} onBack={() => setScreen('comunidade')} />
  }

  if (screen === 'configuracoes') {
    return <ConfiguracoesScreen onBack={() => setScreen('comunidade')} />
  }

  if (screen === 'result' && attemptAtivo) {
    return (
      <div>
        <button onClick={() => setScreen(voltarResultadoPara)} style={{ margin: '10px' }}>
          Voltar
        </button>
        <ResultPage attemptId={attemptAtivo} />
      </div>
    )
  }

  // Tela padrão (Home)
  return (
    <HomeScreen
      onCadastro={() => setScreen('cadastro')}
      onLogin={() => setScreen('login')}
      onDoar={() => setScreen('doacao')}
    />
  )
}

export default App
