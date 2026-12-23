import { Component, OnInit, signal } from '@angular/core';
import { Card } from 'primeng/card';
import { AgentService } from '@/ia/agent.service';
import { renderMarkdown } from '@/pabx/report/agent-runs.component';
import { hourLabel } from '@/ia/agent-form.page';
import { UserService } from '@/pages/users/user.service';
import { ProactiveLatest, ProactiveRunView } from '@/types/agent';
import { ModuleEnum } from '@/types/module-enum';
import { RoleEnum } from '@/types/role-enum';
import { ServiceEnum } from '@/types/service-enum';

/** Data de hoje (AAAA-MM-DD) no horário de Brasília, o mesmo fuso das execuções proativas. */
export function todayInBrasilia(now: Date = new Date()): string {
    return dayInBrasilia(now);
}

/** Uma instância só: criar o formatador é caro e o relatório o usa em cada chamada. */
const BRASILIA_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Dia (AAAA-MM-DD) de um instante no horário de Brasília. */
export function dayInBrasilia(date: Date): string {
    return BRASILIA_DAY.format(date);
}

/** "hoje às 10h" ou "16/12 às 18h". */
export function runLabel(run: ProactiveRunView, today: string): string {
    return `${run.runDate === today ? 'hoje' : shortDate(run.runDate)} às ${hourLabel(run.runHour)}`;
}

function shortDate(isoDate: string): string {
    const [, month, day] = isoDate.split('-');
    return `${day}/${month}`;
}

/** Linha de quantidade sob o título do resultado. */
export function countLabel(run: ProactiveRunView): string {
    const count = run.sourceCount ?? 0;
    const total = run.sourceTotal ?? count;
    return total > count ? `considerou ${count} de ${total} respostas` : `${count} respostas analisadas`;
}

/** Estilo do resultado em Markdown (classe `proactive-markdown`). */
export const PROACTIVE_MARKDOWN_STYLES = `
        .proactive-markdown ::ng-deep p {
            margin: 0 0 0.75rem;
        }
        .proactive-markdown ::ng-deep p:last-child {
            margin-bottom: 0;
        }
        .proactive-markdown ::ng-deep ul,
        .proactive-markdown ::ng-deep ol {
            margin: 0 0 0.75rem;
            padding-left: 1.5rem;
            list-style: revert;
        }
        .proactive-markdown ::ng-deep h1,
        .proactive-markdown ::ng-deep h2,
        .proactive-markdown ::ng-deep h3 {
            font-weight: 600;
            margin: 0 0 0.5rem;
        }
`;

/** Quem vê resultados proativos: supervisor+ com módulo IA, em empresa com o serviço IA. */
export function canSeeProactive(userService: UserService): boolean {
    return (
        userService.hasService(ServiceEnum.IA) &&
        userService.hasModule(ModuleEnum.IA) &&
        userService.getUser().roles.includes(RoleEnum.ROLE_COMPANY_SUPERVISOR)
    );
}

interface ResultView {
    readonly agentId: number;
    readonly agentName: string;
    readonly run: ProactiveRunView;
    readonly label: string;
    readonly detail: string;
    readonly html: string;
    readonly previousLabel: string | null;
}

/**
 * Tela inicial: último resultado de cada agente proativo da empresa, para supervisor+ com módulo IA e serviço IA.
 * Quando o último é de hoje, um link alterna (no próprio painel) para o fechamento do dia anterior.
 */
@Component({
    selector: 'app-proactive-results',
    standalone: true,
    imports: [Card],
    template: `
        @if (items().length > 0) {
            <p-card class="block mb-4">
                <ng-template #title>
                    <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold mb-4">Agentes de IA</h2>
                </ng-template>
                @for (item of items(); track item.agentId) {
                    @let view = showingPrevious().has(item.agentId) ? previousOf(item) : current(item);
                    <div class="mb-3 p-3 rounded-border bg-primary-50 dark:bg-primary-900/20">
                        <button
                            type="button"
                            class="flex items-center gap-2 w-full text-left cursor-pointer"
                            [attr.aria-expanded]="opened().has(item.agentId)"
                            (click)="toggleOpen(item.agentId)"
                        >
                            <i
                                [class]="opened().has(item.agentId) ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                                aria-hidden="true"
                            ></i>
                            <i class="pi pi-sparkles text-primary" aria-hidden="true"></i>
                            <span class="font-semibold">{{ view.agentName }}</span>
                            <small class="text-gray-500">{{ view.label }} · {{ view.detail }}</small>
                        </button>
                        @if (opened().has(item.agentId)) {
                            <div class="mt-2 pl-6">
                                @if (view.run.status === 'FAILED') {
                                    <span class="text-sm text-red-500"
                                        >Não foi possível gerar: {{ view.run.lastError }}</span
                                    >
                                } @else if (!view.run.sourceCount) {
                                    <span class="text-sm text-gray-500"
                                        >Sem respostas analisadas até {{ hour(view.run) }}</span
                                    >
                                } @else {
                                    <div class="proactive-markdown" [innerHTML]="view.html"></div>
                                }
                                @if (item.previousLabel) {
                                    <button
                                        type="button"
                                        data-toggle-previous
                                        class="mt-3 block text-sm text-primary underline cursor-pointer"
                                        (click)="togglePrevious(item.agentId)"
                                    >
                                        {{
                                            showingPrevious().has(item.agentId)
                                                ? 'Voltar para hoje'
                                                : 'Ver fechamento de ' + item.previousLabel
                                        }}
                                    </button>
                                }
                            </div>
                        }
                    </div>
                }
            </p-card>
        }
    `,
    styles: PROACTIVE_MARKDOWN_STYLES
})
export class ProactiveResultsComponent implements OnInit {
    /** Data de hoje em Brasília; exposta para os testes. */
    today = todayInBrasilia();
    readonly items = signal<(ResultView & { previous: ResultView | null })[]>([]);
    readonly showingPrevious = signal(new Set<number>());
    /** Agentes abertos; começam todos abertos para o resultado aparecer de cara na tela inicial. */
    readonly opened = signal(new Set<number>());

    constructor(
        private readonly agentService: AgentService,
        private readonly userService: UserService
    ) {}

    async ngOnInit() {
        if (!canSeeProactive(this.userService)) return;
        try {
            const results = await this.agentService.proactiveLatest();
            this.items.set(results.map((r) => this.toItem(r)));
            this.opened.set(new Set(results.map((r) => r.agentId)));
        } catch {
            this.items.set([]);
        }
    }

    current(item: ResultView): ResultView {
        return item;
    }

    previousOf(item: ResultView & { previous: ResultView | null }): ResultView {
        return item.previous ?? item;
    }

    hour(run: ProactiveRunView): string {
        return hourLabel(run.runHour);
    }

    toggleOpen(agentId: number) {
        this.opened.update((set) => {
            const next = new Set(set);
            if (!next.delete(agentId)) next.add(agentId);
            return next;
        });
    }

    togglePrevious(agentId: number) {
        this.showingPrevious.update((set) => {
            const next = new Set(set);
            if (!next.delete(agentId)) next.add(agentId);
            return next;
        });
    }

    private toItem(r: ProactiveLatest): ResultView & { previous: ResultView | null } {
        const previous = r.previousDay ? this.view(r, r.previousDay, null) : null;
        return { ...this.view(r, r.latest, r.previousDay ? shortDate(r.previousDay.runDate) : null), previous };
    }

    private view(r: ProactiveLatest, run: ProactiveRunView, previousLabel: string | null): ResultView {
        return {
            agentId: r.agentId,
            agentName: r.agentName,
            run,
            label: runLabel(run, this.today),
            detail: countLabel(run),
            html: run.resultText ? renderMarkdown(run.resultText) : '',
            previousLabel
        };
    }
}
