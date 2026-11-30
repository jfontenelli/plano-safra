# Arquivos de geometria para testes

Arquivos para testar **Cadastros › Talhões › Importar geometria** na fazenda **Primavera**, em todos os formatos aceitos. No protótipo, a Primavera começa só com o **T01** com polígono; T02 a T06 ficam sem geometria.

## Um talhão (TH04) — aba **Um talhão** (escolha o T04)

| Arquivo | Formato |
|---|---|
| `primavera-TH04.shp` | Shapefile só com o `.shp` (sem nome nem fazenda: o `.shp` sozinho guarda só o desenho) |
| `primavera-TH04.zip` | Shapefile compactado (`.shp` + `.shx` + `.dbf` + `.prj`) |
| `primavera-TH04.kml` | KML |
| `primavera-TH04.kmz` | KMZ (KML compactado) |

## Vários talhões (TH02 a TH06, sem o TH01, que já está cadastrado) — aba **Vários talhões**

| Arquivo | Formato |
|---|---|
| `primavera-completa.zip` | Shapefile compactado (`.shp` + `.shx` + `.dbf` + `.prj`) |
| `primavera-completa-shapefile/` | Shapefile com as partes soltas, sem zip: selecione os 4 arquivos da pasta juntos (`.shp`, `.shx`, `.dbf` e `.prj`) |
| `primavera-completa.kml` | KML |
| `primavera-completa.kmz` | KMZ (KML compactado) |

Os nomes no arquivo (TH02, TH03…) são diferentes dos do cadastro (T02, T03…) de propósito: os polígonos **não se ligam sozinhos** e é preciso escolher o talhão de cada um na conferência. Cada polígono traz o nome (coluna `name`) e, como dados extras, `fazenda` e `area_ha` (no shapefile, ficam no `.dbf`). O desenho é o mesmo do exemplo da Primavera (`js/dados-exemplo.js`).

## Ligação automática pelo nome — aba **Vários talhões**

Os mesmos 5 polígonos, mas com nomes que se ligam sozinhos aos talhões do cadastro:

| Nome no arquivo | Resultado na conferência |
|---|---|
| `T02` | Liga sozinho com o T02 (nome igual) |
| `t03` | Liga sozinho com o T03 (só muda a maiúscula, que não faz diferença) |
| `T04` | Liga sozinho com o T04 (nome igual) |
| `TH05` | Não liga: a pessoa escolhe o talhão |
| `TH06` | Não liga: a pessoa escolhe o talhão |

| Arquivo | Formato |
|---|---|
| `primavera-nomes.zip` | Shapefile compactado (`.shp` + `.shx` + `.dbf` + `.prj`) |
| `primavera-nomes-shapefile/` | Shapefile com as partes soltas: selecione os 4 arquivos juntos |
| `primavera-nomes.kml` | KML |
| `primavera-nomes.kmz` | KMZ (KML compactado) |

## Como regerar

Os arquivos `.shp`, `.zip`, `.kmz` e `primavera-nomes.kml` são gerados a partir de `primavera-completa.kml` por `node ferramentas/gerar-geometria.js`. Se mudar o KML, rode o comando de novo.

## Talhão multiparte (várias partes numa linha só)

| Arquivo | O que tem |
|---|---|
| `primavera-multiparte.kml` | Fazenda **Primavera**: o **T02** numa linha só com **2 partes**, uma delas com um **buraco** (cerca de 98,6 ha = 48,0 + 54,9 − 4,3), e **T03, T04 e T05** com um polígono cada. Os nomes são iguais aos do cadastro: tudo se liga sozinho na conferência. |
| `multipartes/` | Shapefile real de cliente (talhão **PA 01**, 3 partes e 1 buraco, 288,5 ha). Fica longe das fazendas de exemplo (norte de Mato Grosso): ligue a um talhão na conferência. |

O KML de exemplo é gerado por `node ferramentas/gerar-multiparte.js` a partir do desenho da Primavera (`js/dados-exemplo.js`).
