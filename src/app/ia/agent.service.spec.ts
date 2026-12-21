import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AgentService } from '@/ia/agent.service';
import { Agent, AgentRequest } from '@/types/agent';
import { environment } from '../../environments/environment';

const URL = `${environment.IA_BACKEND_URL}/agents`;

export const AGENT: Agent = {
    id: 7,
    name: 'Resumo',
    description: 'Resume a chamada',
    prompt: 'Resuma',
    outputType: 'TEXT',
    outputLabels: null,
    outputSchema: null,
    visibility: 'PUBLIC',
    version: 1,
    active: true,
    platform: false,
    builtIn: false,
    editable: false,
    autoEnabled: false,
    autoDirection: null,
    kind: 'PER_CALL',
    sourceAgentId: null,
    scheduleHours: [],
    scheduleDays: []
};

describe('AgentService', () => {
    let service: AgentService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        service = TestBed.inject(AgentService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    const req: AgentRequest = {
        name: 'A',
        description: null,
        prompt: 'p',
        outputType: 'TEXT',
        outputLabels: null,
        outputSchema: null,
        visibility: 'PRIVATE',
        active: true,
        kind: 'PER_CALL',
        sourceAgentId: null,
        scheduleHours: null,
        scheduleDays: null
    };

    it('list faz GET /agents', async () => {
        const p = service.list();
        const r = http.expectOne(URL);
        expect(r.request.method).toBe('GET');
        r.flush([AGENT]);
        expect(await p).toEqual([AGENT]);
    });

    it('get faz GET /agents/{id}', async () => {
        const p = service.get(7);
        const r = http.expectOne(`${URL}/7`);
        expect(r.request.method).toBe('GET');
        r.flush(AGENT);
        expect(await p).toEqual(AGENT);
    });

    it('create faz POST /agents', async () => {
        const p = service.create(req);
        const r = http.expectOne(URL);
        expect(r.request.method).toBe('POST');
        expect(r.request.body).toEqual(req);
        r.flush(AGENT);
        await p;
    });

    it('update faz PUT /agents/{id}', async () => {
        const p = service.update(7, req);
        const r = http.expectOne(`${URL}/7`);
        expect(r.request.method).toBe('PUT');
        r.flush(AGENT);
        await p;
    });

    it('delete faz DELETE /agents/{id}', async () => {
        const p = service.delete(7);
        const r = http.expectOne(`${URL}/7`);
        expect(r.request.method).toBe('DELETE');
        r.flush(null);
        await p;
    });

    it('enableAuto faz PUT com a direção e disableAuto faz DELETE em /agents/{id}/auto', async () => {
        const p1 = service.enableAuto(7, 'INBOUND');
        const r1 = http.expectOne(`${URL}/7/auto`);
        expect(r1.request.method).toBe('PUT');
        expect(r1.request.body).toEqual({ direction: 'INBOUND' });
        r1.flush(null);
        await p1;
        const p2 = service.disableAuto(7);
        const r2 = http.expectOne(`${URL}/7/auto`);
        expect(r2.request.method).toBe('DELETE');
        r2.flush(null);
        await p2;
    });

    it('copy cria agente privado chamado "Cópia de <nome>"', async () => {
        const p = service.copy(AGENT);
        const r = http.expectOne(URL);
        expect(r.request.method).toBe('POST');
        expect(r.request.body).toEqual({
            name: 'Cópia de Resumo',
            description: 'Resume a chamada',
            prompt: 'Resuma',
            outputType: 'TEXT',
            outputLabels: null,
            outputSchema: null,
            visibility: 'PRIVATE',
            active: true,
            kind: 'PER_CALL',
            sourceAgentId: null,
            scheduleHours: null,
            scheduleDays: null
        });
        r.flush({ ...AGENT, id: 8 });
        expect((await p).id).toBe(8);
    });

    it('copy de proativo mantém origem e agenda e cria desligado', async () => {
        const p = service.copy({
            ...AGENT,
            kind: 'PROACTIVE',
            sourceAgentId: 3,
            scheduleHours: [8],
            scheduleDays: [1, 2],
            visibility: 'PUBLIC'
        });
        const r = http.expectOne(URL);
        expect(r.request.body).toEqual(
            jasmine.objectContaining({
                kind: 'PROACTIVE',
                sourceAgentId: 3,
                scheduleHours: [8],
                scheduleDays: [1, 2],
                visibility: 'PRIVATE',
                startAuto: false
            })
        );
        r.flush({ ...AGENT, id: 8 });
        await p;
    });
});
