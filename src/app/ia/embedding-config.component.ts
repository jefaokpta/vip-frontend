import { Component, OnInit, signal } from '@angular/core';
import {
    AbstractControl,
    FormControl,
    FormGroup,
    ReactiveFormsModule,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { Checkbox } from 'primeng/checkbox';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { PlatformService } from '@/ia/platform.service';
import { EmbeddingConfig } from '@/types/platform';

function bandsInOrder(group: AbstractControl): ValidationErrors | null {
    const { bandHigh, bandMedium, bandLow } = (group as FormGroup).getRawValue();
    return bandLow < bandMedium && bandMedium < bandHigh ? null : { bandOrder: true };
}

const band = () =>
    new FormControl<number>(0, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0.01), Validators.max(1)]
    });

/**
 * Modelo de embedding da busca na conversa (relatório de chamadas). Um só, sem reserva: trocar o modelo ou as dimensões
 * tira da busca as chamadas já processadas, por isso pede confirmação. Sem modelo, a busca fica desligada.
 */
@Component({
    selector: 'p-embedding-config',
    standalone: true,
    imports: [Button, Card, Checkbox, InputNumber, InputText, Message, ReactiveFormsModule],
    template: `
        <p-card styleClass="mt-4">
            <ng-template #title>
                <span class="font-semibold text-2xl">Modelo de embedding</span>
            </ng-template>

            <p-message [severity]="loadedModel() ? 'info' : 'warn'" styleClass="mb-4">
                @if (loadedModel()) {
                    Busca na conversa ligada com {{ loadedModel() }}. Só as chamadas transcritas depois de ligar entram
                    na busca.
                } @else {
                    Busca na conversa desligada. Informe o slug de um modelo de embedding do OpenRouter para ligar.
                }
            </p-message>

            <div class="flex flex-col gap-4" [formGroup]="form">
                <div class="flex flex-col md:flex-row gap-4">
                    <div class="flex-1">
                        <label for="embedding-model" class="block mb-2">Modelo</label>
                        <input
                            pInputText
                            id="embedding-model"
                            class="w-full"
                            maxlength="100"
                            placeholder="fornecedor/modelo (vazio = desligada)"
                            formControlName="model"
                        />
                    </div>
                    <div>
                        <label for="embedding-dims" class="block mb-2">Dimensões</label>
                        <p-inputnumber inputId="embedding-dims" formControlName="dims" [min]="256" [max]="1536" />
                    </div>
                </div>

                <div>
                    <span class="block mb-2">Nota mínima de cada faixa (0 a 1)</span>
                    <div class="flex flex-col md:flex-row gap-4">
                        @for (b of bands; track b.control) {
                            <div>
                                <label [for]="b.control" class="block mb-2">{{ b.label }}</label>
                                <p-inputnumber
                                    [inputId]="b.control"
                                    [formControlName]="b.control"
                                    mode="decimal"
                                    [minFractionDigits]="2"
                                    [maxFractionDigits]="3"
                                    [min]="0"
                                    [max]="1"
                                    locale="en-US"
                                />
                            </div>
                        }
                    </div>
                    <small class="text-gray-400 block mt-2">
                        Chamadas abaixo da nota da faixa Baixa não aparecem no resultado. Recalibre ao trocar de modelo.
                    </small>
                    @if (form.hasError('bandOrder')) {
                        <small class="text-red-500 block mt-1">As notas devem seguir Alta > Média > Baixa.</small>
                    }
                </div>

                @if (needsConfirmation()) {
                    <p-message severity="warn">
                        <div class="flex flex-col gap-2">
                            <span>
                                Trocar o modelo ou as dimensões não recria os embeddings: as chamadas já processadas
                                deixam de aparecer na busca.
                            </span>
                            <div class="flex items-center gap-2">
                                <p-checkbox inputId="embedding-confirm" formControlName="confirm" [binary]="true" />
                                <label for="embedding-confirm">Entendo e quero trocar</label>
                            </div>
                        </div>
                    </p-message>
                }
            </div>

            <div class="flex gap-2 mt-4">
                <p-button
                    label="Salvar modelo de embedding"
                    icon="pi pi-save"
                    [loading]="pending()"
                    [disabled]="!canSave()"
                    (onClick)="save()"
                />
            </div>
            @if (saved()) {
                <small class="text-green-500 block mt-2">Modelo de embedding salvo.</small>
            }
            @if (showError()) {
                <small class="text-red-500 block mt-2">Erro ao salvar o modelo de embedding</small>
            }
            @if (loadFailed()) {
                <small class="text-red-500 block mt-2">Não foi possível carregar o modelo de embedding.</small>
            }
        </p-card>
    `
})
export class EmbeddingConfigComponent implements OnInit {
    readonly bands = [
        { control: 'bandHigh', label: 'Alta' },
        { control: 'bandMedium', label: 'Média' },
        { control: 'bandLow', label: 'Baixa' }
    ] as const;

    readonly form = new FormGroup(
        {
            model: new FormControl('', { nonNullable: true }),
            dims: new FormControl(768, {
                nonNullable: true,
                validators: [Validators.required, Validators.min(256), Validators.max(1536)]
            }),
            bandHigh: band(),
            bandMedium: band(),
            bandLow: band(),
            confirm: new FormControl(false, { nonNullable: true })
        },
        { validators: [bandsInOrder] }
    );

    /** Configuração gravada; base para saber se a edição troca modelo ou dimensões. */
    private readonly loaded = signal<EmbeddingConfig | null>(null);
    readonly loadedModel = () => this.loaded()?.model ?? null;
    readonly loadFailed = signal(false);
    readonly pending = signal(false);
    readonly showError = signal(false);
    readonly saved = signal(false);

    constructor(private readonly platformService: PlatformService) {}

    async ngOnInit() {
        try {
            this.apply(await this.platformService.getEmbeddingConfig());
        } catch {
            this.loadFailed.set(true);
        }
    }

    /** Só com a busca já ligada: trocar modelo ou dimensões. Ligar ou desligar não pede confirmação. */
    needsConfirmation(): boolean {
        const current = this.loaded();
        const { model, dims } = this.form.getRawValue();
        const next = model.trim();
        return !!current?.model && next !== '' && (next !== current.model || dims !== current.dims);
    }

    canSave(): boolean {
        return (
            this.loaded() !== null &&
            !this.pending() &&
            this.form.valid &&
            (!this.needsConfirmation() || this.form.controls.confirm.value)
        );
    }

    async save() {
        if (!this.canSave()) return;
        this.pending.set(true);
        this.showError.set(false);
        this.saved.set(false);
        const { model, dims, bandHigh, bandMedium, bandLow } = this.form.getRawValue();
        try {
            const result = await this.platformService.saveEmbeddingConfig({
                model: model.trim() || null,
                dims,
                bandHigh,
                bandMedium,
                bandLow,
                confirmModelChange: this.needsConfirmation()
            });
            this.apply(result);
            this.saved.set(true);
        } catch {
            this.showError.set(true);
        } finally {
            this.pending.set(false);
        }
    }

    private apply(config: EmbeddingConfig) {
        this.loaded.set(config);
        this.form.setValue({
            model: config.model ?? '',
            dims: config.dims,
            bandHigh: config.bandHigh,
            bandMedium: config.bandMedium,
            bandLow: config.bandLow,
            confirm: false
        });
    }
}
