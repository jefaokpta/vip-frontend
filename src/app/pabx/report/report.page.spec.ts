import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReportPage } from '@/pabx/report/report.page';
import { ReportService } from '@/pabx/report/report.service';
import { AccountCodeService } from '@/pabx/accountcode/account-code.service';
import { ReportStateService } from '@/pabx/report/report-state.service';
import { Cdr } from '@/pabx/types/cdr';
import { TranscriptionService } from '@/pabx/report/transcription.service';
import { UserService } from '@/pages/users/user.service';
import { ServiceEnum } from '@/types/service-enum';
import { AgentService } from '@/ia/agent.service';
import { ProactiveDaily } from '@/types/agent';
import { ModuleEnum } from '@/types/module-enum';
import { RoleEnum } from '@/types/role-enum';

describe('ReportPage', () => {
    let reportServiceSpy: jasmine.SpyObj<ReportService>;
    let accountCodeServiceSpy: jasmine.SpyObj<AccountCodeService>;
    let transcriptionServiceSpy: jasmine.SpyObj<TranscriptionService>;
    let services: ServiceEnum[];
    let modules: ModuleEnum[];
    let agentServiceSpy: jasmine.SpyObj<AgentService>;

    const cdrsFixture: Cdr[] = [{ id: 1, disposition: 'ANSWERED' } as Cdr];

    beforeEach(() => {
        services = [ServiceEnum.PABX];
        modules = [];
        agentServiceSpy = jasmine.createSpyObj('AgentService', ['proactiveDaily']);
        agentServiceSpy.proactiveDaily.and.resolveTo([]);
        transcriptionServiceSpy = jasmine.createSpyObj('TranscriptionService', ['findStatuses']);
        transcriptionServiceSpy.findStatuses.and.resolveTo([]);
        reportServiceSpy = jasmine.createSpyObj('ReportService', ['findToday', 'findByDateRange', 'findById']);
        reportServiceSpy.findToday.and.resolveTo(cdrsFixture);
        reportServiceSpy.findByDateRange.and.resolveTo(cdrsFixture);

        accountCodeServiceSpy = jasmine.createSpyObj('AccountCodeService', ['findAll']);
        accountCodeServiceSpy.findAll.and.resolveTo([]);

        TestBed.configureTestingModule({
            imports: [ReportPage],
            providers: [
                { provide: ReportService, useValue: reportServiceSpy },
                { provide: AccountCodeService, useValue: accountCodeServiceSpy },
                { provide: TranscriptionService, useValue: transcriptionServiceSpy },
                { provide: AgentService, useValue: agentServiceSpy },
                {
                    provide: UserService,
                    useValue: {
                        hasService: (s: ServiceEnum) => services.includes(s),
                        hasModule: (m: ModuleEnum) => modules.includes(m),
                        getUser: () => ({ roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR] })
                    }
                },
                provideRouter([])
            ]
        });
    });

    it('primeira visita: sem estado prévio, busca as chamadas de hoje', async () => {
        const fixture = TestBed.createComponent(ReportPage);
        fixture.componentInstance.ngOnInit();
        await fixture.whenStable();

        expect(reportServiceSpy.findToday).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.cdrs()).toEqual(cdrsFixture);
    });

    it('segunda visita: com estado já carregado, restaura sem chamar o backend de novo', async () => {
        const reportState = TestBed.inject(ReportStateService);
        const previousRange = [new Date(2026, 0, 1), new Date(2026, 0, 5)];
        reportState.setCdrs(cdrsFixture);
        reportState.dateRange.set(previousRange);
        reportState.statusFilter.set('ANSWERED');

        const fixture = TestBed.createComponent(ReportPage);
        fixture.componentInstance.ngOnInit();
        await fixture.whenStable();

        expect(reportServiceSpy.findToday).not.toHaveBeenCalled();
        expect(reportServiceSpy.findByDateRange).not.toHaveBeenCalled();
        expect(fixture.componentInstance.cdrs()).toEqual(cdrsFixture);
        expect(fixture.componentInstance.dateRange()).toEqual(previousRange);
        expect(fixture.componentInstance.statusFilter()).toBe('ANSWERED');
    });
    it('primeira carga (chamadas de hoje, sem período): gráfico por hora', () => {
        const fixture = TestBed.createComponent(ReportPage);
        const page = fixture.componentInstance;

        expect(page.dateRange()).toEqual([]);
        expect(page.isSingleDay()).toBeTrue();
        expect(page.chartTitle()).toBe('Chamadas por Hora');
    });

    it('período de vários dias: gráfico por dia', () => {
        const fixture = TestBed.createComponent(ReportPage);
        const page = fixture.componentInstance;
        page.dateRange.set([new Date(2026, 0, 1), new Date(2026, 0, 5)]);

        expect(page.isSingleDay()).toBeFalse();
        expect(page.chartTitle()).toBe('Chamadas por Dia');
    });
    it('botão Exportar CSV desabilitado sem linhas', async () => {
        reportServiceSpy.findToday.and.resolveTo([]);
        const fixture = TestBed.createComponent(ReportPage);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const button: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="export-csv"] button');
        expect(button.disabled).toBeTrue();
    });

    it('exporta só linhas filtradas pela pesquisa', async () => {
        const base = {
            disposition: 'ANSWERED',
            userfield: 'INBOUND',
            startTime: new Date(),
            billableSeconds: 1,
            cost: 0
        };
        reportServiceSpy.findToday.and.resolveTo([
            { ...base, id: 1, src: '9001', destination: '111' } as Cdr,
            { ...base, id: 2, src: '9002', destination: '222' } as Cdr
        ]);
        const fixture = TestBed.createComponent(ReportPage);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const page = fixture.componentInstance;
        page.dt.filterGlobal('222', 'contains');
        await new Promise((resolve) => setTimeout(resolve, page.dt.filterDelay + 50));
        fixture.detectChanges();

        let blob: Blob | undefined;
        spyOn(URL, 'createObjectURL').and.callFake((b: Blob | MediaSource) => {
            blob = b as Blob;
            return 'blob:fake';
        });
        spyOn(URL, 'revokeObjectURL');
        spyOn(HTMLAnchorElement.prototype, 'click');

        page.exportCsv();

        const text = await blob!.text();
        expect(text).toContain(';222;');
        expect(text).not.toContain(';111;');
    });

    describe('coluna Análise', () => {
        const manyCdrs = Array.from({ length: 35 }, (_, i) => ({
            id: i + 1,
            uniqueId: `u.${i + 1}`,
            disposition: 'ANSWERED',
            billableSeconds: 10,
            startTime: new Date(),
            userfield: 'OUTBOUND'
        })) as unknown as Cdr[];

        const nextTick = () => new Promise((resolve) => setTimeout(resolve));

        async function render() {
            reportServiceSpy.findToday.and.resolveTo(manyCdrs);
            const fixture = TestBed.createComponent(ReportPage);
            fixture.autoDetectChanges(true);
            await fixture.whenStable();
            await nextTick();
            await fixture.whenStable();
            return fixture;
        }

        const labels = (el: HTMLElement) =>
            [...el.querySelectorAll('i[role="img"]')].map((i: Element) => i.getAttribute('aria-label'));

        it('sem o serviço IA mostra "Sem análise" sem consultar o vip-ia', async () => {
            const fixture = await render();
            expect(fixture.nativeElement.textContent).toContain('Análise');
            const all = labels(fixture.nativeElement);
            expect(all.length).toBe(30);
            expect(all.every((l) => l === 'Sem análise')).toBeTrue();
            expect(transcriptionServiceSpy.findStatuses).not.toHaveBeenCalled();
        });

        it('com IA consulta só a página atual e mostra um ícone por estado', async () => {
            services = [ServiceEnum.IA];
            transcriptionServiceSpy.findStatuses.and.resolveTo([
                { cdrUniqueId: 'u.1', recordName: 'r1', status: 'DONE' },
                { cdrUniqueId: 'u.2', recordName: 'r2', status: 'PROCESSING' }
            ]);
            const fixture = await render();

            const ids = transcriptionServiceSpy.findStatuses.calls.mostRecent().args[0];
            expect(ids.length).toBe(30);
            expect(ids).not.toContain('u.31');
            const all = labels(fixture.nativeElement);
            expect(all.filter((l) => l === 'Análise concluída').length).toBe(1);
            expect(all.filter((l) => l === 'Análise em andamento').length).toBe(1);
            expect(all.filter((l) => l === 'Sem análise').length).toBe(28);
        });

        it('ao trocar de página consulta as chamadas da nova página', async () => {
            services = [ServiceEnum.IA];
            const fixture = await render();

            fixture.componentInstance.dt.first = 30;
            fixture.componentInstance.loadVisibleAnalysis();
            await nextTick();

            const ids = transcriptionServiceSpy.findStatuses.calls.mostRecent().args[0];
            expect(ids).toEqual(['u.31', 'u.32', 'u.33', 'u.34', 'u.35']);
        });
    });

    describe('resumo proativo entre os dias', () => {
        const call = (id: number, startTime: string, billableSeconds = 10) =>
            ({
                id,
                uniqueId: `u.${id}`,
                disposition: 'ANSWERED',
                billableSeconds,
                startTime,
                src: `r${id}`
            }) as unknown as Cdr;
        const daily = (runDate: string, resultText: string): ProactiveDaily => ({
            agentId: 2,
            agentName: 'Assuntos',
            run: { runDate, runHour: 18, status: 'DONE', resultText, sourceCount: 3, sourceTotal: 3, lastError: null }
        });
        // 01:00Z do dia 18 ainda é dia 17 em Brasília
        const CALLS = [
            call(1, '2026-12-18T15:00:00Z', 5),
            call(2, '2026-12-18T14:00:00Z', 50),
            call(3, '2026-12-18T01:00:00Z', 30),
            call(4, '2026-12-16T15:00:00Z', 40)
        ];

        async function render(calls = CALLS) {
            reportServiceSpy.findToday.and.resolveTo(calls);
            const fixture = TestBed.createComponent(ReportPage);
            fixture.autoDetectChanges(true);
            for (let i = 0; i < 3; i++) {
                await fixture.whenStable();
                await new Promise((resolve) => setTimeout(resolve));
            }
            return fixture;
        }
        /** Linhas da tabela em ordem: 'dia' para o resumo, id para a chamada. */
        const rows = (el: HTMLElement) =>
            [...el.querySelectorAll('tbody > tr')].map((tr) =>
                tr.hasAttribute('data-day-summary')
                    ? tr.getAttribute('data-day-summary')
                    : /r(\d+)/.exec(tr.textContent ?? '')?.[1]
            );

        beforeEach(() => {
            services = [ServiceEnum.IA];
            modules = [ModuleEnum.IA];
            agentServiceSpy.proactiveDaily.and.resolveTo([
                daily('2026-12-18', '**Entrega**'),
                daily('2026-12-17', 'Cobrança')
            ]);
        });

        it('aparece acima da primeira chamada de cada dia que tem resumo', async () => {
            const fixture = await render();
            expect(agentServiceSpy.proactiveDaily).toHaveBeenCalledOnceWith('2026-12-16', '2026-12-18');
            expect(rows(fixture.nativeElement)).toEqual(['2026-12-18', '1', '2', '2026-12-17', '3', '4']);
        });

        it('abre recolhido e mostra o texto ao clicar', async () => {
            const fixture = await render();
            const row = fixture.nativeElement.querySelector('[data-day-summary="2026-12-18"]') as HTMLElement;
            expect(row.textContent).toContain('Assuntos');
            expect(row.textContent).toContain('18/12 às 18h');
            expect(row.innerHTML).not.toContain('<strong>Entrega</strong>');
            (row.querySelector('button') as HTMLButtonElement).click();
            fixture.detectChanges();
            expect(row.innerHTML).toContain('<strong>Entrega</strong>');
        });

        it('some quando a tabela é ordenada por outra coluna, que mistura os dias', async () => {
            const fixture = await render();
            const table = fixture.componentInstance.dt;
            table.sort({ field: 'billableSeconds', originalEvent: new MouseEvent('click') } as never);
            fixture.detectChanges();
            expect(rows(fixture.nativeElement)).toEqual(['1', '3', '4', '2']);
        });

        it('segue a pesquisa: fica acima da primeira chamada visível do dia', async () => {
            const fixture = await render();
            fixture.componentInstance.dt.filteredValue = fixture.componentInstance.dt.value.filter((c) => c.id !== 1);
            fixture.detectChanges();
            const filtered = fixture.componentInstance.dt;
            expect(fixture.componentInstance.daySummaries(filtered, 0).length).toBe(1);
            expect(fixture.componentInstance.daySummaries(filtered, 1)[0].run.runDate).toBe('2026-12-17');
        });

        it('não consulta sem o módulo IA', async () => {
            modules = [];
            const fixture = await render();
            expect(agentServiceSpy.proactiveDaily).not.toHaveBeenCalled();
            expect(rows(fixture.nativeElement)).toEqual(['1', '2', '3', '4']);
        });

        it('falha na consulta não atrapalha o relatório', async () => {
            agentServiceSpy.proactiveDaily.and.rejectWith(new Error('timeout'));
            const fixture = await render();
            expect(rows(fixture.nativeElement)).toEqual(['1', '2', '3', '4']);
        });
    });
});
