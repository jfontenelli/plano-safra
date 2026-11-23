/*
 * Gera os arquivos de exemplo da pasta geometria/ em todos os formatos aceitos pela importação
 * (shapefile .shp sozinho, shapefile em .zip, KML e KMZ), a partir de geometria/primavera-completa.kml.
 * Uso: node ferramentas/gerar-geometria.js
 */
const fs = require('fs');
const path = require('path');

const PASTA = path.join(__dirname, '..', 'geometria');
const FONTE = path.join(PASTA, 'primavera-completa.kml');
const PRJ = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';

// Lê os talhões do KML: nome, fazenda, área e anel de coordenadas [lng, lat]
function lerKml(xml) {
  return [...xml.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)].map(([, p]) => ({
    nome: /<name>(.*?)<\/name>/.exec(p)[1],
    fazenda: /<Data name="fazenda"><value>(.*?)<\/value>/.exec(p)[1],
    area: /<Data name="area_ha"><value>(.*?)<\/value>/.exec(p)[1],
    anel: /<coordinates>(.*?)<\/coordinates>/.exec(p)[1].trim().split(/\s+/).map((c) => c.split(',').slice(0, 2).map(Number)),
  }));
}

// ---------- KML ----------
function kml(talhoes, titulo) {
  const pm = talhoes.map((t) => `    <Placemark>
      <name>${t.nome}</name>
      <ExtendedData>
        <Data name="fazenda"><value>${t.fazenda}</value></Data>
        <Data name="area_ha"><value>${t.area}</value></Data>
      </ExtendedData>
      <Polygon><outerBoundaryIs><LinearRing><coordinates>${t.anel.map((c) => `${c[0]},${c[1]},0`).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>
    </Placemark>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${titulo}</name>
${pm}
  </Document>
</kml>
`;
}

// ---------- Shapefile (.shp, .shx, .dbf) ----------
const horario = (anel) => anel.reduce((s, c, i) => { const d = anel[(i + 1) % anel.length]; return s + (d[0] - c[0]) * (d[1] + c[1]); }, 0) > 0;

function shapefile(talhoes) {
  const aneis = talhoes.map((t) => {
    let a = t.anel.slice();
    if (a[0][0] !== a[a.length - 1][0] || a[0][1] !== a[a.length - 1][1]) a.push(a[0]);
    return horario(a) ? a : a.reverse(); // anel externo no sentido horário (regra do shapefile)
  });
  const caixa = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  const registros = aneis.map((a, i) => {
    const b = Buffer.alloc(8 + 44 + 4 + 16 * a.length);
    b.writeInt32BE(i + 1, 0); b.writeInt32BE((b.length - 8) / 2, 4);
    b.writeInt32LE(5, 8); caixa(a).forEach((v, k) => b.writeDoubleLE(v, 12 + 8 * k));
    b.writeInt32LE(1, 44); b.writeInt32LE(a.length, 48); b.writeInt32LE(0, 52);
    a.forEach((p, k) => { b.writeDoubleLE(p[0], 56 + 16 * k); b.writeDoubleLE(p[1], 64 + 16 * k); });
    return b;
  });
  const total = caixa(aneis.flat());
  const cabecalho = (tamBytes) => {
    const h = Buffer.alloc(100);
    h.writeInt32BE(9994, 0); h.writeInt32BE(tamBytes / 2, 24); h.writeInt32LE(1000, 28); h.writeInt32LE(5, 32);
    total.forEach((v, k) => h.writeDoubleLE(v, 36 + 8 * k));
    return h;
  };
  const shpTam = 100 + registros.reduce((s, r) => s + r.length, 0);
  const shp = Buffer.concat([cabecalho(shpTam), ...registros]);
  const shxCorpo = Buffer.alloc(8 * registros.length);
  let pos = 100;
  registros.forEach((r, i) => { shxCorpo.writeInt32BE(pos / 2, 8 * i); shxCorpo.writeInt32BE((r.length - 8) / 2, 8 * i + 4); pos += r.length; });
  const shx = Buffer.concat([cabecalho(100 + shxCorpo.length), shxCorpo]);

  const campos = [['name', 20], ['fazenda', 30], ['area_ha', 10]];
  const tamReg = 1 + campos.reduce((s, c) => s + c[1], 0);
  const cab = 32 + 32 * campos.length + 1;
  const dbf = Buffer.alloc(cab + tamReg * talhoes.length + 1, 0);
  dbf[0] = 0x03; dbf[1] = 126; dbf[2] = 11; dbf[3] = 23;
  dbf.writeUInt32LE(talhoes.length, 4); dbf.writeUInt16LE(cab, 8); dbf.writeUInt16LE(tamReg, 10);
  campos.forEach(([n, t], k) => { dbf.write(n, 32 + 32 * k, 'ascii'); dbf[32 + 32 * k + 11] = 'C'.charCodeAt(0); dbf[32 + 32 * k + 16] = t; });
  dbf[cab - 1] = 0x0d;
  talhoes.forEach((t, i) => {
    let o = cab + i * tamReg; dbf[o++] = 0x20;
    [t.nome, t.fazenda, t.area].forEach((v, k) => { dbf.write(String(v).padEnd(campos[k][1]), o, 'latin1'); o += campos[k][1]; });
  });
  dbf[dbf.length - 1] = 0x1a;
  return { shp, shx, dbf };
}

// ---------- ZIP (sem compressão) ----------
const TAB = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = TAB[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(arquivos) {
  const locais = []; const centrais = []; let pos = 0;
  for (const [nome, dados] of Object.entries(arquivos)) {
    const n = Buffer.from(nome, 'utf8'); const crc = crc32(dados);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(0, 8);
    l.writeUInt16LE(0, 10); l.writeUInt16LE(0x5b00, 12); l.writeUInt32LE(crc, 14);
    l.writeUInt32LE(dados.length, 18); l.writeUInt32LE(dados.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(0, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0x5b00, 14); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(dados.length, 20); c.writeUInt32LE(dados.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locais.push(l, n, dados); centrais.push(c, n);
    pos += 30 + n.length + dados.length;
  }
  const central = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(centrais.length / 2, 8); fim.writeUInt16LE(centrais.length / 2, 10);
  fim.writeUInt32LE(central.length, 12); fim.writeUInt32LE(pos, 16);
  return Buffer.concat([...locais, central, fim]);
}

// ---------- Gerar ----------
const todos = lerKml(fs.readFileSync(FONTE, 'utf8'));
const um = todos.filter((t) => t.nome === 'TH04');
const grava = (nome, dados) => { fs.writeFileSync(path.join(PASTA, nome), dados); console.log('Gerado: geometria/' + nome); };
const shpZip = (base, ts) => { const s = shapefile(ts); return zip({ [`${base}.shp`]: s.shp, [`${base}.shx`]: s.shx, [`${base}.dbf`]: s.dbf, [`${base}.prj`]: Buffer.from(PRJ) }); };

// Um talhão (TH04)
grava('primavera-TH04.shp', shapefile(um).shp);
grava('primavera-TH04.kmz', zip({ 'doc.kml': Buffer.from(kml(um, 'Fazenda Primavera: talhão TH04')) }));
grava('primavera-TH04.zip', shpZip('primavera-TH04', um));

// Vários talhões (TH02 a TH06)
grava('primavera-completa.kmz', zip({ 'doc.kml': Buffer.from(kml(todos, 'Fazenda Primavera: talhões TH02 a TH06')) }));
grava('primavera-completa.zip', shpZip('primavera-completa', todos));

// Vários talhões: as partes do shapefile soltas, sem zip, numa pasta própria
fs.mkdirSync(path.join(PASTA, 'primavera-completa-shapefile'), { recursive: true });
const soltos = shapefile(todos);
['shp', 'shx', 'dbf'].forEach((e) => grava(`primavera-completa-shapefile/primavera-completa.${e}`, soltos[e]));
grava('primavera-completa-shapefile/primavera-completa.prj', PRJ);

// Ligação automática pelo nome: T02 e T04 iguais ao cadastro, t03 em minúscula (também liga),
// TH05 e TH06 diferentes (a pessoa escolhe o talhão)
const NOVOS = { TH02: 'T02', TH03: 't03', TH04: 'T04', TH05: 'TH05', TH06: 'TH06' };
const nomes = todos.map((t) => ({ ...t, nome: NOVOS[t.nome] }));
const tituloNomes = 'Fazenda Primavera: talhões T02, t03, T04, TH05 e TH06';
grava('primavera-nomes.kml', kml(nomes, tituloNomes));
grava('primavera-nomes.kmz', zip({ 'doc.kml': Buffer.from(kml(nomes, tituloNomes)) }));
grava('primavera-nomes.zip', shpZip('primavera-nomes', nomes));
fs.mkdirSync(path.join(PASTA, 'primavera-nomes-shapefile'), { recursive: true });
const soltosNomes = shapefile(nomes);
['shp', 'shx', 'dbf'].forEach((e) => grava(`primavera-nomes-shapefile/primavera-nomes.${e}`, soltosNomes[e]));
grava('primavera-nomes-shapefile/primavera-nomes.prj', PRJ);
