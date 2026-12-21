import { NavLink } from 'react-router-dom';
import { ClipboardList, PackagePlus } from 'lucide-react';
import { cn } from '@/features/shared/lib/utils';

export function StockEntriesNavTabs() {
  return (
    <div
      role="tablist"
      aria-label="Seções de entrada de mercadoria"
      className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-muted/40 p-1.5"
    >
      <NavLink
        to="/entrada"
        className={({ isActive }) =>
          cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            isActive
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )
        }
      >
        <PackagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Nova entrada</span>
      </NavLink>

      <NavLink
        to="/entradas"
        className={({ isActive }) =>
          cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            isActive
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )
        }
      >
        <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Lotes (Entradas)</span>
      </NavLink>
    </div>
  );
}
