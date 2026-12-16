import { Component, OnInit, signal } from '@angular/core';
import { AbstractControl, FormArray, FormControl, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Toast } from 'primeng/toast';
import { Tooltip } from 'primeng/tooltip';
import { PlatformService } from '@/ia/platform.service';

export const MAX_MODELS = 3;

function notBlank(control: AbstractControl): ValidationErrors | null {
    return String(control.value ?? '').trim() === '' ? { required: true } : null;
}

function noDuplicates(array: AbstractControl): ValidationErrors | null {
    const slugs = (array as FormArray<FormControl<string>>).controls.map((c) => c.value.trim()).filter(Boolean);
    return new Set(slugs).size !== slugs.length ? { duplicate: true } : null;
}

/** Modelos LLM globais (OpenRouter) em ordem de prioridade: o 1º é tentado primeiro, os outros são reserva. */
@Component({
    selector: 'p-llm-models-page',
    standalone: true,
    providers: [MessageService],
    imports: [Button, Card, InputText, Message, ReactiveFormsModule, Toast, Tooltip],
    template: `
        <p-card>
            <ng-template #title>
                <span class="font-semibold text-2xl">Modelos LLM</span>
            </ng-template>

            <p-message severity="info" styleClass="mb-4">
                Slugs do OpenRouter em ordem de prioridade. O 1º é tentado primeiro; se falhar, o próximo é usado. As
                empresas não veem esta lista.
            </p-message>

            <div class="flex flex-col gap-3">
                @for (control of models.controls; track control; let i = $index) {
                    <div class="flex items-center gap-2" [attr.data-row]="i">
                        <span class="w-6 text-right font-semibold">{{ i + 1 }}º</span>
                        <input
                            pInputText
                            class="flex-1"
                            maxlength="100"
                            placeholder="fornecedor/modelo"
                            [formControl]="control"
                        />
                        <p-button
                            icon="pi pi-arrow-up"
                            ariaLabel="Subir"
                            [text]="true"
                            [disabled]="i === 0"
                            (onClick)="move(i, -1)"
                        />
                        <p-button
                            icon="pi pi-arrow-down"
                            ariaLabel="Descer"
                            [text]="true"
                            [disabled]="i === models.length - 1"
                            (onClick)="move(i, 1)"
                        />
                        <p-button
                            icon="pi pi-trash"
                            ariaLabel="Remover"
                            severity="danger"
                            [text]="true"
                            [disabled]="models.length === 1"
                            (onClick)="remove(i)"
                        />
                    </div>
                }
            </div>

            @if (models.hasError('duplicate')) {
                <small class="text-red-500 block mt-2">Modelos repetidos na lista.</small>
            }

            <div class="flex gap-2 mt-4">
                <p-button
                    label="Adicionar modelo"
                    icon="pi pi-plus"
                    severity="secondary"
                    [outlined]="true"
                    [disabled]="!canAdd()"
                    (onClick)="add()"
                />
                <p-button
                    label="Salvar"
                    icon="pi pi-save"
                    [loading]="pending()"
                    [disabled]="!canSave()"
                    (onClick)="save()"
                />
            </div>
            @if (showError()) {
                <small class="text-red-500 block mt-2">Erro ao salvar os modelos</small>
            }
        </p-card>
        <p-toast />
    `
})
export class LlmModelsPage implements OnInit {
    readonly models = new FormArray<FormControl<string>>([], { validators: [noDuplicates] });
    readonly pending = signal(false);
    readonly showError = signal(false);
    readonly loading = signal(true);
    /** Sem a lista atual, salvar substituiria os modelos da plataforma pelo que foi digitado. */
    readonly loadFailed = signal(false);

    constructor(
        private readonly platformService: PlatformService,
        private readonly messageService: MessageService
    ) {}

    async ngOnInit() {
        try {
            const list = await this.platformService.listModels();
            this.setModels([...list].sort((a, b) => a.priority - b.priority).map((m) => m.model));
        } catch {
            this.loadFailed.set(true);
            this.setModels([]);
            this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar.' });
        } finally {
            this.loading.set(false);
        }
    }

    canSave(): boolean {
        return !this.loading() && !this.loadFailed() && !this.pending() && this.models.length > 0 && this.models.valid;
    }

    canAdd(): boolean {
        return this.models.length < MAX_MODELS;
    }

    add() {
        if (this.canAdd()) this.models.push(this.control(''));
    }

    remove(index: number) {
        if (this.models.length > 1) this.models.removeAt(index);
    }

    /** Troca a linha `index` com a vizinha (`direction` -1 sobe, 1 desce). */
    move(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (target < 0 || target >= this.models.length) return;
        const control = this.models.at(index);
        this.models.removeAt(index);
        this.models.insert(target, control);
    }

    async save() {
        if (!this.canSave()) return;
        this.pending.set(true);
        this.showError.set(false);
        try {
            const saved = await this.platformService.saveModels(this.models.controls.map((c) => c.value.trim()));
            this.setModels(saved.map((m) => m.model));
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Modelos salvos.' });
        } catch {
            this.showError.set(true);
        } finally {
            this.pending.set(false);
        }
    }

    private setModels(slugs: string[]) {
        this.models.clear();
        (slugs.length ? slugs : ['']).forEach((s) => this.models.push(this.control(s)));
    }

    private control(value: string): FormControl<string> {
        return new FormControl(value, { nonNullable: true, validators: [notBlank] });
    }
}
