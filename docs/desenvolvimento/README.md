# Especificação Funcional do Plano de Safra (para os devs)

**A fonte é o Word**, em `crm/` (um arquivo por seção, no modelo da empresa, ex.: `crm/CH 00000_1_Menu_Navegacao_OK.docx`).
A usuária edita esses Word à mão; os agentes também **editam o Word no lugar** (python-docx), com backup antes, e **nunca geram o Word de novo**.
Não há mais .md por seção (deixaram de ser mantidos em 29/11/2026; ficam no histórico do Git).

**Regras:**
- Só o que o protótipo faz hoje: sem histórico ("antes, em…") e sem tecnologia.
- Escopo desta entrega: Cadastros e Plano de Safra (e o fluxo geral). A Gestão vem em uma entrega posterior. Orçamento, pré-cadastro e TSI não entram.
- Guia de redação: a skill `.claude/skills/redacao-documentacao-funcional/SKILL.md`. O Claude edita os Word direto, seguindo a skill; as dúvidas vão para a usuária.
- Nunca abrir, ler nem gravar nada em `crm/revisado/`.

**Nesta pasta:**
- `ESTILO.md` — guia de estilo.
- `pendentes.md` — regras e cenários que dependem de telas ainda não documentadas.
- `img/` — prints do protótipo e imagem do macrofluxo (`macrofluxo.html` gera `macrofluxo.png`), usados nos Word.
- `revisoes/` — relatórios antigos de revisão (só consulta).

**Marcação de print** (onde falta uma imagem no Word):

> 📷 **Print do ERP Compass:** tela Cadastro de Safra. De lá vêm: Safra, Descrição, Início, Fim e Ano Agrícola.
