import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, ConfirmEventType, MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Toast } from 'primeng/toast';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';
import { AgentService } from '@/ia/agent.service';
import { Agent, AutoDirection } from '@/types/agent';
import { UserService } from '@/pages/users/user.service';
import { hourLabel, WEEK_DAYS } from '@/ia/agent-form.page';
import { RoleEnum } from '@/types/role-enum';

interface AutoOption {
    label: string;
    value: AutoDirection | null;
}

/** Proativo não escolhe direção: ela vem do agente de origem. */
const PROACTIVE_AUTO_OPTIONS: AutoOption[] = [
    { label: 'Desativado', value: null },
    { label: 'Ativado', value: 'BOTH' }
];

const AUTO_OPTIONS: AutoOption[] = [
    { label: 'Desativado', value: null },
    { label: 'Entrada', value: 'INBOUND' },
    { label: 'Saída', value: 'OUTBOUND' },
    { label: 'Ambas', value: 'BOTH' }
];

/** Minúsculas e sem acentos, para a busca. */
function searchable(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** CRUD dos agentes de IA visíveis para a empresa. Agentes de outras empresas são só leitura, mas podem ser copiados. */
@Component({
    selector: 'p-agents-page',
    standalone: true,
    providers: [ConfirmationService, MessageService],
    imports: [
        NgTemplateOutlet,
        Button,
        Card,
        ConfirmDialog,
        FormsModule,
        IconField,
        InputIcon,
        InputText,
        RouterLink,
        TableModule,
        Tag,
        Select,
        Toast,
        Tooltip
    ],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                    <h2 class="text-surface-900 dark:text-surface-0 text-2xl font-semibold">Agentes de IA</h2>
                    @if (canManage) {
                        <p-button label="Novo agente" icon="pi pi-plus" routerLink="/ia/agents/new" />
                    }
                </div>
            </ng-template>
            <p-iconfield class="block mb-6 md:max-w-md md:ml-auto">
                <p-inputicon class="pi pi-search" />
                <input
                    pInputText
                    data-agent-search
                    type="text"
                    class="w-full"
                    placeholder="Pesquisar por nome ou descrição"
                    aria-label="Pesquisar agentes por nome ou descrição"
                    [ngModel]="search()"
                    (ngModelChange)="search.set($event)"
                />
            </p-iconfield>
            <section data-agent-section="own" class="mb-8">
                <h3 class="font-semibold text-lg mb-2">Meus Agentes</h3>
                <ng-container *ngTemplateOutlet="agentTable; context: { $implicit: ownAgents() }" />
            </section>
            <section data-agent-section="platform">
                <h3 class="font-semibold text-lg mb-2">Agentes da Plataforma</h3>
                <ng-container *ngTemplateOutlet="agentTable; context: { $implicit: platformAgents() }" />
            </section>
            <ng-template #agentTable let-list>
                <p-table [value]="list" [loading]="loading()" dataKey="id" [tableStyle]="{ 'min-width': '50rem' }">
                    <ng-template #header>
                        <tr>
                            <th>Nome</th>
                            <th>Descrição</th>
                            <th pSortableColumn="visibility" data-sort="visibility">
                                Visibilidade <p-sortIcon field="visibility" />
                            </th>
                            <th pSortableColumn="active" data-sort="active">Situação <p-sortIcon field="active" /></th>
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
                            <td>
                                <p-tag
                                    data-visibility
                                    [value]="agent.visibility === 'PUBLIC' ? 'Público' : 'Privado'"
                                    [icon]="agent.visibility === 'PUBLIC' ? 'pi pi-globe' : 'pi pi-lock'"
                                    [severity]="agent.visibility === 'PUBLIC' ? 'info' : 'warn'"
                                />
                            </td>
                            <td>
                                <p-tag
                                    [value]="agent.active ? 'Ativo' : 'Inativo'"
                                    [severity]="agent.active ? 'success' : 'secondary'"
                                />
                            </td>
                            <td>
                                @if (canManage) {
                                    <p-select
                                        [options]="autoOptions(agent)"
                                        optionLabel="label"
                                        optionValue="value"
                                        [ngModel]="agent.autoDirection"
                                        (ngModelChange)="changeAuto(agent, $event)"
                                        appendTo="body"
                                        styleClass="w-44"
                                        [attr.aria-label]="'Automático de ' + agent.name"
                                    />
                                } @else {
                                    {{ autoLabel(agent) }}
                                }
                                @if (agent.kind === 'PROACTIVE') {
                                    <small class="block mt-1 text-gray-500">{{ scheduleLabel(agent) }}</small>
                                }
                            </td>
                            <td class="text-right">
                                @if (canManage && agent.editable) {
                                    <p-button
                                        icon="pi pi-pencil"
                                        ariaLabel="Editar"
                                        [text]="true"
                                        pTooltip="Editar"
                                        [routerLink]="['/ia/agents/edit', agent.id]"
                                    />
                                    @if (!agent.builtIn) {
                                        <p-button
                                            icon="pi pi-trash"
                                            ariaLabel="Excluir"
                                            severity="danger"
                                            [text]="true"
                                            pTooltip="Excluir"
                                            (onClick)="confirmRemove(agent)"
                                        />
                                    }
                                } @else {
                                    <p-button
                                        icon="pi pi-eye"
                                        ariaLabel="Visualizar"
                                        [text]="true"
                                        pTooltip="Visualizar"
                                        [routerLink]="['/ia/agents/view', agent.id]"
                                    />
                                }
                                @if (canManage && (!agent.editable || agent.platform)) {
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
                            <td colspan="6">
                                {{ search().trim() ? 'Nenhum agente encontrado.' : 'Nenhum agente cadastrado.' }}
                            </td>
                        </tr>
                    </ng-template>
                </p-table>
            </ng-template>
        </p-card>
        <p-confirm-dialog />
        <p-toast />
    `
})
export class AgentsPage implements OnInit {
    readonly agents = signal<Agent[]>([]);
    readonly search = signal('');
    /** Agentes cujo nome ou descrição contém a busca. */
    private readonly foundAgents = computed(() => {
        const term = searchable(this.search().trim());
        return this.agents().filter((a) => searchable(`${a.name}\n${a.description ?? ''}`).includes(term));
    });
    /** Da própria empresa (editáveis por ela, inclusive os inativos). */
    readonly ownAgents = computed(() => this.foundAgents().filter((a) => !a.platform && a.editable));
    /** Da plataforma e públicos de outras empresas. */
    readonly platformAgents = computed(() => this.foundAgents().filter((a) => a.platform || !a.editable));
    readonly loading = signal(true);
    /** Administradores gerenciam; supervisor com módulo IA só visualiza. */
    readonly canManage = inject(UserService).getUser().roles.includes(RoleEnum.ROLE_COMPANY_ADMIN);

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

    /** Ex.: "08h, 10h · Seg, Ter". */
    scheduleLabel(agent: Agent): string {
        const hours = agent.scheduleHours.map(hourLabel).join(', ');
        const days = agent.scheduleDays.map((d) => WEEK_DAYS.find((w) => w.value === d)?.label ?? d).join(', ');
        return `${hours} · ${days}`;
    }

    autoLabel(agent: Agent): string {
        return this.allAutoOptions(agent).find((o) => o.value === (agent.autoDirection ?? null))?.label ?? '';
    }

    /** Opções do automático; agente inativo não pode ser ligado, só desligado (mantém a direção atual visível). */
    autoOptions(agent: Agent): AutoOption[] {
        const options = this.allAutoOptions(agent);
        if (agent.active) return options;
        return options.filter((o) => o.value === null || o.value === agent.autoDirection);
    }

    private allAutoOptions(agent: Agent): AutoOption[] {
        return agent.kind === 'PROACTIVE' ? PROACTIVE_AUTO_OPTIONS : AUTO_OPTIONS;
    }

    /** `null` desliga; uma direção liga ou troca a direção. Em erro, volta ao valor anterior. */
    async changeAuto(agent: Agent, direction: AutoDirection | null) {
        const previous = this.agents().find((a) => a.id === agent.id)?.autoDirection ?? null;
        if (direction === previous) return;
        this.setAuto(agent.id, direction);
        if (direction && agent.kind === 'PROACTIVE') {
            const source = this.agents().find((a) => a.id === agent.sourceAgentId);
            if (!source?.active) {
                this.setAuto(agent.id, previous);
                this.error('O agente de origem está inativo ou não está disponível para a sua empresa.');
                return;
            }
            if (!source.autoDirection) {
                this.confirmSource(agent, source);
                return;
            }
        }
        await this.saveAuto(agent, direction, previous);
    }

    /** O proativo só tem o que analisar se a origem também rodar nas chamadas da empresa. Fechar o aviso cancela. */
    private confirmSource(agent: Agent, source: Agent) {
        this.confirmationService.confirm({
            header: 'Ligar agente de origem',
            message: `"${agent.name}" analisa as respostas de "${source.name}", que está desativado na sua empresa. Ligar também? Ele vai rodar em todas as chamadas, de entrada e de saída.`,
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Ligar os dois',
            rejectLabel: 'Só o proativo',
            accept: async () => {
                try {
                    await this.agentService.enableAuto(source.id, 'BOTH');
                    this.setAuto(source.id, 'BOTH');
                } catch {
                    this.setAuto(agent.id, null);
                    this.error('Não foi possível alterar o automático.');
                    return;
                }
                await this.saveAuto(agent, 'BOTH', null);
            },
            reject: (type: ConfirmEventType) => {
                if (type === ConfirmEventType.REJECT) this.saveAuto(agent, 'BOTH', null);
                else this.setAuto(agent.id, null);
            }
        });
    }

    private async saveAuto(agent: Agent, direction: AutoDirection | null, previous: AutoDirection | null) {
        try {
            if (direction) await this.agentService.enableAuto(agent.id, direction);
            else await this.agentService.disableAuto(agent.id);
        } catch {
            this.setAuto(agent.id, previous);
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
        const results =
            agent.kind === 'PROACTIVE'
                ? 'Os resultados dele saem da tela inicial e do relatório de chamadas.'
                : 'Os resultados já gerados continuam no detalhe das chamadas.';
        this.confirmationService.confirm({
            header: 'Excluir agente',
            message: `Excluir o agente "${agent.name}" definitivamente? ${results} Para só parar de usá-lo, desative-o na edição.`,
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

    private setAuto(id: number, autoDirection: AutoDirection | null) {
        this.agents.update((list) =>
            list.map((a) => (a.id === id ? { ...a, autoDirection, autoEnabled: autoDirection !== null } : a))
        );
    }

    private success(detail: string) {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail });
    }

    private error(detail: string) {
        this.messageService.add({ severity: 'error', summary: 'Erro', detail });
    }
}
