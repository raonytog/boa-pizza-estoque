import { NavLink } from 'react-router-dom';
import { History, PackageMinus } from 'lucide-react';
import { cn } from '@/features/shared/lib/utils';

export function StockExitsNavTabs() {
  return (
    <div
      role="tablist"
      aria-label="Seções de baixa de estoque"
      className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-muted/40 p-1.5"
    >
      <NavLink
        to="/baixa"
        className={({ isActive }) =>
          cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            isActive
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )
        }
      >
        <PackageMinus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Dar baixa</span>
      </NavLink>

      <NavLink
        to="/baixas"
        className={({ isActive }) =>
          cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            isActive
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )
        }
      >
        <History className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Histórico</span>
      </NavLink>
    </div>
  );
}
