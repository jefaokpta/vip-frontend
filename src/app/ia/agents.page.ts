import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Toast } from 'primeng/toast';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tooltip } from 'primeng/tooltip';
import { AgentService } from '@/ia/agent.service';
import { Agent } from '@/types/agent';

/** CRUD dos agentes de IA visíveis para a empresa. Agentes de outras empresas são só leitura, mas podem ser copiados. */
@Component({
    selector: 'p-agents-page',
    standalone: true,
    providers: [ConfirmationService, MessageService],
    imports: [Button, Card, ConfirmDialog, FormsModule, RouterLink, TableModule, Tag, Toast, ToggleSwitch, Tooltip],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                    <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold">Agentes de IA</h2>
                    <p-button label="Novo agente" icon="pi pi-plus" routerLink="/ia/agents/new" />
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
                                    [routerLink]="['/ia/agents/edit', agent.id]"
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
                                    [routerLink]="['/ia/agents/view', agent.id]"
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
        <p-confirm-dialog />
        <p-toast />
    `
})
export class AgentsPage implements OnInit {
    readonly agents = signal<Agent[]>([]);
    readonly loading = signal(true);

    constructor(
        private readonly agentService: AgentService,
        private readonly router: Router,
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

    /** Cria uma cópia própria (privada) e abre a edição dela. */
    async copy(agent: Agent) {
        try {
            const copy = await this.agentService.copy(agent);
            await this.router.navigate(['/ia/agents/edit', copy.id]);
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
