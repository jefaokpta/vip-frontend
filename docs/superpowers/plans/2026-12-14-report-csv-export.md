# Exportar CSV do Relatório de Chamadas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Botão "Exportar CSV" no Relatório de Chamadas que baixa a visão atual (filtros + pesquisa + ordenação, todas as páginas).

**Architecture:** Função pura `buildReportCsv` em `report-csv.ts` gera o texto; a página coleta as linhas da `p-table` (`dt.filteredValue ?? tableRows()`), chama a função e dispara download via Blob.

**Tech Stack:** Angular 19 standalone + Signals, PrimeNG 19 Table, Karma/Jasmine.

**Spec:** `docs/superpowers/specs/2026-12-14-report-csv-export-design.md`

## Global Constraints

- Separador `;`, quebra de linha `\r\n`, prefixo BOM `﻿`.
- Cabeçalho exato: `Data/Hora;Origem;Destino;Sentido;Status;Centro de custo;Duração (s);Duração;Custo`
- Sentido: `OUTBOUND` → `Saída`, qualquer outro → `Entrada`.
- Custo: 2 casas, vírgula decimal, sem "R$" (ex.: `0,35`).
- Nome do arquivo: `chamadas_<yyyy-MM-dd>_a_<yyyy-MM-dd>.csv` (datas locais).
- Prettier: 4 espaços, aspas simples, printWidth 120; imports via `@/`.

## Review Focus

- Campo com `;`, `"` ou quebra de linha (ex.: nome de centro de custo) → deve vir entre aspas com `"` duplicadas, sem quebrar colunas. (teste na Task 1)
- Pesquisa ativa → CSV contém só as linhas filtradas, não as 30 da página nem todas. (teste na Task 2)
- Ordenação ativa → CSV na mesma ordem da tela (`dt.filteredValue`/`dt.value` já ordenados). (coberto pela fonte de dados da Task 2)
- Tabela vazia → botão desabilitado. (teste na Task 2)
- Período de um dia só (dateRange vazio ou `[d, null]`) → nome usa a mesma data nos dois lados. (teste na Task 1)

---

### Task 1: Gerador de CSV puro

**Files:**
- Create: `src/app/pabx/report/report-csv.ts`
- Test: `src/app/pabx/report/report-csv.spec.ts`

**Interfaces:**
- Consumes: `formatDate`, `formatDuration`, `dispositionTranslate` de `@/pabx/report/cdr-format`.
- Produces:
  - `export interface ReportCsvRow { startTime: Date | string; displaySrc: string; destination: string; userfield: string; disposition: string; costCenter: string; billableSeconds: number; cost: number; }`
  - `export function buildReportCsv(rows: ReportCsvRow[]): string`
  - `export function reportCsvFileName(start: Date, end: Date): string`

- [ ] **Step 1: Escrever testes falhando** em `report-csv.spec.ts`:
  - `começa com BOM e cabeçalho`: `buildReportCsv([])` === `'﻿' + HEADER + '\r\n'`.
  - `formata linha`: row `{startTime: new Date(2026,11,14,9,5,3), displaySrc:'1001', destination:'11999990000', userfield:'OUTBOUND', disposition:'ANSWERED', costCenter:'Vendas', billableSeconds:65, cost:0.345}` → segunda linha `14/12/2026 09:05:03;1001;11999990000;Saída;Atendida;Vendas;65;00:01:05;0,35`.
  - `INBOUND vira Entrada`.
  - `escapa campos`: costCenter `'A;B "x"'` → `"A;B ""x"""`; costCenter com `\n` também vai entre aspas.
  - `nome do arquivo`: `reportCsvFileName(new Date(2026,11,1), new Date(2026,11,14))` === `chamadas_2026-12-01_a_2026-12-14.csv`; mesma data nos dois → `chamadas_2026-12-14_a_2026-12-14.csv`.

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx ng test --watch=false --include='**/report/report-csv.spec.ts'`
  Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar** `report-csv.ts`. Custo via `cost.toFixed(2).replace('.', ',')`. Escape: se contém `;`, `"`, `\r` ou `\n`, envolver em aspas e duplicar `"`.

- [ ] **Step 4: Rodar e ver passar** (mesmo comando). Expected: PASS.

- [ ] **Step 5: Commit** `feat(report): gerador de CSV do relatório de chamadas`

### Task 2: Botão de exportação na página

**Files:**
- Modify: `src/app/pabx/report/report.page.ts` (bloco Search ~linhas 164-177; classe)
- Test: `src/app/pabx/report/report.page.spec.ts`

**Interfaces:**
- Consumes: `buildReportCsv`, `reportCsvFileName` (Task 1).
- Produces: método público `exportCsv(): void`; `computed` `canExport = tableRows().length > 0`.

- [ ] **Step 1: Escrever testes falhando** em `report.page.spec.ts` (seguir setup existente do arquivo):
  - `botão Exportar CSV desabilitado sem linhas`: estado vazio → `p-button` com label `Exportar CSV` está `disabled`.
  - `exporta só linhas filtradas pela pesquisa`: popular estado com 2 cdrs (destinos `111` e `222`), aplicar pesquisa `222`, espiar `URL.createObjectURL` e capturar o Blob; texto do Blob contém `222` e não contém `;111;`.

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx ng test --watch=false --include='**/report/report.page.spec.ts'`
  Expected: FAIL.

- [ ] **Step 3: Implementar**
  - Template: mudar o container da pesquisa para `flex justify-end gap-2 mb-2` e adicionar antes do `p-iconfield`: `<p-button label="Exportar CSV" icon="pi pi-download" outlined [disabled]="!canExport()" (onClick)="exportCsv()" />`.
  - `exportCsv()`: linhas = `this.dt.filteredValue ?? this.dt.value ?? this.tableRows()`; período = `dateRange()[0] ?? hoje`, `dateRange()[1] ?? início`; cria `Blob([csv], {type:'text/csv;charset=utf-8'})`, `<a download>` com `URL.createObjectURL`, `click()`, `URL.revokeObjectURL`.
  - Se `filteredValue` estiver vazio (pesquisa sem resultado) exportar só o cabeçalho é aceitável.

- [ ] **Step 4: Rodar suíte do relatório**
  Run: `npx ng test --watch=false --include='**/pabx/report/**/*.spec.ts'`
  Expected: todos PASS.

- [ ] **Step 5: Formatar e commitar**
  `npx prettier --write src/app/pabx/report/report.page.ts src/app/pabx/report/report-csv*.ts` → commit `feat(report): botão Exportar CSV no relatório de chamadas`
