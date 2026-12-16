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
    editable: true,
    autoEnabled: false,
    autoDirection: null
};

describe('AgentFormPage', () => {
    let fixture: ComponentFixture<AgentFormPage>;
    let page: AgentFormPage;
    let service: jasmine.SpyObj<AgentService>;
    let router: Router;

    async function setup(mode: AgentFormMode, id?: number) {
        service = jasmine.createSpyObj<AgentService>('AgentService', ['get', 'create', 'update']);
        service.get.and.resolveTo(LABELS);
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
            active: true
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
});
