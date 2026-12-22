# pabx/report

## Overview
Relatório de chamadas (CDRs) com filtros, gráfico por hora/dia e detalhe da chamada com interações, gravações e transcrições de IA. Também fornece funções puras de formatação, estatística e gráficos reutilizadas por outros painéis e relatórios.

## Interface
- `ReportService` (`report.service.ts`): `findToday()` (via `findByDateRange` com o dia atual), `findMine()`, `findByDateRange(start, end)`, `findById(id): Promise<CdrDetail>`.
- `TranscriptionService` (`transcription.service.ts`): `findByCdr(uniqueId): Promise<Transcription[]>` e `findStatuses(uniqueIds): Promise<RecordStatus[]>` no backend de IA.
- `TranscriptionTimeline` (`app-transcription-timeline`): `@Input() transcription`, `@Input() loading`, `@Output() seek(segundos)`; começa recolhida (botão "Ver transcrição (N falas)"); balões por turno, falante par à esquerda e ímpar à direita.
- `transcription-view.ts`: `recordNameFromUrl`, `transcriptionsByRecord`, `speakerLabel`, `speakerColorClass` (cor do rótulo por falante), `callAnalysisState`, `analysisStateByCdr`, `analysisIcon` (estado da análise de uma chamada inteira), `isRightSide`, `formatOffset`, `transcriptionStatusText`.
- `ReportStateService` (`report-state.service.ts`): signals `dateRange`, `statusFilter`, `costCenterFilter`, `searchText`; `cdrs`, `loaded` (readonly); `setCdrs(cdrs)`, `reset()`.
- `ReportPage` (`app-report-page`, rota `pabx/call-report`): `onDateSelect()`, `onClearDate()`.
- `ReportDetailPage` (`app-report-detail-page`): rota `calls/:id` (em `app.routes.ts`; `pabx/call-report/detail/:id` redireciona para ela).
- `cdr-format.ts`: `formatDate`, `formatDuration`, `dispositionSeverity`, `costCenterLabel`, `dispositionTranslate`.
- `cdr-stats.ts`: `avgDurationSeconds`, `answerRate`, `totalTalkSeconds`.
- `cdr-chart.ts`: `ChartBucket`, `bucketKey`, `hourlyBuckets`, `dailyBuckets`, `buildCallsChart`.
- `count-bar-chart.ts`: `CountBar`, `buildCountBarChart`, `answerBars`, `unansweredCount` (`buildCountBarChart` é usado pelos relatórios de URA e pesquisa; `answerBars` pelo de pesquisa).

## Invariants
- Os filtros e os CDRs carregados ficam em `ReportStateService` (root) e sobrevivem à navegação; `ReportPage` só busca as chamadas do dia atual se `loaded()` for falso. O estado é resetado ao entrar/sair do gerenciamento de outra empresa.
- Intervalo de datas: no máximo 2 meses a partir da data inicial, limitado a hoje; o fim do intervalo é ajustado para 23:59:59.999; trocar o intervalo limpa os filtros de status e centro de custo.
- `costCenterFilter`: `null` = todos, `''` = chamadas sem centro de custo.
- Consultas de CDR usam timeout de 10 s; `start`/`end` vão como epoch em ms.
- Transcrições aparecem embaixo de cada interação com gravação. Sem `ServiceEnum.IA` não há busca no vip-ia, e cada interação mostra "Transcrição indisponível". A interação é casada com a transcrição pelo `recordName`, extraído do `recordingUrl` assinado (`recordings/{companyId}/{recordName}.mp3`), porque o CDR do manager não expõe o nome. Os falantes são numerados por gravação, e clicar no instante de um turno posiciona o `<audio>` daquela interação.
- `ReportDetailPage` volta para `/pabx/call-report` quando aberta com `?from=call-report`.

## Side Effects
- HTTP (`API_BACKEND_URL`): `GET /cdrs/mine`, `GET /cdrs?start&end`, `GET /cdrs/{id}`, `GET /accounts`.
- HTTP (`IA_BACKEND_URL`): `GET /transcriptions/by-cdr/{uniqueId}`, `POST /transcriptions/statuses`.
- Reprodução de gravações via `<audio>` com `recordingUrl` da interação.
- Gráficos leem variáveis CSS do documento.

## Verification
- Run: `npm test` (na raiz de `frontend/`)

## Busca na conversa (busca semântica)

- `search.service.ts`: `status()` (`GET /search/status`) e `search()` (`POST /search`, 20 s) no vip-ia.
- `report.page.ts`: campo "Buscar na conversa" só para quem vê os resumos proativos (`canSeeProactive`) e com a
  busca ligada na plataforma. O resultado fica em `searchResult`; com ele, `filteredCdrs` mostra só as chamadas
  encontradas, por relevância, e tabela, KPIs, gráfico e CSV seguem essa lista. Colunas extras de faixa e trecho;
  aviso com contagem, cobertura e "Limpar busca"; sem candidatas, "Aumentar período" até a mais parecida (máximo de
  2 meses) e repete a busca. Trocar o período limpa a busca; resposta de busca antiga é descartada.
