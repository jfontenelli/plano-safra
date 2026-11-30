// Gera geometria/fazenda_primavera/talhao-multiparte/primavera-t02-multiparte.kml: T02 com 2 partes (uma com buraco) numa linha só; T03, T04 e T05 simples
const fs = require('fs'); global.window = {};
eval(fs.readFileSync('js/dados-exemplo.js', 'utf8'));
global.DADOS = window.DADOS;
require('../js/geo.js'); const Geo = window.Geo;
const g = Geo.daFazenda('Primavera');
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const [A, B, C, D] = g.T02; // A→B comprimento em cima, D→C embaixo
const parte = (t0, t1) => [mix(A, B, t0), mix(A, B, t1), mix(D, C, t1), mix(D, C, t0)];
const p1 = parte(0, 0.42); const p2 = parte(0.52, 1);
// buraco no meio da parte 2 (sentido contrário ao contorno)
const cen = (r) => [r.reduce((s, c) => s + c[0], 0) / 4, r.reduce((s, c) => s + c[1], 0) / 4];
const c2 = cen(p2); const buraco = p2.map((c) => mix(c2, c, 0.28)).reverse();
const anel = (r) => [...r, r[0]].map(([lat, lng]) => `${lng.toFixed(7)},${lat.toFixed(7)},0`).join(' ');
const poli = (contorno, ...bs) => `<Polygon><outerBoundaryIs><LinearRing><coordinates>${anel(contorno)}</coordinates></LinearRing></outerBoundaryIs>${bs.map((b) => `<innerBoundaryIs><LinearRing><coordinates>${anel(b)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`;
const n1 = (v) => v.toFixed(1).replace('.', ',');
const marca = (nome, geom, area) => `    <Placemark>
      <name>${nome}</name>
      <ExtendedData>
        <Data name="fazenda"><value>Primavera</value></Data>
        <Data name="area_ha"><value>${n1(area)}</value></Data>
      </ExtendedData>
      ${geom}
    </Placemark>`;
const multi = [[p1], [p2, buraco]];
const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Fazenda Primavera: T02 multiparte (2 partes, uma com buraco) e T03, T04 e T05 simples</name>
${marca('T02', `<MultiGeometry>${poli(p1)}${poli(p2, buraco)}</MultiGeometry>`, Geo.areaHa(multi))}
${['T03', 'T04', 'T05'].map((t) => marca(t, poli(g[t]), Geo.areaHa(g[t]))).join('\n')}
  </Document>
</kml>
`;
fs.writeFileSync('geometria/fazenda_primavera/talhao-multiparte/primavera-t02-multiparte.kml', kml);
console.log('T02', n1(Geo.areaHa(multi)), 'ha; partes', n1(Geo.areaHa(p1)), '+', n1(Geo.areaHa(p2)), '- buraco', n1(Geo.areaHa(buraco)));
['T03', 'T04', 'T05'].forEach((t) => console.log(t, n1(Geo.areaHa(g[t])), 'ha'));
