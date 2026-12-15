/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import {
    afterNextRender,
    AfterViewInit,
    Component,
    computed,
    effect,
    inject,
    Injector,
    OnDestroy,
    OnInit,
    signal,
    ViewChild
} from '@angular/core';
import { Table, TableModule } from 'primeng/table';
import { MessageService } from 'primeng/api';
import { Card } from 'primeng/card';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Toast } from 'primeng/toast';
import { ChartModule } from 'primeng/chart';
import { Tag } from 'primeng/tag';
import { Button } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Tooltip } from 'primeng/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, Subscription } from 'rxjs';
import { ReportService } from '@/pabx/report/report.service';
import {
    costCenterLabel,
    dispositionSeverity,
    dispositionTranslate,
    formatDate,
    formatDuration
} from '@/pabx/report/cdr-format';
import { answerRate, avgDurationSeconds, totalTalkSeconds } from '@/pabx/report/cdr-stats';
import { buildCallsChart, dailyBuckets } from '@/pabx/report/cdr-chart';
import { LayoutService } from '@/layout/service/layout.service';
import { AccountCodeService } from '@/pabx/accountcode/account-code.service';
import { MyCallsStateService } from '@/pages/dashboard/my-calls-state.service';
import { TranscriptionService } from '@/pabx/report/transcription.service';
import { UserService } from '@/pages/users/user.service';
import { ServiceEnum } from '@/types/service-enum';
import { AnalysisIcon, analysisIcon, analysisStateByCdr, CallAnalysisState } from '@/pabx/report/transcription-view';

const PERIOD_DAYS = 30;

/** Tela inicial: chamadas feitas e recebidas pelo próprio usuário nos últimos 30 dias. */
@Component({
    selector: 'app-my-calls-dashboard',
    standalone: true,
    providers: [MessageService],
    imports: [
        Card,
        TableModule,
        ProgressSpinner,
        Toast,
        ChartModule,
        Tag,
        Button,
        IconField,
        InputIcon,
        InputText,
        Tooltip,
        RouterLink
    ],
    template: `
        <p-card>
            <ng-template #title>
                <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold mb-4">
                    Minhas Chamadas
                    <span class="text-base font-normal text-surface-500">(últimos {{ periodDays }} dias)</span>
                </h2>
            </ng-template>

            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-blue-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                        Total de Chamadas
                    </span>
                    <span class="text-2xl font-bold">{{ totalCalls() }}</span>
                </div>
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-purple-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500"> Duração Média </span>
                    <span class="text-2xl font-bold">{{ formatDuration(avgDuration()) }}</span>
                </div>
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-green-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                        Taxa de Atendimento
                    </span>
                    <span class="text-2xl font-bold">{{ rate() }}%</span>
                </div>
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-orange-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500"> Total Falado </span>
                    <span class="text-2xl font-bold">{{ formatDuration(talkSeconds()) }}</span>
                </div>
            </div>

            <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4 mb-4">
                <h3 class="font-semibold text-lg mb-2">Chamadas por Dia</h3>
                <p-chart type="line" height="280" [data]="chartData" [options]="chartOptions"></p-chart>
            </div>

            <div class="flex justify-end gap-2 mb-2">
                <p-button
                    icon="pi pi-refresh"
                    outlined
                    [loading]="loading()"
                    (onClick)="refresh()"
                    pTooltip="Atualizar"
                    tooltipPosition="left"
                />
                <p-iconfield>
                    <p-inputicon class="pi pi-search" />
                    <input
                        pInputText
                        type="text"
                        (input)="onFilterGlobal($event)"
                        placeholder="Pesquisar"
                        class="w-full"
                    />
                </p-iconfield>
            </div>

            <p-table
                #dataTable
                [value]="tableRows()"
                [paginator]="true"
                [rows]="30"
                [globalFilterFields]="['dateLabel', 'displaySrc', 'destination']"
                [tableStyle]="{ 'min-width': '50rem' }"
                stripedRows
                (onPage)="loadVisibleAnalysis()"
                (onSort)="loadVisibleAnalysis()"
                (onFilter)="loadVisibleAnalysis()"
            >
                <ng-template pTemplate="header">
                    <tr>
                        <th pSortableColumn="startTime">
                            Data/Hora
                            <p-sortIcon field="startTime"></p-sortIcon>
                        </th>
                        <th>Origem</th>
                        <th>Destino</th>
                        <th>Status</th>
                        <th>Tipo</th>
                        <th pSortableColumn="billableSeconds">
                            Duração
                            <p-sortIcon field="billableSeconds"></p-sortIcon>
                        </th>
                        @if (hasIa) {
                            <th class="text-center">Análise</th>
                        }
                        <th>Ações</th>
                    </tr>
                </ng-template>

                <ng-template pTemplate="body" let-cdr>
                    <tr>
                        <td>{{ cdr.dateLabel }}</td>
                        <td>{{ cdr.displaySrc }}</td>
                        <td>{{ cdr.destination }}</td>
                        <td>
                            <div class="flex items-center gap-2">
                                <i
                                    [class]="
                                        cdr.userfield === 'OUTBOUND'
                                            ? 'pi pi-arrow-right text-green-500'
                                            : 'pi pi-arrow-left text-blue-500'
                                    "
                                ></i>
                                <p-tag
                                    [value]="dispositionTranslate(cdr.disposition)"
                                    [severity]="dispositionSeverity(cdr.disposition)"
                                />
                            </div>
                        </td>
                        <td>{{ cdr.costCenter }}</td>
                        <td>{{ formatDuration(cdr.billableSeconds) }}</td>
                        @if (hasIa) {
                            <td class="text-center">
                                @if (analysisFor(cdr.uniqueId); as analysis) {
                                    <i
                                        [class]="analysis.icon"
                                        style="font-size: 1.2rem"
                                        [pTooltip]="analysis.label"
                                        tooltipPosition="left"
                                        [attr.aria-label]="analysis.label"
                                        role="img"
                                    ></i>
                                }
                            </td>
                        }
                        <td>
                            <p-button
                                icon="pi pi-search"
                                [routerLink]="['/calls', cdr.id]"
                                [queryParams]="{ from: 'my-calls' }"
                                outlined
                                size="small"
                                pTooltip="Detalhes"
                                tooltipPosition="left"
                            />
                        </td>
                    </tr>
                </ng-template>

                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="hasIa ? 8 : 7">
                            @if (loading()) {
                                <div class="flex justify-center p-4">
                                    <p-progress-spinner [style]="{ width: '2rem', height: '2rem' }" />
                                </div>
                            }
                            @if (!loading()) {
                                <div class="text-center p-4">Nenhuma chamada encontrada.</div>
                            }
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </p-card>
        <p-toast />
    `
})
export class MyCallsDashboard implements OnInit, AfterViewInit, OnDestroy {
    private readonly reportService = inject(ReportService);
    private readonly accountCodeService = inject(AccountCodeService);
    private readonly messageService = inject(MessageService);
    private readonly layoutService = inject(LayoutService);
    private readonly myCallsState = inject(MyCallsStateService);
    private readonly transcriptionService = inject(TranscriptionService);
    private readonly userService = inject(UserService);
    private readonly injector = inject(Injector);

    /** A coluna Análise só aparece para empresas com o módulo de IA. */
    readonly hasIa = this.userService.hasService(ServiceEnum.IA);
    /**
     * Estado da análise por uniqueId, só das chamadas já vistas na tabela. Fica fora das linhas da tabela de propósito:
     * trocar o `value` do p-table reordena e emite `onSort`, o que dispararia outra busca.
     */
    readonly analysisByCdr = signal<Map<string, CallAnalysisState>>(new Map());

    readonly periodDays = PERIOD_DAYS;
    readonly cdrs = this.myCallsState.cdrs;
    readonly loading = signal<boolean>(!this.myCallsState.loaded());
    readonly costCenterLabelsByCode = signal<Map<string, string>>(new Map());

    @ViewChild('dataTable') dt!: Table;

    private readonly themeSubscription: Subscription;

    chartData: any;
    chartOptions: any;

    readonly totalCalls = computed(() => this.cdrs().length);
    readonly avgDuration = computed(() => avgDurationSeconds(this.cdrs()));
    readonly rate = computed(() => answerRate(this.cdrs()));
    readonly talkSeconds = computed(() => totalTalkSeconds(this.cdrs()));

    readonly tableRows = computed(() => {
        const labelsByCode = this.costCenterLabelsByCode();
        return this.cdrs().map((cdr) => ({
            ...cdr,
            dateLabel: formatDate(cdr.startTime),
            displaySrc: cdr.userfield === 'OUTBOUND' ? cdr.peer : cdr.src,
            costCenter: costCenterLabel(cdr.accountCode, labelsByCode)
        }));
    });

    constructor() {
        this.themeSubscription = this.layoutService.configUpdate$.pipe(debounceTime(50)).subscribe(() => {
            this.initChart();
        });
        effect(() => {
            this.cdrs();
            this.initChart();
        });
    }

    ngOnInit(): void {
        if (!this.myCallsState.loaded()) {
            this.refresh();
        }

        this.accountCodeService
            .findAll()
            .then((accountCodes) => {
                const labelsByCode = new Map<string, string>();
                for (const accountCode of accountCodes) {
                    if (!labelsByCode.has(accountCode.code)) {
                        labelsByCode.set(accountCode.code, accountCode.title);
                    }
                }
                this.costCenterLabelsByCode.set(labelsByCode);
            })
            .catch(() => this.showError('Erro ao carregar centros de custo'));
    }

    ngOnDestroy(): void {
        this.themeSubscription.unsubscribe();
    }

    refresh(): void {
        this.loading.set(true);
        this.reportService
            .findMine()
            .then((cdrs) => {
                this.myCallsState.setCdrs(cdrs);
                // a tabela só recebe as linhas novas no próximo render
                afterNextRender(() => this.loadVisibleAnalysis(), { injector: this.injector });
            })
            .catch(() => this.showError('Erro ao carregar chamadas'))
            .finally(() => this.loading.set(false));
    }

    onFilterGlobal(event: Event): void {
        const target = event.target as HTMLInputElement | null;
        if (target) {
            this.dt.filterGlobal(target.value, 'contains');
        }
    }

    protected readonly formatDuration = formatDuration;
    protected readonly dispositionSeverity = dispositionSeverity;
    protected readonly dispositionTranslate = dispositionTranslate;

    ngAfterViewInit(): void {
        if (this.myCallsState.loaded()) {
            this.loadVisibleAnalysis();
        }
    }

    /** Ícone da coluna Análise; sem ícone enquanto o estado daquela chamada não foi buscado. */
    analysisFor(uniqueId: string): AnalysisIcon | null {
        const state = this.analysisByCdr().get(uniqueId);
        return state ? analysisIcon(state) : null;
    }

    /**
     * Busca no vip-ia só as chamadas da página visível (depois de filtro e ordenação). É chamada de novo a cada
     * troca de página, ordenação, filtro e atualização, porque o estado muda com o tempo (fila → concluída).
     * Adiada para o próximo ciclo para ler `first` e a ordem já atualizados pelo p-table.
     */
    loadVisibleAnalysis(): void {
        if (!this.hasIa) return;
        setTimeout(() => {
            const ids = visibleUniqueIds(this.dt);
            if (ids.length === 0) return;
            this.transcriptionService
                .findStatuses(ids)
                .then((records) => {
                    const found = analysisStateByCdr(records);
                    this.analysisByCdr.update((current) => {
                        const next = new Map(current);
                        for (const id of ids) next.set(id, found.get(id) ?? 'NONE');
                        return next;
                    });
                })
                .catch(() => this.showError('Erro ao carregar o estado das análises'));
        });
    }

    private initChart(): void {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - (PERIOD_DAYS - 1));
        const { data, options } = buildCallsChart(this.cdrs(), dailyBuckets(start, end), false);
        this.chartData = data;
        this.chartOptions = options;
    }

    private showError(summary: string): void {
        this.messageService.add({ severity: 'error', summary, detail: 'Tente novamente mais tarde.', life: 10_000 });
    }
}

/** uniqueIds das linhas da página que a tabela está mostrando agora. */
function visibleUniqueIds(table: Table | undefined): string[] {
    if (!table) return [];
    const rows: { uniqueId?: string }[] = table.filteredValue ?? table.value ?? [];
    const first = table.first ?? 0;
    return rows
        .slice(first, first + (table.rows ?? rows.length))
        .map((row) => row.uniqueId)
        .filter((id): id is string => !!id);
}
