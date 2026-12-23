import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { formatUsd, IaUsagePage } from '@/pages/billing/ia-usage.page';
import { IaUsageService, IaUsageTotals } from '@/pages/billing/ia-usage.service';
import { CompanyService } from '@/pages/company/company.service';
import { Company } from '@/types/company';

describe('IaUsagePage', () => {
    let service: jasmine.SpyObj<IaUsageService>;
    let companyService: jasmine.SpyObj<CompanyService>;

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
        ],
        byCompany: [
            {
                companyId: '200000',
                total: 150,
                byType: { TRANSCRIPTION: 148, SPEAKER_ID: 1, AGENT_RUN: 1, PROACTIVE_RUN: 0, EMBEDDING: 0 }
            },
            {
                companyId: '100023',
                total: 21.25,
                byType: { TRANSCRIPTION: 18.67, SPEAKER_ID: 0.55, AGENT_RUN: 0.9, PROACTIVE_RUN: 0.36, EMBEDDING: 0.18 }
            }
        ]
    };

    beforeEach(() => {
        service = jasmine.createSpyObj('IaUsageService', ['totals', 'credits']);
        service.credits.and.resolveTo([]);
        companyService = jasmine.createSpyObj('CompanyService', ['findAll']);
        companyService.findAll.and.resolveTo([{ companyId: '200000', name: 'Loja Grande' } as Company]);
        TestBed.configureTestingModule({
            imports: [IaUsagePage],
            providers: [
                { provide: IaUsageService, useValue: service },
                { provide: CompanyService, useValue: companyService },
                provideNoopAnimations()
            ]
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

    it('mostra as empresas da que mais gastou para a que menos, com nome quando existe', async () => {
        service.totals.and.resolveTo(totals);
        const fixture = await render();
        const page = fixture.componentInstance;
        expect(page.companyRows().map((r) => r.name)).toEqual(['Loja Grande', '100023']);
        expect(page.companyChartData.labels).toEqual(['Loja Grande', '100023']);
        expect(page.companyChartData.datasets.length).toBe(5);
        expect(page.companyChartData.datasets[0].label).toBe('Transcrição');
        expect(page.companyChartData.datasets[0].data).toEqual([148, 18.67]);
        expect(page.companyChartOptions.indexAxis).toBe('y');
        const table = fixture.nativeElement.querySelector('[data-testid="ia-usage-companies-table"]').textContent;
        expect(table).toContain('Loja Grande');
        expect(table).toContain('(200000)');
        expect(table).toContain('150,00');
    });

    it('o gráfico mostra só as 15 que mais gastaram e a tabela mostra todas', async () => {
        const many = Array.from({ length: 20 }, (_, i) => ({
            companyId: `c${i}`,
            total: 100 - i,
            byType: { TRANSCRIPTION: 100 - i, SPEAKER_ID: 0, AGENT_RUN: 0, PROACTIVE_RUN: 0, EMBEDDING: 0 }
        }));
        service.totals.and.resolveTo({ ...totals, byCompany: many });
        const fixture = await render();
        const page = fixture.componentInstance;
        expect(page.companyChartData.labels.length).toBe(15);
        expect(page.companyRows().length).toBe(20);
    });

    it('sem nomes do manager, usa o ID da empresa', async () => {
        companyService.findAll.and.rejectWith(new Error('403'));
        service.totals.and.resolveTo(totals);
        const fixture = await render();
        expect(fixture.componentInstance.companyRows().map((r) => r.name)).toEqual(['200000', '100023']);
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

    describe('créditos dos provedores', () => {
        const checkedAt = '2026-12-23T12:00:00Z';

        it('mostra saldo da OpenRouter e créditos da ElevenLabs', async () => {
            service.totals.and.resolveTo(totals);
            service.credits.and.resolveTo([
                {
                    provider: 'OPENROUTER',
                    available: true,
                    low: false,
                    checkedAt,
                    remaining: 74.75,
                    limit: 100,
                    keyRemaining: 49.5,
                    keyLimit: 50
                },
                {
                    provider: 'ELEVENLABS',
                    available: true,
                    low: false,
                    checkedAt,
                    remaining: 119957,
                    limit: 121410,
                    resetsAt: '2027-01-15T00:00:00Z'
                }
            ]);
            const el: HTMLElement = (await render()).nativeElement;
            const or = el.querySelector('[data-testid="credits-OPENROUTER"]')!.textContent!;
            expect(or).toContain(formatUsd(74.75));
            expect(or).toContain(formatUsd(49.5));
            const eleven = el.querySelector('[data-testid="credits-ELEVENLABS"]')!.textContent!;
            expect(eleven).toContain('119.957');
            expect(eleven).toContain('121.410');
            expect(el.querySelector('[data-testid="credits-low"]')).toBeNull();
        });

        it('destaca o provedor com saldo baixo', async () => {
            service.totals.and.resolveTo(totals);
            service.credits.and.resolveTo([
                { provider: 'OPENROUTER', available: true, low: true, checkedAt, remaining: 5, limit: 100 }
            ]);
            const el: HTMLElement = (await render()).nativeElement;
            const card = el.querySelector('[data-testid="credits-OPENROUTER"]')!;
            expect(card.querySelector('[data-testid="credits-low"]')!.textContent).toContain('Saldo baixo');
        });

        it('mostra o motivo quando a consulta falha', async () => {
            service.totals.and.resolveTo(totals);
            service.credits.and.resolveTo([
                { provider: 'ELEVENLABS', available: false, low: false, checkedAt, error: 'HTTP 401: sem user_read' }
            ]);
            const el: HTMLElement = (await render()).nativeElement;
            expect(el.querySelector('[data-testid="credits-ELEVENLABS"]')!.textContent).toContain(
                'Indisponível: HTTP 401: sem user_read'
            );
        });

        it('falha ao buscar créditos não derruba o painel', async () => {
            service.totals.and.resolveTo(totals);
            service.credits.and.rejectWith(new Error('fora'));
            const el: HTMLElement = (await render()).nativeElement;
            expect(el.querySelector('[data-testid="ia-usage-total"]')).not.toBeNull();
            expect(el.querySelector('[data-testid="credits-OPENROUTER"]')).toBeNull();
        });
    });
});
