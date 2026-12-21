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
import { TranscriptionService } from '@/pabx/report/transcription.service';
import { UserService } from '@/pages/users/user.service';
import { ServiceEnum } from '@/types/service-enum';
import {
    AnalysisIcon,
    analysisIcon,
    analysisStateByCdr,
    CallAnalysisState,
    visibleUniqueIds
} from '@/pabx/report/transcription-view';
import { MessageService } from 'primeng/api';
import { Card } from 'primeng/card';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Toast } from 'primeng/toast';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DatePicker } from 'primeng/datepicker';
import { Select } from 'primeng/select';
import { ChartModule } from 'primeng/chart';
import { Tag } from 'primeng/tag';
import { Button } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Tooltip } from 'primeng/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, Subscription } from 'rxjs';
import { Cdr } from '@/pabx/types/cdr';
import { ReportService } from '@/pabx/report/report.service';
import { ReportStateService } from '@/pabx/report/report-state.service';
import {
    costCenterLabel,
    dispositionSeverity,
    dispositionTranslate,
    formatDate,
    formatDuration
} from '@/pabx/report/cdr-format';
import {
    answerRate as calcAnswerRate,
    avgDurationSeconds as calcAvgDuration,
    totalTalkSeconds as calcTalk
} from '@/pabx/report/cdr-stats';
import { buildCallsChart, ChartBucket, dailyBuckets, hourlyBuckets } from '@/pabx/report/cdr-chart';
import { buildReportCsv, reportCsvFileName } from '@/pabx/report/report-csv';
import { LayoutService } from '@/layout/service/layout.service';
import { AgentService } from '@/ia/agent.service';
import { ProactiveDayResultsComponent } from '@/ia/proactive-day-results.component';
import { canSeeProactive, dayInBrasilia } from '@/ia/proactive-results.component';
import { ProactiveDaily } from '@/types/agent';
import { AccountCodeService } from '@/pabx/accountcode/account-code.service';

/** Dia da chamada em Brasília, o mesmo fuso dos resumos proativos; vazio sem data. */
function callDay(cdr: Cdr): string {
    return cdr.startTime ? dayInBrasilia(new Date(cdr.startTime)) : '';
}

const NO_SUMMARIES: ProactiveDaily[] = [];

interface StatusOption {
    label: string;
    value: string | null;
}

@Component({
    selector: 'app-report-page',
    standalone: true,
    providers: [MessageService],
    imports: [
        Card,
        TableModule,
        ProgressSpinner,
        Toast,
        FormsModule,
        DatePicker,
        Select,
        ChartModule,
        Tag,
        CurrencyPipe,
        Button,
        IconField,
        InputIcon,
        InputText,
        Tooltip,
        RouterLink,
        ProactiveDayResultsComponent
    ],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex flex-col md:flex-row md:items-start md:justify-between mb-4 gap-3">
                    <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold">Relatório de Chamadas</h2>
                    <div class="flex flex-col sm:flex-row items-start sm:items-end gap-3">
                        <div class="flex flex-col gap-1">
                            <label class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                                Período
                            </label>
                            <p-datepicker
                                [ngModel]="dateRange()"
                                (ngModelChange)="dateRange.set($event)"
                                selectionMode="range"
                                [readonlyInput]="true"
                                [showButtonBar]="true"
                                dateFormat="dd/mm/yy"
                                placeholder="Selecione o período"
                                [maxDate]="maxDate"
                                [minDate]="minDate"
                                (onSelect)="onDateSelect()"
                                (onClearClick)="onClearDate()"
                            >
                            </p-datepicker>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                                Status da Chamada
                            </label>
                            <p-select
                                [options]="statusOptions()"
                                [ngModel]="statusFilter()"
                                (ngModelChange)="statusFilter.set($event)"
                                optionLabel="label"
                                optionValue="value"
                                styleClass="w-44"
                            ></p-select>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                                Centro de Custo
                            </label>
                            <p-select
                                [options]="costCenterOptions()"
                                [ngModel]="costCenterFilter()"
                                (ngModelChange)="costCenterFilter.set($event)"
                                optionLabel="label"
                                optionValue="value"
                                styleClass="w-44"
                            ></p-select>
                        </div>
                    </div>
                </div>
            </ng-template>

            <!-- KPI cards -->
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
                    <span class="text-2xl font-bold">{{ formatDuration(avgDurationSeconds()) }}</span>
                </div>
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-green-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                        Taxa de Atendimento
                    </span>
                    <span class="text-2xl font-bold">{{ answerRate() }}%</span>
                </div>
                <div
                    class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-orange-500 bg-white dark:bg-surface-900"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500"> Total Falado </span>
                    <span class="text-2xl font-bold">{{ formatDuration(totalTalkSeconds()) }}</span>
                </div>
            </div>

            <!-- Chart -->
            <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4 mb-4">
                <h3 class="font-semibold text-lg mb-2">{{ chartTitle() }}</h3>
                <p-chart type="line" height="280" [data]="chartData" [options]="chartOptions"></p-chart>
            </div>

            <!-- Search -->
            <div class="flex justify-end gap-2 mb-2">
                <p-button
                    data-testid="export-csv"
                    label="Exportar CSV"
                    icon="pi pi-download"
                    outlined
                    [disabled]="!canExport()"
                    (onClick)="exportCsv()"
                />
                <p-iconfield>
                    <p-inputicon class="pi pi-search" />
                    <input
                        pInputText
                        type="text"
                        [value]="searchText()"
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
                        <th pSortableColumn="cost">
                            Custo
                            <p-sortIcon field="cost"></p-sortIcon>
                        </th>
                        <th class="text-center">Análise</th>
                        <th>Ações</th>
                    </tr>
                </ng-template>

                <ng-template pTemplate="body" let-cdr let-rowIndex="rowIndex">
                    @if (daySummaries(dataTable, rowIndex); as summaries) {
                        @if (summaries.length > 0) {
                            <tr [attr.data-day-summary]="cdr.day">
                                <td colspan="9" class="bg-primary-50 dark:bg-primary-900/20">
                                    <p-proactive-day-results [summaries]="summaries" />
                                </td>
                            </tr>
                        }
                    }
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
                        <td>{{ cdr.cost | currency: 'BRL' : true : '1.2-2' }}</td>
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
                        <td>
                            <p-button
                                icon="pi pi-search"
                                [routerLink]="['/calls', cdr.id]"
                                [queryParams]="{ from: 'call-report' }"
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
                        <td colspan="9">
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
export class ReportPage implements OnInit, AfterViewInit, OnDestroy {
    private readonly reportState = inject(ReportStateService);
    private readonly transcriptionService = inject(TranscriptionService);
    private readonly userService = inject(UserService);
    private readonly injector = inject(Injector);
    private readonly agentService = inject(AgentService);

    /** Último resumo de cada agente proativo, por dia (AAAA-MM-DD). */
    private readonly summariesByDay = signal<Map<string, ProactiveDaily[]>>(new Map());

    /** Sem o serviço de IA, a coluna Análise mostra "Sem análise" em todas as chamadas e o vip-ia não é consultado. */
    readonly hasIa = this.userService.hasService(ServiceEnum.IA);
    /** Estado da análise por uniqueId, só das chamadas já vistas na tabela (fora das linhas para não reordenar o p-table). */
    readonly analysisByCdr = signal<Map<string, CallAnalysisState>>(new Map());

    readonly cdrs = this.reportState.cdrs;
    readonly dateRange = this.reportState.dateRange;
    readonly statusFilter = this.reportState.statusFilter;
    readonly costCenterFilter = this.reportState.costCenterFilter;
    readonly searchText = this.reportState.searchText;
    readonly loading = signal<boolean>(!this.reportState.loaded());
    readonly costCenterLabelsByCode = signal<Map<string, string>>(new Map());

    @ViewChild('dataTable') dt!: Table;

    private requestId = 0;
    private themeSubscription: Subscription;

    readonly today = new Date();
    maxDate = new Date();
    readonly minDate: Date = (() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 2);
        return d;
    })();

    chartData: any;
    chartOptions: any;

    readonly filteredCdrs = computed(() => {
        const status = this.statusFilter();
        const costCenter = this.costCenterFilter();
        return this.cdrs().filter(
            (c) =>
                (!status || c.disposition === status) && (costCenter === null || (c.accountCode ?? '') === costCenter)
        );
    });

    readonly costCenterOptions = computed<StatusOption[]>(() => {
        const labelsByCode = this.costCenterLabelsByCode();
        const codes = Array.from(new Set(this.cdrs().map((c) => c.accountCode ?? '')));
        const options = codes
            .filter((code) => code !== '')
            .map((code) => ({ label: labelsByCode.get(code) ?? code, value: code }))
            .sort((a, b) => a.label.localeCompare(b.label));
        if (codes.includes('')) options.push({ label: 'Sem centro de custo', value: '' });
        return [{ label: 'Todos', value: null }, ...options];
    });

    readonly statusOptions = computed<StatusOption[]>(() => {
        const dispositions = Array.from(new Set(this.cdrs().map((c) => c.disposition))).sort();
        return [
            { label: 'Todos', value: null },
            ...dispositions.map((d) => ({ label: dispositionTranslate(d), value: d }))
        ];
    });

    readonly totalCalls = computed(() => this.filteredCdrs().length);

    readonly avgDurationSeconds = computed(() => calcAvgDuration(this.filteredCdrs()));

    readonly answerRate = computed(() => calcAnswerRate(this.filteredCdrs()));

    readonly totalTalkSeconds = computed(() => calcTalk(this.filteredCdrs()));

    readonly isSingleDay = computed(() => {
        const range = this.dateRange();
        if (range.length === 2 && range[0] && range[1]) {
            return this.isSameDay(range[0], range[1]);
        }
        // Sem período selecionado, a página carrega as chamadas de hoje.
        return true;
    });

    readonly chartTitle = computed(() => (this.isSingleDay() ? 'Chamadas por Hora' : 'Chamadas por Dia'));

    readonly chartBuckets = computed<ChartBucket[]>(() => {
        const list = this.filteredCdrs();
        if (this.isSingleDay()) return hourlyBuckets(list);

        const range = this.dateRange();
        let start: Date;
        let end: Date;
        if (range.length === 2 && range[0] && range[1]) {
            start = new Date(range[0]);
            end = new Date(range[1]);
        } else if (list.length) {
            const times = list.map((c) => new Date(c.startTime).getTime());
            start = new Date(Math.min(...times));
            end = new Date(Math.max(...times));
        } else {
            start = new Date();
            end = new Date();
        }
        return dailyBuckets(start, end);
    });

    readonly tableRows = computed(() => {
        const labelsByCode = this.costCenterLabelsByCode();
        return this.filteredCdrs().map((cdr) => ({
            ...cdr,
            dateLabel: formatDate(cdr.startTime),
            day: callDay(cdr),
            displaySrc: cdr.userfield === 'OUTBOUND' ? cdr.peer : cdr.src,
            costCenter: costCenterLabel(cdr.accountCode, labelsByCode)
        }));
    });

    readonly canExport = computed(() => this.tableRows().length > 0);

    exportCsv(): void {
        const rows = this.dt?.filteredValue ?? this.dt?.value ?? this.tableRows();
        const [rangeStart, rangeEnd] = this.dateRange();
        const start = rangeStart ?? new Date();
        const end = rangeEnd ?? start;
        const blob = new Blob([buildReportCsv(rows)], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = reportCsvFileName(start, end);
        link.click();
        URL.revokeObjectURL(url);
    }

    constructor(
        private readonly reportService: ReportService,
        private readonly accountCodeService: AccountCodeService,
        private readonly messageService: MessageService,
        private readonly layoutService: LayoutService
    ) {
        this.themeSubscription = this.layoutService.configUpdate$.pipe(debounceTime(50)).subscribe(() => {
            this.initChart();
        });
        // novas linhas (carga, filtro de status/centro de custo): busca a análise da página visível após o render
        effect(() => {
            this.tableRows();
            afterNextRender(() => this.loadVisibleAnalysis(), { injector: this.injector });
        });
        effect(() => this.loadDaySummaries(this.cdrs()));
        effect(() => {
            this.filteredCdrs();
            this.isSingleDay();
            this.chartBuckets();
            this.initChart();
        });
    }

    ngOnInit(): void {
        if (!this.reportState.loaded()) {
            this.load(() => this.reportService.findToday());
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
            .catch(() => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Erro ao carregar centros de custo',
                    detail: 'Tente novamente mais tarde.',
                    life: 10_000
                });
            });
    }

    ngAfterViewInit(): void {
        const text = this.searchText();
        if (text) this.dt.filterGlobal(text, 'contains');
    }

    ngOnDestroy(): void {
        this.themeSubscription.unsubscribe();
    }

    onDateSelect(): void {
        const range = this.dateRange();
        if (range[0] && !range[1]) {
            const limit = new Date(range[0]);
            limit.setMonth(limit.getMonth() + 2);
            this.maxDate = limit > this.today ? this.today : limit;
            return;
        }

        if (range[0] && range[1]) {
            const end = new Date(range[1]);
            end.setHours(23, 59, 59, 999);
            this.statusFilter.set(null);
            this.costCenterFilter.set(null);
            this.load(() => this.reportService.findByDateRange(range[0], end));
        }
    }

    onClearDate(): void {
        this.maxDate = new Date(this.today);
        this.dateRange.set([]);
        this.statusFilter.set(null);
        this.costCenterFilter.set(null);
        this.load(() => this.reportService.findToday());
    }

    /**
     * Resumos a mostrar acima da linha `index` da tabela: só na primeira chamada de cada dia, e só com a tabela em ordem
     * de data (nas outras ordenações os dias ficam misturados).
     */
    daySummaries(table: Table, index: number): ProactiveDaily[] {
        if (this.summariesByDay().size === 0 || (table.sortField && table.sortField !== 'startTime')) {
            return NO_SUMMARIES;
        }
        const rows = table.filteredValue ?? table.value;
        const day = rows[index]?.day;
        if (!day || rows[index - 1]?.day === day) return NO_SUMMARIES;
        return this.summariesByDay().get(day) ?? NO_SUMMARIES;
    }

    /** Sem resumo (falha, sem permissão ou dia sem execução) o relatório aparece normalmente, sem a linha. */
    private async loadDaySummaries(cdrs: Cdr[]): Promise<void> {
        const days = canSeeProactive(this.userService) ? cdrs.map(callDay).filter(Boolean).sort() : [];
        let summaries: ProactiveDaily[] = [];
        if (days.length > 0) {
            summaries = await this.agentService.proactiveDaily(days[0], days[days.length - 1]).catch(() => []);
            if (cdrs !== this.cdrs()) return; // outro período já foi carregado
        }
        const byDay = new Map<string, ProactiveDaily[]>();
        for (const s of summaries) byDay.set(s.run.runDate, [...(byDay.get(s.run.runDate) ?? []), s]);
        this.summariesByDay.set(byDay);
    }

    onFilterGlobal(event: Event): void {
        const target = event.target as HTMLInputElement | null;
        if (target) {
            this.searchText.set(target.value);
            this.dt.filterGlobal(target.value, 'contains');
        }
    }

    /** Ícone da coluna Análise; sem ícone enquanto o estado daquela chamada não foi buscado (só com IA). */
    analysisFor(uniqueId: string): AnalysisIcon | null {
        if (!this.hasIa) return analysisIcon('NONE');
        const state = this.analysisByCdr().get(uniqueId);
        return state ? analysisIcon(state) : null;
    }

    /**
     * Busca no vip-ia só as chamadas da página visível (depois de filtro e ordenação), a cada troca de página,
     * ordenação, filtro e carga. Adiada para o próximo ciclo para ler `first` e a ordem já atualizados pelo p-table.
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
                .catch(() =>
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Erro ao carregar o estado das análises',
                        detail: 'Tente novamente mais tarde.',
                        life: 10_000
                    })
                );
        });
    }

    protected readonly formatDuration = formatDuration;
    protected readonly dispositionSeverity = dispositionSeverity;
    protected readonly dispositionTranslate = dispositionTranslate;

    private load(fetch: () => Promise<Cdr[]>): void {
        const id = ++this.requestId;
        this.loading.set(true);
        fetch()
            .then((cdrs) => {
                if (id !== this.requestId) return;
                this.reportState.setCdrs(cdrs);
                this.loading.set(false);
            })
            .catch(() => {
                if (id !== this.requestId) return;
                this.loading.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Erro ao carregar chamadas',
                    detail: 'Tente novamente mais tarde.',
                    life: 10_000
                });
            });
    }

    private initChart(): void {
        const { data, options } = buildCallsChart(this.filteredCdrs(), this.chartBuckets(), this.isSingleDay());
        this.chartData = data;
        this.chartOptions = options;
    }

    private isSameDay(a: Date, b: Date): boolean {
        return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    }
}
