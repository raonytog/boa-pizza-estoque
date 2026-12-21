import { forwardRef, type LabelHTMLAttributes } from 'react';
import { cn } from '@/features/shared/lib/utils';

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement>;

export const Label = forwardRef<HTMLLabelElement, LabelProps>(({ className, ...props }, ref) => {
  return (
    <label
      ref={ref}
      className={cn('text-sm font-semibold leading-none text-foreground', className)}
      {...props}
    />
  );
});

Label.displayName = 'Label';
