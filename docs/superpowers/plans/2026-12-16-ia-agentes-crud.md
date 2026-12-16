# Menu IA → Agentes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tela de CRUD de agentes de IA da empresa (criar, editar, excluir, copiar, automático), no menu SERVIÇOS → IA → Agentes.

**Architecture:** Só frontend. Novo domínio `src/app/ia/` com `agent.service.ts` (HTTP para `environment.IA_BACKEND_URL`), página `agents.page.ts` e `ia.routes.ts`. O menu ganha filtro por `service` (via `UserService.hasService`).

**Tech Stack:** Angular 19 standalone + Signals, PrimeNG 19 (Table, Dialog, ToggleSwitch, ConfirmDialog, Toast, Tag), Tailwind, Karma/Jasmine.

**Spec:** `docs/superpowers/specs/2026-12-16-ia-agentes-crud-design.md`

## Global Constraints
- Selector com prefixo `p` (ex.: `p-agents-page`). Prettier: 4 espaços, aspas simples, sem trailing comma, printWidth 120.
- Imports com `@/...` para `src/app`. Tipos em `src/app/types/agent.ts`.
- HTTP via `executeRequest(..., 10_000)` + `httpHeaders()` de `@/util/utils`, como em `pabx/report/transcription.service.ts`.
- Menu IA só com `ServiceEnum.IA` e `roles: [RoleEnum.ROLE_COMPANY_ADMIN]`.
- `outputType` sempre `'TEXT'` no request; modelos LLM nunca aparecem.
- Editar/Excluir só quando `agent.editable`; senão Visualizar (dialog read-only) + Copiar.
- Cópia: `POST /agents` com `name: 'Cópia de ' + nome`, mesma `description`/`prompt`, `visibility: 'PRIVATE'`, `active: true`; em seguida abre a edição da cópia.
- Textos da UI em pt-BR. Testes: `npx ng test --watch=false --browsers=ChromeHeadless`.

## Review Focus
- Erro da API (403/400/timeout) ao salvar/alternar automático: toast de erro e a chave volta ao estado anterior (teste na Task 2).
- Agente público de outra empresa: nenhuma ação de escrita visível (teste na Task 2).
- Nome/prompt vazios ou só espaços: botão Salvar desabilitado (teste na Task 2).
- Agente desativado (`active=false`) não pode ter automático ligado: chave desabilitada (teste na Task 2).
- Usuário com serviço IA mas sem ROLE_COMPANY_ADMIN não vê o menu (teste na Task 3).

---

### Task 1: Tipos e AgentService

**Files:**
- Create: `src/app/types/agent.ts`, `src/app/ia/agent.service.ts`, `src/app/ia/agent.service.spec.ts`

**Interfaces:**
- Produces:
  - `type AgentVisibility = 'PRIVATE' | 'PUBLIC'`
  - `interface Agent { id: number; name: string; description: string | null; prompt: string; outputType: string; visibility: AgentVisibility; version: number; active: boolean; platform: boolean; editable: boolean; autoEnabled: boolean }`
  - `interface AgentRequest { name: string; description: string | null; prompt: string; outputType: 'TEXT'; visibility: AgentVisibility; active: boolean }`
  - `AgentService` (`providedIn: 'root'`): `list(): Promise<Agent[]>` (GET `/agents`), `create(r: AgentRequest): Promise<Agent>` (POST `/agents`), `update(id: number, r: AgentRequest): Promise<Agent>` (PUT `/agents/{id}`), `delete(id: number): Promise<void>` (DELETE `/agents/{id}`), `enableAuto(id): Promise<void>` (PUT `/agents/{id}/auto`), `disableAuto(id): Promise<void>` (DELETE `/agents/{id}/auto`), `copy(a: Agent): Promise<Agent>` (create conforme Global Constraints).

- [ ] Step 1: spec com `HttpTestingController`: um teste por método verificando método HTTP + URL `${environment.IA_BACKEND_URL}/agents...`; teste `copy` verifica body `{ name: 'Cópia de Resumo', description, prompt, outputType: 'TEXT', visibility: 'PRIVATE', active: true }`.
- [ ] Step 2: rodar, ver falhar. Step 3: implementar. Step 4: rodar, ver passar.
- [ ] Step 5: commit `feat(ia): tipos e AgentService`.

### Task 2: Página de agentes

**Files:**
- Create: `src/app/ia/agents.page.ts`, `src/app/ia/agents.page.spec.ts`, `src/app/ia/ia.routes.ts`
- Modify: `src/app.routes.ts` (filho do AppLayout: `{ path: 'ia', loadChildren: () => import('@/ia/ia.routes') }`)

**Interfaces:**
- Consumes: Task 1.
- Produces: rota `/ia/agents` → `AgentsPage` (selector `p-agents-page`).

Comportamento:
- Carrega `list()` no init; tabela: Nome, Descrição, Visibilidade (Privado/Público), Situação (Ativo/Inativo), tag "Plataforma" se `platform`, coluna Automático com `p-toggleswitch` (desabilitado se `!active`), Ações.
- Botão "Novo agente" abre dialog vazio. Dialog: Nome, Descrição, Prompt (textarea 12 linhas), Visibilidade (select Privado/Público), Ativo; Salvar desabilitado se nome ou prompt `trim()` vazio; read-only quando aberto via Visualizar (campos desabilitados, sem Salvar).
- Excluir: `ConfirmationService.confirm` → `delete` → recarrega + toast sucesso.
- Automático: chama enable/disable; em erro, toast e reverte o valor.
- Copiar: `copy()` → recarrega → abre edição da cópia; toast "Agente copiado".

- [ ] Step 1: testes (AgentService mockado com `jasmine.createSpyObj`):
  - `lista os agentes ao iniciar` (renderiza os nomes);
  - `agente não editável mostra Visualizar e Copiar, sem Editar/Excluir`;
  - `Salvar desabilitado com nome ou prompt em branco`;
  - `salvar novo chama create com outputType TEXT`;
  - `toggle automático chama enableAuto; em erro reverte e mostra toast`;
  - `toggle desabilitado para agente inativo`;
  - `copiar chama copy e abre a edição da cópia`.
- [ ] Step 2: falhar. Step 3: implementar. Step 4: passar (suíte inteira). `npm run format`.
- [ ] Step 5: commit `feat(ia): página de agentes`.

### Task 3: Menu IA

**Files:**
- Modify: `src/app/layout/components/app.menu.ts`, `src/app/layout/components/app.menu.spec.ts`

- [ ] Step 1: no spec, mock de `UserService` ganha `hasService: (s) => services.includes(s)` (parâmetro `services: ServiceEnum[] = []` em `buildMenu`). Testes:
  - `admin com serviço IA vê IA e Agentes`;
  - `admin sem serviço IA não vê IA`;
  - `supervisor com serviço IA não vê IA`.
- [ ] Step 2: falhar. Step 3: no grupo SERVIÇOS, item `{ label: 'IA', icon: 'pi pi-fw pi-sparkles', roles: [ROLE_COMPANY_ADMIN], service: ServiceEnum.IA, items: [{ label: 'Agentes', icon: 'pi pi-fw pi-android', routerLink: ['/ia/agents'] }] }`; `filterByRole` exclui item com `item['service']` quando `!userService.hasService(...)`.
- [ ] Step 4: suíte inteira passa + `npm run build`. Step 5: commit `feat(ia): menu IA → Agentes`.
