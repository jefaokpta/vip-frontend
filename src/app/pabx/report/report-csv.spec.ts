import { buildReportCsv, reportCsvFileName, ReportCsvRow } from '@/pabx/report/report-csv';

const HEADER = 'Data/Hora;Origem;Destino;Sentido;Status;Centro de custo;Duração (s);Duração;Custo';

function row(patch: Partial<ReportCsvRow> = {}): ReportCsvRow {
    return {
        startTime: new Date(2026, 11, 14, 9, 5, 3),
        displaySrc: '1001',
        destination: '11999990000',
        userfield: 'OUTBOUND',
        disposition: 'ANSWERED',
        costCenter: 'Vendas',
        billableSeconds: 65,
        cost: 0.345,
        ...patch
    };
}

describe('report-csv', () => {
    it('começa com BOM e cabeçalho', () => {
        expect(buildReportCsv([])).toBe('﻿' + HEADER + '\r\n');
    });

    it('formata linha', () => {
        const lines = buildReportCsv([row()]).split('\r\n');
        expect(lines[1]).toBe('14/12/2026 09:05:03;1001;11999990000;Saída;Atendida;Vendas;65;00:01:05;0,35');
    });

    it('INBOUND vira Entrada', () => {
        const lines = buildReportCsv([row({ userfield: 'INBOUND' })]).split('\r\n');
        expect(lines[1].split(';')[3]).toBe('Entrada');
    });

    it('escapa campos com ; aspas e quebra de linha', () => {
        expect(buildReportCsv([row({ costCenter: 'A;B "x"' })])).toContain(';"A;B ""x""";');
        expect(buildReportCsv([row({ costCenter: 'A\nB' })])).toContain(';"A\nB";');
    });

    it('nome do arquivo', () => {
        expect(reportCsvFileName(new Date(2026, 11, 1), new Date(2026, 11, 14))).toBe(
            'chamadas_2026-12-01_a_2026-12-14.csv'
        );
        const d = new Date(2026, 11, 14, 15, 0);
        expect(reportCsvFileName(d, d)).toBe('chamadas_2026-12-14_a_2026-12-14.csv');
    });
});
