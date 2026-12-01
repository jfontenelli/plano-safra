/*
 * Log de alterações do plano (30/11/2026, TESTE: ideia em avaliação com a usuária; se não ficar, volta ao commit anterior).
 * Várias pessoas trabalham no mesmo plano e querem ver o que a outra alterou. Painel lateral com as alterações de uma
 * versão, da mais nova para a mais antiga, agrupadas por dia: quem e quando, onde (grupo › tarefa · talhão) e o que
 * mudou (antes → depois). Filtros Usuário e Grupo; bolinha verde no que outra pessoa mudou desde a sua última visita ("Só novas" saiu).
 * Abre pelo botão "Alterações" no cabeçalho do plano e pelo ícone da linha no Histórico de versões.
 *
 * O que o usuário altera entra no log de verdade: a cada salvamento da versão em construção (Versoes.salvar), registrar
 * compara como estava com como ficou e anota a diferença em v.log. Nos planos de exemplo, o log também traz alterações
 * de EXEMPLO de três pessoas, montadas com os grupos, tarefas e talhões reais da versão.
 */
window.Alteracoes = (function () {
  const esc = Util.escapar;
  const PESSOAS = ['Maria Gonçalves', 'Carlos Menezes', 'João Pereira'];
  const iniciais = (n) => n.split(' ').map((x) => x[0]).slice(0, 2).join('');
  const DIA = 86400000;

  // Exemplo determinístico por versão (o mesmo a cada abertura)
  function exemplo(plano, v) {
    const lista = [];
    const criada = new Date(v.criadaEm || Date.now() - 10 * DIA);
    const talhoes = ((v.talhoes && v.talhoes.length ? v.talhoes : DADOS.talhoes[plano.fazenda]) || []).map((t) => t.nome || t.talhao || t);
    const ops = (v.grupos || []).flatMap((g) => g.operacoes.map((o) => ({ grupo: g.nome, tipo: g.tipo, tarefa: o.nome })));
    const publicada = v.status === 'publicada';
    const fim = publicada && v.publicadaEm ? new Date(v.publicadaEm) : new Date();
    lista.push({ quando: criada, por: v.criadaPor || PESSOAS[0], tipo: 'versao', texto: `Versão ${v.num} criada${v.origem ? ` a partir da ${v.origem}` : ''}` });
    if (ops.length && talhoes.length) {
      // Em construção: as alterações nos últimos 5 dias (hoje e ontem aparecem); publicada: entre a criação e a publicação
      const inicio = publicada ? criada : new Date(Math.max(criada.getTime(), fim.getTime() - 5 * DIA));
      const passo = Math.max((fim - inicio) / 15, 1800000);
      // Alterações que combinam com o tipo do grupo
      const lote = () => talhoes.slice(0, Math.min(6, talhoes.length));
      const POR_TIPO = {
        Sementes: [
          (t) => ({ texto: 'Variedade', antes: 'TMG 2383 IPRO', depois: 'BRS 1074 IPRO', talhoes: [t(0)] }),
          (t) => ({ texto: 'Área planejada', antes: '82,0 ha', depois: '78,5 ha', talhoes: [t(1)] }),
          (t) => ({ texto: 'Data prevista (Planejar em lote)', antes: '01/10/2026', depois: '05/10/2026', talhoes: lote() })],
        Defensivos: [
          (t) => ({ texto: 'Dose do Fox', antes: '0,4 L/ha', depois: '0,5 L/ha', talhoes: [t(0)] }),
          (t) => ({ texto: 'Produto incluído: Priori Xtra', depois: '0,3 L/ha', talhoes: [t(1)] }),
          (t) => ({ texto: 'Produto excluído: Engeo Pleno S', antes: '0,2 L/ha', talhoes: [t(2)] })],
        Fertilidade: [
          (t) => ({ texto: 'Dose do Cloreto de potássio', antes: '150 kg/ha', depois: '180 kg/ha', talhoes: [t(0)] }),
          (t) => ({ texto: 'Data prevista (Planejar em lote)', antes: '12/11/2026', depois: '15/11/2026', talhoes: lote() })],
        'Aplicação de insumos': [
          (t) => ({ texto: 'Dose do Calcário dolomítico', antes: '2,0 t/ha', depois: '2,5 t/ha', talhoes: [t(0)] })],
        'Operação de campo': [
          (t) => ({ texto: 'Data prevista', antes: '05/09/2026', depois: '08/09/2026', talhoes: [t(0)] }),
          (t) => ({ texto: 'Área', antes: '120,0 ha', depois: '98,0 ha', talhoes: [t(1)] })],
        Colheita: [
          (t) => ({ texto: 'Data prevista', antes: '20/02/2027', depois: '25/02/2027', talhoes: [t(0)] })]
      };
      const outros = [(t) => ({ texto: 'DAP', antes: '45', depois: '50', talhoes: [] })];
      for (let i = 0; i < 14; i++) {
        const o = ops[(i * 3) % ops.length];
        const t = (k) => talhoes[(i + k) % talhoes.length];
        const ms = POR_TIPO[o.tipo] || outros;
        const m = ms[(i + Math.floor(i / 3)) % ms.length](t);
        lista.push({ quando: new Date(Math.min(inicio.getTime() + passo * (i + 1) + (i % 3) * 900000, fim.getTime() - 600000)), por: PESSOAS[(i * 2 + 1) % PESSOAS.length], grupo: o.grupo, tarefa: o.tarefa, ...m });
      }
    }
    if (publicada) lista.push({ quando: fim, por: v.publicadaPor || PESSOAS[0], tipo: 'versao', texto: `Versão ${v.num} publicada (Atualizado)` });
    return lista.sort((a, b) => b.quando - a.quando);
  }

  const diaDe = (d) => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    const dif = Math.round((hoje - x) / DIA);
    return dif === 0 ? 'Hoje' : dif === 1 ? 'Ontem' : x.toLocaleDateString('pt-BR');
  };
  const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  let aberto = null;
  function fechar() {
    if (!aberto) return;
    document.removeEventListener('keydown', aberto.tecla);
    aberto.fundo.remove();
    if (aberto.foco && document.body.contains(aberto.foco)) aberto.foco.focus();
    aberto = null;
  }

  // Abre o log de uma versão (num): 30/11/2026, as alterações de todas as versões até ela (abrindo a 0.2, da 0.1 à
  // 0.2, mesmo havendo a 0.3; abrindo a última, o histórico inteiro). Cada alteração com a versão em que foi feita.
  // Filtros Usuário · Grupo · Data inicial · Data final; Expandir troca o painel lateral pela tabela na tela inteira
  function abrir(plano, num) {
    fechar();
    const versoes = plano.versoes || [];
    const ate = Math.max(0, versoes.findIndex((x) => x.num === num));
    const vAlvo = versoes[ate] || Versoes.aberta(plano);
    const todas = versoes.slice(0, ate + 1).flatMap((v, i) => {
      const real = (v.log || []).map((a) => ({ ...a, quando: new Date(a.quando) }));
      const base = plano.deExemplo ? exemplo(plano, v) : [
        { quando: new Date(v.criadaEm || Date.now()), por: v.criadaPor || DADOS.usuario.nome, tipo: 'versao',
          texto: i === 0 ? `Plano criado (versão ${v.num})` : `Versão ${v.num} criada${v.origem ? ` a partir da ${v.origem}` : ''}` },
        ...(v.status === 'publicada' && v.publicadaEm && i > 0 ? [{ quando: new Date(v.publicadaEm), por: v.publicadaPor, tipo: 'versao', texto: `Versão ${v.num} publicada (Atualizado)` }] : [])];
      if (i === 0 && plano.deExemplo) base.forEach((a) => { if (a.texto === `Versão ${v.num} criada`) a.texto = `Plano criado (versão ${v.num})`; });
      return base.concat(real).map((a) => ({ ...a, versao: v.num }));
    }).sort((a, b) => b.quando - a.quando);
    // Nova (bolinha verde): o que outra pessoa mudou nas últimas 36 horas
    const ultima = new Date(Date.now() - 1.5 * DIA);
    const nova = (a) => a.tipo !== 'versao' && a.por !== DADOS.usuario.nome && a.quando > ultima;
    const f = { pessoa: '', grupo: '', de: '', ate: '' };
    let largo = false;
    const pessoas = [...new Set(todas.map((a) => a.por))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const grupos = [...new Set(todas.map((a) => a.grupo).filter(Boolean))];
    const contexto = [`Safra ${plano.safra}`, `Fazenda ${plano.fazenda}`, `Cultura ${plano.cultura}`].join(' · ');
    const iso = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

    const fundo = document.createElement('div');
    fundo.className = 'alt-fundo';
    fundo.innerHTML = `
      <aside class="alt" role="dialog" aria-modal="true" aria-labelledby="alt-titulo">
        <header class="alt__cab">
          <div>
            <h2 class="alt__titulo" id="alt-titulo">Alterações do plano</h2>
            <p class="alt__contexto">${esc(contexto)} · ${ate > 0 ? `versões ${esc(versoes[0].num)} a ${esc(vAlvo.num)}` : `versão ${esc(vAlvo.num)}`}</p>
          </div>
          <div class="alt__cab-acoes">
            <button class="botao-icone" type="button" data-alt="largo" aria-label="Expandir" title="Expandir">${Icones.ampliar}</button>
            <button class="botao-icone" type="button" data-alt="fechar" aria-label="Fechar" title="Fechar">${Icones.fechar}</button>
          </div>
        </header>
        <div class="alt__filtros">
          <label class="campo"><span class="campo__rotulo">Usuário</span>
            <select class="campo__controle" data-alt="pessoa"><option value="">Todos</option>${pessoas.map((p) => `<option>${esc(p)}</option>`).join('')}</select></label>
          <label class="campo"><span class="campo__rotulo">Grupo</span>
            <select class="campo__controle" data-alt="grupo"><option value="">Todos</option>${grupos.map((g) => `<option>${esc(g)}</option>`).join('')}</select></label>
          <label class="campo"><span class="campo__rotulo">Data inicial</span><input class="campo__controle" type="date" data-alt="de"></label>
          <label class="campo"><span class="campo__rotulo">Data final</span><input class="campo__controle" type="date" data-alt="ate"></label>
        </div>
        <div class="alt__lista" data-alt="lista"></div>
      </aside>`;
    document.body.appendChild(fundo);
    const painel = fundo.querySelector('.alt'); const lista = fundo.querySelector('[data-alt="lista"]');

    const onde = (a) => (a.grupo ? `${esc(a.grupo)}${a.tarefa ? ` › ${esc(a.tarefa)}` : ''}` : '');
    const mudanca = (a) => `${a.antes ? `<span class="alt__antes">${esc(a.antes)}</span>` : ''}${a.antes && a.depois ? ' → ' : ''}${a.depois ? `<span class="alt__depois">${esc(a.depois)}</span>` : ''}`;
    const talhoesTxt = (a) => (a.talhoes && a.talhoes.length ? (a.talhoes.length > 1
      ? `<details class="alt__talhoes"><summary>${a.talhoes.length} talhões</summary>${a.talhoes.map(esc).join(', ')}</details>` : esc(a.talhoes[0])) : '');
    function cartoes(xs) {
      let dia = '';
      return xs.map((a) => {
        const d = diaDe(a.quando); const cab = d !== dia ? `<h3 class="alt__dia">${d}</h3>` : ''; dia = d;
        const lugar = [onde(a), a.talhoes && a.talhoes.length === 1 ? esc(a.talhoes[0]) : ''].filter(Boolean).join(' · ');
        return `${cab}
          <article class="alt__item ${a.tipo === 'versao' ? 'alt__item--versao' : ''}">
            <span class="alt__avatar" title="${esc(a.por)}">${esc(iniciais(a.por))}</span>
            <div class="alt__corpo">
              <p class="alt__quem"><strong>${esc(a.por)}</strong> <span class="alt__hora">${hora(a.quando)}</span><span class="alt__versao">v${esc(a.versao)}</span>${nova(a) ? '<span class="alt__nova" title="Nova desde a sua última visita"></span>' : ''}</p>
              ${lugar ? `<p class="alt__onde">${lugar}</p>` : ''}
              <p class="alt__texto">${esc(a.texto)}${a.antes || a.depois ? ': ' : ''}${mudanca(a)}</p>
              ${a.talhoes && a.talhoes.length > 1 ? talhoesTxt(a) : ''}
            </div>
          </article>`;
      }).join('');
    }
    function tabela(xs) {
      return `
        <table class="tabela alt__tabela">
          <thead><tr><th>Data</th><th>Hora</th><th>Versão</th><th>Usuário</th><th>Grupo › Tarefa</th><th>Talhões</th><th>Alteração</th><th>Antes</th><th>Depois</th></tr></thead>
          <tbody>${xs.map((a) => `
            <tr class="${a.tipo === 'versao' ? 'alt__linha--versao' : ''}">
              <td>${new Date(a.quando).toLocaleDateString('pt-BR')}</td><td>${hora(a.quando)}</td><td>${esc(a.versao)}</td>
              <td>${esc(a.por)}${nova(a) ? ' <span class="alt__nova" title="Nova desde a sua última visita"></span>' : ''}</td>
              <td>${onde(a) || '—'}</td><td>${talhoesTxt(a) || '—'}</td><td>${esc(a.texto)}</td>
              <td>${a.antes ? `<span class="alt__antes">${esc(a.antes)}</span>` : '—'}</td><td>${a.depois ? `<span class="alt__depois">${esc(a.depois)}</span>` : '—'}</td>
            </tr>`).join('')}</tbody>
        </table>`;
    }
    function pintar() {
      const xs = todas.filter((a) => (!f.pessoa || a.por === f.pessoa) && (!f.grupo || a.grupo === f.grupo)
        && (!f.de || iso(a.quando) >= f.de) && (!f.ate || iso(a.quando) <= f.ate));
      painel.classList.toggle('alt--largo', largo);
      const b = fundo.querySelector('[data-alt="largo"]');
      b.innerHTML = largo ? Icones.reduzir : Icones.ampliar;
      b.title = largo ? 'Recolher' : 'Expandir'; b.setAttribute('aria-label', b.title);
      lista.innerHTML = !xs.length ? '<p class="alt__vazio">Nenhuma alteração com esses filtros.</p>' : largo ? tabela(xs) : cartoes(xs);
    }
    pintar();
    fundo.addEventListener('change', (e) => {
      const c = e.target.dataset.alt;
      if (c === 'pessoa') f.pessoa = e.target.value;
      if (c === 'grupo') f.grupo = e.target.value;
      if (c === 'de') f.de = e.target.value;
      if (c === 'ate') f.ate = e.target.value;
      pintar();
    });
    fundo.addEventListener('click', (e) => {
      if (e.target === fundo || e.target.closest('[data-alt="fechar"]')) fechar();
      else if (e.target.closest('[data-alt="largo"]')) { largo = !largo; pintar(); }
    });
    const tecla = (e) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', tecla);
    aberto = { fundo, tecla, foco: document.activeElement };
    fundo.querySelector('[data-alt="fechar"]').focus();
  }

  // ----- Registro de verdade (Versoes.salvar) -----
  const num = (x, casas = 2) => (x === null || x === undefined || x === '' ? '' : Number(x).toLocaleString('pt-BR', { maximumFractionDigits: casas }));
  const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || '') ? d.slice(0, 10).split('-').reverse().join('/') : d || '');
  const porId = (xs) => Object.fromEntries((xs || []).map((x) => [x.id, x]));
  function registrar(v, antes, depois, por) {
    const novas = [];
    const add = (e) => novas.push({ quando: new Date().toISOString(), por, ...e });
    const ga = porId(antes.grupos); const gd = porId(depois.grupos);
    (depois.grupos || []).forEach((g) => { if (!ga[g.id]) add({ grupo: g.nome, texto: `Grupo incluído: ${g.nome}` }); });
    (antes.grupos || []).forEach((g) => { if (!gd[g.id]) add({ grupo: g.nome, texto: `Grupo excluído: ${g.nome}` }); });
    (depois.grupos || []).forEach((g) => {
      const g0 = ga[g.id]; if (!g0) return;
      if (g0.nome !== g.nome) add({ grupo: g.nome, texto: 'Nome do grupo', antes: g0.nome, depois: g.nome });
      const oa = porId(g0.operacoes); const od = porId(g.operacoes);
      g.operacoes.forEach((o) => { if (!oa[o.id]) add({ grupo: g.nome, tarefa: o.nome, texto: `Tarefa incluída: ${o.nome}` }); });
      g0.operacoes.forEach((o) => { if (!od[o.id]) add({ grupo: g.nome, tarefa: o.nome, texto: `Tarefa excluída: ${o.nome}` }); });
      g.operacoes.forEach((o) => {
        const o0 = oa[o.id]; if (!o0) return;
        const onde = { grupo: g.nome, tarefa: o.nome };
        if (o0.nome !== o.nome) add({ ...onde, texto: 'Nome da tarefa', antes: o0.nome, depois: o.nome });
        if ((o0.dap ?? null) !== (o.dap ?? null)) add({ ...onde, texto: 'DAP', antes: num(o0.dap), depois: num(o.dap) });
        // Produtos da recomendação (a dose padrão)
        const linhas = (op) => Object.fromEntries((op.receitas || []).flatMap((r) => r.produtos.filter((l) => l.produto).map((l) => [l.id, l])));
        const la = linhas(o0); const ld = linhas(o);
        Object.values(ld).forEach((l) => {
          const l0 = la[l.id];
          if (!l0 || !l0.produto) add({ ...onde, texto: `Produto incluído: ${l.produto}`, depois: l.dose != null ? `${num(l.dose)} ${l.unidade || ''}`.trim() : '' });
          else if (l0.produto !== l.produto) add({ ...onde, texto: 'Produto', antes: l0.produto, depois: l.produto });
          else if ((l0.dose ?? null) !== (l.dose ?? null)) add({ ...onde, texto: `Dose do ${l.produto}`, antes: `${num(l0.dose)} ${l.unidade || ''}`.trim(), depois: `${num(l.dose)} ${l.unidade || ''}`.trim() });
        });
        Object.values(la).forEach((l) => { if (!ld[l.id]) add({ ...onde, texto: `Produto excluído: ${l.produto}`, antes: l.dose != null ? `${num(l.dose)} ${l.unidade || ''}`.trim() : '' }); });
        // Talhões da tarefa e dose própria do talhão
        const ta = o0.talhoes || {}; const td = o.talhoes || {};
        Object.keys(td).forEach((t) => {
          if (!ta[t]) { add({ ...onde, talhoes: [t], texto: 'Talhão incluído na tarefa' }); return; }
          Object.entries(td[t].doses || {}).forEach(([id, d]) => {
            const d0 = (ta[t].doses || {})[id]; const l = ld[id] || la[id];
            if ((d0 ?? null) !== (d ?? null) && l) add({ ...onde, talhoes: [t], texto: `Dose do ${l.produto}`, antes: `${num(d0 ?? l.dose)} ${l.unidade || ''}`.trim(), depois: `${num(d ?? l.dose)} ${l.unidade || ''}`.trim() });
          });
          if (JSON.stringify({ ...ta[t], doses: 0 }) !== JSON.stringify({ ...td[t], doses: 0 })) {
            if (ta[t].data !== td[t].data && (ta[t].data || td[t].data)) add({ ...onde, talhoes: [t], texto: 'Data prevista', antes: dataBr(ta[t].data), depois: dataBr(td[t].data) });
            else if (ta[t].receitaId !== td[t].receitaId) add({ ...onde, talhoes: [t], texto: 'Recomendação do talhão alterada' });
          }
        });
        Object.keys(ta).forEach((t) => { if (!td[t]) add({ ...onde, talhoes: [t], texto: 'Talhão retirado da tarefa' }); });
        // Plantio: variedade, área, data e população por talhão
        const pa = o0.plantio || {}; const pd = o.plantio || {};
        const resumo = (xs) => (xs || []).map((x) => x.variedade).filter(Boolean).join(', ');
        new Set([...Object.keys(pa), ...Object.keys(pd)]).forEach((t) => {
          const a0 = pa[t] || []; const a1 = pd[t] || [];
          if (JSON.stringify(a0) === JSON.stringify(a1)) return;
          if (resumo(a0) !== resumo(a1)) { add({ ...onde, talhoes: [t], texto: 'Variedade', antes: resumo(a0), depois: resumo(a1) }); return; }
          const x0 = a0[0] || {}; const x1 = a1[0] || {};
          if (x0.data !== x1.data) add({ ...onde, talhoes: [t], texto: 'Data de plantio', antes: dataBr(x0.data), depois: dataBr(x1.data) });
          else if (x0.populacao !== x1.populacao) add({ ...onde, talhoes: [t], texto: 'População', antes: num(x0.populacao, 0), depois: num(x1.populacao, 0) });
          else if (x0.area !== x1.area) add({ ...onde, talhoes: [t], texto: 'Área da variedade', antes: num(x0.area, 1), depois: num(x1.area, 1) });
          else add({ ...onde, talhoes: [t], texto: 'Plantio do talhão alterado' });
        });
      });
    });
    // Talhões do plano e área planejada
    const nomeT = (t) => (t && typeof t === 'object' ? t.nome || t.talhao : t);
    const sa = new Set((antes.talhoes || []).map(nomeT)); const sd = new Set((depois.talhoes || []).map(nomeT));
    if (antes.talhoes && depois.talhoes) {
      [...sd].filter((t) => !sa.has(t)).forEach((t) => add({ talhoes: [t], texto: 'Talhão incluído no plano' }));
      [...sa].filter((t) => !sd.has(t)).forEach((t) => add({ talhoes: [t], texto: 'Talhão retirado do plano' }));
    }
    const aa = antes.areas || {}; const ad = depois.areas || {};
    new Set([...Object.keys(aa), ...Object.keys(ad)]).forEach((t) => {
      if ((aa[t] ?? null) !== (ad[t] ?? null)) add({ talhoes: [t], texto: 'Área planejada', antes: aa[t] != null ? `${num(aa[t], 1)} ha` : '', depois: ad[t] != null ? `${num(ad[t], 1)} ha` : '' });
    });
    if (!novas.length) return;
    // A mesma mudança em vários talhões (ex.: Planejar em lote) vira uma linha só
    const juntas = [];
    novas.forEach((e) => {
      const chave = [e.grupo, e.tarefa, e.texto, e.antes, e.depois].join('|');
      const igual = juntas.find((x) => x.chave === chave && x.talhoes && e.talhoes);
      if (igual) igual.talhoes.push(...e.talhoes); else juntas.push({ ...e, chave, talhoes: e.talhoes ? [...e.talhoes] : undefined });
    });
    v.log = (v.log || []).concat(juntas.map(({ chave, ...e }) => e));
  }

  return { abrir, fechar, registrar };
})();
