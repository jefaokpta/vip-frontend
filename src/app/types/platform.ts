/** Modelo LLM global da plataforma (OpenRouter); `priority` 1 é tentado primeiro. */
export interface LlmModel {
    readonly model: string;
    readonly priority: number;
    readonly active: boolean;
}

/** Preço máximo por provedor no OpenRouter, em US$ por milhão de tokens; `null` = sem limite. */
export interface LlmPriceLimit {
    maxPromptPrice: number | null;
    maxCompletionPrice: number | null;
}
