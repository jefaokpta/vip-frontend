import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { roleGuard } from '@/security/role-guard';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';
import { ServiceEnum } from '@/types/service-enum';
import { AgentsPage } from '@/ia/agents.page';
import { AgentFormPage } from '@/ia/agent-form.page';

/** Só empresas com o serviço IA ativo acessam as telas de IA. */
const iaServiceGuard: CanActivateFn = () =>
    inject(UserService).hasService(ServiceEnum.IA) ? true : inject(Router).createUrlTree(['/']);

export default [
    {
        path: 'agents',
        component: AgentsPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_ADMIN)],
        data: { breadcrumb: 'IA > Agentes' }
    },
    {
        path: 'agents/new',
        component: AgentFormPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_ADMIN)],
        data: { breadcrumb: 'Agentes > Novo', mode: 'new' }
    },
    {
        path: 'agents/edit/:id',
        component: AgentFormPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_ADMIN)],
        data: { breadcrumb: 'Agentes > Editar', mode: 'edit' }
    },
    {
        path: 'agents/view/:id',
        component: AgentFormPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_ADMIN)],
        data: { breadcrumb: 'Agentes > Visualizar', mode: 'view' }
    }
] as Routes;
