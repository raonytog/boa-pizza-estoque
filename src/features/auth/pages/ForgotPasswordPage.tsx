import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Mail } from 'lucide-react';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { requestPasswordReset } from '@/features/auth/services/authService';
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

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitError(null);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar o link. Tente novamente.',
      );
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Esqueci minha senha</CardTitle>
          <CardDescription>
            Informe o e-mail cadastrado para receber o link de troca de senha.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <Alert variant="success">
              Se este e-mail estiver autorizado, você receberá em instantes um link para definir uma
              nova senha. Confira também a caixa de spam.
            </Alert>
          ) : (
            <>
              {submitError && (
                <Alert variant="destructive" role="alert">
                  {submitError}
                </Alert>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="forgot-email">E-mail</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="seu@email.com"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.email)}
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="text-sm font-medium text-destructive" role="alert">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                  <Mail className="h-5 w-5" aria-hidden="true" />
                  <span>{isSubmitting ? 'Enviando...' : 'Enviar link de recuperação'}</span>
                </Button>
              </form>
            </>
          )}

          <div className="pt-2 text-center">
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar para o login</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
