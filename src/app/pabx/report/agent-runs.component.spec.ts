import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { Panel } from 'primeng/panel';
import { AgentRunsComponent } from '@/pabx/report/agent-runs.component';
import { AgentRun } from '@/types/transcription';

function run(overrides: Partial<AgentRun>): AgentRun {
    return {
        id: 1,
        agentId: 1,
        agentName: 'Resumo da chamada',
        agentVersion: 1,
        status: 'DONE',
        resultText: 'Cliente pediu segunda via.\nProblema resolvido.',
        createdAt: '2026-12-15T10:00:00',
        ...overrides
    };
}

describe('AgentRunsComponent', () => {
    let fixture: ComponentFixture<AgentRunsComponent>;

    function render(agentRuns: AgentRun[]): HTMLElement {
        fixture.componentRef.setInput('agentRuns', agentRuns);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [AgentRunsComponent],
            providers: [provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(AgentRunsComponent);
    });

    it('renderiza um painel por run DONE com o nome do agente', () => {
        const el = render([run({}), run({ id: 2, agentName: 'Sentimento', resultText: 'Positivo' })]);

        expect(el.querySelectorAll('p-panel').length).toBe(2);
        expect(el.textContent).toContain('Resumo da chamada');
        expect(el.textContent).toContain('Sentimento');
    });

    it('run em processamento mostra "Em processamento"', () => {
        const el = render([run({ status: 'PROCESSING', resultText: null })]);

        expect(el.textContent).toContain('Resumo da chamada');
        expect(el.textContent).toContain('Em processamento');
    });

    it('run FAILED nao aparece', () => {
        const el = render([run({ status: 'FAILED', resultText: null, agentName: 'Falhou' })]);

        expect(el.querySelectorAll('p-panel').length).toBe(0);
        expect(el.textContent).not.toContain('Falhou');
    });

    it('lista vazia nao renderiza nada', () => {
        expect(render([]).querySelectorAll('p-panel').length).toBe(0);
    });

    it('paineis iniciam recolhidos', () => {
        render([run({})]);

        const panel = fixture.debugElement.query(By.directive(Panel)).componentInstance as Panel;
        expect(panel.collapsed).toBeTrue();
    });

    it('renderiza markdown: negrito vira <strong> e não sobram asteriscos', () => {
        const el = render([run({ resultText: '**Motivo do contato:** segunda via.\n\n- item 1\n- item 2' })]);
        const strong = el.querySelector('strong');
        expect(strong?.textContent).toBe('Motivo do contato:');
        expect(el.textContent).not.toContain('**');
        expect(el.querySelectorAll('li').length).toBe(2);
    });

    it('remove HTML perigoso vindo do LLM', () => {
        const el = render([run({ resultText: 'oi <img src=x onerror="alert(1)"><script>alert(2)</script>' })]);
        expect(el.querySelector('script')).toBeNull();
        expect(el.querySelector('img')?.getAttribute('onerror') ?? null).toBeNull();
    });

    it('mostra o título "Análise de Agentes" quando há resultados', () => {
        const el = render([run({})]);
        expect(el.querySelector('h3')?.textContent?.trim()).toBe('Análise de Agentes');
    });

    it('sem resultados visíveis não mostra o título', () => {
        const el = render([run({ status: 'FAILED' })]);
        expect(el.querySelector('h3')).toBeNull();
    });
});
