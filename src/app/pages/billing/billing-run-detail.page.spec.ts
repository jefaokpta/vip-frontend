import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BillingRunDetailPage } from '@/pages/billing/billing-run-detail.page';
import { BillingService } from '@/pages/billing/billing.service';
import { BillingRunDetail } from '@/pages/billing/types';

describe('BillingRunDetailPage', () => {
    let service: jasmine.SpyObj<BillingService>;
    let fixture: ComponentFixture<BillingRunDetailPage>;

    const detail: BillingRunDetail = {
        summary: {
            id: 9,
            mode: 'REAL',
            status: 'CONCLUIDA',
            periodStart: '2026-10-01',
            periodEnd: '2026-10-31',
            createdBy: 'x',
            createdAt: '2026-11-01T10:00:00',
            finishedAt: null,
            totalClients: 1,
            countsByStatus: { ERRO: 1 }
        },
        orphanContracts: ['CONTRATO-123'],
        clients: [
            {
                companyId: 'empresa-1',
                status: 'ERRO',
                errorCode: 'E1',
                errorDetail: 'detalhe',
                calc: null,
                lastSentAt: null
            }
        ]
    };

    const build = (active: boolean, d: BillingRunDetail = detail) => {
        service = jasmine.createSpyObj('BillingService', ['getRun', 'listRuns', 'rerun', 'getOmieConfig']);
        service.getOmieConfig.and.resolveTo({
            codServicoConsumo: 101,
            codServicoMinutos: 102,
            codServicoInternacional: 105,
            codServico0800: 103,
            codServico4000: 104
        });
        service.getRun.and.resolveTo(d);
        service.listRuns.and.resolveTo({ active, runs: [] });
        TestBed.configureTestingModule({
            imports: [BillingRunDetailPage],
            providers: [
                provideRouter([]),
                { provide: BillingService, useValue: service },
                { provide: ActivatedRoute, useValue: { snapshot: { params: { id: '9' } } } }
            ]
        });
        fixture = TestBed.createComponent(BillingRunDetailPage);
        fixture.detectChanges();
        for (let i = 0; i < 3; i++) {
            flushMicrotasks();
            fixture.detectChanges();
        }
    };

    it('detail mostra contratos sem empresa', fakeAsync(() => {
        build(false);
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Contratos sem empresa');
        expect(text).toContain('CONTRATO-123');
        expect(text).toContain('empresa-1');
    }));

    it('reexecutar desabilitado quando active', fakeAsync(() => {
        build(true);
        const btn = fixture.nativeElement.querySelector('.btn-reexecutar button');
        expect(btn.hasAttribute('disabled')).toBeTrue();
        fixture.destroy();
    }));

    it('reexecutar habilitado quando inativo', fakeAsync(() => {
        build(false);
        const btn = fixture.nativeElement.querySelector('.btn-reexecutar button');
        expect(btn.hasAttribute('disabled')).toBeFalse();
    }));

    it('avisa item de franquia nao atualizado que segue com valor no contrato', fakeAsync(() => {
        const calc = {
            params: {} as any,
            costByClass: {},
            secondsByClass: {},
            minutes: 10,
            cost0800: 0,
            cost4000: 0,
            unclassifiedLegs: 0,
            items: [{ codServico: 102, codItem: 555, rawValue: 100, value: 100 }],
            staleItems: [{ codServico: 103, codItem: 556, valorTotal: 40 }]
        };
        build(false, { ...detail, clients: [{ ...detail.clients[0], status: 'SIMULADO', calc }] });
        const aviso = fixture.nativeElement.querySelector('.stale-item');
        expect(aviso).not.toBeNull();
        expect(aviso.textContent).toContain('Franquia 0800');
        expect(aviso.textContent).toContain('não atualizado');
    }));

    it('mostra o nome do item em vez do codigo de servico', fakeAsync(() => {
        const calc = {
            params: {} as any,
            costByClass: {},
            secondsByClass: {},
            minutes: 10,
            cost0800: 0,
            cost4000: 0,
            unclassifiedLegs: 0,
            items: [
                { codServico: 102, codItem: 555, rawValue: 100, value: 100 },
                { codServico: 999, codItem: 557, rawValue: 5, value: 5 }
            ],
            staleItems: []
        };
        build(false, { ...detail, clients: [{ ...detail.clients[0], status: 'SIMULADO', calc }] });
        const texto = fixture.nativeElement.textContent;
        expect(texto).toContain('Franquia Minutos');
        expect(texto).not.toContain('102/555');
        expect(texto).toContain('Serviço 999');
    }));

    const minutosCalc = (minutes: number, params: object) => ({
        params: { franchiseType: 'MINUTOS', ...params } as any,
        costByClass: {},
        secondsByClass: {},
        minutes,
        cost0800: 0,
        cost4000: 0,
        unclassifiedLegs: 0,
        items: [
            { codServico: 102, codItem: 555, rawValue: 110, value: 110 },
            { codServico: 105, codItem: 556, rawValue: 5, value: 5 }
        ],
        staleItems: []
    });

    const minutosTexto = (): string =>
        (fixture.nativeElement.querySelector('.minutes-info')?.textContent ?? '').replace(/\s+/g, ' ').trim();

    it('mostra minutos usados, franquia e excedente no item de minutos', fakeAsync(() => {
        const calc = minutosCalc(1100, { franchiseMinutes: 1000, unlimitedMinutes: false });
        build(false, { ...detail, clients: [{ ...detail.clients[0], status: 'SIMULADO', calc }] });
        expect(minutosTexto()).toBe('1.100 min usados de 1.000 (+100 excedentes)');
        expect(fixture.nativeElement.querySelectorAll('.minutes-info').length).toBe(1);
    }));

    it('dentro da franquia nao mostra excedente', fakeAsync(() => {
        const calc = minutosCalc(833.3333, { franchiseMinutes: 1000, unlimitedMinutes: false });
        build(false, { ...detail, clients: [{ ...detail.clients[0], status: 'SIMULADO', calc }] });
        expect(minutosTexto()).toBe('833,33 min usados de 1.000');
    }));

    it('franquia ilimitada mostra so os minutos usados', fakeAsync(() => {
        const calc = minutosCalc(10000, { franchiseMinutes: 0, unlimitedMinutes: true });
        build(false, { ...detail, clients: [{ ...detail.clients[0], status: 'SIMULADO', calc }] });
        expect(minutosTexto()).toBe('10.000 min usados (ilimitado)');
    }));
});
