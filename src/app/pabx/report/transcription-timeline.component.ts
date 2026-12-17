/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Tag } from 'primeng/tag';
import { Transcription } from '@/types/transcription';
import {
    formatOffset,
    isRightSide,
    speakerColorClass,
    speakerLabel,
    transcriptionStatusText
} from '@/pabx/report/transcription-view';

/** Transcrição de uma interação, recolhida por padrão: um balão por turno, cada falante de um lado. */
@Component({
    selector: 'app-transcription-timeline',
    standalone: true,
    imports: [Tag],
    template: `
        @if (loading) {
            <span class="text-sm text-gray-400">Carregando transcrição...</span>
        } @else if (!transcription) {
            <span class="text-sm text-gray-400">Transcrição indisponível</span>
        } @else if (transcription.summary.status !== 'DONE') {
            <div class="flex items-center gap-2 text-sm">
                <p-tag
                    [value]="statusText(transcription.summary.status)"
                    [severity]="transcription.summary.status === 'FAILED' ? 'danger' : 'secondary'"
                />
            </div>
        } @else if (transcription.utterances.length === 0) {
            <span class="text-sm text-gray-400">Nenhuma fala detectada.</span>
        } @else {
            <button
                type="button"
                class="self-start inline-flex items-center gap-2 text-sm text-primary hover:underline cursor-pointer"
                [attr.aria-expanded]="expanded"
                (click)="expanded = !expanded"
            >
                <i [class]="expanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" aria-hidden="true"></i>
                {{ expanded ? 'Ocultar transcrição' : 'Ver transcrição' }}
                <span class="text-gray-400">({{ transcription.utterances.length }} falas)</span>
            </button>
        }
        @if (expanded && transcription?.summary?.status === 'DONE' && transcription!.utterances.length > 0) {
            <div class="flex flex-col gap-2 border-t border-surface-200 dark:border-surface-700 pt-3">
                @for (utterance of transcription!.utterances; track $index) {
                    <div class="flex" [class.justify-end]="isRightSide(utterance.speaker)">
                        <div
                            class="max-w-[80%] rounded-xl px-3 py-2 flex flex-col gap-1"
                            [class]="
                                isRightSide(utterance.speaker)
                                    ? 'bg-primary-50 dark:bg-primary-900/30 items-end text-right'
                                    : 'bg-surface-100 dark:bg-surface-800'
                            "
                        >
                            <div class="flex items-center gap-2 text-xs text-gray-500">
                                <span class="font-semibold" [class]="speakerColorClass(utterance.speaker)">{{
                                    speakerLabel(utterance.speaker, transcription!.speakerNames)
                                }}</span>
                                <button
                                    type="button"
                                    class="inline-flex items-center gap-1 hover:underline hover:text-primary cursor-pointer"
                                    title="Ouvir a partir deste ponto"
                                    [attr.aria-label]="'Ouvir a partir de ' + formatOffset(utterance.startSeconds)"
                                    (click)="seek.emit(utterance.startSeconds)"
                                >
                                    <i class="pi pi-play-circle" aria-hidden="true"></i>
                                    {{ formatOffset(utterance.startSeconds) }}
                                </button>
                            </div>
                            <span class="whitespace-pre-line">{{ utterance.content }}</span>
                        </div>
                    </div>
                }
            </div>
        }
    `
})
export class TranscriptionTimeline {
    @Input() transcription: Transcription | undefined;
    @Input() loading = false;
    /** Segundos desde o início da gravação, para posicionar o player. */
    @Output() seek = new EventEmitter<number>();
    /** Começa recolhida para não poluir a tela quando a chamada tem várias interações. */
    expanded = false;

    protected readonly speakerLabel = speakerLabel;
    protected readonly speakerColorClass = speakerColorClass;
    protected readonly isRightSide = isRightSide;
    protected readonly formatOffset = formatOffset;
    protected readonly statusText = transcriptionStatusText;
}
