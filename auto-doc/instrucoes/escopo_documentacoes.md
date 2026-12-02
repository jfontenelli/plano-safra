# Escopo das documentações — Plano de Safra

Associar os escopos abaixo aos arquivos Word existentes pelo identificador e nome. Não renomear, criar ou duplicar documentos para ajustar esta lista. Em caso de divergência, solicitar decisão humana. Documentos de Cadastros e demais documentos existentes integram o inventário, mas seus escopos específicos não são redefinidos aqui.

## 1. Apresentação do Plano de Safra, consulta de planos e Histórico de versões
Objetivo do produto; organização do menu Planos e Cronograma; guia Planos de Safra com filtros, colunas, status e ações Abrir, Exportar XLSX e Excluir plano; guia Histórico de versões com colunas, filtros e abertura pela linha; estado sem planos.

## 2. Criação do Plano de Safra
Duas etapas de criação, formas de iniciar o planejamento, campos, obrigatoriedades, validações e Editar talhões.

## 3. Gerenciamento de versões
Abertura e escolha da versão apresentada; cabeçalho, indicador Salvo, Atualizar planejamento, consulta de versões atualizadas, Trocar versão, Criar nova versão, regras de consulta e edição por status e atualização do planejamento usado pela Gestão da Lavoura.

## 4. Planejamento do plantio
Grupo Plantio nas visualizações Tabela e Mapa, indicadores, painel do talhão, Planejar plantio e previsão de colheita.

## 5. Planejamento de tarefas
Guias dos grupos, lista de tarefas e DAPs, data prevista, navegação, Operação de campo com área por talhão e Colheita com ciclo da variedade.

## 6. Planejamento de insumos
Tipos Defensivo, Fertilidade e Aplicação de insumos; Recomendação, produtos, princípio ativo ou matéria-prima, dose padrão e por talhão, Planejar em lote, Copiar para outras tarefas e filtros Todos os talhões e Não planejados.

## 7. Resumo do plano
Visualizações Tabela e Produtos, necessidade de insumos, estoque, quantidade a reservar e a comprar, dose média, fórmulas e origem dos dados.

## 8. Validação do plano
Pendências do planejamento e ações Corrigir, Ignorar e Desfazer, com seus efeitos.

## 9. Cronograma de Safras
Linha do tempo, filtros, legenda, informações exibidas e interações disponíveis.

## Limites
Respeitar o escopo de cada documento. Detalhar regras compartilhadas no documento responsável e referenciar nos demais. Não expandir para Gestão da Lavoura além das interfaces previstas. Confirmar nomenclatura e comportamentos com o contexto e o protótipo vigentes; divergências exigem decisão humana. Não reabrir documentos aprovados automaticamente.

## Cadastro de Talhões

**Arquivo:** `CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx`

**Objetivo:** Permitir a consulta dos talhões e suas respectivas áreas cadastrados no ERP Compass e complementar esses dados com seus limites geográficos, sem alterar os cadastros de origem.

### Escopo da documentação

1. **Consulta de talhões:** origem dos dados, filtros em cascata (Empresa, Filial, Aglomerado e Fazenda), seleção inicial da fazenda, limpeza dos filtros, lista de talhões, área ERP e área geométrica.
2. **Mapa:** visualização dos polígonos, ferramentas de navegação, retorno à visualização inicial e interação entre a lista de talhões e o mapa.
3. **Desenho de polígonos:** seleção do talhão, desenho, validação da geometria, salvamento e cancelamento.
4. **Edição de polígonos:** movimentação, inclusão e remoção de vértices, validação e atualização da área geométrica.
5. **Exclusão de polígonos:** remoção da geometria sem excluir ou alterar o cadastro do talhão no ERP Compass.
6. **Importação individual:** formatos aceitos, seleção do talhão, prévia da geometria, comparação das áreas, importação e substituição do polígono existente.
7. **Importação em lote:** formatos aceitos, seleção da coluna com os nomes dos talhões, associação automática por nome, associação manual pela tabela ou pelo mapa, conferência, seleção dos polígonos e confirmação da importação.
8. **Identificação de pendências:** contador e filtro de talhões sem geometria, identificação de polígonos que serão substituídos e mensagens de confirmação.
9. **Integração com o UniGestor:** recuperação dos polígonos existentes e vinculação aos respectivos talhões cadastrados no ERP Compass.
10. **Unir polígonos:** com dois ou mais talhões selecionados com polígono, escolha do talhão que fica com os polígonos unidos (como partes dele); os demais talhões ficam sem geometria.
11. **Dividir polígono:** em um talhão com mais de uma parte, escolha do talhão de destino de cada parte; as partes que ficam no mesmo talhão continuam unidas, e o talhão de destino que já tinha geometria fica só com as partes recebidas.

### Situações a cobrir nos cenários de teste
- Fazenda com talhões, nenhum com geometria.
- Fazenda com parte dos talhões sem geometria.
- Fazenda sem talhões cadastrados no ERP Compass.
- Talhão com cadastro no ERP Compass e geometria: editar, substituir pela importação, excluir.
- Polígono do arquivo sem talhão correspondente no ERP Compass: não é importado e o talhão não é criado.
- Talhão com geometria de várias partes ou com buracos: área geométrica e limites da edição.
- Vários polígonos do arquivo com o mesmo nome de talhão.
- Arquivo incompleto ou em formato não aceito.
- Troca do talhão de uma geometria na edição, para um talhão que já tem geometria.
- Vários talhões selecionados: exclusão em lote, incluindo talhões sem polígono.
- Geometria inválida: menos de três vértices ou segmentos que se cruzam.

### Limites do escopo
- As fazendas e os talhões são cadastrados no ERP Compass.
- Não é permitido criar, renomear ou excluir fazendas e talhões nesta tela.
- A fazenda não possui geometria no MVP.
- Cada talhão pode possuir, no máximo, um polígono.
- A área calculada pela geometria não altera a área cadastrada no ERP Compass.
- A documentação não contempla o planejamento agrícola ou a utilização dos polígonos nas telas do Plano de Safra.

### Orientações para revisão
Conferir as funcionalidades, os campos, as ações, as validações e as mensagens com o protótipo e o contexto do produto.

Incluir somente as regras de negócio e os cenários de teste necessários para eliminar ambiguidades e garantir o funcionamento esperado.

Encaminhar divergências entre o protótipo, a documentação e a base de conhecimento para decisão da Fontenelli.

### Pontos a confirmar com a Fontenelli (divergências com o protótipo de 01/12/2026)
Até a decisão, não tratar estes itens do escopo como fato:
- Itens 6 e 7: o protótipo tem uma janela de importação só, sem separar importação individual e em lote; não há comparação de áreas na importação.
- Item 8: o contador e o filtro "Sem geometria" saíram da lista; hoje a etiqueta "Sem geometria" aparece na linha do talhão e na conferência da importação.
- Limite "no máximo, um polígono": o talhão pode ter uma geometria de várias partes e com buracos (multiparte).
- Item 1, "filtros em cascata": a Empresa limita Filial, Aglomerado e Fazenda; Filial, Aglomerado e Fazenda não limitam uns aos outros e sempre combinam com a fazenda escolhida. Há também o filtro Talhão.
- Item 4: a edição também permite trocar o talhão da geometria; talhão com várias partes ou buracos só permite a troca de talhão.
