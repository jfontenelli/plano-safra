# Arquivos de geometria para testes

Arquivos para testar **Cadastros › Talhões › Importar geometria** na fazenda **Primavera** (Empresa C), em todos os formatos aceitos. No protótipo, a Primavera começa só com o **T01** com polígono; T02 a T06 ficam sem geometria.

A importação aceita **uma geometria por vez**: um arquivo `.zip`, `.kml` ou `.kmz`, ou os 4 arquivos do shapefile solto (`.shp` + `.shx` + `.dbf` + `.prj`) escolhidos juntos.

Os polígonos trazem o nome (coluna `name`) e, como dados extras, `fazenda` e `area_ha` (no shapefile, ficam no `.dbf`). O desenho é o mesmo do exemplo da Primavera (`js/dados-exemplo.js`).

## `unico-talhao/` — um talhão (TH04)

| Arquivo | Formato |
|---|---|
| `primavera-TH04.zip` | Shapefile compactado (`.shp` + `.shx` + `.dbf` + `.prj`) |
| `primavera-TH04-shp/` | Shapefile solto: selecione os 4 arquivos da pasta juntos |
| `primavera-TH04.kml` | KML |
| `primavera-TH04.kmz` | KMZ (KML compactado) |

O `.dbf` desta pasta veio de uma exportação do QGIS: além de `fazenda` e `area_ha`, tem colunas como `Name`, `descriptio` e `timestamp`. O nome do talhão fica na coluna `Name`.

## `varios_talhoes/` — vários talhões (TH02 a TH06)

| Arquivo | Formato |
|---|---|
| `primavera-varios-talhoes-shp.zip` | Shapefile compactado (`.shp` + `.shx` + `.dbf` + `.prj`) |
| `primavera-varios-talhoes-shp/` | Shapefile solto (arquivos `primavera-completa.*`): selecione os 4 arquivos juntos |
| `primavera-varios-talhoes.kml` | KML |
| `primavera-varios-talhoes.kmz` | KMZ (KML compactado) |

Cinco polígonos, sem o TH01 (o T01 já tem polígono). Os nomes no arquivo (TH02, TH03…) são diferentes dos do cadastro (T02, T03…) de propósito: os polígonos **não se ligam sozinhos** e é preciso escolher o talhão de cada um em **Associar talhões**.

## `associacao-nome/` — ligação automática pelo nome

`primavera-varios-talhoes-nome.kml`: os mesmos 5 polígonos, com nomes que se ligam sozinhos aos talhões do cadastro.

| Nome no arquivo | Resultado em Associar talhões |
|---|---|
| `T02` | Liga sozinho com o T02 (nome igual) |
| `t03` | Liga sozinho com o T03 (só muda a maiúscula, que não faz diferença) |
| `T04` | Liga sozinho com o T04 (nome igual) |
| `TH05` | Não liga: a pessoa escolhe o talhão |
| `TH06` | Não liga: a pessoa escolhe o talhão |

## `talhao-multiparte/` — talhão com várias partes

| Arquivo | O que tem |
|---|---|
| `primavera-t02-multiparte.kml` | **T02** numa linha só, com **2 partes** e uma área interna; **T03** e **T04** com um polígono cada; **TH5** com um polígono (não liga sozinho) |

T02, T03 e T04 têm os nomes do cadastro e se ligam sozinhos. Ao importar, o T02 vira um talhão só, com todas as partes.

## Como regerar

- `primavera-t02-multiparte.kml`: `node ferramentas/gerar-multiparte.js`, a partir do desenho da Primavera (`js/dados-exemplo.js`). Atenção: o script grava o 4º polígono como **T05**, e o arquivo atual tem **TH5**. Rodar o script desfaz essa mudança.
- `ferramentas/gerar-geometria.js` ainda grava os nomes e pastas antigos (`geometria/primavera-completa.*`, `primavera-nomes.*`). Ajuste o script antes de usar para regerar estas pastas.
