/** Modelo LLM global da plataforma (OpenRouter); `priority` 1 é tentado primeiro. */
export interface LlmModel {
    readonly model: string;
    readonly priority: number;
    readonly active: boolean;
}
