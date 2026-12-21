import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '@/features/shared/theme/ThemeProvider';
import { Button } from '@/features/shared/components/ui/Button';

const labels: Record<Theme, string> = {
  system: 'Sistema',
  light: 'Claro',
  dark: 'Escuro',
};

export function ThemeToggle() {
  const { theme, resolvedTheme, cycleTheme } = useTheme();

  const Icon = theme === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={cycleTheme}
      aria-label={`Alternar tema. Tema atual: ${labels[theme]}`}
      title={`Tema: ${labels[theme]} (clique para alternar)`}
      className="gap-2"
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{labels[theme]}</span>
    </Button>
  );
}
