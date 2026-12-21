import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BellRing,
  Eye,
  EyeOff,
  KeyRound,
  Monitor,
  Moon,
  ScrollText,
  Sun,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  MIN_PASSWORD_LENGTH,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { updateUserPassword } from '@/features/auth/services/authService';
import {
  expirySettingsSchema,
  type ExpirySettingsFormValues,
} from '@/features/settings/schemas/settingsSchemas';
import {
  useAppSettings,
  useAuditLogs,
  useUpdateExpiryAlertDays,
} from '@/features/settings/hooks/useSettings';
import { useTheme, type Theme } from '@/features/shared/theme/ThemeProvider';
import { formatDateTimeBR } from '@/features/shared/lib/format';
import { Alert } from '@/features/shared/components/ui/Alert';
import { Badge } from '@/features/shared/components/ui/Badge';
import { Button } from '@/features/shared/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/features/shared/components/ui/Card';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Select } from '@/features/shared/components/ui/Select';

const themeOptions: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: 'system', label: 'Sistema', icon: Monitor },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
];

const actionLabels: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'muted' | 'default' }> = {
  INSERT: { label: 'Criação', variant: 'success' },
  UPDATE: { label: 'Alteração', variant: 'warning' },
  DELETE: { label: 'Remoção', variant: 'destructive' },
  PASSWORD_CHANGE: { label: 'Troca de senha', variant: 'default' },
};

const tableLabels: Record<string, string> = {
  app_settings: 'Configurações',
  categories: 'Categorias',
  products: 'Produtos',
  stock_entries: 'Entradas (Lotes)',
  stock_movements: 'Baixas / Estornos',
  'auth.users': 'Conta / Senha',
};

function ExpiryDaysForm({ initialDays }: { initialDays: number }) {
  const updateDays = useUpdateExpiryAlertDays();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ExpirySettingsFormValues>({
    resolver: zodResolver(expirySettingsSchema),
    defaultValues: { expiry_alert_days: String(initialDays) },
  });

  const onSubmit = async (values: ExpirySettingsFormValues) => {
    setFeedback(null);
    try {
      await updateDays.mutateAsync(Number(values.expiry_alert_days));
      setFeedback({
        type: 'success',
        text: `Alerta de validade atualizado para ${values.expiry_alert_days} dias.`,
      });
    } catch (error) {
      setFeedback({
        type: 'destructive',
        text:
          error instanceof Error
            ? error.message
            : 'Não foi possível salvar os dias de alerta.',
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      {feedback && (
        <Alert variant={feedback.type} role={feedback.type === 'destructive' ? 'alert' : 'status'}>
          {feedback.text}
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="settings-expiry-days">Avisar quantos dias antes do vencimento</Label>
        <Input
          id="settings-expiry-days"
          inputMode="numeric"
          placeholder="Ex.: 7"
          disabled={updateDays.isPending}
          aria-invalid={Boolean(errors.expiry_alert_days)}
          {...register('expiry_alert_days')}
        />
        {errors.expiry_alert_days && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.expiry_alert_days.message}
          </p>
        )}
      </div>

      <Button type="submit" disabled={updateDays.isPending}>
        <BellRing className="h-4 w-4" aria-hidden="true" />
        <span>{updateDays.isPending ? 'Salvando...' : 'Salvar dias de alerta'}</span>
      </Button>
    </form>
  );
}

function ChangePasswordForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setFeedback(null);
    try {
      await updateUserPassword(values.password);
      reset();
      setFeedback({ type: 'success', text: 'Senha alterada com sucesso!' });
    } catch (error) {
      setFeedback({
        type: 'destructive',
        text:
          error instanceof Error
            ? error.message
            : 'Não foi possível alterar a senha. Tente novamente.',
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {feedback && (
        <Alert variant={feedback.type} role={feedback.type === 'destructive' ? 'alert' : 'status'}>
          {feedback.text}
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="settings-new-password">Nova senha</Label>
        <div className="relative">
          <Input
            id="settings-new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
            className="pr-12"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
            aria-pressed={showPassword}
            className="absolute top-0 right-0 rounded-l-none"
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        </div>
        {errors.password && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.password.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="settings-confirm-password">Confirmar nova senha</Label>
        <div className="relative">
          <Input
            id="settings-confirm-password"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repita a nova senha"
            className="pr-12"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={
              showConfirm ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'
            }
            aria-pressed={showConfirm}
            className="absolute top-0 right-0 rounded-l-none"
          >
            {showConfirm ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        </div>
        {errors.confirmPassword && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting}>
        <KeyRound className="h-4 w-4" aria-hidden="true" />
        <span>{isSubmitting ? 'Salvando...' : 'Trocar senha'}</span>
      </Button>
    </form>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const settingsQuery = useAppSettings();

  const [auditStartDate, setAuditStartDate] = useState('');
  const [auditEndDate, setAuditEndDate] = useState('');
  const [auditAction, setAuditAction] = useState<
    'INSERT' | 'UPDATE' | 'DELETE' | 'PASSWORD_CHANGE' | ''
  >('');
  const [auditTable, setAuditTable] = useState('');

  const auditQuery = useAuditLogs({
    startDate: auditStartDate || undefined,
    endDate: auditEndDate || undefined,
    action: auditAction || undefined,
    tableName: auditTable || undefined,
  });

  const logs = auditQuery.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Aparência, alerta de validade, senha e histórico de auditoria (conta:{' '}
          {user?.email ?? '—'}).
        </p>
      </div>

      {/* Tema */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tema da tela</CardTitle>
          <CardDescription>
            Escolha entre claro, escuro ou seguir o padrão do seu aparelho.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {themeOptions.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant={theme === value ? 'default' : 'outline'}
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Dias de alerta de validade */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Alerta de validade</CardTitle>
          <CardDescription>
            Define com quantos dias de antecedência os lotes aparecem como &ldquo;vencendo&rdquo; no
            painel inicial e em Entradas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {settingsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando configuração...</p>
          ) : (
            <ExpiryDaysForm
              key={settingsQuery.data?.expiry_alert_days ?? 7}
              initialDays={settingsQuery.data?.expiry_alert_days ?? 7}
            />
          )}
        </CardContent>
      </Card>

      {/* Trocar senha */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Trocar senha</CardTitle>
          <CardDescription>
            Use uma senha forte com pelo menos {MIN_PASSWORD_LENGTH} caracteres.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>

      {/* Histórico de auditoria (somente leitura) */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-primary" aria-hidden="true" />
            <CardTitle className="text-lg">Histórico de auditoria</CardTitle>
          </div>
          <CardDescription>
            Registro imutável (somente leitura) de alterações feitas no sistema. Exibe até os 100
            eventos mais recentes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="audit-start">De</Label>
              <Input
                id="audit-start"
                type="date"
                value={auditStartDate}
                onChange={(event) => setAuditStartDate(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="audit-end">Até</Label>
              <Input
                id="audit-end"
                type="date"
                value={auditEndDate}
                onChange={(event) => setAuditEndDate(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="audit-action">Tipo de ação</Label>
              <Select
                id="audit-action"
                value={auditAction}
                onChange={(event) =>
                  setAuditAction(
                    event.target.value as
                      | 'INSERT'
                      | 'UPDATE'
                      | 'DELETE'
                      | 'PASSWORD_CHANGE'
                      | '',
                  )
                }
              >
                <option value="">Todas as ações</option>
                <option value="INSERT">Criação (INSERT)</option>
                <option value="UPDATE">Alteração (UPDATE)</option>
                <option value="DELETE">Remoção (DELETE)</option>
                <option value="PASSWORD_CHANGE">Troca de senha</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="audit-table">Área</Label>
              <Select
                id="audit-table"
                value={auditTable}
                onChange={(event) => setAuditTable(event.target.value)}
              >
                <option value="">Todas as áreas</option>
                <option value="products">Produtos</option>
                <option value="categories">Categorias</option>
                <option value="stock_entries">Entradas (Lotes)</option>
                <option value="stock_movements">Baixas / Estornos</option>
                <option value="app_settings">Configurações</option>
                <option value="auth.users">Conta / Senha</option>
              </Select>
            </div>
          </div>

          {auditQuery.error && (
            <Alert variant="destructive" role="alert">
              {auditQuery.error instanceof Error
                ? auditQuery.error.message
                : 'Não foi possível carregar a auditoria.'}
            </Alert>
          )}

          {auditQuery.isLoading ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Carregando histórico de auditoria...
            </p>
          ) : logs.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhum registro encontrado com esses filtros.
            </p>
          ) : (
            <div className="space-y-2.5">
              {logs.map((log) => {
                const actionMeta = actionLabels[log.action] ?? {
                  label: log.action,
                  variant: 'muted' as const,
                };
                return (
                  <div
                    key={log.id}
                    className="space-y-2 rounded-xl border border-border bg-muted/25 p-3.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={actionMeta.variant}>{actionMeta.label}</Badge>
                        <span className="font-bold text-foreground">
                          {tableLabels[log.table_name] ?? log.table_name}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTimeBR(log.created_at)}
                      </span>
                    </div>

                    {log.record_id && (
                      <p className="truncate text-xs text-muted-foreground">
                        Registro: <code>{log.record_id}</code>
                      </p>
                    )}

                    {(log.old_data || log.new_data) && (
                      <details className="text-xs">
                        <summary className="cursor-pointer font-semibold text-primary hover:underline">
                          Ver detalhes técnicos
                        </summary>
                        <div className="mt-2 space-y-2">
                          {log.old_data && (
                            <div>
                              <p className="font-semibold text-muted-foreground">Antes:</p>
                              <pre className="overflow-x-auto rounded-lg border border-border bg-card p-2 text-[11px]">
                                {JSON.stringify(log.old_data, null, 2)}
                              </pre>
                            </div>
                          )}
                          {log.new_data && (
                            <div>
                              <p className="font-semibold text-muted-foreground">Depois:</p>
                              <pre className="overflow-x-auto rounded-lg border border-border bg-card p-2 text-[11px]">
                                {JSON.stringify(log.new_data, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
