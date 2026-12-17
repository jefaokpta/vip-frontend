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

/** Estado de edição de um system prompt (carregar, validar, salvar). */
export class PromptEditor {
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
        readonly id: string,
        readonly title: string,
        readonly hint: string,
        private readonly fetch: () => Promise<string>,
        private readonly persist: (content: string) => Promise<string>,
        private readonly messageService: MessageService
    ) {}

    async load() {
        this.loading.set(true);
        this.loadFailed.set(false);
        try {
            this.content.setValue(await this.fetch());
        } catch {
            this.loadFailed.set(true);
            this.messageService.add({
                severity: 'error',
                summary: 'Erro',
                detail: `Não foi possível carregar: ${this.title}.`
            });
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
            this.content.setValue(await this.persist(this.content.value));
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: `${this.title} salvo.` });
        } catch {
            this.showError.set(true);
        } finally {
            this.pending.set(false);
        }
    }
}

/** System prompts globais: o dos agentes por chamada (antes da transcrição) e o dos proativos (antes das respostas). */
@Component({
    selector: 'p-platform-prompt-page',
    standalone: true,
    providers: [MessageService],
    imports: [Button, Card, Message, ReactiveFormsModule, Textarea, Toast],
    template: `
        @for (editor of editors; track editor.id) {
            <p-card styleClass="mb-6">
                <ng-template #title>
                    <span class="font-semibold text-2xl">{{ editor.title }}</span>
                </ng-template>

                <p-message severity="info" styleClass="mb-4">{{ editor.hint }}</p-message>

                <label [for]="editor.id" class="block mb-2">Prompt</label>
                <textarea
                    [id]="editor.id"
                    pTextarea
                    class="w-full"
                    rows="10"
                    [formControl]="editor.content"
                    [attr.maxlength]="max"
                ></textarea>
                <div class="flex justify-between items-center mt-2">
                    <small [class.text-red-500]="editor.content.invalid" class="text-gray-400">
                        {{ editor.content.value.length }} / {{ max }}
                    </small>
                    @if (editor.showError()) {
                        <small class="text-red-500">Erro ao salvar o system prompt</small>
                    }
                </div>

                <div class="flex mt-4">
                    <p-button
                        label="Salvar"
                        icon="pi pi-save"
                        [loading]="editor.pending()"
                        [disabled]="!editor.canSave()"
                        (onClick)="editor.save()"
                    />
                </div>
            </p-card>
        }
        <p-toast />
    `
})
export class PlatformPromptPage implements OnInit {
    readonly max = MAX_PROMPT_LENGTH;
    readonly perCall: PromptEditor;
    readonly proactive: PromptEditor;
    readonly speakers: PromptEditor;
    readonly editors: PromptEditor[];

    constructor(platformService: PlatformService, messageService: MessageService) {
        this.perCall = new PromptEditor(
            'platform-prompt',
            'System Prompt da plataforma',
            'Este texto vai antes da transcrição em todos os agentes por chamada de todas as empresas, e as empresas não o veem. Em branco, ele deixa de ser enviado.',
            () => platformService.getPrompt(),
            (c) => platformService.savePrompt(c),
            messageService
        );
        this.proactive = new PromptEditor(
            'proactive-prompt',
            'System prompt dos agentes proativos',
            'Este texto vai antes das respostas do agente de origem em todos os agentes proativos. Em branco, ele deixa de ser enviado.',
            () => platformService.getProactivePrompt(),
            (c) => platformService.saveProactivePrompt(c),
            messageService
        );
        this.speakers = new PromptEditor(
            'speakers-prompt',
            'Prompt de identificação dos locutores',
            'Roda uma vez por gravação, antes dos agentes por chamada, para trocar "Pessoa A" pelo nome. Deve pedir a resposta em JSON no formato {"0": "Nome", "1": null}. Em branco, a identificação fica desligada.',
            () => platformService.getSpeakersPrompt(),
            (c) => platformService.saveSpeakersPrompt(c),
            messageService
        );
        this.editors = [this.perCall, this.proactive, this.speakers];
    }

    async ngOnInit() {
        await Promise.all(this.editors.map((e) => e.load()));
    }
}
