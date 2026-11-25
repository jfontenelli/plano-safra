# 4.4 Cadastros › Tarefas

## Objetivo

Consultar os grupos de tarefa e as tarefas de cada cultura, cadastrados no ERP Compass, e definir o que só o Plano de Safra preenche: o Tipo de cada grupo e o DAP padrão de cada tarefa. Esses valores são usados ao criar um plano de safra.

## Acesso

Menu **Cadastros › Tarefas**.

![Novo Produto: Cadastros > Tarefas.](../img/tarefas-acesso.png)

## Descrição da tela

À esquerda, a lista das culturas. À direita, os grupos de tarefa e as tarefas da cultura escolhida, onde se definem o Tipo de cada grupo e o DAP padrão de cada tarefa.

![Novo Produto: Cadastros > Tarefas > Itens da tela.](../img/tarefas-pagina.png)

Os números abaixo são os do print.

| Nº | Item | Regra |
|---|---|---|
| 1 | Trilha | "Cadastros › Tarefas". |
| 2 | Título | "Tarefas". |
| 3 | Subtítulo | "Consulte os grupos de tarefa e as tarefas cadastradas no ERP Compass." |
| 4 | Título da lista | "CULTURAS". |
| 5 | Botão « | Recolhe a lista. Ver Lista recolhida. |
| 6 | Cultura | Nome da cultura, em ordem alfabética. Clicar abre a cultura à direita. |
| 7 | Nº de grupos | "6 grupos de tarefa", "1 grupo de tarefa". |
| 8 | Cultura sem grupo | "Nenhum grupo". Ver Sem dados. |
| 9 | Setas ‹ › | Cultura anterior e próxima, na ordem da lista. Apagadas na primeira e na última. Dicas: "Cultura anterior: <cultura>" e "Próxima cultura: <cultura>". |
| 10 | Etiqueta | "Consulta · ERP Compass", na linha do nome da cultura, à direita. |
| 11 | Instrução | "Defina o tipo do grupo de tarefa e preencha o DAP de cada tarefa. As tarefas serão utilizadas no plano de safra da cultura." |
| 12 | Grupo de tarefa | Nome do grupo. Os grupos ficam um embaixo do outro. |
| 13 | Tipo | Seleção única entre Plantio, Aplicação de insumos, Operação de campo e Colheita. Plantio e Colheita podem ser atribuídos a apenas um grupo da cultura. |
| 14 | Nº de tarefas | "3 tarefas", "1 tarefa". |
| 15 | Tarefa | Nome da tarefa. |
| 16 | DAP padrão | Editável, menos no grupo com Tipo Colheita. Ver regras. |

Depois da primeira alteração, aparece à direita do título "✓ Salvo às hh:mm" (não está no print).

Dica no título DAP padrão: "Dias após o plantio. Negativo = antes do plantio".

### Grupo com Tipo Colheita

No grupo com Tipo Colheita, o DAP padrão não se edita e mostra "pelo ciclo", em itálico e cinza (1), com a dica "Data de plantio + ciclo da variedade".

![Novo Produto: Cadastros > Tarefas. Grupo Colheita.](../img/tarefas-colheita.png)

### Recolher e expandir a lista de culturas

- Clicar em « (1) recolhe a lista de culturas, exibindo uma faixa lateral estreita com o botão » no topo e o título "CULTURAS" na vertical.
- O quadro da cultura ocupa toda a largura restante.
- Com a lista recolhida, a navegação entre culturas é realizada pelas setas ‹ › (3).
- Clicar em » (2) expande novamente a lista de culturas.
- O estado da lista (recolhida ou expandida) é mantido ao trocar de cultura.

![Novo Produto: Cadastros > Tarefas. Lista expandida.](../img/tarefas-expandida.png) ![Novo Produto: Cadastros > Tarefas. Lista recolhida.](../img/tarefas-recolhida.png)

*Novo Produto: Cadastros > Tarefas. Lista expandida e recolhida.*

### Sem dados

- Cultura sem grupo: "Nenhum grupo de tarefa para <cultura>" e "Os grupos e as tarefas desta cultura são cadastrados no ERP Compass."
- Grupo sem tarefa: "Nenhuma tarefa neste grupo."

![Novo Produto: Cadastros > Tarefas. Sem dados.](../img/tarefas-sem-dados.png)

## Origem dos dados

Grupos de tarefa e tarefas (nomes), por cultura, **vêm do ERP Compass**.

O **Tipo** do grupo e o **DAP padrão** da tarefa são preenchidos no Plano de Safra.

> 📷 **Print do ERP Compass:** cadastro de grupos de tarefa e tarefas. De lá vêm: Cultura, Grupo de tarefa e Tarefa.

### Tabela de tarefas (uma por grupo)

| Coluna | Origem | Formato | Exemplo |
|---|---|---|---|
| Tarefa | Nome da tarefa no ERP Compass | Texto | Subsolagem |
| DAP padrão | Preenchido no Plano de Safra | Número inteiro, em dias. Vazio: "—" | -60 |

## Regras de Negócio

- **Cadastro vem do ERP:** grupos e tarefas não se criam, não se renomeiam e não se excluem aqui. Os grupos ficam na ordem do cadastro.
- **Lista de culturas:** em ordem alfabética. A página abre na primeira cultura.
- **Tipo do grupo:** uma das quatro opções. Cada cultura tem apenas um grupo do tipo Plantio e um grupo do tipo Colheita. Quando um desses tipos já está atribuído, a opção aparece desabilitada nos demais grupos, com o nome do grupo que a utiliza (ex.: "Plantio (já em Plantio)").
- **DAP padrão:** número inteiro de dias após o plantio. Negativo = antes do plantio; 0 = dia do plantio; vazio = sem DAP.
- **DAP da Colheita:** no grupo com Tipo Colheita, o DAP padrão não se edita. A colheita é sempre a data de plantio + o ciclo da variedade.
- **Decimal:** arredonda para o inteiro mais próximo (2,6 vira 3).
- **Valor inválido:** aviso "Informe o DAP em dias (número inteiro)." e volta o valor anterior.
- **Ordem das tarefas:** ao abrir, a ordem do ERP Compass. Depois de salvar um DAP, o grupo se reordena pelo DAP, do menor para o maior; sem DAP vai para o fim.
- **Salvar:** cada alteração salva na hora, sem botão Salvar.
- **Planos novos:** Tipo e DAP padrão valem para os planos criados depois com "Usar operações cadastradas no ERP Compass". Planos já criados não mudam.

## Cenários de teste

**Página e lista de culturas:**

1. Acessar Cadastros › Tarefas: a página exibe a trilha, o título "Tarefas" e o subtítulo, e abre na primeira cultura em ordem alfabética.
2. Lista de culturas: as culturas aparecem em ordem alfabética, cada uma com o número de grupos de tarefa cadastrados no ERP Compass.

**Grupos e tarefas:**

3. Cultura com grupos de tarefa: os grupos aparecem na ordem do cadastro do ERP Compass, cada um com o nome, o Tipo, o número de tarefas e a tabela de tarefas.
4. Cultura sem grupos de tarefa: a tela exibe "Nenhum grupo de tarefa para <cultura>".
5. Ordem das tarefas: ao abrir uma cultura, as tarefas de cada grupo aparecem na ordem do cadastro do ERP Compass.

**Tipo do grupo:**

6. Trocar o Tipo de um grupo: o novo valor é mantido e aparece "✓ Salvo às hh:mm".
7. Em uma cultura com um grupo do tipo Plantio e um do tipo Colheita, abrir o Tipo de outro grupo: as opções Plantio e Colheita aparecem desabilitadas, com o nome do grupo que as utiliza. Trocar o Tipo do grupo Colheita para outro tipo libera a opção Colheita nos demais grupos.

**DAP padrão:**

8. Alterar o DAP padrão de uma tarefa para um valor menor que o da tarefa anterior: a tarefa passa para antes dela no grupo.
9. Digitar um número decimal (ex.: 2,6): o valor é arredondado para o inteiro mais próximo (3).
10. Digitar um valor não numérico: aparece o aviso "Informe o DAP em dias (número inteiro)." e o valor anterior volta.
11. Apagar o DAP padrão de uma tarefa: a célula exibe "—" e a tarefa vai para o fim do grupo.
12. Grupo com Tipo Colheita: o DAP padrão exibe "pelo ciclo", em itálico e cinza, e não pode ser editado.

**Planos novos:**

13. Criar um plano com "Usar operações cadastradas no ERP Compass": o plano usa o Tipo e o DAP padrão definidos aqui. Um plano já criado não muda.

**Recolher e expandir a lista de culturas:**

14. Clicar em « recolhe a lista em uma faixa com o botão » e o título "CULTURAS" na vertical; clicar em » expande a lista novamente.
15. Com a lista recolhida, trocar de cultura pelas setas ‹ ›: a lista continua recolhida.

**Cadastro vindo do ERP Compass:**

16. Não é possível criar, renomear ou excluir grupo ou tarefa.
