import { Component, Input } from '@angular/core';
import { Marked } from 'marked';
import { Panel } from 'primeng/panel';
import { AgentRun } from '@/types/transcription';

const IN_PROGRESS = ['PENDING', 'PROCESSING', 'RETRY'];

/** Os LLMs respondem em Markdown; quebra de linha simples vira <br> como no texto original. */
const markdown = new Marked({ gfm: true, breaks: true });

/** HTML do resultado. O binding [innerHTML] do Angular sanitiza (remove script e atributos de evento). */
export function renderMarkdown(text: string | null | undefined): string {
    return markdown.parse(text ?? '', { async: false }) as string;
}

/** Resultados dos agentes de IA de uma gravação: um painel recolhido por agente (FAILED fica oculto). */
@Component({
    selector: 'app-agent-runs',
    standalone: true,
    imports: [Panel],
    template: `
        @if (visibleRuns.length > 0) {
            <h3 class="font-semibold text-lg mb-3">Análise de Agentes</h3>
        }
        @for (run of visibleRuns; track run.id) {
            <p-panel
                [header]="run.agentName"
                [toggleable]="true"
                toggler="header"
                [collapsed]="true"
                class="block mt-2"
            >
                @if (run.status === 'DONE') {
                    <div class="agent-run-markdown" [innerHTML]="htmlById.get(run.id)"></div>
                } @else {
                    <span class="text-sm text-gray-400">Em processamento</span>
                }
            </p-panel>
        }
    `,
    styles: `
        .agent-run-markdown ::ng-deep p {
            margin: 0 0 0.75rem;
        }
        .agent-run-markdown ::ng-deep p:last-child {
            margin-bottom: 0;
        }
        .agent-run-markdown ::ng-deep ul,
        .agent-run-markdown ::ng-deep ol {
            margin: 0 0 0.75rem;
            padding-left: 1.5rem;
            list-style: revert;
        }
        .agent-run-markdown ::ng-deep h1,
        .agent-run-markdown ::ng-deep h2,
        .agent-run-markdown ::ng-deep h3 {
            font-weight: 600;
            margin: 0 0 0.5rem;
        }
    `
})
export class AgentRunsComponent {
    visibleRuns: AgentRun[] = [];
    htmlById = new Map<number, string>();

    @Input() set agentRuns(runs: AgentRun[] | null | undefined) {
        this.visibleRuns = (runs ?? []).filter((r) => r.status === 'DONE' || IN_PROGRESS.includes(r.status));
        this.htmlById = new Map(this.visibleRuns.map((r) => [r.id, renderMarkdown(r.resultText)]));
    }
}
