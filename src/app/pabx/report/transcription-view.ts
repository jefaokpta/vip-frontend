import { Transcription, TranscriptionStatus } from '@/types/transcription';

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

/** Falante 0 → "Pessoa A", 1 → "Pessoa B"... A numeração vale só dentro da mesma gravação. */
export function speakerLabel(speaker: number): string {
    return speaker >= 0 && speaker < 26 ? `Pessoa ${String.fromCharCode(65 + speaker)}` : `Pessoa ${speaker + 1}`;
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
