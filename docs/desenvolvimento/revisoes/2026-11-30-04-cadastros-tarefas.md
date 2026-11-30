# Revisão — 4.4 Cadastros › Tarefas (segunda revisão)

Data: 30/11/2026 · Arquivo: `crm/CH 00000_5_Tarefas.docx` (fonte; lido por cópia, sem gravar no Word)

## Resumo
Quase pronta para o Word. Dos 20 pontos da primeira revisão, 16 foram resolvidos, 2 ficaram em parte (2 e 20) e 2 perderam o sentido porque o .md deixou de ser mantido (17 e 19). Porém o .md antigo continua na pasta. O texto bate com o protótipo atual nas respostas novas da usuária: o DAP é apagado quando o Tipo vira Colheita, o DAP não tem limite, Plantio e Colheita não são obrigatórios e a tela não avisa nada, o grupo que deixa de ser Colheita entra na ordem alfabética, e a lista do Tipo fecha com Esc. Não há divergência de comportamento. Os prints estão de acordo com o texto e com o menu minimizado. Há 1 ponto a corrigir, 5 dúvidas para a usuária e 10 melhorias.

## Situação dos pontos da primeira revisão
| # (29/11) | Situação |
|---|---|
| 1 Cenário 3 | Resolvido. |
| 2 Cenário "Planos novos" | **Em parte.** O cenário saiu da seção, mas não foi levado para `pendentes.md` (ponto 1 abaixo). |
| 3 Grupo que deixa de ser Colheita | Resolvido: regra "Posição do grupo ao mudar o tipo Colheita" e cenário 22. |
| 4 DAP ao virar Colheita | Resolvido: regra "DAP no grupo do tipo Colheita" e "Ordem das tarefas" (ordem alfabética). |
| 5 Plantio e Colheita obrigatórios | Resolvido: regra "Plantio e Colheita não obrigatórios" e cenário 18. |
| 6 Grupos incluídos ou excluídos no ERP | Resolvido: regra e cenários 32 e 33. |
| 7 Limite do DAP | Resolvido: "sem limite de valor" e cenário 24. |
| 8 Itens 7 e 8 | Resolvido. |
| 9 Dica do título DAP | Resolvido. |
| 10 Regras do DAP e da gravação | Resolvido. |
| 11 Itens 11 e 14, "Setinha" | Resolvido. |
| 12 "grupo de tarefa" / "grupo do tipo Colheita" | Resolvido. |
| 13 Ordem das opções já vinculadas | Resolvido. |
| 14 Como a lista do Tipo fecha | Resolvido, e o texto também cita o Esc. |
| 15 Cenários de DAP negativo e de grupo sem tarefa | Resolvido (cenários 5 e 24). |
| 16 Número 12 no print | Resolvido no Word. Atenção: o arquivo `img/tarefas-pagina.png` difere do print do Word (ponto 14 abaixo). |
| 17 e 19 Objetivo e Origem no .md | Sem efeito, porque o .md deixou de ser mantido. O Objetivo e a Origem do Word estão corretos. O arquivo .md antigo continua na pasta (ponto 13 abaixo). |
| 18 Escopo: "operações" → "tarefas" | Resolvido. |
| 20 Tópicos que repetem regras | **Em parte.** Ainda há tópicos que repetem a regra nova "Posição do grupo ao mudar o tipo Colheita" (ponto 7 abaixo). |

## Pontos
| # | Gravidade | Onde (parte ou regra) | O que está | Sugestão | Fonte |
|---|---|---|---|---|---|
| 1 | Corrigir | Regra "Uso nos planos de safra criados depois" | O cenário saiu da seção, como pedido, mas não entrou em `pendentes.md`. Se nada for feito, o teste se perde. | Acrescentar em `pendentes.md`, em "Cenários de teste", na linha "Plano de Safra › Criar plano de safra": "Criar um plano com 'Usar tarefas cadastradas no ERP Compass': o plano traz o Tipo, a ordem dos grupos e o DAP definidos em Cadastros › Tarefas. Alterar o cadastro depois: os planos já criados não mudam." Origem: 4.4 Tarefas. | `docs/desenvolvimento/pendentes.md` (o item não existe); revisão de 29/11, ponto 2 |
| 2 | Confirmar | Regras "Posição do grupo ao mudar o tipo Colheita" e "Grupos incluídos ou excluídos no ERP Compass" | "entra no lugar da ordem alfabética entre os outros grupos". Se o usuário mudou a ordem, os grupos já não estão em ordem alfabética, e o dev não sabe onde encaixar o grupo. No protótipo, o grupo entra logo antes do primeiro grupo, na ordem atual, cujo nome vem depois do dele em ordem alfabética. Se nenhum vier depois, ele entra no fim, acima da Colheita. | Pergunta: "Quando o usuário já mudou a ordem, o grupo que volta (ou que chega do ERP) entra logo antes do primeiro grupo cujo nome vem depois do dele em ordem alfabética, como no protótipo?" Se sim, escrever isso nas duas regras. | `js/telas/cadastros.js:1603-1610` (`definirTipo`); `:1443-1444` (o protótipo não simula o ERP incluindo grupo) |
| 3 | Confirmar | Escopo, "Tipo do grupo de tarefa" | "O tipo colheita … identifica a tarefa que encerra o plano de safra." Nenhum documento diz que a Colheita encerra o plano. DECISOES só diz que a Colheita é "pelo ciclo" e que não aparece nas guias do Planejamento. | Pergunta: "A frase 'identifica a tarefa que encerra o plano de safra' está certa como regra? O que 'encerrar o plano' significa para o dev?" | `docs/DECISOES.md:183` ("Grupo Colheita") |
| 4 | Confirmar | Regra "DAP com decimal" | "arredondado para o inteiro mais próximo (2,6 vira 3)". A regra não diz o que acontece com o meio (2,5 ou -2,5). No protótipo, 2,5 vira 3, e -2,5 vira -2. | Pergunta: "Como fica o DAP 2,5? E -2,5?" Depois, acrescentar o exemplo na regra. | `js/telas/cadastros.js:1687-1689` |
| 5 | Confirmar | Alça ⋮⋮ (itens 14 e 2) | No protótipo, com a alça selecionada pelo teclado, as setas para cima e para baixo movem o grupo uma posição. O Word só fala em arrastar. | Pergunta: "Mover o grupo pelas setas do teclado entra na Especificação?" Se sim: "Com a alça selecionada, as setas ↑ e ↓ do teclado movem o grupo uma posição." | `js/telas/cadastros.js:1473`, `:1503-1510` |
| 6 | Confirmar | DECISOES e Tela 11 | As respostas novas da usuária (DAP apagado ao virar Colheita, DAP sem limite, Plantio e Colheita não obrigatórios, ordem dos grupos, grupos do ERP) estão no Word e no protótipo, mas não em `docs/DECISOES.md` nem em `docs/telas/11-cadastros.md`. Esses arquivos ainda falam em "DAP padrão" e em "grupo de operação". | Pergunta: "Quer que DECISOES e a Tela 11 sejam atualizados com essas regras?" | `docs/DECISOES.md:41`, `:182-183`; `docs/telas/11-cadastros.md:7`, `:38` |
| 7 | Melhorar | "Recolher, expandir e ordenar os grupos" (tópicos 3 e 4) e regra "Posição do grupo ao mudar o tipo Colheita" | Os dois tópicos, "Quando o Tipo de um grupo passa a ser Colheita…" e "Quando o Tipo de um grupo deixa de ser Colheita…", repetem a regra quase palavra por palavra. O item 1 da tabela "Grupo do tipo Colheita" também repete ("O grupo fica sempre por último e não exibe a alça"). | Deixar nos tópicos só o arrastar, o limite acima da Colheita e o grupo recolhido. A mudança de posição pelo Tipo fica só na regra. No item 1 da Colheita, deixar só: "Tipo \"Colheita\"." | `ESTILO.md`, "Elimine redundâncias" |
| 8 | Melhorar | Item 1 de "Recolher, expandir e ordenar os grupos" e cenário 8 | "Ao abrir a cultura, os grupos são exibidos expandidos." Isso parece contradizer o texto logo abaixo: "O grupo recolhido continua recolhido ao trocar de cultura e voltar a ela" (cenário 10). | Item 1: "Na primeira vez que a cultura é aberta, os grupos são exibidos expandidos." Cenário 8: "Abrir uma cultura pela primeira vez: todos os grupos aparecem expandidos." | `js/telas/cadastros.js:1512-1518` (`gruposRecolhidos`) |
| 9 | Melhorar | Item 10 (Instrução) | O texto não diz que a instrução só aparece quando a cultura tem grupo. No print "Sem dados", ela não aparece. | Acrescentar ao item 10: "Exibida quando a cultura tiver pelo menos um grupo de tarefa." | `js/telas/cadastros.js:1583`; print `tarefas-sem-dados.png` |
| 10 | Melhorar | Item 8 (Setas ‹ ›) | No protótipo, as setas não aparecem quando há uma só cultura. O texto não diz nada sobre esse caso. | Acrescentar: "As setas são exibidas quando houver mais de uma cultura." Se a usuária preferir outro comportamento, é uma dúvida dela. | `js/telas/cadastros.js:1357` |
| 11 | Melhorar | Cenários de teste (cobertura) | Algumas regras e textos não têm cenário: a lista do Tipo fechar com Esc, as setas ‹ › desabilitadas na primeira e na última cultura, o "✓ Salvo às hh:mm" depois de alterar o DAP e a cultura sem grupo do tipo Plantio sem aviso. | Em "Tipo do grupo:", após o 17: "Com a lista do Tipo aberta, pressionar Esc: a lista fecha e o Tipo não muda." Em "Página e lista de culturas:": "Na primeira cultura, a seta ‹ está desabilitada; na última, a seta ›." No cenário 23, acrescentar "e aparece \"✓ Salvo às hh:mm\"". No cenário 19, acrescentar "e a tela não exibe aviso por faltar o grupo do tipo Plantio". | Texto "Tipo do grupo"; item 8; regras "Gravação automática" e "Plantio e Colheita não obrigatórios" |
| 12 | Melhorar | Descrição da tela, frase "Os números abaixo são os do print." | A frase não está no modelo do `ESTILO.md` e não acrescenta nada: a tabela Nº · Item · Regra vem logo depois do print. | Retirar a frase. | `ESTILO.md`, "Estrutura de cada seção" e "Elimine redundâncias" |
| 13 | Melhorar | Arquivo `docs/desenvolvimento/04-analise-de-impacto/04-cadastros-tarefas.md` | O .md da seção continua na pasta e está desatualizado: não tem as regras novas. As outras seções já não têm .md, e o README diz que "Não há mais .md por seção". Quem abrir esse arquivo pode ler uma regra velha. | Apagar o arquivo, como nas outras seções. Ele fica no histórico do Git. | `docs/desenvolvimento/README.md` (linha 5); `git status` (os outros .md da pasta foram apagados) |
| 14 | Melhorar | Prints em `docs/desenvolvimento/img/` | Dois arquivos da pasta diferem do que está no Word. Em `tarefas-pagina.png`, o número 12 voltou a ficar colado ao rótulo "Tipo" (o problema do ponto 16 de 29/11). `tarefas-colheita.png` tem só o número 1, enquanto o Word tem os números 1 (Tipo) e 2 (DAP). Se alguém colar esses arquivos no Word, o texto deixa de bater com o print. | Deixar na pasta os mesmos prints que estão no Word: o número 12 sob o nome "Defensivo" e o print da Colheita com os números 1 e 2. | Word, imagens da Descrição e de "Grupo do tipo Colheita"; `img/tarefas-pagina.png`, `img/tarefas-colheita.png` |
| 15 | Melhorar | Print "Tipo do grupo" (`tarefas-tipo.png`) | O corte do print esconde a coluna DAP. As tarefas parecem não ter DAP, o que contradiz o print principal. | Recortar o print com a coluna DAP visível, ou recortar só o grupo Fertilidade com a lista aberta. | print `tarefas-tipo.png`; print `tarefas-pagina.png` |
| 16 | Melhorar | Origem dos dados, legendas dos prints do ERP | "ERP Compass: Cadastro do grupo de tarefa." e "ERP Compass: Cadastro da tarefa." estão em 10 pt. As outras legendas da seção estão em 8 pt. | Passar as duas legendas para 8 pt. | `ESTILO.md`, "Word": "legendas 8 pt" |

Prints conferidos e de acordo com o texto e com o protótipo: Acesso (menu minimizado, só com os ícones e com Cadastros destacado), página com os números 1 a 16, Tipo do grupo (opção selecionada com ✓ e "Já vinculado" em Colheita e Plantio), grupos recolhidos (sem alça na Colheita), Colheita ("pelo ciclo"), lista expandida e recolhida (números 1 a 3, como no texto) e Sem dados.

Estrutura: Objetivo · Acesso · Descrição da tela · Origem dos dados · Regras de Negócio · Cenários de teste, na ordem certa. As regras não têm número e o texto não usa "Ver regra". O Histórico de revisão tem só a linha original de criação.

## Perguntas para a usuária
1. Quando o usuário já mudou a ordem, o grupo que deixa de ser Colheita (ou que chega do ERP) entra logo antes do primeiro grupo cujo nome vem depois do dele em ordem alfabética, como no protótipo?
2. A frase do Escopo "o tipo colheita … identifica a tarefa que encerra o plano de safra" está certa? O que "encerrar o plano" significa para o dev?
3. Como fica o DAP 2,5? E -2,5? (No protótipo, 2,5 vira 3, e -2,5 vira -2.)
4. Mover o grupo pelas setas ↑ ↓ do teclado, como o protótipo permite, entra na Especificação?
5. Quer que DECISOES e a Tela 11 sejam atualizados com as regras novas de Tarefas?
