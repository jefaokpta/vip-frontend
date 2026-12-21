import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { AgentFormPage, AgentFormMode } from '@/ia/agent-form.page';
import { AgentService } from '@/ia/agent.service';
import { Agent } from '@/types/agent';

const LABELS: Agent = {
    id: 1,
    name: 'Classificador',
    description: null,
    prompt: 'classifique',
    outputType: 'LABELS',
    outputLabels: '["a","b"]',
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

const PROACTIVE: Agent = {
    ...LABELS,
    id: 5,
    name: 'Assuntos do dia',
    prompt: 'Quais os assuntos?',
    outputType: 'TEXT',
    outputLabels: null,
    kind: 'PROACTIVE',
    sourceAgentId: 1,
    scheduleHours: [8, 10],
    scheduleDays: [1, 2, 3, 4, 5]
};
const OTHER: Agent = { ...LABELS, id: 7, name: 'Sentimento' };

describe('AgentFormPage', () => {
    let fixture: ComponentFixture<AgentFormPage>;
    let page: AgentFormPage;
    let service: jasmine.SpyObj<AgentService>;
    let router: Router;

    async function setup(mode: AgentFormMode, id?: number, agent: Agent = LABELS) {
        service = jasmine.createSpyObj<AgentService>('AgentService', ['get', 'create', 'update', 'list']);
        service.get.and.resolveTo(agent);
        service.list.and.resolveTo([LABELS, PROACTIVE, OTHER]);
        await TestBed.configureTestingModule({
            imports: [AgentFormPage],
            providers: [
                provideNoopAnimations(),
                provideRouter([]),
                { provide: AgentService, useValue: service },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { data: { mode }, params: id ? { id: String(id) } : {} } }
                }
            ]
        }).compileComponents();
        router = TestBed.inject(Router);
        spyOn(router, 'navigate').and.resolveTo(true);
        fixture = TestBed.createComponent(AgentFormPage);
        page = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    it('novo: título "Novo agente" e Salvar inválido com nome ou prompt em branco', async () => {
        await setup('new');
        expect(text()).toContain('Novo agente');
        expect(page.form.invalid).toBeTrue();
        page.form.patchValue({ name: 'X', prompt: '   ' });
        expect(page.form.invalid).toBeTrue();
        page.form.patchValue({ prompt: 'faça' });
        expect(page.form.valid).toBeTrue();
    });

    it('novo: salvar chama create com TEXT e volta para a lista', async () => {
        await setup('new');
        service.create.and.resolveTo(LABELS);
        page.form.patchValue({ name: ' Novo ', prompt: 'faça' });
        await page.onSubmit();
        expect(service.create).toHaveBeenCalledWith({
            name: 'Novo',
            description: null,
            prompt: 'faça',
            outputType: 'TEXT',
            outputLabels: null,
            outputSchema: null,
            visibility: 'PRIVATE',
            active: true,
            kind: 'PER_CALL',
            sourceAgentId: null,
            scheduleHours: null,
            scheduleDays: null
        });
        expect(router.navigate).toHaveBeenCalledWith(['/ia/agents']);
    });

    it('editar: carrega o agente e salva preservando o tipo de saída', async () => {
        await setup('edit', 1);
        expect(service.get).toHaveBeenCalledWith(1);
        expect(page.form.value.name).toBe('Classificador');
        service.update.and.resolveTo(LABELS);
        page.form.patchValue({ name: 'Renomeado' });
        await page.onSubmit();
        expect(service.update).toHaveBeenCalledWith(
            1,
            jasmine.objectContaining({ name: 'Renomeado', outputType: 'LABELS', outputLabels: '["a","b"]' })
        );
        expect(router.navigate).toHaveBeenCalledWith(['/ia/agents']);
    });

    it('editar: erro ao salvar mostra mensagem e não navega', async () => {
        await setup('edit', 1);
        service.update.and.rejectWith(new Error('400'));
        await page.onSubmit();
        fixture.detectChanges();
        expect(text()).toContain('Erro ao salvar o agente');
        expect(router.navigate).not.toHaveBeenCalled();
    });

    it('visualizar: formulário desabilitado e sem botão Salvar', async () => {
        await setup('view', 1);
        expect(page.form.disabled).toBeTrue();
        expect(text()).not.toContain('Salvar');
    });

    it('agente inexistente volta para a lista', async () => {
        await setup('edit', 99);
        service.get.and.rejectWith(new Error('404'));
        await page.ngOnInit();
        expect(router.navigate).toHaveBeenCalledWith(['/ia/agents']);
    });

    it('novo proativo: exige origem, horas e dias e salva com PRIVATE e TEXT', async () => {
        await setup('new');
        service.create.and.resolveTo(PROACTIVE);
        page.form.patchValue({ name: 'Assuntos', prompt: 'Quais os assuntos?', kind: 'PROACTIVE' });
        expect(page.form.invalid).toBeTrue();
        page.form.patchValue({ sourceAgentId: 7, scheduleHours: [10, 8], scheduleDays: [1] });
        expect(page.form.valid).toBeTrue();
        await page.onSubmit();
        expect(service.create).toHaveBeenCalledWith(
            jasmine.objectContaining({
                kind: 'PROACTIVE',
                sourceAgentId: 7,
                scheduleHours: [8, 10],
                scheduleDays: [1],
                visibility: 'PRIVATE',
                outputType: 'TEXT'
            })
        );
    });

    it('proativo público exige origem pública ou da plataforma', async () => {
        await setup('new');
        const PUBLIC: Agent = { ...OTHER, id: 8, visibility: 'PUBLIC' };
        const PLATFORM: Agent = { ...OTHER, id: 9, platform: true };
        page.sourceOptions.set([OTHER, PUBLIC, PLATFORM]);
        service.create.and.resolveTo(PROACTIVE);
        page.form.patchValue({
            name: 'A',
            prompt: 'p',
            kind: 'PROACTIVE',
            visibility: 'PUBLIC',
            sourceAgentId: 7,
            scheduleHours: [8],
            scheduleDays: [1]
        });
        fixture.detectChanges();
        expect(text()).toContain('o agente de origem também precisa ser público');
        await page.onSubmit();
        expect(service.create).not.toHaveBeenCalled();
        page.form.patchValue({ sourceAgentId: 9 });
        expect(page.sourceNotShareable()).toBeFalse();
        page.form.patchValue({ sourceAgentId: 8 });
        await page.onSubmit();
        expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({ visibility: 'PUBLIC' }));
    });

    it('avisa quando a origem está desligada na empresa', async () => {
        await setup('new');
        page.form.patchValue({ kind: 'PROACTIVE', sourceAgentId: 7 });
        fixture.detectChanges();
        expect(text()).toContain('está desativado no automático');
        page.sourceOptions.set([{ ...OTHER, autoEnabled: true, autoDirection: 'BOTH' }]);
        fixture.detectChanges();
        expect(text()).not.toContain('está desativado no automático');
    });

    it('tipo só é escolhido na criação; na edição fica travado e a validação do proativo continua', async () => {
        await setup('new');
        expect(page.form.controls.kind.enabled).toBeTrue();
        TestBed.resetTestingModule();
        await setup('edit', 5, PROACTIVE);
        expect(page.form.controls.kind.disabled).toBeTrue();
        expect(page.form.valid).toBeTrue();
        service.update.and.resolveTo(PROACTIVE);
        await page.onSubmit();
        expect(service.update).toHaveBeenCalledWith(5, jasmine.objectContaining({ kind: 'PROACTIVE' }));
        page.form.patchValue({ scheduleHours: [] });
        expect(page.form.valid).toBeFalse();
    });

    it('agente fixo da plataforma trava visibilidade, ativo e origem, e salva os valores atuais', async () => {
        await setup('edit', 5, { ...PROACTIVE, platform: true, builtIn: true, visibility: 'PUBLIC' });
        const c = page.form.controls;
        expect([c.visibility.disabled, c.active.disabled, c.sourceAgentId.disabled]).toEqual([true, true, true]);
        expect(c.prompt.enabled).toBeTrue();
        expect(text()).toContain('Agente fixo da plataforma');
        service.update.and.resolveTo(PROACTIVE);
        page.sourceOptions.set([{ ...LABELS, visibility: 'PUBLIC' }]);
        page.form.patchValue({ prompt: 'novo' });
        await page.onSubmit();
        expect(service.update).toHaveBeenCalledWith(
            5,
            jasmine.objectContaining({ prompt: 'novo', visibility: 'PUBLIC', active: true, sourceAgentId: 1 })
        );
    });

    it('origem lista só agentes por chamada ativos, exceto o próprio', async () => {
        await setup('edit', 5, PROACTIVE);
        service.list.and.resolveTo([LABELS, PROACTIVE, OTHER, { ...OTHER, id: 9, active: false }]);
        await page.ngOnInit();
        expect(page.sourceOptions().map((a) => a.id)).toEqual([1, 7]);
    });

    it('proativo mostra visibilidade, origem, horas e dias', async () => {
        await setup('edit', 5, PROACTIVE);
        expect(text()).toContain('Visibilidade');
        expect(text()).toContain('Agente de origem');
        expect(text()).toContain('Horários');
        expect(text()).toContain('Dias da semana');
        expect(page.form.value.scheduleHours).toEqual([8, 10]);
    });

    it('horas oferecidas vão de 01h a 23h', async () => {
        await setup('new');
        expect(page.hourOptions.length).toBe(23);
        expect(page.hourOptions[0]).toEqual({ label: '01h', value: 1 });
        expect(page.hourOptions[22]).toEqual({ label: '23h', value: 23 });
    });
});
