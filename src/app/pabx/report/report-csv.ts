/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { formatNumber } from '@angular/common';
import { dispositionTranslate, formatDate, formatDuration } from '@/pabx/report/cdr-format';

export interface ReportCsvRow {
    startTime: Date | string;
    displaySrc: string;
    destination: string;
    userfield: string;
    disposition: string;
    costCenter: string;
    billableSeconds: number;
    cost: number;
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

class ExcelText {
    constructor(readonly value: string | null | undefined) {}
}

function quote(text: string): string {
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Campo de texto livre: prefixa ' quando começaria uma fórmula no Excel (CSV injection). */
function escapeField(value: unknown): string {
    const text = value == null ? '' : String(value);
    return quote(text !== '-' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
}

/** Telefone como literal de texto ="..." para o Excel não perder zero à esquerda, '+' ou dígitos. */
function excelText(value: string | null | undefined): string {
    return quote(`="${(value ?? '').replace(/"/g, '""')}"`);
}

export function buildReportCsv(rows: ReportCsvRow[]): string {
    const lines = rows.map((r) =>
        [
            formatDate(r.startTime),
            new ExcelText(r.displaySrc),
            new ExcelText(r.destination),
            r.userfield === 'OUTBOUND' ? 'Saída' : 'Entrada',
            dispositionTranslate(r.disposition),
            r.costCenter,
            r.billableSeconds,
            formatDuration(r.billableSeconds ?? 0),
            formatNumber(r.cost ?? 0, 'en-US', '1.2-2')
                .replace(/,/g, '')
                .replace('.', ',')
        ]
            .map((field) => (field instanceof ExcelText ? excelText(field.value) : escapeField(field)))
            .join(';')
    );
    return '﻿' + [HEADER.join(';'), ...lines].map((l) => l + '\r\n').join('');
}

function isoDate(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function reportCsvFileName(start: Date, end: Date): string {
    return `chamadas_${isoDate(start)}_a_${isoDate(end)}.csv`;
}
