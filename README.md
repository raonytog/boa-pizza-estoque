# Boa Pizza Estoque

Sistema web (PWA) de controle de estoque e balancete de custos da **Pizzaria & Lanchonete Boa Pizza**.

- **Front-end:** React + TypeScript (Vite), React Router, TanStack Query, Zod, React Hook Form, Tailwind CSS, Lucide React, Recharts, Vitest, Playwright.
- **Backend:** Supabase (Postgres, Auth e-mail/senha, Row Level Security, funções SQL).
- **Hospedagem:** Cloudflare Pages (SPA estática). Código no GitHub. **Sem Docker.**
- **Regras críticas no banco:** toda baixa atômica, estorno, cancelamento lógico, auditoria e balancete ficam no Postgres, permitindo reutilização futura em app Android ([Capacitor](docs/CAPACITOR_ANDROID.md)).

---

## 1. Instalação local

```bash
git clone <url-do-repositorio>
cd pizzaria
npm install
cp .env.example .env.local
```

Preencha `.env.local` com os dados do projeto Supabase de **desenvolvimento**:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO-DEV.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-publica-anon-ou-publishable
```

> **Segurança:** nunca coloque a chave `service_role` ou secret no front-end nem no repositório.

Execute em desenvolvimento:

```bash
npm run dev
```

## 2. Variáveis de ambiente

| Variável | Onde usar | Descrição |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` e Cloudflare Pages | URL pública do projeto Supabase (`https://<ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` e Cloudflare Pages | Chave pública (`publishable` `sb_publishable_...` ou legacy `anon`). |

## 3. Ambientes separados (dev vs produção) e Migrations

Use **dois projetos Supabase distintos**:

- **Desenvolvimento:** `boa-pizza-estoque` (`SEU-PROJETO-DEV`, região `sa-east-1`).
- **Produção:** `boa-pizza-estoque-prod` (`SEU-PROJETO-PROD`, região `sa-east-1`) — migrations já aplicadas e banco limpo (sem dados de exemplo).

Para aplicar as migrations em produção **sem Docker**, abra o **SQL Editor** do projeto de produção e execute os arquivos de `supabase/migrations/` **em ordem cronológica**:

1. `20261220211500_phase1_auth_and_audit.sql`
2. `20261220213000_phase2_schema_and_rules.sql`
3. `20261220213500_phase2_fix_reverse_movement_and_index.sql`
4. `20261220221000_phase5_cost_balance_rpc.sql`

> **Atenção:** **não** execute `supabase/seed.sql` em produção (ele contém apenas dados de exemplo para desenvolvimento).

## 4. Criar o único usuário administrador

1. No painel do Supabase → **Authentication → Sign In / Providers → Email**, **desligue** `Allow new users to sign up` (cadastro público desabilitado).
2. Em **Authentication → Password Protection / Settings**:
   - Defina **Minimum password length** para `10`.
   - Ative **Leaked password protection** (HaveIBeenPwned) se disponível no plano.
3. Em **Authentication → Users → Add user → Create new user**:
   - E-mail provisório em dev: `admin@example.com` (em produção, use o e-mail definitivo do dono da pizzaria).
   - Senha forte com **pelo menos 10 caracteres**.
   - Marque **Auto Confirm User**.
4. No **SQL Editor**, execute [`supabase/scripts/create_admin.sql`](supabase/scripts/create_admin.sql) ajustando a variável `v_admin_email` para o e-mail criado. A consulta final deve retornar exatamente 1 linha em `public.allowed_user`.

## 5. Recuperação de senha por e-mail (SMTP próprio e emergência)

### Limitações do e-mail padrão do Supabase (verificadas na doc oficial)

De acordo com a documentação atual do Supabase ([Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp) e [Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)):

- O serviço SMTP embutido **só envia e-mails para endereços da equipe da organização** no Supabase; outros endereços falham com `email_address_not_authorized`.
- Possui **limite severo de envios por hora** (alterável sem aviso) e **não tem SLA de entrega** — não é recomendado para produção.

### Configurar SMTP próprio

Em **Supabase → Authentication → Emails → SMTP Settings**:

- **Sem domínio próprio (opção mais simples para pizzaria pequena):**
  - Crie conta gratuita no **Brevo** (300 e-mails/dia) ou use uma conta Gmail dedicada com **Senha de App** (ativando 2FA antes).
  - Exemplo Gmail: Host `smtp.gmail.com`, Porta `465` (SSL) ou `587` (STARTTLS), usuário = e-mail Gmail, senha = Senha de App (16 caracteres).
- **Com domínio próprio (melhor entregabilidade):**
  - Recomendados: **Resend**, **Brevo**, **AWS SES**, **Postmark** ou **ZeptoMail**.
  - Configure registros DNS **SPF, DKIM e DMARC**.
  - **Desative "link tracking"** no provedor SMTP para não alterar/quebrar o link de recuperação do Supabase.
- Em **Authentication → URL Configuration**:
  - **Site URL:** domínio da Cloudflare Pages (ex.: `https://boa-pizza-estoque.pages.dev`).
  - **Redirect URLs:** adicione `https://boa-pizza-estoque.pages.dev/redefinir-senha` (e `http://localhost:5173/redefinir-senha` no projeto de dev).

### Procedimento de emergência (sem acesso ao e-mail)

Feito manualmente pelo desenvolvedor no painel do Supabase:

1. Acesse **Authentication → Users** no projeto de produção.
2. Localize o usuário administrador (`allowed_user`).
3. Clique no menu `...` → **Send password recovery** (se o e-mail estiver ok) ou **Reset password / Update password** via Dashboard / SQL controlado.
4. Peça ao dono da pizzaria para entrar e alterar a senha em **Configurações → Trocar senha** imediatamente após o acesso.

## 6. PWA e modo offline

- Manifest em [`public/manifest.webmanifest`](public/manifest.webmanifest) com ícones `192×192`, `512×512`, `maskable 512×512` e `apple-touch-icon`.
- Service Worker em [`public/sw.js`](public/sw.js):
  - Faz cache apenas do **shell do app** e assets estáticos da mesma origem.
  - **Nunca** armazena respostas ou tokens de `*.supabase.co` em cache.
- Sem internet, o app abre normalmente e exibe o aviso: **"Sem conexão: conecte-se para lançar entradas e baixas"**.
- **Escrita offline futura:** ainda não habilitada na v1. O contrato [`src/features/shared/pwa/offlineQueue.ts`](src/features/shared/pwa/offlineQueue.ts) já documenta a arquitetura preparada (fila em IndexedDB + `idempotency_key` no Postgres + drenagem FIFO ao reconectar).

## 7. Empacotamento futuro para Android (Capacitor)

Veja o guia completo em [`docs/CAPACITOR_ANDROID.md`](docs/CAPACITOR_ANDROID.md).

## 8. Deploy (GitHub + Cloudflare Pages) e CI

1. Suba o código para um repositório no GitHub.
2. O CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda automaticamente a cada push/PR: `typecheck`, `lint`, testes Vitest, build e testes E2E Playwright (360px).
3. Na **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variables (Production):** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do projeto **prod**.
   - **Environment variables (Preview):** valores do projeto **dev**.
4. Antes do deploy em produção, atualize o `connect-src` em [`public/_headers`](public/_headers) para incluir a URL exata do projeto Supabase de **produção** (e `wss://` equivalente).
5. O app ficará disponível no domínio padrão `*.pages.dev` com HTTPS automático, cabeçalhos de segurança (`_headers`) e roteamento SPA (`_redirects`).

## 9. Backup semanal e restauração

O workflow [`.github/workflows/backup-prod.yml`](.github/workflows/backup-prod.yml) roda todo domingo às **03:00 (America/Sao_Paulo)** e salva um dump compactado em um repositório **privado** separado.

### Secrets necessários no GitHub

- `SUPABASE_PROD_DB_URL`: connection string Postgres do projeto de produção (use conexão direta ou Session pooler com usuário de leitura/backup).
- `BACKUP_REPO`: `seu-usuario/boa-pizza-backups` (repositório **privado**).
- `BACKUP_REPO_TOKEN`: fine-grained PAT com permissão `Contents: Read and write` somente nesse repositório de backup.

### Como restaurar um backup

1. Baixe o arquivo `.sql.gz` desejado do repositório privado de backups.
2. Descompacte e aplique em um banco de destino **testando primeiro em staging/dev**:

   ```bash
   gunzip -c boa-pizza-prod-YYYY-MM-DD.sql.gz > restore.sql
   psql "SUA_DATABASE_URL_DESTINO" -v ON_ERROR_STOP=1 -f restore.sql
   rm restore.sql
   ```

3. Verifique contagens de `products`, `stock_entries`, `stock_movements` e `audit_log` e rode `get_cost_balance` para conferir a integridade.

## 10. Comandos úteis

```bash
npm run typecheck   # Checagem TypeScript
npm run lint        # ESLint
npm run test        # Vitest (unitários e componentes)
npm run test:e2e    # Playwright E2E (360×800)
npm run build       # Build de produção em dist/
```

## 11. Checklist de segurança

- [x] Cadastro público desabilitado na interface (zero telas/rotas/chamadas `signUp`).
- [x] Tabela `allowed_user` restringe o sistema a um único administrador.
- [x] RLS habilitada em **100%** das tabelas de `public`, com política `is_allowed_user()`.
- [x] Nenhuma chave `service_role` no código, `.env.example` ou bundle `dist/`.
- [x] `audit_log` e `stock_movements` sem permissão de `UPDATE`/`DELETE`; `audit_log` imutável por trigger.
- [x] Regras críticas no Postgres (`CHECK` de estoque >= 0, `register_exit` com `FOR UPDATE`, `reverse_movement`, `void_entry`, `get_cost_balance`).
- [x] Senha mínima de 10 caracteres validada com Zod + limite de 5 tentativas no login + logout por inatividade (30 min).
- [x] Cabeçalhos de segurança (`CSP`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`) em `public/_headers`.
- [x] Service Worker **nunca** armazena dados autenticados ou chamadas `*.supabase.co` em cache.
- [ ] **Manual no painel de dev/prod:** desligar `Allow new users to sign up`, definir senha mínima `10` e ativar `Leaked password protection`.
- [ ] **Manual em prod:** configurar SMTP próprio, Redirect URLs do domínio final e criar o projeto Supabase de produção separado.
- [ ] **Manual no GitHub:** configurar secrets do backup semanal e testar uma restauração em ambiente de teste.
