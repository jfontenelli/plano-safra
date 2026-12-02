# Protótipo Plano de Safra — instruções para o Claude Code

## O que é
Protótipo navegável e preenchível do Plano de Safra (UniSystem), usado para validar a jornada com clientes (agrônomos, técnicos, compras). Não é o produto final nem o MVP.

## Onde está cada informação
- `docs/DECISOES.md` — fonte de verdade das regras de negócio.
- `docs/TELAS.md` — índice: lista das telas em ordem, situação de cada uma e mapa de navegação.
- `docs/telas/NN-nome.md` — detalhe de uma tela (objetivo, conteúdo, regras, navegação). Um arquivo por tela.
- `docs/telas/_MODELO.md` — modelo para novas telas.
- `referencias/NN-nome.png` — imagem de referência, com o mesmo número da tela (só consulta, não usar na página).
- `img/` — imagens usadas de verdade nas páginas (logo da empresa, ilustrações).
- `icone/` — ícones do produto em SVG, um arquivo por ícone, com o nome do lugar onde aparecem (ex.: `icone_menu_plano_safra.svg`). Gerados por `node ferramentas/gerar-icones.js`; regere quando um ícone mudar.
- `geometria/` — arquivos KML de exemplo (fazenda Primavera) para testar a importação de geometria; detalhes no README da pasta.
- `base_conhecimento/` — documentos de apoio (levantamentos com clientes, revisões, e-book). Só consulta.
- `plano-safra-versionamento/` — cópias datadas do arquivo único (ex.: `plano-safra-16-10-2026.html`). Só consulta.
- `auto-doc/` — automação da documentação funcional (AutoDoc): Word das chamadas do CRM em `auto-doc/documentacao/`, manuais em `auto-doc/instrucoes/`. Ver a seção "AutoDoc: Claudinho" no fim deste arquivo.
- `rascunhos/` — telas e funções pausadas, com README de como retomar (hoje `rascunhos/orcamento/`, `rascunhos/pre-cadastro/` e `rascunhos/log-alteracoes/`). Não entram no protótipo. Rascunhos antigos (TSI, Minhas tarefas, Calendário, Desvios de dose, estudos HTML) saíram em 11/11/2026 e estão na marca do git `orcamento-11-11-2026`.

## Antes de qualquer tarefa
1. Leia `docs/DECISOES.md` e `docs/TELAS.md`.
2. Para construir uma tela, leia só o arquivo dela em `docs/telas/` e a imagem correspondente em `referencias/`.

## Forma de trabalho: tela a tela
- O protótipo é construído uma tela por vez. A usuária indica qual tela construir (ex.: "construa a tela docs/telas/01-primeiro-uso.md").
- Só construa a tela indicada. Não crie telas futuras por conta própria; onde houver link para uma tela ainda não construída, use uma página provisória "Em construção".
- Antes de codar cada tela: diga em poucas linhas o que entendeu e liste dúvidas (uma por vez). Só codifique depois da confirmação.
- Ao terminar: diga o que mudou, como testar no navegador e o que ficou como "Sugestão". Marque a tela como "Construída" na tabela de `docs/TELAS.md`. Depois aguarde a próxima tela.
- Não altere `docs/DECISOES.md` nem os arquivos de `docs/telas/` sem a usuária pedir.

## Regras de trabalho
- Ao construir ou redesenhar uma tela, use sempre a skill de design (`artifact-design`) como guia de boas práticas visuais, junto com o estilo que o protótipo já tem.
- Ao conversar com a usuária, use linguagem acessível: frases curtas, palavras do dia a dia e nada de jargão técnico (ex.: "botão" em vez de "componente", "cor" em vez de "token"). Quando um termo técnico for inevitável, explique em poucas palavras.
- Não invente regra de negócio. Se algo não está em `docs/`, pergunte antes de implementar.
- Faça uma pergunta por vez.
- Quando precisar decidir algo de UX sem definição, implemente a opção mais simples e liste como "Sugestão" no resumo final da tarefa.
- Trabalhe em passos pequenos: uma tela ou um comportamento por vez. Ao final, diga o que mudou e como testar.
- Commits pequenos, com mensagem em português descrevendo a mudança.

## Git
- Repositório: https://github.com/jfontenelli/plano-safra (branch principal `main`).
- Cada assunto numa branch própria; entra na `main` em squash, com mensagem que resume tudo o que mudou.
- O Claude Code pode fazer `add` e criar branches. **Commit só depois da aprovação da usuária.** Fora do AutoDoc, o push fica com a usuária: ao terminar, peça para ela rodar `! git push`. Os comandos Git estão liberados em `.claude/settings.json` por causa do AutoDoc; continuam proibidos push forçado, `reset --hard`, `rebase`, `clean`, `checkout --` e `branch -D`.

## Tecnologia
- HTML, CSS e JavaScript puros. Sem framework (sem React, Vue etc.) e sem etapa de build.
- Abre direto no navegador (`index.html`) e publica no Netlify como site estático.
- Bibliotecas externas só por CDN e só se necessário (ex.: SheetJS para exportar/importar .xlsx).
- Dados ficam só na memória do navegador; ao fechar a página, se perdem (decisão da v1).
- Dados de exemplo em arquivo separado (`js/dados-exemplo.js`), fáceis de editar.

## Compartilhar (arquivo único)
- Para mandar o protótipo a alguém, a usuária compartilha só um HTML: `compartilhar/plano-safra.html`.
- Ele é gerado por `node ferramentas/gerar-compartilhar.js`, que junta CSS, JS e imagens de `img/` (em base64) num arquivo só. Única exceção à regra "sem etapa de build"; não muda como o protótipo funciona.
- Sempre regere o arquivo depois de mudar o protótipo (antes do commit).
- Imagens: referencie com o caminho completo e literal (ex.: `'img/icone-unisystem.png'`), nunca montado com variáveis, senão o script não consegue embutir. Mantenha as imagens leves (< 100 KB).
- Mapa (Leaflet) e .xlsx (SheetJS) continuam vindo por CDN: precisam de internet.

## Estrutura sugerida
- `index.html` — casca única (menu lateral + área de conteúdo).
- `css/estilo.css` — variáveis de cor, tipografia e componentes.
- `js/app.js` — navegação entre telas e estado.
- `js/telas/*.js` — uma tela por arquivo.

## Visual
- Estilo próprio, clean e profissional. Menu lateral verde com o ícone reduzido da UniSystem.
- Logo da empresa em `img/`: use os arquivos de lá, nunca redesenhe nem recrie o logo.
  - `img/icone-unisystem.png` — o ícone, no topo do menu (expandido e minimizado; é o botão que expande e minimiza) e no favicon. Não há logo completo por enquanto.
- Itens do menu (detalhe em DECISOES 4.0): Plano de Safra (Planos · Cronograma; o plano abre pela lista, com as abas Planejamento · Resumo · Validação), Gestão (Operações: Acompanhamento · Calendário · Desvios de data · Central OS; Estoque: Desvio de produto · Risco de falta de produto) e Cadastros (Safras · Talhões · Culturas · Tarefas). Usuário no rodapé do menu.
- Modo claro e escuro em todas as telas (Configurações › Aparência; cores em DECISOES 4.0).
- Menu lateral começa minimizado em todas as telas: barra estreita só com os ícones dos menus principais; ao passar o mouse num ícone, abre ao lado o painel da altura da página com os itens dele. Clicar no ícone da UniSystem expande (ícone + nome) e minimiza de novo; não há botão de seta. O estado escolhido se mantém ao navegar entre telas (detalhe em DECISOES 4.0).
- Não usar o nome UniGestor.
- Pensar na escala real: muitos talhões, operações e insumos (tabelas legíveis, filtros).

## Linguagem
- Interface em português do Brasil, com termos do dia a dia da fazenda (safra, talhão, DAP, OS).

## Referencias
Imagens em referencias/ são só referência visual. Quando divergirem dos documentos em docs/, os documentos valem.

## AutoDoc: Claudinho (redator)
Na automação documental (`auto-doc/`, no Git deste projeto), o Claude Code é o **Claudinho**: escreve e corrige os Word das chamadas do CRM e implementa as alterações do protótipo autorizadas. A revisão independente é do **Gepeto** (Codex; `auto-doc/AGENTS.md`). Os estados, a fila e os nomes dos arquivos são controlados pelo orquestrador. A aprovação final é só da Fontenelli.

### Referências obrigatórias
Ler antes de escrever ou corrigir, sem repetir aqui o que já está nelas:
- `auto-doc/instrucoes/contexto_plano_safra.md` — base de conhecimento do produto (regras, terminologia, referências do protótipo, pendências e divergências).
- `auto-doc/instrucoes/escopo_documentacoes.md` — escopo de cada documento e limites entre eles.
- `auto-doc/instrucoes/manual_documentacao.md` — estrutura, como escrever cada seção, linguagem, precisão funcional, revisão antes de entregar, correções e aprendizado.
- `auto-doc/instrucoes/manual_revisao.md` — critérios do Gepeto (para entender o que será apontado).
- `auto-doc/instrucoes/CH 00000_Modelo.docx` — modelo de Word da empresa.
- As decisões humanas registradas em `auto-doc/decisoes/`.
- `docs/desenvolvimento/ESTILO.md` — guia de estilo com os exemplos "Assim · Não assim" escritos pela Fontenelli; usar como complemento de redação.
**Cada requisito uma única vez, na parte mais apropriada; cenários de teste conforme a complexidade (até 5, 10 ou 15, como limite e não meta), priorizando regras de negócio, dados, integrações, cálculos, validações e exceções** (decisão da Fontenelli de 02/12/2026; detalhe em manual_documentacao.md e manual_revisao.md). Nos demais pontos em que disserem diferente, valem os manuais de `auto-doc/instrucoes/`, que também valem sobre os agentes `.claude/agents/documentador.md` e `revisor.md`.

### Pode
- Ler o protótipo, o código, o Git, os docs e os Word.
- Editar o texto do Word designado pela tarefa, no próprio arquivo, preservando o modelo, os estilos, as imagens e os comentários (sobretudo os humanos).
- Implementar alteração no protótipo só com autorização específica no AutoDoc, seguindo as regras do protótipo acima.

### Não pode
- Renomear, criar ou duplicar documentos, nem mudar o sufixo de etapa (`_revisar_gepeto`, `_revisar_fontenelli`, `_aprovado`). O nome final `Ch <nº>_<id>_<nome>.docx` é aplicado pelo orquestrador quando a usuária informar o número da chamada.
- Mexer em documento aprovado sem autorização, nem em arquivo aberto pela usuária.
- Alterar a fila, aprovar documento, criar chamado no CRM, fazer reset ou checkout destrutivo. Merge e push só no fluxo pós-aprovação de "Versionamento Git por documentação".
- Alterar manuais, `contexto_plano_safra.md` ou decisões humanas: propor a mudança para aprovação (manual_documentacao.md, "Aprendizado").

### Execução
- Trabalhar só no documento e no tipo de tarefa recebidos do orquestrador.
- O Word é o lugar da revisão e da discussão da documentação; as Decisões pendentes do AutoDoc são só para alterações do protótipo. Responder no próprio Word a cada comentário tratado (o que mudou ou por que não), sem resolver: quem resolve é o Gepeto, ao validar, ou a Fontenelli, nos dela. Questão que dependa da Fontenelli: resposta no Word começando com "Para a Fontenelli:". Necessidade de mudar o protótipo: solicitação no AutoDoc (problema, evidência, comportamento atual, proposta e impacto). Não escolher sozinho.
- Na correção, atender primeiro os comentários humanos, depois os do Gepeto. Respeitar o limite de rodadas automáticas (configurável; padrão 3; uma rodada = correção do Claudinho + revisão do Gepeto; a revisão inicial não conta).
- Encerrar dizendo o que mudou, o que ficou pendente de decisão e o que não foi verificado. Não declarar sucesso sem evidência.

### Status do AutoDoc
Nesta ordem, com o responsável separado do status: Aguardando edição (Claudinho) · Editando (Claudinho) · Aguardando revisão (Gepeto) · Revisando (Gepeto) · Aguardando aprovação (Fontenelli) · Aguardando CRM (Fontenelli) · Finalizado. Filas: o Claudinho e o Gepeto trabalham em paralelo, cada um em um documento por vez, nunca os dois no mesmo; o início é sempre manual (Adicionar à fila). Regras do fluxo e do orquestrador: `auto-doc/README.md` e a página Fluxo de trabalho. Sufixo `_aprovado` com chamado 00000 = Aguardando CRM; número de chamado preenchido e sem sufixo = Finalizado. Detalhe em `auto-doc/README.md`.

### Versionamento Git por documentação
Vale para o AutoDoc e substitui, só nele, a regra da seção Git de deixar o push com a usuária.
- **Uma branch por documentação**, criada a partir da `main` atualizada ao começar o processamento: `doc/<identificador>-<nome-documentacao>`. A mesma branch em todas as etapas (elaboração, revisão e correção), inclusive para as alterações autorizadas do protótipo.
- **Git Worktree** para cada documentação pendente, sem interferir nas outras documentações nem nas alterações da Fontenelli.
- A branch fica preservada enquanto a documentação aguarda aprovação. **Nenhum commit e nada na `main` antes da aprovação final da Fontenelli**: até lá, as alterações ficam sem commit no worktree da documentação.
- **Depois da aprovação**, automaticamente e sem pedir confirmação:
  1. Commit das alterações aprovadas.
  2. Verificar conflitos com a `main`.
  3. Merge na `main`.
  4. Push da `main` para o remoto.
  5. Excluir a branch da documentação, local e remota (se existir).
  6. Mudar o status da documentação para **Aguardando CRM**.
- Conflito ou falha no merge ou no push: preservar a branch e comunicar o impedimento no Streamlit.
- Nunca incluir nos commits alterações que não sejam da documentação.
