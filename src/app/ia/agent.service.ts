import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';
import { Agent, AgentRequest, AutoDirection, ProactiveLatest } from '@/types/agent';

const TIMEOUT = 10_000;

@Injectable({ providedIn: 'root' })
export class AgentService {
    private readonly url = `${environment.IA_BACKEND_URL}/agents`;

    constructor(private readonly http: HttpClient) {}

    list(): Promise<Agent[]> {
        return executeRequest(this.http.get<Agent[]>(this.url, httpHeaders()), TIMEOUT);
    }

    get(id: number): Promise<Agent> {
        return executeRequest(this.http.get<Agent>(`${this.url}/${id}`, httpHeaders()), TIMEOUT);
    }

    create(request: AgentRequest): Promise<Agent> {
        return executeRequest(this.http.post<Agent>(this.url, request, httpHeaders()), TIMEOUT);
    }

    update(id: number, request: AgentRequest): Promise<Agent> {
        return executeRequest(this.http.put<Agent>(`${this.url}/${id}`, request, httpHeaders()), TIMEOUT);
    }

    delete(id: number): Promise<void> {
        return executeRequest(this.http.delete<void>(`${this.url}/${id}`, httpHeaders()), TIMEOUT);
    }

    /** Liga o automático (ou troca a direção, se já estiver ligado). */
    enableAuto(id: number, direction: AutoDirection): Promise<void> {
        return executeRequest(this.http.put<void>(`${this.url}/${id}/auto`, { direction }, httpHeaders()), TIMEOUT);
    }

    disableAuto(id: number): Promise<void> {
        return executeRequest(this.http.delete<void>(`${this.url}/${id}/auto`, httpHeaders()), TIMEOUT);
    }

    /** Cópia própria (privada e editável) de um agente visível, como um de outra empresa. */
    copy(agent: Agent): Promise<Agent> {
        return this.create({
            name: `Cópia de ${agent.name}`,
            description: agent.description,
            prompt: agent.prompt,
            outputType: agent.outputType,
            outputLabels: agent.outputLabels,
            outputSchema: agent.outputSchema,
            visibility: 'PRIVATE',
            active: true,
            kind: 'PER_CALL',
            sourceAgentId: null,
            scheduleHours: null,
            scheduleDays: null
        });
    }

    /** Último resultado de cada agente proativo da empresa (tela inicial). */
    proactiveLatest(): Promise<ProactiveLatest[]> {
        return executeRequest(
            this.http.get<ProactiveLatest[]>(`${environment.IA_BACKEND_URL}/proactive-runs/latest`, httpHeaders()),
            TIMEOUT
        );
    }
}
