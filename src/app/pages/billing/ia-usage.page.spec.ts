import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { formatUsd, IaUsagePage } from '@/pages/billing/ia-usage.page';
import { IaUsageService, IaUsageTotals } from '@/pages/billing/ia-usage.service';

describe('IaUsagePage', () => {
    let service: jasmine.SpyObj<IaUsageService>;

    const totals: IaUsageTotals = {
        from: '2026-11-23T00:00:00Z',
        to: '2026-12-23T00:00:00Z',
        total: 171.25,
        byType: [
            { usageType: 'EMBEDDING', records: 10, cost: 0.18 },
            { usageType: 'TRANSCRIPTION', records: 5000, cost: 166.67 },
            { usageType: 'AGENT_RUN', records: 5000, cost: 1.9 },
            { usageType: 'PROACTIVE_RUN', records: 6, cost: 0.36 },
            { usageType: 'SPEAKER_ID', records: 5000, cost: 1.55 }
        ]
    };

    beforeEach(() => {
        service = jasmine.createSpyObj('IaUsageService', ['totals']);
        TestBed.configureTestingModule({
            imports: [IaUsagePage],
            providers: [{ provide: IaUsageService, useValue: service }, provideNoopAnimations()]
        });
    });

    async function render() {
        const fixture = TestBed.createComponent(IaUsagePage);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    it('mostra o total no topo e uma barra por tipo, em ordem fixa', async () => {
        service.totals.and.resolveTo(totals);
        const fixture = await render();
        expect(service.totals).toHaveBeenCalledWith(30);
        const total = fixture.nativeElement.querySelector('[data-testid="ia-usage-total"]').textContent;
        expect(total).toContain('171,25');
        const page = fixture.componentInstance;
        expect(page.chartData.labels).toEqual([
            'Transcrição',
            'Identificação de nomes',
            'Agentes',
            'Agentes proativos',
            'Embedding (busca)'
        ]);
        expect(page.chartData.datasets[0].data).toEqual([166.67, 1.55, 1.9, 0.36, 0.18]);
    });

    it('avisa quando não consegue carregar', async () => {
        service.totals.and.rejectWith(new Error('x'));
        const fixture = await render();
        expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar o consumo de IA');
    });

    it('valores menores que um dólar ganham mais casas decimais', () => {
        expect(formatUsd(0.0012)).toContain('0,0012');
        expect(formatUsd(12.5)).toContain('12,50');
        expect(formatUsd(0)).toContain('0,00');
    });
});
