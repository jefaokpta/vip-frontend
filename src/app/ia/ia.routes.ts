import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { roleGuard } from '@/security/role-guard';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';
import { ServiceEnum } from '@/types/service-enum';
import { AgentsPage } from '@/ia/agents.page';

/** Só empresas com o serviço IA ativo acessam as telas de IA. */
const iaServiceGuard: CanActivateFn = () =>
    inject(UserService).hasService(ServiceEnum.IA) ? true : inject(Router).createUrlTree(['/']);

export default [
    {
        path: 'agents',
        component: AgentsPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_ADMIN)],
        data: { breadcrumb: 'IA > Agentes' }
    }
] as Routes;
