# pages/dashboard

## Overview
Painéis operacionais: "Minhas Chamadas" (página inicial do app), painel de ramais em tempo real, painel de filas com métricas de SLA/TME e alertas, e painel de workers de mídia. Inclui o estado em memória das chamadas do usuário e as funções puras de métricas de fila.

## Interface
- `MyCallsDashboard` (`app-my-calls-dashboard`, `my-calls.dashboard.ts`): rota `''` da área autenticada; `refresh()`, `onFilterGlobal(event)`, `loadVisibleAnalysis()`, `analysisFor(uniqueId)`; signal `analysisByCdr`; computeds `totalCalls`, `avgDuration`, `rate`, `talkSeconds`, `tableRows`.
- `MyCallsStateService` (`my-calls-state.service.ts`): `cdrs`, `loaded` (readonly), `setCdrs(cdrs)`, `reset()`.
- `PeerDashboard` (`app-components-dashboard`, `peer.dashboard.ts`): `canCall(pr)`, `callPeer(pr)`, `setViewMode('unified' | 'department')`, helpers de rótulo/classe por status e `getCallDuration(pr)`.
- `PeerDashboardService` (`peer-dashboard.service.ts`): `findPeerRegistries()`.
- `transportDots(pr)` (`peer-transport-dots.ts`): um ponto por tech de `pr.peer.peerTransportEnums`, com verde para registrada, laranja para UNREACHABLE e cinza para ausente de `pr.transports`. O cartão do ramal mostra os pontos ao lado do número.
- `QueueDashboard` (`app-queue-dashboard`, `queue.dashboard.ts`): helpers de exibição (`alertsOf`, `queueTme`, `queueSl`, etc.).
- `QueueDashboardService` (`queue-dashboard.service.ts`): `findAllQueueStates()`, `findTodayHourly()`, `forceLogoutMember(queueId, memberId)`.
- `queue-dashboard.metrics.ts`: `globalTmeSeconds`, `globalServiceLevel`, `queueServiceLevel`, `queueAlerts`, `serviceLevelSeverity`, `memberCounts`, `percentOf`, `memberAlerts`, `formatDuration`; tipos `QueueAlert` (`'SLA_CRITICAL' | 'TME_HIGH'`) e `MemberAlert` (`'LONG_PAUSE' | 'LONG_CALL'`).
- `WorkersDashboard` (`app-workers-dashboard`, `workers.dashboard.ts`) e `WorkersDashboardService.getOverview()`.
- Subdiretório: [components](./components/EGM.md) - componentes de gráfico/cartões alimentados por `cdrsInput`.

## Invariants
- Coluna **Análise**, sempre visível. Sem `ServiceEnum.IA`, todas as chamadas mostram "Sem análise" e o vip-ia não é consultado. Com IA: ícone do estado da análise de cada chamada ("Análise concluída", "Análise em andamento", "Falha na análise", "Sem análise"). Consulta o vip-ia (`TranscriptionService.findStatuses`) só com os uniqueIds da página visível, a cada troca de página, ordenação, filtro e atualização. O estado fica num mapa à parte e não nas linhas da tabela, porque trocar o `value` do p-table reordena e emite `onSort`, o que dispararia outra busca. Depois de `refresh`, a busca espera o próximo render (`afterNextRender`) para ler as linhas novas.
- "Minhas Chamadas" só busca no backend se `MyCallsStateService.loaded()` for falso; o estado é resetado ao entrar/sair do gerenciamento de outra empresa.
- Na tabela de "Minhas Chamadas", chamadas `userfield === 'OUTBOUND'` exibem o `peer` como origem; o centro de custo é resolvido pelo primeiro `AccountCode` de cada `code`.
- `PeerDashboard.canCall` exige webphone JsSIP habilitado e impede ligar para o próprio ramal; `callPeer` não liga se já houver sessão ativa (mostra aviso).
- Métricas de fila: nível de serviço = `answeredCallsInServiceLevel / answeredCalls` (1 casa decimal), `null` sem atendidas; severidade `ok` >= 80, `warn` >= 60, `critical` abaixo; alerta `SLA_CRITICAL` abaixo de 60 e `TME_HIGH` quando `tmeSeconds > queue.tmeAlertSeconds`; filas sem chamadas não geram alertas.
- Membros presentes em várias filas são contados uma vez (`uniqueMembers`); o limite de chamada longa é o menor `callDurationAlertMinutes` entre as filas do membro.
- `WorkersDashboard` faz polling a cada 3 ticks de 1 s (`TICK_MS`, `TICKS_PER_REFRESH`), pula quando a aba está oculta e atualiza ao voltar a ficar visível.

## Side Effects
- HTTP: `GET /cdrs/mine` (via `ReportService`), `GET /accounts` (via `AccountCodeService`), `GET /callstates/peerregistries`, `GET /queues/states`, `GET /dac-report/today-hourly` (a cada 60 s), `DELETE /queues/states/{queueId}/members/{memberId}/logout`, `GET /callstates/workers/overview`.
- STOMP: `/topic/peerregistries/{companyId}`, `/topic/peerregistries-removed/{companyId}`, `/topic/queuestates/{companyId}`, `/topic/queues-removed/{companyId}`; `PeerDashboard` e `QueueDashboard` fornecem a própria instância de `WebsocketService`.
- O status do cartão (`contactStatusEventEnum`) é o agregado de todas as techs, calculado no manager; os pontos mostram cada tech isolada.
- `localStorage['peer-dashboard-view-mode']` guarda o modo de visualização do painel de ramais.
- `callPeer` abre a sidebar do webphone e inicia chamada SIP.
- Timers `setInterval`, limpos em `ngOnDestroy`.

## Verification
- Run: `npm test` (na raiz de `frontend/`)
