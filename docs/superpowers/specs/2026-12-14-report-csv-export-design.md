# Exportar CSV do Relatório de Chamadas — design (curto)

## Intenção
Cliente baixa em CSV exatamente a visão atual do Relatório de Chamadas para planejar na planilha dele.

## Objetivos / não-objetivos
- Objetivo: CSV com todas as linhas visíveis (período + status + centro de custo + pesquisa + ordenação), não só a página atual.
- Não-objetivo: mudar backend, exportar XLSX/PDF, exportar detalhes de chamada.
- Anti-objetivo: CSV divergir do que a tela mostra, ou abrir quebrado no Excel pt-BR.

## Abordagens
1. **Frontend, a partir dos dados da tabela (escolhida)** — dados já estão no navegador; garante fidelidade à tela.
2. Endpoint CSV no backend — descartado: pesquisa só existe no frontend, divergiria, e mais trabalho.

## Design
- Botão "Exportar CSV" ao lado da pesquisa em `report.page.ts`; desabilitado sem linhas.
- Linhas: `dt.filteredValue ?? tableRows()`, na ordem atual da tabela (respeita sort).
- Colunas: Data/Hora, Origem, Destino, Sentido (Entrada/Saída), Status (traduzido), Centro de custo, Duração (s), Duração (hh:mm:ss), Custo.
- Formato: separador `;`, BOM UTF-8, custo com vírgula decimal sem "R$", escape de aspas/`;`/quebras.
- Nome: `chamadas_<inicio>_a_<fim>.csv` (data local, yyyy-MM-dd).
- Geração isolada em função pura (`report-csv.ts`) testável; download via Blob + link.
