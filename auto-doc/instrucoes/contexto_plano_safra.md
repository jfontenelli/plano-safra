# Contexto do Plano de Safra — base de conhecimento para documentação funcional

Consolidado em 01/12/2026 a partir do protótipo (branch `doc-planos`, com alterações ainda não commitadas), dos documentos do projeto e dos registros acessíveis. Serve para que outra instância do Claude Code ou o Codex entendam e documentem o produto sem o histórico das conversas.

## 0. Como ler este arquivo

### 0.1 Classificação de cada informação

| Marca | Significado |
|---|---|
| **[CONFIRMADO]** | Regra registrada como "Definido" em `docs/DECISOES.md` ou nos docs de tela, e coerente com o protótipo. |
| **[IMPLEMENTADO]** | Comportamento que o protótipo faz hoje. Não é, por si só, regra de negócio confirmada. |
| **[SIMULADO]** | Comportamento ou dado fictício do protótipo (OS, execuções, estoques, mapas de exemplo). Não documentar como regra. |
| **[PREVISTO]** | Entrega posterior ou previsto sem definição. |
| **[PAUSADO]** | Funcionalidade construída e retirada para rascunho (`rascunhos/`, marcas do git). Não documentar como atual. |
| **[A CONFIRMAR]** | Ambíguo, divergente ou sem fonte. A decisão é da responsável pelo produto. |

### 0.2 Siglas de fonte

| Sigla | Arquivo |
|---|---|
| DEC n | `docs/DECISOES.md`, seção n (fonte de verdade das regras de negócio) |
| TEL | `docs/TELAS.md` (índice das telas e mapa de navegação) |
| T01…T11 | `docs/telas/NN-*.md` (detalhe de cada tela) |
| ESTILO | `docs/desenvolvimento/ESTILO.md` (guia de estilo da documentação para dev) |
| PEND | `docs/desenvolvimento/pendentes.md` |
| AG-DOC | `.claude/agents/documentador.md` (inclui as instruções da usuária de 01/12/2026 para o menu Plano de Safra) |
| W-… | Word de especificação em `crm/cadastro/` e `crm/plano_safra/` |
| RASC | `rascunhos/<pasta>/README.md` |
| REU | `docs/reunioes/reuniao_stakeholders_2026_10_13.md` (histórica; boa parte superada) |
| COD | código do protótipo (`js/`, `index.html`) |

### 0.3 Precedência das fontes
1. `docs/DECISOES.md` vale sobre as imagens de `referencias/` e sobre o protótipo quando a divergência é de regra.
2. Quando DECISOES e o doc da tela divergem, a data mais recente indicada no texto costuma prevalecer, mas **isso não foi confirmado como regra**: tratar como [A CONFIRMAR] (seção 7).
3. Na documentação para dev, a Especificação (Word) vale sobre o protótipo quando a diferença é de dado de exemplo (ex.: "26/27" no protótipo, "2026/2027" na Especificação) (AG-DOC).
4. Os docs do projeto são escritos como "estado atual" (decisão alterada é reescrita), mas vários trechos ainda carregam histórico ("antes…", "desde…"). **Ignorar o histórico ao documentar.**

---

## 1. Contexto do produto

### 1.1 Objetivo
- Estruturar o planejamento agronômico da safra **por safra, fazenda e cultura**, com o planejamento feito **talhão a talhão**: culturas e variedades, tarefas (operações) agrícolas com datas previstas e insumos com doses e quantidades (W-Menu_Navegacao; DEC 4.3).
- O plano organiza a necessidade de insumos, alimenta o calendário agrícola e, a partir da versão atualizada, será a base das Ordens de Serviço (OS) (T01; DEC 5).
- O planejamento serve de base para a Gestão ao longo da safra (W-Menu_Navegacao).
- Nos Word para dev, o sistema é chamado **"Novo Produto"**; o ERP é o **ERP Compass** (W-…).

### 1.2 Natureza do protótipo
- Protótipo navegável e preenchível para validar a jornada com clientes (agrônomos, técnicos, compras). **Não é o produto final nem o MVP**; o MVP sai da validação (CLAUDE.md; DEC 1).
- HTML, CSS e JavaScript puros, sem framework; dados só na memória do navegador (perdem-se ao fechar); mapa (Leaflet) e .xlsx (SheetJS) por CDN (CLAUDE.md).
- Arquivo único para compartilhar: `compartilhar/plano-safra.html`, gerado por `node ferramentas/gerar-compartilhar.js` (CLAUDE.md).
- Validação com clientes do médio-norte de MT (perto de Sorriso); dados de exemplo próximos da realidade, com fontes nos comentários de `js/dados-exemplo.js` (T04.2 §11).
- Como o Plano de Safra já foi validado com clientes, o desenvolvimento deve ficar o mais próximo possível do protótipo e da documentação (W-Menu_Navegacao).

### 1.3 Módulos e escopo

| Módulo (menu) | Itens | Escopo | Situação |
|---|---|---|---|
| **Plano de Safra** | Planos · Cronograma | Criar, planejar, validar, versionar e consultar planos | [IMPLEMENTADO] Entrega atual de documentação para dev |
| **Gestão** (antes "Gestão da Lavoura") | Operações (Acompanhamento · Calendário · Desvios de data · Central OS) · Estoque (Desvio de produto · Risco de falta de produto) | Acompanhar a execução pelas OS, desvios e estoque | [IMPLEMENTADO] no protótipo com dados [SIMULADO]; [PREVISTO] como entrega posterior de documentação/desenvolvimento |
| **Cadastros** | Safras · Talhões · Culturas · Tarefas | Consultar cadastros do ERP Compass e completar geometria, tipo do grupo e DAP padrão | [IMPLEMENTADO] Entrega atual |

- **Escopo da entrega atual (documentação para dev):** Cadastros e Plano de Safra, mais o fluxo geral. A Gestão vem em entrega posterior (incluirá calendário agrícola, abertura de OS, acompanhamento de estoque e execução). Orçamento, pré-cadastro e TSI não entram (docs/desenvolvimento/README.md; W-Menu_Navegacao).
- **Fora do Plano de Safra** [PREVISTO, sem definição]: transferência de insumos entre fazendas; estoque por fazenda para cada agrônomo; análise de solo, recomendação nutricional, monitoramento de pragas e doenças, biblioteca agronômica (DEC 6.6). Na Gestão: validação dos lançamentos das OS; altura de plantas e infestação de pragas e doenças (DEC 4.0).

### 1.4 Integrações

**ERP Compass** [CONFIRMADO] (DEC 3; T11; W-…)
- Vêm do ERP e **não se criam, renomeiam nem excluem** no produto (inclusive no plano em construção): empresas, filiais, aglomerados, **fazendas** (nome e área), **talhões** (nome e área), **safras** (com Data início, Data fim e Ano Agrícola = "Ano Saldo" do ERP), **culturas e variedades**, **ciclo das variedades** (por Safra · Região Gerencial · Variedade, em Cadastro de Variedades › Ciclos), **grupos de tarefa e tarefas** (só o nome).
- Hierarquia do ERP: Empresa › Filial › Aglomerado › Fazenda › Talhão (DEC 3).
- **Região Gerencial** da fazenda: vale a ligada à fazenda; sem ela, a do aglomerado; sem nenhuma, a fazenda não tem ciclo ("—") e os planos dela ficam sem previsão de colheita (DEC 3).
- Telas de Cadastros mostram "Dados atualizados em dd/mm/aaaa às hh:mm" (última sincronização; no protótipo, a hora de abertura da página) [SIMULADO] (T11).
- **Estoque** vem do Compass, integração a definir [PREVISTO] (DEC 5). No protótipo, `DADOS.estoques` [SIMULADO].
- **OS** integradas ao Compass; hoje os clientes preenchem no Compass e no UniLavoura (DEC 6.2). Onde a OS será programada, alterada e fechada está em aberto (DEC 7, item 4).

**UniGestor** [A CONFIRMAR]
- A única referência encontrada: "Os polígonos existentes no UniGestor deverão ser recuperados e vinculados aos respectivos talhões para utilização nos mapas de planejamento do plantio e acompanhamento das operações agrícolas" (W-CH 00000_2_Cadastro_Talhoes).
- O CLAUDE.md proíbe usar o nome UniGestor **na interface do protótipo**. Não há outra regra sobre integração com o UniGestor nos documentos.

### 1.5 Origem e responsabilidade dos dados

| Dado | Origem | Onde se edita no produto |
|---|---|---|
| Empresa, filial, aglomerado, fazenda, talhão (nome e área), safra, cultura, variedade, ciclo, grupo de tarefa e tarefa (nome) | ERP Compass | Não se edita |
| Geometria (polígono) do talhão | Produto (desenhar, importar, editar, unir, dividir, excluir) | Cadastros › Talhões |
| Tipo do grupo de tarefa e DAP padrão da tarefa | Produto | Cadastros › Tarefas |
| Plano, versões, talhões incluídos, área planejada, plantio, recomendações, doses, DAP no plano, pendências ignoradas, volume a reservar | Produto | Plano de Safra |
| Data de abertura/fechamento de OS, área apontada, dose aplicada, executor | Futuras OS | [SIMULADO] no protótipo |
| Estoque por fazenda e produto | ERP Compass (a definir) | [SIMULADO] no protótipo |
| Histórico de produtividade e chuva do talhão | Não definido | [SIMULADO] (`DADOS.historico`) [A CONFIRMAR] origem real |

### 1.6 Perfis (DEC 2) [CONFIRMADO como mapeamento; sem permissões no protótipo]
Agrônomo corporativo (constrói o plano) · Time corporativo (revisa e aprova) · Analista de compras (orçamento) · Agrônomo da fazenda (programação agronômica da OS) · Líder de operações (nome provisório; máquina e operador) · Funcionário da fazenda (executa a OS).
- No protótipo e nos Word: **sem perfis nem distinção de permissões** por enquanto; o rodapé do menu mostra o usuário "Unisystem" (DEC 4.0; W-Versoes).

---

## 2. Estrutura funcional

### 2.1 Menu lateral [IMPLEMENTADO] (DEC 4.0; W-Menu_Navegacao; COD `index.html`, `js/app.js`)
- Três grupos: **Plano de Safra · Gestão · Cadastros**; usuário no rodapé (menu do usuário: **Configurações** › Aparência Claro | Escuro; **Sair** ainda não faz parte do protótipo).
- Começa **minimizado** (barra estreita só com os ícones dos grupos). Passar o mouse no ícone abre ao lado um **painel da altura da página** com o nome do grupo e os itens; fecha ao tirar o mouse, escolher item, clicar fora ou Esc. Clicar no **ícone da UniSystem** expande (ícone + nome) e minimiza. O estado se mantém ao navegar; ao recarregar volta minimizado.
- No menu expandido, cada grupo tem setinha para minimizar os itens; o nome do grupo leva ao primeiro item (Plano de Safra → Planos; Gestão → Operações; Cadastros → Safras).
- Item da página aberta: fundo verde-escuro, negrito, traço amarelo à esquerda; com plano aberto, **Planos** fica destacado.
- Modo escuro: escolha não é guardada ao recarregar. **A documentação para dev descreve só o modo claro** (ESTILO).

### 2.2 Mapa de navegação (estado atual)

```
Plano de Safra
 ├─ Planos (#/plano-safra) — título "Planos de Safra"
 │   ├─ sem nenhum plano → Primeiro uso (T01) → [Criar Plano Safra]
 │   ├─ guia Planos de Safra ─[+ Criar Plano Safra]→ Criar Plano (T02, tela inteira, 2 etapas) → plano aberto
 │   │        ├─[clique na linha / ⋯ Abrir]→ plano aberto (#/plano/<id>/<aba>)
 │   │        └─[⋯] Abrir · Criar nova versão · Histórico de versões · Exportar XLSX · Excluir plano
 │   └─ guia Histórico de versões ─[clique na linha]→ abre aquela versão
 │   Plano aberto: abas Planejamento (T04.1–04.3) · Resumo (T05) · Validação (T04.0)
 │                 [‹ Planos de Safra] volta à lista
 └─ Cronograma (#/cronograma-safras) — "Cronograma de Safras" (T03.1)
Gestão (vários planos somados; última versão atualizada de cada)
 ├─ Operações (#/planejado-executado/<guia>): Acompanhamento · Calendário (T07) · Desvios de data · Central OS (T09)
 └─ Estoque (#/estoque/<guia>): Desvio de produto · Risco de falta de produto (T10)
Cadastros (#/cadastros/<item>): Safras · Talhões ("Mapa de talhões") · Culturas · Tarefas (T11)
```
- Ordem das guias de Operações no código: **Acompanhamento · Calendário · Desvios de data · Central OS** (COD `js/telas/monitoramento-aplicacoes.js`, `PAGINAS`). Cada página abre na última guia usada (no começo, Acompanhamento e Desvio de produto).
- Sem nenhum plano cadastrado, Cronograma, Calendário, Operações, Estoque e Central OS mostram "Crie seu primeiro plano para visualizar…" com "+ Criar Plano de Safra" (DEC 4.0).

### 2.3 Telas e funcionalidades

#### Plano de Safra › Planos (T03; DEC 4.1) [IMPLEMENTADO]
- **Primeiro uso** (nenhum plano): ilustração, "Comece o planejamento da sua safra", texto "O Plano de Safra organiza as necessidades de compra de insumos, gera o Calendário Agrícola e, a partir da versão atualizada, cria automaticamente as Ordens de Serviço." e botão "Criar Plano Safra" (T01).
- Guias **Planos de Safra** (abre nela) e **Histórico de versões**, com os mesmos filtros.
- **Filtros:** Ano agrícola · Safra · Cultura · Fazenda + **Status do plano** (só Em construção e Atualizado); **Mais filtros** (painel "Filtros adicionais") com Empresa · Filial · Aglomerado (limitam a Fazenda); **Limpar filtros** (T03; DEC 4.0).
- **Tabela "Planos de Safra Cadastrados":** Safra · Fazenda · Cultura · Área (ha) · Status · Ações (⋯); com o nível Empresa, Empresa depois da Safra. Ordenação por coluna (vazios no fim). Ordem padrão: status e, no mesmo status, Safra (ordem do cadastro), Empresa, Fazenda, Cultura.
- **+ Criar Plano Safra** no cabeçalho do cartão. **Sem plano nos filtros:** "Nenhum Plano de Safra cadastrado" e "Clique em [+ Criar Plano Safra] para começar seu planejamento.", com o botão no meio da frase, que abre o Criar Plano já com os filtros.
- **Clique na linha** abre o plano (versão em construção ou, sem ela, a última atualizada, em consulta).
- **Menu do plano** (⋯ ou botão direito): Abrir · Criar nova versão · Histórico de versões · Exportar XLSX · (separador) · Excluir plano (vermelho).
  - Criar nova versão: a partir da última atualizada; desabilitado com versão em construção ("A versão 0.3 já está em construção").
  - Excluir plano: permitido enquanto nenhuma OS foi gerada; depois, desabilitado ("O plano já gerou Ordens de Serviço"). Confirmação "Excluir plano?"; aviso "Plano excluído"; sem planos, volta ao Primeiro uso.
- **Histórico de versões:** uma linha por versão; colunas Safra, Empresa, Fazenda, Cultura, Versão, Status, Última atualização, Atualizado por (todas ordenáveis). Sem escolha: primeiro o plano salvo/atualizado por último, versões juntas, da maior para a menor. Clique abre a versão.
- No escuro, foto do campo no topo (só no escuro).

#### Plano de Safra › Criar Plano de Safra (T02; DEC 4.2) [IMPLEMENTADO]
- Tela inteira, duas etapas: **1 Definir o plano ── 2 Como iniciar**.
- **Etapa 1:** Safra · Cultura · Fazenda (obrigatórias; com nível Empresa, Safra · Empresa · Cultura · Fazenda). Safras só do cadastro (ERP). Culturas no protótipo: Soja e Milho (nenhuma pré-escolhida). **Uma fazenda por vez.**
  - Tabela **Talhões**: Talhão (caixa) · Área cadastrada · **Área planejada** (lápis). Ao escolher a fazenda, todos marcados com área planejada = cadastrada. Pé: "Área planejada total 810 / 845 ha · 95,9% da área cadastrada".
  - Botões Cancelar e **Próximo →** (parece desabilitado até tudo certo; clicado mostra "Preenchimento obrigatório" / "Preencha os campos obrigatórios." / "Confira a fazenda.").
- **Etapa 2 · Como iniciar** ("Como deseja iniciar o plano?"): dois cartões, um embaixo do outro, o primeiro já marcado:
  - **Usar tarefas cadastradas no ERP Compass** — "As tarefas são criadas e editadas somente no ERP Compass." (no protótipo, usa o modelo da cultura) [SIMULADO quanto ao conteúdo].
  - **Copiar outro plano de safra** — "Copie um plano de safra da mesma cultura." Lista obrigatória "Plano para copiar".
  - Botões **‹ Voltar** e **Começar o planejamento**.
- **O plano só passa a existir em "Começar o planejamento"**: nasce a **versão 0.1 em construção** e abre no Planejamento com o aviso "Plano criado". Cancelar, X ou Esc descartam tudo.
- **Editar talhões** (Mais ações, só versão em construção): mesma tabela, com marcações de incluído/removido/área alterada; Cancelar · Aplicar (DEC 4.2).

#### Plano aberto — cabeçalho e versões (DEC 4.1.1; W-Versoes) [IMPLEMENTADO]
- Trilha **"‹ Planos de Safra › Safra 26/27 · Fazenda … · Cultura Soja | Versão 0.3 [Em construção]"**; só "‹ Planos de Safra" é link. Menu lateral recolhe ao abrir o plano e volta ao sair.
- Abas **Planejamento · Resumo · Validação**, navegação livre, sempre na versão aberta.
- À direita, em construção: **"Salvo · 09:57"** · (só na aba Validação) **Atualizar planejamento** · **Mais ações ▾**. Atualizada: **Criar nova versão** · Mais ações ▾.
- **Mais ações:** Editar talhões (só em construção) · Exportar (.xlsx) · Trocar versão.

#### Plano aberto › Planejamento (T04.1, T04.2, T04.3) [IMPLEMENTADO]
- **Guias dos grupos no rodapé** (como abas do Excel), rótulo "Grupo de tarefa" com ⓘ ("Os grupos de tarefa e as tarefas são cadastrados no ERP Compass. Para edição, use o ERP."; COD `MSG_ESTRUTURA_ERP`; DEC 3 ainda traz o texto com "operação"). Guia escolhida verde com texto branco. Abre no grupo **Plantio** (ao voltar na mesma sessão, no grupo em que estava).
- O tipo do grupo define a tela:
  - **Plantio** (tipo Sementes) — tela própria (T04.2).
  - **Aplicação de insumos**, **Defensivo**, **Fertilidade** — lista de tarefas + recomendação de produtos e doses (T04.1/T04.3).
  - **Operação de campo** — lista de tarefas + área de aplicação por talhão, sem produto (T04.1 §13).
  - **Colheita** — não aparece nas guias; vem do ciclo da variedade.
- **Lista de tarefas** à esquerda (nome e DAP, ordem do DAP), título = nome do grupo em maiúsculas, recolhível (≪/≫). ⋯ da tarefa só com **Copiar para outras tarefas** (COD; DEC 4.3 diz "Copiar para outras operações").
- **Cabeçalho da tarefa:** setas ‹ › + nome + **DAP** (editável). Sem fenologia.
- **Etiquetas** "Todos os talhões: N · Não planejados: N" (só quando filtram de fato).
- **Tabela de talhões** (insumos): caixa · Talhão · Área (ha) · Produtividade histórica (sc/ha) · Variedade planejada · uma coluna por produto (unidade e tipo no título). Dose editável na célula (vira dose própria do talhão). Colar várias linhas do Excel.
- **Rodapé:** sem seleção, faixa amarela "ⓘ Selecione vários talhões para planejar em lote" e Planejar desabilitado; com seleção, "N talhões · X ha" · Limpar · **Planejar**.
- **Modal Planejar recomendação:** tabela Princípio ativo (ou Matéria-prima na Fertilidade) · Produto comercial · Dose padrão · Unid.; "+ Adicionar produto"; "Copiar produtos de" (só recomendação nova, só da mesma tarefa); Excluir recomendação · Cancelar · Salvar.
- **Plantio (T04.2):** interruptor **Tabela · Mapa · Indicadores**.
  - Tabela: uma linha por variedade; colunas Talhão · Área do talhão (ha) · Área de aplicação (ha) · Produtividade histórica · Variedade · Ciclo (dias) · Data de plantio · Previsão de colheita · População (mil plantas/ha) · Germinação (%) · Total de sementes · Embalagem · Qtd. de embalagens. Edição na célula (Área de aplicação, Variedade, Data, População, Germinação). Botão direito: Inserir · Excluir · Limpar conteúdo.
  - Painel do talhão (clique na linha): resumido (uma variedade) ou expandido (várias); gráfico "Produtividade e chuva acumulada por safra"; Cancelar · Salvar; setas ‹ Talhão 3 de 12 ›.
  - Modal **Planejar plantio** (linhas marcadas): composição Variedade · Área (%) [ou ha com um talhão só] · Data de plantio · Pop. mil/ha · Germinação (%); substitui as variedades.
  - Mapa: satélite, talhões pintados pela variedade, hachura para várias variedades, legenda com área por variedade; clique abre o painel.
  - Indicadores: cartões Área planejada · Plantio · Colheita; gráfico "Distribuição da área planejada" (Plantio | Colheita; Mês · Quinzena · Dia), barras empilhadas por variedade.

#### Plano aberto › Resumo (T05) [IMPLEMENTADO]
- Guias **Tabela · Produtos**.
- **Tabela:** filtros Grupo de tarefa · Tarefa · Talhão + Limpar filtros (rótulos do código; T05 diz Grupo de operação · Operação); colunas DAP · Data prevista · Operação/Tarefa (link para o Planejamento) · Área (ha) · Produto · Dose e uma coluna por talhão (dose do talhão). Só o já planejado. Colunas congeladas, ocultar/exibir colunas (botão direito no cabeçalho).
- **Produtos** ("Planejamento de produto"): filtros Insumos · Produto; etiqueta "Dados atualizados em…"; **Exportar Excel**; tabela Grupo de insumo · Produto · Necessidade de consumo · Volume em estoque · **Volume a reservar** (editável) · Volume a ser comprado · Unidade do produto · Área de aplicação (ha) · Dose média · Unidade da dose; 10/25/50 por página.
- Sem nada planejado: estado vazio com "Ir para o Planejamento".

#### Plano aberto › Validação (T04.0) [IMPLEMENTADO]
- "Validação do Plano de Safra"; cartão "Resumo da validação" (pendências, ignoradas, nº de grupos, Ignorar todas as pendências / Desfazer).
- Um bloco por grupo (sem a Colheita), começa fechado; pendência com **Corrigir** (abre o Planejamento no lugar dela) e **Ignorar** (com Desfazer); "Ignorar todas do grupo". Na versão atualizada, só "Ver no Planejamento".
- Única aba com **Atualizar planejamento**.

#### Plano de Safra › Cronograma (T03.1) [IMPLEMENTADO]
- "Cronograma de Safras" — "Consulte o cronograma dos planos de safras atualizados". Só última versão atualizada de cada plano.
- Filtros próprios (não compartilhados): Ano agrícola (uma escolha) · Safra · Cultura · Fazenda · Operação; Mais filtros Empresa · Filial · Aglomerado.
- Legenda dos grupos que filtra um grupo por vez; Hoje · ‹ › · ano (as setas trocam o ano agrícola).
- Tabela Empresa › Fazenda › Safra (abre no nível Empresa); barras por tarefa numa faixa por grupo; barras só no nível mais aberto; linha pontilhada de Hoje; barras sem clique.

#### Gestão › Operações e Estoque (T07, T09, T10) [IMPLEMENTADO com dados SIMULADO; documentação PREVISTO]
- **Acompanhamento** › Progresso da Operação: filtros Safra e Fazenda (uma escolha), Operação (uma); cartões Área executada · Área em execução · Área restante; mapa (Executada/Em execução/Restante); gráfico Evolução acumulada. (Visão Atual das Operações [PAUSADO] desde 25/11/2026.)
- **Calendário:** escalas Ano · Mês · Semana · Dia; tabela Talhão × período; cartões pelo status da operação (Atrasada · Planejada · Em execução · Executada); hectares previstos/executados no título de cada coluna; faixa de filtros recolhível.
- **Desvios de data:** tabela por talhão (cartão do talhão, Estande, Data de plantio, uma coluna por operação, Colheita, Dias sem aplicação); legenda Atrasada · Iniciada na data · Iniciada fora da data · Planejada; Visualizar por Datas · Dias.
- **Central OS:** cartões Total de OS · Fechadas · Em execução · Atraso médio · Maior atraso; gráficos Status da OS e Nº OS por Empresa/Fazenda/Executor; tabela Ordens de Serviço com **Notificar selecionadas** (pede justificativa) e **Exportar CSV**.
- **Desvio de produto:** filtros + "Detalhamento por OS" (desvio de quantidade por produto de OS fechada) com Exportar.
- **Risco de falta de produto:** cartões Total de produtos · Estoque suficiente · Estoque insuficiente; tabela "Disponibilidade de produtos para as operações planejadas"; modal do produto com quatro cartões, "Projeção do estoque por operação" e "Histórico de OS do produto".

#### Cadastros (T11) [IMPLEMENTADO]
- Trilha "Cadastros › <item>", título, subtítulo e etiqueta "Dados atualizados em…". Fundo branco.
- **Safras:** quadro "Safras cadastradas" (Safra · Data início · Data fim · Ano agrícola), etiqueta "Consulta · ERP Compass"; mais recente primeiro, safrinha antes da safra no mesmo ano agrícola.
- **Talhões ("Mapa de talhões"):** filtros Empresa · Filial · Aglomerado · Fazenda (uma escolha cada) · Talhão (várias); lista (Talhão · Área cadastrada (ha) · Área geometria (ha)) + mapa de satélite; busca de localização; **Importar geometria** (Shapefile .zip ou .shp+.shx+.dbf+.prj, KML, KMZ), **Desenhar**, **Editar** (inclui trocar o talhão da geometria), **Unir polígonos**, **Dividir polígono**, **Excluir** (também em lote); talhão multiparte e com buracos; seleção com Ctrl/Shift.
- **Culturas:** lista CULTURAS (com nº de variedades) + guias **Variedades · Ciclos**; Ciclos com filtros Safra · Variedade · Região e tabela Variedade × região.
- **Tarefas:** lista de culturas + grupos de tarefa com **Tipo** (Plantio · Aplicação de insumos · Operação de campo · Colheita) e tabela Tarefa · DAP padrão. Na Colheita, DAP "pelo ciclo" (não editável).

### 2.4 Relacionamentos e dependências
- **Cadastros → Plano:** safras, fazendas, talhões, culturas, variedades, ciclos, grupos e tarefas alimentam o Criar Plano e o Planejamento. Tipo do grupo e DAP padrão valem para planos criados **depois** pelo "Usar tarefas cadastradas no ERP Compass"; planos já criados não mudam (T11).
- **Cadastros › Talhões → mapas:** os mapas do Plantio e do Acompanhamento mostram o polígono cadastrado; talhão sem polígono não aparece no mapa, mas continua nas tabelas (PEND). [A CONFIRMAR] no protótipo, o mapa do Plantio usa desenho de exemplo feito pela área.
- **Plantio → demais grupos:** a **primeira data de plantio** do talhão é a referência do DAP de todas as tarefas; a colheita é por variedade (plantio + ciclo) (DEC 4.4).
- **Plantio → Defensivo/Fertilidade:** coluna Variedade planejada (só leitura).
- **Planejamento → Resumo → Validação:** Resumo e Validação são calculados a partir do planejamento da versão aberta.
- **Versão atualizada → Cronograma e Gestão:** só a **última versão atualizada com planejamento** de cada plano entra no Cronograma, Calendário, Operações, Estoque e Central OS (COD `Versoes.publicadaComPlanejamento`; W-Versoes).
- **Consumo:** a mesma conta de necessidade (COD `js/consumo.js`) alimenta Resumo › Produtos e Risco de falta de produto.
- **Estoque:** Volume em estoque do Resumo › Produtos usa a mesma fonte do Risco de falta de produto (T05 §6.2).
- **Filtros-base compartilhados** entre Planos, Operações (Desvios de data) e Desvio de produto; Cronograma e Calendário têm filtros próprios (DEC 4.0; T03.1; T07).

### 2.5 Fluxo principal de operação
1. Cadastros do ERP chegam ao produto; o usuário completa geometria dos talhões, tipo dos grupos e DAP padrão.
2. Em Planos, **Criar Plano Safra**: safra, cultura, fazenda, talhões e área planejada → como iniciar (tarefas do ERP ou copiar plano) → nasce a versão 0.1 em construção, aberta no Planejamento › Plantio.
3. Planejar **Plantio** (variedades, área, data, população, germinação) → planejar tarefas e **insumos** por grupo (talhões, produtos, doses; em lote pelo Planejar).
4. Conferir no **Resumo** (Tabela e Produtos; reservar estoque).
5. Tratar pendências na **Validação** e **Atualizar planejamento** → versão vira "Atualizado" (só consulta).
6. A versão atualizada passa a alimentar o **Cronograma** e a **Gestão** (calendário, OS, acompanhamento, estoque).
7. Para mudar: **Criar nova versão** (copia a de origem, em construção).

---

## 3. Regras de negócio

### 3.1 Plano e criação
- **Plano único por safra, fazenda e cultura** [CONFIRMADO] (DEC 4.2): mensagem "Já existe um plano de Milho da safra 27/27 para a Fazenda Boa Vista." abaixo da Fazenda.
- **Uma fazenda por criação** [CONFIRMADO].
- **Talhões não são obrigatórios**: sem nenhum, área "Pendente", e o plano pode ser criado [CONFIRMADO] (T02).
- **Área planejada** [CONFIRMADO] (DEC 4.2): de **0,1 ha até a área cadastrada** ("Máximo 95 ha (área cadastrada)."; vazio/zero: "Informe a área, a partir de 0,1 ha."). Vale em tudo dentro do plano (área de cultivo, sementes, produtos, calendário, OS, planilha); o cadastro não muda. Cada versão guarda as suas áreas e talhões.
- **O plano mostra só os talhões incluídos**; no mapa, o desenho do talhão segue o tamanho cadastrado.
- **Editar talhões:** talhão incluído entra sem planejamento; removido leva o planejamento dele, com confirmação se já tinha ("Remover 3 talhões? T03 e T07 já têm planejamento…"), e aviso com Desfazer. **Área alterada em talhão já plantado**: variedades ajustadas na mesma proporção, aviso "Áreas das variedades ajustadas à nova área do talhão" e pendência na Validação [CONFIRMADO] (DEC 4.2).
- **Copiar outro plano:** só planos da **mesma cultura**, **já atualizados**, de qualquer fazenda e safra; copia a **última versão atualizada**: grupos, tarefas e recomendações com produtos e doses padrão; **não copia** talhões, áreas, plantio, germinação nem doses próprias. Sem plano: "Ainda não há plano de Soja atualizado para copiar." [CONFIRMADO] (T02).
- **Cultura definida no nível da fazenda e alterável no talhão** (DEC 4.2) [A CONFIRMAR]: não há implementação de cultura por talhão.

### 3.2 Versões e estados
- **Estados exibidos** [CONFIRMADO] (DEC 4.1.1; AG-DOC): **Em construção** (editável) e **Atualizado** (toda versão publicada; imutável). "Não iniciado" existe no código para planos com só a 0.1 vazia, mas a usuária decidiu **não documentar "Não iniciado"** (AG-DOC, 01/12/2026).
- **Transições:**
  - Criar plano → 0.1 **Em construção**.
  - **Atualizar planejamento** (só na aba Validação) → a versão aberta vira **Atualizado**; registra data, hora e usuário; não cria a próxima versão; não altera outra versão.
  - **Criar nova versão** (a partir de uma atualizada) → próxima versão **Em construção**, cópia da origem (grupos, talhões, áreas), guarda a origem (ex.: abrir a 0.1 com a 0.3 publicada gera a 0.4, origem 0.1).
- **Numeração:** 0.1, 0.2, 0.3… sem reutilizar números (COD `Versoes.proximoNumero`).
- **Só uma versão em construção por plano**: pedir outra avisa "Já existe uma versão em construção (0.3)" com opção de abri-la.
- **Versão que abre:** pela lista, a em construção; sem ela, a última atualizada (consulta). Pelo Histórico, a escolhida.
- **Atualizar com pendências:** permitido. Título "Atualizar versão 0.2 com 22 pendências?" e texto "A versão não poderá mais ser editada após a atualização. Para fazer alterações, será necessário criar uma nova versão."; sem pendências, "Atualizar versão 0.2?" e "A versão será registrada no histórico e não poderá mais ser editada. Para realizar novas alterações, será necessário criar uma nova versão."; botões Cancelar · **Confirmar Atualização**; depois "Versão 0.3 atualizada".
- **Versão atualizada aberta:** tudo bloqueado; tentar editar abre o aviso de consulta, com o título "Versão 0.2 · Atualizado" (COD `avisoConsulta`; DEC 4.1.1 ainda diz "Versão 0.2 publicada") e o texto "Somente consulta. Para alterar, crie uma nova versão a partir desta." (Cancelar · Criar nova versão); com outra em construção: "Somente consulta. As alterações são feitas na versão 0.3, que já está em construção." (Cancelar · Abrir versão 0.3). Abas, filtros, ordenação e Exportar funcionam sem o aviso (DEC 4.1.1).
- **Trocar versão** lista as versões (mais recente primeiro, com status, data e responsável) e troca direto.
- **Sem aprovação formal** por enquanto; atualizar não é aprovação [CONFIRMADO] (DEC 4.1.1, 5).
- **OS:** a última versão atualizada é a referência; versão em construção nunca gera OS; cada OS guarda a versão de origem; quando e como as OS são geradas: **a detalhar** [PREVISTO] (DEC 5).
- **Fotografia da versão:** a versão atualizada guarda dados agronômicos (e financeiros, quando o orçamento voltar) sem recálculo [CONFIRMADO para os agronômicos; o orçamento está PAUSADO] (DEC 4.1.1, 5).

### 3.3 Salvamento (versão em construção) [CONFIRMADO] (DEC 4.1.1)
- Campo na tela grava ao sair do campo, com "✓ Salvo" (verde, 2,5 s, só se o valor mudou).
- Painel do talhão e modais gravam pelo **Salvar**; o painel e o cabeçalho mostram "Alterações não salvas" (âmbar) enquanto houver mudança. Qualquer saída com alteração não salva pergunta "Descartar as alterações do T03?" (Continuar editando · Descartar), inclusive o Voltar do navegador.
- Cabeçalho: "Salvando alterações…" a cada gravação, depois "Salvo · hh:mm"; ao passar o mouse, "Salva em 30/09 às 09:12 por João da Silva".
- Cada gravação mantém número e status, registra data, hora e usuário, nunca publica.
- No protótipo, a gravação é só em memória [SIMULADO]. A persistência real não está especificada [A CONFIRMAR].

### 3.4 Planejamento de tarefas
- **Grupos e tarefas vêm do ERP Compass** [CONFIRMADO]: no plano não se criam, renomeiam, excluem nem reordenam; o **DAP** se edita (DEC 4.3).
- **Uma tarefa tem um DAP só**, para todos os talhões; outro DAP = outra tarefa (T04.1 §7).
- **Plantio:** DAP 0 fixo. **Colheita:** data de plantio + ciclo da variedade; não aparece nas guias.
- **Data prevista** = data de plantio do talhão (a primeira) + DAP (T05 §6).
- **Fases pelo DAP:** Pré-plantio (negativo) · Plantio (0) · Manejo da cultura (positivo) · Colheita; não aparecem como faixa (DEC 4.3).
- **Cada cultura tem um só grupo Plantio e um só grupo Colheita** (Cadastros › Tarefas) [CONFIRMADO] (DEC 3).
- **Prazo de conclusão** (previsão de conclusão): padrão do modelo por tarefa (5 dias calagem, gessagem, fosfatagem, 1ª dessecação e 1ª adubação potássica; 3 plantio; 2 as demais; 10 colheita, valor de exemplo); **não aparece nem se edita no plano**; usado pelos calendários (DEC 4.3).
- **Copiar para outras tarefas:** leva recomendações, talhões e doses próprias para outras tarefas **do mesmo grupo**; o destino mantém nome e DAP; confirmação única quando o destino já tem recomendação ("…Elas serão substituídas pelas de 1ª Fungicida.") (T04.1 §6.1). [A CONFIRMAR] a opção "+ Nova operação" do modal foi retirada em 11/11/2026, mas T04.1 §6.1 ainda a descreve.
- **Clique na linha** (tabelas de talhões): sem seleção, abre o Planejar só com o talhão; com seleção, marca/desmarca; a célula da caixa só marca (DEC 4.3).
- **Operação de campo:** Área de aplicação (ha) por talhão, editável até a área do talhão; vazio tira o talhão da tarefa; Planejar com Área (%) (T04.1 §13).

### 3.5 Recomendação de insumos (T04.1 §8–12; T04.3)
- **Recomendação = conjunto de produtos + doses padrão; a composição de produtos define a identidade; a dose pode variar por talhão** sem mudar a identidade [CONFIRMADO].
- Uma tarefa pode ter várias recomendações; **cada talhão em uma só** por tarefa.
- O nome da recomendação é automático e **não aparece na tela nem na planilha** [CONFIRMADO].
- **Dose é do produto comercial**; princípio ativo (ou matéria-prima) só filtra. Dose por hectare; só números com vírgula decimal; maior que zero.
- **Mínimo para salvar:** DAP, ao menos um produto, e em cada linha produto comercial e dose padrão ("Escolha o produto comercial", "Informação obrigatória", "Informe pelo menos um produto"). Sem DAP, o Planejar não abre e marca o DAP em vermelho.
- **Produto repetido** só avisa dentro da mesma recomendação ("Produto já está nesta recomendação").
- **Salvar com parte dos talhões da recomendação:** mesma composição e dose diferente → dose própria dos marcados; composição diferente → os marcados passam para a recomendação que já tem essa composição ou nasce uma nova; recomendação nova com composição igual a uma existente → os talhões entram na existente.
- **Excluir recomendação** só dos talhões marcados; sem talhões restantes, ela deixa de existir.
- **Dose na célula:** vira dose própria; igual à padrão ou apagada volta a seguir a padrão ("T01 volta à dose padrão da recomendação").
- **Fertilidade:** Matéria-prima no lugar de Princípio ativo; garantia é informação do produto; unidades t/ha (corretivos), kg/ha (fertilizantes de solo), L/ha (foliares); doses sem casas fixas (defensivos com duas casas); busca só produtos de fertilidade. **Aplicação de insumos:** busca traz defensivos, corretivos e fertilizantes juntos.
- **Restrição de aplicação** do produto (ex.: "somente terrestre") só como informação, vinda do cadastro; forma de aplicação e vazão não são preenchidas no plano (DEC 4.3) [A CONFIRMAR] não localizado no protótipo.
- **Listas em ordem alfabética** (princípio ativo, produto, variedades).

### 3.6 Plantio (DEC 4.4; T04.2)
- **Várias variedades por talhão**, cada uma com a sua área de aplicação; a soma não passa da área do talhão [CONFIRMADO].
- **Área das variedades sempre fecha 100% do talhão:** incluir divide igualmente (33,3 + 33,3 + 33,4); mudar uma ajusta as outras na proporção; excluir ajusta as que ficam; a última ajustada fica com o resto do arredondamento; variedade com 0% gera aviso ("BMX Olimpo IPRO ficou com 0% da área. Ajuste a área ou exclua a variedade.") [CONFIRMADO]. Exceção: com uma variedade só, ela pode ocupar área menor que o talhão (T04.2 §4).
- **Unidade da área:** ha na tabela, no painel e no Planejar plantio com um talhão; % no Planejar plantio com vários talhões.
- **Data de plantio** exata por dia, formato dd/mm/aaaa completo (digita só números); inválida: "Data inválida. Use dd/mm/aaaa.".
- **População planejada** (mil plantas/ha): inteiro de 0 a 999; maior que zero.
- **Germinação (%)**: **uma por variedade**, 1 a 100, começa em **95**; apagar volta a 95; fora da faixa: "Germinação: informe de 1 a 100." [CONFIRMADO].
- **Total de sementes = população planejada × área de aplicação ÷ germinação** [CONFIRMADO]. Ex.: 300 mil/ha × 120 ha ÷ 85% = 42,4 milhões = 8,5 bags.
- **Embalagem pela cultura:** soja "Bag de 5 milhões de sementes"; milho "Saco de 20 kg" (60 mil sementes); cultura sem embalagem: bag. Qtd. de embalagens com uma casa decimal, sem arredondar para cima ([A CONFIRMAR]: listada como "Sugestão em teste" em T04.2 §12).
- **Previsão de colheita = data de plantio + ciclo da variedade na região da fazenda e na safra do plano** [CONFIRMADO]. Variedade sem ciclo: "Informe o ciclo" (âmbar) e talhão fora da colheita.
- **Variedade sem ciclo** no painel: campo "Ciclo (dias)" que vale para todos os talhões com ela (T04.2 §10) [A CONFIRMAR]: conflita com ciclo vindo do ERP sem edição no produto.
- **Data fora da janela recomendada:** sem aviso por enquanto (a biblioteca não tem a janela) [CONFIRMADO em T04.2, 25/11/2026].
- **Busca de variedade:** filtra por nome sem acento/maiúscula; nome exato vale sozinho; sair sem escolher volta ao anterior; ignora parênteses no fim ao colar.
- **Painel do talhão e Planejar plantio só fecham pelos botões** (Esc não fecha).
- **Excluir plantio** apaga só as linhas marcadas, com confirmação.
- **Histórico do talhão:** produtividade das 3 últimas safras da cultura e chuva acumulada no ciclo de cada uma (média mostrada na coluna; sc/ha na soja) [SIMULADO quanto aos dados].

### 3.7 Validação — pendências (T04.0; DEC 4.3) [CONFIRMADO]
Calculadas a cada vez, por tarefa, contando sempre os **talhões com o problema** sobre os talhões incluídos no plano:

| Regra | Quando | Texto |
|---|---|---|
| Tarefa sem talhões planejados | Nenhum talhão recebe a tarefa | "Gessagem: 10 de 10 talhões sem planejamento" |
| Talhões sem planejamento | Alguns talhões recebem, outros não (Plantio: sem variedade) | "Calagem: 5 de 10 talhões sem planejamento" |
| Falta nos talhões planejados | Plantio: sem data ou sem população; insumos: produto sem dose; Operação de campo: área 0% | "Plantio: 1 de 6 talhões sem data de plantio"; "2ª Fungicida: 1 de 6 talhões com produto sem dose"; "Aração: 1 de 6 talhões sem área" |
| DAP não informado | Tem recomendação e não tem DAP (não vale no Plantio) | "3ª Fungicida: 4 de 6 talhões sem DAP" |
| Área do talhão alterada | Editar talhões mudou área de talhão com plantio | "Plantio · T03: área alterada de 145 ha para 100 ha. Revise as áreas das variedades." |

- **Talhão planejado:** Plantio com variedade; Operação de campo com a tarefa; insumos com pelo menos um produto.
- **Corrigir** abre o Planejamento no grupo e na tarefa (regra 2: filtro Não planejados); respeita alterações não salvas.
- **Ignorar** não muda o plano; vale **por versão**; Desfazer volta a pendente. Pendência corrigida some sozinha.
- Sem pendência por talhão sem nenhuma tarefa do grupo. Grupo Colheita fora da Validação.

### 3.8 Resumo — cálculos (T05)
- **Data prevista** da tarefa: plantio + DAP nos talhões que a recebem; datas diferentes viram intervalo com mês em número ("01–20/10/2026", "28/12/2026–05/01/2027"); Colheita: previsão dos talhões; sem plantio/DAP: "—".
- **Área (ha):** soma da área dos talhões que recebem a tarefa (Plantio: com variedade; Colheita: com previsão).
- **Necessidade de consumo** por produto = Σ (dose do talhão × área do talhão) em todas as tarefas; sementes = população × área de aplicação ÷ germinação, na embalagem da cultura (COD `js/consumo.js`).
- **Volume em estoque:** estoque do produto na fazenda do plano; "—" sem registro.
- **Volume a reservar:** digitado; vazio = 0; só para produto com estoque; limite = **menor entre volume em estoque e necessidade de consumo**; acima do limite, volta ao valor anterior com aviso; se a necessidade diminuir, a reserva baixa ao novo limite; guardado no plano e exportado.
- **Volume a ser comprado = necessidade de consumo − volume a reservar.**
- **Dose média = necessidade de consumo ÷ área de aplicação do produto** (soma das áreas de cada aplicação; o mesmo talhão em duas tarefas conta duas vezes), duas casas; **Unidade da dose** = unidade por hectare; sementes em embalagens por hectare ("bag/ha").
- **Exportar Excel:** tabela inteira com os filtros, primeira linha "Dados atualizados em…", arquivo "planejamento-produto_<safra>_<fazenda>_<cultura>.xlsx".
- [A CONFIRMAR] a etiqueta "Dados atualizados" e o Volume em estoque usam estoque [SIMULADO].

### 3.9 Indicadores do Plantio (T04.2 §7.1)
- **Área planejada:** área com variedade no Plantio ÷ área de cultivo do plano (talhões incluídos, área planejada) → "650 ha de 983 ha previstos no plano · 66,1% planejado".
- **Plantio:** da primeira à última data de plantio. **Colheita:** plantio + ciclo. Datas com o ano nas duas pontas.
- **Distribuição da área:** barras por Mês · Quinzena (1–15, 16–fim) · Dia (só dias com plantio/colheita), empilhadas por variedade (cores do Mapa).

### 3.10 Cronograma (T03.1)
- Cada tarefa é uma barra do início no primeiro talhão ao fim da previsão de conclusão no último; mesma tarefa da mesma cultura une do primeiro ao último dia; sobreposição no mesmo grupo escurece a cor.
- Ordem e cores das faixas: Operação de campo cinza · Aplicação de insumos azul · Plantio verde · Fertilidade roxo · Defensivo laranja · Colheita dourado.
- Mensagens: "Nenhum plano atualizado com esses filtros neste ano agrícola." / "Nenhuma tarefa com data nos planos atualizados com esses filtros."

### 3.11 Filtros (DEC 4.0)
- **Filtros-base**, nesta ordem: Ano agrícola · Safra · Cultura · Empresa · Fazenda (+ Talhão onde houver). Safra e Ano agrícola da mais recente para a mais antiga.
- **Dependentes:** Ano agrícola limita Safra e Cultura; Empresa (e Filial, Aglomerado) limita Fazenda; Fazenda limita Talhão; Grupo limita Operação. Escolha que deixa de ser opção sai; sem nenhuma, volta a "Todas".
- **Safra atual** = a que contém hoje pelo cadastro (Data início a Data fim); a safra antes da safrinha.
- **Mais filtros** recebe o que não cabe na linha; **Limpar filtros** volta ao ano agrícola e safra atuais, resto em Todas.
- **Safra exibida só pelo número** (26/27 = safra; 27/27 = safrinha), sem "Safra"/"Safrinha" na frente, em tabelas e Exportar; nas tabelas a Safra ordena pela ordem do cadastro (DEC 4.0).
- **Cadastro de safras:** safras não se sobrepõem; cada cliente define se o Ano Agrícola é o ano de início ou de fim (DEC 1). No exemplo: safra 01/09–fim de fevereiro; safrinha 01/03–31/08; a safrinha entra no ano agrícola anterior [SIMULADO].
- **Áreas somadas:** Área territorial (cada talhão uma vez) × Área produtiva (soma das áreas dos planos) (DEC 4.0).

### 3.12 Exportar plano (.xlsx) (DEC 1)
- Abas **plano · operacoes · cultura_variedade · tratamento_sementes · corretivo_fertilizante · aplicacao_defensivo**, com nomes de coluna do Excel de rascunho de um cliente; uma linha por talhão × tarefa × produto (dose padrão, dose do talhão, volume = dose × área); **sem coluna de recomendação**; cultura_variedade com uma linha por variedade e `area_aplicacao`; mantém os nomes antigos de coluna ("operação") para compatibilidade. Fenologia e população recomendada fora.
- Importar planilha Excel: [PAUSADO] desde 11/11/2026 (código retirado do fluxo).

### 3.13 Cadastros (T11)
- **Talhões:** fazenda não tem geometria. Polígono editável e excluível a qualquer momento; confirmação ao excluir ("Excluir o polígono de 1 talhão?"), sem Desfazer. Não salva com linhas que se cruzam nem com menos de 3 vértices. Área do multiparte = soma das partes − buracos.
- **Importar geometria:** Shapefile exige .shp, .shx, .dbf e .prj ("Falta o arquivo .prj. Para importar, envie o shapefile com .shp, .shx, .dbf e .prj."); ligação .shp–.dbf pela ordem dos registros; anel horário = contorno, anti-horário = buraco; no KML cada Polygon é uma parte. Conferência: uma linha por talhão do ERP; nome igual (sem maiúsculas/acentos) já liga; polígonos com o mesmo nome vão juntos para o talhão; **toda linha ligada vem marcada, inclusive a que substitui** ("Geometria já cadastrada. Ao importar, ela será substituída."); polígono sem talhão não é importado (confirmação "Geometria sem vínculo"); talhão que não está no ERP não é criado. Aviso final "Geometria importada em N talhões".
- **Unir polígonos:** o talhão escolhido fica com as partes; os outros ficam sem geometria. **Dividir polígono:** cada parte vai para um talhão; destino com geometria fica só com as partes recebidas.
- **Filtros de Talhões:** abre na primeira empresa e, nela, na primeira fazenda em ordem alfabética; Filial, Aglomerado e Fazenda mostram tudo da empresa e sempre combinam com a fazenda.
- **Tarefas:** DAP padrão inteiro (negativo = antes do plantio); Colheita "pelo ciclo"; tipo Plantio e Colheita únicos por cultura.
- **Culturas › Ciclos:** "—" = ciclo não informado (legenda "— Ciclo não informado.").

### 3.14 Gestão — regras de status [IMPLEMENTADO; dados SIMULADO; a documentar em entrega posterior]
- **Calendário (status da operação no talhão, pela data de hoje):** Executada (OS fechada; da abertura ao fechamento) · Em execução (OS aberta, não fechada; da abertura até hoje) · Atrasada (prazo final = dia planejado + previsão de conclusão passou sem OS aberta; aparece só hoje, com os dias de atraso) · Planejada (só no dia planejado). Cores: Atrasada vermelho, Planejada cinza, Em execução azul, Executada verde. Hectares por coluna: cada operação conta uma vez (Planejada no dia planejado; Atrasada e Em execução hoje; Executada no fechamento) (T07).
- **Desvios de data:** Iniciada na data · Iniciada fora da data (laranja) · Atrasada · Planejada; data executada = abertura da OS (T10).
- **Central OS:** status Planejada · Sem recomendação · Com recomendação · Em execução (Em atraso/No prazo) · Fechada (Em atraso/No prazo), com fórmulas de atraso (T09 "Regras").
- **Risco de falta:** situação Insuficiente quando o estoque não cobre a necessidade restante (com dose recomendada); desvio médio só informativo; ação "Repor X até dd/mm" (T10 §6).
- **Fluxo de OS previsto** (DEC 6.1): Operação em planejamento → (versão publicada) → OS planejada → OS programada → Em execução → Fechada; "no prazo/com atraso" é marca, não status. Programação, execução e fechamento detalhados em DEC 6.2–6.5 [PREVISTO].

### 3.15 Nível Empresa (DEC 3)
- Só para clientes organizados em várias empresas; **no protótipo fica escondido** (`usaEmpresa: false` em `js/dados-exemplo.js`); por dentro, cada fazenda tem a sua empresa. Mesmo assim, Empresa aparece no Mais filtros de Planos e Cronograma (T03).

---

## 4. Decisões de produto (estado atual e justificativas)

| Decisão | Justificativa registrada | Fonte |
|---|---|---|
| Cadastros-base vêm do ERP Compass e não se editam no produto | Integração: o ERP é o dono dos cadastros | DEC 3 |
| Plano por safra + fazenda + cultura | Fazenda pode ter culturas diferentes em planos separados | DEC 4.2; REU §1 |
| Versionamento com "Atualizar planejamento" (não "Publicar") e só Em construção/Atualizado | Padronização de status (11/11 e 01/12/2026) | DEC 4.1.1; AG-DOC |
| Salvamento automático por campo, Salvar nos painéis/modais | Usuário perguntou no teste como sabia se estava salvo | T04.1 §14 |
| Planejamento por guias de grupo no rodapé, como o Excel | Facilitar migração de quem usa planilha | T04.1 §15 |
| "Planejar" como nome único das ações em lote | Consistência entre grupos | DEC 4.0 |
| Recomendação sem nome na tela ("Rec 1" saiu) | Usuários não entendiam "Rec 1", "Rec 2" | DEC 1; T04.1 §8 |
| "Tarefa" no lugar de "operação" no plano | Alinhar ao Cadastros › Tarefas | DEC 4.1.1 |
| Fenologia fora de todo o produto | Decisão de 11/11/2026 (sem justificativa registrada) | DEC 3 |
| População recomendada fora de todo o produto | Decisão de 11/11/2026 | DEC 3 |
| Germinação por variedade, 95% inicial | Semente ainda não comprada na fase de plano | DEC 4.4 |
| Hachura para talhão com várias variedades, sem dividir no mapa | Delimitação só no plantio real | REU §5; DEC 4.4 |
| Grupo "Sementes" chamado Plantio | Reunião com stakeholders 19/10/2026 | DEC 4.3 |
| Validação não bloqueia a atualização | "O sistema mostra o que falta, não bloqueia" | T04.1 §15; T04.0 |
| Sem aprovação formal por enquanto | Fora desta etapa | DEC 4.1.1, 5 |
| Atividade produtiva fora do produto | Todo plano é de Agricultura | DEC 4.0 |
| Duração da Operação fora da Gestão | Usuários não quiseram acompanhar | DEC 4.0 |
| Em execução em azul (antes laranja) | Usuários confundiam com o vermelho da Atrasada | T07 |
| Calendário de Gestão sem associação a um plano | Reunião 19/10/2026 | T07 |

### 4.1 Funcionalidades pausadas ou descartadas (não documentar como atuais)

| Item | Situação | Onde retomar |
|---|---|---|
| Orçamento de Insumos (Tela 06; custo, PTAX, receita, sacas) | [PAUSADO] 11/11/2026 | RASC orcamento; marcas `orcamento-11-11-2026`, `codigo-parado-01-12-2026` |
| Pré-cadastro (variedade, princípio ativo, produto) | [PAUSADO] 11/11/2026 | RASC pre-cadastro; marca `pre-cadastro-11-11-2026` |
| Tratamento de sementes (TSI) | [PAUSADO] 15/10/2026; ponto aberto: dose por 100 kg exige PMS | marca `tsi-15-10-2026` |
| Ciclo Produtivo (Resumo) | [PAUSADO] 11/11/2026 | RASC ciclo-produtivo |
| Log de alterações do plano | [PAUSADO] 01/12/2026 | RASC log-alteracoes |
| Visão Atual das Operações (Acompanhamento) | [PAUSADO] 25/11/2026 | RASC visao-atual |
| Desvio de produto completo (Distribuição, Por nível, Top 10, Analisar por) | Retirado 05/11/2026 | marca `desvios-dose-05-11-2026` |
| Minhas tarefas | Retirado 26/10/2026 | marca `orcamento-11-11-2026` |
| Importar planilha Excel no início do plano | Retirado 11/11/2026 | — |
| Previsão de colheita por decêndio (guia do Plantio) | [PAUSADO] 29/10/2026 (coluna continua) | T04.2 §7 |
| Criar/renomear/excluir/reordenar grupos e tarefas no plano | Desligado 11/11/2026 (vêm do ERP) | T04.1 §5–6 (como registro) |
| "Criar nova safra" no Criar Plano | Retirado 11/11/2026 | — |
| Copiar para outra fazenda | Fica para quando o cliente pedir | DEC 4.1 |
| Comparação financeira entre versões; custo e receita na lista | Só se usuários pedirem / depende do Orçamento | DEC 4.1; REU §4 |
| Perfis, permissões e aprovação | Fora por enquanto | DEC 4.0, 5 |

### 4.2 Limites do MVP e entregas posteriores
- Protótipo v1: dados só no navegador; import com mapeamento por cliente fora (DEC 1).
- Safrinha: aparece nos exemplos e filtros; ainda não se escolhe Safra/Safrinha ao criar o plano (DEC 1).
- Capacidade de colheita e operacional fora da v1 (DEC 4.4; REU §7).
- Recomendação por análise de solo fora da v1 (T04.3).
- Gestão (OS, calendário, estoque, execução): entrega posterior (W-Menu_Navegacao).
- Fenologia e Pragas e doenças em Culturas: entregas posteriores (T11).

---

## 5. Terminologia

### 5.1 Nomes oficiais (usar)
| Termo | Uso |
|---|---|
| Plano de Safra / plano de safra | Módulo e entidade (safra + fazenda + cultura) |
| Planos de Safra | Título da página do item Planos |
| Cronograma de Safras | Título da página do item Cronograma |
| Gestão | Nome do grupo no menu (docs ainda usam "Gestão da Lavoura") |
| Tarefa / grupo de tarefa | No Plano de Safra e em Cadastros › Tarefas |
| Operação / grupo de operação | Nas telas de Gestão e no Excel exportado |
| Operação de campo | Tipo de grupo (mantém o nome) |
| Plantio · Aplicação de insumos · Operação de campo · Colheita | Tipos de grupo (Cadastros › Tarefas) |
| Defensivo · Fertilidade | Grupos do modelo (tipo Aplicação de insumos em Cadastros) |
| Recomendação (agronômica) | Conjunto de produtos + doses padrão |
| Dose padrão / dose própria (do talhão) | Dose da recomendação / dose diferente num talhão |
| Planejar · Planejar plantio · Planejar recomendação · Planejar operação | Ações em lote e títulos dos modais |
| Em construção · Atualizado | Status do plano e da versão |
| Atualizar planejamento · Confirmar Atualização · Criar nova versão · Trocar versão · Editar talhões | Ações de versão |
| Área cadastrada · Área planejada · Área de aplicação · Área de cultivo | Área do ERP · área do talhão no plano · área da variedade/tarefa · soma dos talhões incluídos |
| Área territorial · Área produtiva | Somas sem/ com repetição de talhão |
| Ano agrícola (ERP: "Ano Saldo") · Safra · Safrinha | Safra pelo número ("26/27"; safrinha "27/27") |
| Região Gerencial | Campo do ERP que define o ciclo da variedade |
| Geometria · polígono · vértice · parte · buraco | Cadastros › Talhões ("parte", nunca "pedaço"; "vértice", não "canto") |
| Novo Produto | Nome do sistema nos Word para dev |
| Pendência · Corrigir · Ignorar · Desfazer | Validação |
| Necessidade de consumo · Volume em estoque · Volume a reservar · Volume a ser comprado · Dose média | Resumo › Produtos |

### 5.2 Conceitos agronômicos e operacionais
- **DAP** (dias após o plantio): negativo = antes do plantio; 0 = plantio. **DAE** (após a emergência): escolha DAP/DAE em aberto.
- **Pré-plantio · Plantio · Manejo da cultura · Colheita:** fases pelo DAP.
- **Ciclo da variedade:** dias do plantio à colheita, por safra e região.
- **Germinação, população (mil plantas/ha), estande (plantas/m), PMS** (peso de mil sementes; não usado no plano).
- **Princípio ativo** (defensivos) · **Matéria-prima** e **garantia** (fertilidade) · **Produto comercial**.
- **Corretivos** (calagem, gessagem) · **Fertilizantes de solo** · **Adubação foliar** · **Dessecação** · **Tratamento de sementes** (TSI = industrial; on farm é a tarefa "Tratamento de sementes" DAP 0 do Defensivo).
- **OS** (Ordem de Serviço): planejada · programada · em execução · fechada; executor; abertura; fechamento; apontamento.
- **Vazio sanitário** (soja, MT): 08/06 a 06/09 (referência dos exemplos).

### 5.3 Termos substituídos ou proibidos
| Não usar | Usar |
|---|---|
| UniGestor (na interface) | — (CLAUDE.md) |
| Publicar versão / Publicada / Publicado / Revisada / Aprovado | Atualizar planejamento / Atualizado |
| Não iniciado (na documentação para dev) | — (AG-DOC) |
| Visão Geral (página) | Planos / Planos de Safra |
| Programação (aba) / Revisão (aba) | Resumo / Validação |
| Operação / grupo de operação (no plano) | Tarefa / grupo de tarefa |
| Operações (item de Cadastros) | Tarefas |
| Culturas e variedades / Fazendas e talhões | Culturas / Talhões ("Mapa de talhões") |
| Gestão da Lavoura (no menu) | Gestão |
| Suprimentos | Orçamento (pausado) |
| Semente / Sementes (nome do grupo) | Plantio (Sementes só como grupo de insumo) |
| Definir plantio / Definir recomendação | Planejar plantio / Planejar recomendação |
| Rec 1, Rec 2 | (sem nome na tela) |
| Desvios de Recomendação / Desvios de dose | Desvio de produto |
| Previsão de Falta de Produtos | Risco de falta de produto |
| Planejado × Executado / Planejadas × Executadas (guia) | Desvios de data |
| Antecipada / Postergada (Desvios de data) | Iniciada fora da data |
| Finalizada (Calendário) | Executada |
| Área planejada (cartão do Progresso) | Área restante |
| Usar operações cadastradas no ERP Compass | Usar tarefas cadastradas no ERP Compass |
| canto / pedaço | vértice / parte |
| Atividade produtiva | — (todo plano é Agricultura) |
| "num", "numa" (nos Word) | "em um", "em uma" (ESTILO) |

---

## 6. Referências do protótipo

### 6.1 Arquivos por tela

| Tela | Rota | Arquivo(s) | Objeto/funções-chave |
|---|---|---|---|
| Rotas e menu | — | `js/app.js`, `index.html` | `ROTAS`, `criarPlanos`, `carregarPlanosExemplo`, `ajustarCenario` |
| Primeiro uso | `#/plano-safra` (sem planos) | `js/telas/01-primeiro-uso.js` | `Telas.primeiroUso` |
| Criar Plano | modal | `js/telas/02-modal-criar-plano.js`, `js/tabela-areas.js` | `Telas.abrirModalCriarPlano`, `problemas`, `irParaInicio`; `TabelaAreas` |
| Como iniciar | etapa 2 / plano não iniciado | `js/telas/inicio-plano.js` | `Telas.inicioPlano` (`copiaveis`, `comecar`) |
| Planos de Safra e Histórico | `#/plano-safra` | `js/telas/03-lista-planos.js`, `js/telas/03-painel.js` | `Telas.listaPlanos` (`abrirMenuPlano`, `abrirPlano`, `criarNovaVersao`, `excluirPlano`, `versoesFiltradas`) |
| Plano aberto (cabeçalho, Planejamento) | `#/plano/<id>/<aba>` | `js/telas/04-operacoes.js` (≈4.250 linhas) | `Telas.planoOperacoes` (`cabecalho`, `maisAcoes`, `editarTalhoes`, `avisoConsulta`, `painelTalhoes`, `gravarDose`, `aoColar`, `copiarParaOperacao`, `rodapeGrupos`, `detalheOperacaoCampo`, `modalCampo`) |
| Plantio | aba Planejamento, guia Plantio | `js/telas/04-operacoes.js` | `linhaPlantio`, `barraPlantio`, `painelTalhao`, `salvarPainel`, `modalPlantio`, `aplicarPlantio`, `excluirPlantio`, `gravarCampoPlantio`, `campoVariedade`, `montarMapa`, `ctxIndicadores` |
| Indicadores (Plantio) e Resumo › Produtos | — | `js/telas/indicadores.js`, `js/consumo.js` | `Telas.indicadores`; `Consumo.doPlano` |
| Resumo › Tabela | aba `calendario` | `js/telas/05-calendario.js` | `Telas.calendario` (`itens`, `tabela`, `dataPrevista`) |
| Validação | aba `revisao` | `js/telas/04.0-operacoes-plano.js` | `Telas.validacao` (`pendenciasDoGrupo`, `conferencias`, `naoTratadas`) |
| Versões | — | `js/versoes.js` | `Versoes` (`criar`, `abrir`, `salvar`, `publicar`, `criarNova`, `ultimaPublicada`, `publicadaComPlanejamento`, `somenteLeitura`, `rotuloStatus`) |
| Modelo de dados do plano | — | `js/planos.js` | `Planos` (`novaReceita`, `composicao`, `doseTalhao`, `linhasPlantio`, `areaLinhaPlantio`, `germinacaoLinha`, `dataPlantioTalhao`, `gruposModelo`, `modeloDaCultura`, `copiarSemTalhoes`) |
| Exportar plano | — | `js/arquivo-plano.js` | `ArquivoPlano.exportar` |
| Filtros padronizados | — | `js/barra-filtros.js` | `FiltrosBase` (`safraAtual`, `padrao`, `limpar`), `BarraFiltros.criar` |
| Utilidades (ciclo, região, safra) | — | `js/util.js` | `Util.cicloVariedade`, `regiaoDaFazenda`, `cadastroSafra`, `anoAgricola`, `ordenarSafras`, `areaCultivo`, `talhoesPlano` |
| Cronograma | `#/cronograma-safras` | `js/telas/cronograma-safras.js` | `Telas.cronogramaSafras` |
| Operações / Estoque (cabeçalho e guias) | `#/planejado-executado/<guia>`, `#/estoque/<guia>` | `js/telas/monitoramento-aplicacoes.js` | `Telas.monitoramentoAplicacoes` (`GUIAS`, `PAGINAS`, `STATUS`) |
| Acompanhamento | guia `acompanhamento` | `js/telas/acompanhamento-operacional.js` | `Telas.acompanhamentoOperacional` |
| Calendário (Gestão) | `#/calendario-agricola` | `js/telas/os-calendario.js`, `js/telas/calendario-agricola.js` | `Telas.osCalendario`, `Telas.calendarioAgricola` |
| Central OS | `#/central-os` | `js/telas/central-corp.js`, `js/telas/gestao-lavoura.js` | `Telas.centralCorp` |
| Desvio de produto | guia `desvios` | `js/telas/desvios-recomendacao.js` | `Telas.desviosRecomendacao` |
| Risco de falta de produto | guia `falta` | `js/telas/falta-produtos.js` | `Telas.faltaProdutos` |
| Cadastros | `#/cadastros/<safras|talhoes|culturas|operacoes>` | `js/telas/cadastros.js` (≈135 KB), `js/geo.js`, `js/arquivo-geo.js` | `Telas.cadastros` |
| Configurações | modal | `js/configuracoes.js` | — |
| Sem planos / Em construção | — | `js/telas/sem-planos.js`, `js/telas/em-construcao.js` | `Telas.semPlanos`, `Telas.emConstrucao` |

### 6.2 Dados de exemplo (`js/dados-exemplo.js`) [SIMULADO]
- `planosExemplo`: soja 25/26 e milho 26/26 (safrinha) da **Santa Clara** (Empresa A); soja 26/27 e milho 27/27 da **Boa Vista** (Empresa B, T03 e T08 com duas variedades); **todos atualizados**; São José e Primavera sem plano. Cada exemplo nasce só com a 0.1, publicada.
- `dataReferencia` (25/11/2026): as datas do exemplo andam os anos agrícolas até hoje, mantendo dia e mês (`ajustarCenario` em `js/app.js`).
- `cadastroSafras`, `regiaoFazenda`, `regiaoAglomerado`, `ajusteCicloRegiao` (Norte 0, Leste +4, Sul +8), `ajusteCicloSafra`, `filialAglomerado`, `fazendasPorEmpresa`, `usaEmpresa`, `modeloOperacoes` / `modelosCultura`, `variedades`, `defensivos`, `estoques`, `ordensServico`, `osFechadasAte`, `monitoramento` (desvios de dose, área e datas simulados), `historico`.
- Cadastros: São José com T04, T07, T10, T12 sem polígono; Esperança sem polígonos; Vale Verde sem talhões; Primavera só com T01 (arquivos de teste em `geometria/fazenda_primavera/`).
- Modelo de tarefas da **soja**: Preparo do solo (Subsolagem −60, Escarificação −45, Gradagem niveladora −15) · Corretivos (Calagem −90, Gessagem −60) · Plantio · Fertilidade (1ª Adubação potássica −15, Fosfatagem −10, Adubação de plantio 0, 2ª Adubação potássica 25, 1ª Adubação foliar 25, 2ª Adubação foliar 50) · Defensivo (inclui Tratamento de sementes DAP 0) · Colheita. **Milho:** Plantio · Fertilidade · Defensivo (1ª Inseticida 8, Pós-emergente 18, 2ª Inseticida 30, 1ª Fungicida 55) · Colheita (DEC 4.3; T04.3).

### 6.3 Outras referências
- Imagens de referência: `referencias/` (só consulta; divergência → docs valem).
- Prints para os Word: `docs/desenvolvimento/img/`; macrofluxo em `docs/desenvolvimento/img/macrofluxo.html` / `.png`.
- Ícones do produto: `icone/` (um SVG por lugar de uso; gerados por `node ferramentas/gerar-icones.js`).
- Marcas do git com código retirado: `calendario-05-11-2026`, `ciclo-produtivo-11-11-2026`, `codigo-parado-01-12-2026`, `desvios-dose-05-11-2026`, `log-alteracoes-01-12-2026`, `orcamento-11-11-2026`, `pre-cadastro-11-11-2026`, `tsi-15-10-2026`, `visao-atual-25-11-2026`.
- Documentação para dev (Word, editados no lugar, nunca regerados; nunca abrir `crm/revisado/`): `crm/cadastro/` (Menu e Navegação, Safras, Talhões, Culturas, Tarefas) e `crm/plano_safra/` (9 documentos: 1 Planos de Safra · 2 Criação · 3 Versões · 4 Plantio · 5 Tarefas · 6 Insumos · 7 Resumo · 8 Validação · 9 Cronograma; 4 a 8 só com o objetivo). Estrutura e estilo em ESTILO e AG-DOC.
- Base de conhecimento (só consulta): `base_conhecimento/` (levantamentos com clientes, dores mapeadas, revisões, defensivos, OS, cultura e variedade, dashboard de insumos, cotação de compra, e-book). Não foi lida integralmente nesta consolidação.

---

## 7. Pendências e inconsistências

### 7.1 Decisões de negócio não tomadas [A CONFIRMAR]
1. Roteiro de validação com clientes (DEC 7): plano não aprovado; antecedência do aviso ao agrônomo (2 ou 5 dias); comparar planejada × programada × fechada; onde a OS é programada/fechada e por quem; o que abre a OS; incluir talhão de outra fazenda no fechamento; nome de quem define máquina e operador; processo de compras; preço de referência do orçamento; necessidade × estoque por empresa ou fazenda; plano importado gerar OS sem aprovação; receituário na OS de defensivo; plano de voo; fertilizante líquido/sólido e foliar/solo no planejamento; onde informar produtividade e preço esperados; mais de um plano por safra e fazenda.
2. Quando e como as OS são geradas a partir da versão atualizada (DEC 5).
3. Integração de estoque com o Compass (DEC 5).
4. Integração com o UniGestor além da recuperação de polígonos (W-Talhões).
5. Pendência ignorada vai para a próxima versão? Hoje vale só na versão (T04.0 "Em aberto").
6. Escolha entre DAP e DAE (T04.1 §17; T04.2 §13).
7. PMS no plano e germinação por lote (T04.2 §13; DEC 6.2).
8. Tolerância do "Sem desvio" no Desvio de produto (T10 §5, retirado da tela).
9. Comparação entre versões no Histórico ("a detalhar") (T03).
10. Produtividade e preço esperados por cultura (DEC 4.3: "Local a refinar com usuários"); sem tela no protótipo atual.
11. Composição, tipo e unidade dos produtos de fertilidade do cliente (T04.3 §9).
12. Origem real do histórico de produtividade e chuva do talhão.
13. Persistência dos dados no produto real (o protótipo só guarda em memória).
14. Lista de motivos de atraso e fluxo de justificativa (DEC 3, 6.1, 8).
15. Se a Validação deveria abrir o primeiro grupo com pendência (T04.0 "Sugestões em teste").

### 7.2 Divergências entre fontes

| # | Tema | O que divergem | Fontes |
|---|---|---|---|
| 1 | Versão ao começar o planejamento | DEC 4.1.1 e T02 (modal) dizem que "Começar o planejamento" cria a **0.2** (0.1 fica como registro); DEC 4.2, T02 (etapa 2) e o código de criação dizem que nasce só a **0.1 em construção**. A 0.2 só vale para planos "Não iniciados" (fluxo antigo). | DEC 4.1.1, 4.2; T02; COD `Versoes.criar` × `Versoes.comecar` |
| 2 | Status "Não iniciado" | Código e T03 mantêm Não iniciado (linha verde "Novo", modal de início); a usuária decidiu não documentá-lo; novos planos nunca ficam nesse estado. | T03; AG-DOC; COD `03-lista-planos.js` |
| 3 | Aviso de consulta | DEC 4.1.1: título "Versão 0.2 publicada" / "Versão 0.1 revisada"; código: "Versão 0.2 · Atualizado". | DEC 4.1.1; COD `avisoConsulta` |
| 4 | Filtros da lista de Planos ao abrir | DEC 4.1/T03 "abre sempre só no Ano agrícola, demais em Todas" × DEC 4.0/T03 Regras "abre no ano agrícola **e na safra** atuais" (exemplo "a lista de Planos abre na 26/27"). | DEC 4.0, 4.1; T03 |
| 5 | Opções dos filtros Ano agrícola/Safra | DEC 4.1: anos das safras cadastradas e dos planos; PEND: só safras com plano. | DEC 4.1; PEND |
| 6 | Título da página Planos | T03 "com o caminho 'Plano de Safra › Planos' embaixo" × DEC 4.1 "sem caminho". | T03; DEC 4.1 |
| 7 | Plano único | T03 Regras "Um plano por safra e fazenda" × DEC 4.2 "por safra, fazenda e cultura". | T03; DEC 4.2 |
| 8 | Filtro Empresa na lista | DEC 4.1 lista Empresa entre os filtros à mostra; T03 põe Empresa · Filial · Aglomerado no Mais filtros (mesmo sem o nível Empresa, contrariando "Empresa escondida" de DEC 3). | DEC 3, 4.1; T03 |
| 9 | Ordem das guias de Operações | Código: Acompanhamento · Calendário · Desvios de data · Central OS; T07 diz que o Calendário é a primeira (e em outro ponto a segunda); T10 §1 lista Calendário primeiro e inclui guias de Estoque. | COD; T07; T10 |
| 10 | Escala inicial do Calendário | DEC 4.0 "abre no Mês"; T07 Regras e código "abre na Semana" (25/11/2026). T07 também diz que a escala Ano saiu e, em outro trecho, que existe. | DEC 4.0; T07; COD `os-calendario.js` |
| 11 | Status dos Desvios de data | DEC 4.0 lista Antecipada · Iniciada na data · Postergada · Atrasada · Planejada; T10 e código têm Iniciada fora da data (25/11/2026). | DEC 4.0; T10; COD |
| 12 | Desvio de produto | TEL mapa: "Dose · Quantidade: distribuição, por nível, Top 10"; T10: só filtros e Detalhamento por OS. | TEL; T10 |
| 13 | Visão Atual das Operações | DEC 4.0 descreve como guia ativa; TEL e RASC dizem em rascunho; o RASC diz ao mesmo tempo que o código "saiu" e que "continua carregado". | DEC 4.0; TEL; RASC visao-atual |
| 14 | Validação: número de regras | TEL "3 regras"; DEC 4.3 "quatro regras"; T04.0 tabela com 5 (inclui área alterada). | TEL; DEC 4.3; T04.0 |
| 15 | Validação: criação de grupos | T04.0 "Operações e grupos se criam e se excluem no Planejamento" e DEC 4.3 "excluir grupo exclui as operações" × grupos vêm do ERP desde 11/11/2026. | T04.0; DEC 4.3 |
| 16 | Docs de Planejamento desatualizados | T04.1 descreve cabeçalho "Plano de Safra ›" e abas antigas (Operações, Calendário Agrícola, Suprimentos, Aprovação), "Plano aprovado", Demonstração, Fenologia, + Nova operação, renomear/excluir; T04.3 lista guias "Semente · Defensivo · Fertilidade" e tipos "Sementes, Defensivos, Fertilidade e Colheita"; T04.2 cita "Plano de Safra ›" e população recomendada. | T04.1–04.3 |
| 17 | Janela de plantio | DEC 4.4 "data fora da janela gera alerta"; T04.2 "sem aviso por enquanto". | DEC 4.4; T04.2 |
| 18 | Ciclo informado no painel | T04.2 permite informar o ciclo da variedade sem ciclo (vale no cadastro); DEC 3 diz que ciclo vem do ERP, só consulta. | T04.2 §5, §10; DEC 3 |
| 19 | Navegação no TELAS.md | Fluxo antigo (criar → lista com "Novo" → modal → 0.2); guias de Operações em outra ordem. | TEL |
| 20 | Menu: Gestão × Gestão da Lavoura | Menu usa "Gestão"; DEC, T07–T10, W-Versões e textos do código usam "Gestão da Lavoura". | DEC 4.0; W-… |
| 21 | Central OS cabeçalho | T09: etiqueta "Últimas versões ⓘ" × cabeçalho de Operações com "Dados atualizados". | T09 |
| 22 | Termo tarefa × operação no plano | DEC 4.1.1 e o código usam "tarefa" no plano ("Grupo de tarefa", "Copiar para outras tarefas", filtros do Resumo); os docs de tela 04.x e 05 e partes de DEC 3 e 4.3 ainda usam "operação". | DEC 4.1.1; T04.x; T05; COD |
| 23 | Copiar operação | T04.1 §6.1 com "+ Nova operação" no modal × DEC 4.3 sem a opção. | T04.1; DEC 4.3 |
| 24 | Previsão de colheita no Desvios de data | T10 "plantio + ciclo da **primeira** variedade" × DEC 4.4 "colheita de cada variedade". | T10; DEC 4.4 |
| 25 | Exemplos de planos | DEC 4.0 (fim) lista os mesmos exemplos; registro de memória antigo cita Santa Clara 26/27 (desatualizado). Vale o código. | DEC 4.0; COD |
| 26 | Comentário no código | `js/versoes.js` ainda descreve "Ao criar o plano nasce a 0.1, publicada" (função `iniciar`, sem uso no fluxo atual); `os-calendario.js` cita "Finalizada". | COD |
| 27 | Unidade de área no painel do talhão | T04.2 §5: resumido em ha; expandido com coluna "Área (%)". DEC 4.4 fala em ha na edição individual. | T04.2; DEC 4.4 |
| 28 | Mapas e polígonos | PEND: mapas usam o polígono do cadastro; protótipo do Plantio usa desenho de exemplo pela área. | PEND; T04.2 §11 |

### 7.3 Comportamentos ambíguos
- "Excluir plano permitido enquanto nenhuma OS foi gerada": como o protótipo detecta isso (OS simuladas) não está descrito.
- Exportar (.xlsx) na versão atualizada vs. em construção: qual versão é exportada pela lista (⋯) não está explícito (W-Versões diz "na versão aberta" para o cabeçalho).
- Produtividade histórica: média de 3 safras "que podem não ser seguidas"; regra de escolha das safras não definida.
- Qtd. de embalagens sem arredondar para cima está como "Sugestão em teste".
- População no Planejar plantio opcional (sugestão em teste) × pendência "sem população" na Validação.

---

## 8. Informações do histórico que não puderam ser recuperadas
- As conversas anteriores não estão acessíveis; só o índice da memória (títulos de 40 registros) foi visto. Os arquivos de memória ficam fora da pasta do projeto, cuja leitura está bloqueada nas configurações, e não foram lidos.
- Motivos de várias decisões sem justificativa registrada (ex.: fenologia e população recomendada fora do produto, tarefa no lugar de operação, Cronograma com filtros próprios).
- Resultados dos testes de usabilidade (`testes-usabilidade/teste-usabilidade-usuarios.xlsx`) não foram lidos.
- Conteúdo integral de `base_conhecimento/` (docx, pptx, PDF) e dos Word 1, 2 e 9 de `crm/plano_safra/` e de Talhões/Culturas/Tarefas/Safras de `crm/cadastro/` não foi lido por completo (só trechos para integração e escopo).
- Participantes e decisões das reuniões de stakeholders depois de 13/10/2026 (só há a ata de 13/10; a de 19/10 aparece só citada em DEC).
- Artifacts citados em DEC (fluxo, modo escuro, design comparativo, quadro de design do Plantio) não foram abertos.
