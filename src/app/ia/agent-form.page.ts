import { Component, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { AgentService } from '@/ia/agent.service';
import { Agent, AgentRequest, AgentVisibility } from '@/types/agent';

export type AgentFormMode = 'new' | 'edit' | 'view';

const LIST_ROUTE = ['/ia/agents'];

function notBlank(control: AbstractControl): ValidationErrors | null {
    return String(control.value ?? '').trim() === '' ? { required: true } : null;
}

/** Criação, edição e visualização (só leitura) de um agente de IA. O modo vem de `data.mode` da rota. */
@Component({
    selector: 'p-agent-form-page',
    standalone: true,
    imports: [Button, Card, InputText, ReactiveFormsModule, RouterLink, Select, Textarea, ToggleSwitch],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex justify-between">
                    <span class="font-semibold text-2xl">{{ pageTitle() }}</span>
                    <p-button
                        type="button"
                        label="Voltar"
                        icon="pi pi-arrow-left"
                        routerLink="/ia/agents"
                        outlined
                        severity="secondary"
                    />
                </div>
            </ng-template>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-fluid">
                <div class="field mb-4">
                    <label for="name" class="block mb-2">Nome *</label>
                    <input id="name" pInputText class="w-full" maxlength="255" formControlName="name" />
                    @if (form.controls.name.invalid && form.controls.name.touched) {
                        <small class="p-error block mt-2">Nome é obrigatório.</small>
                    }
                </div>

                <div class="field mb-4">
                    <label for="description" class="block mb-2">Descrição</label>
                    <input id="description" pInputText class="w-full" maxlength="1000" formControlName="description" />
                </div>

                <div class="field mb-4">
                    <label for="prompt" class="block mb-2">Prompt *</label>
                    <textarea id="prompt" pTextarea class="w-full" rows="14" formControlName="prompt"></textarea>
                    @if (form.controls.prompt.invalid && form.controls.prompt.touched) {
                        <small class="p-error block mt-2">Prompt é obrigatório.</small>
                    }
                </div>

                <div class="flex flex-col md:flex-row gap-4 mb-4">
                    <div class="flex-1">
                        <label for="visibility" class="block mb-2">Visibilidade</label>
                        <p-select
                            inputId="visibility"
                            class="w-full"
                            [options]="visibilityOptions"
                            optionLabel="label"
                            optionValue="value"
                            formControlName="visibility"
                        />
                    </div>
                    <div>
                        <label for="active" class="block mb-2">Ativo</label>
                        <div class="flex items-center h-10">
                            <p-toggleswitch inputId="active" formControlName="active" />
                        </div>
                    </div>
                </div>

                @if (mode !== 'view') {
                    <div class="flex mt-4">
                        <p-button
                            type="submit"
                            label="Salvar"
                            icon="pi pi-save"
                            [loading]="pending()"
                            [disabled]="form.invalid || pending()"
                        />
                    </div>
                }

                @if (showError()) {
                    <small class="text-red-500">Erro ao salvar o agente</small>
                }
            </form>
        </p-card>
    `
})
export class AgentFormPage implements OnInit {
    readonly mode: AgentFormMode;
    readonly pageTitle = signal('');
    readonly pending = signal(false);
    readonly showError = signal(false);
    /** Agente carregado em edição/visualização; fonte do tipo de saída preservado no update. */
    private agent: Agent | null = null;

    readonly visibilityOptions: { label: string; value: AgentVisibility }[] = [
        { label: 'Privado (só minha empresa)', value: 'PRIVATE' },
        { label: 'Público (todas as empresas)', value: 'PUBLIC' }
    ];

    readonly form;

    constructor(
        private readonly fb: FormBuilder,
        private readonly router: Router,
        private readonly route: ActivatedRoute,
        private readonly agentService: AgentService
    ) {
        this.mode = (route.snapshot.data['mode'] as AgentFormMode) ?? 'new';
        this.form = this.fb.nonNullable.group({
            name: ['', [notBlank]],
            description: [''],
            prompt: ['', [notBlank]],
            visibility: ['PRIVATE' as AgentVisibility, [Validators.required]],
            active: [true]
        });
    }

    async ngOnInit() {
        if (this.mode === 'new') {
            this.pageTitle.set('Novo agente');
            return;
        }
        try {
            const agent = await this.agentService.get(Number(this.route.snapshot.params['id']));
            this.agent = agent;
            this.pageTitle.set(this.mode === 'view' ? agent.name : 'Editar agente');
            this.form.patchValue({ ...agent, description: agent.description ?? '' });
            if (this.mode === 'view') this.form.disable();
        } catch {
            await this.router.navigate(LIST_ROUTE);
        }
    }

    async onSubmit() {
        if (this.mode === 'view' || this.form.invalid) return;
        const value = this.form.getRawValue();
        const request: AgentRequest = {
            name: value.name.trim(),
            description: value.description.trim() || null,
            prompt: value.prompt,
            outputType: this.agent?.outputType ?? 'TEXT',
            outputLabels: this.agent?.outputLabels ?? null,
            outputSchema: this.agent?.outputSchema ?? null,
            visibility: value.visibility,
            active: value.active
        };
        this.pending.set(true);
        this.showError.set(false);
        try {
            if (this.agent) await this.agentService.update(this.agent.id, request);
            else await this.agentService.create(request);
            await this.router.navigate(LIST_ROUTE);
        } catch {
            this.showError.set(true);
        } finally {
            this.pending.set(false);
        }
    }
}
