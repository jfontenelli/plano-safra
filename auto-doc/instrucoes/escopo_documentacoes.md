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

**Arquivo:** `CH 00000_2_Cadastro_Talhoes` (o sufixo do nome acompanha a etapa)

**Objetivo:** Permitir a consulta dos talhões e suas respectivas áreas cadastrados no ERP Compass e complementar esses dados com seus limites geográficos, sem alterar os cadastros de origem.

### Escopo da documentação

1. **Consulta de talhões:** origem dos dados, filtros (Empresa, Filial, Aglomerado, Fazenda e Talhão: a Empresa limita Filial, Aglomerado e Fazenda; Filial, Aglomerado e Fazenda não limitam uns aos outros e sempre combinam com a fazenda escolhida), seleção inicial da fazenda, limpeza dos filtros, lista de talhões, área ERP e área geométrica.
2. **Mapa:** visualização dos polígonos, ferramentas de navegação, retorno à visualização inicial e interação entre a lista de talhões e o mapa.
3. **Desenho de polígonos:** seleção do talhão, desenho, validação da geometria, salvamento e cancelamento.
4. **Edição de polígonos:** movimentação, inclusão e remoção de vértices, validação e atualização da área geométrica; troca do talhão da geometria (se o talhão escolhido já tem geometria, ela é substituída). Talhão com várias partes ou com buracos só permite a troca do talhão: o desenho não é editado no mapa (para mudá-lo, importar de novo).
5. **Exclusão de polígonos:** remoção da geometria sem excluir ou alterar o cadastro do talhão no ERP Compass.
6. **Importação de geometria:** uma janela só, para um ou vários talhões (não há importação individual separada da em lote): formatos aceitos (Shapefile em .zip ou .shp + .shx + .dbf + .prj, KML e KMZ), prévia no mapa e substituição do polígono existente. Não há comparação de áreas na importação.
7. **Conferência da importação:** seleção da coluna com os nomes dos talhões, associação automática por nome, associação manual pela tabela ou pelo mapa, seleção dos polígonos (a linha que substitui um polígono existente já vem marcada, com o aviso de substituição) e confirmação da importação.
8. **Identificação de pendências:** etiqueta "Sem geometria" na linha do talhão (coluna da área geométrica) e na conferência da importação, identificação dos polígonos que serão substituídos e mensagens de confirmação. Não há contador nem filtro de talhões sem geometria.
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
- Cada talhão tem, no máximo, uma geometria, que pode ter várias partes e buracos (multiparte).
- A área calculada pela geometria não altera a área cadastrada no ERP Compass.
- A documentação não contempla o planejamento agrícola ou a utilização dos polígonos nas telas do Plano de Safra.

### Orientações para revisão
Conferir as funcionalidades, os campos, as ações, as validações e as mensagens com o protótipo e o contexto do produto.

Incluir somente as regras de negócio e os cenários de teste necessários para eliminar ambiguidades e garantir o funcionamento esperado.

Encaminhar divergências entre o protótipo, a documentação e a base de conhecimento para decisão da Fontenelli.

### Ajuste ao protótipo (02/12/2026)
Decisão da Fontenelli: o escopo acima segue o protótipo. As divergências anotadas em 01/12/2026 (importação em uma janela só, sem comparação de áreas; etiqueta "Sem geometria" no lugar do contador e do filtro; geometria multiparte; filtros; troca do talhão na edição) foram resolvidas a favor do protótipo e não são mais questões para a Fontenelli.
