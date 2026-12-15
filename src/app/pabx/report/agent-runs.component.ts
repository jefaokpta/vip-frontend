import { Component, Input } from '@angular/core';
import { Panel } from 'primeng/panel';
import { AgentRun } from '@/types/transcription';

const IN_PROGRESS = ['PENDING', 'PROCESSING', 'RETRY'];

/** Resultados dos agentes de IA de uma gravação: um painel recolhido por agente (FAILED fica oculto). */
@Component({
    selector: 'app-agent-runs',
    standalone: true,
    imports: [Panel],
    template: `
        @for (run of visibleRuns; track run.id) {
            <p-panel
                [header]="run.agentName"
                [toggleable]="true"
                toggler="header"
                [collapsed]="true"
                class="block mt-2"
            >
                @if (run.status === 'DONE') {
                    <div style="white-space: pre-line">{{ run.resultText }}</div>
                } @else {
                    <span class="text-sm text-gray-400">Em processamento</span>
                }
            </p-panel>
        }
    `
})
export class AgentRunsComponent {
    visibleRuns: AgentRun[] = [];

    @Input() set agentRuns(runs: AgentRun[] | null | undefined) {
        this.visibleRuns = (runs ?? []).filter((r) => r.status === 'DONE' || IN_PROGRESS.includes(r.status));
    }
}
