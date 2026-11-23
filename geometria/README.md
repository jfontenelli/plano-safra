# Arquivos de geometria para testes

Arquivos KML para testar **Cadastros › Talhões › Importar geometria** na fazenda **Primavera**. No protótipo, a Primavera começa só com o **T01** com polígono; T02 a T06 ficam sem geometria.

| Arquivo | Conteúdo | Onde testar |
|---|---|---|
| `primavera-completa.kml` | 5 polígonos, **TH02 a TH06** (sem o TH01, que já está cadastrado) | Aba **Vários talhões** |
| `primavera-TH04.kml` | Só o polígono **TH04** | Aba **Um talhão** (escolha o T04) |

Os nomes no arquivo (TH02, TH03…) são diferentes dos do cadastro (T02, T03…) de propósito: os polígonos **não se ligam sozinhos** e é preciso escolher o talhão de cada um na conferência. Cada polígono traz o nome (coluna `name`) e, como dados extras, `fazenda` e `area_ha`. O desenho é o mesmo do exemplo da Primavera (`js/dados-exemplo.js`).
