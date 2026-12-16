# Menu IA → Agentes (CRUD de agentes da empresa)

## Intenção
Permitir que a empresa crie, edite, exclua e ligue no automático seus agentes de IA (ex.: "Resumo da chamada"),
sem depender de SQL manual. Os resultados já aparecem no detalhe da chamada.

## Decidido pelo usuário
- Menu SERVIÇOS → **IA** → **Agentes**, visível só se a empresa tem o serviço IA (`ServiceEnum.IA`).
- Visível só para `ROLE_COMPANY_ADMIN` e acima (a API do vip-ia recusa escrita para os demais).
- Visibilidade: **privado** = só a empresa dona vê; **público** = todas as empresas veem.
- Editar/excluir só pela empresa dona; para as demais o agente é somente leitura.
- Outras empresas podem **copiar** um agente público: vira um agente próprio (privado) e editável.
- Modelos LLM nunca aparecem para o usuário.

## Abordagem
Somente frontend, sem mudar o backend: a API `/agents` já entrega `editable`, `platform`, `autoEnabled`
e já aplica as regras de visibilidade/dono. Alternativa descartada: endpoint de cópia no backend — desnecessário,
a cópia é um `POST /agents` com os campos do original.

## Design
- Rota `/ia/agents`, página standalone com p-table: nome, descrição, visibilidade, ativo, tag "Plataforma"
  quando `platform`, chave **Automático** (`PUT`/`DELETE /agents/{id}/auto`).
- Ações por linha: Editar/Excluir quando `editable`; **Visualizar** + **Copiar** quando não editável.
- Formulário (p-dialog): nome, descrição, prompt (textarea), visibilidade, ativo. `outputType` fixo `TEXT`.
  Modo leitura: mesmo dialog, campos desabilitados.
- Copiar: `POST /agents` com nome `"Cópia de <nome>"`, mesmo prompt/descrição, `PRIVATE`, ativo; abre a edição da cópia.
- Excluir: confirmação; o backend desativa (soft delete), execuções antigas continuam no detalhe da chamada.
- `AgentService` colocado na pasta da feature, usando `environment.IA_BACKEND_URL`.
- Menu: o filtro passa a aceitar `service` além de `module`.

## Escolhas minhas (corrigíveis)
- Nome da cópia "Cópia de X" e cópia sempre privada.
- Selector com prefixo `p` (regra do CLAUDE.md).
- Erros da API exibidos via toast (padrão das telas existentes).
