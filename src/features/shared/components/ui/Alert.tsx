import type { HTMLAttributes } from 'react';
import { cn } from '@/features/shared/lib/utils';

export type AlertVariant = 'info' | 'destructive' | 'success' | 'warning';

const variantStyles: Record<AlertVariant, string> = {
  info: 'border-border bg-muted text-foreground',
  destructive: 'border-destructive/40 bg-destructive/10 text-destructive',
  success: 'border-success/40 bg-success/10 text-success',
  warning: 'border-accent/40 bg-accent/10 text-foreground',
};

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export function Alert({ className, variant = 'info', role = 'status', ...props }: AlertProps) {
  return (
    <div
      role={role}
      className={cn('rounded-xl border px-4 py-3 text-sm font-medium leading-relaxed', variantStyles[variant], className)}
      {...props}
    />
  );
}
