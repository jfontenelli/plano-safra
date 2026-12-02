# AutoDoc — documentação funcional do Plano de Safra

O **Claudinho** (Claude Code) redige e corrige os Word das chamadas do CRM; o **Gepeto** (Codex CLI) revisa; a
aprovação final é da Fontenelli. A interface (Streamlit) mostra todos os documentos e só põe tarefas na fila; o
**orquestrador** (processo em segundo plano) executa uma tarefa por vez.

## Iniciar

Dê dois cliques em **`auto-doc\interface\iniciar_autodoc.bat`**.

O arquivo:
1. encontra sozinho as pastas do projeto (funciona de qualquer lugar);
2. ativa o ambiente virtual Python, se existir (`auto-doc\.venv` ou `.venv` na raiz do projeto);
3. confere o Python, o Git e as dependências (na primeira vez, instala as de `auto-doc\requirements.txt`);
4. inicia o orquestrador e a interface, **sem duplicar** o que já estiver rodando;
5. abre a interface no navegador: **http://127.0.0.1:8501** (acesso só neste computador).

Pode fechar a janela preta e a aba do navegador: o AutoDoc continua rodando e processando. Para voltar à interface,
abra o endereço acima ou dê dois cliques de novo no `iniciar_autodoc.bat`.

**Nenhuma documentação é processada ao abrir o AutoDoc.** O processamento só começa quando você clica em
**Iniciar processamento** no documento.

## Encerrar

Dê dois cliques em **`auto-doc\interface\parar_autodoc.bat`**. Ele encerra o orquestrador e a interface.
Se houver uma tarefa em execução, ela aparecerá como **Impedimento** com a opção **Tentar novamente** na próxima vez.

## Usar

- **Cartões** (clicáveis; filtram a tabela e acompanham o filtro de status): Todos · Na fila (aguardando edição ou
  revisão automática com tarefa na fila) · Aguardando revisão humana · Aguardando CRM · Finalizados. Embaixo,
  **Editando** (Claudinho) e **Revisando** (Gepeto), com o documento e a atividade atual, ou "Aguardando".
- **Menu** (barra lateral): Documentos · Decisões pendentes (com a quantidade) · Impedimentos (só quando existem).
- **Filtros** (barra lateral): busca, grupo, status (seleção múltipla; sem nenhum, mostra todos) e "só habilitados".
- **Documento:** status, branch e worktree, botões conforme o status e, em Detalhes, o histórico, os resultados dos
  agentes e os comentários do Word.
  - **Iniciar processamento** — só nos documentos habilitados (no piloto, só o Cadastro de Talhões).
  - **Abrir no Word** — abre a versão em trabalho (no worktree da documentação).
  - **Enviar meus comentários** — depois de comentar no Word (e fechar o arquivo): o Claudinho corrige e o Gepeto valida.
  - **Aprovar documentação** (marque "Confirmo a aprovação") — commit, conferência de conflitos, merge na main, push,
    exclusão da branch e do worktree; o status passa a **Aguardando CRM**.
  - **Registrar chamado** — informe o número; o arquivo passa a `Ch <número>_<id>_<nome>.docx` na main.
  - **Tentar novamente** — nos impedimentos que podem ser retomados.
- **Decisões pendentes:** pedidos do Gepeto ou do Claudinho (alteração do protótipo ou conflito entre fontes), com
  problema, evidência, proposta e impacto. Escreva seu comentário e clique em **Autorizar alteração** / **Aceitar
  proposta** ou **Recusar**. Depois da última decisão, o Claudinho aplica e o Gepeto valida.

Feche o documento no Word antes de pedir uma tarefa: o AutoDoc não mexe em arquivo aberto.

## Status

| Status | Responsável | Quando |
|---|---|---|
| Aguardando edição | Claudinho | aguardando elaboração ou correção pelo Claudinho |
| Editando | Claudinho | o Claudinho está processando o documento |
| Aguardando revisão automática | Gepeto | aguardando revisão pelo Gepeto |
| Revisando | Gepeto | o Gepeto está processando o documento |
| Aguardando revisão humana | Fontenelli | disponível para revisão e aprovação da Fontenelli (inclui decisões pendentes) |
| Aguardando CRM | Fontenelli | aprovado, ainda sem número de chamado (sufixo `_aprovado`, chamado 00000) |
| Finalizado | — | número de chamado registrado (`Ch <número>_…`, sem sufixo) |

**Impedimento** aparece só quando existe (no filtro de status e no menu). O sufixo do arquivo acompanha a etapa
(`_revisar_gepeto`, `_revisar_fontenelli`, `_aprovado`) e é trocado pelo orquestrador.

## Antes do teste piloto real

O processamento cria a branch a partir da **main**. A pasta `auto-doc` (documentos, manuais e código) precisa estar
na main; enquanto não estiver, **Iniciar processamento** mostra o aviso e não cria nada.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `documentacao/` | Word das chamadas do CRM, por grupo |
| `instrucoes/` | contexto do produto, escopo, manuais e modelo de Word |
| `decisoes/` | decisões da Fontenelli (ex.: teste piloto) |
| `interface/` | `app.py` (Streamlit), `iniciar_autodoc.bat`, `parar_autodoc.bat` |
| `src/autodoc/` | orquestrador, fluxo, Git, Word, agentes, estado e serviços |
| `testes/` | testes técnicos (repositório Git e agentes simulados) |
| `dados/` | estado, fila e decisões (local, fora do Git) |
| `temporarios/` | worktrees (`wt/`), logs e arquivos de trabalho (local, fora do Git) |

## Testes técnicos

```
cd auto-doc
python -m pytest testes -q --basetemp=..\.testes\t -p no:cacheprovider
```
Usam um repositório Git temporário com remoto próprio e agentes simulados: não tocam o repositório real nem os
documentos reais.
