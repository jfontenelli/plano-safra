# 4.2 Cadastros › Talhões

## Objetivo

Mostrar os talhões de cada fazenda cadastrados no ERP Compass e permitir preencher o **polígono** (limite no mapa) de cada talhão: desenhando, editando, excluindo ou importando de um arquivo. O polígono é usado nos mapas do produto (planejamento do plantio e acompanhamento das operações).

## Acesso

Menu **Cadastros › Talhões**. Título da página: **Mapa de talhões**.

> 📷 **Print do protótipo:** Mapa de talhões com a lista à esquerda e o mapa à direita.

## Descrição da tela

Acima do título, a trilha **Cadastros › Talhões**. Título **Mapa de talhões** e o subtítulo "Visualize os talhões do ERP Compass por fazenda e desenhe, importe ou edite seus limites no mapa."

### Filtros

| Filtro | Escolha | Regra |
|---|---|---|
| Empresa | Uma (sem "Todas") | Todas as empresas; trocar leva à primeira fazenda da nova empresa |
| Filial | Uma (sem "Todas") | Todas as filiais da empresa escolhida; trocar leva à primeira fazenda da filial |
| Aglomerado | Uma (sem "Todas") | Todos os aglomerados da empresa escolhida; trocar leva à primeira fazenda do aglomerado |
| Fazenda | Uma (obrigatória, sem "Todas") | Todas as fazendas da empresa escolhida; escolher preenche Filial e Aglomerado dela |
| Talhão | Todos, um ou vários (caixinhas, com Pesquisar) | Os marcados ficam selecionados na lista e no mapa; o mapa não se move. A caixa mostra Todos, o nome do talhão, "N talhões selecionados" ou Nenhum. Trocar de fazenda volta a Todos |

A tela abre na primeira fazenda em ordem alfabética, com Empresa, Filial e Aglomerado dela, e o Talhão em "Todos". As listas ficam em ordem alfabética. Só a Empresa limita as outras listas: Filial, Aglomerado e Fazenda não se limitam entre si. Os quatro campos sempre combinam com a fazenda mostrada: "primeira fazenda" é sempre em ordem alfabética, e, se a fazenda atual já tem o valor escolhido, ela continua. **Limpar filtros** (ícone de vassoura), sempre à mostra: volta à abertura (primeira fazenda em ordem alfabética, com os níveis dela), com o Talhão em "Todos" (sem talhão selecionado) e o mapa mostrando a fazenda inteira.

### Lista de talhões (à esquerda)

![Lista de talhões](../img/talhoes-lista-anotado.png)

- Título "Talhões da Fazenda <fazenda>", com o botão de recolher (a lista some e o mapa ocupa a largura toda; o botão **» Talhões** aparece na barra do mapa para mostrar a lista de novo).
- Resumo: número de talhões e soma da área cadastrada (ex.: "12 talhões · 1.185 ha").
- Tabela:

| Coluna | Origem | Formato | Exemplo |
|---|---|---|---|
| Talhão | Nome do talhão no ERP Compass | Texto | T04 |
| Área cadastrada (ha) | Área do talhão no ERP Compass | Número, até 1 casa decimal | 70 |
| Área geometria (ha) | Calculada pelo polígono | Número, até 1 casa decimal; sem polígono: "Sem geometria" | 68,4 |

- A tabela mostra só linhas inteiras; a rolagem para no começo de uma linha.

### Mapa (à direita)

![Mapa de talhões: barra e mapa](../img/talhoes-mapa-anotado.png)

- Imagem de satélite com os polígonos dos talhões da fazenda, todos na mesma cor. No polígono, o nome do talhão. Ao passar o mouse, a dica "T01 · Área geométrica: 100,0 ha" (nome do talhão e área calculada pelo polígono, com 1 casa decimal).
- O talhão selecionado tem contorno amarelo. Passar o mouse numa linha da lista destaca o polígono no mapa.
- O mapa sempre abre mostrando todos os talhões da fazenda. O botão **Enquadrar** (abaixo do + e −) volta a essa vista (ver Enquadrar).

### Barra sobre o mapa

| Item | O que faz | Quando fica ativo |
|---|---|---|
| Digite a localização | Busca cidade, endereço ou lugar no Brasil, ou uma coordenada (ex.: -12,552, -55,879), ao teclar Enter. Vários resultados viram uma lista; o lugar escolhido fica marcado com um ponto vermelho; o X limpa | Sempre |
| Importar geometria | Abre a importação (ver Importar geometria) | Fazenda com talhões |
| Desenhar polígono | Começa o desenho do talhão selecionado | Um talhão selecionado, sem polígono |
| Editar | Abre a edição do polígono | Um talhão selecionado, com polígono |
| Excluir | Exclui o polígono do talhão selecionado ou, com vários, de todos os selecionados que têm polígono | Talhão com polígono selecionado |
| Limpar seleção | Tira a seleção | Algum talhão selecionado |

Os ícones mostram o nome ao passar o mouse.

### Selecionar talhões

- **Clique** na linha da lista ou no polígono do mapa: seleciona aquele talhão. Pelo teclado, Enter ou espaço na linha.
- **Ctrl + clique** (na lista ou no mapa): junta o talhão à seleção ou tira dela.
- **Shift + clique** na lista: seleciona o intervalo, do último talhão clicado até este, na ordem da tabela. No mapa, o Shift funciona como o Ctrl.
- Com vários selecionados, o resumo mostra "· N selecionados" e o filtro Talhão, "N talhões selecionados". Desenhar e Editar ficam desativados ("selecione um talhão só").
- Clicar no mapa fora de um polígono limpa a seleção.

### Desenhar polígono

1. Com um talhão sem polígono selecionado, clicar em **Desenhar polígono**. Os outros talhões ficam apagados.
2. Embaixo do mapa, a faixa com a orientação: "Clique no mapa para definir os vértices do polígono e finalize clicando no primeiro ponto. Pressione Esc para cancelar o desenho." Não há balão de ajuda sobre o mapa.
3. Clicar no mapa para marcar cada vértice. A faixa fica à vista durante todo o desenho.
4. Clicar no primeiro vértice fecha o polígono e já grava, sem passar pela edição; a faixa some e aparece o aviso "Polígono salvo". Para ajustar depois, **Editar**.
5. **Esc** cancela o desenho, sem gravar.

### Editar polígono

- **Vértices:** arrastar move o vértice; botão direito remove.
- **Novo vértice:** ao passar o mouse sobre um lado, o lado se destaca e um "+" acompanha o mouse; o clique cria o vértice exatamente naquele ponto.
- Faixa embaixo do mapa com "Editando T04" e os botões **Cancelar · Salvar**. Para excluir o polígono, usar o ícone Excluir da barra sobre o mapa, fora da edição.
- Depois de salvar, aparece o aviso "Polígono atualizado: T04 · 90,3 ha de área geométrica", e o mapa fica onde estava.

### Excluir polígono

- Pelo ícone Excluir da barra sobre o mapa (um talhão ou vários).
- Pede confirmação, só com a quantidade de talhões, sem os nomes: "Excluir o polígono de 1 talhão?" ou "Excluir o polígono de 3 talhões?". Os botões são sempre **Cancelar** e **Excluir**.
- Depois de excluir, o polígono sai do mapa e a lista mostra "Sem geometria" na Área geometria. Não há Desfazer: para voltar, desenhar ou importar de novo.

### Enquadrar

1. Clicar no botão **Enquadrar**, abaixo do + e − do mapa (dica: "Enquadrar todos os talhões da fazenda").
2. O mapa usa os pontos (latitude e longitude) dos polígonos dos talhões da fazenda, os mesmos que foram desenhados ou importados. Talhão sem polígono não entra.
3. Com esses pontos, o mapa calcula o menor retângulo que contém todos os polígonos: o ponto mais ao norte, o mais ao sul, o mais a leste e o mais a oeste.
4. O mapa se move até mostrar esse retângulo inteiro, com uma margem em volta, para os talhões não ficarem colados na borda.
5. A seleção, os filtros e a lista não mudam.
6. Fazenda sem nenhum talhão com polígono: o mapa mostra o Brasil inteiro (ver a regra "Fazenda sem polígono no mapa").
7. Fazenda sem nenhum talhão cadastrado: o mapa mostra o Brasil inteiro (ver a regra "Fazenda sem talhões").

### Importar geometria

Abre uma janela com o subtítulo "Escolha como deseja importar as geometrias." e duas abas: **Um talhão** (abre sempre nesta) e **Vários talhões**. **Trocar arquivo**, no rodapé das duas conferências (Trocar arquivo · Cancelar · Importar), abre de novo a escolha do arquivo (como clicar na área do arquivo) e não importa nada. Se o novo arquivo não servir, a conferência atual continua, com o aviso de erro.

**Formatos aceitos:** "Shapefile (.zip ou .shp + .shx + .dbf + .prj), KML e KMZ." O arquivo pode ser solto na área indicada ou escolhido.

| Arquivo do Shapefile | Um talhão | Vários talhões |
|---|---|---|
| .shp | Obrigatório | Obrigatório |
| .shx | Opcional | Obrigatório |
| .dbf | Opcional | Obrigatório |
| .prj | Opcional | Obrigatório |

#### Um talhão

1. Campo **Talhão** (ex.: "T04: 70 ha", com "· sem geometria" nos talhões sem polígono). Vem com o talhão selecionado no mapa ou, sem seleção, com o primeiro talhão sem geometria.
2. Escolher o arquivo. **O arquivo precisa ter um polígono só.**
3. **Prévia:** numa linha, Talhão (ainda dá para trocar) · Área cadastrada · Polígono atual (ou "Sem geometria") · Polígono do arquivo. No mapa, os talhões cadastrados em cinza e o polígono do arquivo em verde, com o nome do talhão. Legenda "Talhão cadastrado · Talhão importado". Abaixo do + e −, o botão **Enquadrar** volta a mostrar o polígono do arquivo (e o atual do talhão, se houver).
4. No rodapé, **Trocar arquivo** · **Cancelar** · **Importar**. Trocar arquivo abre de novo a escolha do arquivo; se o novo arquivo tiver mais de um polígono, a prévia atual continua e aparece o aviso de erro. Botão **Importar**: Se o talhão já tem polígono, aparece no rodapé, à esquerda de Cancelar e Importar, o aviso amarelo "Geometria já cadastrada. Ao importar, ela será substituída." Depois, o talhão fica selecionado e o aviso diz "Polígono do T04 importado" (ou "substituído").

![Importar geometria: Um talhão](../img/talhoes-importar-um-anotado.png)

#### Vários talhões

1. Frase "As geometrias serão associadas aos talhões da Fazenda <fazenda> após conferência." e a escolha do arquivo.
2. **Conferência**, numa janela do tamanho da tela. Numa linha: **Coluna com nome dos talhões** · "N polígonos encontrados · N ha". Embaixo, a tabela e o mapa lado a lado.
3. **Coluna com nome dos talhões:** lista com as colunas do arquivo, cada uma com três valores de exemplo, busca "Buscar coluna..." e a opção **Nenhum**. Escolher uma coluna liga de novo os polígonos aos talhões pelos nomes daquela coluna. **Nenhum** chama os polígonos de "Polígono 1, 2…" e não liga nenhum sozinho.
4. **Tabela, uma linha por talhão do ERP Compass:** caixa de marcar · **Talhão no Compass** · **Área (ha)** · **Talhão no arquivo**. Ao lado do nome, a etiqueta **Sem geometria** (talhão ainda sem polígono) ou **Substitui** (talhão que já tem polígono e recebeu um do arquivo).
5. **Talhão no arquivo:** lista com busca "Buscar talhão..." e uma lista só, com o título **Talhão · Área**, sem separar os polígonos já associados. Escolher um polígono já associado a outro talhão passa a ligação para este. **Nenhum talhão** desfaz a ligação.
6. **Mapa da conferência:** polígonos do arquivo em amarelo (sem talhão) ou verde (ligados, com o nome do talhão); polígonos que os talhões já têm, em cinza. Legenda "Talhão cadastrado · Polígono sem talhão · Polígono ligado ao talhão". Abaixo do + e −, o botão **Enquadrar** volta a mostrar todos os polígonos (do arquivo e cadastrados). Clicar num polígono do arquivo abre ali a lista dos talhões do Compass para ligar; a linha correspondente pisca em verde na tabela.
7. Botão **Importar** (sem a contagem), habilitado quando há pelo menos uma linha marcada.

![Importar geometria: conferência de Vários talhões](../img/talhoes-importar-varios-anotado.png)

## Origem dos dados

Empresa, filial, aglomerado, fazenda e talhão **vêm do ERP Compass**, nesta hierarquia: Empresa › Filial › Aglomerado › Fazenda › Talhão. Do talhão vêm o **nome** e a **área cadastrada**. No Plano de Safra eles **não se criam, não se renomeiam e não se excluem**.

O único dado do talhão preenchido no Plano de Safra é o **polígono**. A fazenda não tem polígono; só os talhões têm.

> 📷 **Print do ERP Compass:** cadastro de talhões. De lá vêm: Fazenda, Talhão (nome) e Área.

## Regras de Negócio

**Cadastro vem do ERP.** Fazendas e talhões (nome e área) vêm do ERP Compass. No Plano de Safra não se criam, não se renomeiam e não se excluem. Excluir o polígono não exclui o talhão.

**Só o talhão tem polígono.** Cada talhão tem no máximo um polígono. A fazenda não tem polígono.

**Polígono a qualquer momento.** O polígono pode ser desenhado, editado, substituído e excluído a qualquer momento, e não só quando falta.

**Polígono válido.** Não se salva polígono com menos de 3 vértices nem com linhas que se cruzam.

**Área geométrica.** A área geométrica é calculada pelo polígono, em hectares, e não altera a área cadastrada do ERP. Aparece na coluna Área geometria da lista e na dica do polígono no mapa.

**Fazenda obrigatória.** A tela mostra uma fazenda por vez; o filtro Fazenda é obrigatório e a tela abre na primeira fazenda em ordem alfabética.

**Filtros sempre combinando com a fazenda.** Cada fazenda tem uma só empresa, filial e aglomerado, por isso Empresa, Filial, Aglomerado e Fazenda não têm "Todas". Empresa limita Filial, Aglomerado e Fazenda; Fazenda limita Talhão. Escolher a Fazenda preenche os níveis dela; escolher Empresa, Filial ou Aglomerado leva à primeira fazenda (ordem alfabética) com aquele valor, se a atual não tiver.

**Excluir com confirmação.** Excluir polígono (de um ou de vários talhões) pede confirmação. Depois de confirmado, não há Desfazer.

**Excluir em lote.** Com vários talhões selecionados, o Excluir vale para os que têm polígono; os sem polígono são ignorados.

**Coordenadas.** Na aba Um talhão, sem o arquivo .prj, as coordenadas são lidas em WGS 84 (EPSG 4326); se forem UTM e faltar o .prj, a importação pede o .prj. Na aba Vários talhões, o .prj é obrigatório.

**Um talhão, um polígono no arquivo.** Na aba Um talhão, o arquivo precisa ter um polígono só. Com mais: "O arquivo tem N polígonos. Para importar um talhão, use um arquivo com um polígono só. Para vários talhões, use a aba Vários talhões."

**Arquivos obrigatórios.** Na aba Vários talhões, o Shapefile precisa de .shp, .shx, .dbf e .prj. Falta de um deles: "Falta o arquivo .prj. Para importar vários talhões, envie o shapefile com .shp, .shx, .dbf e .prj."; de mais de um: "Faltam os arquivos .shx, .dbf e .prj. …" (no .zip: "…dentro do .zip"). O .zip só aceita Shapefile.

**Ligação pelo nome.** Na conferência de Vários talhões, o polígono cujo nome (na coluna escolhida) é igual ao nome do talhão no ERP já vem ligado, sem diferença de maiúsculas e acentos (ex.: "talhao 04" liga com "Talhão 04"). Os outros talhões ficam em "Selecionar talhão", com a caixa desativada até a pessoa escolher.

**Linhas ligadas vêm marcadas.** Toda linha ligada vem marcada, inclusive a que substitui um polígono existente (etiqueta Substitui). Quem não quiser trocar, desmarca. A caixa do título marca ou desmarca todas as linhas ligadas.

**Um polígono por talhão na importação.** Cada talhão recebe um polígono só. Escolher para um talhão um polígono já associado a outro passa a ligação para o novo talhão.

**Enquadramento do mapa.** Enquadrar mostra o menor retângulo que contém todos os polígonos dos talhões da fazenda, com uma margem em volta e um limite de aproximação (uma fazenda pequena não fica perto demais). Só os talhões com polígono entram no cálculo.

**Quando o mapa enquadra sozinho.** Ao abrir a tela, trocar de fazenda, limpar os filtros, concluir a importação de geometria e esconder ou mostrar a lista. Ao salvar um polígono, marcar talhões no filtro Talhão ou mudar outro filtro da mesma fazenda, o mapa mantém a vista em que estava.

**Fazenda sem polígono no mapa.** O ERP Compass não tem a coordenada da fazenda. Por isso, numa fazenda com talhões e sem nenhum polígono, o mapa mostra o Brasil inteiro e, em cima dele, uma faixa na largura toda do mapa com o aviso "Esta fazenda ainda não tem talhões com polígonos cadastrados. Importe a geometria ou desenhe os talhões no mapa." e um **X** para fechar. A faixa some ao clicar no X, ao buscar uma localização em "Digite a localização" e quando a fazenda passa a ter um polígono (importado ou desenhado). Depois de fechada, não volta para aquela fazenda.

**Fazenda sem talhões.** Numa fazenda sem nenhum talhão cadastrado no ERP Compass, a lista mostra "Esta fazenda ainda não possui talhões cadastrados." e "Cadastre o nome e a área dos talhões no ERP Compass."; o mapa mostra o Brasil inteiro, sem a faixa de aviso (não há talhão para desenhar nem para receber a geometria). Importar geometria, Desenhar, Editar e Excluir ficam desativados; Enquadrar mantém o mapa no Brasil inteiro.

**Sem criar talhão.** A importação não cria talhão. Polígonos do arquivo sem talhão ligado ficam de fora e aparecem só em amarelo no mapa. Talhão novo é criado no ERP Compass.

## Cenários de teste

Arquivos de exemplo de todos os formatos na pasta `geometria/` do protótipo (ver o README da pasta).

1. **Abertura da tela:** acessar Cadastros › Talhões e verificar se a tela abre na primeira fazenda em ordem alfabética, com a Empresa, a Filial e o Aglomerado dela preenchidos, exibindo seus talhões e as áreas cadastradas no ERP Compass.
2. **Filtros ligados à fazenda:** verificar se Empresa, Filial, Aglomerado e Fazenda não têm a opção "Todas" e só o Talhão tem "Todos". Selecionar uma empresa e verificar se Filial, Aglomerado e Fazenda apresentam tudo o que pertence a ela. Selecionar uma fazenda de outra filial e verificar se a Filial e o Aglomerado dela são preenchidos. Selecionar um aglomerado que não é o da fazenda atual e verificar se a tela vai para a primeira fazenda dele, em ordem alfabética.
3. **Limpar filtros:** alterar os filtros e clicar em Limpar filtros. A tela deve voltar à primeira fazenda em ordem alfabética, com o Talhão em "Todos" e o mapa mostrando a fazenda inteira.
4. **Filtro Talhão:** marcar um e depois vários talhões na caixa do filtro. Verificar se ficam selecionados na lista e no mapa, se a caixa mostra o nome do talhão ou "N talhões selecionados" e se o mapa não se move.
5. **Desenhar polígono:** selecionar um talhão sem geometria, clicar em Desenhar polígono, marcar os vértices e fechar no primeiro ponto. Verificar se o polígono aparece no mapa e a coluna "Área geometria" é atualizada.
6. **Polígono inválido:** tentar salvar um polígono com menos de três vértices ou com linhas que se cruzam. O sistema deve impedir o salvamento.
7. **Editar polígono:** mover, adicionar e remover vértices. Durante a edição, a faixa deve exibir "Editando [Talhão]", com os botões Cancelar e Salvar. Após salvar, conferir o aviso "Polígono atualizado" e a nova área na coluna "Área geometria".
8. **Seleção múltipla:** selecionar talhões utilizando Ctrl + clique e Shift + clique, na lista e no mapa. Verificar se Desenhar e Editar ficam desativados.
9. **Exclusão múltipla:** selecionar vários talhões e clicar em Excluir. Verificar a confirmação com a quantidade de polígonos, a remoção das geometrias e a atualização da lista para "Sem geometria", sem opção de desfazer.
10. **Finalização e cancelamento do desenho:** verificar se a faixa "Clique no mapa para definir os vértices do polígono e finalize clicando no primeiro ponto. Pressione Esc para cancelar o desenho." permanece visível embaixo do mapa durante todo o desenho, sem balão de ajuda sobre o mapa. Clicar no primeiro vértice deve salvar o polígono, exibir o aviso "Polígono salvo" e ocultar a faixa. Pressionar Esc deve cancelar sem salvar.
11. **Importação válida:** importar um KML com um polígono na aba "Um talhão" (`primavera-TH04.kml`). Verificar a prévia no mapa e a conclusão da importação.
12. **Substituição de geometria:** na aba "Um talhão", selecionar um talhão com polígono existente e verificar o aviso "Geometria já cadastrada. Ao importar, ela será substituída."
13. **Arquivo com vários polígonos:** tentar importar um arquivo com mais de um polígono na aba "Um talhão" (`primavera-completa.kml`). O sistema deve impedir a importação e orientar o uso da aba "Vários talhões".
14. **Shapefile individual:** na aba "Um talhão", importar somente o arquivo .shp, sem .shx, .dbf ou .prj, com coordenadas WGS 84 (`primavera-TH04.shp`). A importação deve ser aceita.
15. **Arquivos obrigatórios:** na aba "Vários talhões", importar um Shapefile sem o .shx ou sem o .prj. Verificar se o sistema impede a importação e informa o arquivo ausente. Com os quatro arquivos, a importação deve ser aceita (pasta `primavera-completa-shapefile/`).
16. **Associação automática:** importar polígonos com nomes iguais aos do ERP Compass, incluindo diferença de maiúsculas e acentos. Verificar se são associados e marcados automaticamente e se os demais ficam em "Selecionar talhão" (`primavera-nomes.kml`: T02, t03 e T04 se ligam sozinhos; TH05 e TH06, não).
17. **Lista de talhões na conferência:** abrir a lista "Talhão no arquivo" na tabela e verificar se apresenta uma lista única, com o título "Talhão · Área", sem separar disponíveis e já associados.
18. **Associação pelo mapa:** clicar em um polígono importado, selecionar o talhão correspondente e verificar a atualização da associação na tabela e no mapa.
19. **Transferência de associação:** associar a um talhão um polígono já vinculado a outro. Verificar se a associação anterior é removida e transferida.
20. **Importação de selecionados:** desmarcar alguns talhões associados e confirmar a importação. Apenas os polígonos marcados devem ser importados.
21. **Polígonos sem associação:** manter polígonos sem talhão correspondente e confirmar a importação. Verificar se são ignorados e se nenhum talhão é criado no ERP Compass.
22. **Coordenadas UTM:** na aba "Um talhão", importar um arquivo com coordenadas UTM sem .prj. O sistema deve solicitar o arquivo .prj.
23. **Enquadrar:** aproximar e deslocar o mapa e clicar em Enquadrar. Verificar se todos os polígonos da fazenda são exibidos, com margem, preservando a seleção.
24. **Talhões sem geometria:** verificar se o enquadramento considera apenas os talhões que possuem polígonos.
25. **Troca de fazenda:** selecionar outra fazenda e verificar se o mapa enquadra automaticamente seus polígonos.
26. **Manutenção da visualização:** salvar um polígono, marcar talhões no filtro Talhão ou alterar outro filtro da mesma fazenda. O mapa deve manter a posição e o zoom anteriores.
27. **Fazenda sem talhões cadastrados:** selecionar Empresa C › Filial Nova Mutum › Aglomerado Oeste › Fazenda **Vale Verde**. Verificar a mensagem "Esta fazenda ainda não possui talhões cadastrados." com "Cadastre o nome e a área dos talhões no ERP Compass.", o mapa do Brasil sem faixa de aviso e os botões Importar geometria, Desenhar, Editar e Excluir desativados.
28. **Fazenda com talhões cadastrados, mas sem geometria:** selecionar Empresa C › Filial Nova Mutum › Aglomerado Oeste › Fazenda **Esperança**. Verificar se a lista mostra os talhões T01 a T05 com "Sem geometria" e se o mapa apresenta o Brasil inteiro com a mensagem "Esta fazenda ainda não tem talhões com polígonos cadastrados. Importe a geometria ou desenhe os talhões no mapa."
29. **Ocultar aviso:** pesquisar uma localização ou clicar no "X". A faixa deve desaparecer e não voltar a ser exibida para a mesma fazenda.
30. **Primeiro polígono:** importar ou desenhar uma geometria na fazenda sem polígonos. Verificar se a faixa é removida e não reaparece.
31. **Exclusão mista:** selecionar talhões com e sem geometria e clicar em Excluir. A confirmação deve considerar apenas os polígonos existentes, ignorando os talhões sem geometria.
32. **Cancelar importação:** associar polígonos na conferência e clicar em Cancelar. A janela deve fechar sem gravar nenhuma alteração.
33. **Substituição desmarcada:** na importação em lote, desmarcar um talhão identificado com "Substitui" e confirmar a importação. O polígono existente desse talhão deve permanecer inalterado.
