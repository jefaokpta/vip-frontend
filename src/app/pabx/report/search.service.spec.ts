import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SearchService } from '@/pabx/report/search.service';
import { environment } from '../../../environments/environment';

describe('SearchService', () => {
    let service: SearchService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        service = TestBed.inject(SearchService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('status consulta se a busca está ligada', async () => {
        const promise = service.status();
        http.expectOne(`${environment.IA_BACKEND_URL}/search/status`).flush({ enabled: true });
        expect(await promise).toBeTrue();
    });

    it('search envia texto e período', async () => {
        const promise = service.search({ query: 'cancelar', from: '2026-12-01', to: '2026-12-21' });
        const req = http.expectOne(`${environment.IA_BACKEND_URL}/search`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ query: 'cancelar', from: '2026-12-01', to: '2026-12-21' });
        req.flush({ results: [], coverage: { indexed: 0, total: 0 }, closestOutside: null, truncated: false });
        expect((await promise).results).toEqual([]);
    });
});
