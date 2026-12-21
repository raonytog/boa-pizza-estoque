import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  History,
  Home,
  LogOut,
  Package,
  PackageMinus,
  PackagePlus,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/features/shared/lib/utils';
import { Button } from '@/features/shared/components/ui/Button';
import { ThemeToggle } from '@/features/shared/components/layout/ThemeToggle';
import { OfflineBanner } from '@/features/shared/components/layout/OfflineBanner';
import { useAuth } from '@/features/auth/hooks/useAuth';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  mobile: boolean;
}

const navItems: NavItem[] = [
  { to: '/', label: 'Início', icon: Home, mobile: true },
  { to: '/produtos', label: 'Produtos', icon: Package, mobile: true },
  { to: '/entrada', label: 'Entrada', icon: PackagePlus, mobile: true },
  { to: '/entradas', label: 'Entradas', icon: ClipboardList, mobile: false },
  { to: '/baixa', label: 'Baixa', icon: PackageMinus, mobile: true },
  { to: '/baixas', label: 'Histórico', icon: History, mobile: false },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3, mobile: true },
  { to: '/configuracoes', label: 'Ajustes', icon: Settings, mobile: false },
];

const mobileNavItems = navItems.filter((item) => item.mobile);

export function AppShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Ir para o conteúdo principal
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur print:hidden">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img
              src="/brand/logo.png"
              alt="Logo Boa Pizza"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full border border-border bg-white object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-foreground sm:text-base">
                Boa Pizza Estoque
              </p>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                Pizzaria &amp; Lanchonete Boa Pizza
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <NavLink
              to="/configuracoes"
              aria-label="Configurações"
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden',
                  isActive && 'border-primary bg-primary text-primary-foreground hover:bg-primary',
                )
              }
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            </NavLink>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={isSigningOut}
              aria-label="Sair da conta"
              className="px-3"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{isSigningOut ? 'Saindo...' : 'Sair'}</span>
            </Button>
          </div>
        </div>
      </header>

      <OfflineBanner />

      <div className="flex">
        <aside
          aria-label="Menu principal"
          className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r border-border bg-card p-3 md:flex print:hidden"
        >
          <nav className="flex flex-1 flex-col gap-1.5">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted',
                  )
                }
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main
          id="conteudo-principal"
          className="min-w-0 flex-1 px-3 pt-5 pb-24 sm:px-4 md:px-8 md:pb-8"
        >
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Navegação inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur md:hidden print:hidden"
      >
        <div className="grid grid-cols-5">
          {mobileNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
