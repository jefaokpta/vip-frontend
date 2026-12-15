/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';
import { RecordStatus, Transcription } from '@/types/transcription';

@Injectable({ providedIn: 'root' })
export class TranscriptionService {
    private readonly BACKEND = environment.IA_BACKEND_URL;

    constructor(private readonly http: HttpClient) {}

    findByCdr(uniqueId: string): Promise<Transcription[]> {
        return executeRequest(
            this.http.get<Transcription[]>(
                `${this.BACKEND}/transcriptions/by-cdr/${encodeURIComponent(uniqueId)}`,
                httpHeaders()
            ),
            10_000
        );
    }

    /** Status das gravações das chamadas pedidas (uma página de tabela; o vip-ia aceita até 2000 por pedido). */
    findStatuses(uniqueIds: string[]): Promise<RecordStatus[]> {
        return executeRequest(
            this.http.post<RecordStatus[]>(
                `${this.BACKEND}/transcriptions/statuses`,
                { cdrUniqueIds: [...new Set(uniqueIds)] },
                httpHeaders()
            ),
            10_000
        );
    }
}
