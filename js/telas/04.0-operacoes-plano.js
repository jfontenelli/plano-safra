/*
 * Tela 04.0 — Validação do Plano de Safra (aba Validação; docs/telas/04.0-operacoes.md)
 * Última aba do plano: as pendências do planejamento, um bloco por grupo de tarefa (os grupos do Planejamento, na
 * mesma ordem). Três pendências por tarefa (sem planejamento, planejamento incompleto, DAP não informado), com Planejar
 * (abre o Planejamento no lugar dela) ou Não planejar. A não planejada fica em cinza, com Voltar. "Ações em lote" no
 * Resumo da validação e em cada grupo. As alterações do Editar talhões não passam por aqui (17/12/2026).
 * As pendências são calculadas a partir do plano, a cada desenho; nada é guardado além das tratadas (ignoradas).
 * Desenhada dentro da Tela 04 (mesmo cabeçalho do plano); a Tela 04 repassa os cliques para cá.
 */
window.Telas = window.Telas || {};

window.Telas.validacao = (function () {
  const esc = Util.escapar;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // Ícone de cada tipo de grupo, num quadrado com a cor do tipo. 17/12/2026: só três ícones, pelo tipo do grupo de
  // tarefa (Plantio, Aplicação de insumos e Operação de campo); Fertilidade e Defensivos usam o da Aplicação de insumos
  const TRATOR = '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="16.5" r="3"/><circle cx="18" cy="17.5" r="2"/><path d="M4.5 14V8h6.5l2 6"/><path d="M10 16.5h6M13 14h6.5l.5 1.5"/><path d="M15.5 14V9.5h3M7 8V5"/></svg>';
  const ICONE_TIPO = {
    'Sementes': ['sementes', '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="6" ry="8" transform="rotate(30 12 12)"/></svg>'],
    'Aplicação de insumos': ['insumos', '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13c3-2 6-2 9 0s6 2 9 0v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M8 6.5v.1M12 4v.1M16 7v.1"/></svg>'],
    'Operação de campo': ['campo', TRATOR]
  };
  const iconeGrupo = (g) => ICONE_TIPO[['Fertilidade', 'Defensivos'].includes(g.tipo) ? 'Aplicação de insumos' : g.tipo] || ['outro', Icones.lista];
  // O que revisar em cada tipo de grupo (a linha embaixo do nome): sem insumo, Plantio e com insumos
  const COM_INSUMOS = 'Revise tarefas, DAP, produtos, dose, área e talhões.';
  const DICA_TIPO = {
    'Operação de campo': 'Revise tarefas, DAP, área e talhões.',
    'Sementes': 'Revise variedade, data de plantio, população de plantas e talhões.',
    'Aplicação de insumos': COM_INSUMOS,
    'Fertilidade': COM_INSUMOS,
    'Defensivos': COM_INSUMOS
  };

  // ----- Pendências -----
  // 17/12/2026: três pendências (Sem planejamento · Planejamento incompleto · Sem DAP), pelo que cada tipo informa:
  // Plantio: variedade, data de plantio e população (a área de plantio é preenchida sozinha); Operação de campo:
  // só a área da operação; Aplicação de insumos (e Defensivo e Fertilidade): só a dose de cada produto.
  // Talhão planejado: no Plantio, com variedade; na Operação de campo, com área da operação maior que zero; nos
  // grupos com insumos, com dose em pelo menos um produto
  const produtosDoTalhao = (op, ajuste) => Planos.linhasTalhao(op, ajuste).filter((l) => l.produto);
  const vazio = (v) => v === null || v === undefined || v === '';
  const comDose = (op, ajuste) => produtosDoTalhao(op, ajuste).filter((l) => !vazio(Planos.doseTalhao(op, ajuste, l)));
  function recebe(g, op, t) {
    if (g.tipo === 'Sementes') return Planos.temVariedadePlantio(op, t.nome);
    const ajuste = op.talhoes[t.nome];
    if (!ajuste) return false;
    if (g.tipo === 'Operação de campo') return Number(ajuste.pct ?? 100) > 0;
    return comDose(op, ajuste).length > 0;
  }
  // Planejamento incompleto (talhão planejado com informação obrigatória faltando): no Plantio, variedade sem data de
  // plantio ou sem população; nos grupos com insumos, produto sem dose; na Operação de campo, não acontece
  function incompleto(g, op, t) {
    if (g.tipo === 'Sementes') {
      return Planos.linhasPlantio(op, t.nome).filter((l) => l.variedade).some((l) => !l.data || vazio(l.populacao));
    }
    if (g.tipo === 'Operação de campo') return false;
    const ajuste = op.talhoes[t.nome];
    return comDose(op, ajuste).length < produtosDoTalhao(op, ajuste).length;
  }

  const semDap = (op) => op.dap === null || op.dap === undefined || op.dap === '';
  const operacoesEmOrdem = (g) => [...g.operacoes].sort((a, b) => (semDap(a) ? 1e9 : a.dap) - (semDap(b) ? 1e9 : b.dap));

  // Grupos da Validação: os do Planejamento (sem a Colheita, que vem do plantio)
  const gruposValidacao = (plano) => plano.grupos.filter((g) => g.tipo !== 'Colheita' && !g.semGrupo);

  // Pendências de um grupo, por operação: { chave, nome, texto, corrigir: { op, naoPlanejados } }
  function pendenciasDoGrupo(g, ctx) {
    const talhoes = ctx.talhoesFazenda;
    const total = talhoes.length;
    const versao = ctx.plano.versaoAberta;
    const lista = [];
    const ops = operacoesEmOrdem(g);
    // Uma linha por pendência: "Calagem: 5 de 10 talhões sem planejamento". A medida conta sempre os talhões com o
    // problema; vale igual para a versão em construção e a publicada
    const medida = (k, problema) => `${k} de ${plural(total, 'talhão', 'talhões')} ${problema}.`;
    ops.forEach((op) => {
      const n = talhoes.filter((t) => recebe(g, op, t)).length;
      // 1. Operação sem talhões planejados: "Gessagem: 10 de 10 talhões sem planejamento"
      if (!n) {
        lista.push({ chave: `${versao}|sem-planejamento|${op.id}`, nome: op.nome, texto: medida(total, 'sem planejamento'), corrigir: { op } });
      // 2. A operação está em alguns talhões, não em todos: "Calagem: 5 de 10 talhões sem planejamento"
      } else if (n < total) {
        lista.push({ chave: `${versao}|sem-planejamento|${op.id}`, nome: op.nome, texto: medida(total - n, 'sem planejamento'),
          corrigir: { op, naoPlanejados: true } });
      }
      // 3. Planejamento incompleto: "Calagem: 2 de 10 talhões com planejamento incompleto"
      const k = talhoes.filter((t) => recebe(g, op, t) && incompleto(g, op, t)).length;
      if (k) lista.push({ chave: `${versao}|incompleto|${op.id}`, nome: op.nome, texto: medida(k, 'com planejamento incompleto'), corrigir: { op } });
      // 4. Tarefa sem DAP, com pelo menos um talhão planejado (o DAP é da operação; no Plantio é sempre 0)
      if (n && semDap(op) && g.tipo !== 'Sementes') {
        lista.push({ chave: `${versao}|sem-dap|${op.id}`, nome: op.nome, texto: 'DAP da tarefa não informado.', corrigir: { op } });
      }
    });
    return lista.map((p) => { const t = tratada(ctx, p.chave); return { ...p, ignorada: !!t, herdada: t === 'origem' }; });
  }

  // 16/12/2026: a nova versão segue com as pendências tratadas na versão de origem (Não planejada e Aprovada),
  // enquanto o mesmo problema existir. Procura a marcação na versão aberta e, sem ela, na origem, e assim por diante;
  // Voltar na versão aberta reabre a pendência só nela (reabertas). Devolve 'atual' (tratada nesta versão), 'origem'
  // (tratada numa versão anterior) ou false. 17/12/2026 (comentário 23 do Word 8): só a tratada na versão atual tem Voltar.
  function tratada(ctx, chave) {
    const resto = chave.slice(chave.indexOf('|'));
    let v = Versoes.buscar(ctx.plano, ctx.plano.versaoAberta);
    const vistas = new Set();
    while (v && !vistas.has(v.num)) {
      vistas.add(v.num);
      const k = v.num + resto;
      if (ctx.estado.reabertas.has(k)) return false;
      if (ctx.estado.ignoradas.has(k)) return v.num === ctx.plano.versaoAberta ? 'atual' : 'origem';
      v = v.origem ? Versoes.buscar(ctx.plano, v.origem) : null;
    }
    return false;
  }

  // Para a confirmação de Publicar versão: quantas pendências não tratadas (nem corrigidas, nem ignoradas)
  function naoTratadas(ctx) {
    estadoPadrao(ctx);
    return { total: gruposValidacao(ctx.plano).reduce((s, g) => s + pendenciasDoGrupo(g, ctx).filter((p) => !p.ignorada).length, 0) };
  }

  function estadoPadrao(ctx) {
    ctx.estado.abertos = ctx.estado.abertos || new Set();
    ctx.estado.ignoradas = ctx.estado.ignoradas || new Set();
    ctx.estado.reabertas = ctx.estado.reabertas || new Set();
  }

  // ----- Desenho -----
  function desenhar(ctx) {
    estadoPadrao(ctx);
    const grupos = gruposValidacao(ctx.plano).map((g) => ({ g, pend: pendenciasDoGrupo(g, ctx) }));
    const todas = grupos.flatMap((x) => x.pend);
    const pendentes = todas.filter((p) => !p.ignorada).length;
    // Ocupa a largura toda da área. Embaixo do título, o cartão "Resumo da validação": só o selo das pendências não
    // tratadas, que diminui conforme o usuário trata; sem nenhuma, "Sem pendências" (17/12/2026, comentários 24 a 26
    // do Word 8); à direita, "Ações em lote" (todos os grupos)
    return `
      <section class="validacao">
        <h2 class="validacao__titulo">Validação do Plano de Safra</h2>
        <p class="validacao__sub">Revise as pendências de planejamento antes de atualizar o plano de safra.</p>
        <div class="val-resumo">
          <span class="val-resumo__icone" aria-hidden="true">${Icones.prancheta}</span>
          <h3 class="val-resumo__titulo">Resumo da validação</h3>
          ${pendentes ? `<span class="val-selo val-selo--pendente val-selo--grande">${plural(pendentes, 'pendência', 'pendências')}</span>`
            : `<span class="val-selo val-selo--ok val-selo--grande">${Icones.certo} Sem pendências</span>`}
          ${ctx.somenteLeitura ? '' : menuLote(todas, 'todas', ctx)}
        </div>
        ${grupos.length ? `<div class="validacao__grupos">${grupos.map((x) => blocoGrupo(x, ctx)).join('')}</div>`
          : '<p class="validacao__vazio">Nenhum grupo de tarefa no plano.</p>'}
      </section>`;
  }

  // Contagem do grupo: só as pendências não tratadas ("2 pendências"), que diminuem conforme o usuário trata;
  // sem nenhuma, "Sem pendências" (17/12/2026, comentário 30 do Word 8)
  function contagem(pend) {
    const pendentes = pend.filter((p) => !p.ignorada).length;
    if (!pendentes) return `<span class="val-selo val-selo--ok">${Icones.certo} Sem pendências</span>`;
    return `<span class="val-selo val-selo--pendente"><span class="val-alerta" aria-hidden="true">!</span>${plural(pendentes, 'pendência', 'pendências')}</span>`;
  }

  // "Ações em lote ▾" (17/12/2026, comentário 32 do Word 8): Todas · Não planejar tarefas pendentes · Aprovar alterações
  // da área dos talhões · Aprovar exclusão dos talhões, cada uma com a quantidade embaixo; só as opções com o que fazer
  // ("Todas" quando há mais de uma); sem nenhuma, o botão não aparece. O mesmo menu no Resumo e no grupo aberto.
  // 17/12/2026: cada opção tem a caixa de marcar ao lado do nome (uma, duas ou todas); "Aplicar" faz as marcadas.
  // Com uma opção só, sem caixa e sem "Aplicar": o clique na opção já faz a ação.
  // 17/12/2026: as alterações do Editar talhões saem da Validação (o aviso fica no próprio Editar talhões); as opções de
  // área e de exclusão ficam no código, mas sem pendência a que se apliquem não aparecem
  const FILTRO_LOTE = { naoPlanejar: (p) => !p.alteracao, area: (p) => p.alteracao && !p.excluido, exclusao: (p) => p.excluido };
  function menuLote(pend, onde, ctx) {
    const abertas = pend.filter((p) => !p.ignorada);
    const naoPlanejar = abertas.filter((p) => !p.alteracao).length;
    const area = abertas.filter((p) => p.alteracao && !p.excluido).length;
    const exclusao = abertas.filter((p) => p.excluido).length;
    const tipos = [naoPlanejar, area, exclusao].filter(Boolean).length;
    if (!tipos) return '';
    const aberto = ctx.estado.lote === onde;
    const sel = ctx.estado.loteSel || new Set();
    const disponiveis = Object.keys(FILTRO_LOTE).filter((k) => ({ naoPlanejar, area, exclusao })[k]);
    const todasMarcadas = disponiveis.every((k) => sel.has(k));
    const unica = (tipo, titulo, n) => `
      <button class="menu-contexto__item val-lote__item" type="button" role="menuitem" data-acao="val-lote-unica" data-tipo="${tipo}" data-onde="${onde}">
        <span class="val-lote__textos"><span class="val-lote__titulo">${titulo}</span><span class="val-lote__sub">${plural(n, 'tarefa', 'tarefas')}</span></span>
      </button>`;
    const TITULOS = { naoPlanejar: 'Não planejar tarefas pendentes', area: 'Aprovar alterações da área dos talhões', exclusao: 'Aprovar exclusão dos talhões' };
    const item = (tipo, titulo, n, marcado) => `
      <button class="menu-contexto__item val-lote__item" type="button" role="menuitemcheckbox" aria-checked="${marcado}"
              data-acao="val-lote-marcar" data-tipo="${tipo}" data-onde="${onde}">
        <input type="checkbox" tabindex="-1" aria-hidden="true" ${marcado ? 'checked' : ''}>
        <span class="val-lote__textos"><span class="val-lote__titulo">${titulo}</span><span class="val-lote__sub">${plural(n, 'tarefa', 'tarefas')}</span></span>
      </button>`;
    return `
      <span class="val-lote">
        <button class="botao botao--secundario" type="button" data-acao="val-lote" data-onde="${onde}" aria-haspopup="menu"
                aria-expanded="${aberto}">Ações em lote ${aberto ? Icones.acima : Icones.abaixo}</button>
        ${aberto ? `
          <div class="val-lote__menu" role="menu" aria-label="Ações em lote">
            ${tipos === 1 ? unica(disponiveis[0], TITULOS[disponiveis[0]], ({ naoPlanejar, area, exclusao })[disponiveis[0]]) : `
            ${tipos > 1 ? item('todas', 'Todas', abertas.length, todasMarcadas) : ''}
            ${naoPlanejar ? item('naoPlanejar', 'Não planejar tarefas pendentes', naoPlanejar, sel.has('naoPlanejar')) : ''}
            ${area ? item('area', 'Aprovar alterações da área dos talhões', area, sel.has('area')) : ''}
            ${exclusao ? item('exclusao', 'Aprovar exclusão dos talhões', exclusao, sel.has('exclusao')) : ''}
            <div class="val-lote__rodape">
              <button class="botao botao--primario botao--p" type="button" data-acao="val-lote-aplicar" data-onde="${onde}"
                      ${disponiveis.some((k) => sel.has(k)) ? '' : 'disabled'}>Aplicar</button>
            </div>`}
          </div>` : ''}
      </span>`;
  }

  function blocoGrupo({ g, pend }, ctx) {
    const aberto = ctx.estado.abertos.has(g.id);
    const [classe, icone] = iconeGrupo(g);
    const pendentes = pend.filter((p) => !p.ignorada).length;
    return `
      <div class="val-grupo ${aberto ? 'val-grupo--aberto' : ''}">
        <!-- A linha inteira abre e fecha o grupo (os botões dentro dela fazem só a ação deles) -->
        <div class="val-grupo__cab" data-acao="val-abrir" data-grupo="${g.id}">
          <button class="val-grupo__abrir" type="button" data-acao="val-abrir" data-grupo="${g.id}" aria-expanded="${aberto}">
            <span class="val-grupo__seta" aria-hidden="true">${aberto ? Icones.abaixo : Icones.proxima}</span>
            <span class="val-grupo__icone val-grupo__icone--${classe}" aria-hidden="true">${icone}</span>
            <span class="val-grupo__textos">
              <span class="val-grupo__nome">${esc(g.nome)}</span>
              ${DICA_TIPO[g.tipo] ? `<span class="val-grupo__dica">${DICA_TIPO[g.tipo]}</span>` : ''}
            </span>
          </button>
          <span class="val-grupo__contagem">${contagem(pend)}</span>
          ${aberto && pendentes && !ctx.somenteLeitura ? menuLote(pend, g.id, ctx) : ''}
          <span class="val-grupo__seta-fim" aria-hidden="true">${Icones.proxima}</span>
        </div>
        ${!aberto ? '' : pend.length ? `<ul class="val-lista">${pend.map((p) => itemPendencia(p, ctx)).join('')}</ul>` : `
          <p class="val-grupo__vazio">${Icones.certo} Nenhuma pendência identificada neste grupo.</p>`}
      </div>`;
  }

  function itemPendencia(p, ctx) {
    const alvo = `data-op="${p.corrigir.op.id}"${p.corrigir.naoPlanejados ? ' data-nao-planejados="1"' : ''}`;
    const acoes = ctx.somenteLeitura
      ? `<button class="botao botao--secundario botao--p" type="button" data-acao="val-corrigir" ${alvo}>Ver no Planejamento</button>`
      : p.ignorada
        ? p.herdada ? '' : `<button class="botao botao--secundario botao--p" type="button" data-acao="val-voltar" data-chave="${esc(p.chave)}">${Icones.desfazer} Voltar</button>`
        : p.alteracao
          ? `<button class="botao botao--secundario botao--p" type="button" data-acao="val-ignorar" data-chave="${esc(p.chave)}">Aprovar</button>
             <button class="botao botao--secundario botao--p" type="button" data-acao="${p.excluido ? 'val-desfazer-exclusao' : 'val-desfazer-area'}" data-talhao="${esc(p.alteracao)}">Desfazer</button>`
          : `<button class="botao botao--secundario botao--p" type="button" data-acao="val-corrigir" ${alvo}>Planejar</button>
             <button class="botao botao--secundario botao--p" type="button" data-acao="val-ignorar" data-chave="${esc(p.chave)}">Não planejar</button>`;
    return `
      <li class="val-item ${p.ignorada ? 'val-item--ignorada' : ''}">
        <span class="val-item__icone" aria-hidden="true">${p.ignorada ? Icones.olhoFechado : '<span class="val-alerta val-alerta--grande">!</span>'}</span>
        <div class="val-item__texto">
          <p class="val-item__nome">${esc(p.nome)}</p>
          <p class="val-item__titulo">${esc(p.texto)}</p>
        </div>
        ${p.ignorada ? `<span class="val-selo val-selo--ignorada">${p.alteracao ? 'Aprovada' : 'Não planejada'}</span>` : '<span></span>'}
        <div class="val-item__acoes">${acoes}</div>
      </li>`;
  }

  // ----- Cliques (repassados pela Tela 04). Devolve true quando o clique era daqui. -----
  function aoClicar(e, ctx, acoes) {
    const alvo = e.target.closest('[data-acao^="val-"]');
    estadoPadrao(ctx);
    // Clique fora do menu "Ações em lote" aberto: fecha (e o clique segue o seu caminho)
    if (ctx.estado.lote && (!alvo || !alvo.dataset.acao.startsWith('val-lote'))) {
      ctx.estado.lote = null;
      if (!alvo) { acoes.redesenhar(); return false; }
    }
    if (!alvo) return false;
    const { abertos, ignoradas, reabertas } = ctx.estado;
    const doGrupo = (id) => gruposValidacao(ctx.plano).find((g) => g.id === id);
    switch (alvo.dataset.acao) {
      case 'val-abrir': {
        const id = alvo.dataset.grupo;
        if (abertos.has(id)) abertos.delete(id); else abertos.add(id);
        acoes.redesenhar(`[data-acao="val-abrir"][data-grupo="${id}"]`);
        break;
      }
      case 'val-ignorar':
        ignoradas.add(alvo.dataset.chave); reabertas.delete(alvo.dataset.chave);
        acoes.redesenhar(`[data-acao="val-desfazer"][data-chave="${CSS.escape(alvo.dataset.chave)}"]`);
        break;
      // Voltar: a não planejada ou aprovada volta a pendente
      case 'val-voltar':
        ignoradas.delete(alvo.dataset.chave); reabertas.add(alvo.dataset.chave);
        acoes.redesenhar(`[data-acao="val-ignorar"][data-chave="${CSS.escape(alvo.dataset.chave)}"]`);
        break;
      // Desfazer a alteração: a área do talhão volta a ser a de antes do Editar talhões (com o plantio e as tarefas
      case 'val-lote': {
        const onde = alvo.dataset.onde;
        ctx.estado.lote = ctx.estado.lote === onde ? null : onde;
        ctx.estado.loteSel = new Set();
        acoes.redesenhar(`[data-acao="val-lote"][data-onde="${CSS.escape(onde)}"]`);
        break;
      }
      // Caixa de marcar: "Todas" marca ou desmarca todas as opções do menu; as outras, uma a uma
      case 'val-lote-marcar': {
        const onde = alvo.dataset.onde;
        const grupos = onde === 'todas' ? gruposValidacao(ctx.plano) : [doGrupo(onde)].filter(Boolean);
        const abertas = grupos.flatMap((g) => pendenciasDoGrupo(g, ctx)).filter((p) => !p.ignorada);
        const disponiveis = Object.keys(FILTRO_LOTE).filter((k) => abertas.some(FILTRO_LOTE[k]));
        const sel = new Set(ctx.estado.loteSel || []);
        const t = alvo.dataset.tipo;
        if (t === 'todas') { if (disponiveis.every((k) => sel.has(k))) sel.clear(); else disponiveis.forEach((k) => sel.add(k)); }
        else if (sel.has(t)) sel.delete(t); else sel.add(t);
        ctx.estado.loteSel = sel;
        acoes.redesenhar(`[data-acao="val-lote-marcar"][data-tipo="${t}"][data-onde="${CSS.escape(onde)}"]`);
        break;
      }
      // Aplicar: trata as pendências não tratadas das opções marcadas (com uma opção só, o clique nela)
      case 'val-lote-unica':
      case 'val-lote-aplicar': {
        const onde = alvo.dataset.onde;
        const grupos = onde === 'todas' ? gruposValidacao(ctx.plano) : [doGrupo(onde)].filter(Boolean);
        const sel = alvo.dataset.acao === 'val-lote-unica' ? [alvo.dataset.tipo] : [...(ctx.estado.loteSel || [])];
        const tipo = (p) => sel.some((k) => FILTRO_LOTE[k](p));
        ctx.estado.loteSel = new Set();
        grupos.forEach((g) => pendenciasDoGrupo(g, ctx).filter(tipo).filter((p) => !p.ignorada).forEach((p) => { ignoradas.add(p.chave); reabertas.delete(p.chave); }));
        ctx.estado.lote = null;
        acoes.redesenhar(onde === 'todas' ? null : `[data-acao="val-abrir"][data-grupo="${CSS.escape(onde)}"]`);
        break;
      }
      case 'val-corrigir':
        acoes.abrirOperacao(alvo.dataset.op, { naoPlanejados: !!alvo.dataset.naoPlanejados });
        break;
      default: return false;
    }
    return true;
  }

  return { desenhar, aoClicar, naoTratadas };
})();
