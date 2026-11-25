# 4.1 Cadastros › Safras

## Objetivo

Consultar as safras cadastradas no ERP Compass. Elas organizam o planejamento por safra e alimentam os filtros de Ano agrícola e Safra do Novo Produto.

## Acesso

Menu **Cadastros › Safras**.

![Novo Produto: Cadastros > Safras.](../img/safras-acesso.png)

## Descrição da tela

No topo, a trilha, o título e o subtítulo da página. Abaixo, um quadro com as safras cadastradas no ERP Compass, da mais recente para a mais antiga.

![Novo Produto: Cadastros > Safras > Itens da tela.](../img/safras-pagina.png)

*No print (dados de exemplo), a safra aparece pelo nome curto (26/27) e o Ano agrícola é o ano do início (2026). Valem a Tabela de campos e as regras abaixo.*

Os números abaixo são os do print.

| Nº | Item | Regra |
|---|---|---|
| 1 | Trilha | "Cadastros › Safras". |
| 2 | Título | "Safras". |
| 3 | Subtítulo | "Consulte as safras cadastradas no ERP Compass." |
| 4 | Título do quadro | "Safras cadastradas". |
| 5 | Etiqueta | "Consulta · ERP Compass". |
| 6 | Coluna Safra | Ver Tabela de campos. |
| 7 | Coluna Data início | Ver Tabela de campos. |
| 8 | Coluna Data fim | Ver Tabela de campos. |
| 9 | Coluna Ano agrícola | Ano agrícola da safra. Aparece em todas as linhas, mesmo quando se repete. |

### Sem dados

- Nenhuma safra no ERP Compass: "Nenhuma safra cadastrada" e "As safras são cadastradas no ERP Compass."

![Novo Produto: Cadastros > Safras. Sem dados.](../img/safras-sem-dados.png)

## Origem dos dados

Safra, Data início, Data fim e Ano agrícola **vêm do cadastro de safras do cliente no ERP Compass**.

### Tabela de campos

| Coluna | Campo no ERP Compass | Formato | Exemplo |
|---|---|---|---|
| Safra | Descrição | Texto | 2026/2027 |
| Data início | Data Início Safra | dd/mm/aaaa | 01/09/2026 |
| Data fim | Data Fim Safra | dd/mm/aaaa | 28/02/2027 |
| Ano agrícola | Ano Saldo | Número | 2027 |

Sem informação no campo: mostrar "—". Todas as colunas com o mesmo texto, sem negrito.

![ERP Compass: Cadastro de Safras.](../img/erp_cadastro_safra.jpg)

## Regras de Negócio

- **Ano agrícola:** vem do campo Ano Saldo do cadastro de safras do cliente no ERP Compass, sem cálculo. O cliente define se é o ano de início ou o de fim da safra.
- **Nome da safra:** a Descrição do ERP, como está cadastrada (ex.: 2026/2027). Vale em todo o produto.
- **Ordem da tabela:** da safra mais recente para a mais antiga, pelo Ano agrícola. No mesmo Ano agrícola, a safrinha vem antes da safra principal (safrinha: Descrição com os dois anos iguais, ex.: 2027/2027).
- **Só consulta:** não há incluir, editar nem excluir. Mudanças são feitas no ERP Compass e aparecem aqui.

## Cenários de teste

1. Abrir Cadastros › Safras: a tabela mostra todas as safras do ERP Compass, com as quatro colunas (Safra, Data início, Data fim, Ano agrícola).
2. Conferir a ordem: mais recente primeiro; no mesmo Ano agrícola, a safrinha vem antes da safra principal.
3. Conferir o nome: a coluna Safra mostra a Descrição do ERP (ex.: 2026/2027).
4. Conferir o Ano agrícola: igual ao Ano Saldo do ERP, sem cálculo.
5. Conferir que não há como incluir, editar ou excluir uma safra.
6. Alterar uma safra no ERP Compass e conferir que a mudança aparece na tela.
7. Safra sem um dos campos no ERP: a célula mostra "—".
8. Sem nenhuma safra no ERP Compass: aparece "Nenhuma safra cadastrada" e "As safras são cadastradas no ERP Compass."
