import { Table } from 'primeng/table';
import { RecordStatus, Transcription, TranscriptionStatus } from '@/types/transcription';

/**
 * Nome da gravação a partir da URL assinada do S3 (`.../recordings/{companyId}/{recordName}.mp3?...`).
 * É a mesma chave (`recordName`) que o vip-ia usa em cada transcrição.
 */
export function recordNameFromUrl(url: string | null): string | null {
    if (!url) return null;
    try {
        const last = new URL(url).pathname.split('/').pop() ?? '';
        const name = decodeURIComponent(last).replace(/\.mp3$/i, '');
        return name || null;
    } catch {
        return null;
    }
}

export function transcriptionsByRecord(transcriptions: Transcription[]): Map<string, Transcription> {
    return new Map(transcriptions.map((t) => [t.summary.recordName, t]));
}

/**
 * Falante 0 → "Pessoa A", 1 → "Pessoa B"... A numeração vale só dentro da mesma gravação.
 * Com nome inferido pelo LLM: "Alice (Pessoa A)", para deixar claro que o nome é uma inferência.
 */
export function speakerLabel(speaker: number, names?: Readonly<Record<string, string>>): string {
    const base = speaker >= 0 && speaker < 26 ? `Pessoa ${String.fromCharCode(65 + speaker)}` : `Pessoa ${speaker + 1}`;
    const name = names?.[String(speaker)];
    return name ? `${name} (${base})` : base;
}

/**
 * Cor do rótulo de cada falante, para distinguir quem fica do mesmo lado (A e C, B e D...).
 * Classes escritas por extenso para o Tailwind encontrá-las; a partir do 9º falante as cores se repetem.
 */
const SPEAKER_COLORS = [
    'text-blue-600 dark:text-blue-400',
    'text-emerald-600 dark:text-emerald-400',
    'text-orange-600 dark:text-orange-400',
    'text-purple-600 dark:text-purple-400',
    'text-rose-600 dark:text-rose-400',
    'text-cyan-600 dark:text-cyan-400',
    'text-amber-600 dark:text-amber-400',
    'text-fuchsia-600 dark:text-fuchsia-400'
];

export function speakerColorClass(speaker: number): string {
    return SPEAKER_COLORS[Math.abs(speaker) % SPEAKER_COLORS.length];
}

/** Falantes pares à esquerda, ímpares à direita: com mais de dois, os lados alternam. */
export function isRightSide(speaker: number): boolean {
    return speaker % 2 === 1;
}

/** Segundos desde o início da gravação em m:ss. */
export function formatOffset(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const s = total % 60;
    return `${Math.floor(total / 60)}:${s < 10 ? '0' : ''}${s}`;
}

export function transcriptionStatusText(status: TranscriptionStatus): string {
    switch (status) {
        case 'PENDING':
            return 'Transcrição na fila';
        case 'PROCESSING':
            return 'Transcrevendo...';
        case 'RETRY':
            return 'Transcrição com nova tentativa agendada';
        case 'FAILED':
            return 'Falha na transcrição';
        case 'DONE':
            return '';
    }
}

/** Estado da análise de uma chamada inteira, juntando o status de todas as suas gravações. */
export type CallAnalysisState = 'DONE' | 'IN_PROGRESS' | 'FAILED' | 'NONE';

/**
 * Ainda há trabalho (alguma gravação em PENDING, PROCESSING ou RETRY) → IN_PROGRESS.
 * Sem trabalho pendente e alguma falha → FAILED. Todas DONE → DONE. Nenhuma gravação → NONE.
 */
export function callAnalysisState(statuses: TranscriptionStatus[]): CallAnalysisState {
    if (statuses.length === 0) return 'NONE';
    if (statuses.some((s) => s === 'PENDING' || s === 'PROCESSING' || s === 'RETRY')) return 'IN_PROGRESS';
    if (statuses.includes('FAILED')) return 'FAILED';
    return 'DONE';
}

export function analysisStateByCdr(records: RecordStatus[]): Map<string, CallAnalysisState> {
    const grouped = new Map<string, TranscriptionStatus[]>();
    for (const r of records) {
        grouped.set(r.cdrUniqueId, [...(grouped.get(r.cdrUniqueId) ?? []), r.status]);
    }
    return new Map([...grouped].map(([id, statuses]) => [id, callAnalysisState(statuses)]));
}

export interface AnalysisIcon {
    readonly icon: string;
    readonly label: string;
}

/** Ícone e texto (tooltip/leitor de tela) de cada estado. Classes escritas por extenso para o Tailwind. */
export function analysisIcon(state: CallAnalysisState): AnalysisIcon {
    switch (state) {
        case 'DONE':
            return { icon: 'pi pi-check-circle text-green-500', label: 'Análise concluída' };
        case 'IN_PROGRESS':
            return { icon: 'pi pi-clock text-amber-500', label: 'Análise em andamento' };
        case 'FAILED':
            return { icon: 'pi pi-times-circle text-red-500', label: 'Falha na análise' };
        case 'NONE':
            return { icon: 'pi pi-minus-circle text-surface-400', label: 'Sem análise' };
    }
}

/** uniqueIds das linhas da página visível do p-table, já com filtro e ordenação aplicados. */
export function visibleUniqueIds(table: Table | undefined): string[] {
    if (!table) return [];
    const rows: { uniqueId?: string }[] = table.filteredValue ?? table.value ?? [];
    const first = table.first ?? 0;
    return rows
        .slice(first, first + (table.rows ?? rows.length))
        .map((row) => row.uniqueId)
        .filter((id): id is string => !!id);
}
