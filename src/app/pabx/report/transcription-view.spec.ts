import {
    analysisIcon,
    analysisStateByCdr,
    callAnalysisState,
    formatOffset,
    isRightSide,
    recordNameFromUrl,
    speakerColorClass,
    speakerLabel,
    transcriptionStatusText,
    transcriptionsByRecord
} from '@/pabx/report/transcription-view';
import { RecordStatus, Transcription } from '@/types/transcription';

describe('transcription-view', () => {
    it('extrai o recordName da URL assinada do S3', () => {
        const url =
            'https://bucket.s3.amazonaws.com/recordings/100023/20261215-101500-abc.mp3?X-Amz-Signature=xyz&X-Amz-Expires=3600';
        expect(recordNameFromUrl(url)).toBe('20261215-101500-abc');
    });

    it('decodifica caracteres escapados no nome', () => {
        expect(recordNameFromUrl('https://h/recordings/1/a%2Bb.mp3?x=1')).toBe('a+b');
    });

    it('devolve null para URL ausente ou invalida', () => {
        expect(recordNameFromUrl(null)).toBeNull();
        expect(recordNameFromUrl('nao e url')).toBeNull();
    });

    it('indexa as transcricoes pelo recordName', () => {
        const t = { summary: { recordName: 'rec-1' } } as unknown as Transcription;
        expect(transcriptionsByRecord([t]).get('rec-1')).toBe(t);
    });

    it('nomeia os falantes por letra', () => {
        expect(speakerLabel(0)).toBe('Pessoa A');
        expect(speakerLabel(1)).toBe('Pessoa B');
        expect(speakerLabel(2)).toBe('Pessoa C');
    });

    it('speakerLabel com nome identificado mostra "Nome (Pessoa X)"', () => {
        const names = { '0': 'Alice' };
        expect(speakerLabel(0, names)).toBe('Alice (Pessoa A)');
        expect(speakerLabel(1, names)).toBe('Pessoa B');
        expect(speakerLabel(1, undefined)).toBe('Pessoa B');
    });

    it('da cores diferentes a falantes do mesmo lado', () => {
        expect(speakerColorClass(0)).not.toBe(speakerColorClass(2));
        expect(speakerColorClass(1)).not.toBe(speakerColorClass(3));
        const firstEight = new Set([0, 1, 2, 3, 4, 5, 6, 7].map(speakerColorClass));
        expect(firstEight.size).toBe(8);
    });

    it('alterna os lados pela paridade do falante', () => {
        expect(isRightSide(0)).toBeFalse();
        expect(isRightSide(1)).toBeTrue();
        expect(isRightSide(2)).toBeFalse();
    });

    it('formata o instante em m:ss', () => {
        expect(formatOffset(9.18)).toBe('0:09');
        expect(formatOffset(75.9)).toBe('1:15');
        expect(formatOffset(-1)).toBe('0:00');
    });

    it('descreve os status que nao sao DONE', () => {
        expect(transcriptionStatusText('PENDING')).toBe('Transcrição na fila');
        expect(transcriptionStatusText('FAILED')).toBe('Falha na transcrição');
        expect(transcriptionStatusText('DONE')).toBe('');
    });

    it('resume o estado da chamada pelas suas gravacoes', () => {
        expect(callAnalysisState([])).toBe('NONE');
        expect(callAnalysisState(['DONE', 'DONE'])).toBe('DONE');
        expect(callAnalysisState(['DONE', 'PENDING'])).toBe('IN_PROGRESS');
        expect(callAnalysisState(['FAILED', 'PROCESSING'])).toBe('IN_PROGRESS');
        expect(callAnalysisState(['RETRY'])).toBe('IN_PROGRESS');
        expect(callAnalysisState(['DONE', 'FAILED'])).toBe('FAILED');
    });

    it('agrupa os status por chamada', () => {
        const records: RecordStatus[] = [
            { cdrUniqueId: 'a', recordName: 'a-1', status: 'DONE' },
            { cdrUniqueId: 'a', recordName: 'a-2', status: 'PENDING' },
            { cdrUniqueId: 'b', recordName: 'b-1', status: 'FAILED' }
        ];
        const states = analysisStateByCdr(records);
        expect(states.get('a')).toBe('IN_PROGRESS');
        expect(states.get('b')).toBe('FAILED');
        expect(states.has('c')).toBeFalse();
    });

    it('cada estado tem icone e texto proprios', () => {
        expect(analysisIcon('DONE').icon).toContain('pi-check-circle');
        expect(analysisIcon('IN_PROGRESS').icon).toContain('pi-clock');
        expect(analysisIcon('FAILED').icon).toContain('pi-times-circle');
        expect(analysisIcon('NONE').label).toBe('Sem análise');
    });
});
