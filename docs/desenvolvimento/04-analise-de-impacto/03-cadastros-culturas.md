# 4.3 Cadastros › Culturas

## Objetivo

Consultar as culturas cadastradas no ERP Compass, com as variedades (soja) ou híbridos (milho) de cada uma e o ciclo de cada variedade por safra e região. O ciclo é usado na previsão de colheita.

## Acesso

Menu **Cadastros › Culturas**.

![Novo Produto: Cadastros > Culturas.](../img/culturas-acesso.png)

## Descrição da tela

À esquerda, a lista das culturas cadastradas no ERP Compass. À direita, a cultura escolhida, com as guias Variedades (as variedades ou híbridos) e Ciclos (o ciclo de cada variedade por safra e região).

![Novo Produto: Cadastros > Culturas > Itens da tela.](../img/culturas-pagina.png)

Os números abaixo são os do print.

| Nº | Item | Regra |
|---|---|---|
| 1 | Trilha | "Cadastros › Culturas". |
| 2 | Título | "Culturas". |
| 3 | Subtítulo | "Consulte as informações das culturas cadastradas no ERP Compass." |
| 4 | Título da lista | "CULTURAS". |
| 5 | Botão « | Recolhe a lista. |
| 6 | Cultura | Nome da cultura, em ordem alfabética. Clicar abre a cultura à direita. A escolhida fica em verde. |
| 7 | Nº de variedades | "6 variedades", "1 variedade", "0 variedades". |
| 8 | Setas ‹ › | Cultura anterior e próxima, na ordem da lista. Apagadas na primeira e na última. Dicas: "Cultura anterior: <cultura>" e "Próxima cultura: <cultura>". |
| 9 | Nome da cultura | Cultura aberta. |
| 10 | Etiqueta | "Consulta · ERP Compass", na linha do nome da cultura, à direita. |
| 11 | Guias | **Variedades** (a que abre) e **Ciclos**. |

### Guia Variedades

![Novo Produto: Cadastros > Culturas. Guia Variedades.](../img/culturas-variedades.png)

| Nº | Item | Regra |
|---|---|---|
| 1 | Guia Variedades | A que abre. Mostra as variedades da cultura. |
| 2 | Nota | "Variedades cadastradas no ERP Compass." |
| 3 | Coluna Variedade | Nome da variedade (soja) ou do híbrido (milho), em ordem alfabética. Ver Tabela de variedades em Origem dos dados. |

### Guia Ciclos

![Novo Produto: Cadastros > Culturas. Guia Ciclos.](../img/culturas-ciclos.png)

*No print (dados de exemplo), a safra aparece pelo nome curto (26/27). Vale a regra "Nome da safra" de Cadastros › Safras: a Descrição do ERP (ex.: 2026/2027).*

| Nº | Item | Regra |
|---|---|---|
| 1 | Guia Ciclos | Apresenta o ciclo das variedades por região gerencial, conforme a safra selecionada. |
| 2 | Safra | A Safra lista as safras do cadastro, a mais recente primeiro, e abre na safra em que a data de hoje está entre a Data início e a Data fim. Trocar de cultura volta a Variedade a "Todas". |
| 3 | Variedade | Seleção múltipla, com campo de pesquisa e opção "Todas". A seleção define as variedades exibidas nas linhas da tabela. |
| 4 | Região | Seleção múltipla, com campo de pesquisa e opção "Todas". A seleção define as regiões exibidas nas colunas da tabela. |
| 5 | Limpar filtros | Retorna ao estado inicial: safra correspondente à data atual, com todas as variedades e regiões selecionadas. |
| 6 | Nota | "O ciclo da variedade é cadastrado por safra e região no ERP Compass." |
| 7 | Coluna da região gerencial | Uma coluna por região gerencial, em ordem alfabética. |
| 8 | Ciclo | Dias da semeadura à colheita da variedade, na safra e na região. |
| 9 | "—" | Ciclo não informado no ERP Compass. |
| 10 | Legenda | "— Ciclo não informado." Exibida quando houver pelo menos um ciclo não informado na tabela. |

### Recolher e expandir a lista de culturas

- Clicar em « (1) recolhe a lista de culturas, exibindo uma faixa lateral estreita com o botão » no topo e o título "CULTURAS" na vertical.
- O quadro da cultura ocupa toda a largura restante.
- Com a lista recolhida, a navegação entre culturas é realizada pelas setas ‹ › (3).
- Clicar em » (2) expande novamente a lista de culturas.
- O estado da lista (recolhida ou expandida) é mantido ao trocar de cultura ou de guia.

![Novo Produto: Cadastros > Culturas. Lista expandida.](../img/culturas-expandida.png) ![Novo Produto: Cadastros > Culturas. Lista recolhida.](../img/culturas-recolhida.png)

*Novo Produto: Cadastros > Culturas. Lista expandida e recolhida.*

### Sem dados

- Cultura sem variedade (nas duas guias): "Nenhuma variedade de <cultura>".
- Ciclos sem variedade ou sem região marcada: "Nenhuma informação com esses filtros."
- Nenhuma cultura no ERP: "Nenhuma cultura cadastrada".

![Novo Produto: Cadastros > Culturas. Sem dados.](../img/culturas-sem-dados.png)

## Origem dos dados

Culturas, variedades, híbridos e ciclos **vêm do ERP Compass**. No Plano de Safra é só consulta.

> 📷 **Print do ERP Compass:** cadastro de culturas e variedades/híbridos. De lá vêm: Cultura e Variedade/Híbrido.

### Tabela de variedades

| Coluna | Origem | Formato | Exemplo |
|---|---|---|---|
| Variedade | Nome da variedade (soja) ou do híbrido (milho) no ERP Compass | Texto | TMG 2383 IPRO |

O ciclo vem do vínculo **Safra + Cultura + Variedade + Região Gerencial**. No ERP Compass, ele fica em **Cadastro de Variedades › aba Ciclos**: Safra · Região Gerencial · Ciclo.

> 📷 **Print do ERP Compass:** Cadastro de Variedades › aba Ciclos. De lá vêm: Safra, Região Gerencial e Ciclo.

### Tabela de ciclos

| Coluna | Origem | Formato | Exemplo |
|---|---|---|---|
| Variedade | Nome da variedade ou do híbrido no ERP Compass | Texto | TMG 2383 IPRO |
| <Região> (uma por região) | Ciclo da variedade na safra escolhida e na região | Número inteiro, em dias. Sem ciclo: "—" | 124 |

A Região Gerencial **é a ligada à fazenda**; se a fazenda não tiver, usa a do aglomerado da fazenda. Fazenda sem região (nem pelo aglomerado): sem ciclo ("—") e sem previsão de colheita.

**[A confirmar com a usuária: prints do ERP Compass da Região Gerencial e da ligação com a fazenda e o aglomerado]**

## Regras de Negócio

- **Só consulta:** não há incluir, editar nem excluir cultura, variedade ou ciclo. Mudanças são feitas no ERP Compass.
- **Variedade ou híbrido:** soja tem variedade; milho tem híbrido. A coluna se chama "Variedade" para os dois.
- **Ordem:** culturas e variedades em ordem alfabética. A página abre na primeira cultura, na guia Variedades.
- **Uso do ciclo:** previsão de colheita = data de plantio + ciclo da variedade, na safra do plano e na Região Gerencial da fazenda (ou do aglomerado). Vale em todo o produto.
- **Filtros dos Ciclos:** a Safra lista as safras do cadastro, a mais recente primeiro, e abre na safra em que a data de hoje está entre a Data início e a Data fim. Trocar de cultura volta a Variedade a "Todas".
- **Colunas de regiões gerenciais na guia Ciclos:** uma coluna por região gerencial, em ordem alfabética. Com muitas regiões, a tabela rola na horizontal.

## Cenários de teste

**Página e lista de culturas:**

1. Acessar Cadastros › Culturas: a página exibe a trilha, o título "Culturas" e o subtítulo, e abre na primeira cultura em ordem alfabética, na guia Variedades.
2. Lista de culturas: as culturas aparecem em ordem alfabética, cada uma com o número de variedades cadastradas no ERP Compass.
3. Setas ‹ ›: na primeira cultura da lista, a seta ‹ fica desabilitada; na última, a seta › fica desabilitada. Nas demais, as setas levam à cultura anterior ou à seguinte.

**Guia Variedades:**

4. Cultura com variedades: a guia exibe as variedades da cultura em ordem alfabética.
5. Cultura sem variedades: a guia exibe "Nenhuma variedade de <cultura>".

**Guia Ciclos:**

6. Filtro Safra: abre na safra em que a data atual está entre a Data início e a Data fim.
7. Ciclo por safra e região: para uma variedade com ciclos diferentes entre safras, trocar a Safra atualiza o ciclo exibido em cada região gerencial, conforme o cadastro do ERP Compass.
8. Colunas da tabela: as regiões gerenciais aparecem em ordem alfabética.
9. Filtro Região: desmarcar uma região remove a coluna dela da tabela.
10. Filtro Variedade: desmarcar uma variedade remove a linha dela da tabela.
11. Desmarcar todas as regiões ou todas as variedades: a tabela exibe "Nenhuma informação com esses filtros."
12. Variedade sem ciclo cadastrado em uma região: a célula exibe "—", e a legenda "— Ciclo não informado." aparece abaixo da tabela.
13. Com uma variedade desmarcada, trocar de cultura: o filtro Variedade volta para "Todas".
14. Limpar filtros: retorna ao estado inicial, com a safra correspondente à data atual e todas as variedades e regiões selecionadas.
15. Alterar um ciclo no ERP Compass: a alteração aparece na tabela, na safra e na região gerencial correspondentes.

**Recolher e expandir a lista de culturas:**

16. Clicar em « recolhe a lista em uma faixa com o botão » e o título "CULTURAS" na vertical; clicar em » expande a lista novamente.
17. Com a lista recolhida, trocar de cultura pelas setas ‹ › ou de guia: a lista continua recolhida.

**Tela somente para consulta:**

18. Nenhuma informação da tela pode ser editada.
