/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

/** Faixa de semelhança devolvida pela busca na conversa. */
export type SimilarityBand = 'HIGH' | 'MEDIUM' | 'LOW';

/** Período em datas de Brasília (AAAA-MM-DD), inclusivo. */
export interface ConversationSearchRequest {
    query: string;
    from: string;
    to: string;
    limit?: number;
}

export interface ConversationSearchHit {
    cdrUniqueId: string;
    callStartTime: string;
    band: SimilarityBand;
    score: number;
    excerpt: string;
    startSecond: number;
    moreMatches: number;
}

export interface ConversationSearchResponse {
    results: ConversationSearchHit[];
    /** Transcrições do período já com embedding (`indexed`) entre as concluídas (`total`). */
    coverage: { indexed: number; total: number };
    closestOutside: { cdrUniqueId: string; date: string; band: SimilarityBand } | null;
    truncated: boolean;
}

export const BAND_LABEL: Record<SimilarityBand, string> = { HIGH: 'Alta', MEDIUM: 'Média', LOW: 'Baixa' };
export const BAND_SEVERITY: Record<SimilarityBand, 'success' | 'info' | 'secondary'> = {
    HIGH: 'success',
    MEDIUM: 'info',
    LOW: 'secondary'
};
