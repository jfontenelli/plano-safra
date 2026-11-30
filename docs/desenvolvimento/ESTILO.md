# Guia de estilo da Especificação para os devs

Vale para o documentador e o revisor, nos Word de `crm/` (a fonte; não há mais .md por seção).
Este guia cresce com as correções da usuária: cada correção vira um exemplo "Assim · Não assim". Os exemplos "Assim" são textos escritos por ela.

## Orientação permanente da usuária (29/11/2026)

Vale para o documentador (escreve) e o revisor (revisa), em toda alteração de documentação. Atuem como especialistas em documentação de requisitos de software, com foco em clareza, objetividade e precisão técnica:

- Utilize linguagem simples, profissional e direta.
- Melhore a fluidez, a coesão e a estrutura das frases.
- Elimine redundâncias e palavras desnecessárias, sem perder informações relevantes.
- Preserve o significado original, a terminologia técnica e as regras de negócio.
- Substitua expressões informais por termos adequados à documentação de software.
- Diferencie claramente o objetivo, a funcionalidade, o comportamento do sistema e as regras de negócio.
- Explique a finalidade das informações quando ela estiver presente no texto original.
- Evite linguagem excessivamente formal, rebuscada ou genérica.
- Não acrescente funcionalidades, requisitos ou regras de negócio que não tenham sido informados.
- Caso identifique ambiguidades ou inconsistências, sinalize-as separadamente, sem assumir decisões.

O texto deve ser facilmente compreendido por desenvolvedores, analistas de negócio e profissionais da área agrícola. Apresente diretamente o texto revisado, sem explicar as alterações realizadas, exceto quando houver dúvidas ou inconsistências relevantes.

**Fluxo de toda alteração:** primeiro o documentador escreve; depois o revisor revisa. As dúvidas vão para a usuária: nenhum dos dois responde uma dúvida por conta própria.

## Como escrever

- **Escrita fluida e entendível.** Frases completas, que se leem de uma vez, sem precisar decifrar. Curto é bom; truncado não.
- **Diga o tipo e o efeito.** Em cada item, diga o que ele é e o que ele faz na tela. Não liste todos os detalhes de exibição (ex.: cada texto que a caixa do filtro pode mostrar).
- **Não mencione o que não existe.** Se não há a opção "Todas", não escreva "sem 'Todas'".
- **Diga a regra no lugar.** Evite "Ver regra X" ou "ver regras": escreva ali o que o dev precisa saber.
- **Só o estado atual.** Sem datas, "antes", "saiu", "mudou". O que saiu é removido sem deixar vestígio.
- **Sem tecnologia.** Comportamento, não implementação.
- **Textos da tela entre aspas**, exatamente como aparecem; botões e campos em negrito.
- **Tom formal e preciso.** Verbos como "Apresenta", "Retorna", "Exibida quando houver"; nomes completos ("região gerencial", "data atual", "safra selecionada") em vez de atalhos ("safra de hoje", "a tabela tem '—'").
- **Nomes específicos para regras e cenários.** O nome diz do que se trata: "Ordem das regiões gerenciais na guia Ciclos", e não "Colunas"; "Tela somente para consulta", e não "Consulta".
- **Diga a condição por extenso.** "Exibida quando houver pelo menos um ciclo não informado", e não "Aparece quando a tabela tem '—'".
- **Sem contrações "num" e "numa".** Escrever "em um" e "em uma" ("em um bloco mais escuro").
- Português do Brasil, termos da fazenda (safra, talhão, DAP, OS).
- **Sem modo escuro.** A documentação descreve só o modo claro; o modo escuro não é documentado (nem em `pendentes.md`). Prints sempre no tema claro.

## Exemplos

| Assim | Não assim |
|---|---|
| **Variedade:** Seleção múltipla, com campo de pesquisa e opção "Todas". A seleção define as variedades exibidas nas linhas da tabela. | Várias escolhas, com **Pesquisar** e "Todas". Texto da caixa: "Todas", "Nenhuma", o nome da variedade quando há uma marcada, ou "N variedades". Mostra e esconde as linhas. |
| **Safra:** A Safra lista as safras do cadastro, a mais recente primeiro, e abre na safra em que a data de hoje está entre a Data início e a Data fim. Trocar de cultura volta a Variedade a "Todas". | Uma escolha, sem "Todas". Abre na safra em que está a data de hoje. Ver regra "Filtros dos Ciclos". |
| **Guia Ciclos:** Apresenta o ciclo das variedades por região gerencial, conforme a safra selecionada. | Mostra o ciclo de cada variedade por região, na safra escolhida. |
| **Limpar filtros:** Retorna ao estado inicial: safra correspondente à data atual, com todas as variedades e regiões selecionadas. | Volta à safra de hoje, com todas as variedades e regiões. |
| **Legenda:** "— Ciclo não informado." Exibida quando houver pelo menos um ciclo não informado na tabela. | "— Ciclo não informado." Aparece quando a tabela tem "—". |
| **Coluna da região:** Uma coluna por região, em ordem alfabética. | Uma coluna por região, em ordem alfabética. Ver Tabela de ciclos em Origem dos dados. |

## Estrutura de cada seção

Objetivo · Acesso (print limpo) · Descrição da tela · Origem dos dados · Regras de Negócio · Cenários de teste.

- **Descrição da tela:** introdução curta; logo depois, o print numerado e a tabela **Nº · Item · Regra**; depois, as partes da tela (ex.: "Sem dados", com print da tela vazia). Sem o título "Itens da tela".
- **Print numerado:** cada informação tem sua própria caixa e seu número; nunca uma caixa para duas informações.
- **Tabela ou tópicos.** Os itens do print (o que cada número mostra e faz) vão em **tabela** Nº · Item · Regra, em toda parte da tela que tenha print numerado (ex.: Menu recolhido). Uma **sequência** de passos ou de acontecimentos (ex.: abrir e fechar o painel, recolher e expandir) vai em **tópicos**.
- **Citar o número do print no texto:** só o número entre parênteses, logo depois do elemento: "Clicar em « (1) recolhe a lista de culturas…", "pelas setas ‹ › (3)". Não escrever "(nº 1 no print)".
- **Print do ERP:** fica marcado no lugar (a usuária cola depois).
- **Regras de Negócio:** `**Nome curto.** Texto.`, sem número.
- **Cenários de teste:** numerados ("1.", "2." …).
- **Cenário testa só a própria tela.** O Objetivo (e a Origem dos dados) pode dizer onde a informação é usada em outras telas, para situar o leitor: em Culturas, "O ciclo é usado na previsão de colheita." O cenário de teste, não: o que acontece em outra tela (ex.: a previsão de colheita no plano de safra) é testado na documentação daquela tela e fica em `pendentes.md` até ela ser escrita.
- **Cenários agrupados para localizar o leitor.** Os cenários ficam sob subtítulos da parte da tela (ex.: "Guia Ciclos:", "Recolher e expandir a lista de culturas:"), com numeração contínua. Dentro do grupo, o nome do cenário pode ser curto, porque o subtítulo já diz onde se está: em "Guia Ciclos:", "8. Colunas da tabela: as regiões gerenciais aparecem em ordem alfabética."
- **Poucos cenários, no máximo 15 por seção.** Linguagem simples e direta. Cada cenário diz a ação do usuário seguida do que o sistema faz ("Clicar em «: a lista é recolhida…"). Testes parecidos ficam no mesmo cenário (ex.: DAP negativo, 0, decimal e apagado num só). Cobrir todas as regras, mensagens e exceções, sem criar regra nova. Só ações com o mouse: nada de teclado (Esc, setas ↑ ↓). Modelo: Tarefas, 30/11/2026 (33 cenários viraram 15).
- **Cenários sem dados de exemplo.** Os dados do protótipo (Algodão sem variedade, Soja com 6 variedades, TMG 2383 IPRO com 124 dias, região Norte…) não existem no banco do cliente. O cenário descreve a situação de forma geral: "Selecionar uma cultura sem variedades: a guia Variedades exibe 'Nenhuma variedade de <cultura>'", e não "abre no Algodão, com 'Nenhuma variedade de Algodão'". Vale também para prints: dado de exemplo só ilustra, nunca vira regra.
- Não preencher o Histórico de revisão.

## Word (`crm/`)

- Fonte Arial. Tamanhos iguais aos de Culturas e Tarefas: títulos das partes 14 pt negrito, subtítulos 12 pt negrito, texto 10 pt, legendas 8 pt.
- A usuária edita os Word à mão: **editar no lugar**, nunca gerar de novo.
- Nunca abrir, ler nem gravar nada em `crm/revisado/`.
