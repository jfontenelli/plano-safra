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
- `base_conhecimento/` — documentos de apoio (levantamentos com clientes, revisões, e-book), uma pasta por assunto: `plano-safra/` (inclui a jornada e o que vale para mais de uma entrega), `ordem-servico/` e `monitoramento/`. Só consulta.
- `plano-safra-versionamento/` — cópias datadas do arquivo único (ex.: `plano-safra-16-10-2026.html`). Só consulta.
- `crm/` — Word das chamadas do CRM (documentação funcional), uma pasta por entrega: `entrega-1-plano-safra/` (aprovados) e `entrega-2-ordens-servico/`. Ver a seção "Documentação do CRM" no fim deste arquivo.
- `rascunhos/` — telas e funções pausadas, com README de como retomar (hoje `rascunhos/orcamento/`, `rascunhos/pre-cadastro/`, `rascunhos/log-alteracoes/` e `rascunhos/painel-talhao/`). Não entram no protótipo. Rascunhos antigos (TSI, Minhas tarefas, Calendário, Desvios de dose, estudos HTML) saíram em 11/11/2026 e estão na marca do git `orcamento-11-11-2026`.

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
- O Claude Code pode fazer `add` e criar branches. **Commit só depois da aprovação da usuária.** O push fica com a usuária: ao terminar, peça para ela rodar `! git push`. Continuam proibidos push forçado, `reset --hard`, `rebase`, `clean`, `checkout --` e `branch -D`.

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
- Itens do menu (detalhe em DECISOES 4.0): Plano de Safra (Planos · Cronograma; o plano abre pela lista, com as abas Planejamento · Resumo · Validação), Gestão (Operações: Acompanhamento · Calendário · Desvios de data · Central OS; Estoque: Desvio de produto · Risco de falta de produto) e Cadastros (Safras · Talhões · Culturas; Culturas com as guias Variedades · Ciclos · Tarefas · Pragas · Doenças). Usuário no rodapé do menu.
- Modo claro e escuro em todas as telas (Configurações › Aparência; cores em DECISOES 4.0).
- Menu lateral começa expandido em todas as telas (ícone + nome, com os itens). Clicar no ícone da UniSystem minimiza: barra estreita só com os ícones dos menus principais; ao passar o mouse num ícone, aparece ao lado só uma etiqueta pequena com o nome do menu; clicar no ícone abre a primeira página dele. Clicar de novo expande; não há botão de seta. O estado escolhido se mantém ao navegar entre telas (detalhe em DECISOES 4.0).
- Não usar o nome UniGestor.
- Pensar na escala real: muitos talhões, operações e insumos (tabelas legíveis, filtros).

## Linguagem
- Interface em português do Brasil, com termos do dia a dia da fazenda (safra, talhão, DAP, OS).

## Referencias
Imagens em referencias/ são só referência visual. Quando divergirem dos documentos em docs/, os documentos valem.

## Documentação do CRM (crm)
Os Word das chamadas do CRM ficam em `crm/`, uma pasta por entrega (`entrega-1-plano-safra/`, `entrega-2-ordens-servico/`). A pasta do Word em trabalho (antes `revisando/`) será definida com a usuária na próxima documentação. O AutoDoc (Claudinho, Gepeto e orquestrador) foi desativado em 07/12/2026.
- A usuária indica o Word a trabalhar. O Claude Code lê os comentários dela e aplica as correções.
- Nunca inventar: dúvida vira pergunta para a usuária, uma por vez.
- Responder no próprio Word a cada comentário tratado, sem excluir comentários; marcar como resolvido quando o assunto estiver resolvido.
- Todo trecho alterado ganha um comentário do Claude dizendo o que mudou.
- Mudança que afeta o protótipo: mudar o protótipo e o Word juntos, com os prints atualizados.
- Ao terminar, entregar o Word com `_Claude` no nome. Depois de aprovado, a usuária o coloca na pasta da entrega.
- Uma branch por documentação, a partir da `main`; commit só com a aprovação da usuária, e o push fica com ela.
- Cada requisito uma única vez, na parte mais apropriada. Sem a seção Cenários de teste (decisão de 07/12/2026): não escrever nem acrescentar cenários.
- Prints: ao abrir um tópico novo, primeiro o contexto (print da página com o botão destacado), depois o detalhe (print numerado da janela).
- Guia de redação: a skill `redacao-documentacao-funcional` (`.claude/skills/redacao-documentacao-funcional/SKILL.md`), que já inclui os padrões da humanizer. Usar sempre que escrever ou revisar um Word de `crm/`.
