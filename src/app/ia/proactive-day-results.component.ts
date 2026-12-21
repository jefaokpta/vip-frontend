import { Component, computed, input, signal } from '@angular/core';
import { countLabel, PROACTIVE_MARKDOWN_STYLES, runLabel, todayInBrasilia } from '@/ia/proactive-results.component';
import { renderMarkdown } from '@/pabx/report/agent-runs.component';
import { ProactiveDaily } from '@/types/agent';

/** Resumos proativos de um dia no relatório de chamadas: uma linha por agente, recolhida até o usuário abrir. */
@Component({
    selector: 'p-proactive-day-results',
    standalone: true,
    template: `
        @for (item of items(); track item.agentId) {
            <button
                type="button"
                class="flex items-center gap-2 w-full text-left cursor-pointer"
                [attr.aria-expanded]="opened().has(item.agentId)"
                (click)="toggle(item.agentId)"
            >
                <i
                    [class]="opened().has(item.agentId) ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                    aria-hidden="true"
                ></i>
                <i class="pi pi-sparkles text-primary" aria-hidden="true"></i>
                <span class="font-semibold">{{ item.agentName }}</span>
                <small class="text-gray-500">{{ item.label }} · {{ item.detail }}</small>
            </button>
            @if (opened().has(item.agentId)) {
                <div class="proactive-markdown mt-2 mb-2 pl-6" [innerHTML]="item.html"></div>
            }
        }
    `,
    styles: PROACTIVE_MARKDOWN_STYLES
})
export class ProactiveDayResultsComponent {
    readonly summaries = input.required<ProactiveDaily[]>();
    readonly opened = signal(new Set<number>());

    readonly items = computed(() =>
        this.summaries().map(({ agentId, agentName, run }) => ({
            agentId,
            agentName,
            label: runLabel(run, todayInBrasilia()),
            detail: countLabel(run),
            html: renderMarkdown(run.resultText ?? '')
        }))
    );

    toggle(agentId: number) {
        this.opened.update((set) => {
            const next = new Set(set);
            if (!next.delete(agentId)) next.add(agentId);
            return next;
        });
    }
}
