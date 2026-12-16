import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { AgentsPage } from '@/ia/agents.page';
import { AgentService } from '@/ia/agent.service';
import { Agent } from '@/types/agent';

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
    editable: true,
    autoEnabled: false
};
const FOREIGN: Agent = { ...OWN, id: 2, name: 'Agente alheio', visibility: 'PUBLIC', editable: false };
const INACTIVE: Agent = { ...OWN, id: 3, name: 'Inativo', active: false };

describe('AgentsPage', () => {
    let fixture: ComponentFixture<AgentsPage>;
    let page: AgentsPage;
    let service: jasmine.SpyObj<AgentService>;

    async function setup(agents: Agent[]) {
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
            providers: [provideNoopAnimations(), { provide: AgentService, useValue: service }]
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

    it('agente não editável mostra Visualizar e Copiar, sem Editar/Excluir', async () => {
        await setup([OWN, FOREIGN]);
        expect(buttonLabels(row(2))).toEqual(jasmine.arrayWithExactContents(['Visualizar', 'Copiar']));
        expect(buttonLabels(row(1))).toEqual(jasmine.arrayWithExactContents(['Editar', 'Excluir']));
    });

    it('Salvar desabilitado com nome ou prompt em branco', async () => {
        await setup([]);
        page.openNew();
        expect(page.canSave()).toBeFalse();
        page.form.name = 'X';
        page.form.prompt = '   ';
        expect(page.canSave()).toBeFalse();
        page.form.prompt = 'faça';
        expect(page.canSave()).toBeTrue();
    });

    it('visualizar abre em modo leitura e não permite salvar', async () => {
        await setup([FOREIGN]);
        page.openView(FOREIGN);
        expect(page.readOnly()).toBeTrue();
        expect(page.canSave()).toBeFalse();
    });

    it('salvar novo chama create com outputType TEXT', async () => {
        await setup([]);
        service.create.and.resolveTo(OWN);
        page.openNew();
        page.form.name = ' Novo ';
        page.form.prompt = 'faça';
        await page.save();
        expect(service.create).toHaveBeenCalledWith({
            name: 'Novo',
            description: null,
            prompt: 'faça',
            outputType: 'TEXT',
            outputLabels: null,
            outputSchema: null,
            visibility: 'PRIVATE',
            active: true
        });
        expect(page.dialogVisible()).toBeFalse();
    });

    it('salvar edição chama update com o id', async () => {
        await setup([OWN]);
        service.update.and.resolveTo(OWN);
        page.openEdit(OWN);
        await page.save();
        expect(service.update).toHaveBeenCalledWith(1, jasmine.objectContaining({ name: 'Meu agente' }));
    });

    it('toggle automático chama enableAuto', async () => {
        await setup([OWN]);
        service.enableAuto.and.resolveTo();
        await page.toggleAuto(OWN, true);
        expect(service.enableAuto).toHaveBeenCalledWith(1);
        expect(page.agents()[0].autoEnabled).toBeTrue();
    });

    it('toggle automático em erro reverte e mostra toast', async () => {
        await setup([OWN]);
        const toast = fixture.debugElement.injector.get(MessageService);
        spyOn(toast, 'add');
        service.enableAuto.and.rejectWith(new Error('403'));
        await page.toggleAuto(OWN, true);
        expect(page.agents()[0].autoEnabled).toBeFalse();
        expect(toast.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error' }));
    });

    it('toggle desabilitado para agente inativo', async () => {
        await setup([INACTIVE]);
        await fixture.whenStable();
        fixture.detectChanges();
        const toggle = row(3).querySelector('p-toggleswitch input') as HTMLInputElement;
        expect(toggle.disabled).toBeTrue();
    });

    it('copiar chama copy e abre a edição da cópia', async () => {
        await setup([FOREIGN]);
        const copy = {
            ...FOREIGN,
            id: 9,
            name: 'Cópia de Agente alheio',
            editable: true,
            visibility: 'PRIVATE' as const
        };
        service.copy.and.resolveTo(copy);
        service.list.and.resolveTo([FOREIGN, copy]);
        await page.copy(FOREIGN);
        expect(service.copy).toHaveBeenCalledWith(FOREIGN);
        expect(page.dialogVisible()).toBeTrue();
        expect(page.readOnly()).toBeFalse();
        expect(page.editingId()).toBe(9);
    });

    it('excluir confirmado chama delete e recarrega', async () => {
        await setup([OWN]);
        service.delete.and.resolveTo();
        await page.remove(OWN);
        expect(service.delete).toHaveBeenCalledWith(1);
        expect(service.list).toHaveBeenCalledTimes(2);
    });

    it('editar agente LABELS preserva outputType, outputLabels e outputSchema', async () => {
        const labels: Agent = { ...OWN, outputType: 'LABELS', outputLabels: '["a","b"]', outputSchema: null };
        await setup([labels]);
        service.update.and.resolveTo(labels);
        page.openEdit(labels);
        page.form.name = 'Renomeado';
        await page.save();
        expect(service.update).toHaveBeenCalledWith(
            1,
            jasmine.objectContaining({
                name: 'Renomeado',
                outputType: 'LABELS',
                outputLabels: '["a","b"]',
                outputSchema: null
            })
        );
    });

    it('agente inativo com automático ligado permite desligar', async () => {
        await setup([{ ...INACTIVE, autoEnabled: true }]);
        await fixture.whenStable();
        fixture.detectChanges();
        const toggle = row(3).querySelector('p-toggleswitch input') as HTMLInputElement;
        expect(toggle.disabled).toBeFalse();
    });
});
