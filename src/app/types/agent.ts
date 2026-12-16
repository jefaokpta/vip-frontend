export type AgentVisibility = 'PRIVATE' | 'PUBLIC';

/** Em quais chamadas o automático roda: entrada, saída ou ambas. */
export type AutoDirection = 'INBOUND' | 'OUTBOUND' | 'BOTH';

/** Agente de IA como o vip-ia devolve; `editable` só é true para a empresa dona. */
export interface Agent {
    readonly id: number;
    readonly name: string;
    readonly description: string | null;
    readonly prompt: string;
    readonly outputType: string;
    readonly outputLabels: string | null;
    readonly outputSchema: string | null;
    readonly visibility: AgentVisibility;
    readonly version: number;
    readonly active: boolean;
    readonly platform: boolean;
    readonly editable: boolean;
    readonly autoEnabled: boolean;
    /** null quando o automático está desligado. */
    readonly autoDirection: AutoDirection | null;
}

/**
 * Criação/edição. Modelos LLM são da plataforma e não fazem parte do request.
 * A tela só cria agentes TEXT, mas preserva o tipo de saída de agentes existentes (o PUT do vip-ia sobrescreve tudo).
 */
export interface AgentRequest {
    name: string;
    description: string | null;
    prompt: string;
    outputType: string;
    outputLabels: string | null;
    outputSchema: string | null;
    visibility: AgentVisibility;
    active: boolean;
}
