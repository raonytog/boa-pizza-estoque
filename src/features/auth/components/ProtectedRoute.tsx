import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { InactivityGuard } from '@/features/auth/components/InactivityGuard';
import { AppShell } from '@/features/shared/components/layout/AppShell';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-foreground"
      >
        <img
          src="/brand/logo.png"
          alt="Logo Boa Pizza"
          width={64}
          height={64}
          className="h-16 w-16 rounded-full border border-border bg-white object-cover"
        />
        <p className="text-base font-medium text-muted-foreground">Verificando acesso...</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <InactivityGuard>
      <AppShell>{children}</AppShell>
    </InactivityGuard>
  );
}
