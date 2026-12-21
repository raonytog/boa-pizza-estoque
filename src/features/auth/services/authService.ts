import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/features/shared/lib/supabase';

const NOT_CONFIGURED_MESSAGE =
  'Configuração do Supabase ausente. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.';

const UNAUTHORIZED_MESSAGE = 'Acesso não autorizado para esta conta.';

function mapAuthErrorMessage(error: { message?: string; status?: number }): string {
  const message = (error.message ?? '').toLowerCase();

  if (message.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (message.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar.';
  }
  if (message.includes('rate limit') || error.status === 429) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente novamente.';
  }
  if (message.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 10 caracteres.';
  }
  if (message.includes('same password') || message.includes('different from the old')) {
    return 'Escolha uma nova senha diferente da atual.';
  }
  if (message.includes('fetch') || message.includes('network')) {
    return 'Não foi possível conectar ao servidor. Verifique sua internet.';
  }

  return 'Não foi possível concluir a operação. Tente novamente.';
}

async function isUserAllowed(): Promise<boolean> {
  const { data, error } = await supabase
    .from('authorized_users')
    .select('user_id')
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean(data?.user_id);
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ session: Session; user: User }> {
  if (!isSupabaseConfigured) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.session || !data.user) {
    throw new Error(error ? mapAuthErrorMessage(error) : 'E-mail ou senha incorretos.');
  }

  const allowed = await isUserAllowed();
  if (!allowed) {
    await supabase.auth.signOut();
    throw new Error(UNAUTHORIZED_MESSAGE);
  }

  return { session: data.session, user: data.user };
}

export async function signOutSession(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.auth.signOut();
}

export async function verifyAllowedSession(): Promise<{
  session: Session | null;
  user: User | null;
}> {
  if (!isSupabaseConfigured) {
    return { session: null, user: null };
  }

  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) {
    return { session: null, user: null };
  }

  const allowed = await isUserAllowed();
  if (!allowed) {
    await supabase.auth.signOut();
    return { session: null, user: null };
  }

  return { session: data.session, user: data.session.user };
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/redefinir-senha`,
  });

  if (error) {
    throw new Error(mapAuthErrorMessage(error));
  }
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(mapAuthErrorMessage(error));
  }

  const userId = data.user?.id;
  if (userId) {
    await supabase.from('audit_log').insert({
      user_id: userId,
      action: 'PASSWORD_CHANGE',
      table_name: 'auth.users',
      record_id: userId,
      old_data: null,
      new_data: { event: 'password_updated' },
    });
  }
}
