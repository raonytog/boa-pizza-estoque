-- Provisionamento do ÚNICO usuário administrador do Boa Pizza Estoque.
--
-- Pré-requisito (feito manualmente no painel do Supabase):
--   1. Authentication → Sign In / Providers → Email → desligar "Allow new users to sign up".
--   2. Authentication → Users → "Add user" → "Create new user":
--      - Email: admin@example.com (provisório; depois troque pelo e-mail definitivo do dono)
--      - Password: senha forte com PELO MENOS 10 caracteres
--      - Marque "Auto Confirm User"
--
-- Depois, execute este SQL no SQL Editor do Supabase para autorizar esse usuário em authorized_users.

do $$
declare
  v_admin_email text := 'admin@example.com';
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_admin_email)
  limit 1;

  if v_user_id is null then
    raise exception 'Usuário % não encontrado em auth.users. Crie-o primeiro em Authentication → Users.', v_admin_email;
  end if;

  insert into public.authorized_users (user_id, email)
  values (v_user_id, lower(v_admin_email))
  on conflict (user_id) do update
    set email = excluded.email;
end $$;

-- Verificação:
select user_id, email, created_at
from public.authorized_users
order by created_at;
