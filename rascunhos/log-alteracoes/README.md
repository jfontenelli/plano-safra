# Log de alterações do plano — guardado para retomar

Em 01/12/2026 a usuária pediu para **deixar o log de alterações só em rascunho** e tirá-lo da versão atual do protótipo. Ele estava em teste desde 30/11/2026.

## Onde está o log completo, como estava

- **Marca no git: `log-alteracoes-01-12-2026`** (commit 72a50c3, o último com o log funcionando).
  Para ver um arquivo como estava: `git show log-alteracoes-01-12-2026:js/telas/04-operacoes.js`.
  Para abrir o protótipo inteiro como estava (sem mexer na branch atual): `git worktree add ../plano-safra-log log-alteracoes-01-12-2026` e abrir o `index.html` dessa pasta.
- **Nesta pasta:** `alteracoes.js` (o painel, a tabela expandida, os filtros, o registro e as alterações de exemplo; antes em `js/`) e `alteracoes.css` (os estilos `.lp-alt__col` e `.alt*`; antes no fim de `css/estilo.css`).

## Como era (regra de 30/11/2026)

**Log de alterações** (30/11/2026, em teste): o ícone de histórico (relógio com a seta voltando) no fim de cada linha do Histórico de versões e o botão **Alterações** no cabeçalho do plano abrem o painel "Alterações do plano" à direita, com as alterações de todas as versões **até a versão escolhida** (abrindo a 0.2, da 0.1 à 0.2, mesmo havendo a 0.3), da mais nova para a mais antiga, por dia: quem e quando, a versão (v0.2), onde (grupo › tarefa · talhão) e o que mudou (antes riscado → depois em negrito); a mesma mudança em vários talhões vira uma linha com "N talhões"; criação e publicação da versão em cinza ("Plano criado (versão 0.1)"). Bolinha verde no que outra pessoa mudou desde a última visita. Filtros **Usuário · Grupo · Data inicial · Data final**; **Expandir** troca o painel pela tabela quase na tela inteira (Data · Hora · Versão · Usuário · Grupo › Tarefa · Talhões · Alteração · Antes · Depois). O registro é automático a cada salvamento da versão em construção (grupos, tarefas, DAP, produtos e doses, talhões da tarefa, data prevista, plantio, talhões do plano e área planejada); nos planos de exemplo, há também alterações de exemplo de três pessoas.

O botão **Alterações** começou no cabeçalho do plano e, em 01/12/2026, passou a ser o primeiro item de **Mais ações ▾**, pouco antes de sair.

## O que saiu do protótipo (para recolocar ao retomar)

| Onde | O que saiu | Como recolocar |
|---|---|---|
| `index.html` | `<script src="js/alteracoes.js"></script>`, logo depois de `js/versoes.js` | mover `alteracoes.js` de volta para `js/` e recolocar a linha |
| `css/estilo.css` | o bloco "Log de alterações do plano", no fim | colar `alteracoes.css` no fim |
| `js/icones.js` | o ícone `historico` (relógio com a seta voltando) | copiar da marca |
| `js/versoes.js` · `salvar` | a chamada `Alteracoes.registrar(...)`, que grava em `v.log` o que mudou a cada salvamento | copiar da marca |
| `js/app.js` · `carregarPlanosExemplo` | `deExemplo: true` nos planos de exemplo (o log mostra as alterações de exemplo só neles) | copiar da marca |
| `js/telas/03-lista-planos.js` | a coluna com o ícone no fim de cada linha do Histórico de versões e o clique que abre o log | copiar da marca |
| `js/telas/04-operacoes.js` | o item **Alterações** em Mais ações e a ação `ver-alteracoes` | copiar da marca |
| `docs/DECISOES.md`, `docs/telas/03-lista-planos.md`, `docs/telas/04.0-operacoes.md` | o texto do log | voltar o texto de "Como era" |

O "Salvo · 09:57" do cabeçalho do plano, que entrou junto com o log, **continua** no protótipo.
