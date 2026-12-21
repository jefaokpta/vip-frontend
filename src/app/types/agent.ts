export type AgentVisibility = 'PRIVATE' | 'PUBLIC';

/** Em quais chamadas o automático roda: entrada, saída ou ambas. */
export type AutoDirection = 'INBOUND' | 'OUTBOUND' | 'BOTH';

/** PER_CALL: roda em cada chamada. PROACTIVE: roda em horas marcadas sobre as respostas de outro agente no dia. */
export type AgentKind = 'PER_CALL' | 'PROACTIVE';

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
    /** Agente fixo da plataforma: não pode ser excluído, desativado, ficar privado nem trocar de origem. */
    readonly builtIn: boolean;
    readonly editable: boolean;
    readonly autoEnabled: boolean;
    /** null quando o automático está desligado. Proativo ligado é sempre BOTH (a direção vem da origem). */
    readonly autoDirection: AutoDirection | null;
    readonly kind: AgentKind;
    /** Só PROACTIVE: agente cujas respostas do dia são analisadas. */
    readonly sourceAgentId: number | null;
    /** Só PROACTIVE: horas 1..23 (Brasília). */
    readonly scheduleHours: number[];
    /** Só PROACTIVE: dias ISO 1 (segunda)..7 (domingo). */
    readonly scheduleDays: number[];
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
    kind: AgentKind;
    sourceAgentId: number | null;
    scheduleHours: number[] | null;
    scheduleDays: number[] | null;
    /** Só na criação de proativo; `false` cria desligado (padrão: ligado na empresa dona). */
    startAuto?: boolean;
}

export type ProactiveRunStatus = 'DONE' | 'FAILED';

/** Uma execução proativa concluída; `runDate` é AAAA-MM-DD e `runHour` a hora (Brasília). */
export interface ProactiveRunView {
    readonly runDate: string;
    readonly runHour: number;
    readonly status: ProactiveRunStatus;
    readonly resultText: string | null;
    readonly sourceCount: number | null;
    readonly sourceTotal: number | null;
    readonly lastError: string | null;
}

/** Último resumo com conteúdo de um agente proativo num dia (`GET /proactive-runs/daily`). */
export interface ProactiveDaily {
    readonly agentId: number;
    readonly agentName: string;
    readonly run: ProactiveRunView;
}

/** Último resultado de cada agente proativo; `previousDay` só vem quando `latest` é de hoje. */
export interface ProactiveLatest {
    readonly agentId: number;
    readonly agentName: string;
    readonly latest: ProactiveRunView;
    readonly previousDay: ProactiveRunView | null;
}
