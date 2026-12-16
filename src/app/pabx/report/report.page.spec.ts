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

describe('ReportPage', () => {
    let reportServiceSpy: jasmine.SpyObj<ReportService>;
    let accountCodeServiceSpy: jasmine.SpyObj<AccountCodeService>;
    let transcriptionServiceSpy: jasmine.SpyObj<TranscriptionService>;
    let services: ServiceEnum[];

    const cdrsFixture: Cdr[] = [{ id: 1, disposition: 'ANSWERED' } as Cdr];

    beforeEach(() => {
        services = [ServiceEnum.PABX];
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
                { provide: UserService, useValue: { hasService: (s: ServiceEnum) => services.includes(s) } },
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
});
