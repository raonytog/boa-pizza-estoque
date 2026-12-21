# Relatório de Capacidade — Boa Pizza Estoque

> **Data da medição e consulta aos planos:** 21/12/2026
> **Ambiente medido:** Produção (`boa-pizza-estoque-prod`, ref `SEU-PROJETO-PROD`, região `sa-east-1`, PostgreSQL 17.12) + Frontend estático (`https://boa-pizza-estoque.pages.dev`, Cloudflare Pages)
> **Escopo:** Apenas medição, projeção e recomendação. Nenhuma mudança de arquitetura foi implementada nesta fase.

---

## Veredito Executivo

Com o volume real de uma pizzaria pequena (**3 entradas e 12 baixas/dia** no cenário base), o **plano gratuito (R\$ 0,00/mês) aguenta confortavelmente por mais de 10 anos** em capacidade bruta — a projeção quantitativa indica **~33 anos** até atingir os 500 MB do banco (ou **~16 anos** com o dobro do uso), e o consumo de banda (egress) fica abaixo de **1,2%** do limite mensal mesmo sem paginação.

O que exige atenção **não é espaço nem banda**, e sim três fatores operacionais do Supabase Free:
1. **Backup semanal ainda inativo:** o workflow [backup-prod.yml](file:///home/withoutray/github/pizzaria/.github/workflows/backup-prod.yml) existe no repositório, mas os 3 secrets obrigatórios no GitHub ainda não foram configurados (confirmado em 21/12/2026).
2. **Pausa por 7 dias de inatividade:** não ocorre na rotina diária, mas pode acontecer em férias ou fechamento temporário.
3. **Teto funcional de 1.000 linhas do PostgREST:** as listagens de lotes e baixas ainda não são paginadas; isso não estoura o free tier, mas limitará a exibição de registros antigos após ~3–11 meses de uso contínuo.

---

## 1. Medição do uso atual

Todas as medições abaixo foram extraídas diretamente do banco de produção (`SEU-PROJETO-PROD`) após a carga realista de demonstração (`4` categorias, `8` produtos, `11` lotes, `21` baixas, `44` registros de auditoria).

### 1.1. Tamanho atual do banco e espaço por tabela

| Métrica | Valor medido | Observação |
| --- | ---: | --- |
| Tamanho total do banco (`pg_database_size`) | **11,75 MB** (`12.318.387 B`) | Inclui catálogo interno do PostgreSQL + `auth` + `storage` + `public` |
| Espaço útil livre até 500 MB | **488,25 MB** (`511.969.280 B`) | Margem real disponível para crescimento |
| Schema `public` (dados + índices) | **0,49 MB** (`516.096 B`) | Soma de `pg_total_relation_size` das 7 tabelas |

Distribuição física atual das tabelas em `public` (em bytes):

| Tabela | Linhas | Heap | Índices | Total |
| --- | ---: | ---: | ---: | ---: |
| `audit_log` | 44 | 24.576 B | 65.536 B | **122.880 B** |
| `stock_entries` | 11 | 8.192 B | 81.920 B | **98.304 B** |
| `stock_movements` | 21 | 8.192 B | 73.728 B | **90.112 B** |
| `products` | 8 | 8.192 B | 49.152 B | **65.536 B** |
| `allowed_user` | 1 | 8.192 B | 49.152 B | **65.536 B** |
| `categories` | 4 | 8.192 B | 32.768 B | **49.152 B** |
| `app_settings` | 1 | 8.192 B | 16.384 B | **24.576 B** |

### 1.2. Tamanho médio por linha e capacidade em 488,25 MB livres

| Tabela | Média tupla (`pg_column_size`) | Média JSON REST | Estimativa em disco (c/ índices)¹ | Capacidade (só tuplas) | Capacidade realista (em disco) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `categories` | 75,3 B | ~219 B | ~220 B | ~6.799.061 | ~2.327.133 |
| `products` | 105,6 B | ~311 B | ~290 B | ~4.848.194 | ~1.765.411 |
| `stock_entries` | **152,7 B** | ~435 B | **~435 B** (5 índices) | ~3.352.779 | **~1.176.941** |
| `stock_movements` | **159,6 B** | ~418 B | **~420 B** (5 índices) | ~3.207.828 | **~1.218.974** |
| `audit_log` | **502,4 B** | ~597 B | **~950 B** (média operacional)² | ~1.019.047 | **~538.915** |

¹ Inclui cabeçalho de tupla do PostgreSQL (24 B) e overhead de B-trees/alinhamento.
² Detalhamento real medido em `audit_log`: `INSERT categories` = `326,0 B` tupla (`217,0 B` JSON); `INSERT products` = `415,0 B` (`309,4 B` JSON); `INSERT stock_entries` = `565,8 B` (`432,7 B` JSON); `INSERT stock_movements` = `536,0 B` (`416,1 B` JSON). Cada baixa (`register_exit`) gera **2** registros na `audit_log`: 1 `UPDATE stock_entries` (grava `old_data` + `new_data` ≈ `980 B` tupla / `~1.180 B` em disco c/ índices) e 1 `INSERT stock_movements` (`~736 B` em disco c/ índices).

### 1.3. Projeção de crescimento mensal do banco

Premissas de uso para uma pizzaria pequena:
- **Cenário Base:** **3 entradas/dia + 12 baixas/dia** = 90 entradas/mês + 360 baixas/mês (~840 linhas/mês em `audit_log`, sendo ~28/dia incluindo edições pontuais de produtos/configurações).
- **Cenário Intenso (2×):** **6 entradas/dia + 25 baixas/dia** = 180 entradas/mês + 750 baixas/mês (~1.710 linhas/mês em `audit_log`, ~57/dia).

| Componente | Cenário Base (B/mês) | Cenário Intenso 2× (B/mês) |
| --- | ---: | ---: |
| `stock_entries` | 90 × 435 B = `39.150 B` | 180 × 435 B = `78.300 B` |
| `stock_movements` | 360 × 420 B = `151.200 B` | 750 × 420 B = `315.000 B` |
| `audit_log` — `INSERT stock_entries` | 90 × 766 B = `68.940 B` | 180 × 766 B = `137.880 B` |
| `audit_log` — `UPDATE stock_entries` | 360 × 1.180 B = `424.800 B` | 750 × 1.180 B = `885.000 B` |
| `audit_log` — `INSERT stock_movements` | 360 × 736 B = `264.960 B` | 750 × 736 B = `552.000 B` |
| `audit_log` — edições pontuais | ~30 × 833 B ≈ `25.000 B` | ~30 × 650 B ≈ `19.500 B` |
| **Subtotal bruto** | **~0,93 MB/mês** (`974.050 B`) | **~1,90 MB/mês** (`1.987.680 B`) |
| **Com margem MVCC/bloat (~25–30%)** | **~1,21 MB/mês (~14,5 MB/ano)** | **~2,48 MB/mês (~29,8 MB/ano)** |

> **Observação-chave:** a tabela `audit_log` sozinha representa **~80%** de todo o crescimento do banco de dados (`783,7 KB` de `974,1 KB` brutos no cenário base).

### 1.4. Payloads reais, requisições e bandwidth (egress) por sessão

Payloads JSON medidos via `octet_length` no banco de produção:

| Endpoint / View / RPC | Linhas medidas | Tamanho JSON |
| --- | ---: | ---: |
| `v_product_stock` | 8 produtos | **3.247 B** (~406 B/produto) |
| `v_low_stock_alerts` | 2 alertas | **814 B** (~407 B/alerta) |
| `v_expiring_batches` | 3 lotes | **1.233 B** (~411 B/lote) |
| `app_settings` | 1 linha | **88 B** |
| `categories` | 4 categorias | **876 B** (~219 B/categoria) |
| `products` (alert_threshold) | 8 produtos | **2.491 B** (~311 B/produto) |
| `stock_entries` (sem paginação) | 11 lotes | **4.782 B** (~435 B/lote) |
| `stock_movements` (sem paginação) | 21 baixas | **8.780 B** (~418 B/baixa) |
| `get_cost_balance` (7 dias) | 8 produtos / 7 dias | **4.815 B** |
| `get_cost_balance` (30 dias) | 8 produtos / 30 dias | **6.678 B** |

Fluxo de uma **sessão típica de uso diário** (mapeado a partir dos arquivos em `src/features/`):

| Etapa da sessão | Requisições | Payload hoje (demo) | Payload após 1 ano (35 prod., s/ paginação) |
| --- | ---: | ---: | ---: |
| Login/sessão (`auth` + `allowed_user`) | 2 | ~3 KB | ~3 KB |
| Painel inicial (`v_product_stock`, `v_low_stock_alerts`, `v_expiring_batches`, `app_settings`, `stock_movements limit 6`) | 5 | ~8 KB | ~20 KB |
| Produtos (`categories`, `v_product_stock`, `products`) | 3 | ~6 KB | ~20 KB |
| Entrada (`stock_entries` + 1 `insert` + refetch) | 3 | ~6 KB | ~435 KB (teto PostgREST 1.000 linhas) |
| Baixas (`stock_movements` + 4 `register_exit` + refetch) | 9 | ~12 KB | ~420 KB (teto PostgREST 1.000 linhas) |
| Relatório 7 dias (`get_cost_balance`) | 1 | ~5 KB | ~18 KB |
| Overhead HTTP/TLS/CORS (~0,7 KB × 23) | — | ~15 KB | ~15 KB |
| **Total por sessão** | **23 reqs/sessão** | **~55 KB** | **~0,95 MB** (`~931–973 KB`) |

*Nota sobre queries com limite atual no código:* [dashboardService.ts](file:///home/withoutray/github/pizzaria/src/features/reports/services/dashboardService.ts) limita últimas movimentações a `6` linhas e [settingsService.ts](file:///home/withoutray/github/pizzaria/src/features/settings/services/settingsService.ts) limita `audit_log` a `100` linhas. Já [stockEntriesService.ts](file:///home/withoutray/github/pizzaria/src/features/stock/services/stockEntriesService.ts) e [stockMovementsService.ts](file:///home/withoutray/github/pizzaria/src/features/stock/services/stockMovementsService.ts) ainda não usam paginação e ficam sujeitos ao teto padrão de 1.000 linhas por requisição do PostgREST.

**Quantas sessões cabem em 5 GB/mês (`5.120 MB` / `5.242.880 KB`):**
- **Hoje (~55 KB/sessão):** **~95.325 sessões/mês** (~3.177 sessões/dia).
- **Após 1 ano sem paginação (~0,95 MB/sessão):** **~5.389 sessões/mês** (~180 sessões/dia).
- Com **2 sessões/dia** (60/mês) após 1 ano: **`~0,06 GB/mês`** (~**1,1%** de 5 GB).
- Requisições diárias típicas: **~25 a 46 reqs/dia** (1 a 2 sessões).

---

## 2. Confronto com os limites reais do plano gratuito

Limites oficiais consultados em **21/12/2026**:
- Supabase Pricing & Docs: https://supabase.com/pricing e https://supabase.com/docs/guides/platform/billing-on-supabase
- Supabase Connections: https://supabase.com/docs/guides/database/connecting-to-postgres
- Cloudflare Pages Limits: https://developers.cloudflare.com/pages/platform/limits/
- Cloudflare Workers Limits: https://developers.cloudflare.com/workers/platform/limits/

### 2.1. Supabase Free (US\$ 0/mês)

| Recurso | Limite oficial | Uso atual / esperado | Quando seria atingido |
| --- | --- | --- | --- |
| Banco de dados | **500 MB** por projeto | **11,75 MB** hoje (+1,21 MB/mês base) | **~33 anos** (base) / **~16 anos** (2×) |
| Egress (bandwidth) | **5 GB/mês** (+ 5 GB cached egress) | **0,003 GB/mês** hoje / **~0,06 GB/mês** em 1 ano (base) | **Nunca** no volume esperado (< 2,5% mesmo em 2×) |
| Armazenamento de arquivos (Storage) | **1 GB** | **0 B** (app não faz upload de arquivos) | **Nunca** |
| Usuários ativos mensais (MAU) | **50.000 MAU** | **1 MAU** (administrador único) | **Nunca** |
| Conexões simultâneas | **60 diretas** / **200 pooler** | **1–2 conexões** esporádicas via PostgREST | **Nunca** |
| Pausa por inatividade | Após **7 dias** sem atividade | Uso diário esperado (exceto férias) | **A cada pausa > 7 dias** sem ping automático |
| Backup automático | **Nenhum** | Depende do workflow semanal no GitHub Actions | **Risco imediato** (secrets ainda não configurados) |
| Retenção de logs | **1 dia** (API & DB) | Logs do Supabase duram 24h; `audit_log` é permanente | **Sempre** para depuração > 24h |
| Projetos ativos por org | **2 projetos ativos** | **2 projetos** (`dev` + `prod`, ambos `ACTIVE_HEALTHY`) | **No limite exato (2/2)** — sem folga p/ 3º projeto |

### 2.2. Cloudflare Pages Free (US\$ 0/mês)

| Recurso | Limite oficial | Uso atual / esperado | Quando seria atingido |
| --- | --- | --- | --- |
| Bandwidth de assets estáticos | **Ilimitado** | ~1–10 MB/mês (PWA em cache no celular) | **Nunca** |
| Requisições estáticas | **Ilimitadas** | Dezenas/mês | **Nunca** |
| Builds por mês | **500 builds/mês** (1 simultâneo, timeout 20 min) | ~2–10 builds/mês (manutenção/atualizações) | **Nunca** |
| Arquivos por deploy | **20.000 arquivos** (máx. 25 MiB/arquivo) | **13 arquivos / 1,72 MB** medidos em `dist/` | **Nunca** (0,065% do limite) |
| Workers / Pages Functions | **100.000 reqs/dia** (10 ms CPU/req) | **0 reqs/dia** (SPA 100% estática) | **Nunca** |

---

## 3. Fator limitante, simulação (1, 3 e 5 anos) e risco de pausa

### 3.1. Qual recurso esgota primeiro?

- **Fator limitante quantitativo (longo prazo):** **Tamanho do banco de dados (500 MB)**, puxado principalmente pela tabela imutável **`audit_log` (~80% do crescimento)**. Mesmo assim, o esgotamento levaria **~33 anos** no cenário base ou **~16 anos** no cenário 2×.
- **Fator limitante operacional (curto prazo):** **Regras do plano gratuito**, nesta ordem:
  1. Falta de backup automático nativo (enquanto os secrets do workflow semanal não forem preenchidos).
  2. Pausa automática após **7 dias** sem atividade (ex.: férias coletivas ou fechamento da pizzaria).
  3. Teto de 1.000 linhas por query nas telas sem paginação (afeta UX/completude histórica antes de afetar cota).

### 3.2. Projeção para 1, 3 e 5 anos

| Horizonte | Banco Base (MB) | % de 500 MB | Banco 2× (MB) | % de 500 MB | Egress Base (GB/mês) | % de 5 GB | Egress 2× (GB/mês) | % de 5 GB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Hoje** | 11,75 MB | 2,4% | 11,75 MB | 2,4% | 0,003 GB | 0,1% | 0,006 GB | 0,1% |
| **1 ano** | 26,3 MB | 5,3% | 41,5 MB | 8,3% | 0,06 GB | 1,1% | 0,11 GB | 2,2% |
| **3 anos** | 55,3 MB | 11,1% | 101,0 MB | 20,2% | 0,06 GB | 1,1% | 0,11 GB | 2,2% |
| **5 anos** | 84,4 MB | 16,9% | 160,6 MB | 32,1% | 0,06 GB | 1,1% | 0,12 GB | 2,3% |

*Obs.: o egress estabiliza em ~0,06 GB/mês (base, 2 sessões/dia) e ~0,11 GB/mês (2×, 4 sessões/dia) porque as duas queries sem paginação (`stock_entries` e `stock_movements`) atingem o teto de 1.000 linhas do PostgREST já no primeiro ano. O pequeno acréscimo até o ano 5 reflete um catálogo um pouco maior de produtos.*

### 3.3. Risco de pausa por inatividade (7 dias)

- **Na rotina normal:** o dono acessa o sistema diariamente para dar baixa e consultar alertas, o que mantém o projeto ativo.
- **Cenário de risco:** férias, reforma ou feriado prolongado (≥ 7 dias sem login). Quando um projeto Free pausa, o site exibe erro de conexão até ser reativado manualmente no painel do Supabase.
- **Mitigação recomendada (não implementada nesta fase):**
  - Configurar um job leve de "ping" no GitHub Actions com `cron: '0 9 */5 * *'` (a cada 5 dias) executando um `SELECT 1` autenticado ou consulta leve via REST API/URL de healthcheck, **ou**
  - Ajustar o próprio [backup-prod.yml](file:///home/withoutray/github/pizzaria/.github/workflows/backup-prod.yml) (uma vez ativado) para rodar a cada 5 dias — o `pg_dump` já gera atividade real no Postgres e funciona simultaneamente como backup e keep-alive.

---

## 4. Pontos únicos de falha do plano gratuito

### 4.1. Sem backup automático nativo — verificação do backup semanal

Verificação realizada em **21/12/2026** via GitHub CLI (`gh secret list` e `gh run list` em `raonytog/boa-pizza-estoque`):
- **Arquivo do workflow:** [backup-prod.yml](file:///home/withoutray/github/pizzaria/.github/workflows/backup-prod.yml) existe e está configurado para todo domingo às 06:00 UTC (`03:00` Brasília).
- **Status real:** **ainda NÃO está ativo/executando.** O comando `gh secret list` retornou **`no secrets found`** e `gh run list` mostra apenas execuções do workflow `CI`.
- **Ação pendente do desenvolvedor:** cadastrar no repositório GitHub os 3 secrets exigidos (`SUPABASE_PROD_DB_URL`, `BACKUP_REPO` e `BACKUP_REPO_TOKEN`) e disparar um `workflow_dispatch` manual para validar o primeiro dump `.sql.gz`.

### 4.2. Retenção de logs de apenas 1 dia

- Os logs de API/Auth/Postgres no painel do Supabase Free somem após **24 horas**, o que dificulta investigar incidentes descobertos dias depois (ex.: falha de login ou erro inesperado no celular do dono).
- **Alternativa sem custo:** manter a trilha de negócio na própria tabela **`audit_log`** (que já é imutável e não expira — hoje cobre todas as alterações de tabelas de negócio e trocas de senha). Caso no futuro seja necessário investigar falhas técnicas antigas, pode-se registrar eventos críticos de erro/autenticação em `audit_log` (com cuidado para nunca gravar senhas ou tokens) ou consultar o histórico salvo nos dumps semanais.

### 4.3. Limite de 2 projetos ativos na organização

Verificação realizada em **21/12/2026** via Supabase API (`list_projects`):
- `boa-pizza-estoque` (`SEU-PROJETO-DEV`, `sa-east-1`) — **`ACTIVE_HEALTHY`** (DEV)
- `boa-pizza-estoque-prod` (`SEU-PROJETO-PROD`, `sa-east-1`) — **`ACTIVE_HEALTHY`** (PROD)
- **Total:** **2 de 2 projetos ativos.** O ambiente `dev + prod` cabe exatamente no plano gratuito, mas não há folga para criar um 3º projeto ativo (ex.: staging) sem pausar o `dev` ou fazer upgrade.

---

## 5. Recomendação final

### Veredito

> **O plano gratuito aguenta confortavelmente por mais de 10 anos** (projeção de **~16 a 33 anos** em capacidade de banco e **< 2,5%** do egress mensal) mantendo o custo em **R\$ 0,00/mês**.

Para operar com segurança no plano gratuito desde já, o único item indispensável é **configurar os 3 secrets do workflow [backup-prod.yml](file:///home/withoutray/github/pizzaria/.github/workflows/backup-prod.yml)** (e, opcionalmente, reduzir o intervalo para 5 dias para também eliminar o risco de pausa em férias).

### Se e quando migrar para pago

- **Próximo degrau mínimo necessário:** contratar **apenas o Supabase Pro (US\$ 25/mês)** para o projeto de produção, mantendo **Cloudflare Pages no Free (R\$ 0/mês)** e GitHub no Free.
- **Motivo real para migrar (se um dia decidir):** **SLA e tranquilidade operacional**, não espaço nem banda — o Pro traz:
  - Backups diários automáticos (retenção de 7 dias) sem depender de GitHub Actions.
  - Zero pausa por inatividade.
  - 8 GB de banco, 250 GB de egress e 100.000 MAU.
  - Retenção maior de logs e proteção nativa contra senhas vazadas (`leaked password protection`).
- **Gatilhos objetivos recomendados para reavaliar:**
  - Se o banco ultrapassar **350 MB** (70% de 500 MB), **ou**
  - Se a pizzaria passar a exigir **backup diário automatizado gerenciado** / recuperação rápida sem intervenção do desenvolvedor.

### 3 ações de baixo custo para esticar o plano gratuito

1. **Paginar `stock_entries` e `stock_movements` (maior impacto no egress e UX):**
   - Limitar as listagens a **30–50 itens por página** com filtros de período. Isso evita bater no teto de 1.000 linhas do PostgREST após alguns meses e reduz o egress de **~0,95 MB/sessão** para **< 0,10 MB/sessão** (~**0,006 GB/mês**).
2. **Aumentar o `staleTime` do TanStack Query no Painel e Produtos:**
   - Hoje o padrão global em [providers.tsx](file:///home/withoutray/github/pizzaria/src/app/providers.tsx) é `60_000 ms` (1 min), enquanto `useStockEntries` já usa 5 min. Subir Painel e Produtos para **5 minutos** (mantendo a invalidação automática após cada entrada/baixa) corta requisições repetidas ao alternar abas no celular.
3. **Compactar/arquivar `audit_log` antigo se um dia o banco passar de ~300 MB:**
   - Como `audit_log` responde por ~80% do espaço, exportar registros com mais de 12–24 meses para o repositório privado de backups (em `.sql.gz` ou `.jsonl.gz`) e removê-los em transação de manutenção mantém o banco enxuto por décadas no plano gratuito.
