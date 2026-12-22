# Boa Pizza Estoque — PWA de Gestão de Estoque e Custos

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Unit%20Tests-6E9F18?logo=vitest&logoColor=white)

Aplicação web progressiva (**PWA**) para controle de estoque, baixas atômicas, alertas de validade/reposição e balancete de custos de uma pizzaria — com regras críticas protegidas diretamente no **PostgreSQL** via funções RPC, **Row Level Security (RLS)** e trilha de auditoria imutável.

## Sumário

- [Contexto e problema](#contexto-e-problema)
- [Arquitetura do sistema](#arquitetura-do-sistema)
- [Principais decisões técnicas](#principais-decisões-técnicas)
- [Tecnologias e bibliotecas](#tecnologias-e-bibliotecas)
- [Ambientes e migrations](#ambientes-e-migrations)
- [Como rodar localmente](#como-rodar-localmente)
- [Qualidade, testes e CI](#qualidade-testes-e-ci)
- [Possíveis melhorias futuras](#possíveis-melhorias-futuras)
- [Licença](#licença)

---

## Contexto e problema

Pequenos estabelecimentos de alimentação costumam controlar insumos em planilhas ou anotações manuais, o que dificulta saber o custo real das saídas, identificar perdas por vencimento e evitar estoque negativo em lançamentos simultâneos. O sistema resolve esse fluxo ponta a ponta em uma interface mobile-first (PWA) com segurança pensada para uso real em produção.

---

## Arquitetura do sistema

```mermaid
flowchart LR
    U["Usuário autorizado\n(PWA Mobile/Desktop)"] --> FE["React + TypeScript (Vite)\nCloudflare Pages"]
    FE -->|"HTTPS + JWT (Auth)"| SA["Supabase Auth\n(sem cadastro público)"]
    FE -->|"REST / RPC (chave anon pública)"| PG["PostgreSQL + RLS\n(regras atômicas e auditoria)"]
    PG --> T1["stock_entries / stock_movements"]
    PG --> T2["audit_log (imutável via trigger)"]
    PG --> RPC["Funções RPC SQL\n(register_exit, reverse_movement,\nvoid_entry, get_cost_balance)"]
    GH["GitHub Actions (CI)"] -->|"typecheck, lint, Vitest,\nbuild e Playwright E2E"| FE
```

---

## Principais decisões técnicas

- **Regras críticas no PostgreSQL (e não apenas no front-end):** baixas atômicas (`register_exit` com `FOR UPDATE`), estorno (`reverse_movement`), cancelamento lógico (`void_entry`), cálculo de balancete (`get_cost_balance`) e restrições `CHECK` de estoque ≥ 0 ficam no banco — evitando condições de corrida e permitindo reaproveitar o mesmo backend em um app Android futuro ([`docs/CAPACITOR_ANDROID.md`](docs/CAPACITOR_ANDROID.md)).
- **Segurança por camadas (RLS + trilha imutável):** 100% das tabelas do schema `public` utilizam **Row Level Security**, com acesso restrito a usuários explicitamente autorizados (`authorized_users`), além de `audit_log` protegido contra `UPDATE`/`DELETE`. Cadastro público permanece desabilitado.
- **Separação estrita entre desenvolvimento e produção:** dois projetos Supabase distintos, com variáveis de ambiente configuradas fora do repositório (apenas `.env.example` é versionado). Referências reais de projetos e e-mails foram sanitizadas do histórico antes da publicação.
- **Cabeçalhos de segurança e Service Worker restrito:** CSP, `X-Frame-Options: DENY`, `HSTS` e `Referrer-Policy` em `public/_headers`; o Service Worker (`public/sw.js`) faz cache apenas do shell estático e **nunca** armazena tokens ou respostas de `*.supabase.co`.
- **Qualidade automatizada em CI:** cada push/PR executa `typecheck`, `lint`, testes unitários (**Vitest**), build de produção e testes E2E mobile (**Playwright** em viewport 360px, incluindo teste de XSS).

---

## Tecnologias e bibliotecas

- **Front-end:** React, TypeScript, Vite, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS, Lucide React, Recharts
- **Backend e Banco:** Supabase (PostgreSQL, Auth e-mail/senha, Row Level Security, funções RPC em SQL/PLpgSQL)
- **Testes e Qualidade:** Vitest, Playwright (E2E), ESLint, Prettier, TypeScript strict
- **Hospedagem e CI/CD:** Cloudflare Pages (SPA estática) + GitHub Actions

---

## Ambientes e migrations

As migrations ficam em `supabase/migrations/` e devem ser aplicadas em ordem cronológica (via **SQL Editor** do Supabase ou CLI):

1. `20261220211500_phase1_auth_and_audit.sql`
2. `20261220213000_phase2_schema_and_rules.sql`
3. `20261220213500_phase2_fix_reverse_movement_and_index.sql`
4. `20261220221000_phase5_cost_balance_rpc.sql`
*(e demais migrations posteriores presentes na pasta)*

> **Atenção:** `supabase/seed.sql` contém apenas dados de demonstração para desenvolvimento e **não** deve ser executado em produção.

---

## Como rodar localmente

### Pré-requisitos
- **Node.js 20+** e `npm`.
- Um projeto **Supabase** de desenvolvimento (separado de produção).

### Variáveis de ambiente (`.env.local`)

Copie `.env.example` para `.env.local` e preencha com os valores do **seu** projeto Supabase de desenvolvimento *(nunca use nem exponha a chave `service_role` no front-end)*:

| Variável | Descrição |
| :--- | :--- |
| `VITE_SUPABASE_URL` | URL pública do projeto Supabase (`https://SEU-PROJETO-DEV.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Chave pública (`publishable` `sb_publishable_...` ou `anon`). |

### Passos

```bash
# 1. Clonar e instalar dependências
git clone https://github.com/raonytog/boa-pizza-estoque.git
cd boa-pizza-estoque
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com os valores do seu projeto Supabase de dev

# 3. Subir servidor de desenvolvimento
npm run dev
```

### Comandos úteis

```bash
npm run typecheck   # Checagem TypeScript
npm run lint        # ESLint
npm run test        # Vitest (testes unitários e de componentes)
npm run test:e2e    # Playwright E2E (viewport mobile 360×800)
npm run build       # Build de produção em dist/
```

---

## Qualidade, testes e documentação adicional

- **Relatório de capacidade:** [`CAPACITY_REPORT.md`](CAPACITY_REPORT.md)
- **Auditoria de segurança:** [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md)
- **Empacotamento Android futuro (Capacitor):** [`docs/CAPACITOR_ANDROID.md`](docs/CAPACITOR_ANDROID.md)
- **Workflows de CI e backup:** `.github/workflows/`

---

## Possíveis melhorias futuras

- Habilitar fila de escrita offline completa com IndexedDB + `idempotency_key` no Postgres (contrato já documentado em `src/features/shared/pwa/offlineQueue.ts`).
- Gerar aplicativo Android nativo via Capacitor reutilizando as mesmas funções RPC do Supabase.
- Adicionar gráficos comparativos mensais de variação de custo unitário por fornecedor/produto.

---

## Licença

Repositório publicado para portfólio técnico e demonstração de arquitetura. Ainda não possui arquivo `LICENSE` formal.
