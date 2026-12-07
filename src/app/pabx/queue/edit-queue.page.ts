import {Component, OnInit} from '@angular/core';
import {FormBuilder, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {InputTextModule} from 'primeng/inputtext';
import {ButtonModule} from 'primeng/button';
import {CardModule} from 'primeng/card';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {Select} from 'primeng/select';
import {InputNumber} from 'primeng/inputnumber';
import {PickList} from 'primeng/picklist';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {Tab, TabList, TabPanel, TabPanels, Tabs} from 'primeng/tabs';
import {Moh} from '@/pabx/types/moh';
import {Queue} from '@/pabx/types/queue';
import {QueueStrategyEnum} from '@/pabx/types/queue-strategy-enum';
import {User} from '@/types/user';
import {Survey} from '@/pabx/types/survey';
import {QueueService} from '@/pabx/queue/queue.service';
import {MohService} from '@/pabx/moh/moh.service';
import {UserService} from '@/pages/users/user.service';
import {SurveyService} from '@/pabx/survey/survey.service';
import {transferPickListItems} from '@/util/utils';

const byName = (a: User, b: User) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' });

@Component({
    selector: 'app-edit-queue-page',
    standalone: true,
    imports: [
        InputTextModule,
        ButtonModule,
        CardModule,
        ReactiveFormsModule,
        RouterLink,
        Select,
        InputNumber,
        PickList,
        ToggleSwitch,
        Tabs,
        TabList,
        Tab,
        TabPanels,
        TabPanel
    ],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex justify-between">
                    <span class="font-semibold text-2xl">Editar {{ queue?.name }}</span>
                    <p-button
                        type="button"
                        label="Voltar"
                        icon="pi pi-arrow-left"
                        routerLink="/pabx/queues"
                        outlined
                        severity="secondary"
                    ></p-button>
                </div>
            </ng-template>

            @if (loadError) {
                <small class="text-red-500"> Erro ao carregar os dados </small>
            }
            @if (form) {
                <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-fluid">
                    <p-tabs value="0">
                        <p-tablist>
                            <p-tab value="0">
                                <span class="flex items-center gap-2">
                                    Base
                                    @if (baseTabInvalid) {
                                        <span class="inline-block w-2 h-2 rounded-full bg-red-500"></span>
                                    }
                                </span>
                            </p-tab>
                            <p-tab value="1">
                                <span class="flex items-center gap-2">
                                    Comportamento
                                    @if (behaviorTabInvalid) {
                                        <span class="inline-block w-2 h-2 rounded-full bg-red-500"></span>
                                    }
                                </span>
                            </p-tab>
                            <p-tab value="2">
                                <span class="flex items-center gap-2">
                                    Pesquisa
                                    @if (surveyTabInvalid) {
                                        <span class="inline-block w-2 h-2 rounded-full bg-red-500"></span>
                                    }
                                </span>
                            </p-tab>
                        </p-tablist>
                        <p-tabpanels>
                            <p-tabpanel value="0">
                                <div class="field mb-4">
                                    <label for="name" class="block mb-2">Nome *</label>
                                    <input id="name" pInputText class="p-inputtext" formControlName="name" />
                                    @if (name?.invalid && (name?.dirty || name?.touched)) {
                                        <small class="p-error block mt-2">
                                            <span class="text-red-500">Nome é obrigatório.</span>
                                        </small>
                                    }
                                </div>

                                <div class="field mb-4">
                                    <label for="queueStrategy" class="block mb-2">Estratégia de Distribuição *</label>
                                    <p-select
                                        id="queueStrategy"
                                        [options]="strategyOptions"
                                        formControlName="queueStrategy"
                                        optionLabel="label"
                                        optionValue="value"
                                        placeholder="Selecione uma estratégia"
                                    ></p-select>
                                </div>

                                <div class="field mb-4">
                                    <label for="ringTimeout" class="block mb-2">
                                        Tentativa por Membro (segundos) *
                                    </label>
                                    <p-input-number
                                        id="ringTimeout"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="ringTimeout"
                                    />
                                </div>

                                <div class="field mb-4">
                                    <label for="queueTimeout" class="block mb-2"
                                        >Tempo de Espera Total (segundos) *</label
                                    >
                                    <p-input-number
                                        id="queueTimeout"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="queueTimeout"
                                    />
                                </div>

                                <div class="field mb-4">
                                    <label for="queueSoundId" class="block mb-2">Áudio da Fila *</label>
                                    <p-select
                                        id="queueSoundId"
                                        [options]="mohs"
                                        formControlName="queueSoundId"
                                        optionLabel="name"
                                        optionValue="id"
                                        placeholder="Selecione um áudio"
                                    ></p-select>
                                </div>

                                <div class="field mb-4">
                                    <label class="block mb-2">Membros da Fila</label>
                                    <p-picklist
                                        [source]="availableUsers"
                                        [target]="selectedUsers"
                                        [dragdrop]="true"
                                        [responsive]="true"
                                        [sourceStyle]="{ height: '20rem' }"
                                        [targetStyle]="{ height: '20rem' }"
                                        showSourceControls="false"
                                        showTargetControls="false"
                                        filterBy="name,email"
                                        sourceFilterPlaceholder="Pesquisar"
                                        targetFilterPlaceholder="Pesquisar"
                                        breakpoint="1200px"
                                        (onMoveToTarget)="moveToSelected($event.items)"
                                        (onMoveToSource)="moveToAvailable($event.items)"
                                        (onMoveAllToTarget)="moveToSelected($event.items)"
                                        (onMoveAllToSource)="moveToAvailable($event.items)"
                                    >
                                        <ng-template #sourceHeader><span class="font-semibold">Membros Disponíveis</span></ng-template>
                                        <ng-template #targetHeader><span class="font-semibold">Membros Selecionados</span></ng-template>
                                        <ng-template let-user pTemplate="item">
                                            <div class="flex items-center gap-2">
                                                <i class="pi pi-user"></i>
                                                <span>{{ user.name }} ({{ user.email }})</span>
                                            </div>
                                        </ng-template>
                                    </p-picklist>
                                </div>
                            </p-tabpanel>

                            <p-tabpanel value="1">
                                <div class="field flex items-center gap-3 mt-2 mb-4">
                                    <label class="block">Entrar em fila vazia</label>
                                    <p-toggleswitch formControlName="isJoinWhenEmpty" />
                                </div>

                                <div class="field mb-4">
                                    <label for="maxCalls" class="block mb-2">Limite de Chamadas em Espera</label>
                                    <p-input-number
                                        id="maxCalls"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="maxCalls"
                                    />
                                    <small class="block mt-1 text-gray-500">0 = sem limite</small>
                                </div>

                                <div class="field mb-4">
                                    <label for="cooldownSeconds" class="block mb-2">
                                        Intervalo após Chamada (segundos)
                                    </label>
                                    <p-input-number
                                        id="cooldownSeconds"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="cooldownSeconds"
                                    />
                                    <small class="block mt-1 text-gray-500">0 = sem intervalo</small>
                                </div>

                                <div class="field mb-4">
                                    <label for="serviceLevelSeconds" class="block mb-2">
                                        Nível de Serviço (segundos) *
                                    </label>
                                    <p-input-number
                                        id="serviceLevelSeconds"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="serviceLevelSeconds"
                                    />
                                </div>

                                <div class="field mb-4">
                                    <label for="tmeAlertSeconds" class="block mb-2">TME alvo (segundos) *</label>
                                    <p-input-number
                                        id="tmeAlertSeconds"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="tmeAlertSeconds"
                                    />
                                </div>

                                <div class="field mb-4">
                                    <label for="callDurationAlertMinutes" class="block mb-2"
                                        >Tempo alvo de atendimento (minutos) *</label
                                    >
                                    <p-input-number
                                        id="callDurationAlertMinutes"
                                        mode="decimal"
                                        useGrouping="false"
                                        formControlName="callDurationAlertMinutes"
                                    />
                                </div>
                            </p-tabpanel>

                            <p-tabpanel value="2">
                                <div class="field mb-4">
                                    <label for="surveyId" class="block mb-2">Pesquisa de Satisfação</label>
                                    <p-select
                                        id="surveyId"
                                        [options]="surveys"
                                        formControlName="surveyId"
                                        optionLabel="title"
                                        optionValue="id"
                                        placeholder="Nenhuma"
                                        [showClear]="true"
                                    ></p-select>
                                    <small class="block mt-1 text-gray-500">
                                        Se selecionada, a pesquisa é tocada pro chamador ao final do atendimento.
                                    </small>
                                </div>
                            </p-tabpanel>
                        </p-tabpanels>
                    </p-tabs>

                    <div class="flex mt-4">
                        <p-button type="submit" label="Salvar" [disabled]="form.invalid || pending">
                            @if (pending) {
                                <i class="pi pi-spin pi-spinner"></i>
                            } @else {
                                <i class="pi pi-save"></i>
                            }
                        </p-button>
                    </div>

                    @if (showError) {
                        <small class="text-red-500"> Erro ao salvar a fila de atendimento </small>
                    }
                </form>
            }
        </p-card>
    `
})
export class EditQueuePage implements OnInit {
    form!: FormGroup;
    pending = false;
    showError = false;
    loadError = false;
    mohs: Moh[] = [];
    surveys: Survey[] = [];
    availableUsers: User[] = [];
    selectedUsers: User[] = [];
    queue: Queue | null = null;

    strategyOptions = Object.values(QueueStrategyEnum).map((value) => ({
        label: this.strategyLabel(value),
        value
    }));

    constructor(
        private readonly fb: FormBuilder,
        private readonly router: Router,
        private readonly route: ActivatedRoute,
        private readonly queueService: QueueService,
        private readonly mohService: MohService,
        private readonly userService: UserService,
        private readonly surveyService: SurveyService
    ) {}

    ngOnInit(): void {
        const id = this.route.snapshot.paramMap.get('id')!;
        Promise.all([
            this.queueService.findById(id),
            this.mohService.findAll(),
            this.userService.findAll(),
            this.surveyService.findAll()
        ])
            .then(([queue, mohs, users, surveys]) => {
                this.queue = queue;
                this.mohs = mohs;
                this.surveys = surveys;
                // Ignora ids de membros que não existem mais (ex.: usuário excluído), senão o PickList quebra com undefined.
                this.selectedUsers = queue.memberIds
                    .map((id) => users.find((u) => u.id === id))
                    .filter((u): u is User => u !== undefined);
                this.availableUsers = users.filter((u) => !queue.memberIds.includes(u.id)).sort(byName);
                this.form = this.fb.group({
                    name: [queue.name, [Validators.required]],
                    queueStrategy: [queue.queueStrategy, [Validators.required]],
                    ringTimeout: [queue.ringTimeout, [Validators.required]],
                    queueTimeout: [queue.queueTimeout, [Validators.required]],
                    serviceLevelSeconds: [queue.serviceLevelSeconds, [Validators.required]],
                    queueSoundId: [queue.queueSoundId, [Validators.required]],
                    isJoinWhenEmpty: [queue.isJoinWhenEmpty],
                    maxCalls: [queue.maxCalls, [Validators.required]],
                    cooldownSeconds: [queue.cooldownSeconds, [Validators.required]],
                    tmeAlertSeconds: [queue.tmeAlertSeconds, [Validators.required, Validators.min(1)]],
                    callDurationAlertMinutes: [
                        queue.callDurationAlertMinutes,
                        [Validators.required, Validators.min(1)]
                    ],
                    surveyId: [queue.surveyId ?? null]
                });
            })
            .catch(() => (this.loadError = true));
    }

    get name() {
        return this.form?.get('name');
    }

    get baseTabInvalid(): boolean {
        return this.isAnyFieldInvalid(['name', 'queueStrategy', 'ringTimeout', 'queueTimeout', 'queueSoundId']);
    }

    get behaviorTabInvalid(): boolean {
        return this.isAnyFieldInvalid([
            'isJoinWhenEmpty',
            'maxCalls',
            'cooldownSeconds',
            'serviceLevelSeconds',
            'tmeAlertSeconds',
            'callDurationAlertMinutes'
        ]);
    }

    get surveyTabInvalid(): boolean {
        return this.isAnyFieldInvalid(['surveyId']);
    }

    private isAnyFieldInvalid(fields: string[]): boolean {
        return fields.some((field) => {
            const control = this.form?.get(field);
            return !!control?.invalid && (control?.dirty || control?.touched);
        });
    }

    onSubmit() {
        this.pending = true;
        this.showError = false;
        const body = {
            ...this.form.value,
            id: this.queue!.id,
            companyId: this.queue!.companyId,
            memberIds: this.selectedUsers.map((u) => u.id)
        };
        this.queueService
            .update(this.queue!.id, body)
            .then(() => this.router.navigate(['/pabx/queues']))
            .catch(() => {
                this.showError = true;
            })
            .finally(() => (this.pending = false));
    }

    private strategyLabel(strategy: QueueStrategyEnum): string {
        const labels: Partial<Record<QueueStrategyEnum, string>> = {
            [QueueStrategyEnum.ALL]: 'Todos simultaneamente',
            [QueueStrategyEnum.RANDOM]: 'Aleatório',
            [QueueStrategyEnum.LEAST_RECENTLY]: 'Mais oscioso',
            [QueueStrategyEnum.FEWEST_CALLS]: 'Menos atendimentos'
        };
        return labels[strategy] ?? strategy;
    }

    // O PickList não atualiza a lista filtrada sozinho; ver transferPickListItems.
    moveToSelected(items: User[]): void {
        [this.availableUsers, this.selectedUsers] = transferPickListItems(
            items,
            this.availableUsers,
            this.selectedUsers
        );
    }

    moveToAvailable(items: User[]): void {
        [this.selectedUsers, this.availableUsers] = transferPickListItems(
            items,
            this.selectedUsers,
            this.availableUsers
        );
    }
}
