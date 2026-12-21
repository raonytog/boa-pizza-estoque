import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/features/shared/hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-center justify-center gap-2 border-b border-destructive/30 bg-destructive px-4 py-2.5 text-center text-sm font-semibold text-destructive-foreground print:hidden"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Sem conexão: conecte-se para lançar entradas e baixas</span>
    </div>
  );
}
