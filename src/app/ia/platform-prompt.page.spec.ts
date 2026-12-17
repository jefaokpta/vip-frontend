import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { PlatformPromptPage } from '@/ia/platform-prompt.page';
import { PlatformService } from '@/ia/platform.service';

describe('PlatformPromptPage', () => {
    let fixture: ComponentFixture<PlatformPromptPage>;
    let page: PlatformPromptPage;
    let service: jasmine.SpyObj<PlatformService>;

    async function setup(loadError = false) {
        service = jasmine.createSpyObj<PlatformService>('PlatformService', [
            'getPrompt',
            'savePrompt',
            'getProactivePrompt',
            'saveProactivePrompt',
            'getSpeakersPrompt',
            'saveSpeakersPrompt'
        ]);
        if (loadError) service.getPrompt.and.rejectWith(new Error('timeout'));
        else service.getPrompt.and.resolveTo('Responda sempre em português do Brasil.');
        service.getProactivePrompt.and.resolveTo('Prompt proativo');
        service.getSpeakersPrompt.and.resolveTo('Identifique');
        await TestBed.configureTestingModule({
            imports: [PlatformPromptPage],
            providers: [provideNoopAnimations(), { provide: PlatformService, useValue: service }]
        }).compileComponents();
        fixture = TestBed.createComponent(PlatformPromptPage);
        page = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    it('carrega o system prompt atual e mostra a contagem', async () => {
        await setup();
        expect(page.perCall.content.value).toBe('Responda sempre em português do Brasil.');
        expect(text()).toContain('39 / 10000');
    });

    it('salvar envia o texto e mostra toast de sucesso', async () => {
        await setup();
        const toast = fixture.debugElement.injector.get(MessageService);
        spyOn(toast, 'add');
        service.savePrompt.and.resolveTo('novo');
        page.perCall.content.setValue('novo');
        await page.perCall.save();
        expect(service.savePrompt).toHaveBeenCalledWith('novo');
        expect(toast.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'success' }));
    });

    it('texto em branco é permitido', async () => {
        await setup();
        page.perCall.content.setValue('');
        expect(page.perCall.content.valid).toBeTrue();
    });

    it('acima de 10000 caracteres é inválido', async () => {
        await setup();
        page.perCall.content.setValue('a'.repeat(10_001));
        expect(page.perCall.content.invalid).toBeTrue();
    });

    it('erro ao salvar mostra mensagem e mantém o texto digitado', async () => {
        await setup();
        service.savePrompt.and.rejectWith(new Error('500'));
        page.perCall.content.setValue('meu texto');
        await page.perCall.save();
        fixture.detectChanges();
        expect(text()).toContain('Erro ao salvar o system prompt');
        expect(page.perCall.content.value).toBe('meu texto');
    });

    it('falha ao carregar bloqueia o Salvar para não apagar o prompt global', async () => {
        await setup(true);
        expect(page.perCall.canSave()).toBeFalse();
        await page.perCall.save();
        expect(service.savePrompt).not.toHaveBeenCalled();
    });

    it('prompt dos proativos carrega e salva separado', async () => {
        await setup();
        expect(page.proactive.content.value).toBe('Prompt proativo');
        expect(text()).toContain('System prompt dos agentes proativos');
        service.saveProactivePrompt.and.resolveTo('novo proativo');
        page.proactive.content.setValue('novo proativo');
        await page.proactive.save();
        expect(service.saveProactivePrompt).toHaveBeenCalledWith('novo proativo');
        expect(service.savePrompt).not.toHaveBeenCalled();
    });

    it('falha ao carregar só o prompt proativo bloqueia só o Salvar dele', async () => {
        await setup();
        service.getProactivePrompt.and.rejectWith(new Error('timeout'));
        await page.proactive.load();
        expect(page.proactive.canSave()).toBeFalse();
        expect(page.perCall.canSave()).toBeTrue();
    });

    it('prompt de identificação dos locutores carrega e salva separado', async () => {
        await setup();
        expect(page.speakers.content.value).toBe('Identifique');
        expect(text()).toContain('Prompt de identificação dos locutores');
        service.saveSpeakersPrompt.and.resolveTo('novo');
        page.speakers.content.setValue('novo');
        await page.speakers.save();
        expect(service.saveSpeakersPrompt).toHaveBeenCalledWith('novo');
    });
});
