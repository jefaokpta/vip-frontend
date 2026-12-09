import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompanyService } from '@/pages/company/company.service';
import { InputMask } from 'primeng/inputmask';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';
import { ServiceEnum } from '@/types/service-enum';
import { BillingService } from '@/pages/billing/billing.service';
import { FranchiseType } from '@/pages/billing/types';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';

/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 * @create 4/25/25
 */
@Component({
    selector: 'app-edit-company',
    standalone: true,
    imports: [
        InputTextModule,
        ButtonModule,
        CardModule,
        ToastModule,
        NgIf,
        NgFor,
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        InputMask,
        ToggleSwitch,
        ConfirmDialog,
        Tabs,
        TabList,
        Tab,
        TabPanels,
        TabPanel
    ],
    providers: [ConfirmationService],
    template: `
        <p-card>
            <ng-template #title>
                <div class="flex justify-between">
                    <span class="font-semibold text-2xl">Editar {{ name?.value }}</span>
                    <p-button
                        type="button"
                        label="Voltar"
                        icon="pi pi-arrow-left"
                        routerLink="/pages/companies"
                        outlined
                        severity="secondary"
                    ></p-button>
                </div>
            </ng-template>

            <p-tabs value="0">
                <p-tablist>
                    <p-tab value="0">Dados</p-tab>
                    <p-tab *ngIf="canManageServices" value="1">Serviços</p-tab>
                    <p-tab *ngIf="canManageBilling" value="2">Faturamento</p-tab>
                </p-tablist>
                <p-tabpanels>
                    <p-tabpanel value="0">
                        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-fluid">
                            <div class="field mb-4">
                                <label for="name" class="block mb-2">Nome *</label>
                                <input id="name" pInputText class="p-inputtext" formControlName="name" />
                                <small
                                    *ngIf="name?.invalid && (name?.dirty || name?.touched)"
                                    class="p-error block mt-2"
                                >
                                    <div *ngIf="name?.errors?.['required']">Nome é obrigatório.</div>
                                </small>
                            </div>

                            <div class="field mb-4">
                                <label for="corporateName" class="block mb-2">Razão Social *</label>
                                <input
                                    id="corporateName"
                                    pInputText
                                    class="p-inputtext"
                                    formControlName="corporateName"
                                />
                                <small
                                    *ngIf="corporateName?.invalid && (corporateName?.dirty || corporateName?.touched)"
                                    class="p-error block mt-2"
                                >
                                    <div *ngIf="corporateName?.errors?.['required']">Razão Social é obrigatório.</div>
                                </small>
                            </div>

                            <div class="field mb-4">
                                <label for="cnpj" class="block mb-2">CNPJ *</label>
                                <p-inputmask
                                    mask="**.***.***/****-99"
                                    formControlName="cnpj"
                                    placeholder="**.***.***/****-99"
                                />
                                <small
                                    *ngIf="cnpj?.invalid && (cnpj?.dirty || cnpj?.touched)"
                                    class="p-error block mt-2"
                                >
                                    <div *ngIf="cnpj?.errors?.['required']">CNPJ é obrigatório.</div>
                                    <div *ngIf="cnpj?.errors?.['pattern']">
                                        CNPJ deve conter apenas números e letras (maiúsculas).
                                    </div>
                                </small>
                            </div>

                            <div class="field mb-4">
                                <label for="companyId" class="block mb-2">Código de Controle *</label>
                                <p-input-mask mask="999999" formControlName="companyId" placeholder="100054" readonly />
                                <small
                                    *ngIf="companyId?.invalid && (companyId?.dirty || companyId?.touched)"
                                    class="p-error block mt-2"
                                >
                                    <div *ngIf="companyId?.errors?.['required']">Código da empresa é obrigatório.</div>
                                    <div *ngIf="companyId?.errors?.['pattern']">
                                        Código deve conter exatamente 6 dígitos numéricos.
                                    </div>
                                </small>
                            </div>

                            <div class="flex mt-4">
                                <p-button type="submit" label="Salvar" [disabled]="form.invalid || pending">
                                    <i *ngIf="pending" class="pi pi-spin pi-spinner"></i>
                                    <i *ngIf="!pending" class="pi pi-save"></i>
                                </p-button>
                            </div>

                            <small *ngIf="showError" class="text-red-500">
                                Houve um erro, verifique se o código de controle já existe.
                            </small>
                        </form>
                    </p-tabpanel>
                    <p-tabpanel *ngIf="canManageServices" value="1">
                        <div *ngFor="let service of serviceOptions" class="flex items-center gap-3 mb-3">
                            <p-toggleswitch
                                #toggle
                                [inputId]="'service-' + service.value"
                                [ngModel]="hasService(service.value)"
                                (onChange)="onToggleService(service.value, $event.checked, toggle)"
                                [disabled]="pendingServices"
                            />
                            <label [for]="'service-' + service.value">{{ service.label }}</label>
                        </div>
                        <small *ngIf="servicesError" class="text-red-500">{{ servicesError }}</small>
                    </p-tabpanel>
                    <p-tabpanel *ngIf="canManageBilling" value="2">
                        <form [formGroup]="billingForm" (ngSubmit)="onSaveBilling()" class="p-fluid">
                            <div class="field mb-4">
                                <label for="franchiseType" class="block mb-2">Tipo de franquia</label>
                                <select id="franchiseType" formControlName="franchiseType" class="p-inputtext">
                                    <option *ngFor="let t of franchiseTypes" [value]="t.value">{{ t.label }}</option>
                                </select>
                            </div>
                            <div class="field mb-4">
                                <label for="franchiseValue" class="block mb-2">Valor Mensal (R$)</label>
                                <input
                                    id="franchiseValue"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    pInputText
                                    formControlName="franchiseValue"
                                />
                            </div>
                            <div *ngIf="isMinutos" class="field mb-4 flex items-center gap-2">
                                <input id="unlimitedMinutes" type="checkbox" formControlName="unlimitedMinutes" />
                                <label for="unlimitedMinutes">Ilimitado</label>
                            </div>
                            <ng-container *ngIf="isMinutos && !isUnlimited">
                                <div class="field mb-4">
                                    <label for="franchiseMinutes" class="block mb-2">Minutos</label>
                                    <input
                                        id="franchiseMinutes"
                                        type="number"
                                        step="1"
                                        min="0"
                                        pInputText
                                        formControlName="franchiseMinutes"
                                    />
                                </div>
                                <div class="field mb-4">
                                    <label for="exceedingMinuteRate" class="block mb-2"
                                        >Tarifa do minuto excedente (R$)</label
                                    >
                                    <input
                                        id="exceedingMinuteRate"
                                        type="number"
                                        step="0.0001"
                                        min="0"
                                        pInputText
                                        formControlName="exceedingMinuteRate"
                                    />
                                </div>
                            </ng-container>
                            <div class="field mb-4">
                                <label for="franchise0800" class="block mb-2">Franquia 0800 (R$)</label>
                                <input
                                    id="franchise0800"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    pInputText
                                    formControlName="franchise0800"
                                />
                            </div>
                            <div class="field mb-4">
                                <label for="franchise4000" class="block mb-2">Franquia 4000 (R$)</label>
                                <input
                                    id="franchise4000"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    pInputText
                                    formControlName="franchise4000"
                                />
                            </div>
                            <div class="field mb-4">
                                <label for="contractedExtensions" class="block mb-2"
                                    >Ramais contratados (opcional)</label
                                >
                                <input
                                    id="contractedExtensions"
                                    type="number"
                                    step="1"
                                    min="0"
                                    pInputText
                                    formControlName="contractedExtensions"
                                />
                            </div>
                            <p-button type="submit" label="Salvar" icon="pi pi-save" [disabled]="pendingBilling" />
                        </form>
                    </p-tabpanel>
                </p-tabpanels>
            </p-tabs>
        </p-card>
        <p-confirm-dialog />
    `
})
export class EditCompanyPage implements OnInit {
    form!: FormGroup;
    pending = false;
    showError = false;
    services: ServiceEnum[] = [];
    pendingServices = false;
    servicesError = '';
    readonly canManageServices: boolean;
    readonly canManageBilling: boolean;
    pendingBilling = false;
    billingForm!: FormGroup;
    readonly franchiseTypes: { label: string; value: FranchiseType }[] = [
        { label: 'Consumo', value: 'CONSUMO' },
        { label: 'Minutos', value: 'MINUTOS' }
    ];
    readonly serviceOptions = [
        { label: 'PABX', value: ServiceEnum.PABX },
        { label: 'IA', value: ServiceEnum.IA },
        { label: 'Vídeo', value: ServiceEnum.VIDEO },
        { label: 'Vendas', value: ServiceEnum.VENDAS },
        { label: 'SAC', value: ServiceEnum.SAC }
    ];

    constructor(
        private readonly fb: FormBuilder,
        private readonly companyService: CompanyService,
        private readonly router: Router,
        private readonly activatedRoute: ActivatedRoute,
        private readonly confirmationService: ConfirmationService,
        private readonly billingService: BillingService,
        private readonly messageService: MessageService,
        userService: UserService
    ) {
        this.canManageBilling = userService.getUser().roles.includes(RoleEnum.ROLE_SAAS_FINANCE);
        this.canManageServices = userService.getUser().roles.includes(RoleEnum.ROLE_SAAS_SUPPORT);
    }

    get name() {
        return this.form.get('name');
    }
    get companyId() {
        return this.form.get('companyId');
    }
    get cnpj() {
        return this.form.get('cnpj');
    }
    get corporateName() {
        return this.form.get('corporateName');
    }

    get isMinutos(): boolean {
        return this.billingForm?.get('franchiseType')?.value === 'MINUTOS';
    }

    get isUnlimited(): boolean {
        return !!this.billingForm?.get('unlimitedMinutes')?.value;
    }

    private loadBilling(companyId: string) {
        this.billingService
            .getCompanyBilling(companyId)
            .then((billing) => this.billingForm.patchValue(billing))
            .catch((err) => {
                if (err?.status === 404) return; // sem franquia configurada: formulário vazio
                this.messageService.add({
                    severity: 'error',
                    summary: 'Não foi possível carregar a franquia',
                    detail: err?.error?.message ?? 'Tente novamente mais tarde.',
                    life: 15_000
                });
            });
    }

    onSaveBilling() {
        this.pendingBilling = true;
        const v = this.billingForm.value;
        const minutos = v.franchiseType === 'MINUTOS';
        const ilimitado = minutos && !!v.unlimitedMinutes;
        // minutos e tarifa só valem para MINUTOS limitado
        const usaMinutos = minutos && !ilimitado;
        this.billingService
            .saveCompanyBilling(this.companyId?.value, {
                franchiseType: v.franchiseType,
                franchiseValue: Number(v.franchiseValue) || 0,
                franchiseMinutes: usaMinutos ? Number(v.franchiseMinutes) || 0 : 0,
                exceedingMinuteRate: usaMinutos ? Number(v.exceedingMinuteRate) || 0 : 0,
                unlimitedMinutes: ilimitado,
                franchise0800: Number(v.franchise0800) || 0,
                franchise4000: Number(v.franchise4000) || 0,
                contractedExtensions:
                    v.contractedExtensions === null || v.contractedExtensions === ''
                        ? null
                        : Number(v.contractedExtensions)
            })
            .then(() => this.messageService.add({ severity: 'success', summary: 'Franquia salva', life: 5_000 }))
            .catch((err) =>
                this.messageService.add({
                    severity: 'error',
                    summary: 'Não foi possível salvar a franquia',
                    detail: err?.error?.message ?? 'Tente novamente mais tarde.',
                    life: 15_000
                })
            )
            .finally(() => (this.pendingBilling = false));
    }

    ngOnInit(): void {
        this.billingForm = this.fb.group({
            franchiseType: ['CONSUMO'],
            franchiseValue: [0],
            franchiseMinutes: [0],
            exceedingMinuteRate: [0],
            franchise0800: [0],
            franchise4000: [0],
            contractedExtensions: [null as number | null],
            unlimitedMinutes: [false]
        });
        this.form = this.fb.group({
            id: ['', [Validators.required]],
            name: ['', [Validators.required]],
            corporateName: ['', [Validators.required]],
            companyId: ['', [Validators.required, Validators.pattern('^[0-9]{6}$')]],
            cnpj: [
                '',
                [
                    Validators.required,
                    Validators.pattern(String.raw`^[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-[0-9]{2}$`)
                ]
            ]
        });
        const companyId = this.activatedRoute.snapshot.paramMap.get('id')!;
        this.companyService
            .findCompanyId(companyId)
            .then((company) => {
                this.form.patchValue(company);
                this.services = company.services ?? [];
                if (this.canManageBilling) this.loadBilling(company.companyId);
            })
            .catch(() => {
                this.showError = true;
            });
    }

    hasService(service: ServiceEnum): boolean {
        return this.services.includes(service);
    }

    onToggleService(service: ServiceEnum, enabled: boolean, toggle: ToggleSwitch) {
        if (enabled) {
            this.saveServices([...this.services, service], toggle, false);
            return;
        }
        this.confirmationService.confirm({
            message: 'Desligar este serviço remove o módulo de todos os usuários da empresa. Continuar?',
            header: 'Confirmação',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Sim',
            rejectLabel: 'Não',
            accept: () =>
                this.saveServices(
                    this.services.filter((s) => s !== service),
                    toggle,
                    true
                ),
            reject: () => toggle.writeValue(true)
        });
    }

    private saveServices(services: ServiceEnum[], toggle: ToggleSwitch, previous: boolean) {
        this.pendingServices = true;
        this.servicesError = '';
        this.companyService
            .updateServices(this.companyId?.value, services)
            .then((company) => (this.services = company.services ?? services))
            .catch(() => {
                this.servicesError = 'Não foi possível atualizar os serviços.';
                toggle.writeValue(previous);
            })
            .finally(() => (this.pendingServices = false));
    }

    async onSubmit() {
        this.pending = true;
        this.showError = false;
        this.companyService
            .update(this.form.value)
            .then(() => this.router.navigate(['/pages/companies']))
            .catch(() => {
                this.showError = true;
            })
            .finally(() => (this.pending = false));
    }
}
