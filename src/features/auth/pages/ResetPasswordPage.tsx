import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  MIN_PASSWORD_LENGTH,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { updateUserPassword } from '@/features/auth/services/authService';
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

export function ResetPasswordPage() {
  const { signOut, clearRecoveryMode } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitError(null);
    try {
      await updateUserPassword(values.password);
      clearRecoveryMode();
      await signOut();
      navigate('/login?motivo=senha-atualizada', { replace: true });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar a nova senha. Tente novamente.',
      );
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Definir nova senha</CardTitle>
          <CardDescription>
            Crie uma senha forte com pelo menos {MIN_PASSWORD_LENGTH} caracteres.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {submitError && (
            <Alert variant="destructive" role="alert">
              {submitError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="reset-password">Nova senha</Label>
              <div className="relative">
                <Input
                  id="reset-password"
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
              <Label htmlFor="reset-confirm">Confirmar nova senha</Label>
              <div className="relative">
                <Input
                  id="reset-confirm"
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
                    showConfirm
                      ? 'Ocultar confirmação de senha'
                      : 'Mostrar confirmação de senha'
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

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <span>{isSubmitting ? 'Salvando...' : 'Salvar nova senha'}</span>
            </Button>
          </form>

          <div className="pt-2 text-center">
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Voltar para o login
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
