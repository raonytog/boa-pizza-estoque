import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useLoginRateLimit } from '@/features/auth/hooks/useLoginRateLimit';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas/authSchemas';
import { Alert } from '@/features/shared/components/ui/Alert';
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

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { isLocked, remainingSeconds, registerFailure, reset } = useLoginRateLimit();

  const motivo = searchParams.get('motivo');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    if (isLocked) return;
    setSubmitError(null);

    try {
      await signIn(values.email, values.password);
      reset();
      navigate('/', { replace: true });
    } catch (error) {
      registerFailure();
      setSubmitError(
        error instanceof Error ? error.message : 'Não foi possível entrar. Tente novamente.',
      );
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Entrar no sistema</CardTitle>
          <CardDescription>Acesso exclusivo do administrador da Boa Pizza.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {motivo === 'inatividade' && (
            <Alert variant="warning">
              Sua sessão foi encerrada por segurança após um período sem atividade. Entre novamente.
            </Alert>
          )}

          {motivo === 'senha-atualizada' && (
            <Alert variant="success">
              Senha atualizada com sucesso! Agora você já pode entrar com a nova senha.
            </Alert>
          )}

          {isLocked && (
            <Alert variant="destructive" role="alert">
              Muitas tentativas seguidas. Por segurança, aguarde {remainingSeconds} segundos para
              tentar novamente.
            </Alert>
          )}

          {submitError && !isLocked && (
            <Alert variant="destructive" role="alert">
              {submitError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-email">E-mail</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="seu@email.com"
                disabled={isLocked || isSubmitting}
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              {errors.email && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Senha</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  className="pr-12"
                  disabled={isLocked || isSubmitting}
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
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

            <Button type="submit" size="lg" className="w-full" disabled={isLocked || isSubmitting}>
              <LogIn className="h-5 w-5" aria-hidden="true" />
              <span>{isSubmitting ? 'Entrando...' : 'Entrar'}</span>
            </Button>
          </form>

          <div className="pt-2 text-center">
            <Link
              to="/esqueci-senha"
              className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Esqueci minha senha
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
