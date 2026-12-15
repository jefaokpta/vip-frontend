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
