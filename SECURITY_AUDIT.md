# Auditoria de Segurança e Integridade de Dados — Boa Pizza Estoque

- **Data:** 21/12/2026
- **Ambiente de testes ativos (escrita/carga/Auth):** **DEV** (`boa-pizza-estoque`, ref `SEU-PROJETO-DEV`). **Nenhum teste de carga ou invasão foi executado contra produção.**
- **Verificação somente leitura de cabeçalhos/HTTPS:** `https://boa-pizza-estoque.pages.dev` (`curl -sI`).
- **Banco de produção (`SEU-PROJETO-PROD`):** apenas checagem de configuração (`list_edge_functions` e `get_advisors` em fases anteriores).

---

## Resumo Executivo

| Categoria | Status geral |
| --- | --- |
| 1. Autenticação e senha | **PASSOU** *(com ressalvas externas de plano Free/Auth documentadas)* |
| 2. Row Level Security (RLS) e autorização | **PASSOU** |
| 3. Validação de entrada e integridade de dados | **PASSOU** |
| 4. Resiliência a abuso e negação de serviço | **PASSOU** *(com observação de rate limit no `/auth/v1/token`)* |
| 5. Configuração, cabeçalhos e dependências | **PASSOU** |
| 6. Auditoria (`audit_log`) | **PASSOU** *(correção aplicada nesta fase: log de troca de senha)* |

---

## Correções aplicadas nesta Fase 7

1. **Auditoria de troca de senha:** identificado que `updateUserPassword()` em `src/features/auth/services/authService.ts` alterava a senha no Supabase Auth sem registrar evento em `public.audit_log`.
   - **Correção:** passou a gravar `action = 'PASSWORD_CHANGE'`, `table_name = 'auth.users'`, `record_id = userId`, `new_data = { event: 'password_updated' }` (**nunca** armazena a senha).
   - **UI:** filtro e labels atualizados em `src/features/settings/services/settingsService.ts` e `src/features/settings/pages/SettingsPage.tsx`.
   - **Teste unitário:** `src/features/auth/__tests__/authService.test.ts` (confirma registro e ausência da senha no payload).
2. **Teste E2E automatizado contra XSS:** adicionado `e2e/phase7-security-xss.spec.ts` testando payloads `<script>window.__xss=1;alert(1)</script><img src=x onerror="window.__xss=2">` e `<b>nota</b><script>window.__xss=3</script>` em **7 telas** (`/produtos`, `/entrada`, `/entradas`, `/baixa`, `/baixas`, `/relatorios`, `/configuracoes`).

---

## 1. Autenticação e Senha

| Teste | Resultado | Evidência observada |
| --- | --- | --- |
| Cadastro público desabilitado na API (`POST /auth/v1/signup`) | **PASSOU** | HTTP **`422`** — `{"code":422,"error_code":"signup_disabled","msg":"Signups not allowed for this instance"}` (dev). |
| Senha fraca (< 10 caracteres) no front | **PASSOU** | Rejeitada por Zod (`loginSchema` e `resetPasswordSchema`, `MIN_PASSWORD_LENGTH = 10`). Testado em `authSchemas.test.ts`, `LoginPage.test.tsx` e `phase6-settings-and-pwa.spec.ts`. |
| Proteção contra senha vazada / fraca no Supabase Auth | **PENDÊNCIA MANUAL** | Advisor de segurança do dev reportou `auth_leaked_password_protection` desabilitado. Nota: a checagem HaveIBeenPwned é recurso do **plano Pro** do Supabase; no plano Free, defina *Minimum password length = 10* no painel. |
| Força bruta no login | **PASSOU (camada front)** | Front-end bloqueia após **5 tentativas falhas** por **60 segundos** (`useLoginRateLimit.ts`, coberto por `LoginPage.test.tsx`). Na API do Supabase dev, rajada de 12 tentativas retornou `[400×12]` (veja seção 4). |
| JWT expirado / assinatura adulterada | **PASSOU** | REST (`/rest/v1/products`): HTTP **`401`** (`PGRST301: No suitable key or wrong key type`). Auth (`/auth/v1/user`): HTTP **`403`** (`bad_jwt: signature is invalid`). |
| Logout invalida sessão local | **PASSOU** | `signOutSession()` chama `supabase.auth.signOut()`, limpa `session`/`user` no `AuthProvider` e redireciona para `/login` (`ProtectedRoute.test.tsx`). |
| Enumeração de usuário no login | **PASSOU** *(com nota de timing)* | E-mail existente: `400 {"error_code":"invalid_credentials","msg":"Invalid login credentials"}` (297 ms). E-mail inexistente: `400 {"error_code":"invalid_credentials","msg":"Invalid login credentials"}` (106 ms). Mensagem idêntica; pequena diferença de tempo natural do hash bcrypt no Supabase Auth. |
| Enumeração de usuário em "Esqueci minha senha" | **PASSOU** | `POST /auth/v1/recover` com e-mail inexistente: HTTP **`200 {}`** (103 ms) — resposta neutra e mensagem neutra no front. |

---

## 2. Row Level Security (RLS) e Autorização

### 2.1 Acesso sem sessão (`anon` / `publishable` key) — Todas as 7 tabelas

| Tabela | GET | POST | PATCH | DELETE | Resultado |
| --- | --- | --- | --- | --- | --- |
| `allowed_user` | `401` | `401` | `401` | `400` *(tipo PK inválido)* | **PASSOU** |
| `app_settings` | `401` | `401` | `401` | `400` *(tipo PK inválido)* | **PASSOU** |
| `audit_log` | `401` | `401` | `401` | `400` *(tipo PK inválido)* | **PASSOU** |
| `categories` | `401` | `401` | `401` | `401` | **PASSOU** |
| `products` | `401` | `401` | `401` | `401` | **PASSOU** |
| `stock_entries` | `401` | `401` | `401` | `401` | **PASSOU** |
| `stock_movements` | `401` | `401` | `401` | `401` | **PASSOU** |

*(Em todas as tabelas, `REVOKE ALL FROM public, anon` impede qualquer acesso anônimo; `DELETE` em tabelas com PK booleana/bigint recebeu `400` do PostgREST antes mesmo da execução porque o filtro de teste era UUID.)*

### 2.2 Usuário `authenticated` FORA de `allowed_user`

- **Resultado:** **PASSOU**
- **Evidência SQL (`BEGIN ... ROLLBACK`):** `SELECT` retornou **`0` linhas** nas 7 tabelas; `INSERT` em `categories` falhou com `insufficient_privilege`; todas as 4 RPCs (`register_exit`, `reverse_movement`, `void_entry`, `get_cost_balance`) lançaram **`Acesso não autorizado.`**.

### 2.3 Funções RPC sem autenticação (`anon`)

| Função RPC | HTTP | Resultado |
| --- | --- | --- |
| `register_exit` | `401` | **PASSOU** |
| `reverse_movement` | `401` | **PASSOU** |
| `void_entry` | `401` | **PASSOU** |
| `get_cost_balance` | `401` | **PASSOU** |

### 2.4 Ausência de `service_role` e padrões inseguros

- **Resultado:** **PASSOU**
- **Evidência:** `grep -rnE "service_role|dangerouslySetInnerHTML|innerHTML|\beval\(" src` → **0 ocorrências** (`SRC_CLEAN`). Nenhum segredo ou chave `service_role` no repositório ou no `.env.example`.

---

## 3. Validação de Entrada e Integridade dos Dados

| Teste | Resultado | Evidência |
| --- | --- | --- |
| Quantidade negativa (`-5`) | **PASSOU** | Bloqueada no front (Zod) e no banco (`CHECK (quantity_initial > 0)` / `check_violation`). |
| Texto em campo numérico / valor absurdo (`999999999999`) | **PASSOU** | Front valida via `parseDecimalInput` + Zod; banco rejeita com `numeric_value_out_of_range` (`numeric(12,3)`). |
| Datas inválidas (`2026-02-31`) | **PASSOU** | Postgres rejeita com `datetime_field_overflow` / `invalid_datetime_format`. |
| Baixa maior que o estoque disponível | **PASSOU** | `register_exit` rejeita com **`Só há X kg em estoque.`**. Coberto por SQL (Fase 2) e E2E (`phase4-exits-and-alerts.spec.ts`). |
| Concorrência (2 baixas simultâneas de 7 kg em lote de 10 kg) | **PASSOU** | Executado na Fase 2 com `pg_sleep(1.5)` em 2 conexões paralelas: Conexão A baixou `7.000 kg`; Conexão B bloqueou em `FOR UPDATE` e retornou **`ERROR: P0001: Só há 3 kg em estoque.`** Saldo final: `3.000`. |
| Injeção SQL (`Pizza'); SELECT 1; --`) | **PASSOU** | Armazenada literalmente como texto; tabela `products` intacta. Todas as consultas usam cliente parametrizado do Supabase. |
| XSS (`<script>alert(1)</script><img src=x onerror=...>`) | **PASSOU** | Testado via Playwright (`e2e/phase7-security-xss.spec.ts`) em **7 telas**: `window.__xss === undefined`, zero `alert()`/`dialog` disparados, texto exibido literalmente. |
| Precisão monetária (`numeric`, sem `float`) | **PASSOU** | `0.10::numeric(12,2) + 0.20::numeric(12,2) = 0.30`; `round(3 * 3.3333::numeric(12,4), 2) = 10.00`. Identidade contábil do balancete validada ao centavo em `phase5_cost_balance.sql`. |

---

## 4. Resiliência a Abuso e Negação de Serviço (DEV only)

| Teste | Resultado | Evidência e observações |
| --- | --- | --- |
| Rajada de 12 requisições inválidas em `/auth/v1/token` (dev) | **PASSOU com observação** | Todas retornaram HTTP **`400`** (nenhum `5xx`, serviço estável). A documentação oficial do Supabase informa que o Auth aplica rate limit configurável (padrão mais permissivo em `/token` — 1800/h em refresh, 60s entre envios de e-mail/OTP, 360/h em `/verify`). O front-end adiciona bloqueio local de 60s após 5 falhas consecutivas. |
| Payloads grandes (nota com 1 MB e nome com 10.000 caracteres) | **PASSOU** | Rejeitados no Postgres com `check_violation` (`char_length(note) <= 500`, `char_length(trim(name)) <= 120`) e no front via `maxLength={500}` e Zod. |
| Edge Functions próprias sem rate limit | **PASSOU** | `list_edge_functions` retornou **`[]`** tanto em dev quanto em produção (não há Edge Functions expostas). |

---

## 5. Configuração, Cabeçalhos e Dependências

| Item | Resultado | Evidência |
| --- | --- | --- |
| Redirect HTTP → HTTPS em produção | **PASSOU** | `http://boa-pizza-estoque.pages.dev` → **`HTTP/1.1 301 Moved Permanently`** para `https://boa-pizza-estoque.pages.dev/`. |
| Cabeçalhos de segurança ativos em produção | **PASSOU** | Confirmados ao vivo via `curl -sI https://boa-pizza-estoque.pages.dev`:<br>• `strict-transport-security: max-age=31536000; includeSubDomains`<br>• `content-security-policy: default-src 'self'; script-src 'self'; ...; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`<br>• `x-frame-options: DENY`<br>• `x-content-type-options: nosniff`<br>• `referrer-policy: strict-origin-when-cross-origin`<br>• `permissions-policy: camera=(), microphone=(), geolocation=()` |
| Mixed content (`http://` no código) | **PASSOU** | Única ocorrência de `http://` em `src/` é o fallback de dev local `http://127.0.0.1:54321` em `src/features/shared/lib/supabase.ts` (não usado em produção). |
| Auditoria de dependências (`npm audit`) | **PASSOU** | **`found 0 vulnerabilities`** (árvore completa, incluindo devDependencies). |
| `Leaked password protection` no Supabase | **PENDÊNCIA MANUAL** | Ver seção de pendências abaixo. |

---

## 6. Auditoria (`audit_log`)

| Teste | Resultado | Evidência |
| --- | --- | --- |
| Triggers de auditoria em tabelas de negócio | **PASSOU** | Confirmado via SQL em `categories`, `products`, `stock_entries`, `stock_movements` e `app_settings`. |
| Troca de senha gera registro em `audit_log` | **PASSOU** *(corrigido nesta fase)* | `updateUserPassword()` agora registra `PASSWORD_CHANGE` sem incluir a senha (`authService.test.ts`). |
| Imutabilidade de `audit_log` (`UPDATE`/`DELETE`) | **PASSOU** | `UPDATE` falhou (bloqueado por `REVOKE` + trigger `trg_audit_log_immutable` com `'audit_log is immutable'`); `DELETE` revogado de `anon` e `authenticated`. |

---

## Suites Automatizadas Executadas

- `npm run typecheck` → **PASSOU**
- `npm run lint` → **PASSOU** (0 erros, 0 avisos)
- `npm run test` (Vitest) → **13 arquivos / 38 testes passaram**
- `npm run build` → **PASSOU** (`dist/` compilado)
- `npx playwright test` (Chromium `360×800`) → **5 suites passaram (`6.6s`)** (incluindo `phase7-security-xss.spec.ts`)

---

## Pendências manuais (dependem de ação no painel)

1. **Supabase Auth (produção `SEU-PROJETO-PROD`):**
   - Confirmar **Allow new users to sign up = OFF** em *Authentication → Providers → Email*.
   - Definir **Minimum password length = 10** em *Authentication → Password Protection*.
   - Salvar **Site URL** (`https://boa-pizza-estoque.pages.dev`) e **Redirect URLs** (`https://boa-pizza-estoque.pages.dev/redefinir-senha`) em *Authentication → URL Configuration*.
   - *(Opcional)* **Leaked password protection** (HaveIBeenPwned): recurso disponível apenas no plano **Pro** do Supabase; se permanecer no plano Free (R\$ 0/mês), mantenha senha forte e única ≥ 10 caracteres.
   - *(Opcional)* Configurar **SMTP próprio** (Brevo Free ou Gmail com Senha de App) se quiser que o dono recupere a senha sozinho por e-mail.
2. **GitHub Actions (backup semanal gratuito):**
   - Criar repositório privado de backups e cadastrar os secrets `SUPABASE_PROD_DB_URL`, `BACKUP_REPO` e `BACKUP_REPO_TOKEN` para ativar `.github/workflows/backup-prod.yml`.
3. **Limpeza no Supabase:**
   - Excluir o projeto antigo pausado `projetoDatalake` (`yrzjjdaovifknubhnctd`) em *Settings → General*.
