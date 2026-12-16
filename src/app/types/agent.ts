export type AgentVisibility = 'PRIVATE' | 'PUBLIC';

/** Agente de IA como o vip-ia devolve; `editable` só é true para a empresa dona. */
export interface Agent {
    readonly id: number;
    readonly name: string;
    readonly description: string | null;
    readonly prompt: string;
    readonly outputType: string;
    readonly visibility: AgentVisibility;
    readonly version: number;
    readonly active: boolean;
    readonly platform: boolean;
    readonly editable: boolean;
    readonly autoEnabled: boolean;
}

/** Criação/edição. Modelos LLM são da plataforma e não fazem parte do request. */
export interface AgentRequest {
    name: string;
    description: string | null;
    prompt: string;
    outputType: 'TEXT';
    visibility: AgentVisibility;
    active: boolean;
}
