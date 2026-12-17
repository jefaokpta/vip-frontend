import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AgentService } from '@/ia/agent.service';
import { UserService } from '@/pages/users/user.service';
import { ProactiveResultsComponent, runLabel, todayInBrasilia } from '@/ia/proactive-results.component';
import { ProactiveLatest } from '@/types/agent';
import { RoleEnum } from '@/types/role-enum';
import { ModuleEnum } from '@/types/module-enum';
import { ServiceEnum } from '@/types/service-enum';

const TODAY = '2026-12-17';

const LATEST: ProactiveLatest = {
    agentId: 5,
    agentName: 'Assuntos do dia',
    latest: {
        runDate: TODAY,
        runHour: 10,
        status: 'DONE',
        resultText: '**Entrega** atrasada',
        sourceCount: 40,
        sourceTotal: 40,
        lastError: null
    },
    previousDay: {
        runDate: '2026-12-16',
        runHour: 18,
        status: 'DONE',
        resultText: 'Fechamento de ontem',
        sourceCount: 200,
        sourceTotal: 200,
        lastError: null
    }
};

describe('ProactiveResultsComponent', () => {
    let fixture: ComponentFixture<ProactiveResultsComponent>;
    let service: jasmine.SpyObj<AgentService>;

    async function setup(
        results: ProactiveLatest[],
        roles: RoleEnum[] = [RoleEnum.ROLE_COMPANY_SUPERVISOR],
        modules: ModuleEnum[] = [ModuleEnum.IA],
        services: ServiceEnum[] = [ServiceEnum.IA]
    ) {
        service = jasmine.createSpyObj<AgentService>('AgentService', ['proactiveLatest']);
        service.proactiveLatest.and.resolveTo(results);
        const user = jasmine.createSpyObj<UserService>('UserService', ['getUser', 'hasModule', 'hasService']);
        user.getUser.and.returnValue({ roles } as never);
        user.hasModule.and.callFake((m) => modules.includes(m));
        user.hasService.and.callFake((s) => services.includes(s));
        await TestBed.configureTestingModule({
            imports: [ProactiveResultsComponent],
            providers: [
                provideNoopAnimations(),
                { provide: AgentService, useValue: service },
                { provide: UserService, useValue: user }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(ProactiveResultsComponent);
        fixture.componentInstance.today = TODAY;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    const html = () => (fixture.nativeElement as HTMLElement).innerHTML;

    it('mostra o resultado de hoje em Markdown com hora e quantidade', async () => {
        await setup([LATEST]);
        expect(fixture.nativeElement.querySelector('p-card')).not.toBeNull();
        expect(text()).toContain('Agentes de IA');
        expect(text()).toContain('Assuntos do dia');
        expect(text()).toContain('hoje às 10h');
        expect(text()).toContain('40 respostas analisadas');
        expect(html()).toContain('<strong>Entrega</strong>');
    });

    it('link alterna para o fechamento do dia anterior e volta', async () => {
        await setup([LATEST]);
        const link = () => fixture.nativeElement.querySelector('[data-toggle-previous]') as HTMLButtonElement;
        expect(link().textContent).toContain('Ver fechamento de 16/12');
        link().click();
        fixture.detectChanges();
        expect(text()).toContain('Fechamento de ontem');
        expect(text()).toContain('16/12 às 18h');
        expect(link().textContent).toContain('Voltar para hoje');
        link().click();
        fixture.detectChanges();
        expect(text()).toContain('hoje às 10h');
    });

    it('execução antiga mostra a data e não tem link de dia anterior', async () => {
        await setup([{ ...LATEST, latest: { ...LATEST.previousDay! }, previousDay: null }]);
        expect(text()).toContain('16/12 às 18h');
        expect(fixture.nativeElement.querySelector('[data-toggle-previous]')).toBeNull();
    });

    it('sem respostas e falha mostram mensagens próprias', async () => {
        await setup([
            {
                ...LATEST,
                previousDay: null,
                latest: { ...LATEST.latest, resultText: null, sourceCount: 0, sourceTotal: 0 }
            },
            {
                ...LATEST,
                agentId: 6,
                agentName: 'Outro',
                previousDay: null,
                latest: { ...LATEST.latest, status: 'FAILED', resultText: null, lastError: 'Agente de origem inativo' }
            }
        ]);
        expect(text()).toContain('Sem respostas analisadas até 10h');
        expect(text()).toContain('Não foi possível gerar: Agente de origem inativo');
    });

    it('acima do limite avisa quantas foram consideradas', async () => {
        await setup([{ ...LATEST, latest: { ...LATEST.latest, sourceCount: 500, sourceTotal: 730 } }]);
        expect(text()).toContain('considerou 500 de 730 respostas');
    });

    it('não consulta nem mostra nada sem supervisor, módulo IA ou serviço IA', async () => {
        await setup([LATEST], [RoleEnum.ROLE_COMPANY_USER]);
        expect(service.proactiveLatest).not.toHaveBeenCalled();
        expect(text().trim()).toBe('');
        TestBed.resetTestingModule();
        await setup([LATEST], [RoleEnum.ROLE_COMPANY_SUPERVISOR], [ModuleEnum.PABX]);
        expect(service.proactiveLatest).not.toHaveBeenCalled();
        TestBed.resetTestingModule();
        await setup([LATEST], [RoleEnum.ROLE_COMPANY_SUPERVISOR], [ModuleEnum.IA], []);
        expect(service.proactiveLatest).not.toHaveBeenCalled();
    });

    it('falha ao consultar não mostra nada', async () => {
        await setup([]);
        expect(text().trim()).toBe('');
        expect(fixture.nativeElement.querySelector('p-card')).toBeNull();
    });

    it('helpers de data', () => {
        expect(todayInBrasilia(new Date('2026-12-17T02:30:00Z'))).toBe('2026-12-16');
        expect(runLabel({ ...LATEST.latest, runHour: 8 }, TODAY)).toBe('hoje às 08h');
        expect(runLabel(LATEST.previousDay!, TODAY)).toBe('16/12 às 18h');
    });
});
