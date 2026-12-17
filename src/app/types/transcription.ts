export type TranscriptionStatus = 'PENDING' | 'PROCESSING' | 'RETRY' | 'DONE' | 'FAILED';

export interface TranscriptionSummary {
    readonly id: number;
    readonly cdrUniqueId: string;
    readonly recordName: string;
    readonly status: TranscriptionStatus;
    readonly callStartTime: string;
    readonly src: string;
    readonly destination: string;
    readonly peer: string;
    readonly disposition: string;
    readonly callDuration: number;
    readonly audioSeconds: number | null;
    readonly attempts: number;
    readonly lastError: string | null;
}

export interface TranscriptionUtterance {
    readonly speaker: number;
    readonly startSeconds: number;
    readonly endSeconds: number;
    readonly content: string;
}

/** Resultado de um agente de IA sobre a transcrição. */
export interface AgentRun {
    readonly id: number;
    readonly agentId: number;
    readonly agentName: string;
    readonly agentVersion: number;
    readonly status: TranscriptionStatus;
    readonly resultText: string | null;
    readonly createdAt: string;
}

export interface Transcription {
    readonly summary: TranscriptionSummary;
    readonly transcript: string | null;
    readonly language: string | null;
    readonly model: string | null;
    readonly utterances: TranscriptionUtterance[];
    readonly agentRuns: AgentRun[];
    /** Nomes inferidos por locutor ("0" = Pessoa A); só os identificados. */
    readonly speakerNames?: Readonly<Record<string, string>>;
}

/** Status de uma gravação (`POST /transcriptions/statuses`), sem texto nem turnos. */
export interface RecordStatus {
    readonly cdrUniqueId: string;
    readonly recordName: string;
    readonly status: TranscriptionStatus;
}
