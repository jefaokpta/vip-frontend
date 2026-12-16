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
        service = jasmine.createSpyObj<PlatformService>('PlatformService', ['getPrompt', 'savePrompt']);
        if (loadError) service.getPrompt.and.rejectWith(new Error('timeout'));
        else service.getPrompt.and.resolveTo('Responda sempre em português do Brasil.');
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
        expect(page.content.value).toBe('Responda sempre em português do Brasil.');
        expect(text()).toContain('39 / 10000');
    });

    it('salvar envia o texto e mostra toast de sucesso', async () => {
        await setup();
        const toast = fixture.debugElement.injector.get(MessageService);
        spyOn(toast, 'add');
        service.savePrompt.and.resolveTo('novo');
        page.content.setValue('novo');
        await page.save();
        expect(service.savePrompt).toHaveBeenCalledWith('novo');
        expect(toast.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'success' }));
    });

    it('texto em branco é permitido', async () => {
        await setup();
        page.content.setValue('');
        expect(page.content.valid).toBeTrue();
    });

    it('acima de 10000 caracteres é inválido', async () => {
        await setup();
        page.content.setValue('a'.repeat(10_001));
        expect(page.content.invalid).toBeTrue();
    });

    it('erro ao salvar mostra mensagem e mantém o texto digitado', async () => {
        await setup();
        service.savePrompt.and.rejectWith(new Error('500'));
        page.content.setValue('meu texto');
        await page.save();
        fixture.detectChanges();
        expect(text()).toContain('Erro ao salvar o system prompt');
        expect(page.content.value).toBe('meu texto');
    });

    it('falha ao carregar bloqueia o Salvar para não apagar o prompt global', async () => {
        await setup(true);
        expect(page.canSave()).toBeFalse();
        await page.save();
        expect(service.savePrompt).not.toHaveBeenCalled();
    });
});
