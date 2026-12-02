# Teste piloto do AutoDoc

Decisão da Fontenelli (01/12/2026). Texto registrado como foi passado.

## Regras gerais

A primeira versão do AutoDoc deverá reconhecer e exibir todos os documentos existentes no Streamlit, mas inicialmente processar apenas uma documentação selecionada pela Fontenelli.

O teste deverá validar:

- Seleção do documento para processamento.
- Criação da branch e do worktree.
- Elaboração e correção pelo Claudinho.
- Revisão textual e funcional pelo Gepeto.
- Inserção e leitura dos comentários nativos do Word.
- Atualização dos status no Streamlit.
- Solicitação e autorização de alterações no protótipo, caso necessárias.
- Revisão humana, envio de comentários e aprovação.
- Merge na main, push e exclusão da branch e do worktree.
- Registro do número do chamado no CRM e renomeação do arquivo.

Os demais documentos deverão permanecer em seus estados atuais, sem processamento automático.

Não invente problemas no protótipo para testar o fluxo de autorização. Caso não exista uma necessidade real de alteração, valide esse fluxo separadamente com dados de teste.

Somente após a validação do teste piloto pela Fontenelli será liberado o processamento em lote.

## Documento do piloto

Utilizar exclusivamente o documento:

`CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx`

Localizado em `auto-doc/documentacao/` (subpasta `cadastro/`).

Respeitar seu status atual: Aguardando revisão (Gepeto). Não reiniciar a elaboração pelo Claudinho.

O teste deverá contemplar:

1. Identificação do documento e do seu status no Streamlit.
2. Criação da branch e do worktree específicos.
3. Revisão textual e funcional pelo Gepeto, utilizando o protótipo, o contexto do produto e os manuais.
4. Inserção de comentários nativos no Word.
5. Correção pelo Claudinho, quando necessária.
6. Validação das correções pelo Gepeto.
7. Solicitação de alterações no protótipo, caso sejam identificadas necessidades reais.
8. Revisão humana pelo Word, aberto a partir do Streamlit.
9. Tratamento dos comentários da Fontenelli.
10. Aprovação final da documentação.
11. Merge na main, push e exclusão da branch e do worktree.
12. Transição para Aguardando CRM.
13. Registro do número real do chamado e renomeação final do arquivo.

Todos os demais documentos deverão aparecer no Streamlit, mas permanecer em seus estados atuais, sem processamento automático.

Não inventar problemas ou alterações no protótipo para testar a automação.

Caso o escopo de Cadastro de Talhões não esteja contemplado nos manuais, identificar essa lacuna antes de iniciar a revisão.

Somente liberar o processamento dos demais documentos após a aprovação do teste piloto pela Fontenelli.

## Referências do piloto (01/12/2026)

Todos os demais documentos de Cadastros já foram aprovados pela Fontenelli e deverão ser utilizados como referência de linguagem, estrutura, formatação e nível de detalhamento.

Claudinho e Gepeto deverão consultar essas referências, além dos manuais e do contexto do Plano de Safra.

O teste piloto deverá começar pela revisão do Gepeto, respeitando o status atual do documento de Talhões.

Não alterar os documentos já aprovados.

Todos os documentos deverão aparecer no Streamlit, mas somente o Cadastro de Talhões estará habilitado para processamento automático nesta primeira etapa.

Após a validação do fluxo completo pela Fontenelli, será liberado o processamento das demais documentações.

## Liberação do processamento (01/12/2026)

Decisão da Fontenelli: o processamento fica liberado para todas as documentações, preservando a revisão do Gepeto já
feita no Cadastro de Talhões (comentários, correções e as 6 decisões pendentes). Nada começa sozinho: cada
processamento é iniciado manualmente em **Adicionar à fila**; vários documentos adicionados entram na fila. O modo
piloto (só o Cadastro de Talhões) continua disponível em Configurações.
