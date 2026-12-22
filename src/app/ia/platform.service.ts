import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';
import { EmbeddingConfig, LlmModel, LlmPriceLimit } from '@/types/platform';

const TIMEOUT = 10_000;

/** Configurações de IA globais da plataforma (só SAAS_SUPPORT+): system prompt e modelos LLM. */
@Injectable({ providedIn: 'root' })
export class PlatformService {
    private readonly url = `${environment.IA_BACKEND_URL}/internal`;

    constructor(private readonly http: HttpClient) {}

    async getPrompt(): Promise<string> {
        const res = await executeRequest(
            this.http.get<{ content: string }>(`${this.url}/platform-prompt`, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    async savePrompt(content: string): Promise<string> {
        const res = await executeRequest(
            this.http.put<{ content: string }>(`${this.url}/platform-prompt`, { content }, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    /** System prompt dos agentes proativos (recebem respostas de outro agente, não transcrição). */
    async getProactivePrompt(): Promise<string> {
        const res = await executeRequest(
            this.http.get<{ content: string }>(`${this.url}/platform-prompt/proactive`, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    async saveProactivePrompt(content: string): Promise<string> {
        const res = await executeRequest(
            this.http.put<{ content: string }>(`${this.url}/platform-prompt/proactive`, { content }, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    /** Prompt de identificação dos nomes dos locutores (roda antes dos agentes por chamada). */
    async getSpeakersPrompt(): Promise<string> {
        const res = await executeRequest(
            this.http.get<{ content: string }>(`${this.url}/platform-prompt/speakers`, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    async saveSpeakersPrompt(content: string): Promise<string> {
        const res = await executeRequest(
            this.http.put<{ content: string }>(`${this.url}/platform-prompt/speakers`, { content }, httpHeaders()),
            TIMEOUT
        );
        return res.content;
    }

    listModels(): Promise<LlmModel[]> {
        return executeRequest(this.http.get<LlmModel[]>(`${this.url}/llm-models`, httpHeaders()), TIMEOUT);
    }

    /** Substitui a lista inteira; a ordem do array define a prioridade. */
    saveModels(models: string[]): Promise<LlmModel[]> {
        return executeRequest(
            this.http.put<LlmModel[]>(
                `${this.url}/llm-models`,
                models.map((model) => ({ model })),
                httpHeaders()
            ),
            TIMEOUT
        );
    }

    getPriceLimit(): Promise<LlmPriceLimit> {
        return executeRequest(this.http.get<LlmPriceLimit>(`${this.url}/llm-price-limit`, httpHeaders()), TIMEOUT);
    }

    /** Teto de preço por provedor (`provider.max_price` do OpenRouter), em US$ por milhão de tokens. */
    savePriceLimit(limit: LlmPriceLimit): Promise<LlmPriceLimit> {
        return executeRequest(
            this.http.put<LlmPriceLimit>(`${this.url}/llm-price-limit`, limit, httpHeaders()),
            TIMEOUT
        );
    }

    getEmbeddingConfig(): Promise<EmbeddingConfig> {
        return executeRequest(this.http.get<EmbeddingConfig>(`${this.url}/embedding-config`, httpHeaders()), TIMEOUT);
    }

    /** `confirmModelChange` é exigido pelo vip-ia para trocar modelo ou dimensões de uma busca já ligada. */
    saveEmbeddingConfig(config: EmbeddingConfig & { confirmModelChange: boolean }): Promise<EmbeddingConfig> {
        return executeRequest(
            this.http.put<EmbeddingConfig>(`${this.url}/embedding-config`, config, httpHeaders()),
            TIMEOUT
        );
    }
}
