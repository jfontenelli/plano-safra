/*
 * Gestão da Lavoura › Operações › Desvios de Recomendação (docs/telas/10-aplicacoes.md): os desvios entre o recomendado
 * e o executado, no Detalhamento por OS. Desenhada dentro da página Estoque
 * (js/telas/monitoramento-aplicacoes.js), que monta o cabeçalho e as guias.
 *
 * Registro: um produto de uma OS fechada (a OS é uma operação num talhão de um plano publicado). A dose e a área
 * executadas são simuladas (DADOS.monitoramento.desviosDose e desviosArea, em sequência); a data de fechamento vem da
 * mesma simulação das Operações. Desvio = aplicado ÷ recomendado − 1 (Dose: a dose; Quantidade: dose × área).
 * Na tela, o registro se chama "OS" ("1–10 de 101 OS").
 */
window.Telas = window.Telas || {};

window.Telas.desviosRecomendacao = (function () {
  const Cal = () => Telas.calendario;
  const MA = () => Telas.monitoramentoAplicacoes;
  const esc = Util.escapar;
  const fmt = (n, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const pct = (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt(Math.abs(d * 100), 1)}%`;
  const POR_PAGINA = [10, 25, 50];
  // Filtros (barra padronizada: js/barra-filtros.js): à mostra, Safra, Cultura, Empresa, Fazenda, Talhão,
  // Grupo de operação e Operação; no Mais filtros, Ano agrícola, Atividade produtiva e Executor (e os que não couberem na
  // linha). Sem as datas de fechamento (valem todas as OS fechadas). Os filtros-base acompanham
  // entre as páginas. Dependentes: Ano e Atividade › Safra e Cultura; Empresa › Fazenda › Talhão; Grupo › Operação
  const FILTROS = [
    ['safra', 'Safra', ['Todas', 'Nenhuma', 'selecionadas'], 92],
    ['cultura', 'Cultura', ['Todas', 'Nenhuma', 'culturas'], 104],
    ['empresa', 'Empresa', ['Todas', 'Nenhuma', 'empresas'], 124],
    ['fazenda', 'Fazenda', ['Todas', 'Nenhuma', 'fazendas'], 124],
    ['talhao', 'Talhão', ['Todos', 'Nenhum', 'talhões'], 104],
    ['grupo', 'Grupo de operação', ['Todos', 'Nenhum', 'grupos'], 136],
    ['operacao', 'Operação', ['Todas', 'Nenhuma', 'operações'], 124]
  ];
  const MAIS_FILTROS = [
    ['ano', 'Ano agrícola', ['Todos', 'Nenhum', 'anos']],
    ['executor', 'Executor', ['Todos', 'Nenhum', 'executores']]
  ];
  const DEPENDE = { safra: ['ano', 'atividade'], cultura: ['ano', 'atividade'], fazenda: ['empresa'], talhao: ['empresa', 'fazenda'], operacao: ['grupo'] };
  // O resultado da página (redesenha depois de mexer num filtro ou no Limpar filtros); ligado em aoMostrar
  let aoMudarFiltros = () => {};
  const barra = BarraFiltros.criar({
    id: 'dr',
    estado: () => est,
    campos: () => FILTROS,
    mais: () => MAIS_FILTROS,
    opcoes: (chave) => opcoes(chave, todosRegistros()),
    depende: DEPENDE,
    padrao: () => ({ talhao: 'todos', grupo: 'todos', operacao: 'todos', executor: 'todos', pagina: 1 }),
    aoMudar: () => { est.pagina = 1; aoMudarFiltros(); }
  });
  // Faixas pelo desvio com sinal, com a cor de cada uma (a mesma das etiquetas de desvio): abaixo do
  // recomendado (negativo), sem desvio (exatamente 0%, sem tolerância por enquanto; a validar com os usuários), até 10%,
  // de 10% a 20% e acima de 20%. ZERO só absorve o arredondamento da conta, não é tolerância
  const ZERO = 1e-9;
  const FAIXAS = [
    ['abaixo', 'Abaixo do recomendado', (d) => d < -ZERO],
    ['sem', 'Sem desvio', (d) => Math.abs(d) <= ZERO],
    ['ate10', 'Até 10%', (d) => d > ZERO && d <= 0.10],
    ['10a20', '10-20%', (d) => d > 0.10 && d <= 0.20],
    ['acima20', 'Acima de 20%', (d) => d > 0.20]
  ];
  const faixaDe = (d) => FAIXAS.find(([, , f]) => f(d))[0];
  let est = null;
  // Abre (e Limpar filtros volta) com os filtros-base compartilhados (ano agrícola e safra atuais, o resto em Todas) e
  // os demais em Todos/Todas
  function novoEstado() {
    const e = { talhao: 'todos', grupo: 'todos', operacao: 'todos', executor: 'todos', busca: {}, filtroAberto: null,
      buscaDet: '', pagina: 1, porPagina: 10 };
    FiltrosBase.ler(e);
    return e;
  }

  // ----- Registros -----
  const comPublicada = () => DADOS.planos.filter((p) => Versoes.publicadaComPlanejamento(p));
  const valorDe = { ano: (p) => String(Util.anoAgricola(p.safra)), atividade: (p) => p.atividade, safra: (p) => p.safra,
    cultura: (p) => p.cultura, empresa: (p) => p.empresa, fazenda: (p) => p.fazenda };
  const marcado = (chave, valor) => Cal().marcado(est, chave, valor);
  const planosFiltrados = () => comPublicada().filter((p) => Object.keys(valorDe).every((c) => marcado(c, valorDe[c](p))));
  // Planos que passam pelos filtros de que a chave depende (para as opções dela)
  const planosPara = (chave) => comPublicada().filter((p) => (DEPENDE[chave] || []).every((c) => marcado(c, valorDe[c](p))));
  const unidadeDe = (linha) => linha.unidade || (DADOS.defensivos.find((d) => d.produto === linha.produto) || {}).unidade || '';

  // Todos os registros dos planos filtrados (sem os filtros Grupo, Executor e Período, que entram em filtrados)
  // planos: os da página (os filtrados) ou, para a Previsão de Falta de Produtos, os dela
  function todosRegistros(planos = planosFiltrados()) {
    const sim = DADOS.monitoramento || {};
    const seqDose = sim.desviosDose || [0];
    const seqArea = sim.desviosArea || [0];
    const saida = [];
    let nOS = 0;
    let k = 0;
    planos.forEach((p) => {
      const v = Versoes.ultimaPublicada(p);
      const grupos = Versoes.grupos(p, v);
      const plantio = (grupos.find((g) => g.tipo === 'Sementes') || { operacoes: [] }).operacoes[0];
      if (!plantio) return;
      Util.talhoesPlano(p, v).forEach((t, iT) => {
        const base = Planos.dataPlantioTalhao(plantio, t.nome);
        if (!base) return;
        grupos.filter((g) => !['Sementes', 'Colheita'].includes(g.tipo)).forEach((g) => g.operacoes.forEach((op, iOp) => {
          const ajuste = op.talhoes && op.talhoes[t.nome];
          if (!ajuste || op.dap === null || op.dap === undefined || op.dap === '') return;
          const planejado = MA().somaDias(base, Number(op.dap));
          const { executada, fechamento, os } = MA().execucao(p, t.nome, op, g, planejado, iT, iT * 3 + iOp);
          if (!fechamento) return;
          nOS += 1;
          const numero = os ? os.numero : 14500 + nOS;
          const executor = os && os.executor ? os.executor : DADOS.executores[nOS % DADOS.executores.length];
          const dArea = seqArea[nOS % seqArea.length];
          Planos.linhasTalhao(op, ajuste).forEach((linha) => {
            const doseRec = Planos.doseTalhao(op, ajuste, linha);
            if (!doseRec) return;
            // Desvio fixo do produto no plano (DADOS.monitoramento.desviosProduto), sem avançar a sequência
            const fixo = ((sim.desviosProduto || {})[`${p.fazenda} ${p.safra}`] || {})[linha.produto];
            const dDose = fixo ?? seqDose[k % seqDose.length];
            if (fixo === undefined) k += 1;
            const doseApl = doseRec * (1 + dDose);
            const areaExec = t.area * (1 + dArea);
            saida.push({ os: `OS-${numero}`, plano: p, safra: p.safra, empresa: p.empresa, fazenda: p.fazenda, talhao: t.nome,
              grupo: g.nome, operacao: op.nome, produto: linha.produto, unidade: unidadeDe(linha), executor, executada, fechamento,
              doseRec, doseApl, qtdRec: doseRec * t.area, qtdApl: doseApl * areaExec });
          });
        }));
      });
    });
    return saida;
  }
  const desvioDe = (r) => r.doseApl / r.doseRec - 1;
  // Talhão, Grupo de operação, Operação e Executor
  const filtrados = (todos = todosRegistros()) => todos.filter((r) => marcado('talhao', `${r.fazenda}|${r.talhao}`)
    && marcado('grupo', r.grupo) && marcado('operacao', r.operacao) && marcado('executor', r.executor));

  function opcoes(chave, todos) {
    // Talhão: os dos planos das empresas e fazendas marcadas, com a fazenda junto ("Boa Vista · T01")
    if (chave === 'talhao') {
      const vistos = new Map();
      planosPara('talhao').forEach((p) => Util.talhoesPlano(p, Versoes.ultimaPublicada(p)).forEach((t) => {
        const valor = `${p.fazenda}|${t.nome}`;
        if (!vistos.has(valor)) vistos.set(valor, { valor, nome: `${p.fazenda} · ${t.nome}`, extra: Util.area(t.area) });
      }));
      return [...vistos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    }
    if (chave === 'grupo') {
      const nomes = [];
      planosFiltrados().forEach((p) => Versoes.grupos(p, Versoes.ultimaPublicada(p))
        .filter((g) => !['Sementes', 'Colheita'].includes(g.tipo))
        .forEach((g) => { if (!nomes.includes(g.nome)) nomes.push(g.nome); }));
      return nomes.map((n) => ({ valor: n, nome: n }));
    }
    // Operação: as dos grupos marcados, na ordem em que aparecem
    if (chave === 'operacao') {
      const nomes = [];
      todos.filter((r) => marcado('grupo', r.grupo)).forEach((r) => { if (!nomes.includes(r.operacao)) nomes.push(r.operacao); });
      return nomes.map((n) => ({ valor: n, nome: n }));
    }
    if (chave === 'executor') {
      const presentes = new Set(todos.map((r) => r.executor));
      return DADOS.executores.filter((x) => presentes.has(x)).map((x) => ({ valor: x, nome: x }));
    }
    const presentes = new Set(planosPara(chave).map(valorDe[chave]));
    if (chave === 'ano') return [...presentes].sort((a, b) => Number(b) - Number(a)).map((x) => ({ valor: x, nome: x }));
    if (chave === 'safra') return Util.ordenarSafras([...presentes]).map((x) => ({ valor: x, nome: x }));
    const ordem = { atividade: DADOS.atividades, cultura: DADOS.culturasPlanos, empresa: DADOS.empresas, fazenda: DADOS.fazendas }[chave];
    return ordem.filter((x) => presentes.has(x)).map((x) => ({ valor: x, nome: x }));
  }

  // ----- Desenho -----
  // cab: o cabeçalho da página (título e guias), que rola e sai da tela. Fica parada no topo só a barra: o cartão dos filtros
  function desenhar(cab = '') {
    est = est || novoEstado();
    return `
      <div class="dr-raiz">
        ${cab}
        <div class="dr-fixo">
          <section class="cartao filtros dr-filtros" aria-label="Filtrar os desvios">
            <div class="filtros dr-bf" data-dr-barra></div>
          </section>
        </div>
        <div class="pagina ma dr"><div class="dr" data-dr-corpo></div></div>
      </div>`;
  }
  // Só o Detalhamento por OS
  function corpo(regs) {
    return `
      ${!regs.length ? '<section class="cartao dr-secao"><p class="ma-construcao">Nenhuma OS fechada com esses filtros.</p></section>' : `
      ${detalhamento(regs)}`}`;
  }

  // Etiqueta do desvio, na cor da faixa, com o sinal
  const etiqueta = (d) => `<span class="dr-etiqueta dr-cor--${faixaDe(d)}">${pct(d)}</span>`;
  const dose = (n, unidade) => `${fmt(n, 2)} ${esc(unidade)}/ha`;
  const qtd = (n, unidade) => `${fmt(Math.round(n))} ${esc(unidade)}`;

  // Ordenar por coluna no Detalhamento: seta no título, 1º clique crescente, 2º decrescente.
  // Sem escolha, a ordem padrão (do maior desvio absoluto para o menor)
  const texto = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true });
  const COLUNAS_DET = {
    os: (r) => r.os, criacao: (r) => r.executada || '', fechamento: (r) => r.fechamento || '', safra: (r) => r.safra, empresa: (r) => r.empresa, fazenda: (r) => r.fazenda, talhao: (r) => r.talhao,
    operacao: (r) => r.operacao, produto: (r) => r.produto, doseRec: (r) => r.doseRec, doseApl: (r) => r.doseApl,
    desvioDose: (r) => r.doseApl / r.doseRec - 1, qtdRec: (r) => r.qtdRec, qtdApl: (r) => r.qtdApl, desvioQtd: (r) => r.qtdApl / r.qtdRec - 1
  };
  function ordenar(lista, ordem, colunas) {
    if (!ordem || !colunas[ordem.coluna]) return lista;
    const v = colunas[ordem.coluna];
    const sinal = ordem.sentido === 'asc' ? 1 : -1;
    return [...lista].sort((a, b) => {
      const x = v(a); const y = v(b);
      return sinal * (typeof x === 'number' && typeof y === 'number' ? x - y : texto(x, y));
    });
  }
  // Título da coluna com a seta (tabela: 'det')
  function titulo(tabela, id, rotulo, classe = '') {
    const ordem = est.ordemDet;
    const ativa = ordem && ordem.coluna === id;
    return `<th class="${classe}"><span class="titulo-coluna"><span>${rotulo}</span><button class="titulo-ordenar ${ativa ? 'titulo-ordenar--ativo' : ''}"
      type="button" data-dr-ordenar="${tabela}:${id}" aria-label="Ordenar por ${rotulo}">${ativa ? (ordem.sentido === 'asc' ? Icones.acima : Icones.abaixo) : Icones.ordenar}</button></span></th>`;
  }

  // Detalhamento por OS: um registro por linha, do maior desvio absoluto para o menor; busca por OS, produto ou talhão
  function linhasDetalhe(regs) {
    const q = Util.normalizar((est.buscaDet || '').trim());
    return regs.filter((r) => !q || [r.os, r.produto, r.talhao].some((x) => Util.normalizar(x).includes(q)))
      .sort((a, b) => Math.abs(desvioDe(b)) - Math.abs(desvioDe(a)) || a.os.localeCompare(b.os, 'pt-BR', { numeric: true }));
  }
  const linhasOrdenadas = (regs) => ordenar(linhasDetalhe(regs), est.ordemDet, COLUNAS_DET);
  function detalhamento(regs) {
    return `
      <section class="cartao dr-secao dr-ancora" id="dr-sec-det" aria-labelledby="dr-det-titulo" data-dr-detalhe>${tabelaDetalhe(regs)}</section>`;
  }
  function tabelaDetalhe(regs) {
    const ls = linhasOrdenadas(regs);
    const paginas = Math.max(1, Math.ceil(ls.length / est.porPagina));
    est.pagina = Math.min(Math.max(1, est.pagina), paginas);
    const pagina = ls.slice((est.pagina - 1) * est.porPagina, est.pagina * est.porPagina);
    const de = ls.length ? (est.pagina - 1) * est.porPagina + 1 : 0;
    const ate = Math.min(est.pagina * est.porPagina, ls.length);
    const dQtd = (r) => r.qtdApl / r.qtdRec - 1;
    return `
        <div class="dr-secao__topo">
          <div>
            <h3 class="dr-secao__titulo" id="dr-det-titulo">Detalhamento por OS</h3>
            <p class="dr-secao__sub">OS filtradas conforme os critérios selecionados.</p>
          </div>
          <div class="dr-det__acoes">
            <label class="dr-busca">${Icones.busca}<input type="search" class="campo__controle" data-dr-busca placeholder="Buscar OS, produto ou talhão"
              value="${esc(est.buscaDet || '')}" aria-label="Buscar OS, produto ou talhão" autocomplete="off"></label>
            <button class="botao orc-exportar" type="button" data-dr-acao="exportar" ${ls.length ? '' : 'disabled'}>${Icones.baixar} Exportar</button>
          </div>
        </div>
        <div class="tabela-rolagem"><table class="tabela dr-tabela dr-det">
          <thead><tr>${titulo('det', 'os', 'Nº OS')}${titulo('det', 'criacao', 'Data de criação')}${titulo('det', 'fechamento', 'Data de fechamento')}${titulo('det', 'safra', 'Safra')}${Util.comEmpresa() ? titulo('det', 'empresa', 'Empresa') : ''}${titulo('det', 'fazenda', 'Fazenda')}
            ${titulo('det', 'talhao', 'Talhão')}${titulo('det', 'operacao', 'Operação')}${titulo('det', 'produto', 'Produto')}
            ${titulo('det', 'doseRec', 'Dose recomendada', 'tabela__numero')}${titulo('det', 'doseApl', 'Dose aplicada', 'tabela__numero')}
            ${titulo('det', 'qtdRec', 'Quantidade recomendada', 'tabela__numero')}${titulo('det', 'qtdApl', 'Quantidade aplicada', 'tabela__numero')}${titulo('det', 'desvioQtd', 'Desvio Qtd (%)', 'dr-centro')}</tr></thead>
          <tbody>${pagina.length ? pagina.map((r) => `
            <tr title="Fechada em ${Util.data(r.fechamento)} · ${esc(r.executor)}">
              <td>${esc(r.os)}</td><td>${r.executada ? Util.data(r.executada) : '—'}</td><td>${r.fechamento ? Util.data(r.fechamento) : '—'}</td><td>${esc(r.safra)}</td>${Util.comEmpresa() ? `<td>${esc(r.empresa)}</td>` : ''}<td>${esc(r.fazenda)}</td><td>${esc(r.talhao)}</td>
              <td>${esc(r.operacao)}</td><td>${esc(r.produto)}</td>
              <td class="tabela__numero">${dose(r.doseRec, r.unidade)}</td><td class="tabela__numero">${dose(r.doseApl, r.unidade)}</td>
              <td class="tabela__numero">${qtd(r.qtdRec, r.unidade)}</td><td class="tabela__numero">${qtd(r.qtdApl, r.unidade)}</td>
              <td class="dr-centro">${etiqueta(dQtd(r))}</td></tr>`).join('')
            : `<tr><td class="tabela__vazia" colspan="${Util.comEmpresa() ? 14 : 13}">Nenhuma OS encontrada.</td></tr>`}</tbody>
        </table></div>
        <div class="orc-paginacao">
          <span class="orc-paginacao__texto dr-det__conta">${fmt(de)}–${fmt(ate)} de ${fmt(ls.length)} OS</span>
          <button class="botao-icone" type="button" data-dr-pagina="${est.pagina - 1}" ${est.pagina <= 1 ? 'disabled' : ''} aria-label="Página anterior">${Icones.anterior}</button>
          <span class="orc-paginacao__texto">Página ${est.pagina} de ${paginas}</span>
          <button class="botao-icone" type="button" data-dr-pagina="${est.pagina + 1}" ${est.pagina >= paginas ? 'disabled' : ''} aria-label="Próxima página">${Icones.proxima}</button>
          <label class="orc-paginacao__por dr-det__por">Itens por página
            <select class="campo__controle" data-dr-por-pagina>
              ${POR_PAGINA.map((n) => `<option ${n === est.porPagina ? 'selected' : ''}>${n}</option>`).join('')}
            </select></label>
        </div>`;
  }

  // Detalhamento por OS sem a coluna Desvio Dose (%): fica só o Desvio Qtd (%), na tela e no Excel
  // Exportar: o detalhamento inteiro (todas as páginas, com a busca), na ordem da tela
  function exportar(regs) {
    const linhas = [['Nº OS', 'Data de criação', 'Data de fechamento', 'Safra', 'Empresa', 'Fazenda', 'Talhão', 'Operação', 'Produto', 'Unidade', 'Dose recomendada (/ha)',
      'Dose aplicada (/ha)', 'Quantidade recomendada', 'Quantidade aplicada', 'Desvio quantidade (%)', 'Executor'],
    ...linhasOrdenadas(regs).map((r) => [r.os, r.executada ? Util.data(r.executada) : '', r.fechamento ? Util.data(r.fechamento) : '', r.safra, r.empresa, r.fazenda, r.talhao, r.operacao, r.produto, r.unidade,
      +r.doseRec.toFixed(3), +r.doseApl.toFixed(3),
      +r.qtdRec.toFixed(1), +r.qtdApl.toFixed(1), +((r.qtdApl / r.qtdRec - 1) * 100).toFixed(1), r.executor])];
    const livro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(Util.semColunaEmpresa(linhas)), 'desvios');
    XLSX.writeFile(livro, `desvios-recomendacao_${Util.hojeISO()}.xlsx`);
  }

  // ----- Eventos -----
  function aoMostrar(conteudo) {
    est = est || novoEstado();
    FiltrosBase.ler(est);
    const raiz = conteudo.querySelector('.dr-raiz');
    const caixaCorpo = raiz.querySelector('[data-dr-corpo]');
    const ctx = { estado: est };
    let regs = [];
    const redesenhar = (foco) => {
      const todos = todosRegistros();
      regs = filtrados(todos);
      caixaCorpo.innerHTML = corpo(regs);
      medirBarra();
      if (foco) raiz.querySelector(foco)?.focus();
    };
    // Altura da barra parada no topo: a seção para logo abaixo dela
    const medirBarra = () => {
      const h = raiz.querySelector('.dr-fixo').getBoundingClientRect().height;
      raiz.style.setProperty('--dr-fixo-h', `${Math.round(h)}px`);
    };
    const redesenharDetalhe = () => {
      const caixa = raiz.querySelector('[data-dr-detalhe]');
      if (caixa) caixa.innerHTML = tabelaDetalhe(regs);
    };

    aoMudarFiltros = () => redesenhar();
    barra.ligar(raiz.querySelector('[data-dr-barra]'));

    raiz.addEventListener('click', (e) => {
      // A barra de filtros cuida dos próprios cliques
      if (e.target.closest('[data-dr-barra]')) return;
      const acao = e.target.closest('[data-dr-acao]');
      if (acao) {
        if (acao.dataset.drAcao === 'exportar') exportar(regs);
        return;
      }
      // Ordenar: a mesma coluna inverte o sentido; outra começa do menor para o maior
      const ord = e.target.closest('[data-dr-ordenar]');
      if (ord) {
        const [, coluna] = ord.dataset.drOrdenar.split(':');
        est.ordemDet = { coluna, sentido: est.ordemDet && est.ordemDet.coluna === coluna && est.ordemDet.sentido === 'asc' ? 'desc' : 'asc' };
        est.pagina = 1; redesenharDetalhe();
        raiz.querySelector(`[data-dr-ordenar="${CSS.escape(ord.dataset.drOrdenar)}"]`)?.focus();
        return;
      }
      const pag = e.target.closest('[data-dr-pagina]');
      if (pag) { est.pagina = Number(pag.dataset.drPagina); redesenharDetalhe(); raiz.querySelector('[data-dr-pagina]:not([disabled])')?.focus(); return; }
      Cal().aoClicar(e, ctx, { redesenhar });
    });
    raiz.addEventListener('change', (e) => {
      if (e.target.matches('[data-dr-por-pagina]')) { est.porPagina = Number(e.target.value); est.pagina = 1; redesenharDetalhe(); raiz.querySelector('[data-dr-por-pagina]')?.focus(); return; }
    });
    // Busca: redesenha só o detalhamento e devolve o foco ao campo, com o cursor no fim
    raiz.addEventListener('input', (e) => {
      if (e.target.matches('[data-dr-busca]')) {
        est.buscaDet = e.target.value; est.pagina = 1;
        redesenharDetalhe();
        const campo = raiz.querySelector('[data-dr-busca]');
        campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length);
        return;
      }
    });
    redesenhar();
  }

  // Para a Previsão de Falta de Produtos: os registros (produto de OS fechada) dos planos dados
  return { desenhar, aoMostrar, registros: (planos) => todosRegistros(planos) };
})();
