import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { EmbeddingConfigComponent } from '@/ia/embedding-config.component';
import { PlatformService } from '@/ia/platform.service';
import { EmbeddingConfig } from '@/types/platform';

describe('EmbeddingConfigComponent', () => {
    let fixture: ComponentFixture<EmbeddingConfigComponent>;
    let component: EmbeddingConfigComponent;
    let service: jasmine.SpyObj<PlatformService>;

    const OFF: EmbeddingConfig = { model: null, dims: 768, bandHigh: 0.6, bandMedium: 0.45, bandLow: 0.35 };

    async function setup(config: EmbeddingConfig | Error = OFF) {
        service = jasmine.createSpyObj<PlatformService>('PlatformService', [
            'getEmbeddingConfig',
            'saveEmbeddingConfig'
        ]);
        if (config instanceof Error) service.getEmbeddingConfig.and.rejectWith(config);
        else service.getEmbeddingConfig.and.resolveTo(config);
        service.saveEmbeddingConfig.and.callFake(async ({ confirmModelChange, ...c }) => c);
        await TestBed.configureTestingModule({
            imports: [EmbeddingConfigComponent],
            providers: [provideNoopAnimations(), { provide: PlatformService, useValue: service }]
        }).compileComponents();
        fixture = TestBed.createComponent(EmbeddingConfigComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

    it('sem modelo mostra que a busca está desligada', async () => {
        await setup();
        expect(text()).toContain('Busca na conversa desligada');
        expect(component.form.getRawValue().model).toBe('');
    });

    it('ligar a busca salva o slug sem espaços e sem pedir confirmação', async () => {
        await setup();
        component.form.controls.model.setValue('  vendor/embed-1  ');
        await component.save();
        expect(service.saveEmbeddingConfig).toHaveBeenCalledWith({
            model: 'vendor/embed-1',
            dims: 768,
            bandHigh: 0.6,
            bandMedium: 0.45,
            bandLow: 0.35,
            confirmModelChange: false
        });
    });

    it('trocar o modelo exige marcar a confirmação, que é enviada', async () => {
        await setup({ ...OFF, model: 'vendor/a' });
        component.form.controls.model.setValue('vendor/b');
        fixture.detectChanges();
        expect(component.needsConfirmation()).toBeTrue();
        expect(text()).toContain('deixam de aparecer na busca');
        expect(component.canSave()).toBeFalse();
        component.form.controls.confirm.setValue(true);
        expect(component.canSave()).toBeTrue();
        await component.save();
        expect(service.saveEmbeddingConfig.calls.mostRecent().args[0].confirmModelChange).toBeTrue();
    });

    it('trocar as dimensões também exige confirmação; mudar só as faixas não', async () => {
        await setup({ ...OFF, model: 'vendor/a' });
        component.form.controls.dims.setValue(512);
        expect(component.needsConfirmation()).toBeTrue();
        component.form.controls.dims.setValue(768);
        component.form.controls.bandHigh.setValue(0.7);
        expect(component.needsConfirmation()).toBeFalse();
        expect(component.canSave()).toBeTrue();
    });

    it('apagar o modelo desliga a busca sem confirmação', async () => {
        await setup({ ...OFF, model: 'vendor/a' });
        component.form.controls.model.setValue('');
        expect(component.needsConfirmation()).toBeFalse();
        await component.save();
        expect(service.saveEmbeddingConfig.calls.mostRecent().args[0].model).toBeNull();
    });

    it('valida dimensões e a ordem das faixas', async () => {
        await setup();
        component.form.controls.dims.setValue(100);
        expect(component.canSave()).toBeFalse();
        component.form.controls.dims.setValue(768);
        component.form.controls.bandMedium.setValue(0.7);
        fixture.detectChanges();
        expect(component.canSave()).toBeFalse();
        expect(text()).toContain('Alta > Média > Baixa');
    });

    it('falha ao carregar bloqueia o Salvar', async () => {
        await setup(new Error('offline'));
        expect(component.canSave()).toBeFalse();
    });

    it('erro ao salvar mostra mensagem', async () => {
        await setup();
        component.form.controls.model.setValue('vendor/x');
        service.saveEmbeddingConfig.and.rejectWith(new Error('409'));
        await component.save();
        fixture.detectChanges();
        expect(text()).toContain('Erro ao salvar o modelo de embedding');
    });
});
