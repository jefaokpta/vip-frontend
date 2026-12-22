/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';
import { ConversationSearchRequest, ConversationSearchResponse } from '@/types/search';

/** Busca semântica nas conversas das chamadas (vip-ia). */
@Injectable({ providedIn: 'root' })
export class SearchService {
    private readonly BACKEND = environment.IA_BACKEND_URL;

    constructor(private readonly http: HttpClient) {}

    /** A busca só existe depois que a plataforma escolhe o modelo de embedding. */
    async status(): Promise<boolean> {
        const status = await executeRequest(
            this.http.get<{ enabled: boolean }>(`${this.BACKEND}/search/status`, httpHeaders()),
            10_000
        );
        return status.enabled;
    }

    search(request: ConversationSearchRequest): Promise<ConversationSearchResponse> {
        return executeRequest(
            this.http.post<ConversationSearchResponse>(`${this.BACKEND}/search`, request, httpHeaders()),
            20_000
        );
    }
}
