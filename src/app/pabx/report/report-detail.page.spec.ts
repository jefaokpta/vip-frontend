import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ReportDetailPage } from '@/pabx/report/report-detail.page';
import { ReportService } from '@/pabx/report/report.service';
import { TranscriptionService } from '@/pabx/report/transcription.service';
import { AccountCodeService } from '@/pabx/accountcode/account-code.service';
import { UserService } from '@/pages/users/user.service';
import { ServiceEnum } from '@/types/service-enum';
import { CdrDetail } from '@/pabx/types/cdr-detail';
import { Transcription } from '@/types/transcription';

describe('ReportDetailPage', () => {
    let reportServiceSpy: jasmine.SpyObj<ReportService>;
    let transcriptionServiceSpy: jasmine.SpyObj<TranscriptionService>;

    const cdrFixture = {
        id: 42,
        peer: '12',
        src: '12_100023',
        destination: '1132931515',
        callerId: 'teste',
        duration: 40,
        billableSeconds: 40,
        uniqueId: '123.4',
        disposition: 'ANSWERED',
        startTime: new Date(),
        channel: 'PJSIP/WORKER1-1',
        userfield: 'OUTBOUND',
        destinationChannel: 'PJSIP/JPBX-1',
        accountCode: '1.00',
        cost: 1.0,
        interactions: [
            {
                channelSrc: { uniqueId: '123.4', peer: '12', isLeader: false },
                channelDst: null,
                recordingUrl: 'https://s3.test/recordings/100023/rec-1.mp3?X-Amz-Signature=abc',
                cost: null,
                accountCode: null,
                billableSeconds: null
            }
        ]
    } as unknown as CdrDetail;

    const transcriptionFixture = {
        summary: { id: 1, cdrUniqueId: '123.4', recordName: 'rec-1', status: 'DONE' },
        transcript: 'Olá, tudo bem? Tudo ótimo.',
        language: 'por',
        model: 'scribe_v3',
        utterances: [
            { speaker: 0, startSeconds: 1.2, endSeconds: 2.0, content: 'Olá, tudo bem?' },
            { speaker: 1, startSeconds: 65, endSeconds: 66, content: 'Tudo ótimo.' }
        ]
    } as unknown as Transcription;

    function setup(services: ServiceEnum[]) {
        reportServiceSpy = jasmine.createSpyObj('ReportService', ['findById']);
        reportServiceSpy.findById.and.resolveTo(cdrFixture);
        transcriptionServiceSpy = jasmine.createSpyObj('TranscriptionService', ['findByCdr']);
        transcriptionServiceSpy.findByCdr.and.resolveTo([transcriptionFixture]);

        TestBed.configureTestingModule({
            imports: [ReportDetailPage],
            providers: [
                provideNoopAnimations(),
                provideRouter([]),
                { provide: ReportService, useValue: reportServiceSpy },
                { provide: TranscriptionService, useValue: transcriptionServiceSpy },
                { provide: AccountCodeService, useValue: { findAll: () => Promise.resolve([]) } },
                { provide: UserService, useValue: { hasService: (s: ServiceEnum) => services.includes(s) } },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { paramMap: convertToParamMap({ id: '42' }), queryParamMap: convertToParamMap({}) }
                    }
                }
            ]
        });

        return TestBed.createComponent(ReportDetailPage);
    }

    async function loadAndExpand(fixture: ReturnType<typeof setup>) {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        fixture.nativeElement.querySelector('app-transcription-timeline button[aria-expanded]').click();
        fixture.detectChanges();
    }

    it('sem o servico IA nao busca a transcricao', async () => {
        const fixture = setup([ServiceEnum.PABX]);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(reportServiceSpy.findById).toHaveBeenCalledWith(42);
        expect(transcriptionServiceSpy.findByCdr).not.toHaveBeenCalled();
    });

    it('sem o servico IA mostra "Transcrição indisponível" na interacao', async () => {
        const fixture = setup([ServiceEnum.PABX]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Transcrição indisponível');
        expect(text).not.toContain('Carregando transcrição...');
        expect(text).not.toContain('Ver transcrição');
        expect(transcriptionServiceSpy.findByCdr).not.toHaveBeenCalled();
    });

    it('com o servico IA busca a transcricao pelo uniqueId da cdr', async () => {
        const fixture = setup([ServiceEnum.IA]);
        await loadAndExpand(fixture);

        expect(transcriptionServiceSpy.findByCdr).toHaveBeenCalledWith('123.4');
        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Olá, tudo bem?');
        expect(text).toContain('Pessoa A');
        expect(text).toContain('Pessoa B');
        expect(text).toContain('1:05');
    });

    it('mostra o turno da direita para o falante impar', async () => {
        const fixture = setup([ServiceEnum.IA]);
        await loadAndExpand(fixture);

        const rows = fixture.nativeElement.querySelectorAll('app-transcription-timeline .flex.justify-end');
        expect(rows.length).toBe(1);
        expect(rows[0].textContent).toContain('Tudo ótimo.');
    });

    it('cada falante tem o rotulo com a sua cor', async () => {
        const fixture = setup([ServiceEnum.IA]);
        await loadAndExpand(fixture);

        const labels = [...fixture.nativeElement.querySelectorAll('app-transcription-timeline span.font-semibold')];
        expect(labels.map((l: HTMLElement) => l.textContent?.trim())).toEqual(['Pessoa A', 'Pessoa B']);
        expect(labels[0].className).toContain('text-blue-600');
        expect(labels[1].className).toContain('text-emerald-600');
    });

    it('clicar no instante posiciona o player da interacao', async () => {
        const fixture = setup([ServiceEnum.IA]);
        await loadAndExpand(fixture);

        const audio: HTMLAudioElement = fixture.nativeElement.querySelector('audio');
        spyOn(audio, 'play').and.resolveTo();
        const buttons = fixture.nativeElement.querySelectorAll('app-transcription-timeline button[title]');
        expect(buttons.length).toBe(2);
        expect(buttons[1].querySelector('i.pi-play-circle')).not.toBeNull();
        expect(buttons[1].getAttribute('aria-label')).toBe('Ouvir a partir de 1:05');
        buttons[1].click();

        expect(audio.play).toHaveBeenCalled();
    });

    it('comeca recolhida e mostra so o botao com a quantidade de falas', async () => {
        const fixture = setup([ServiceEnum.IA]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Ver transcrição');
        expect(text).toContain('(2 falas)');
        expect(text).not.toContain('Olá, tudo bem?');
    });

    it('recolhe de novo ao clicar em ocultar', async () => {
        const fixture = setup([ServiceEnum.IA]);
        await loadAndExpand(fixture);
        expect(fixture.nativeElement.textContent).toContain('Ocultar transcrição');

        fixture.nativeElement.querySelector('app-transcription-timeline button[aria-expanded]').click();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).not.toContain('Olá, tudo bem?');
    });

    it('mostra o status quando a transcricao ainda nao terminou', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.resolveTo([
            { ...transcriptionFixture, summary: { ...transcriptionFixture.summary, status: 'PENDING' } }
        ]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Transcrição na fila');
    });

    it('nao mostra transcricao de outra gravacao', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.resolveTo([
            { ...transcriptionFixture, summary: { ...transcriptionFixture.summary, recordName: 'outra' } }
        ]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).not.toContain('Olá, tudo bem?');
        expect(fixture.nativeElement.textContent).toContain('Transcrição indisponível');
    });

    it('mostra "Transcrição indisponível" quando a lista vem vazia', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.resolveTo([]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Transcrição indisponível');
    });

    it('mostra carregando e nao "Transcrição indisponível" enquanto busca', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.returnValue(new Promise(() => {}));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).not.toContain('Transcrição indisponível');
        expect(fixture.nativeElement.textContent).toContain('Carregando transcrição...');
    });

    it('voltar vai para a home por padrao', () => {
        const fixture = setup([ServiceEnum.PABX]);
        expect(fixture.componentInstance.backLink).toBe('/');
    });

    it('mostra "Transcrição indisponível" quando a busca falha', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.rejectWith(new Error('rede'));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Transcrição indisponível');
    });

    it('mostra os agentes acima de Interações e Gravações', async () => {
        const fixture = setup([ServiceEnum.IA]);
        transcriptionServiceSpy.findByCdr.and.resolveTo([
            {
                ...transcriptionFixture,
                agentRuns: [
                    {
                        id: 1,
                        agentId: 1,
                        agentName: 'Resumo da chamada',
                        agentVersion: 1,
                        status: 'DONE',
                        resultText: '**Motivo:** teste',
                        createdAt: '2026-12-16T10:00:00'
                    }
                ]
            } as unknown as Transcription
        ]);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const el = fixture.nativeElement as HTMLElement;
        const panel = el.querySelector('app-agent-runs p-panel');
        const heading = Array.from(el.querySelectorAll('h3')).find((h) => h.textContent?.includes('Interações'));
        expect(panel).not.toBeNull();
        expect(heading).toBeDefined();
        expect(panel!.compareDocumentPosition(heading!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(el.querySelectorAll('app-agent-runs p-panel').length).toBe(1);
    });
});
