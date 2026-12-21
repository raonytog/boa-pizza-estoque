import type { ReactNode } from 'react';
import { OfflineBanner } from '@/features/shared/components/layout/OfflineBanner';
import { ThemeToggle } from '@/features/shared/components/layout/ThemeToggle';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <OfflineBanner />
      <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>

        <main className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src="/brand/logo.png"
              alt="Logo Pizzaria & Lanchonete Boa Pizza"
              width={96}
              height={96}
              className="mb-3 h-24 w-24 rounded-full border border-border bg-white object-cover shadow-sm"
            />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Boa Pizza Estoque
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Controle de estoque da Pizzaria &amp; Lanchonete Boa Pizza
            </p>
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
