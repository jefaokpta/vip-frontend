import { ServiceEnum } from '@/types/service-enum';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AppMenuitem } from './app.menuitem';
import { RoleEnum } from '@/types/role-enum';
import { User } from '@/types/user';
import { MenuItem } from 'primeng/api';
import { UserService } from '@/pages/users/user.service';
import { ModuleEnum } from '@/types/module-enum';
import { IaUsageService } from '@/pages/billing/ia-usage.service';

/** Texto do aviso (bolinha vermelha) no menu quando um provedor de IA está com saldo baixo. */
export const LOW_CREDITS_ALERT = 'Saldo baixo em provedor de IA';

@Component({
    selector: 'app-menu',
    standalone: true,
    imports: [CommonModule, AppMenuitem, RouterModule],
    template: `<ul class="layout-menu">
        <ng-container *ngFor="let item of filteredModel; let i = index">
            <li app-menuitem *ngIf="!item.separator" [item]="item" [index]="i" [root]="true"></li>
            <li *ngIf="item.separator" class="menu-separator"></li>
        </ng-container>
    </ul> `
})
export class AppMenu implements OnInit {
    private readonly model: MenuItem[] = [
        {
            label: 'DASHBOARDS',
            items: [
                {
                    label: 'Minhas Chamadas',
                    icon: 'pi pi-fw pi-phone',
                    roles: [RoleEnum.ROLE_COMPANY_USER],
                    routerLink: ['/']
                },
                {
                    label: 'Painel de Ramais',
                    icon: 'pi pi-fw pi-th-large',
                    roles: [RoleEnum.ROLE_COMPANY_USER],
                    module: ModuleEnum.PABX,
                    routerLink: ['/pages/peers']
                },
                {
                    label: 'Painel de Filas',
                    icon: 'pi pi-fw pi-objects-column',
                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                    module: ModuleEnum.PABX,
                    routerLink: ['/pages/queues']
                },
                {
                    label: 'Painel de Workers',
                    icon: 'pi pi-fw pi-server',
                    roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                    routerLink: ['/pages/workers']
                }
            ]
        },
        {
            label: 'SERVIÇOS',
            items: [
                {
                    label: 'PABX',
                    icon: 'pi pi-fw pi-phone',
                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                    module: ModuleEnum.PABX,
                    items: [
                        {
                            label: 'Relatórios',
                            icon: 'pi pi-fw pi-file',
                            items: [
                                {
                                    label: 'Chamadas',
                                    icon: 'pi pi-fw pi-phone',
                                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                                    routerLink: ['/pabx/call-report']
                                },
                                {
                                    label: 'URA',
                                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                                    icon: 'pi pi-fw pi-sitemap',
                                    routerLink: ['/pabx/ura-report']
                                },
                                {
                                    label: 'Pesquisa de Satisfação',
                                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                                    icon: 'pi pi-fw pi-star',
                                    routerLink: ['/pabx/survey-report']
                                },
                                {
                                    label: 'Atividade dos Membros',
                                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                                    icon: 'pi pi-fw pi-user',
                                    routerLink: ['/pabx/member-activity-report']
                                },
                                {
                                    label: 'DAC',
                                    roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                                    icon: 'pi pi-fw pi-chart-line',
                                    routerLink: ['/pabx/dac-report']
                                }
                            ]
                        },
                        {
                            label: 'Ramais',
                            icon: 'pi pi-fw pi-id-card',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/peers']
                        },
                        {
                            label: 'Grupos de Captura',
                            icon: 'pi pi-fw pi-share-alt',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/pickup-groups']
                        },
                        {
                            label: 'Grupos de Chamada',
                            icon: 'pi pi-fw pi-megaphone',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/call-groups']
                        },
                        {
                            label: 'Filas de Atendimento',
                            icon: 'pi pi-fw pi-list-check',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/queues']
                        },
                        {
                            label: 'Pausas',
                            icon: 'pi pi-fw pi-pause-circle',
                            roles: [RoleEnum.ROLE_COMPANY_USER],
                            routerLink: ['/pabx/pauses']
                        },
                        {
                            label: 'URA',
                            icon: 'pi pi-fw pi-microphone',
                            roles: [RoleEnum.ROLE_COMPANY_USER],
                            routerLink: ['/pabx/uras']
                        },
                        {
                            label: 'Pesquisa de Satisfação',
                            icon: 'pi pi-fw pi-star',
                            roles: [RoleEnum.ROLE_COMPANY_USER],
                            routerLink: ['/pabx/surveys']
                        },
                        {
                            label: 'Audios do Sistema',
                            icon: 'pi pi-fw pi-volume-up',
                            roles: [RoleEnum.ROLE_COMPANY_USER],
                            routerLink: ['/pabx/mohs']
                        },
                        {
                            label: 'Calendários',
                            icon: 'pi pi-fw pi-calendar',
                            routerLink: ['/pabx/calendars']
                        },
                        {
                            label: 'Regras de Discagem',
                            icon: 'pi pi-fw pi-directions',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/dialplans']
                        },
                        {
                            label: 'Alias de Discagem',
                            icon: 'pi pi-fw pi-tags',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/aliases']
                        },
                        {
                            label: 'Centro de Custo',
                            icon: 'pi pi-fw pi-wallet',
                            roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                            routerLink: ['/pabx/accountcodes']
                        },
                        {
                            label: 'DDR',
                            icon: 'pi pi-fw pi-hashtag',
                            roles: [RoleEnum.ROLE_TENANT_SUPPORT],
                            routerLink: ['/pabx/ddrs']
                        },
                        {
                            label: 'Rotas de Chamada',
                            icon: 'pi pi-fw pi-arrow-right-arrow-left',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/pabx/routes']
                        },
                        {
                            label: 'Troncos',
                            icon: 'pi pi-fw pi-globe',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/pabx/trunks']
                        },
                        {
                            label: 'Registers',
                            icon: 'pi pi-fw pi-key',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/pabx/register-instances']
                        },
                        {
                            label: 'Workers',
                            icon: 'pi pi-fw pi-cog',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/pabx/worker-instances']
                        }
                    ]
                },
                {
                    label: 'IA',
                    icon: 'pi pi-fw pi-sparkles',
                    items: [
                        {
                            label: 'Agentes',
                            icon: 'pi pi-fw pi-android',
                            // admin recebe todos os módulos contratados no token; supervisor precisa do módulo IA
                            roles: [RoleEnum.ROLE_COMPANY_SUPERVISOR],
                            module: ModuleEnum.IA,
                            service: ServiceEnum.IA,
                            routerLink: ['/ia/agents']
                        },
                        {
                            label: 'System Prompt',
                            icon: 'pi pi-fw pi-comment',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/ia/platform-prompt']
                        },
                        {
                            label: 'Modelos LLM',
                            icon: 'pi pi-fw pi-server',
                            roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                            routerLink: ['/ia/llm-models']
                        }
                    ]
                },
                {
                    label: 'Video Chamadas',
                    icon: 'pi pi-fw pi-video',
                    module: ModuleEnum.VIDEO,
                    items: [
                        {
                            label: 'Salas',
                            icon: 'pi pi-fw pi-desktop'
                        }
                    ]
                },
                {
                    label: 'Vendas',
                    icon: 'pi pi-fw pi-shopping-cart',
                    module: ModuleEnum.VENDAS,
                    items: [
                        {
                            label: 'Propostas',
                            icon: 'pi pi-fw pi-file-edit'
                        }
                    ]
                },
                {
                    label: 'SAC',
                    icon: 'pi pi-fw pi-headphones',
                    module: ModuleEnum.SAC,
                    items: [
                        {
                            label: 'Mensagens',
                            icon: 'pi pi-fw pi-envelope'
                        },
                        {
                            label: 'Registro',
                            icon: 'pi pi-fw pi-book'
                        }
                    ]
                }
            ]
        },
        {
            label: 'Segurança',
            icon: 'pi pi-fw pi-lock',
            items: [
                {
                    label: 'Controle de IPs',
                    roles: [RoleEnum.ROLE_TENANT_SUPPORT],
                    icon: 'pi pi-fw pi-shield',
                    routerLink: ['/pages/blocked-ips']
                }
            ]
        },
        {
            label: 'Configurações',
            icon: 'pi pi-fw pi-sliders-h',
            items: [
                {
                    label: 'Usuários',
                    icon: 'pi pi-fw pi-users',
                    roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                    routerLink: ['/pages/users']
                },
                {
                    label: 'Empresas',
                    roles: [RoleEnum.ROLE_TENANT_SUPPORT],
                    icon: 'pi pi-fw pi-building',
                    routerLink: ['/pages/companies']
                },
                {
                    label: 'Integrações',
                    roles: [RoleEnum.ROLE_COMPANY_ADMIN],
                    icon: 'pi pi-fw pi-link',
                    routerLink: ['/pages/integrations']
                },
                {
                    label: 'Tenants',
                    roles: [RoleEnum.ROLE_SAAS_SUPPORT],
                    icon: 'pi pi-fw pi-sitemap',
                    routerLink: ['/pages/tenants']
                },
                {
                    label: 'Financeiro',
                    icon: 'pi pi-fw pi-wallet',
                    roles: [RoleEnum.ROLE_SAAS_FINANCE],
                    routerLink: ['/pages/billing']
                },
                {
                    id: 'ia-usage',
                    label: 'Consumo de IA',
                    icon: 'pi pi-fw pi-chart-bar',
                    roles: [RoleEnum.ROLE_SAAS_FINANCE],
                    routerLink: ['/pages/billing/ia-usage']
                }
            ]
        }
    ];
    filteredModel: MenuItem[] = [];
    private readonly user: User;

    constructor(
        private readonly userService: UserService,
        private readonly iaUsageService: IaUsageService
    ) {
        this.user = this.userService.getUser();
    }

    ngOnInit() {
        this.filteredModel = this.filterByRole(this.model);
        void this.flagLowCredits();
    }

    /** Financeiro SaaS: marca "Consumo de IA" (e o grupo dele) quando algum provedor está com saldo baixo. */
    private async flagLowCredits(): Promise<void> {
        const parent = this.filteredModel.find((group) => group.items?.some((i) => i.id === 'ia-usage'));
        const item = parent?.items?.find((i) => i.id === 'ia-usage');
        if (!parent || !item) return;
        try {
            const credits = await this.iaUsageService.credits();
            if (credits.some((c) => c.low)) {
                item['alert'] = LOW_CREDITS_ALERT;
                parent['alert'] = LOW_CREDITS_ALERT;
            }
        } catch {
            // sem aviso quando a consulta falha: o painel mostra o motivo
        }
    }

    /**
     * Filtra uma lista de itens de menu com base nas permissões e módulos do usuário atual.
     * Realiza filtragem recursiva em todos os níveis de itens do menu (sem limite de profundidade).
     */
    private filterByRole(items: MenuItem[]): MenuItem[] {
        return items.filter((item) => {
            // Se o item não tem permissão, exclui imediatamente
            if (item['roles'] && !this.hasRole(item['roles'])) {
                return false;
            }

            // Se o usuário não tem o módulo do item, exclui imediatamente
            if (item['module'] && !this.userService.hasModule(item['module'])) {
                return false;
            }

            // Se a empresa não tem o serviço do item, exclui imediatamente
            if (item['service'] && !this.userService.hasService(item['service'])) {
                return false;
            }

            // Processa os itens filhos recursivamente, se existirem
            if (this.hasSubitems(item)) {
                item.items = this.filterByRole(item.items!);
                // Mantém o item apenas se tiver pelo menos um subitem após filtragem
                return item.items.length > 0;
            }

            return true;
        });
    }

    /**
     * Verifica se um item de menu possui subitens
     */
    private hasSubitems(item: MenuItem): boolean {
        return item.items !== undefined && Array.isArray(item.items);
    }

    /**
     * Verifica se o usuário atual possui pelo menos uma das funções necessárias
     */
    private hasRole(roles: RoleEnum[]): boolean {
        return roles.some((role: RoleEnum) => this.user.roles.includes(role));
    }
}
