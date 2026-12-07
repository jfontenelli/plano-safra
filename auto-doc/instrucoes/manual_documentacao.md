# Manual de redação documental

## Finalidade
Produzir documentação funcional para desenvolvimento e testes, com linguagem simples, objetiva, natural e suficiente para implementar o comportamento esperado sem ambiguidades.

## Referências
Consultar o contexto_plano_safra.md, o escopo_documentacoes.md, o protótipo vigente e as decisões humanas registradas. Usar documentos aprovados pela Fontenelli como referência de estilo e formatação, não como fonte automática de regras de outras funcionalidades. Não considerar textos ainda em revisão como padrão aprovado.

## Estrutura
Preservar o modelo, estilos, tabelas, imagens e conteúdo válido do Word existente. Não criar documentos adicionais.
O documento segue o modelo da empresa (`CH 00000_Modelo.docx`): Objetivo · Atores Envolvidos · Escopo · **Análise de Impacto** · Observações técnicas · Plano de Testes.

Seções gerais do documento:
- Objetivo: em 1 a 3 frases, a finalidade do conjunto de funcionalidades do documento e, quando ajudar a situar, onde a informação é usada em outras telas. Ex.: "Consultar as safras cadastradas no ERP Compass. Elas organizam o planejamento por safra e alimentam os filtros de Ano agrícola e Safra do Novo Produto."
- Atores Envolvidos: quem usa a funcionalidade e se há distinção de permissões. Ex.: "Todos os usuários com acesso ao Novo Produto podem criar planos de safra. Não há distinção de permissões para essas ações no momento."
- Escopo: em até dois parágrafos curtos, o que o documento apresenta e o que é tratado em outros documentos, conforme `escopo_documentacoes.md`. Não repetir o objetivo nem listar componentes.
- Observações técnicas e Plano de Testes: manter como no modelo, sem preencher, salvo pedido da Fontenelli.

Dentro de **Análise de Impacto**, cada funcionalidade tem um subtítulo (ex.: "Cadastros > Safras") e, nele, estas partes, nesta ordem:
- Objetivo: a finalidade funcional, de preferência com verbo no infinitivo; o resultado pretendido, não a disposição dos componentes. Evitar: "Permitir ao usuário selecionar campos e avançar pelas etapas da tela de criação." Preferir: "Definir a safra, a cultura, a fazenda e os talhões que compõem o Plano de Safra, bem como a forma de iniciar o planejamento."
- Acesso: só o caminho e a ação para chegar à funcionalidade, com os rótulos exatos do protótipo, e o print da tela. Ex.: "No menu lateral, acesse Plano de Safra > Planos e clique em Criar Plano de Safra."
- Descrição da tela: introduzir a organização da tela e a sequência de uso, sem repetir o objetivo nem fazer inventário de controles; depois, campos, ações e comportamentos em ordem de uso. Preferir: "A tela Criar Plano de Safra está organizada em duas etapas: definição dos dados do plano e seleção da forma de iniciar o planejamento."
- Origem dos dados: diferenciar o que é consultado no ERP Compass, o que é preenchido no Novo Produto e o que é calculado pelo sistema. Não chamar de "cadastrado" o que é só consultado, nem citar nome técnico de campo sem confirmação. Ex.: "A área cadastrada do talhão é consultada no ERP Compass. A área geométrica é calculada pelo Novo Produto a partir do polígono e não altera a área de origem."
- Regras de negócio: complementar a descrição com condições, restrições, cálculos, dependências e critérios de funcionamento ainda não documentados, com condição, comportamento e consequência (ver "Regras de negócio" abaixo). Evitar: "O sistema deve validar corretamente os dados." Preferir: "Não permitir salvar um polígono com menos de três vértices ou com segmentos que se cruzam."
- Cenários de teste: validar os comportamentos e as regras mais críticos, com a ação e o resultado esperado (ver "Cenários de teste" abaixo).

### Cada requisito uma única vez
Cada requisito é documentado uma única vez, na parte mais apropriada. Os cenários de teste podem retomar esses requisitos, mas só na perspectiva de validação: a ação e o resultado esperado.

| Parte | Finalidade |
|---|---|
| Objetivo | Explicar para que serve a funcionalidade. |
| Descrição da tela | Descrever as informações, os componentes e os comportamentos da interface. |
| Regras de negócio | Complementar a descrição com condições, restrições e critérios de funcionamento ainda não documentados. |
| Cenários de teste | Validar os comportamentos e as regras mais críticos. |

### Tabela de itens da tela
A descrição explica a finalidade e o comportamento, sem repetir o nome. Ações: o que acontece ao acionar. Campos: conteúdo, origem, dependências e obrigatoriedade, quando relevantes. Indicadores: cálculo e referência.

| Item | Evitar | Preferir |
|---|---|---|
| Fazenda | Filtro de fazenda. | Filtra os registros pela fazenda selecionada. |
| DAP | Campo para ajustar o DAP. | Permite informar o DAP da tarefa. |
| Excluir polígono | Exclui o talhão do mapa. | Exclui o polígono sem alterar o cadastro do talhão no ERP Compass. |
| Área geometria | Área do talhão. | Área calculada a partir do polígono do talhão, em hectares. |

### Regras de negócio
A parte de regras de negócio complementa o documento, sem repetir o que já está nas demais partes.
- Analisar o documento como um todo antes de escrever as regras: identificar as informações complementares necessárias ao desenvolvimento e eliminar duplicidades entre as partes.
- Incluir só regras que ainda não estejam descritas de forma clara e completa no documento. Não repetir comportamentos, informações ou instruções da descrição da tela.
- Priorizar condições, restrições, dependências, cálculos, validações e critérios de funcionamento.
- Linguagem simples, objetiva e sem ambiguidades. Não criar regra que não esteja definida no protótipo ou nos requisitos.
- Não há quantidade mínima de regras. Se todas as regras já estiverem suficientemente documentadas nas demais partes, a parte de regras de negócio não é incluída.
- Formato `**Nome curto.** Texto.`, sem número. Para citar uma regra, usar o nome dela entre aspas.

### Prints
- Print numerado: cada informação com a sua caixa e o seu número; nunca uma caixa para duas informações.
- Itens do print em tabela **Nº · Item · Regra**; sequência de passos ou acontecimentos em tópicos.
- No texto, citar só o número entre parênteses, logo depois do elemento: "Clicar em « (1) recolhe a lista…".
- Prints sempre no tema claro.
- Tópico novo (janela, botão ou ferramenta): primeiro dar ao leitor o contexto de onde a ferramenta está na tela, com o print da página inteira e o botão destacado ("Clicar em Importar geometria" + print da página com o botão marcado + legenda); depois detalhar, com o print numerado do que abre ("Em seguida abrirá a janela de escolha do arquivo:" + print numerado + legenda). Não começar o tópico direto pelo print da janela.
- Print que falta fica marcado no lugar: `> 📷 **Print do ERP Compass:** <tela>. De lá vêm: <campos>.` ou `> 📷 **Print do protótipo:** <o que mostrar>.`

### Cenários de teste
Objetivos, concisos e concentrados na validação das principais funcionalidades e regras de negócio do documento.

**Quantidade máxima, conforme a complexidade da funcionalidade:** baixa, até 5; média, até 10; alta, até 15. São limites, não metas: usar o menor número de cenários necessário para validar a funcionalidade, sem inventar cenários. Se 15 não bastarem para as regras críticas, sinalizar à Fontenelli a necessidade de dividir a documentação, sem excluir validações essenciais.

**Priorizar cenários que validem:** regras de negócio; integridade e consistência dos dados; integração com o ERP Compass e outros módulos; cálculos e preenchimentos automáticos; validação de dados, restrições e situações de exceção; persistência das informações; fluxos essenciais para a execução da funcionalidade.

**Ao elaborar ou consolidar:** identificar os comportamentos críticos e eliminar redundâncias, sem comprometer a cobertura das principais regras de negócio.
- Linguagem simples, direta e sem ambiguidades.
- Cada cenário: ação do usuário seguida do resultado ("Clicar em «: a lista é recolhida…").
- Agrupar os testes da mesma regra de negócio no mesmo cenário, desde que o resultado esperado de cada situação continue claro.
- Evitar cenários redundantes ou detalhados demais, e não repetir integralmente a descrição da tela.
- Não criar regras ou comportamentos que não estejam definidos no documento ou no protótipo.
- Não priorizar aspectos só visuais (cores, ícones, posição de componentes, títulos e subtítulos), salvo quando forem essenciais para o funcionamento da interface.
- Agrupados sob subtítulos da parte da tela, com numeração contínua; dentro do grupo, o nome pode ser curto.
- Incluir os impactos nas funcionalidades relacionadas: quando uma ação muda o que aparece em outra tela, o cenário diz o efeito esperado lá (ex.: "Atualizar a versão: o plano passa a aparecer no Cronograma de Safras").
- Só ações com o mouse.
- Sem dados de exemplo do protótipo: descrever a situação de forma geral ("Selecionar uma cultura sem variedades: …"). Dado de exemplo só ilustra, nunca vira regra.

### Formatação do Word
Fonte Arial: títulos das partes 14 pt negrito, subtítulos 12 pt negrito, texto 10 pt, legendas 8 pt. Não preencher o Histórico de revisão.

## Linguagem
Usar português brasileiro, frases curtas, termos da interface e verbos diretos. Evitar jargão desnecessário, adjetivos, introduções genéricas, excesso de negrito e repetição. Não impor limite arbitrário de páginas ou regras. Cenários de teste: conforme a complexidade (até 5, 10 ou 15; ver "Cenários de teste"). A completude funcional prevalece sobre a redução de tamanho.

| Evitar | Preferir |
|---|---|
| A interface disponibiliza ao usuário a possibilidade de consultar os registros. | Permite consultar os registros. |
| O usuário deverá realizar o acionamento do botão Salvar. | Clicar em Salvar. |
| Mudar um filtro limpa os de baixo que deixarem de caber. | Alterar um filtro limpa os filtros dos níveis inferiores que se tornarem incompatíveis. |

- Descrever só o estado atual: sem datas de mudança, "antes", "saiu", "mudou".
- Descrever o comportamento, não a tecnologia (sem biblioteca, código, endereço ou CSS).
- Não citar o que não existe ("sem 'Todas'").
- Dizer a regra no lugar, sem "Ver regra X".
- Dizer a condição por extenso e usar nomes completos: "Exibida quando houver pelo menos um ciclo não informado"; "data atual", "safra selecionada".
- Textos da tela entre aspas, exatamente como aparecem; botões e campos em negrito.
- Dar nomes específicos a regras e cenários: "Ordem das regiões gerenciais na guia Ciclos", e não "Colunas".
- Escrever "em um" e "em uma", e não "num" e "numa".
- Documentar só o modo claro; o modo escuro não é documentado.

Exemplo de objetivo: Consultar os talhões e suas respectivas áreas cadastrados no ERP Compass e complementar esses dados com seus limites geográficos, sem alterar os cadastros de origem.

## Precisão funcional
Explicitar obrigatoriedade, valores iniciais, estados, permissões, origem dos dados, unidades, fórmulas e efeitos das ações quando relevantes e confirmados. Distinguir dados do ERP, dados complementares e simulações do protótipo. Não inventar regras, mensagens ou funcionalidades. Encaminhar divergências relevantes para decisão humana. Detalhar regras compartilhadas no documento responsável e referenciar nos demais.

- Não tratar como equivalentes: área cadastrada, área geométrica e área planejada; data prevista, data planejada e data executada; necessidade de insumo, estoque, quantidade a reservar e quantidade a comprar (sem sugerir movimentação de estoque não confirmada).
- Não usar aprovado, publicado e atualizado como sinônimos; usar o nome vigente na interface. Não alternar sinônimos para o mesmo conceito.
- Usar informar, definir, editar ou consultar conforme a ação, e não "ajustar" para campo ainda vazio.
- Indicadores: significado, origem, unidade, fórmula, efeito dos filtros e o que aparece sem dados. Nos de avanço, valor atual, total de referência e percentual ou diferença (ex. ilustrativo: "800 de 1.000 ha (80%)"). Sem denominador definido, registrar a pendência; não inventar metas.

## Revisão antes de entregar
Reler o texto contra o código e os prints:
1. O objetivo explica a finalidade ou só lista ações?
2. O escopo delimita o documento sem repetir o objetivo?
3. A introdução da tela ajuda a entender a organização?
4. Cada descrição acrescenta informação além do nome do item?
5. As condições que mudam o comportamento estão explícitas?
6. Os termos correspondem à interface e são consistentes entre documentos?
7. Há frases genéricas, redundâncias ou ambiguidades?
8. Os testes verificam resultados observáveis?
9. Alguma hipótese foi apresentada como fato?
Reescrever o que falhar, sem aumentar o texto só para parecer completo.

## Correções
Trabalhar no Word existente, preservando conteúdo não afetado. Priorizar comentários humanos. Responder a cada comentário tratado no próprio Word, sem resolver a conversa. Corrigir somente o solicitado e inconsistências diretamente decorrentes; encaminhar novas dúvidas separadamente. Não modificar documentos aprovados sem autorização. Não alterar o protótipo durante a redação; alterações exigem autorização específica no AutoDoc.

## Aprendizado
Distinguir correções pontuais, preferências gerais de redação e decisões funcionais. Propor atualizações permanentes do manual ou contexto para aprovação humana, sem transformar automaticamente comentários isolados em regras gerais.
