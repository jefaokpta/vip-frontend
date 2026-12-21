import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Confirmation, ConfirmationService, ConfirmEventType, MessageService } from 'primeng/api';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { By } from '@angular/platform-browser';
import { AgentsPage } from '@/ia/agents.page';
import { AgentService } from '@/ia/agent.service';
import { Agent } from '@/types/agent';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';

const OWN: Agent = {
    id: 1,
    name: 'Meu agente',
    description: null,
    prompt: 'p',
    outputType: 'TEXT',
    outputLabels: null,
    outputSchema: null,
    visibility: 'PRIVATE',
    version: 1,
    active: true,
    platform: false,
    builtIn: false,
    editable: true,
    autoEnabled: false,
    autoDirection: null,
    kind: 'PER_CALL',
    sourceAgentId: null,
    scheduleHours: [],
    scheduleDays: []
};
const FOREIGN: Agent = { ...OWN, id: 2, name: 'Agente alheio', visibility: 'PUBLIC', editable: false };
const INACTIVE: Agent = { ...OWN, id: 3, name: 'Inativo', active: false };

describe('AgentsPage', () => {
    let fixture: ComponentFixture<AgentsPage>;
    let page: AgentsPage;
    let service: jasmine.SpyObj<AgentService>;

    async function setup(agents: Agent[], roles: RoleEnum[] = [RoleEnum.ROLE_COMPANY_ADMIN]) {
        const userService = jasmine.createSpyObj<UserService>('UserService', ['getUser']);
        userService.getUser.and.returnValue({ roles } as never);
        service = jasmine.createSpyObj<AgentService>('AgentService', [
            'list',
            'create',
            'update',
            'delete',
            'enableAuto',
            'disableAuto',
            'copy'
        ]);
        service.list.and.resolveTo(agents);
        await TestBed.configureTestingModule({
            imports: [AgentsPage],
            providers: [
                provideNoopAnimations(),
                provideRouter([]),
                { provide: AgentService, useValue: service },
                { provide: UserService, useValue: userService }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(AgentsPage);
        page = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    const row = (id: number) => fixture.nativeElement.querySelector(`[data-agent-id="${id}"]`) as HTMLElement;
    const buttonLabels = (el: HTMLElement) =>
        Array.from(el.querySelectorAll('button')).map((b) => b.getAttribute('aria-label') ?? '');

    it('lista os agentes ao iniciar', async () => {
        await setup([OWN, FOREIGN]);
        expect(text()).toContain('Meu agente');
        expect(text()).toContain('Agente alheio');
    });

    it('separa Meus Agentes (próprios) de Agentes da Plataforma (plataforma e públicos de outras)', async () => {
        const platform: Agent = { ...OWN, id: 4, name: 'Da plataforma', platform: true, editable: false };
        await setup([FOREIGN, OWN, platform]);
        const sections = Array.from(fixture.nativeElement.querySelectorAll('[data-agent-section]')) as HTMLElement[];
        expect(sections.map((s) => s.getAttribute('data-agent-section'))).toEqual(['own', 'platform']);
        expect(sections[0].textContent).toContain('Meus Agentes');
        expect(sections[0].querySelector('[data-agent-id="1"]')).not.toBeNull();
        expect(sections[0].querySelector('[data-agent-id="2"]')).toBeNull();
        expect(sections[1].textContent).toContain('Agentes da Plataforma');
        expect(sections[1].querySelector('[data-agent-id="2"]')).not.toBeNull();
        expect(sections[1].querySelector('[data-agent-id="4"]')).not.toBeNull();
    });

    it('visibilidade aparece em selo com ícone, diferente para público e privado', async () => {
        await setup([{ ...OWN, visibility: 'PRIVATE' }, FOREIGN]);
        const tag = (id: number) => row(id).querySelector('[data-visibility]') as HTMLElement;
        expect(tag(1).textContent).toContain('Privado');
        expect(tag(1).querySelector('.pi-lock')).not.toBeNull();
        expect(tag(2).textContent).toContain('Público');
        expect(tag(2).querySelector('.pi-globe')).not.toBeNull();
    });

    it('busca filtra as duas tabelas por nome e descrição, sem diferenciar acento e maiúsculas', async () => {
        await setup([
            { ...OWN, name: 'Resumo', description: 'Análise da ligação' },
            { ...INACTIVE, name: 'Vendas' },
            FOREIGN
        ]);
        const input = fixture.nativeElement.querySelector('[data-agent-search]') as HTMLInputElement;
        const search = (value: string) => {
            input.value = value;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        };
        search(' LIGACAO ');
        expect([1, 2, 3].map((id) => row(id) !== null)).toEqual([true, false, false]);
        expect(text()).toContain('Nenhum agente encontrado.');
        search('alheio');
        expect([1, 2, 3].map((id) => row(id) !== null)).toEqual([false, true, false]);
        search('');
        expect([1, 2, 3].map((id) => row(id) !== null)).toEqual([true, true, true]);
    });

    it('ordena por visibilidade e por situação', async () => {
        await setup([
            { ...OWN, id: 1, visibility: 'PUBLIC', active: true },
            { ...OWN, id: 2, visibility: 'PRIVATE', active: true },
            { ...OWN, id: 3, visibility: 'PUBLIC', active: false }
        ]);
        const own = fixture.nativeElement.querySelector('[data-agent-section="own"]') as HTMLElement;
        const firstId = () => own.querySelector('[data-agent-id]')?.getAttribute('data-agent-id');
        const sortBy = (field: string) => {
            (own.querySelector(`th[data-sort="${field}"]`) as HTMLElement).click();
            fixture.detectChanges();
        };
        sortBy('visibility');
        expect(firstId()).toBe('2');
        sortBy('active');
        expect(firstId()).toBe('3');
        sortBy('active');
        expect(firstId()).not.toBe('3');
    });

    it('agente não editável mostra Visualizar e Copiar, sem Editar/Excluir', async () => {
        await setup([OWN, FOREIGN]);
        expect(buttonLabels(row(2))).toEqual(jasmine.arrayWithExactContents(['Visualizar', 'Copiar']));
        expect(buttonLabels(row(1))).toEqual(jasmine.arrayWithExactContents(['Editar', 'Excluir']));
    });

    it('escolher Entrada liga o automático só para chamadas de entrada', async () => {
        await setup([OWN]);
        service.enableAuto.and.resolveTo();
        await page.changeAuto(OWN, 'INBOUND');
        expect(service.enableAuto).toHaveBeenCalledWith(1, 'INBOUND');
        expect(page.agents()[0].autoDirection).toBe('INBOUND');
        expect(page.agents()[0].autoEnabled).toBeTrue();
    });

    it('escolher Desativado chama disableAuto', async () => {
        const on: Agent = { ...OWN, autoEnabled: true, autoDirection: 'BOTH' };
        await setup([on]);
        service.disableAuto.and.resolveTo();
        await page.changeAuto(on, null);
        expect(service.disableAuto).toHaveBeenCalledWith(1);
        expect(page.agents()[0].autoEnabled).toBeFalse();
        expect(page.agents()[0].autoDirection).toBeNull();
    });

    it('erro ao mudar o automático volta a direção anterior e mostra toast', async () => {
        const on: Agent = { ...OWN, autoEnabled: true, autoDirection: 'OUTBOUND' };
        await setup([on]);
        const toast = fixture.debugElement.injector.get(MessageService);
        spyOn(toast, 'add');
        service.enableAuto.and.rejectWith(new Error('403'));
        await page.changeAuto(on, 'INBOUND');
        expect(page.agents()[0].autoDirection).toBe('OUTBOUND');
        expect(toast.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error' }));
    });

    it('agente inativo desligado não permite ligar', async () => {
        await setup([INACTIVE]);
        expect(page.autoOptions(INACTIVE).map((o) => o.value)).toEqual([null]);
    });

    it('agente inativo com automático ligado só permite desligar', async () => {
        const on: Agent = { ...INACTIVE, autoEnabled: true, autoDirection: 'INBOUND' };
        await setup([on]);
        expect(page.autoOptions(on).map((o) => o.value)).toEqual([null, 'INBOUND']);
    });

    it('agente ativo oferece as quatro opções', async () => {
        await setup([OWN]);
        expect(page.autoOptions(OWN).map((o) => o.label)).toEqual(['Desativado', 'Entrada', 'Saída', 'Ambas']);
    });

    it('excluir confirmado chama delete e recarrega', async () => {
        await setup([OWN]);
        service.delete.and.resolveTo();
        await page.remove(OWN);
        expect(service.delete).toHaveBeenCalledWith(1);
        expect(service.list).toHaveBeenCalledTimes(2);
    });

    it('links de Novo, Editar e Visualizar apontam para as páginas do formulário', async () => {
        await setup([OWN, FOREIGN]);
        const hrefs = fixture.debugElement
            .queryAll(By.directive(RouterLink))
            .map((d) => d.injector.get(RouterLink).urlTree?.toString());
        expect(hrefs).toContain('/ia/agents/new');
        expect(hrefs).toContain('/ia/agents/edit/1');
        expect(hrefs).toContain('/ia/agents/view/2');
    });

    it('copiar chama copy e navega para a edição da cópia', async () => {
        await setup([FOREIGN]);
        const router = TestBed.inject(Router);
        spyOn(router, 'navigate').and.resolveTo(true);
        service.copy.and.resolveTo({ ...FOREIGN, id: 9, editable: true });
        await page.copy(FOREIGN);
        expect(service.copy).toHaveBeenCalledWith(FOREIGN);
        expect(router.navigate).toHaveBeenCalledWith(['/ia/agents/edit', 9]);
    });

    it('supervisor vê os agentes só para leitura', async () => {
        await setup(
            [{ ...OWN, autoEnabled: true, autoDirection: 'INBOUND' }, FOREIGN],
            [RoleEnum.ROLE_COMPANY_SUPERVISOR]
        );
        expect(text()).not.toContain('Novo agente');
        expect(buttonLabels(row(1))).toEqual(['Visualizar']);
        expect(buttonLabels(row(2))).toEqual(['Visualizar']);
        expect(row(1).querySelector('p-select')).toBeNull();
        expect(row(1).textContent).toContain('Entrada');
        expect(row(2).textContent).toContain('Desativado');
    });

    it('agente fixo da plataforma pode ser editado e copiado pelo suporte, mas não excluído', async () => {
        await setup([{ ...OWN, platform: true, builtIn: true }]);
        expect(buttonLabels(row(1))).toEqual(['Editar', 'Copiar']);
    });

    describe('proativo', () => {
        const SOURCE: Agent = { ...OWN, id: 1, name: 'Resumo', visibility: 'PUBLIC' };
        const PRO: Agent = {
            ...OWN,
            id: 9,
            name: 'Assuntos',
            kind: 'PROACTIVE',
            sourceAgentId: 1,
            scheduleHours: [8, 10],
            scheduleDays: [1, 2, 3, 4, 5],
            visibility: 'PUBLIC',
            editable: false
        };
        const autoOf = (id: number) => page.agents().find((a) => a.id === id)?.autoDirection;
        /** Liga o proativo e devolve a confirmação aberta. */
        async function turnOn(): Promise<Confirmation> {
            const confirm = spyOn(fixture.debugElement.injector.get(ConfirmationService), 'confirm').and.callThrough();
            await page.changeAuto(PRO, 'BOTH');
            return confirm.calls.mostRecent().args[0];
        }

        it('mostra horários, escolha Ativado/Desativado e oferece copiar', async () => {
            await setup([PRO]);
            expect(row(9).querySelector('p-select')).not.toBeNull();
            expect(page.autoOptions(PRO).map((o) => o.label)).toEqual(['Desativado', 'Ativado']);
            expect(row(9).textContent).toContain('08h, 10h');
            expect(row(9).textContent).toContain('Seg, Ter, Qua, Qui, Sex');
            expect(buttonLabels(row(9))).toEqual(['Visualizar', 'Copiar']);
        });

        it('supervisor vê Ativado ou Desativado em texto', async () => {
            await setup([{ ...PRO, autoEnabled: true, autoDirection: 'BOTH' }], [RoleEnum.ROLE_COMPANY_SUPERVISOR]);
            expect(row(9).querySelector('p-select')).toBeNull();
            expect(row(9).textContent).toContain('Ativado');
        });

        it('com a origem já ligada, liga sem perguntar', async () => {
            await setup([{ ...SOURCE, autoEnabled: true, autoDirection: 'INBOUND' }, PRO]);
            service.enableAuto.and.resolveTo();
            await page.changeAuto(PRO, 'BOTH');
            expect(service.enableAuto.calls.allArgs()).toEqual([[9, 'BOTH']]);
        });

        it('com a origem desligada, avisa e liga os dois', async () => {
            await setup([SOURCE, PRO]);
            service.enableAuto.and.resolveTo();
            const confirmation = await turnOn();
            expect(service.enableAuto).not.toHaveBeenCalled();
            expect(confirmation.message).toContain('Resumo');
            confirmation.accept!();
            await fixture.whenStable();
            expect(service.enableAuto.calls.allArgs()).toEqual([
                [1, 'BOTH'],
                [9, 'BOTH']
            ]);
            expect([autoOf(1), autoOf(9)]).toEqual(['BOTH', 'BOTH']);
        });

        it('com a origem desligada, pode ligar só o proativo', async () => {
            await setup([SOURCE, PRO]);
            service.enableAuto.and.resolveTo();
            (await turnOn()).reject!(ConfirmEventType.REJECT);
            await fixture.whenStable();
            expect(service.enableAuto.calls.allArgs()).toEqual([[9, 'BOTH']]);
            expect([autoOf(1), autoOf(9)]).toEqual([null, 'BOTH']);
        });

        it('fechar o aviso não liga nada', async () => {
            await setup([SOURCE, PRO]);
            (await turnOn()).reject!(ConfirmEventType.CANCEL);
            await fixture.whenStable();
            expect(service.enableAuto).not.toHaveBeenCalled();
            expect(autoOf(9)).toBeNull();
        });

        it('sem a origem disponível, mostra erro e não liga', async () => {
            await setup([PRO]);
            const toast = spyOn(fixture.debugElement.injector.get(MessageService), 'add');
            await page.changeAuto(PRO, 'BOTH');
            expect(service.enableAuto).not.toHaveBeenCalled();
            expect(autoOf(9)).toBeNull();
            expect(toast).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error' }));
        });
    });
});
