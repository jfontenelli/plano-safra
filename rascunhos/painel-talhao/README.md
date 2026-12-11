# Painel do talhão (Plantio) — guardado para retomar

Em 09/12/2026 a usuária pediu para **deixar o painel do talhão do Plantio só em rascunho** (o painel da direita, com o gráfico "Produtividade e chuva acumulada por safra", os campos da variedade, Salvar · Cancelar e as setas "Talhão 1 de 12"). Volta se algum usuário pedir.

No lugar dele, o clique no **Talhão** ou na **Área do talhão** da tabela, ou no talhão do **Mapa**, abre o modal **Planejar plantio** só com aquele talhão (o mesmo da seleção em lote, que grava as mesmas informações). Cancelar desfaz a marcação do talhão.

## Onde está o painel completo, como estava

- **Commit `2af3111` na `main`** (09/12/2026), o último com o painel funcionando.
  Para ver o arquivo como estava: `git show 2af3111:js/telas/04-operacoes.js` (funções `painelTalhao`, `graficoHistorico`, `abrirPainel`, `passarPainel`, `fecharPainel`, `confirmarDescartePainel`, `marcarSalvoPainel` e as ações `pt-*`, `painel-anterior`, `painel-proximo`, `fechar-painel`, `expandir-painel`).
  Para abrir o protótipo inteiro como estava: `git worktree add ../plano-safra-painel 2af3111` e abrir o `index.html` dessa pasta.
- O código do painel **continua no protótipo** (`js/telas/04-operacoes.js` e os estilos `.painel-talhao` em `css/estilo.css`), só desligado.

## O que mudou para desligar (para desfazer ao retomar)

| Onde | O que mudou | Como recolocar |
|---|---|---|
| `js/telas/04-operacoes.js` · `detalheSemente` | `comPainel` passou a `false` | voltar a conta do commit 2af3111 (visão Tabela ou Mapa e `ui.painelTalhao` de um talhão da fazenda) |
| `js/telas/04-operacoes.js` · `aoClicar` | o clique no Talhão/Área do talhão chama `planejarTalhao` | voltar `confirmarDescartePainel(() => abrirPainel(t))` |
| `js/telas/04-operacoes.js` · mapa do Plantio | o clique no talhão chama `planejarTalhao` (só na versão em construção) | voltar `abrirPainel(pg.talhao)` |
| `js/telas/04-operacoes.js` · `aoClicarConsulta` | saiu a exceção do Plantio (na versão atualizada, o Talhão/Área abria o painel para consulta, sem o aviso) | recolocar `if (t.closest('.tabela-variedade [data-abre-painel]')) return;` |
| `js/telas/04-operacoes.js` · tabela do Plantio | dica "Clique para planejar o plantio do T01" | voltar "Clique para abrir o painel do T01" |
| `js/telas/04-operacoes.js` | nova função `planejarTalhao` e o `sozinho` em `fecharPlantio` | pode ficar |
| `docs/DECISOES.md`, `docs/telas/04.2-operacoes-sementes.md` | o texto do painel | voltar o texto de "Como era" |

## Como era (Tela 04.2, seção 5, em 09/12/2026)


Desenho pelas imagens da usuária (20/10/2026): **resumido** (uma variedade) e **expandido** (várias variedades). **O mesmo padrão do modal Planejar plantio** (29/10/2026): ordem Variedade · Área (ha; antes %, até 09/11/2026) · Data de plantio · Pop. mil/ha ("População de plantas (mil plantas/ha)" ao passar o mouse) · Germinação (%); "Ciclo de 112 dias" embaixo da variedade; "Ex.: 95" (na germinação; a população sem exemplo desde 11/11/2026) nos campos vazios.
- Abre com o **clique em qualquer lugar da linha** do talhão (seção 4) ou clicando no talhão no **Mapa**. As linhas do talhão ficam em verde-claro na tabela.
- **Talhão a talhão (painel) e em lote (linhas marcadas + Planejar plantio) não ficam abertos juntos.** Abrir o painel com linhas marcadas **desmarca a seleção**, com o aviso "Seleção desfeita: abrindo o histórico do T05". **Marcar uma linha** (ou Marcar todos) **fecha o painel**.
- **Qual abre**: talhão sem variedade ou com uma, o **resumido**, ao lado da tabela; talhão com **mais de uma variedade**, o **expandido** (também ao chegar nele pelas setas). **+ Adicionar variedade** no resumido abre o expandido, com a linha nova. Com mais de uma variedade, o painel não reduz ("Com mais de uma variedade, o painel fica expandido").

**Resumido** (uma variedade; sem linhas separando as partes)
- **Topo**: Expandir (setas diagonais para fora), **"T01 · 120 ha"** e **✕**. Esc não fecha (29/10/2026).
- O **gráfico** "Produtividade e chuva acumulada por safra" (linha de produtividade em sc/ha em cima e barras de chuva em mm embaixo, com o valor dentro; abaixo, a variedade e a safra de cada ano) **O gráfico fica com a altura que sobra** e é o primeiro a encolher (mais baixo, com um respiro embaixo antes dos campos), para o painel caber na tela de quem usa (até um mínimo; abaixo dele, o painel rola).
- **Campos em duas linhas** (29/10/2026, para o gráfico não encolher): **Variedade** (larga; busca de variedade, "Buscar variedade"; embaixo, "Ciclo de 112 dias") e **Área (ha)** (09/11/2026; antes em %; começa na área do talhão inteiro; pode ser menor, se a variedade não ocupa o talhão todo; no máximo a área do talhão); embaixo, **Data de plantio** (dd/mm/aaaa, com o calendário; fora da janela recomendada, aviso embaixo) · **Pop. mil/ha** ("Ex.: 250") · **Germinação (%)** (da variedade, começando em 95). É o mesmo painel aberto pela Tabela e pelo Mapa. Variedade sem ciclo: campo "Ciclo de … (dias)" embaixo.
- **+ Adicionar variedade** (em toda a largura, borda tracejada) e, embaixo, **Cancelar** e **Salvar**. Abaixo deles, separadas por uma linha, as setas **‹ Talhão 1 de 12 ›** à direita, como no expandido (talhão anterior / próximo, na ordem da tabela; a tabela rola até a linha dele).

**Expandido** (ocupa a área da tabela; Reduzir ou ✕ volta a mostrar a tabela)
- **Topo**: Reduzir, **"T03 · 145 ha"** e **✕**.
- **À esquerda, "Histórico de produtividade e chuva"**: o mesmo gráfico, maior (cerca de 2/5 da largura; 29/10/2026). **À direita, "Variedades planejadas"** e "145 de 145 ha"; a **barra de progresso**; "0 ha disponíveis para planejamento" (passando da área do talhão: barra e texto em vermelho, "Passa 10 ha da área do talhão").
- **Tabela editável direto nas células** (com borda e cabeçalho cinza-claro; campos sem borda, que aparece ao passar o mouse), nesta ordem: **Variedade** (lista suspensa com as variedades da cultura do plano, pré-cadastradas marcadas; embaixo, **"Ciclo de 112 dias"**) · **Área (%)** (do talhão; guardada em ha) · **Data de plantio** (dd/mm/aaaa, digitável com máscara ou pelo calendário; fora da janela recomendada, ícone de alerta) · **Pop. mil/ha** (sem exemplo desde 11/11/2026) · **Germinação (%)** (da variedade, começando em 95) · **lixeira** (tira a variedade; as outras se ajustam). Variedade sem ciclo: campo **"Ciclo de … (dias)"** embaixo da linha (vale para todos os talhões com ela, direto no cadastro).
  - **Talhão sem variedade**: a tabela já vem com **uma linha em branco** para preencher.
  - **+ Adicionar variedade** (sempre embaixo da tabela, em toda a largura): linha nova, com a área pela mesma regra do Inserir (seção 4). Mudar a % de uma ajusta as outras ao sair do campo; variedade com 0% fica em vermelho, com aviso.
  - Ao preencher, a rolagem do painel fica onde estava (não pula para o topo).
- Logo abaixo, à direita: **Cancelar** (sempre ativo, 09/11/2026) e **Salvar** (ativo com alguma mudança).
- **Rodapé**, em toda a largura: as setas **‹ Talhão 3 de 12 ›** à direita.
- **Salvar**: o que se muda no painel fica num **rascunho** até Salvar. **Salvar grava e não fecha o painel**. Ao lado dos botões: **"Alterações não salvas"** (âmbar, com ícone) enquanto houver mudança e, depois de Salvar, **"✓ Salvo"** (verde, some em 2,5 segundos). O cabeçalho do plano também mostra "Alterações não salvas" (âmbar) enquanto o painel tiver mudança. Antes de gravar: linha em branco (nada preenchido) é descartada; sobrando uma variedade sem área digitada, ela ocupa o talhão inteiro; confere cada linha com variedade, data válida e germinação de 1 a 100 e, com mais de uma variedade, cada uma com área maior que zero ("Informe a área desta variedade (ha).") e a soma sem passar da área do talhão ("A soma das variedades passa da área do T03 (145 ha)."). Com erro, a linha fica destacada em vermelho, com a mensagem embaixo.
- **Cancelar** (09/11/2026): sempre habilitado; **fecha o painel do mesmo modo do ✕** (sem alteração, fecha; com alteração não salva, pergunta antes de descartar). Antes, só descartava o rascunho, sem fechar.
- **Só o ✕ fecha o painel** (Esc não fecha). Com alterações não salvas, **qualquer saída** pergunta (o ✕, as setas, o clique em outra linha, marcar talhões, editar uma célula da tabela, trocar de guia de grupo, de operação, de aba do plano ou de visão Tabela/Mapa, "‹ Planos de Safra" e o menu lateral): "Descartar as alterações do T03? As mudanças nas variedades deste talhão ainda não foram salvas." · Continuar editando · Descartar.
- A edição direto na tabela grava sozinha ao sair da célula, com "✓ Salvo" ao lado dela.
- Versão publicada ou revisada: o painel abre para consulta (a tabela só com os valores), sem lixeira, sem + Adicionar variedade e sem Cancelar e Salvar.
