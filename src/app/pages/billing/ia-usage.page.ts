import { Component, OnInit, signal } from '@angular/core';
import { Card } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Message } from 'primeng/message';
import { IaUsageService, IaUsageTotals, IaUsageType } from '@/pages/billing/ia-usage.service';

export const IA_USAGE_LABEL: Record<IaUsageType, string> = {
    TRANSCRIPTION: 'Transcrição',
    SPEAKER_ID: 'Identificação de nomes',
    AGENT_RUN: 'Agentes',
    PROACTIVE_RUN: 'Agentes proativos',
    EMBEDDING: 'Embedding (busca)'
};

const ORDER: IaUsageType[] = ['TRANSCRIPTION', 'SPEAKER_ID', 'AGENT_RUN', 'PROACTIVE_RUN', 'EMBEDDING'];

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
    imports: [Card, ChartModule, ProgressSpinner, Message],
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
                <div
                    data-testid="ia-usage-total"
                    class="rounded-xl shadow px-4 py-3 mb-4 flex flex-col gap-1 border-l-4 border-green-500 bg-white dark:bg-surface-900 max-w-sm"
                >
                    <span class="text-xs font-semibold uppercase tracking-wide text-surface-500">Total em 30 dias</span>
                    <span class="text-3xl font-bold">{{ formatUsd(t.total) }}</span>
                </div>
                <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4">
                    <h3 class="font-semibold text-lg mb-2">Custo por tipo (US$)</h3>
                    <p-chart type="bar" height="320" [data]="chartData" [options]="chartOptions" />
                </div>
            }
        </p-card>
    `
})
export class IaUsagePage implements OnInit {
    readonly loading = signal(true);
    readonly error = signal(false);
    readonly totals = signal<IaUsageTotals | null>(null);
    chartData: any;
    chartOptions: any;
    protected readonly formatUsd = formatUsd;

    constructor(private readonly service: IaUsageService) {}

    async ngOnInit(): Promise<void> {
        try {
            const totals = await this.service.totals(30);
            this.buildChart(totals);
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
}
