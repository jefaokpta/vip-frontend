/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { formatNumber } from '@angular/common';
import { dispositionTranslate, formatDate, formatDuration } from '@/pabx/report/cdr-format';
import { BAND_LABEL, SimilarityBand } from '@/types/search';

export interface ReportCsvRow {
    startTime: Date | string;
    displaySrc: string;
    destination: string;
    userfield: string;
    disposition: string;
    costCenter: string;
    billableSeconds: number;
    cost: number;
    /** Com busca na conversa ativa: faixa e trecho que casou. */
    match?: { band: SimilarityBand; excerpt: string };
}

const HEADER = [
    'Data/Hora',
    'Origem',
    'Destino',
    'Sentido',
    'Status',
    'Centro de custo',
    'Duração (s)',
    'Duração',
    'Custo'
];

function quote(text: string): string {
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Campo de texto livre: prefixa ' quando começaria uma fórmula no Excel (CSV injection). */
function escapeField(value: unknown): string {
    const text = value == null ? '' : String(value);
    return quote(text !== '-' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
}

export function buildReportCsv(rows: ReportCsvRow[]): string {
    const withMatch = rows.some((r) => r.match);
    const header = withMatch ? [...HEADER, 'Relevância', 'Trecho'] : HEADER;
    const lines = rows.map((r) =>
        [
            formatDate(r.startTime),
            r.displaySrc,
            r.destination,
            r.userfield === 'OUTBOUND' ? 'Saída' : 'Entrada',
            dispositionTranslate(r.disposition),
            r.costCenter,
            r.billableSeconds,
            formatDuration(r.billableSeconds ?? 0),
            formatNumber(r.cost ?? 0, 'en-US', '1.2-2')
                .replace(/,/g, '')
                .replace('.', ','),
            ...(withMatch ? [r.match ? BAND_LABEL[r.match.band] : '', r.match?.excerpt ?? ''] : [])
        ]
            .map(escapeField)
            .join(';')
    );
    return '﻿' + [header.join(';'), ...lines].map((l) => l + '\r\n').join('');
}

function isoDate(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function reportCsvFileName(start: Date, end: Date): string {
    return `chamadas_${isoDate(start)}_a_${isoDate(end)}.csv`;
}
