# IA → System Prompt e Modelos LLM — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Telas SAAS_SUPPORT para editar o system prompt da plataforma e a lista ordenada de modelos LLM.
**Architecture:** `src/app/ia/platform.service.ts` (HTTP `/internal/...` do vip-ia) + `platform-prompt.page.ts` + `llm-models.page.ts`; rotas em `ia.routes.ts`; menu IA com `service` só em Agentes.
**Spec:** design aprovado na conversa de 2026-12-16 (resumo abaixo).

## Global Constraints
- Branch `feat/elevenlabs-transcription` (decisão do usuário: sem branch de feature).
- Selector `p-*`, Prettier, `executeRequest(...,10_000)` + `httpHeaders()`, tipos em `src/app/types/`.
- Rotas e menu: `roleGuard(ROLE_SAAS_SUPPORT)` / `roles: [ROLE_SAAS_SUPPORT]`, sem exigir serviço IA.
- System prompt: máx. 10000 caracteres; em branco é permitido (desliga o prefixo).
- Modelos: 1 a 3, sem vazios, sem duplicados (trim), ordem da tela = prioridade.

## Review Focus
- Erro da API ao salvar: mensagem de erro, sem perder o que foi digitado (testes T2/T3).
- Modelo duplicado com espaços (" a/b" e "a/b"): Salvar bloqueado (T3).
- Remover até sobrar 1: botão remover desabilitado na última linha (T3).
- Admin de empresa sem SAAS não vê System Prompt/Modelos; SAAS sem serviço IA vê (T4).

### Task 1: PlatformService + tipos
- `types/platform.ts`: `PlatformPrompt { content: string }`, `LlmModel { model: string; priority: number; active: boolean }`.
- `PlatformService`: `getPrompt()`, `savePrompt(content)` (PUT `{content}`), `listModels()`, `saveModels(models: string[])` (PUT `[{model}]`).
- Testes HttpTestingController (método, URL, body). Commit `feat(ia): PlatformService`.

### Task 2: Página System Prompt (`/ia/platform-prompt`)
- Carrega, textarea (maxlength 10000) + contador, Salvar → toast sucesso; erro → mensagem, texto mantido.
- Testes: carrega texto; salvar chama savePrompt; erro mostra mensagem. Commit.

### Task 3: Página Modelos LLM (`/ia/llm-models`)
- Linhas com input, ↑/↓, remover (desabilitado se 1 linha); Adicionar (desabilitado com 3); Salvar inválido com vazio/duplicado.
- Testes: carrega na ordem; mover para cima troca ordem; adicionar limitado a 3; duplicado com espaços invalida; salvar envia trim na ordem; erro mostra mensagem. Commit.

### Task 4: Rotas + menu
- `ia.routes.ts`: duas rotas com `roleGuard(ROLE_SAAS_SUPPORT)`; Agentes mantém guard de serviço.
- Menu: `service` sai do grupo IA e vai para o item Agentes; novos itens System Prompt (`pi pi-comment`) e Modelos LLM (`pi pi-server`) com `roles: [ROLE_SAAS_SUPPORT]`.
- Testes de menu: SAAS sem serviço IA vê IA/System Prompt/Modelos LLM e não vê Agentes; admin com IA vê Agentes e não vê os outros. Suíte + build. Commit.
