import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { roleGuard } from '@/security/role-guard';
import { moduleGuard } from '@/security/module-guard';
import { ModuleEnum } from '@/types/module-enum';
import { UserService } from '@/pages/users/user.service';
import { RoleEnum } from '@/types/role-enum';
import { ServiceEnum } from '@/types/service-enum';
import { AgentsPage } from '@/ia/agents.page';
import { AgentFormPage } from '@/ia/agent-form.page';
import { PlatformPromptPage } from '@/ia/platform-prompt.page';
import { LlmModelsPage } from '@/ia/llm-models.page';

/** Só empresas com o serviço IA ativo acessam as telas de IA. */
const iaServiceGuard: CanActivateFn = () =>
    inject(UserService).hasService(ServiceEnum.IA) ? true : inject(Router).createUrlTree(['/']);

export default [
    {
        path: 'agents',
        component: AgentsPage,
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_SUPERVISOR), moduleGuard(ModuleEnum.IA)],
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
        canActivate: [iaServiceGuard, roleGuard(RoleEnum.ROLE_COMPANY_SUPERVISOR), moduleGuard(ModuleEnum.IA)],
        data: { breadcrumb: 'Agentes > Visualizar', mode: 'view' }
    },
    {
        path: 'platform-prompt',
        component: PlatformPromptPage,
        canActivate: [roleGuard(RoleEnum.ROLE_SAAS_SUPPORT)],
        data: { breadcrumb: 'IA > System Prompt' }
    },
    {
        path: 'llm-models',
        component: LlmModelsPage,
        canActivate: [roleGuard(RoleEnum.ROLE_SAAS_SUPPORT)],
        data: { breadcrumb: 'IA > Modelos LLM' }
    }
] as Routes;
