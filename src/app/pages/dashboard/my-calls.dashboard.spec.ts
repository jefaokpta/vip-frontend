import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MyCallsDashboard } from '@/pages/dashboard/my-calls.dashboard';
import { ReportService } from '@/pabx/report/report.service';
import { AccountCodeService } from '@/pabx/accountcode/account-code.service';
import { Cdr } from '@/pabx/types/cdr';
import { MyCallsStateService } from '@/pages/dashboard/my-calls-state.service';
import { TranscriptionService } from '@/pabx/report/transcription.service';
import { UserService } from '@/pages/users/user.service';
import { ServiceEnum } from '@/types/service-enum';
import { AgentService } from '@/ia/agent.service';

describe('MyCallsDashboard', () => {
    let reportServiceSpy: jasmine.SpyObj<ReportService>;
    let transcriptionServiceSpy: jasmine.SpyObj<TranscriptionService>;
    let services: ServiceEnum[];

    const cdrs = [
        { id: 1, disposition: 'ANSWERED', billableSeconds: 60, startTime: new Date(), userfield: 'OUTBOUND' },
        { id: 2, disposition: 'NO ANSWER', billableSeconds: 0, startTime: new Date(), userfield: 'INBOUND' }
    ] as Cdr[];

    beforeEach(() => {
        services = [ServiceEnum.PABX];
        transcriptionServiceSpy = jasmine.createSpyObj('TranscriptionService', ['findStatuses']);
        transcriptionServiceSpy.findStatuses.and.resolveTo([]);
        reportServiceSpy = jasmine.createSpyObj('ReportService', ['findMine']);
        reportServiceSpy.findMine.and.resolveTo(cdrs);
        const accountCodeServiceSpy = jasmine.createSpyObj('AccountCodeService', ['findAll']);
        accountCodeServiceSpy.findAll.and.resolveTo([]);

        TestBed.configureTestingModule({
            imports: [MyCallsDashboard],
            providers: [
                { provide: ReportService, useValue: reportServiceSpy },
                provideRouter([]),
                { provide: AccountCodeService, useValue: accountCodeServiceSpy },
                { provide: TranscriptionService, useValue: transcriptionServiceSpy },
                {
                    provide: UserService,
                    useValue: {
                        hasService: (s: ServiceEnum) => services.includes(s),
                        hasModule: () => false,
                        getUser: () => ({ roles: [] })
                    }
                },
                {
                    provide: AgentService,
                    useValue: jasmine.createSpyObj<AgentService>('AgentService', ['proactiveLatest'])
                }
            ]
        });
    });

    it('carrega as chamadas do usuario e calcula os totais', async () => {
        const fixture = TestBed.createComponent(MyCallsDashboard);
        fixture.detectChanges();
        await fixture.whenStable();

        const page = fixture.componentInstance;
        expect(reportServiceSpy.findMine).toHaveBeenCalledTimes(1);
        expect(page.totalCalls()).toBe(2);
        expect(page.rate()).toBe(50);
        expect(page.talkSeconds()).toBe(60);
        expect(page.loading()).toBeFalse();
    });

    it('usa o cache e nao recarrega ao voltar para a tela', async () => {
        TestBed.inject(MyCallsStateService).setCdrs(cdrs);

        const fixture = TestBed.createComponent(MyCallsDashboard);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(reportServiceSpy.findMine).not.toHaveBeenCalled();
        expect(fixture.componentInstance.totalCalls()).toBe(2);
        expect(fixture.componentInstance.loading()).toBeFalse();
    });

    it('refresh recarrega os dados do servidor', async () => {
        TestBed.inject(MyCallsStateService).setCdrs([]);
        const fixture = TestBed.createComponent(MyCallsDashboard);
        fixture.detectChanges();

        fixture.componentInstance.refresh();
        await fixture.whenStable();

        expect(reportServiceSpy.findMine).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.totalCalls()).toBe(2);
    });

    describe('coluna Analise', () => {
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
            reportServiceSpy.findMine.and.resolveTo(manyCdrs);
            const fixture = TestBed.createComponent(MyCallsDashboard);
            // liga a view ao ApplicationRef como no app: o afterNextRender da busca roda depois de a tabela renderizar
            fixture.autoDetectChanges(true);
            await fixture.whenStable();
            await nextTick();
            await fixture.whenStable();
            return fixture;
        }

        it('sem o servico IA mostra "Sem análise" em todas as chamadas sem consultar o vip-ia', async () => {
            const fixture = await render();

            expect(fixture.nativeElement.textContent).toContain('Análise');
            const labels = [...fixture.nativeElement.querySelectorAll('i[role="img"]')].map((i: Element) =>
                i.getAttribute('aria-label')
            );
            expect(labels.length).toBe(30);
            expect(labels.every((l) => l === 'Sem análise')).toBeTrue();
            expect(transcriptionServiceSpy.findStatuses).not.toHaveBeenCalled();
        });

        it('sem o servico IA trocar de pagina tambem nao consulta o vip-ia', async () => {
            const fixture = await render();

            fixture.componentInstance.dt.first = 30;
            fixture.componentInstance.loadVisibleAnalysis();
            await nextTick();

            expect(transcriptionServiceSpy.findStatuses).not.toHaveBeenCalled();
        });

        it('consulta so as chamadas da pagina atual e mostra um icone por estado', async () => {
            services = [ServiceEnum.IA];
            transcriptionServiceSpy.findStatuses.and.resolveTo([
                { cdrUniqueId: 'u.1', recordName: 'r1', status: 'DONE' },
                { cdrUniqueId: 'u.2', recordName: 'r2', status: 'PROCESSING' },
                { cdrUniqueId: 'u.3', recordName: 'r3', status: 'FAILED' }
            ]);
            const fixture = await render();

            expect(fixture.nativeElement.textContent).toContain('Análise');
            const ids = transcriptionServiceSpy.findStatuses.calls.mostRecent().args[0];
            expect(ids.length).toBe(30);
            expect(ids).toContain('u.1');
            expect(ids).not.toContain('u.31');

            const labels = [...fixture.nativeElement.querySelectorAll('i[role="img"]')].map((i: Element) =>
                i.getAttribute('aria-label')
            );
            expect(labels.length).toBe(30);
            expect(labels.filter((l) => l === 'Análise concluída').length).toBe(1);
            expect(labels.filter((l) => l === 'Análise em andamento').length).toBe(1);
            expect(labels.filter((l) => l === 'Falha na análise').length).toBe(1);
            expect(labels.filter((l) => l === 'Sem análise').length).toBe(27);
        });

        it('ao trocar de pagina consulta as chamadas da nova pagina', async () => {
            services = [ServiceEnum.IA];
            const fixture = await render();

            fixture.componentInstance.dt.first = 30;
            fixture.componentInstance.loadVisibleAnalysis();
            await nextTick();

            const ids = transcriptionServiceSpy.findStatuses.calls.mostRecent().args[0];
            expect(ids).toEqual(['u.31', 'u.32', 'u.33', 'u.34', 'u.35']);
        });
    });
});
