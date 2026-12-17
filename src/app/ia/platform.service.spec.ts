import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PlatformService } from '@/ia/platform.service';
import { environment } from '../../environments/environment';

const BASE = `${environment.IA_BACKEND_URL}/internal`;

describe('PlatformService', () => {
    let service: PlatformService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        service = TestBed.inject(PlatformService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('getPrompt faz GET /internal/platform-prompt e devolve o conteúdo', async () => {
        const p = service.getPrompt();
        const r = http.expectOne(`${BASE}/platform-prompt`);
        expect(r.request.method).toBe('GET');
        r.flush({ content: 'Responda em pt-BR.' });
        expect(await p).toBe('Responda em pt-BR.');
    });

    it('savePrompt faz PUT com { content }', async () => {
        const p = service.savePrompt('novo');
        const r = http.expectOne(`${BASE}/platform-prompt`);
        expect(r.request.method).toBe('PUT');
        expect(r.request.body).toEqual({ content: 'novo' });
        r.flush({ content: 'novo' });
        expect(await p).toBe('novo');
    });

    it('prompt dos proativos usa /internal/platform-prompt/proactive', async () => {
        const g = service.getProactivePrompt();
        const r1 = http.expectOne(`${BASE}/platform-prompt/proactive`);
        expect(r1.request.method).toBe('GET');
        r1.flush({ content: 'proativo' });
        expect(await g).toBe('proativo');
        const s = service.saveProactivePrompt('novo');
        const r2 = http.expectOne(`${BASE}/platform-prompt/proactive`);
        expect(r2.request.method).toBe('PUT');
        expect(r2.request.body).toEqual({ content: 'novo' });
        r2.flush({ content: 'novo' });
        expect(await s).toBe('novo');
    });

    it('prompt de locutores usa /internal/platform-prompt/speakers', async () => {
        const g = service.getSpeakersPrompt();
        http.expectOne(`${BASE}/platform-prompt/speakers`).flush({ content: 'ident' });
        expect(await g).toBe('ident');
        const s = service.saveSpeakersPrompt('novo');
        const r = http.expectOne(`${BASE}/platform-prompt/speakers`);
        expect(r.request.method).toBe('PUT');
        expect(r.request.body).toEqual({ content: 'novo' });
        r.flush({ content: 'novo' });
        expect(await s).toBe('novo');
    });

    it('listModels faz GET /internal/llm-models', async () => {
        const models = [{ model: 'a/b', priority: 1, active: true }];
        const p = service.listModels();
        const r = http.expectOne(`${BASE}/llm-models`);
        expect(r.request.method).toBe('GET');
        r.flush(models);
        expect(await p).toEqual(models);
    });

    it('saveModels faz PUT com a lista na ordem', async () => {
        const p = service.saveModels(['x/1', 'y/2']);
        const r = http.expectOne(`${BASE}/llm-models`);
        expect(r.request.method).toBe('PUT');
        expect(r.request.body).toEqual([{ model: 'x/1' }, { model: 'y/2' }]);
        r.flush([]);
        await p;
    });

    it('getPriceLimit faz GET /internal/llm-price-limit', async () => {
        const p = service.getPriceLimit();
        const r = http.expectOne(`${BASE}/llm-price-limit`);
        expect(r.request.method).toBe('GET');
        r.flush({ maxPromptPrice: 0.15, maxCompletionPrice: 0.4 });
        expect(await p).toEqual({ maxPromptPrice: 0.15, maxCompletionPrice: 0.4 });
    });

    it('savePriceLimit faz PUT com os dois valores', async () => {
        const p = service.savePriceLimit({ maxPromptPrice: 0.15, maxCompletionPrice: null });
        const r = http.expectOne(`${BASE}/llm-price-limit`);
        expect(r.request.method).toBe('PUT');
        expect(r.request.body).toEqual({ maxPromptPrice: 0.15, maxCompletionPrice: null });
        r.flush({ maxPromptPrice: 0.15, maxCompletionPrice: null });
        await p;
    });
});
