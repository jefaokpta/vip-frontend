import { Component, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { Message } from 'primeng/message';
import { Textarea } from 'primeng/textarea';
import { Toast } from 'primeng/toast';
import { PlatformService } from '@/ia/platform.service';

export const MAX_PROMPT_LENGTH = 10_000;

/** System prompt global, enviado antes da transcrição em todos os agentes de todas as empresas. */
@Component({
    selector: 'p-platform-prompt-page',
    standalone: true,
    providers: [MessageService],
    imports: [Button, Card, Message, ReactiveFormsModule, Textarea, Toast],
    template: `
        <p-card>
            <ng-template #title>
                <span class="font-semibold text-2xl">System Prompt da plataforma</span>
            </ng-template>

            <p-message severity="info" styleClass="mb-4">
                Este texto vai antes da transcrição em todos os agentes de todas as empresas, e as empresas não o veem.
                Em branco, ele deixa de ser enviado.
            </p-message>

            <label for="platform-prompt" class="block mb-2">Prompt</label>
            <textarea
                id="platform-prompt"
                pTextarea
                class="w-full"
                rows="10"
                [formControl]="content"
                [attr.maxlength]="max"
            ></textarea>
            <div class="flex justify-between items-center mt-2">
                <small [class.text-red-500]="content.invalid" class="text-gray-400">
                    {{ content.value.length }} / {{ max }}
                </small>
                @if (showError()) {
                    <small class="text-red-500">Erro ao salvar o system prompt</small>
                }
            </div>

            <div class="flex mt-4">
                <p-button
                    label="Salvar"
                    icon="pi pi-save"
                    [loading]="pending()"
                    [disabled]="!canSave()"
                    (onClick)="save()"
                />
            </div>
        </p-card>
        <p-toast />
    `
})
export class PlatformPromptPage implements OnInit {
    readonly max = MAX_PROMPT_LENGTH;
    readonly content = new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(MAX_PROMPT_LENGTH)]
    });
    readonly loading = signal(true);
    readonly pending = signal(false);
    readonly showError = signal(false);
    /** Sem carregar o texto atual, salvar gravaria vazio e desligaria o prefixo para todas as empresas. */
    readonly loadFailed = signal(false);

    constructor(
        private readonly platformService: PlatformService,
        private readonly messageService: MessageService
    ) {}

    async ngOnInit() {
        try {
            this.content.setValue(await this.platformService.getPrompt());
        } catch {
            this.loadFailed.set(true);
            this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar.' });
        } finally {
            this.loading.set(false);
        }
    }

    canSave(): boolean {
        return !this.loading() && !this.loadFailed() && !this.pending() && this.content.valid;
    }

    async save() {
        if (!this.canSave()) return;
        this.pending.set(true);
        this.showError.set(false);
        try {
            this.content.setValue(await this.platformService.savePrompt(this.content.value));
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'System prompt salvo.' });
        } catch {
            this.showError.set(true);
        } finally {
            this.pending.set(false);
        }
    }
}
