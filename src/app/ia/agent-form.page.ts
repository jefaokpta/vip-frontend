import { Component, OnInit, signal } from '@angular/core';
import {
    AbstractControl,
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { AgentService } from '@/ia/agent.service';
import { Agent, AgentKind, AgentRequest, AgentVisibility } from '@/types/agent';

export type AgentFormMode = 'new' | 'edit' | 'view';

const LIST_ROUTE = ['/ia/agents'];

export const WEEK_DAYS: { label: string; value: number }[] = [
    { label: 'Seg', value: 1 },
    { label: 'Ter', value: 2 },
    { label: 'Qua', value: 3 },
    { label: 'Qui', value: 4 },
    { label: 'Sex', value: 5 },
    { label: 'Sáb', value: 6 },
    { label: 'Dom', value: 7 }
];

export const hourLabel = (h: number) => `${String(h).padStart(2, '0')}h`;

/** Proativo exige agente de origem, ao menos uma hora e um dia. */
function proactiveFields(group: AbstractControl): ValidationErrors | null {
    // getRawValue: na edição o tipo fica desabilitado e não entra em `value`
    const v = (group as FormGroup).getRawValue();
    if (v.kind !== 'PROACTIVE') return null;
    const missing = !v.sourceAgentId || !v.scheduleHours?.length || !v.scheduleDays?.length;
    return missing ? { proactive: true } : null;
}

function notBlank(control: AbstractControl): ValidationErrors | null {
    return String(control.value ?? '').trim() === '' ? { required: true } : null;
}

/** Criação, edição e visualização (só leitura) de um agente de IA. O modo vem de `data.mode` da rota. */
@Component({
    selector: 'p-agent-form-page',
    standalone: true,
    imports: [Button, Card, InputText, ReactiveFormsModule, RouterLink, Select, SelectButton, Textarea, ToggleSwitch],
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
                    <label for="kind" class="block mb-2">Tipo</label>
                    <p-select
                        inputId="kind"
                        class="w-full"
                        [options]="kindOptions"
                        optionLabel="label"
                        optionValue="value"
                        formControlName="kind"
                    />
                    @if (mode === 'new') {
                        <small class="text-gray-500 block mt-2">Não pode ser alterado depois de criado.</small>
                    }
                </div>

                <div class="field mb-4">
                    <label for="prompt" class="block mb-2">Prompt *</label>
                    <textarea id="prompt" pTextarea class="w-full" rows="14" formControlName="prompt"></textarea>
                    @if (form.controls.prompt.invalid && form.controls.prompt.touched) {
                        <small class="p-error block mt-2">Prompt é obrigatório.</small>
                    }
                </div>

                @if (isProactive()) {
                    <div class="field mb-4">
                        <label for="source" class="block mb-2">Agente de origem *</label>
                        <p-select
                            inputId="source"
                            class="w-full"
                            [options]="sourceOptions()"
                            optionLabel="name"
                            optionValue="id"
                            placeholder="Selecione o agente cujas respostas serão analisadas"
                            formControlName="sourceAgentId"
                        />
                        @if (sourceNotShareable()) {
                            <small class="text-red-500 block mt-2">
                                Para o proativo ser público, o agente de origem também precisa ser público ou da
                                plataforma.
                            </small>
                        }
                        @if (sourceAutoOff()) {
                            <small class="text-orange-500 block mt-2">
                                Este agente está desativado no automático da sua empresa. Ligue-o na lista de agentes
                                para o proativo ter respostas a analisar.
                            </small>
                        }
                    </div>
                    <div class="field mb-4">
                        <span class="block mb-2">Horários * (Brasília)</span>
                        <p-selectbutton
                            [options]="hourOptions"
                            optionLabel="label"
                            optionValue="value"
                            [multiple]="true"
                            formControlName="scheduleHours"
                            class="hours-grid"
                        />
                    </div>
                    <div class="field mb-4">
                        <span class="block mb-2">Dias da semana *</span>
                        <p-selectbutton
                            [options]="dayOptions"
                            optionLabel="label"
                            optionValue="value"
                            [multiple]="true"
                            formControlName="scheduleDays"
                        />
                    </div>
                }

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

                @if (builtIn()) {
                    <small class="text-gray-500 block mb-4">
                        Agente fixo da plataforma: já vem ativado em todas as empresas com IA. As mudanças valem para
                        todas elas.
                    </small>
                }

                @if (mode !== 'view') {
                    <div class="flex mt-4">
                        <p-button
                            type="submit"
                            label="Salvar"
                            icon="pi pi-save"
                            [loading]="pending()"
                            [disabled]="form.invalid || sourceNotShareable() || pending()"
                        />
                    </div>
                }

                @if (showError()) {
                    <small class="text-red-500">Erro ao salvar o agente</small>
                }
            </form>
        </p-card>
    `,
    styles: `
        /* a grade de 23 horas quebra linha em telas estreitas em vez de vazar do card */
        .hours-grid {
            display: flex;
            flex-wrap: wrap;
        }
    `
})
export class AgentFormPage implements OnInit {
    readonly mode: AgentFormMode;
    readonly pageTitle = signal('');
    readonly pending = signal(false);
    readonly showError = signal(false);
    /** Agente carregado em edição/visualização; fonte do tipo de saída preservado no update. */
    private agent: Agent | null = null;

    readonly kindOptions: { label: string; value: AgentKind }[] = [
        { label: 'Por chamada', value: 'PER_CALL' },
        { label: 'Proativo (horários marcados)', value: 'PROACTIVE' }
    ];
    readonly hourOptions = Array.from({ length: 23 }, (_, i) => ({ label: hourLabel(i + 1), value: i + 1 }));
    readonly dayOptions = WEEK_DAYS;
    /** Agentes por chamada que podem ser origem de um proativo. */
    readonly sourceOptions = signal<Agent[]>([]);
    readonly isProactive = signal(false);
    readonly builtIn = signal(false);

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
        this.form = this.fb.nonNullable.group(
            {
                name: ['', [notBlank]],
                description: [''],
                prompt: ['', [notBlank]],
                visibility: ['PRIVATE' as AgentVisibility, [Validators.required]],
                active: [true],
                kind: ['PER_CALL' as AgentKind],
                sourceAgentId: [null as number | null],
                scheduleHours: [[] as number[]],
                scheduleDays: [[] as number[]]
            },
            { validators: proactiveFields }
        );
        this.form.controls.kind.valueChanges.subscribe((kind) => this.isProactive.set(kind === 'PROACTIVE'));
    }

    async ngOnInit() {
        if (this.mode === 'new') {
            this.pageTitle.set('Novo agente');
            await this.loadSources(null);
            return;
        }
        try {
            const agent = await this.agentService.get(Number(this.route.snapshot.params['id']));
            this.agent = agent;
            this.pageTitle.set(this.mode === 'view' ? agent.name : 'Editar agente');
            this.form.patchValue({ ...agent, description: agent.description ?? '' });
            if (this.mode === 'view') this.form.disable();
            else this.lockFields(agent);
            await this.loadSources(agent.id);
        } catch {
            await this.router.navigate(LIST_ROUTE);
        }
    }

    /** O tipo é escolhido só na criação; o agente fixo da plataforma também não muda visibilidade, situação nem origem. */
    private lockFields(agent: Agent) {
        const { kind, visibility, active, sourceAgentId } = this.form.controls;
        kind.disable();
        if (!agent.builtIn) return;
        this.builtIn.set(true);
        [visibility, active, sourceAgentId].forEach((control) => control.disable());
    }

    /** Falha ao listar só deixa a seleção vazia; o salvar continua bloqueado pela validação. */
    private async loadSources(selfId: number | null) {
        try {
            const agents = await this.agentService.list();
            this.sourceOptions.set(agents.filter((a) => a.kind === 'PER_CALL' && a.active && a.id !== selfId));
        } catch {
            this.sourceOptions.set([]);
        }
    }

    /** Proativo público com origem privada: as outras empresas não teriam o que analisar. */
    sourceNotShareable(): boolean {
        const source = this.selectedSource();
        return (
            this.form.getRawValue().visibility === 'PUBLIC' &&
            !!source &&
            !source.platform &&
            source.visibility !== 'PUBLIC'
        );
    }

    /** A origem não roda nas chamadas da empresa, então o proativo não teria respostas. */
    sourceAutoOff(): boolean {
        return this.selectedSource()?.autoEnabled === false;
    }

    private selectedSource(): Agent | undefined {
        const { kind, sourceAgentId } = this.form.getRawValue();
        return kind === 'PROACTIVE' ? this.sourceOptions().find((a) => a.id === sourceAgentId) : undefined;
    }

    async onSubmit() {
        if (this.mode === 'view' || this.form.invalid || this.sourceNotShareable()) return;
        const value = this.form.getRawValue();
        const proactive = value.kind === 'PROACTIVE';
        const request: AgentRequest = {
            name: value.name.trim(),
            description: value.description.trim() || null,
            prompt: value.prompt,
            // proativo é sempre TEXT; por chamada preserva o tipo de saída de agentes existentes
            outputType: proactive ? 'TEXT' : (this.agent?.outputType ?? 'TEXT'),
            outputLabels: proactive ? null : (this.agent?.outputLabels ?? null),
            outputSchema: proactive ? null : (this.agent?.outputSchema ?? null),
            visibility: value.visibility,
            active: value.active,
            kind: value.kind,
            sourceAgentId: proactive ? value.sourceAgentId : null,
            scheduleHours: proactive ? [...value.scheduleHours].sort((a, b) => a - b) : null,
            scheduleDays: proactive ? [...value.scheduleDays].sort((a, b) => a - b) : null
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
