# AutoDoc — documentação funcional do Plano de Safra

O **Claudinho** (Claude Code) elabora e corrige os Word das chamadas do CRM; o **Gepeto** (Codex CLI) revisa e testa
o protótipo; a **Fontenelli** decide, aprova e registra o chamado; o **AutoDoc** orquestra as filas e publica no Git.

## Iniciar

Dois cliques em **`auto-doc\interface\iniciar_autodoc.bat`**. O arquivo encontra as pastas do projeto, ativa o ambiente
virtual (se houver), confere o Python, o Git e as dependências, inicia o orquestrador e a interface **sem duplicar**
o que já estiver rodando e abre **http://127.0.0.1:8501** (acesso só neste computador).

Pode fechar a janela e a aba do navegador: o processamento continua. **Nada é processado ao abrir o AutoDoc**: cada
documentação só começa quando você clica em **Adicionar à fila**.

## Encerrar

Dois cliques em **`auto-doc\interface\parar_autodoc.bat`**. Um passo em execução volta para o início da fila do
responsável na próxima vez que o AutoDoc for iniciado (sem perder estados, comentários ou decisões).

## Onde cada coisa acontece

- **Word — revisão e discussão da documentação.** O Gepeto registra cada apontamento como comentário no trecho; o
  Claudinho responde na própria conversa (o que mudou ou por que não); o Gepeto resolve a conversa só quando a
  pendência foi solucionada (as conversas que você iniciou, você resolve). Ficam abertas para você: as não atendidas,
  as respondidas ainda não validadas, as divergências e as questões que começam com **"Para a Fontenelli:"**. Você
  responde ou comenta no Word, salva, fecha e clica em **Enviar correções** ou **Aprovar**.
- **AutoDoc › Decisões pendentes — só alterações do protótipo** que dependem da sua autorização: documentação,
  funcionalidade, problema, evidência, comportamento atual, alteração proposta, impactos e comentário. Ações:
  **Autorizar · Rejeitar · Solicitar ajustes**. Quando a necessidade nasceu de um comentário do Word, a decisão mostra
  o número do comentário. O AutoDoc não reproduz os comentários do Word.

## Páginas

- **Documentações:** filtros (busca, grupo, status, somente habilitados, limpar), cartões clicáveis (Todos · Na fila ·
  Aguardando aprovação · Aguardando CRM · Finalizados), cartões dos agentes (Editando — Claudinho; Revisando — Gepeto:
  documento, atividade, barra de progresso, percentual quando a CLI publica a lista de tarefas, tempo, rodada, tokens)
  e a tabela com as ações de cada etapa:

  | Status | Ações |
  |---|---|
  | Aguardando edição / Aguardando revisão | Adicionar à fila; na fila: Priorizar, Retirar (menu ⋯) |
  | Editando / Revisando | Em execução; Consultar detalhes |
  | Aguardando aprovação | Abrir Word · Enviar correções · **Aprovar** |
  | Aguardando CRM | Abrir Word · **Registrar chamado** |
  | Finalizado | Abrir Word · Consultar histórico |

  No topo da tabela: **Organizar fila** e **Pausar** (nada novo começa até retomar; o que está rodando termina).
- **Decisões pendentes** (com o contador), **Protótipo** (aguardando autorização, em implementação, em teste,
  aguardando aprovação, histórico; caminho do index.html do worktree para você abrir), **Fluxo de trabalho**
  (fluxograma) e **Configurações** (tema escuro ou claro, limite de rodadas, modo lote ou piloto, filas, CLIs).

## Status

| Status | Responsável | Quando |
|---|---|---|
| Aguardando edição | Claudinho | aguardando elaboração ou correção |
| Editando | Claudinho | o Claudinho está trabalhando no documento |
| Aguardando revisão | Gepeto | aguardando revisão |
| Revisando | Gepeto | o Gepeto está trabalhando no documento |
| Aguardando aprovação | Fontenelli | disponível para a sua revisão no Word e aprovação (inclui decisões do protótipo e a publicação em andamento) |
| Aguardando CRM | Fontenelli | publicado na main, sem número de chamado (sufixo `_aprovado`, chamado 00000) |
| Finalizado | — | chamado registrado (`Ch <número>_<id>_<nome>.docx`) |

**Impedimento** só aparece quando existe, com o motivo e **Tentar novamente**.

## Regras do orquestrador

- Duas filas coordenadas: o Claudinho e o Gepeto trabalham **ao mesmo tempo em documentos diferentes**, cada um em um
  documento por vez; **nunca os dois no mesmo documento**. A fila do AutoDoc publica no Git e registra o chamado.
- Ordem de cada fila: prioridade (as suas correções entram com prioridade) e ordem de chegada. Nada em execução é
  interrompido para mudar a ordem. Documento aguardando você não bloqueia os demais.
- Rodadas automáticas: limite configurável, **padrão 3** (uma rodada = correção do Claudinho + revisão do Gepeto; a
  revisão inicial não conta). Termina antes quando não há pendências relevantes. Depois do limite, o documento vem para
  você com as pendências abertas no Word. **Enviar correções** zera as rodadas.
- Limite de uso da conta (Claude ou Codex): o passo volta ao início da fila do agente, sem impedimento, e **a fila
  desse agente fica pausada**; o cartão do agente mostra "Parado: limite de uso atingido", com a previsão de volta
  quando a mensagem informa. O outro agente continua. Quando o limite voltar, clique em **Retomar** no cartão.
- Word aberto: o passo espera o arquivo ser fechado (volta à fila, sem impedimento). Alterações do protótipo: uma por
  vez em todo o AutoDoc.
- Publicação (depois de **Aprovar**): se a main mudou o protótipo ou o documento desde a revisão, o AutoDoc pede sua
  decisão antes; depois, commit só dos arquivos da documentação, conferência de conflitos, merge na main, push e
  exclusão da branch e do worktree. Falha: a branch e o worktree ficam preservados, com **Tentar novamente**.
- Um Word de trabalho por documentação (no worktree `auto-doc\temporarios\wt\<id>-<nome>`), uma branch
  `doc/<id>-<nome>` e nenhum commit antes da sua aprovação.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `documentacao/` | Word das chamadas do CRM, por grupo |
| `instrucoes/` | contexto do produto, escopo, manuais e modelo de Word |
| `decisoes/` | decisões da Fontenelli (ex.: teste piloto) e, publicadas, as decisões de produto por documento |
| `interface/` | `app.py`, `paginas.py`, `fluxograma.py`, `iniciar_autodoc.bat`, `parar_autodoc.bat` |
| `src/autodoc/` | orquestrador, fluxo, Git, Word, agentes, estado, configurações e serviços |
| `testes/` | testes técnicos (repositório Git de teste e agentes simulados) |
| `dados/` | estado, filas, progresso e configurações (local, fora do Git) |
| `temporarios/` | worktrees (`wt/`), logs e arquivos de trabalho (local, fora do Git) |

## Testes técnicos

```
cd auto-doc
python -m pytest testes -q --basetemp=..\.testes\t -p no:cacheprovider
```
Usam um repositório Git temporário com remoto próprio e **agentes simulados**: não tocam o repositório real nem os
documentos reais, e não servem de evidência da integração real com o Claude Code e o Codex.
