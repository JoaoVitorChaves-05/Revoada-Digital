import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Home,
  BookOpen,
  FileText,
  Users,
  MessageCircle,
  Gift,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import iconContainer from '../assets/icons/icon-container.png';
import { UserMenu } from './UserMenu';
import { useSaldoCoins } from '../hooks/useSaldoCoins';
import { useAuth } from '../auth/useAuth';

/**
 * Cabecalho padrao das telas logadas.
 * - Navegacao: painel lateral (drawer) a esquerda, aberto por um botao.
 * - Conta: menu dropdown no avatar, a direita (UserMenu).
 *
 * Navega por conta propria (useNavigate) e marca a aba atual a partir da URL
 * (useLocation). Nao recebe mais props de navegacao nem de usuario: o estado de
 * sessao vem do AuthContext.
 */
type Aba = 'Início' | 'Disciplinas' | 'Simulados' | 'Comunidade' | 'Chat' | 'Recompensas' | 'Aprovações';

type ItemMenu = {
  rotulo: Aba;
  icone: React.ReactNode;
  destino: string;
  somenteLogado?: boolean;
  somenteAdmin?: boolean;
};

const NAV_ITENS: ItemMenu[] = [
  { rotulo: 'Início', icone: <Home size={18} />, destino: '/dashboard' },
  { rotulo: 'Disciplinas', icone: <BookOpen size={18} />, destino: '/disciplinas' },
  { rotulo: 'Simulados', icone: <FileText size={18} />, destino: '/simulado/gerar' },
  { rotulo: 'Comunidade', icone: <Users size={18} />, destino: '/comunidade' },
  { rotulo: 'Chat', icone: <MessageCircle size={18} />, destino: '/chat', somenteLogado: true },
  { rotulo: 'Recompensas', icone: <Gift size={18} />, destino: '/recompensas' },
  {
    rotulo: 'Aprovações',
    icone: <ShieldCheck size={18} />,
    destino: '/admin/aprovacoes',
    somenteAdmin: true,
  },
];

/**
 * Deriva a aba ativa a partir do caminho atual. Usa o prefixo da rota para que
 * sub-rotas (ex.: /comunidade/:postId, /simulado/gerar) marquem a aba certa.
 */
function abaAtivaPorRota(pathname: string): Aba | undefined {
  if (pathname.startsWith('/dashboard')) return 'Início';
  if (pathname.startsWith('/disciplinas')) return 'Disciplinas';
  if (pathname.startsWith('/simulado')) return 'Simulados';
  if (pathname.startsWith('/comunidade')) return 'Comunidade';
  if (pathname.startsWith('/chat')) return 'Chat';
  if (pathname.startsWith('/recompensas')) return 'Recompensas';
  if (pathname.startsWith('/admin/aprovacoes')) return 'Aprovações';
  return undefined;
}

export function HeaderApp() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { estaLogado, usuario } = useAuth();
  const [aberto, setAberto] = useState(false);
  const { saldo } = useSaldoCoins();

  const ativo = abaAtivaPorRota(pathname);

  // Fecha o drawer com a tecla Esc (acessibilidade).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Navega e fecha o drawer.
  function ir(destino: string) {
    return () => {
      setAberto(false);
      navigate(destino);
    };
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6">
        {/* Esquerda: botao do menu lateral + logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-label="Abrir menu"
            aria-expanded={aberto}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-indigo-900 transition hover:bg-slate-100"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-900 text-sm">
              <img src={iconContainer} alt="Revoada Digital" />
            </div>
            <span className="font-[Sora] text-base font-extrabold">
              <span className="text-orange-500">Revoada</span><span className="text-indigo-900">Digital</span>
            </span>
          </div>
        </div>

        {/* Direita: saldo de coins (Learn-to-Earn) + menu de conta */}
        <div className="flex items-center gap-3">
          {saldo !== null && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700 ring-1 ring-amber-200"
              aria-label={`Saldo de pontos: ${saldo.toLocaleString('pt-BR')} pontos`}
              title="Seus pontos (Learn-to-Earn)"
            >
              <Coins size={16} className="text-amber-500" aria-hidden="true" />
              {saldo.toLocaleString('pt-BR')}
            </span>
          )}
          <UserMenu />
        </div>
      </header>

      {/* Overlay */}
      {aberto && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40"
          onClick={() => setAberto(false)}
          aria-hidden="true"
        />
      )}

      {/* Drawer lateral esquerdo: apenas navegacao */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-72 flex-col bg-white shadow-xl transition-transform duration-200 ${
          aberto ? 'translate-x-0' : '-translate-x-full'
        }`}
        role="dialog"
        aria-label="Menu de navegação"
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <span className="font-[Sora] text-base font-extrabold">
            <span className="text-orange-500">Revoada</span><span className="text-indigo-900">Digital</span>
          </span>
          <button
            type="button"
            onClick={() => setAberto(false)}
            aria-label="Fechar menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">Navegação</p>
          {NAV_ITENS.map((item) => {
            if (item.somenteLogado && !estaLogado) return null;
            if (item.somenteAdmin && usuario?.profileType !== 'ADMIN') return null;
            const ativoCls = item.rotulo === ativo ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50';
            return (
              <button
                key={item.rotulo}
                type="button"
                onClick={ir(item.destino)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${ativoCls}`}
              >
                {item.icone}
                {item.rotulo}
                {item.rotulo === ativo && <span className="ml-auto h-2 w-2 rounded-full bg-orange-500" />}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
