import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { Toast } from 'primeng/toast';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tooltip } from 'primeng/tooltip';
import { AgentService } from '@/ia/agent.service';
import { Agent, AgentRequest, AgentVisibility } from '@/types/agent';

interface AgentForm {
    name: string;
    description: string;
    prompt: string;
    visibility: AgentVisibility;
    active: boolean;
}

const EMPTY_FORM: AgentForm = { name: '', description: '', prompt: '', visibility: 'PRIVATE', active: true };

/** CRUD dos agentes de IA visíveis para a empresa. Agentes de outras empresas são só leitura, mas podem ser copiados. */
@Component({
    selector: 'p-agents-page',
    standalone: true,
    providers: [ConfirmationService, MessageService],
    imports: [
        Button,
        Card,
        ConfirmDialog,
        Dialog,
        FormsModule,
        InputText,
        Select,
        TableModule,
        Tag,
        Textarea,
        Toast,
        ToggleSwitch,
        Tooltip
    ],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                    <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold">Agentes de IA</h2>
                    <p-button label="Novo agente" icon="pi pi-plus" (onClick)="openNew()" />
                </div>
            </ng-template>
            <p-table [value]="agents()" [loading]="loading()" dataKey="id" [tableStyle]="{ 'min-width': '50rem' }">
                <ng-template #header>
                    <tr>
                        <th>Nome</th>
                        <th>Descrição</th>
                        <th>Visibilidade</th>
                        <th>Situação</th>
                        <th>Automático</th>
                        <th class="text-right">Ações</th>
                    </tr>
                </ng-template>
                <ng-template #body let-agent>
                    <tr [attr.data-agent-id]="agent.id">
                        <td>
                            {{ agent.name }}
                            @if (agent.platform) {
                                <p-tag value="Plataforma" severity="info" class="ml-2" />
                            }
                        </td>
                        <td>{{ agent.description ?? '-' }}</td>
                        <td>{{ agent.visibility === 'PUBLIC' ? 'Público' : 'Privado' }}</td>
                        <td>
                            <p-tag
                                [value]="agent.active ? 'Ativo' : 'Inativo'"
                                [severity]="agent.active ? 'success' : 'secondary'"
                            />
                        </td>
                        <td>
                            <p-toggleswitch
                                [ngModel]="agent.autoEnabled"
                                [disabled]="!agent.active && !agent.autoEnabled"
                                (ngModelChange)="toggleAuto(agent, $event)"
                                pTooltip="Executar ao fim de cada transcrição"
                            />
                        </td>
                        <td class="text-right">
                            @if (agent.editable) {
                                <p-button
                                    icon="pi pi-pencil"
                                    ariaLabel="Editar"
                                    [text]="true"
                                    pTooltip="Editar"
                                    (onClick)="openEdit(agent)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    ariaLabel="Excluir"
                                    severity="danger"
                                    [text]="true"
                                    pTooltip="Excluir"
                                    (onClick)="confirmRemove(agent)"
                                />
                            } @else {
                                <p-button
                                    icon="pi pi-eye"
                                    ariaLabel="Visualizar"
                                    [text]="true"
                                    pTooltip="Visualizar"
                                    (onClick)="openView(agent)"
                                />
                                <p-button
                                    icon="pi pi-copy"
                                    ariaLabel="Copiar"
                                    [text]="true"
                                    pTooltip="Copiar para editar"
                                    (onClick)="copy(agent)"
                                />
                            }
                        </td>
                    </tr>
                </ng-template>
                <ng-template #emptymessage>
                    <tr>
                        <td colspan="6">Nenhum agente cadastrado.</td>
                    </tr>
                </ng-template>
            </p-table>
        </p-card>

        <p-dialog
            [header]="dialogTitle()"
            [visible]="dialogVisible()"
            (visibleChange)="dialogVisible.set($event)"
            [modal]="true"
            [style]="{ width: '50rem' }"
        >
            <div class="flex flex-col gap-4">
                <div>
                    <label for="agent-name" class="block mb-2">Nome</label>
                    <input
                        pInputText
                        id="agent-name"
                        class="w-full"
                        maxlength="255"
                        [(ngModel)]="form.name"
                        [disabled]="readOnly()"
                    />
                </div>
                <div>
                    <label for="agent-description" class="block mb-2">Descrição</label>
                    <input
                        pInputText
                        id="agent-description"
                        class="w-full"
                        maxlength="1000"
                        [(ngModel)]="form.description"
                        [disabled]="readOnly()"
                    />
                </div>
                <div>
                    <label for="agent-prompt" class="block mb-2">Prompt</label>
                    <textarea
                        pTextarea
                        id="agent-prompt"
                        class="w-full"
                        rows="12"
                        [(ngModel)]="form.prompt"
                        [disabled]="readOnly()"
                    ></textarea>
                </div>
                <div class="flex flex-col md:flex-row gap-4">
                    <div class="flex-1">
                        <label for="agent-visibility" class="block mb-2">Visibilidade</label>
                        <p-select
                            inputId="agent-visibility"
                            class="w-full"
                            [options]="visibilityOptions"
                            optionLabel="label"
                            optionValue="value"
                            [(ngModel)]="form.visibility"
                            [disabled]="readOnly()"
                        />
                    </div>
                    <div class="flex items-center gap-2">
                        <p-toggleswitch inputId="agent-active" [(ngModel)]="form.active" [disabled]="readOnly()" />
                        <label for="agent-active">Ativo</label>
                    </div>
                </div>
            </div>
            <ng-template #footer>
                <p-button
                    [label]="readOnly() ? 'Fechar' : 'Cancelar'"
                    severity="secondary"
                    (onClick)="dialogVisible.set(false)"
                />
                @if (!readOnly()) {
                    <p-button label="Salvar" [disabled]="!canSave()" [loading]="saving()" (onClick)="save()" />
                }
            </ng-template>
        </p-dialog>
        <p-confirm-dialog />
        <p-toast />
    `
})
export class AgentsPage implements OnInit {
    readonly agents = signal<Agent[]>([]);
    readonly loading = signal(true);
    readonly saving = signal(false);
    readonly dialogVisible = signal(false);
    readonly readOnly = signal(false);
    readonly editingId = signal<number | null>(null);
    /** Agente aberto no dialog; null em "Novo agente". Fonte do tipo de saída preservado no update. */
    private editing: Agent | null = null;
    readonly dialogTitle = signal('');
    form: AgentForm = { ...EMPTY_FORM };

    readonly visibilityOptions = [
        { label: 'Privado (só minha empresa)', value: 'PRIVATE' },
        { label: 'Público (todas as empresas)', value: 'PUBLIC' }
    ];

    constructor(
        private readonly agentService: AgentService,
        private readonly confirmationService: ConfirmationService,
        private readonly messageService: MessageService
    ) {}

    ngOnInit() {
        this.load();
    }

    async load() {
        this.loading.set(true);
        try {
            this.agents.set(await this.agentService.list());
        } catch {
            this.error('Não foi possível carregar os agentes.');
        } finally {
            this.loading.set(false);
        }
    }

    openNew() {
        this.openDialog('Novo agente', null, { ...EMPTY_FORM }, false);
    }

    openEdit(agent: Agent) {
        this.openDialog('Editar agente', agent, this.toForm(agent), false);
    }

    openView(agent: Agent) {
        this.openDialog(agent.name, agent, this.toForm(agent), true);
    }

    canSave(): boolean {
        return !this.readOnly() && this.form.name.trim() !== '' && this.form.prompt.trim() !== '';
    }

    async save() {
        if (!this.canSave()) return;
        const request: AgentRequest = {
            name: this.form.name.trim(),
            description: this.form.description.trim() || null,
            prompt: this.form.prompt,
            outputType: this.editing?.outputType ?? 'TEXT',
            outputLabels: this.editing?.outputLabels ?? null,
            outputSchema: this.editing?.outputSchema ?? null,
            visibility: this.form.visibility,
            active: this.form.active
        };
        const id = this.editingId();
        this.saving.set(true);
        try {
            if (id === null) await this.agentService.create(request);
            else await this.agentService.update(id, request);
            this.dialogVisible.set(false);
            this.success('Agente salvo.');
            await this.load();
        } catch {
            this.error('Não foi possível salvar o agente.');
        } finally {
            this.saving.set(false);
        }
    }

    async toggleAuto(agent: Agent, enabled: boolean) {
        this.setAuto(agent.id, enabled);
        try {
            if (enabled) await this.agentService.enableAuto(agent.id);
            else await this.agentService.disableAuto(agent.id);
        } catch {
            this.setAuto(agent.id, !enabled);
            this.error('Não foi possível alterar o automático.');
        }
    }

    async copy(agent: Agent) {
        try {
            const copy = await this.agentService.copy(agent);
            this.success('Agente copiado.');
            await this.load();
            this.openEdit(copy);
        } catch {
            this.error('Não foi possível copiar o agente.');
        }
    }

    confirmRemove(agent: Agent) {
        this.confirmationService.confirm({
            header: 'Excluir agente',
            message: `Excluir o agente "${agent.name}"? Os resultados já gerados continuam no detalhe das chamadas.`,
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Excluir',
            rejectLabel: 'Cancelar',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.remove(agent)
        });
    }

    async remove(agent: Agent) {
        try {
            await this.agentService.delete(agent.id);
            this.success('Agente excluído.');
            await this.load();
        } catch {
            this.error('Não foi possível excluir o agente.');
        }
    }

    private openDialog(title: string, agent: Agent | null, form: AgentForm, readOnly: boolean) {
        this.editing = agent;
        const id = agent?.id ?? null;
        this.dialogTitle.set(title);
        this.editingId.set(id);
        this.form = form;
        this.readOnly.set(readOnly);
        this.dialogVisible.set(true);
    }

    private toForm(agent: Agent): AgentForm {
        return {
            name: agent.name,
            description: agent.description ?? '',
            prompt: agent.prompt,
            visibility: agent.visibility,
            active: agent.active
        };
    }

    private setAuto(id: number, autoEnabled: boolean) {
        this.agents.update((list) => list.map((a) => (a.id === id ? { ...a, autoEnabled } : a)));
    }

    private success(detail: string) {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail });
    }

    private error(detail: string) {
        this.messageService.add({ severity: 'error', summary: 'Erro', detail });
    }
}
