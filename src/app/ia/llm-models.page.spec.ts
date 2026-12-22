import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { LlmModelsPage } from '@/ia/llm-models.page';
import { PlatformService } from '@/ia/platform.service';
import { LlmModel } from '@/types/platform';

const MODELS: LlmModel[] = [
    { model: 'meta/muse-ember-1.1', priority: 1, active: true },
    { model: 'deepseek/deepseek-v4.1-flash', priority: 2, active: true }
];

describe('LlmModelsPage', () => {
    let fixture: ComponentFixture<LlmModelsPage>;
    let page: LlmModelsPage;
    let service: jasmine.SpyObj<PlatformService>;

    async function setup(models: LlmModel[] | Error = MODELS) {
        service = jasmine.createSpyObj<PlatformService>('PlatformService', [
            'listModels',
            'saveModels',
            'getPriceLimit',
            'savePriceLimit',
            'getEmbeddingConfig',
            'saveEmbeddingConfig'
        ]);
        service.getEmbeddingConfig.and.resolveTo({
            model: null,
            dims: 768,
            bandHigh: 0.6,
            bandMedium: 0.45,
            bandLow: 0.35
        });
        if (models instanceof Error) service.listModels.and.rejectWith(models);
        else service.listModels.and.resolveTo(models);
        service.getPriceLimit.and.resolveTo({ maxPromptPrice: 0.15, maxCompletionPrice: 0.4 });
        service.savePriceLimit.and.callFake(async (l) => l);
        await TestBed.configureTestingModule({
            imports: [LlmModelsPage],
            providers: [provideNoopAnimations(), { provide: PlatformService, useValue: service }]
        }).compileComponents();
        fixture = TestBed.createComponent(LlmModelsPage);
        page = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const values = () => page.models.controls.map((c) => c.value);
    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    it('carrega os modelos na ordem de prioridade', async () => {
        await setup([MODELS[1], MODELS[0]].map((m, i) => ({ ...m, priority: 2 - i })));
        expect(values()).toEqual(['meta/muse-ember-1.1', 'deepseek/deepseek-v4.1-flash']);
    });

    it('lista vazia no banco começa com uma linha em branco', async () => {
        await setup([]);
        expect(values()).toEqual(['']);
        expect(page.models.invalid).toBeTrue();
    });

    it('mover para cima troca a ordem', async () => {
        await setup();
        page.move(1, -1);
        expect(values()).toEqual(['deepseek/deepseek-v4.1-flash', 'meta/muse-ember-1.1']);
    });

    it('adicionar é limitado a 3 modelos', async () => {
        await setup();
        page.add();
        expect(page.models.length).toBe(3);
        expect(page.canAdd()).toBeFalse();
        page.add();
        expect(page.models.length).toBe(3);
    });

    it('não remove a última linha', async () => {
        await setup([MODELS[0]]);
        page.remove(0);
        expect(page.models.length).toBe(1);
    });

    it('duplicado com espaços invalida a lista', async () => {
        await setup();
        page.models.at(1).setValue(' meta/muse-ember-1.1 ');
        expect(page.models.invalid).toBeTrue();
        fixture.detectChanges();
        expect(text()).toContain('Modelos repetidos');
    });

    it('salvar envia os slugs sem espaços na ordem da tela', async () => {
        await setup();
        service.saveModels.and.resolveTo(MODELS);
        page.models.at(0).setValue('  meta/muse-ember-1.1 ');
        page.move(0, 1);
        await page.save();
        expect(service.saveModels).toHaveBeenCalledWith(['deepseek/deepseek-v4.1-flash', 'meta/muse-ember-1.1']);
    });

    it('erro ao salvar mostra mensagem e mantém a lista', async () => {
        await setup();
        service.saveModels.and.rejectWith(new Error('400'));
        await page.save();
        fixture.detectChanges();
        expect(text()).toContain('Erro ao salvar os modelos');
        expect(values().length).toBe(2);
    });

    it('falha ao carregar bloqueia o Salvar para não substituir a lista', async () => {
        await setup(new Error('timeout'));
        page.models.at(0).setValue('um/modelo');
        expect(page.canSave()).toBeFalse();
        await page.save();
        expect(service.saveModels).not.toHaveBeenCalled();
    });

    it('antes de carregar o Salvar fica bloqueado', () => {
        service = jasmine.createSpyObj<PlatformService>('PlatformService', [
            'listModels',
            'saveModels',
            'getPriceLimit',
            'savePriceLimit',
            'getEmbeddingConfig'
        ]);
        service.listModels.and.returnValue(new Promise(() => undefined));
        service.getPriceLimit.and.returnValue(new Promise(() => undefined));
        service.getEmbeddingConfig.and.returnValue(new Promise(() => undefined));
        TestBed.configureTestingModule({
            imports: [LlmModelsPage],
            providers: [provideNoopAnimations(), { provide: PlatformService, useValue: service }]
        });
        const f = TestBed.createComponent(LlmModelsPage);
        f.detectChanges();
        expect(f.componentInstance.canSave()).toBeFalse();
    });

    it('carrega o teto de preço de entrada e saída', async () => {
        await setup();
        expect(page.priceLimit.value).toEqual({ maxPromptPrice: 0.15, maxCompletionPrice: 0.4 });
    });

    it('salvar envia modelos e teto de preço', async () => {
        await setup();
        service.saveModels.and.resolveTo(MODELS);
        page.priceLimit.setValue({ maxPromptPrice: 0.1, maxCompletionPrice: 0.35 });
        await page.save();
        expect(service.saveModels).toHaveBeenCalled();
        expect(service.savePriceLimit).toHaveBeenCalledWith({ maxPromptPrice: 0.1, maxCompletionPrice: 0.35 });
    });

    it('teto vazio é permitido e negativo é inválido', async () => {
        await setup();
        page.priceLimit.setValue({ maxPromptPrice: null, maxCompletionPrice: null });
        expect(page.priceLimit.valid).toBeTrue();
        page.priceLimit.controls.maxPromptPrice.setValue(-1);
        expect(page.canSave()).toBeFalse();
    });

    it('falha ao carregar o teto bloqueia o Salvar', async () => {
        await setup();
        service.getPriceLimit.and.rejectWith(new Error('x'));
        page.loadFailed.set(false);
        await page.ngOnInit();
        expect(page.canSave()).toBeFalse();
    });
});
