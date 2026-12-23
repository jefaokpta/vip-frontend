import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { executeRequest, httpHeaders } from '@/util/utils';

export type IaUsageType = 'TRANSCRIPTION' | 'AGENT_RUN' | 'PROACTIVE_RUN' | 'SPEAKER_ID' | 'EMBEDDING';

export interface IaUsageTypeTotal {
    usageType: IaUsageType;
    records: number;
    /** US$ */
    cost: number;
}

export interface IaUsageTotals {
    from: string;
    to: string;
    /** US$ */
    total: number;
    byType: IaUsageTypeTotal[];
    /** Da empresa que mais gastou para a que menos gastou. */
    byCompany: IaCompanyUsage[];
}

export interface IaCompanyUsage {
    companyId: string;
    /** US$ */
    total: number;
    byType: Record<IaUsageType, number>;
}

/** Consumo de IA de toda a plataforma (vip-ia), só para o financeiro SaaS. */
@Injectable({ providedIn: 'root' })
export class IaUsageService {
    constructor(private readonly http: HttpClient) {}

    totals(days = 30): Promise<IaUsageTotals> {
        return executeRequest(
            this.http.get<IaUsageTotals>(
                `${environment.IA_BACKEND_URL}/internal/usage/totals?days=${days}`,
                httpHeaders()
            ),
            15_000
        );
    }
}
