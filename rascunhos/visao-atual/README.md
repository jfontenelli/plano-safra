# Visão Atual das Operações — guardada para retomar

Em 25/11/2026 a usuária pediu para **tirar a guia interna "Visão Atual das Operações"** de Gestão › Operações › Acompanhamento e deixar só o **Progresso da Operação**.

## Onde está, como estava

- **Marca no git: `visao-atual-25-11-2026`** (o último commit com a guia à mostra).
  Para ver o arquivo como estava: `git show visao-atual-25-11-2026:js/telas/acompanhamento-operacional.js`.
- O detalhe da guia continua em `docs/telas/` (Acompanhamento), marcado como guardado.

## O que mudou (para desfazer ao retomar)

| Onde | O que mudou | Como recolocar |
|---|---|---|
| `js/telas/acompanhamento-operacional.js` · `SUBGUIAS` | saiu `['visao', 'Visão Atual das Operações']` | voltar a entrada antes do Progresso |
| `js/telas/acompanhamento-operacional.js` · `novoEstado` | abre em `sub: 'progresso'` | voltar `sub: 'visao'` |
| `js/telas/acompanhamento-operacional.js` · `desenhar` | a barra de guias internas some com uma guia só | volta sozinha com duas guias |
| `js/telas/monitoramento-aplicacoes.js` · `GUIAS` | o subtítulo do Acompanhamento é o do Progresso | voltar "Visualize a última operação registrada na Ordem de Serviço de cada talhão e sua distribuição espacial." |

**Desde 01/12/2026 esse código saiu do protótipo** (limpeza do código sem uso, para os devs). Ele está na marca do git `codigo-parado-01-12-2026`; para retomar, traga de lá os trechos citados abaixo.

**O código da guia continua no protótipo, carregado** (só não há como chegar nele): `corpoVisao()`, o mapa e a tabela "Operação por talhão", as cores das operações e os estilos `.ao-*`.
