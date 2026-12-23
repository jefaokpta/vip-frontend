import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AppMenu } from '@/layout/components/app.menu';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';
import { ModuleEnum } from '@/types/module-enum';
import { ServiceEnum } from '@/types/service-enum';
import { IaUsageService, ProviderCredits } from '@/pages/billing/ia-usage.service';
import { LOW_CREDITS_ALERT } from '@/layout/components/app.menu';

describe('AppMenu', () => {
    let credits: Promise<ProviderCredits[]>;

    beforeEach(() => (credits = Promise.resolve([])));

    function buildMenu(roles: RoleEnum[], modules: ModuleEnum[], services: ServiceEnum[] = []): MenuItem[] {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                { provide: IaUsageService, useValue: { credits: () => credits } },
                {
                    provide: UserService,
                    useValue: {
                        getUser: () => ({ roles }),
                        hasModule: (m: ModuleEnum) => modules.includes(m),
                        hasService: (s: ServiceEnum) => services.includes(s)
                    }
                }
            ]
        });
        const menu = TestBed.createComponent(AppMenu).componentInstance;
        menu.ngOnInit();
        return menu.filteredModel;
    }

    function labels(items: MenuItem[]): string[] {
        return items.flatMap((i) => [i.label!, ...labels(i.items ?? [])]);
    }

    const ADMIN = [RoleEnum.ROLE_COMPANY_ADMIN, RoleEnum.ROLE_COMPANY_SUPERVISOR, RoleEnum.ROLE_COMPANY_USER];
    const SUPERVISOR = [RoleEnum.ROLE_COMPANY_SUPERVISOR, RoleEnum.ROLE_COMPANY_USER];
    const USER = [RoleEnum.ROLE_COMPANY_USER];

    it('admin sem módulo PABX não vê o item PABX, mas vê Minhas Chamadas', () => {
        const all = labels(buildMenu(ADMIN, [ModuleEnum.VIDEO]));
        expect(all).not.toContain('PABX');
        expect(all).toContain('Minhas Chamadas');
    });

    it('admin com módulo PABX vê o item PABX', () => {
        expect(labels(buildMenu(ADMIN, [ModuleEnum.PABX]))).toContain('PABX');
    });

    it('usuário com PABX não vê Painel de Filas e vê Painel de Ramais', () => {
        const all = labels(buildMenu(USER, [ModuleEnum.PABX]));
        expect(all).not.toContain('Painel de Filas');
        expect(all).toContain('Painel de Ramais');
    });

    it('usuário com PABX não vê o item PABX', () => {
        expect(labels(buildMenu(USER, [ModuleEnum.PABX]))).not.toContain('PABX');
    });

    it('supervisor com PABX vê o item PABX e o relatório de Chamadas', () => {
        const all = labels(buildMenu(SUPERVISOR, [ModuleEnum.PABX]));
        expect(all).toContain('PABX');
        expect(all).toContain('Chamadas');
    });

    it('supervisor com PABX vê os dois painéis', () => {
        const all = labels(buildMenu(SUPERVISOR, [ModuleEnum.PABX]));
        expect(all).toContain('Painel de Filas');
        expect(all).toContain('Painel de Ramais');
    });

    it('sem PABX não vê nenhum dos painéis', () => {
        const all = labels(buildMenu(SUPERVISOR, []));
        expect(all).not.toContain('Painel de Filas');
        expect(all).not.toContain('Painel de Ramais');
    });

    it('descarta grupos que ficam sem itens', () => {
        const all = labels(buildMenu(USER, []));
        expect(all).not.toContain('Configurações');
    });

    it('usuário só com SAC vê SAC e não vê Vendas, Video Chamadas nem PABX', () => {
        const all = labels(buildMenu(USER, [ModuleEnum.SAC]));
        expect(all).toContain('SAC');
        expect(all).not.toContain('Vendas');
        expect(all).not.toContain('Video Chamadas');
        expect(all).not.toContain('PABX');
    });

    it('usuário sem módulos não vê o grupo SERVIÇOS', () => {
        expect(labels(buildMenu(USER, []))).not.toContain('SERVIÇOS');
    });

    it('menu Financeiro so para ROLE_SAAS_FINANCE', () => {
        expect(labels(buildMenu(USER, []))).not.toContain('Financeiro');
        TestBed.resetTestingModule();
        expect(labels(buildMenu([...USER, RoleEnum.ROLE_SAAS_FINANCE], []))).toContain('Financeiro');
    });

    it('menu Consumo de IA so para ROLE_SAAS_FINANCE', () => {
        expect(labels(buildMenu(USER, []))).not.toContain('Consumo de IA');
        TestBed.resetTestingModule();
        expect(labels(buildMenu([...USER, RoleEnum.ROLE_SAAS_FINANCE], []))).toContain('Consumo de IA');
    });

    function find(items: MenuItem[], id: string): MenuItem | undefined {
        return items.flatMap((i) => [i, ...(i.items ?? [])]).find((i) => i.id === id);
    }

    it('marca Consumo de IA e o grupo quando algum provedor está com saldo baixo', async () => {
        const low = { provider: 'OPENROUTER', available: true, low: true, checkedAt: '' } as ProviderCredits;
        credits = Promise.resolve([low]);
        const menu = buildMenu([...USER, RoleEnum.ROLE_SAAS_FINANCE], []);
        await credits;
        await Promise.resolve();
        expect(find(menu, 'ia-usage')!['alert']).toBe(LOW_CREDITS_ALERT);
        expect(menu.find((g) => g.items?.some((i) => i.id === 'ia-usage'))!['alert']).toBe(LOW_CREDITS_ALERT);
    });

    it('sem saldo baixo ou com falha na consulta, sem aviso', async () => {
        credits = Promise.reject(new Error('fora'));
        const menu = buildMenu([...USER, RoleEnum.ROLE_SAAS_FINANCE], []);
        await credits.catch(() => undefined);
        await Promise.resolve();
        expect(find(menu, 'ia-usage')!['alert']).toBeUndefined();
    });

    it('admin com serviço IA vê IA e Agentes, sem System Prompt e Modelos LLM', () => {
        const all = labels(buildMenu(ADMIN, [ModuleEnum.IA], [ServiceEnum.IA]));
        expect(all).toContain('IA');
        expect(all).toContain('Agentes');
        expect(all).not.toContain('System Prompt');
        expect(all).not.toContain('Modelos LLM');
    });

    it('SAAS_SUPPORT sem serviço IA vê System Prompt e Modelos LLM, sem Agentes', () => {
        const all = labels(buildMenu([...ADMIN, RoleEnum.ROLE_SAAS_SUPPORT], [], []));
        expect(all).toContain('IA');
        expect(all).toContain('System Prompt');
        expect(all).toContain('Modelos LLM');
        expect(all).not.toContain('Agentes');
    });

    it('SAAS_SUPPORT com serviço IA vê os três itens de IA', () => {
        const all = labels(buildMenu([...ADMIN, RoleEnum.ROLE_SAAS_SUPPORT], [ModuleEnum.IA], [ServiceEnum.IA]));
        expect(all).toEqual(jasmine.arrayContaining(['Agentes', 'System Prompt', 'Modelos LLM']));
    });

    it('supervisor com módulo IA vê Agentes', () => {
        expect(labels(buildMenu(SUPERVISOR, [ModuleEnum.IA], [ServiceEnum.IA]))).toContain('Agentes');
    });

    it('supervisor sem módulo IA e usuário com módulo IA não veem Agentes', () => {
        expect(labels(buildMenu(SUPERVISOR, [ModuleEnum.PABX], [ServiceEnum.IA]))).not.toContain('Agentes');
        TestBed.resetTestingModule();
        expect(labels(buildMenu(USER, [ModuleEnum.IA], [ServiceEnum.IA]))).not.toContain('Agentes');
    });

    it('admin sem serviço IA não vê IA', () => {
        expect(labels(buildMenu(ADMIN, [ModuleEnum.PABX], [ServiceEnum.PABX]))).not.toContain('IA');
    });

    it('supervisor com serviço IA não vê IA', () => {
        expect(labels(buildMenu(SUPERVISOR, [ModuleEnum.PABX], [ServiceEnum.IA]))).not.toContain('IA');
    });
});
