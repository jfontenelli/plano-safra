# Revisão — 4.0 Menu e navegação

Data: 29/11/2026 · Arquivo: docs/desenvolvimento/04-analise-de-impacto/00-menu-e-navegacao.md e crm/CH 00000_1_Menu_Navegacao_OK.docx

## Resumo
O Word e o .md dizem a mesma coisa, palavra por palavra, e descrevem bem o comportamento novo. A tabela do menu expandido (1 a 9) bate com o print, e não sobrou menção à seta da borda nem à dica dos ícones. Quase pronta para o Word: falta corrigir 1 ponto na regra "Início". Há também 5 pontos para confirmar e 4 para melhorar, além das 7 dúvidas que o documentador já levantou.

## Conferências feitas
- **Word × .md:** o texto é o mesmo nas duas versões: tabela, Menu recolhido, Grupo minimizado, Regras e os 16 cenários.
- **Comparação com o backup de antes:** saíram a linha "Seta da borda", a tabela do menu recolhido antigo (com "Dica" e "bloco mais escuro"), o cenário da dica e os cenários da seta da borda. Nada ficou para trás.
- **Renumeração da tabela do menu expandido:** os números 1 a 9 batem com o print `menu-expandido.png` (1 ícone, 2 nome, 3 Cadastros, 4 setinha, 5 a 8 itens, 9 traço amarelo).
- **Prints:** `menu-recolhido.png` tem as caixas 1 a 4 citadas no texto, e `menu-minimizado.png` tem as caixas 1 e 2. No Word, as páginas 3 a 5 estão bem montadas.
- **Seta da borda e dica:** nenhuma das duas aparece. A única dica citada é a da setinha do grupo, e ela existe (`index.html:38-39`, `js/app.js:171`).

## Pontos
| # | Gravidade | Onde (parte ou regra) | O que está | Sugestão | Fonte |
|---|---|---|---|---|---|
| 1 | Corrigir | Regra "Início" | "Ao expandir o menu, todos os grupos aparecem abertos." A frase contradiz o cenário 13 e o último item de Grupo minimizado, em que o grupo continua minimizado ao expandir o menu. | "**Início:** ao entrar no sistema, o menu é exibido recolhido e todos os grupos começam abertos." | `js/app.js:50` e `js/app.js:163-172`; cenário 13 da seção |
| 2 | Confirmar | Tabela do menu expandido, item 1 (Ícone UniSystem) | Ao passar o mouse, o ícone mostra a dica "Expandir menu" ou "Recolher menu". O documento não cita essa dica, mas cita a dica da setinha (item 4). Ela deve ser documentada? | Se sim: "Ao passar o mouse, exibe a dica "Expandir menu" ou "Recolher menu"", com um cenário. | `index.html:19`, `js/app.js:165` |
| 3 | Confirmar | Menu recolhido | O painel também abre pelo teclado: ao chegar ao ícone do grupo com a tecla Tab e, com Enter, o foco vai para os itens do painel. O documento fala só do mouse. Deve entrar? | Se sim: "O painel também abre ao chegar ao ícone do grupo pelo teclado." | `js/app.js:331-342` |
| 4 | Confirmar | DECISOES, fora da seção | A seção está certa, mas a DECISOES ainda diz, no item do Plano de Safra: "Com o menu recolhido (só ícones), a setinha some e os ícones ficam sempre à vista". Isso descreve o menu recolhido antigo, com os ícones dos itens, e contradiz o "Menu começa minimizado". Atualizar a DECISOES? | Decisão da usuária; o revisor não altera a DECISOES. | `docs/DECISOES.md:77` |
| 5 | Confirmar | Ícones entregues ao dev | O ícone `icone_menu_recolher_expandir.svg`, da seta da borda que saiu, continua na pasta `icone/` e continua sendo gerado. Se essa pasta vai para o dev, ele recebe um ícone que não é usado. | Decidir se o ícone sai da pasta e da lista de ícones gerados. | `icone/icone_menu_recolher_expandir.svg`, `ferramentas/gerar-icones.js:32` |
| 6 | Confirmar | Dúvida 3 do documentador (o menu recolhe ao abrir um plano) | Um complemento: hoje a regra "Escolha mantida" diz que o estado do menu se mantém ao trocar de página. Ao abrir um plano, o menu recolhe sozinho e, ao sair do plano, volta como estava. Do jeito que está escrita, a regra fica incompleta para o dev, qualquer que seja o documento em que isso entre. | Decidir onde documentar e, se for nesta seção, acrescentar a exceção à regra "Escolha mantida". | `js/app.js:128-134` |
| 7 | Melhorar | Menu recolhido, 4º item | "seguem o mesmo padrão do grupo aberto": não diz qual padrão (cor, recuo, destaque). | "O painel tem as mesmas cores, o mesmo recuo dos itens e o mesmo destaque do grupo aberto no menu expandido." Confirmar se é isso. | `css/estilo.css:2413-2431` |
| 8 | Melhorar | Cenários "Menu recolhido" | O documento diz que o painel fecha ao clicar fora e ao pressionar Esc, mas nenhum cenário testa esses dois casos. | Acrescentar: "Com o painel aberto, clicar fora do painel: o painel fecha." e "Com o painel aberto, pressionar Esc: o painel fecha." | Descrição, Menu recolhido, 5º item; `js/app.js:345-351` |
| 9 | Melhorar | Regra "Destaque" | "apenas o item da página aberta fica em destaque": no menu recolhido, o ícone do grupo também fica em destaque (regra seguinte), e a palavra "apenas" pode confundir. | "**Destaque do item:** apenas um item fica em destaque por vez, o da página aberta." | Regra "Destaque do grupo no menu recolhido" |
| 10 | Melhorar | Descrição da tela (parágrafo inicial) e Menu recolhido (último item) | A frase "Clicar no ícone da UniSystem ... expande o menu, com o ícone e o nome dos grupos e dos itens" aparece duas vezes, quase igual. | Deixar a frase completa só em Menu recolhido. No parágrafo inicial, basta: "Ao entrar no sistema, o menu é exibido recolhido, apenas com os ícones dos grupos, e o ícone da UniSystem expande o menu." | Seção, linhas 15 e 42 |

## Sobre as dúvidas já levantadas pelo documentador
- **1) Clique no ícone do grupo no menu recolhido:** o código confirma que o clique só abre o painel e não abre a página (`js/app.js:337-342`). Com o teclado, o Enter também leva o foco para os itens (ver ponto 3).
- **2) Nome "UniSystem" clicável:** confirmado. O nome faz parte do mesmo botão do ícone (`index.html:19-21`). No menu expandido, clicar no nome também recolhe o menu.
- **3) Menu recolhe ao abrir um plano:** complemento no ponto 6.
- **5) Caixa (1) do print:** no print, a caixa grande envolve a barra e o painel juntos, enquanto o texto diz que (1) é a "barra estreita". A dúvida procede.
- **4, 6 e 7:** nada a acrescentar.
