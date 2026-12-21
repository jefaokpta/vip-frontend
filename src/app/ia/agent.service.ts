import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';
import { Agent, AgentRequest, AutoDirection, ProactiveDaily, ProactiveLatest } from '@/types/agent';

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

    /** Cópia própria (privada e editável) de um agente visível. A de um proativo nasce desligada, para revisão. */
    copy(agent: Agent): Promise<Agent> {
        const proactive = agent.kind === 'PROACTIVE';
        return this.create({
            name: `Cópia de ${agent.name}`,
            description: agent.description,
            prompt: agent.prompt,
            outputType: agent.outputType,
            outputLabels: agent.outputLabels,
            outputSchema: agent.outputSchema,
            visibility: 'PRIVATE',
            active: true,
            kind: agent.kind,
            sourceAgentId: agent.sourceAgentId,
            scheduleHours: proactive ? agent.scheduleHours : null,
            scheduleDays: proactive ? agent.scheduleDays : null,
            ...(proactive ? { startAuto: false } : {})
        });
    }

    /** Último resumo de cada agente proativo em cada dia do período (datas AAAA-MM-DD, relatório de chamadas). */
    proactiveDaily(from: string, to: string): Promise<ProactiveDaily[]> {
        return executeRequest(
            this.http.get<ProactiveDaily[]>(
                `${environment.IA_BACKEND_URL}/proactive-runs/daily?from=${from}&to=${to}`,
                httpHeaders()
            ),
            TIMEOUT
        );
    }

    /** Último resultado de cada agente proativo da empresa (tela inicial). */
    proactiveLatest(): Promise<ProactiveLatest[]> {
        return executeRequest(
            this.http.get<ProactiveLatest[]>(`${environment.IA_BACKEND_URL}/proactive-runs/latest`, httpHeaders()),
            TIMEOUT
        );
    }
}
