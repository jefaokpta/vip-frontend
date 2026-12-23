import { Component, OnInit, signal } from '@angular/core';
import { Card } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Message } from 'primeng/message';
import { IaUsageService, IaUsageTotals, IaUsageType, ProviderCredits } from '@/pages/billing/ia-usage.service';
import { CompanyService } from '@/pages/company/company.service';
import { TableModule } from 'primeng/table';
import { InputText } from 'primeng/inputtext';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { Tag } from 'primeng/tag';

export const IA_USAGE_LABEL: Record<IaUsageType, string> = {
    TRANSCRIPTION: 'Transcrição',
    SPEAKER_ID: 'Identificação de nomes',
    AGENT_RUN: 'Agentes',
    PROACTIVE_RUN: 'Agentes proativos',
    EMBEDDING: 'Embedding (busca)'
};

const ORDER: IaUsageType[] = ['TRANSCRIPTION', 'SPEAKER_ID', 'AGENT_RUN', 'PROACTIVE_RUN', 'EMBEDDING'];

/** Empresas no gráfico; as demais ficam só na tabela. */
export const TOP_COMPANIES = 15;

const TYPE_COLORS: Record<IaUsageType, string> = {
    TRANSCRIPTION: '--p-blue-500',
    SPEAKER_ID: '--p-purple-500',
    AGENT_RUN: '--p-green-500',
    PROACTIVE_RUN: '--p-orange-500',
    EMBEDDING: '--p-teal-500'
};

export interface CompanyUsageRow {
    companyId: string;
    name: string;
    total: number;
    TRANSCRIPTION: number;
    SPEAKER_ID: number;
    AGENT_RUN: number;
    PROACTIVE_RUN: number;
    EMBEDDING: number;
}

/** Valores pequenos (frações de centavo) aparecem com mais casas para não virarem US$ 0,00. */
export function formatUsd(value: number): string {
    const digits = value !== 0 && Math.abs(value) < 1 ? 4 : 2;
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: digits
    }).format(value);
}

@Component({
    selector: 'p-ia-usage-page',
    standalone: true,
    imports: [Card, ChartModule, ProgressSpinner, Message, TableModule, InputText, IconField, InputIcon, Tag],
    template: `
        <p-card>
            <ng-template #title>
                <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold">Consumo de IA</h2>
                <span class="text-sm text-surface-500">Todas as empresas, últimos 30 dias</span>
            </ng-template>

            @if (loading()) {
                <div class="flex justify-center p-6">
                    <p-progress-spinner [style]="{ width: '2rem', height: '2rem' }" />
                </div>
            } @else if (error()) {
                <p-message
                    severity="error"
                    text="Não foi possível carregar o consumo de IA. Tente novamente mais tarde."
                />
            }
            @if (!loading() && !error() && totals(); as t) {
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div
                        data-testid="ia-usage-total"
                        class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 border-green-500 bg-white dark:bg-surface-900"
                    >
                        <span class="text-xs font-semibold uppercase tracking-wide text-surface-500"
                            >Total em 30 dias</span
                        >
                        <span class="text-3xl font-bold">{{ formatUsd(t.total) }}</span>
                    </div>
                    @for (c of credits(); track c.provider) {
                        <div
                            [attr.data-testid]="'credits-' + c.provider"
                            class="rounded-xl shadow px-4 py-3 flex flex-col gap-1 border-l-4 bg-white dark:bg-surface-900"
                            [class.border-red-500]="c.low"
                            [class.border-surface-300]="!c.available"
                            [class.border-primary-500]="c.available && !c.low"
                        >
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-semibold uppercase tracking-wide text-surface-500">
                                    {{ c.provider === 'OPENROUTER' ? 'Saldo OpenRouter' : 'Créditos ElevenLabs' }}
                                </span>
                                @if (c.low) {
                                    <p-tag data-testid="credits-low" severity="danger" value="Saldo baixo" />
                                }
                            </div>
                            @if (!c.available) {
                                <span class="text-sm text-surface-500">Indisponível: {{ c.error }}</span>
                            } @else if (c.provider === 'OPENROUTER') {
                                <span class="text-3xl font-bold" [class.text-red-500]="c.low">{{
                                    formatUsd(c.remaining ?? 0)
                                }}</span>
                                @if (c.keyRemaining != null) {
                                    <small class="text-surface-500"
                                        >Limite da chave: {{ formatUsd(c.keyRemaining) }} de
                                        {{ formatUsd(c.keyLimit ?? 0) }}</small
                                    >
                                }
                            } @else {
                                <span class="text-3xl font-bold" [class.text-red-500]="c.low">{{
                                    formatCredits(c.remaining ?? 0)
                                }}</span>
                                <small class="text-surface-500"
                                    >de {{ formatCredits(c.limit ?? 0) }}
                                    @if (c.resetsAt) {
                                        · renova em {{ formatDate(c.resetsAt) }}
                                    }
                                </small>
                            }
                            <small class="text-surface-400">Consultado às {{ formatTime(c.checkedAt) }}</small>
                        </div>
                    }
                </div>
                <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4">
                    <h3 class="font-semibold text-lg mb-2">Custo por tipo (US$)</h3>
                    <p-chart type="bar" height="320" [data]="chartData" [options]="chartOptions" />
                </div>

                <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4 mt-4">
                    <h3 class="font-semibold text-lg mb-2">Consumo por empresa (US$)</h3>
                    @if (companyRows().length === 0) {
                        <div class="text-center p-4 text-surface-500">Nenhum consumo no período.</div>
                    } @else {
                        <span class="text-sm text-surface-500">
                            {{
                                companyRows().length > topCompanies
                                    ? 'As ' +
                                      topCompanies +
                                      ' empresas que mais gastaram; todas estão na tabela abaixo.'
                                    : 'Da empresa que mais gastou para a que menos gastou.'
                            }}
                        </span>
                        <p-chart
                            data-testid="ia-usage-companies-chart"
                            type="bar"
                            [height]="companyChartHeight() + 'px'"
                            [data]="companyChartData"
                            [options]="companyChartOptions"
                        />

                        <div class="flex justify-end mt-4 mb-2">
                            <p-iconfield>
                                <p-inputicon class="pi pi-search" />
                                <input
                                    pInputText
                                    type="text"
                                    placeholder="Pesquisar empresa"
                                    (input)="companyTable.filterGlobal($any($event.target).value, 'contains')"
                                />
                            </p-iconfield>
                        </div>
                        <p-table
                            #companyTable
                            data-testid="ia-usage-companies-table"
                            [value]="companyRows()"
                            [paginator]="companyRows().length > 20"
                            [rows]="20"
                            sortField="total"
                            [sortOrder]="-1"
                            [globalFilterFields]="['name', 'companyId']"
                            stripedRows
                        >
                            <ng-template pTemplate="header">
                                <tr>
                                    <th pSortableColumn="name">Empresa <p-sortIcon field="name" /></th>
                                    @for (type of order; track type) {
                                        <th [pSortableColumn]="type" class="text-right">
                                            {{ label[type] }} <p-sortIcon [field]="type" />
                                        </th>
                                    }
                                    <th pSortableColumn="total" class="text-right">
                                        Total <p-sortIcon field="total" />
                                    </th>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="body" let-row>
                                <tr>
                                    <td>
                                        {{ row.name }}
                                        @if (row.name !== row.companyId) {
                                            <span class="text-xs text-surface-500">({{ row.companyId }})</span>
                                        }
                                    </td>
                                    @for (type of order; track type) {
                                        <td class="text-right">{{ formatUsd(row[type]) }}</td>
                                    }
                                    <td class="text-right font-semibold">{{ formatUsd(row.total) }}</td>
                                </tr>
                            </ng-template>
                        </p-table>
                    }
                </div>
            }
        </p-card>
    `
})
export class IaUsagePage implements OnInit {
    readonly loading = signal(true);
    readonly error = signal(false);
    readonly totals = signal<IaUsageTotals | null>(null);
    /** Todas as empresas com consumo, com nome quando o manager devolve. */
    readonly companyRows = signal<CompanyUsageRow[]>([]);
    readonly companyChartHeight = signal(200);
    /** Créditos dos provedores; vazio quando a consulta falha (o resto do painel segue). */
    readonly credits = signal<ProviderCredits[]>([]);
    chartData: any;
    chartOptions: any;
    companyChartData: any;
    companyChartOptions: any;
    protected readonly formatUsd = formatUsd;
    protected formatCredits(value: number): string {
        return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value);
    }
    protected formatDate(iso: string): string {
        return new Date(iso).toLocaleDateString('pt-BR');
    }
    protected formatTime(iso: string): string {
        return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    protected readonly order = ORDER;
    protected readonly label = IA_USAGE_LABEL;
    protected readonly topCompanies = TOP_COMPANIES;

    constructor(
        private readonly service: IaUsageService,
        private readonly companyService: CompanyService
    ) {}

    async ngOnInit(): Promise<void> {
        try {
            // Sem nomes (falha no manager), a tela segue com o ID da empresa.
            const [totals, companies, credits] = await Promise.all([
                this.service.totals(30),
                this.companyService.findAll().catch(() => []),
                this.service.credits().catch(() => [] as ProviderCredits[])
            ]);
            this.credits.set(credits);
            const names = new Map(companies.map((c) => [c.companyId, c.name]));
            const rows = totals.byCompany.map((c) => ({
                companyId: c.companyId,
                name: names.get(c.companyId) ?? c.companyId,
                total: c.total,
                ...Object.fromEntries(ORDER.map((type) => [type, c.byType[type] ?? 0]))
            })) as CompanyUsageRow[];
            this.buildChart(totals);
            this.buildCompanyChart(rows.slice(0, TOP_COMPANIES));
            this.companyRows.set(rows);
            this.totals.set(totals);
        } catch {
            this.error.set(true);
        } finally {
            this.loading.set(false);
        }
    }

    private buildChart(totals: IaUsageTotals): void {
        const style = getComputedStyle(document.documentElement);
        const color = style.getPropertyValue('--p-primary-500');
        const secondary = style.getPropertyValue('--text-color-secondary');
        const border = style.getPropertyValue('--surface-border');
        const byType = new Map(totals.byType.map((t) => [t.usageType, t.cost]));
        this.chartData = {
            labels: ORDER.map((type) => IA_USAGE_LABEL[type]),
            datasets: [
                {
                    label: 'US$',
                    data: ORDER.map((type) => byType.get(type) ?? 0),
                    backgroundColor: color,
                    borderColor: color,
                    borderRadius: 4,
                    maxBarThickness: 64
                }
            ]
        };
        this.chartOptions = {
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (ctx: { parsed: { y: number } }) => formatUsd(ctx.parsed.y) } }
            },
            scales: {
                x: { ticks: { color: secondary }, grid: { display: false } },
                y: {
                    beginAtZero: true,
                    ticks: { color: secondary, callback: (value: number) => formatUsd(value) },
                    grid: { color: border, drawTicks: false }
                }
            }
        };
    }

    /** Barras horizontais empilhadas por tipo: o tamanho da barra é o total da empresa. */
    private buildCompanyChart(rows: CompanyUsageRow[]): void {
        const style = getComputedStyle(document.documentElement);
        const secondary = style.getPropertyValue('--text-color-secondary');
        const border = style.getPropertyValue('--surface-border');
        this.companyChartHeight.set(Math.max(200, rows.length * 32 + 80));
        this.companyChartData = {
            labels: rows.map((r) => r.name),
            datasets: ORDER.map((type) => {
                const color = style.getPropertyValue(TYPE_COLORS[type]);
                return {
                    label: IA_USAGE_LABEL[type],
                    data: rows.map((r) => r[type]),
                    backgroundColor: color,
                    borderColor: color,
                    maxBarThickness: 24
                };
            })
        };
        this.companyChartOptions = {
            indexAxis: 'y',
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: secondary } },
                tooltip: {
                    callbacks: {
                        label: (ctx: { dataset: { label: string }; parsed: { x: number } }) =>
                            `${ctx.dataset.label}: ${formatUsd(ctx.parsed.x)}`,
                        footer: (items: { dataIndex: number }[]) =>
                            items.length ? `Total: ${formatUsd(rows[items[0].dataIndex].total)}` : ''
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    beginAtZero: true,
                    ticks: { color: secondary, callback: (value: number) => formatUsd(value) },
                    grid: { color: border, drawTicks: false }
                },
                y: { stacked: true, ticks: { color: secondary }, grid: { display: false } }
            }
        };
    }
}
