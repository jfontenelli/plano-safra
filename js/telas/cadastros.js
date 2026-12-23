/*
 * Menu Cadastros (construído em plano-safra-versionamento/plano-safra-cadastro.html; trazido).
 * Itens do menu: Geometria dos talhões · Safras · Culturas e variedades · Operações. A guia Produtos ficou de fora.
 * Regras (o que vem do ERP Compass não se cria nem se edita aqui):
 *  - Geometria dos talhões: o nome e a área dos talhões vêm do ERP Compass (só
 *    consulta). Aqui só se preenche o polígono de cada talhão; a fazenda não tem geometria.
 *    Filtros Empresa · Filial · Aglomerado (os níveis do ERP: Empresa › Filial › Aglomerado › Fazenda › Talhão) ·
 *    Fazenda (uma por vez) · Talhão. O polígono se desenha no mapa, se edita (arrastar, criar e remover cantos;
 *    Salvar · Cancelar · Excluir polígono), se exclui e se importa (SHP, KML, KMZ; sem GeoJSON), também por cima de um
 *    que já existe. O desenho e a edição usam o Leaflet-Geoman (CDN).
 *  - Safras: só consulta (sem a coluna Planos).
 *  - Operações (grupo de operação › operação): vêm do ERP Compass; só o DAP padrão se altera aqui (sem Fenologia, Prazo
 *    de conclusão e lixeiras: não se cria nem se exclui operação).
 *  - Culturas e variedades: vêm do ERP Compass (só consulta: sem Nova cultura, Editar cultura e inserir variedade); sem
 *    a guia Fenologia; variedades só com Variedade · Ciclo (dias).
 * O que a pessoa muda fica só na memória do navegador.
 */
window.Telas = window.Telas || {};

window.Telas.cadastros = (function () {
  const esc = (t) => Util.escapar(t ?? '');
  const n1 = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }));
  const SATELITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  // Páginas do grupo Cadastros no menu: [chave, título, subtítulo]; ordem do menu
  const GUIAS = [
    ['safras', 'Safras', 'Consulte as safras cadastradas no ERP Compass.'],
    ['talhoes', 'Mapa de talhões', 'Visualize os talhões do ERP Compass por fazenda e desenhe, importe ou edite seus limites no mapa.'],
    ['culturas', 'Culturas', 'Consulte as informações das culturas cadastradas no ERP Compass.'] // guias Variedades · Ciclos · Tarefas · Pragas e doenças
  ];
  // Nome de cada página no menu: a trilha acima do título usa o nome idêntico ao do menu
  const NOME_MENU = { safras: 'Safras', talhoes: 'Talhões', culturas: 'Culturas' };
  const ERP = 'ERP Compass';
  // Exemplo: na São José, alguns talhões começam sem polígono, para mostrar o preenchimento
  // na Primavera, só o T01 começa com polígono (arquivos de exemplo em geometria/)
  const SEM_GEOMETRIA = { 'São José': ['T04', 'T07', 'T10', 'T12'], 'Primavera': ['T02', 'T03', 'T04', 'T05', 'T06'] };

  // Talhões abre na primeira empresa em ordem alfabética e, nela, na primeira fazenda em ordem alfabética (com a Filial e o
  // Aglomerado dela); Limpar filtros volta para ela
  const empresaInicial = () => [...DADOS.empresas].sort((x, y) => x.localeCompare(y, 'pt-BR'))[0] || '';
  const ui = { guia: 'safras', fazenda: null, talhao: null, selecionados: new Set(), filtroGeo: 'todos', listaRecolhida: false, culturasRecolhida: false, opsRecolhida: false, busca: '', buscaPonto: null, semAviso: new Set(), cultura: null /* abre na primeira cultura em ordem alfabética (preparar); vale para todas as guias de Culturas */, safraCiclo: null, guiaCultura: 'variedades', filtroCiclo: { variedade: 'todos', regiao: 'todos' },
    filtro: { empresa: empresaInicial(), filial: '', aglomerado: '' } };
  let conteudo = null; let mapa = null; let camadas = {};
  // Polígono em desenho ou edição: { talhao, modo: 'desenhar' | 'editar', novo, camada }
  let edicao = null;
  // Vista do mapa guardada ao redesenhar a mesma fazenda (salvar, filtrar); abrir a tela ou trocar de fazenda enquadra tudo
  let vista = null;

  // ----- Dados que só o Cadastros usa (criados a partir do exemplo, na primeira vez) -----
  function preparar() {
    if (!DADOS.cadastroGeoPreparado) {
      DADOS.cadastroGeoPreparado = true;
      Object.entries(SEM_GEOMETRIA).forEach(([f, ts]) => { const g = Geo.daFazenda(f); ts.forEach((t) => delete g[t]); });
    }
    if (!DADOS.cadastroCulturas) {
      const unidade = (c) => { const u = (DADOS.comercializacao[c] || {}).unidade; return u ? `${u}/ha` : ''; };
      DADOS.cadastroCulturas = ['Soja', 'Milho'] // só as culturas do Plano de Safra
        .map((nome) => ({ nome, atividade: 'Agricultura', unidade: unidade(nome) }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); // culturas em ordem alfabética
    }
    const vis = fazendasFiltradas();
    // abre na primeira fazenda em ordem alfabética; se a fazenda deixar de caber nos
    // filtros, vai para a primeira que cabe. Empresa · Filial · Aglomerado sempre com os níveis da fazenda (sem "Todas")
    if (!ui.fazenda || !vis.includes(ui.fazenda)) { ui.fazenda = vis[0] || null; ui.talhao = null; ui.selecionados.clear(); ui.filtroGeo = 'todos'; }
    if (ui.fazenda) { const n = niveis(ui.fazenda); NIVEIS.forEach(([c]) => { ui.filtro[c] = n[c]; }); }
    const existe = (n) => talhoesDa().some((t) => t.nome === n);
    if (ui.talhao && !existe(ui.talhao)) ui.talhao = null;
    [...ui.selecionados].forEach((n) => { if (!existe(n)) ui.selecionados.delete(n); });
    if (!DADOS.cadastroCulturas.some((c) => c.nome === ui.cultura)) ui.cultura = (DADOS.cadastroCulturas[0] || {}).nome || '';
  }

  // Níveis do ERP de cada fazenda: Empresa › Filial › Aglomerado
  const niveis = (f) => ({ empresa: Util.empresaDaFazenda(f) || '', ...((DADOS.filialAglomerado || {})[f] || { filial: '', aglomerado: '' }) });
  const NIVEIS = [['empresa', 'Empresa'], ['filial', 'Filial'], ['aglomerado', 'Aglomerado']];
  // Fazendas em ordem alfabética. Só a Empresa filtra: Filial, Aglomerado e Fazenda oferecem tudo o que é
  // da empresa escolhida (uma lista não corta a outra). ate = 'empresa' devolve as fazendas de todas as empresas
  function fazendasFiltradas(ate = null) {
    return DADOS.fazendas.filter((f) => ate === 'empresa' || !ui.filtro.empresa || niveis(f).empresa === ui.filtro.empresa)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  const modelo = (cultura) => (cultura === 'Soja' ? DADOS.modeloOperacoes : (DADOS.modelosCultura || {})[cultura]);

  // Gravação: só o aviso de cada ação (no cabeçalho, a etiqueta "Dados atualizados em…")
  function salvo(texto) {
    Aviso.anunciar(texto || 'Salvo');
  }

  // Dados atualizados: a mesma etiqueta do cabeçalho de Operações, em todas as páginas de Cadastros.
  // Data e hora em que a página foi aberta (no sistema, a última atualização dos dados vindos do ERP Compass)
  const carregadoEm = new Date();
  function seloAtualizacao() {
    const dd = (n) => String(n).padStart(2, '0');
    const hora = `${dd(carregadoEm.getHours())}:${dd(carregadoEm.getMinutes())}`;
    const data = `${dd(carregadoEm.getDate())}/${dd(carregadoEm.getMonth() + 1)}/${carregadoEm.getFullYear()}`;
    return `<span class="cag-etiqueta cad-atualizado">${Icones.sincronizar} Dados atualizados em ${data} às ${hora}</span>`;
  }
  // Cadastros: etiqueta à direita da trilha, "ERP Compass · 22/12/2026 às 16:09" (origem e última atualização)
  function seloErp() {
    const dd = (n) => String(n).padStart(2, '0');
    const hora = `${dd(carregadoEm.getHours())}:${dd(carregadoEm.getMinutes())}`;
    const data = `${dd(carregadoEm.getDate())}/${dd(carregadoEm.getMonth() + 1)}/${carregadoEm.getFullYear()}`;
    return `<span class="cag-etiqueta cad-atualizado cad-topo__etiqueta" title="Última atualização dos dados recebidos do ${ERP}.">${Icones.sincronizar} ${ERP} · ${data} às ${hora}</span>`;
  }

  // ===== Casca: cabeçalho com as guias =====
  function desenhar(guia) {
    preparar();
    if (guia === 'fazendas') guia = 'talhoes'; // endereço antigo
    // Tarefas virou guia de Culturas (22/12/2026): o endereço antigo abre Culturas na guia Tarefas
    if (guia === 'operacoes') { guia = 'culturas'; ui.guiaCultura = 'tarefas'; history.replaceState(null, '', '#/cadastros/culturas'); }
    if (GUIAS.some(([g]) => g === guia)) ui.guia = guia;
    const corpo = { talhoes: guiaTalhoes, safras: guiaSafras, culturas: guiaCulturas }[ui.guia]();
    const [, titulo, subtitulo] = GUIAS.find(([g]) => g === ui.guia);
    // Trilha acima do título: "Cadastros › <página>", pequena, para saber que está em Cadastros
    // Talhões: cabeçalho baixo, com o subtítulo logo abaixo do título
    // Todas as páginas de Cadastros: só a trilha "Cadastros › <página>" (› <cultura> em Culturas,
    // › Fazenda <fazenda> em Talhões), em letra maior, que serve de título da página; sem título e sem subtítulo;
    // a etiqueta do ERP Compass fica à direita da trilha, no cabeçalho
    const cult = ['safras', 'culturas', 'talhoes'].includes(ui.guia);
    const culturaAtual = ui.guia === 'culturas' ? ui.cultura : ui.guia === 'talhoes' && ui.fazenda ? `Fazenda ${ui.fazenda}` : '';
    const compacto = false;
    const conteudoCab = cult
      ? `<h1 class="cad-trilha cad-trilha--titulo">Cadastros › ${culturaAtual ? `${NOME_MENU[ui.guia]} › <strong>${esc(culturaAtual)}</strong>` : `<strong>${NOME_MENU[ui.guia]}</strong>`}</h1>`
      : `<p class="cad-trilha">Cadastros › <strong>${NOME_MENU[ui.guia]}</strong></p>
          <h1 class="cabecalho__titulo">${titulo}</h1>
          <p class="cabecalho__subtitulo">${subtitulo}</p>`;
    return `
      <header class="cabecalho cad-cabecalho ${compacto ? 'cad-cabecalho--compacto' : ''} ${cult ? 'cad-cabecalho--trilha' : ''}">
        <div>
          ${conteudoCab}
        </div>
        ${cult ? seloErp() : seloAtualizacao()}
      </header>
      <div class="cad" id="cad" data-guia="${ui.guia}">${corpo}</div>`;
  }

  function aoMostrar(el) {
    conteudo = el;
    edicao = null;
    if (mapa) { mapa.remove(); mapa = null; }
    const raiz = el.querySelector('#cad');
    raiz.addEventListener('click', aoClicar);
    raiz.addEventListener('change', aoMudar);
    ligarOrdemGrupos(raiz);
    // Filtro Talhão: Pesquisar filtra as opções sem redesenhar; abrir e fechar a caixa fica guardado
    raiz.addEventListener('input', (e) => {
      if (e.target.dataset.campo === 'cal-busca') Telas.calendario.aoDigitar(e, { estado: caixaFiltro });
    });
    raiz.addEventListener('toggle', (e) => {
      // Tipo do grupo: sem espaço embaixo (ex.: o último grupo da página), a lista abre para cima
      if (e.target.matches && e.target.matches('.cad-tipo')) {
        const d = e.target; d.classList.remove('cad-tipo--acima'); if (!d.open) return;
        const lista = d.querySelector('.cad-tipo__lista').getBoundingClientRect();
        const quadro = (d.closest('.cartao') || document.body).getBoundingClientRect();
        const limite = Math.min(innerHeight, quadro.bottom);
        if (lista.bottom > limite && d.getBoundingClientRect().top - lista.height > Math.max(0, quadro.top)) d.classList.add('cad-tipo--acima');
        return;
      }
      if (!e.target.matches || !e.target.matches('.cal-filtro')) return;
      if (e.target.open) caixaFiltro.filtroAberto = e.target.dataset.filtro;
      else if (caixaFiltro.filtroAberto === e.target.dataset.filtro) caixaFiltro.filtroAberto = null;
    }, true);
    marcaBuscaCamada = null;
    if (ui.guia === 'talhoes') { desenharMapa(); ligarBusca(); ajustarTabela(); }
  }

  // Desenha de novo a guia, mantendo a rolagem
  function redesenhar({ enquadrar: tudo = false } = {}) {
    if (!conteudo || !conteudo.querySelector('#cad') || !location.hash.startsWith('#/cadastros')) return;
    vista = mapa && !tudo ? { fazenda: ui.fazenda, centro: mapa.getCenter(), zoom: mapa.getZoom() } : null;
    const topo = conteudo.scrollTop;
    conteudo.innerHTML = desenhar(ui.guia);
    aoMostrar(conteudo);
    conteudo.scrollTop = topo;
  }

  // ===== Geometria dos talhões =====
  // A fazenda não tem geometria (sem sede): só os talhões têm polígono. Uma fazenda por vez (filtro Fazenda, obrigatório).
  const talhoesDa = () => DADOS.talhoes[ui.fazenda] || [];
  const temGeo = (nome) => !!Geo.daFazenda(ui.fazenda)[nome];

  // Filtros Empresa · Filial · Aglomerado, em cascata: cada um oferece só o que cabe nos de cima.
  // + Fazenda (obrigatória, uma por vez) e Talhão (seleciona o talhão e aproxima o mapa dele)
  function filtrosNiveis() {
    // sem "Todas" (cada fazenda tem uma só empresa, filial e aglomerado); só o Talhão tem "Todos".
    // Empresa: todas; Filial · Aglomerado · Fazenda: tudo o que é da empresa escolhida
    const campos = NIVEIS.map(([c, rotulo]) => {
      const opcoes = [...new Set(fazendasFiltradas(c).map((f) => niveis(f)[c]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      return `<div class="campo"><label class="campo__rotulo" for="cad-f-${c}">${rotulo}</label>
        <select class="campo__controle" id="cad-f-${c}" data-campo="nivel" data-nivel="${c}" ${opcoes.length ? '' : 'disabled'}>
          ${opcoes.map((o) => `<option ${o === ui.filtro[c] ? 'selected' : ''}>${esc(o)}</option>`).join('')}
        </select></div>`;
    }).join('');
    const fazendas = fazendasFiltradas(); const ts = talhoesDa();
    const fazenda = `<div class="campo"><label class="campo__rotulo" for="cad-f-fazenda">Fazenda</label>
        <select class="campo__controle" id="cad-f-fazenda" data-campo="fazenda" required>
          ${fazendas.map((f) => `<option ${f === ui.fazenda ? 'selected' : ''}>${esc(f)}</option>`).join('') || '<option value="">Nenhuma fazenda</option>'}
        </select></div>`;
    // Talhão: caixa de várias escolhas, com caixinhas (a mesma dos outros filtros)
    const talhao = `<div class="campo"><span class="campo__rotulo">Talhão</span>
        ${ts.length ? caixaTalhao() : '<select class="campo__controle" disabled aria-label="Talhão"><option>Todos</option></select>'}</div>`;
    // Limpar filtros: o botão da vassoura, como nas outras telas (sempre à mostra; o nome aparece ao
    // passar o mouse e, com o menu recolhido, ao lado do ícone); limpa Empresa · Filial · Aglomerado e o Talhão
    return `<section class="cartao filtros cad-filtros" aria-label="Escolher a fazenda e o talhão">${campos}${fazenda}${talhao}
      <button class="botao botao--secundario bf__botao cad-filtros__limpar" type="button" data-acao="limpar-niveis"
              title="Limpar filtros" aria-label="Limpar filtros">${Icones.limpar}<span class="bf__texto">Limpar filtros</span></button></section>`;
  }

  // Filtro Talhão: caixinhas, várias escolhas, com Pesquisar e "Todos". Marcados = talhões selecionados
  // (os mesmos da lista e do mapa); sem seleção = Todos marcados; "Nenhum" só quando a pessoa desmarca Todos.
  // Texto da caixa: Todos · o nome do talhão · "N talhões selecionados" · Nenhum
  const caixaFiltro = { busca: {}, filtroAberto: null };
  let talhaoNenhum = false;
  function caixaTalhao() {
    // Outra fazenda: o filtro volta a Todos, sem pesquisa
    if (caixaFiltro.fazenda !== ui.fazenda) { caixaFiltro.fazenda = ui.fazenda; caixaFiltro.busca = {}; talhaoNenhum = false; }
    const est = { ...caixaFiltro, talhao: ui.selecionados.size ? [...ui.selecionados] : (talhaoNenhum ? [] : 'todos') };
    return Telas.calendario.filtroCaixa(est, 'talhao', talhoesDa().map((t) => ({ valor: t.nome, nome: t.nome })),
      ['Todos', 'Nenhum', 'talhões selecionados'], 'Talhão');
  }
  // Redesenha só a caixa do filtro Talhão (sem perder a aberta nem o foco da caixinha clicada)
  function atualizarFiltroTalhao(foco) {
    const atual = conteudo && conteudo.querySelector('.cal-filtro[data-filtro="talhao"]'); if (!atual) return;
    const novo = document.createElement('div'); novo.innerHTML = caixaTalhao();
    atual.replaceWith(novo.firstElementChild);
    if (foco) conteudo.querySelector(`.cal-filtro[data-filtro="talhao"] input[value="${CSS.escape(foco)}"]`)?.focus();
  }
  // Marcar ou desmarcar no filtro Talhão: seleciona os talhões marcados e aproxima o mapa deles; Todos (ou Nenhum)
  // volta a mostrar a fazenda inteira
  function aoMarcarTalhao(el) {
    sairDaEdicao();
    const valores = talhoesDa().map((t) => t.nome);
    let marcados = ui.selecionados.size ? [...ui.selecionados] : (talhaoNenhum ? [] : [...valores]);
    if (el.value === 'todos') marcados = el.checked ? [...valores] : [];
    else if (el.checked) marcados.push(el.value);
    else marcados = marcados.filter((n) => n !== el.value);
    marcados = valores.filter((v) => marcados.includes(v));
    const todos = marcados.length === valores.length;
    talhaoNenhum = !marcados.length;
    ui.selecionados = new Set(todos ? [] : marcados);
    ui.talhao = todos || !marcados.length ? null : (el.checked && el.value !== 'todos' ? el.value : marcados[0]);
    caixaFiltro.filtroAberto = 'talhao';
    // o mapa não se move; os selecionados só ganham o preenchimento verde e a
    // borda amarela
    selecionar(null, 'caixa');
    atualizarFiltroTalhao(el.value);
  }

  function guiaTalhoes() {
    const f = ui.fazenda;
    if (!f) {
      return `${filtrosNiveis()}<section class="cartao cad-vazio"><h3>Nenhuma fazenda</h3>
        <p>${DADOS.fazendas.length ? 'Nenhuma fazenda com esses filtros.' : `As fazendas são criadas no ${ERP}.`}</p></section>`;
    }
    const ts = talhoesDa(); const g = Geo.daFazenda(f);
    // sem etiqueta que filtre a lista: ela mostra sempre todos os talhões
    // e cada um sem polígono continua com "Sem geometria" na coluna Área geometria
    ui.filtroGeo = 'todos';
    const visiveis = ts;
    const area = ts.reduce((s, t) => s + t.area, 0);
    return `${filtrosNiveis()}
      <section class="cartao cad-geo ${ui.listaRecolhida ? 'cad-geo--recolhida' : ''}" aria-label="Talhões e mapa da fazenda ${esc(f)}">
        <!-- recolhida, a lista vira uma faixa com o » e o título TALHÕES na vertical (como em Culturas) -->
        <aside class="cad-geo__faixa" ${ui.listaRecolhida ? '' : 'hidden'}>
          <button class="botao-icone cad-geo__mostrar" type="button" data-acao="alternar-lista" aria-controls="cad-geo-lista" aria-expanded="false"
                  title="Mostrar lista" aria-label="Mostrar lista de talhões">${Icones.expandir}</button>
          <span class="cad-culturas__rotulo-vertical">TALHÕES</span>
        </aside>
        <aside class="cad-geo__lista" id="cad-geo-lista" ${ui.listaRecolhida ? 'hidden' : ''}>
          <header class="cad-geo__topo">
            <div class="cad-geo__titulo-linha">
              <h2 class="cad-geo__titulo">Talhões da Fazenda ${esc(f)}</h2>
              <button class="botao-icone cad-geo__alternar" type="button" data-acao="alternar-lista" aria-controls="cad-geo-lista" aria-expanded="true"
                      title="Recolher lista" aria-label="Recolher lista de talhões">${Icones.recolher}</button>
            </div>
            <div class="cad-geo__linha">
            <p class="cad-geo__resumo">${ts.length} ${ts.length === 1 ? 'talhão' : 'talhões'} · ${n1(area)} ha<span id="cad-geo-sel-n">${textoSelecionados()}</span></p>
            </div>
          </header>
          ${ts.length ? `<div class="cad-geo__tabela"><table class="tabela tabela--compacta cad-talhoes" aria-multiselectable="true"
              title="Ctrl + clique: junta ou tira um talhão da seleção · Shift + clique: seleciona um intervalo">
            <thead><tr><th>Talhão</th><th class="tabela__numero">Área cadastrada (ha)</th>
              <th class="tabela__numero"><span class="titulo-dica" title="Calculada pelo polígono do talhão">Área geometria (ha)</span></th></tr></thead>
            <tbody>${visiveis.map((t) => `<tr data-acao="selecionar" data-talhao="${esc(t.nome)}" tabindex="0"
                class="${ui.selecionados.has(t.nome) ? 'cad-linha--alvo' : ''}" aria-selected="${ui.selecionados.has(t.nome)}">
              <td><strong>${esc(t.nome)}</strong></td>
              <td class="tabela__numero">${n1(t.area)}</td>
              <td class="tabela__numero">${g[t.nome] ? n1(Geo.areaHa(g[t.nome])) : '<span class="cad-sem">Sem geometria</span>'}</td>
            </tr>`).join('')}</tbody></table></div>`
          : `<div class="cad-vazio cad-geo__vazio"><h3>Esta fazenda ainda não possui talhões cadastrados.</h3><p>Cadastre o nome e a área dos talhões no ${ERP}.</p></div>`}
        </aside>
        <div class="cad-geo__mapa">
          <div class="cad-geo__acoes">
              <form class="cad-busca" id="cad-busca" role="search" autocomplete="off" novalidate>
              <span class="cad-busca__lupa" aria-hidden="true">${Icones.busca}</span>
              <input class="cad-busca__campo" id="cad-busca-campo" type="text" value="${esc(ui.busca)}"
                     placeholder="Digite a localização" aria-label="Buscar cidade, endereço ou coordenada"
                     title="Cidade, endereço ou coordenada (ex.: -12,552, -55,879). Tecle Enter para buscar." aria-controls="cad-busca-lista">
              <button class="cad-busca__limpar" type="button" data-acao="busca-limpar" aria-label="Limpar a busca" ${ui.busca ? '' : 'hidden'}>${Icones.fechar}</button>
              <div class="cad-busca__lista" id="cad-busca-lista" hidden></div>
              </form>
            <div class="cad-geo__botoes" id="cad-geo-acoes" role="toolbar" aria-label="Ações do talhão">${barraAcoes()}</div>
          </div>
          <div class="cad-mapa-area">
            ${ts.length && !Geo.poligonos(f).length && !ui.semAviso.has(f) ? `<div class="cad-mapa-aviso" role="status">${Icones.info}<span class="cad-mapa-aviso__texto">Nenhum polígono cadastrado. Importe ou desenhe os limites dos talhões no mapa.</span>
              <button class="botao-icone cad-mapa-aviso__fechar" type="button" data-acao="fechar-aviso-mapa" title="Fechar" aria-label="Fechar o aviso">${Icones.fechar}</button></div>` : ''}
            <div id="cad-mapa" class="cad-mapa" aria-label="Mapa dos talhões da fazenda ${esc(f)}"></div>
            <div class="cad-edicao" id="cad-edicao" aria-live="polite"></div>
          </div>
        </div>
      </section>`;
  }

  // Ações da barra: só ícones verdes; o nome aparece ao passar o mouse. Desenhar, Editar e Excluir agem
  // sobre o talhão selecionado (na lista, no mapa ou no filtro Talhão). Clicar no mapa
  // fora de um polígono limpa a seleção; há também Unir polígonos (2 ou mais talhões com polígono) e Dividir polígono (um talhão com
  // mais de uma parte)
  // Com vários selecionados (Ctrl/Shift): Excluir vale para todos os que têm polígono; Desenhar e Editar, só com um
  function barraAcoes() {
    const ts = talhoesDa(); const sel = [...ui.selecionados];
    const t = sel.length === 1 ? ts.find((x) => x.nome === sel[0]) : null;
    const tem = !!(t && temGeo(t.nome)); const livre = !edicao;
    const soltoEd = !!(edicao && edicao.solto !== undefined); // polígono sem talhão em edição pode ser excluído
    // talhão com várias partes: edita os vértices de todas as partes; Dividir separa as partes (07/12/2026)
    const multi = tem && !Geo.simples(Geo.daFazenda(ui.fazenda)[t.nome]);
    const nome = t ? ` ${esc(t.nome)}` : '';
    const comPoligono = sel.filter((n) => temGeo(n));
    const varios = sel.length > 1;
    const botao = (acao, icone, rotulo, ativo, extra = '') => `<button class="cad-icone ${extra}" type="button" data-acao="${acao}"
        title="${rotulo}" aria-label="${rotulo}" ${ativo ? '' : 'disabled'}>${icone}</button>`;
    return [
      // Importar fica com ícone e texto (a ação principal)
      `<button class="botao botao--primario botao--p cad-importar" type="button" data-acao="importar" title="Importar a geometria de um arquivo SHP, KML ou KMZ" ${livre && ts.length ? '' : 'disabled'}>${Icones.importar} Importar geometria</button>`,
      '<span class="cad-geo__divisor" aria-hidden="true"></span>',
      botao('desenhar', Icones.poligono, t && !tem ? `Desenhar o polígono do${nome}` : varios ? 'Desenhar polígono (selecione um talhão só)' : 'Desenhar polígono (selecione um talhão sem geometria)', livre && t && !tem),
      botao('editar', Icones.lapis, tem ? `Editar o polígono do${nome}` : varios ? 'Editar polígono (selecione um talhão só)' : 'Editar polígono (selecione um talhão com geometria)', livre && tem),
      botao('unir', Icones.unir, comPoligono.length > 1 ? `Unir os polígonos de ${comPoligono.length} talhões` : 'Unir polígonos (selecione 2 ou mais talhões com geometria)', livre && comPoligono.length > 1),
      botao('dividir', Icones.dividir, multi ? `Dividir o polígono do${nome} em partes` : 'Dividir polígono (selecione um talhão com mais de uma parte)', livre && multi && Geo.quantasPartes(Geo.daFazenda(ui.fazenda)[t.nome]) > 1),
      botao('excluir', Icones.lixeira, varios && comPoligono.length ? `Excluir o polígono de ${comPoligono.length} ${comPoligono.length === 1 ? 'talhão' : 'talhões'}`
        : soltoEd ? 'Excluir o polígono sem talhão' : tem ? `Excluir o polígono do${nome}` : 'Excluir polígono (selecione um talhão com geometria)', (livre && comPoligono.length > 0) || soltoEd, 'cad-icone--perigo')
    ].join('');
  }
  function pintarAcoes() {
    const el = conteudo && conteudo.querySelector('#cad-geo-acoes');
    if (el) el.innerHTML = barraAcoes();
  }

  const ESTILO = { color: '#ffffff', weight: 1.5, fillColor: '#1baf7a', fillOpacity: 0.45, opacity: 1 };
  const ESTILO_SELECIONADO = { color: '#ffd400', weight: 3, fillColor: '#1baf7a', fillOpacity: 0.6, opacity: 1 };
  const ESTILO_APAGADO = { fillOpacity: 0.15, opacity: 0.45 };
  // Polígono sem talhão: na edição, o talhão "Nenhum talhão" deixa o polígono no mapa, em amarelo (como na
  // importação), até ser ligado a outro talhão. Guardado por fazenda em DADOS.geometriaSemTalhao[fazenda] = [coords, ...]
  const ESTILO_SOLTO = { color: '#ffd400', weight: 2.5, fillColor: '#ffd400', fillOpacity: 0.3, opacity: 1, dashArray: '6 4' };
  const soltos = (f = ui.fazenda) => { DADOS.geometriaSemTalhao = DADOS.geometriaSemTalhao || {}; return (DADOS.geometriaSemTalhao[f] = DADOS.geometriaSemTalhao[f] || []); };
  let camadasSoltas = [];
  const ESTILO_EDICAO = { color: '#ffd400', weight: 2.5, fillColor: '#ffd400', fillOpacity: 0.25, opacity: 1 };
  const estiloDe = (nome) => (ui.selecionados.has(nome) ? ESTILO_SELECIONADO : ESTILO);
  // Polígono multiparte: talhão com várias partes mostra quantos na dica
  const partesTxt = (coords) => { const n = Geo.quantasPartes(coords); return n > 1 ? ` · ${n} partes` : ''; };
  const dicaSolto = (coords) => `<strong>Polígono sem talhão</strong> · Área geométrica: ${n1(Geo.areaHa(coords))} ha${partesTxt(coords)}<br><span class="cad-imp__dica-mapa">Clique para escolher o talhão</span>`;
  const dicaPoligono = (nome, coords) => `<strong>${esc(nome)}</strong> · Área geométrica: ${n1(Geo.areaHa(coords))} ha${partesTxt(coords)}`;
  // Abaixo deste zoom, os nomes dos talhões somem (aparecem ao passar o mouse), para não se sobreporem
  const ZOOM_ROTULOS = 13;

  // O mapa sempre abre enquadrando todos os talhões da fazenda. Ao redesenhar a mesma fazenda (salvar, filtrar), mantém a vista
  function enquadrar(animar) {
    if (!mapa) return;
    const cs = [...Object.values(camadas), ...camadasSoltas];
    if (cs.length) { mapa.fitBounds(L.featureGroup(cs).getBounds(), { padding: [32, 32], maxZoom: 17, animate: animar }); return; }
    // Fazenda sem nenhum polígono: o ERP não tem a coordenada da fazenda; o mapa mostra o Brasil inteiro
    // e o aviso sobre o mapa orienta a buscar a localização ou importar a geometria
    mapa.setView([-14.2, -51.9], 4, { animate: animar });
  }

  function desenharMapa() {
    const el = conteudo.querySelector('#cad-mapa'); if (!el) return;
    if (!window.L) { el.innerHTML = `<p class="mapa__sem">${Icones.info} Mapa indisponível: sem conexão com a internet.</p>`; return; }
    const f = ui.fazenda;
    mapa = L.map(el, { zoomControl: true });
    if (mapa.pm) mapa.pm.setLang('pt_br');
    L.tileLayer(SATELITE, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' }).addTo(mapa);
    // Botão para voltar a ver a fazenda inteira (abaixo do + e −)
    const Enquadrar = L.Control.extend({
      options: { position: 'topleft' },
      onAdd() {
        const b = L.DomUtil.create('button', 'leaflet-bar cad-enquadrar');
        b.type = 'button'; b.title = 'Enquadrar todos os talhões da fazenda'; b.setAttribute('aria-label', b.title);
        b.innerHTML = Icones.enquadrar;
        L.DomEvent.disableClickPropagation(b);
        L.DomEvent.on(b, 'click', () => enquadrar(true));
        return b;
      }
    });
    new Enquadrar().addTo(mapa);
    camadas = {};
    Geo.poligonos(f).forEach((pg) => {
      camadas[pg.talhao] = L.polygon(pg.coords, { ...estiloDe(pg.talhao) }).addTo(mapa)
        .bindTooltip(dicaPoligono(pg.talhao, pg.coords), { sticky: true, direction: 'top', className: 'mapa-detalhe' })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (!edicao) selecionar(pg.talhao, 'mapa', modoDe(e.originalEvent, true));
          // em edição, clicar no polígono não troca o talhão: a troca é só pelo campo Talhão da barra (07/12/2026)
        });
      // talhão multiparte tem o nome em cada parte
      Geo.partes(pg.coords).forEach((pt) => L.marker(Geo.centro([pt]), { interactive: false, keyboard: false, pmIgnore: true,
        icon: L.divIcon({ className: 'mapa-rotulo cad-rotulo', html: esc(pg.talhao), iconSize: null }) }).addTo(mapa));
    });
    camadasSoltas = soltos(f).map((coords, i) => {
      const c = L.polygon(coords, { ...ESTILO_SOLTO }).addTo(mapa)
        .bindTooltip(dicaSolto(coords), { sticky: true, direction: 'top', className: 'mapa-detalhe' })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (!edicao) iniciarEdicaoSolto(i);
        });
      Geo.partes(coords).forEach((pt) => L.marker(Geo.centro([pt]), { interactive: false, keyboard: false, pmIgnore: true,
        icon: L.divIcon({ className: 'mapa-rotulo cad-rotulo cad-rotulo--solto', html: 'Sem talhão', iconSize: null }) }).addTo(mapa));
      return c;
    });
    if (ui.buscaPonto) marcarBusca(ui.buscaPonto);
    // Clicar fora de um polígono limpa a seleção
    mapa.on('click', () => { if (!edicao && ui.selecionados.size) selecionar(null, 'mapa'); });
    if (vista && vista.fazenda === f) mapa.setView(vista.centro, vista.zoom, { animate: false });
    else enquadrar(false);
    vista = null;
    // Só depois de o mapa ter posição: antes disso o polígono ainda não foi desenhado e trazê-lo para a frente dá erro
    ui.selecionados.forEach((n) => { if (camadas[n]) camadas[n].bringToFront(); });
    const rotulos = () => el.classList.toggle('cad-mapa--longe', mapa.getZoom() < ZOOM_ROTULOS);
    mapa.on('zoomend', rotulos); rotulos();
    ligarCriarCanto(el);
    // Passar o mouse na linha da tabela destaca o polígono
    const corpo = conteudo.querySelector('.cad-talhoes tbody');
    if (corpo) {
      const camadaDa = (e) => { const tr = e.target.closest('tr[data-talhao]'); return tr && !edicao ? [tr.dataset.talhao, camadas[tr.dataset.talhao]] : []; };
      corpo.addEventListener('mouseover', (e) => { const [, c] = camadaDa(e); if (c) c.setStyle({ fillOpacity: 0.75, weight: 3 }); });
      corpo.addEventListener('mouseout', (e) => { const [n, c] = camadaDa(e); if (c) c.setStyle(estiloDe(n)); });
      corpo.addEventListener('keydown', (e) => {
        const tr = e.target.closest('tr[data-talhao]');
        if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selecionar(tr.dataset.talhao, 'lista', modoDe(e)); }
      });
      // Shift + clique não seleciona o texto da tabela
      corpo.addEventListener('mousedown', (e) => { if (e.shiftKey) e.preventDefault(); });
    }
    pintarBarra();
  }

  // ----- Busca de lugar no mapa: cidade, endereço ou nome de lugar pela busca gratuita do OpenStreetMap
  // (Nominatim, só no Brasil, ao teclar Enter) ou coordenada "lat, long" (graus decimais, com vírgula ou ponto) -----
  let resultados = []; let marcaBuscaCamada = null;
  const COORD = /^\s*(-?\d{1,3}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/;
  function listaBusca(html) {
    const el = conteudo.querySelector('#cad-busca-lista'); if (!el) return;
    el.innerHTML = html || ''; el.hidden = !html;
  }
  function marcarBusca(p) {
    if (!mapa) return;
    if (marcaBuscaCamada) marcaBuscaCamada.remove();
    marcaBuscaCamada = L.circleMarker([p.lat, p.lng], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#e5484d', fillOpacity: 1, pmIgnore: true })
      .bindTooltip(esc(p.nome), { direction: 'top', offset: [0, -8], className: 'mapa-detalhe' }).addTo(mapa);
  }
  // Fazenda sem polígono: o X ou buscar a localização tira a faixa do aviso (não volta nesta fazenda)
  function fecharAvisoMapa() {
    ui.semAviso.add(ui.fazenda);
    const aviso = conteudo.querySelector('.cad-mapa-aviso');
    if (aviso) { aviso.remove(); if (mapa) mapa.invalidateSize({ pan: false }); }
  }
  function irPara(r) {
    listaBusca('');
    ui.buscaPonto = { lat: r.lat, lng: r.lng, nome: r.nome };
    fecharAvisoMapa();
    if (!mapa) return;
    marcarBusca(ui.buscaPonto);
    if (r.caixa) mapa.fitBounds(r.caixa, { maxZoom: 15 }); else mapa.setView([r.lat, r.lng], 15);
  }
  async function buscarLugar(texto) {
    const q = texto.trim(); if (!q) return;
    const c = q.match(COORD);
    if (c) {
      const lat = Number(c[1].replace(',', '.')); const lng = Number(c[2].replace(',', '.'));
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) { listaBusca('<p class="cad-busca__msg">Coordenada fora do mapa: latitude entre -90 e 90, longitude entre -180 e 180.</p>'); return; }
      irPara({ lat, lng, nome: `${String(lat).replace('.', ',')}, ${String(lng).replace('.', ',')}` }); return;
    }
    listaBusca('<p class="cad-busca__msg">Buscando…</p>');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
      const lista = await (await fetch(url)).json();
      resultados = lista.map((x) => ({ lat: Number(x.lat), lng: Number(x.lon), nome: x.display_name,
        caixa: x.boundingbox ? [[Number(x.boundingbox[0]), Number(x.boundingbox[2])], [Number(x.boundingbox[1]), Number(x.boundingbox[3])]] : null }));
      if (!resultados.length) { listaBusca(`<p class="cad-busca__msg">Nenhum lugar encontrado para "${esc(q)}". Confira o nome ou digite a coordenada.</p>`); return; }
      if (resultados.length === 1) { irPara(resultados[0]); return; }
      listaBusca(`<ul aria-label="Lugares encontrados">${resultados.map((r, i) => `<li><button type="button" data-acao="busca-ir" data-i="${i}">${esc(r.nome)}</button></li>`).join('')}</ul>`);
    } catch (e) {
      listaBusca('<p class="cad-busca__msg">Não foi possível buscar agora. Confira a conexão com a internet.</p>');
    }
  }
  function ligarBusca() {
    const form = conteudo.querySelector('#cad-busca'); if (!form) return;
    const campo = form.querySelector('#cad-busca-campo'); const limpar = form.querySelector('.cad-busca__limpar');
    form.addEventListener('submit', (e) => { e.preventDefault(); buscarLugar(campo.value); });
    campo.addEventListener('input', () => { ui.busca = campo.value; limpar.hidden = !campo.value; });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') listaBusca(''); });
    form.addEventListener('focusout', () => { setTimeout(() => { if (!form.contains(document.activeElement)) listaBusca(''); }, 150); });
  }
  function limparBusca() {
    ui.busca = ''; ui.buscaPonto = null; resultados = [];
    if (marcaBuscaCamada) { marcaBuscaCamada.remove(); marcaBuscaCamada = null; }
    const campo = conteudo.querySelector('#cad-busca-campo'); if (campo) { campo.value = ''; campo.focus(); }
    const limpar = conteudo.querySelector('.cad-busca__limpar'); if (limpar) limpar.hidden = true;
    listaBusca('');
  }

  // Seleciona talhões (lista, mapa ou filtro Talhão). Modos: 'unico' (clique), 'alternar' (Ctrl + clique: junta
  // ou tira) e 'intervalo' (Shift + clique na tabela: do último clicado até este, na ordem da tabela). Pelo filtro, o mapa
  // aproxima do talhão; pela lista, só vai até ele se estiver fora da vista; sem talhão (filtro "Todos"), enquadra a fazenda
  const modoDe = (e, mapaClique = false) => (!e ? 'unico' : (e.ctrlKey || e.metaKey) ? 'alternar' : e.shiftKey ? (mapaClique ? 'alternar' : 'intervalo') : 'unico');
  const textoSelecionados = () => (ui.selecionados.size > 1 ? ` · ${ui.selecionados.size} selecionados` : '');
  function selecionar(nome, origem, modo = 'unico') {
    if (edicao) return;
    const sel = ui.selecionados;
    // origem 'caixa' (filtro Talhão): a seleção já vem pronta de aoMarcarTalhao
    if (origem === 'caixa') { /* nada a mudar */ }
    else if (!nome) { sel.clear(); ui.talhao = null; }
    else if (modo === 'alternar') { if (sel.has(nome)) sel.delete(nome); else sel.add(nome); ui.talhao = nome; }
    else if (modo === 'intervalo' && ui.talhao) {
      const ordem = [...conteudo.querySelectorAll('.cad-talhoes tbody tr[data-talhao]')].map((tr) => tr.dataset.talhao);
      const a = ordem.indexOf(ui.talhao); const b = ordem.indexOf(nome);
      sel.clear();
      if (a < 0 || b < 0) { sel.add(nome); ui.talhao = nome; } else ordem.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((n) => sel.add(n));
    } else { sel.clear(); sel.add(nome); ui.talhao = nome; }
    Object.entries(camadas).forEach(([t, c]) => c.setStyle(estiloDe(t)));
    sel.forEach((n) => { if (camadas[n]) camadas[n].bringToFront(); });
    if (origem === 'caixa') marcarLinha(ui.talhao, true);
    else { marcarLinha(nome && sel.has(nome) ? nome : null, origem !== 'lista'); talhaoNenhum = false; atualizarFiltroTalhao(); }
    const n = conteudo.querySelector('#cad-geo-sel-n'); if (n) n.textContent = textoSelecionados();
    pintarAcoes();
    if (!mapa || modo !== 'unico') return;
    const c = nome && camadas[nome];
    if (c && origem === 'filtro') mapa.fitBounds(c.getBounds(), { padding: [60, 60], maxZoom: 16 });
    else if (c && origem === 'lista' && !mapa.getBounds().contains(c.getBounds())) mapa.panTo(c.getBounds().getCenter());
    else if (!nome && origem === 'filtro') enquadrar(true);
  }

  // Marca na tabela todas as linhas selecionadas; rola até a do talhão indicado
  function marcarLinha(talhao, rolar) {
    conteudo.querySelectorAll('.cad-talhoes tbody tr[data-talhao]').forEach((l) => {
      const s = ui.selecionados.has(l.dataset.talhao);
      l.classList.toggle('cad-linha--alvo', s); l.setAttribute('aria-selected', String(s));
    });
    const linha = talhao && conteudo.querySelector(`tr[data-talhao="${CSS.escape(talhao)}"]`);
    if (linha && rolar) linha.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // A lista mostra só linhas inteiras: a altura da área de rolagem é o cabeçalho + um número inteiro de
  // linhas, e a rolagem para sempre no começo de uma linha (scroll-snap), nunca no meio de uma célula
  function ajustarTabela() {
    const box = conteudo && conteudo.querySelector('.cad-geo__tabela'); if (!box) return;
    box.style.height = ''; box.style.flex = '';
    const linha = box.querySelector('tbody tr'); const cab = box.querySelector('thead');
    if (!linha || !cab || !box.clientHeight) return;
    const h = linha.getBoundingClientRect().height; const c = cab.getBoundingClientRect().height;
    box.style.scrollPaddingTop = `${c}px`;
    if (box.scrollHeight <= box.clientHeight + 1) return; // todas as linhas cabem
    const n = Math.max(1, Math.floor((box.clientHeight - c) / h));
    const borda = box.offsetHeight - box.clientHeight; // a linha de cima da área
    box.style.flex = 'none'; box.style.height = `${c + n * h + borda}px`;
  }
  // Clique fora da caixa do filtro Talhão aberta: fecha (também no mapa)
  document.addEventListener('click', (e) => {
    document.querySelectorAll('.cad .cal-filtro[open]').forEach((d) => { if (!d.contains(e.target)) { d.open = false; caixaFiltro.filtroAberto = null; } });
    document.querySelectorAll('.cad .cad-tipo[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  }, true);
  document.addEventListener('keydown', (e) => {
    const aberto = e.key === 'Escape' && document.querySelector('.cad .cad-tipo[open]');
    if (aberto) { aberto.open = false; aberto.querySelector('summary').focus(); }
  });
  window.addEventListener('resize', () => { if (ui.guia === 'talhoes' && location.hash.startsWith('#/cadastros')) ajustarTabela(); });

  // Recolher a lista dá a largura toda ao mapa
  function alternarLista() {
    ui.listaRecolhida = !ui.listaRecolhida;
    const sec = conteudo.querySelector('.cad-geo'); const lista = conteudo.querySelector('#cad-geo-lista');
    if (!sec || !lista) return;
    sec.classList.toggle('cad-geo--recolhida', ui.listaRecolhida);
    lista.hidden = ui.listaRecolhida;
    const faixa = conteudo.querySelector('.cad-geo__faixa'); const mostrar = faixa && faixa.querySelector('.cad-geo__mostrar');
    if (faixa) faixa.hidden = !ui.listaRecolhida;
    if (!ui.listaRecolhida) ajustarTabela();
    (ui.listaRecolhida ? mostrar : lista.querySelector('.cad-geo__alternar'))?.focus();
    if (mapa) { mapa.invalidateSize({ pan: false }); if (!edicao) enquadrar(true); }
  }

  // ----- Desenhar e editar o polígono -----
  // Cantos da camada: o polígono traz um anel ([[...]]); a linha do desenho em andamento, a lista direto
  const coordsDe = (camada) => { const ll = camada.getLatLngs(); return (Array.isArray(ll[0]) ? ll[0] : ll).map((p) => [Number(p.lat.toFixed(7)), Number(p.lng.toFixed(7))]); };
  const podeDesenhar = () => {
    if (mapa && mapa.pm) return true;
    Aviso.mostrar('O desenho no mapa precisa de conexão com a internet.'); return false;
  };
  // Na edição, a camada pode ter várias partes (e buracos): os anéis vêm sempre como lista de partes
  const partesLL = (camada) => { const ll = camada.getLatLngs(); return L.LineUtil.isFlat(ll) ? [[ll]] : L.LineUtil.isFlat(ll[0]) ? [ll] : ll; };
  const ponto = (p) => [Number(p.lat.toFixed(7)), Number(p.lng.toFixed(7))];
  // Desenho da camada em edição, na mesma forma gravada: um anel só ou [[contorno, buracos...], ...]
  function coordsEdicao(camada) {
    const ps = partesLL(camada).map((pt) => pt.map((anel) => anel.map(ponto)));
    return ps.length === 1 && ps[0].length === 1 ? ps[0][0] : ps;
  }
  const invade = () => !!(edicao && edicao.camada && edicao.modo === 'editar' && Geo.partesSeInvadem(coordsEdicao(edicao.camada)));
  const cruza = () => !!(edicao && edicao.camada && edicao.camada.pm.hasSelfIntersection && edicao.camada.pm.hasSelfIntersection());
  // parte que invade outra vem primeiro: a ferramenta do mapa também acusa "linhas cruzadas" nesse caso
  const MSG_SOBREPOE = 'As partes do polígono se sobrepõem. Ajuste os vértices para salvar.';
  const erroDesenho = () => (invade() ? MSG_SOBREPOE
    : cruza() ? 'As linhas do polígono se cruzam. Ajuste os vértices para salvar.' : '');

  // Apaga os outros talhões para o escolhido ficar em destaque
  function destacar(nome) {
    ui.talhao = nome; ui.selecionados.clear(); ui.selecionados.add(nome);
    Object.entries(camadas).forEach(([t, c]) => { if (t !== nome) c.setStyle(ESTILO_APAGADO); });
    marcarLinha(nome, true);
    mapa.getContainer().classList.add('cad-mapa--editando');
    pintarAcoes();
  }

  function iniciarDesenho(nome) {
    if (!nome || !podeDesenhar()) return;
    sairDaEdicao();
    edicao = { talhao: nome, modo: 'desenhar', novo: true, pontos: [] };
    destacar(nome);
    mapa.on('pm:drawstart', aoComecarDesenho);
    mapa.on('pm:create', aoTerminarDesenho);
    mapa.pm.enableDraw('Polygon', { snappable: true, snapDistance: 15, allowSelfIntersection: false, finishOn: null, tooltips: false,
      templineStyle: { color: '#ffd400' }, hintlineStyle: { color: '#ffd400', dashArray: [5, 5] }, pathOptions: { ...ESTILO_EDICAO } });
    document.addEventListener('keydown', escNoDesenho);
    pintarBarra();
  }
  // Esc cancela o desenho (sem a faixa embaixo do mapa durante o desenho, não há botão Cancelar)
  function escNoDesenho(e) {
    if (e.key !== 'Escape' || !edicao || edicao.modo !== 'desenhar') return;
    e.preventDefault(); sairDaEdicao();
  }
  function aoComecarDesenho({ workingLayer }) {
    const ler = () => { if (edicao && edicao.modo === 'desenhar') { edicao.pontos = coordsDe(workingLayer); pintarBarra(); } };
    workingLayer.on('pm:vertexadded', ler);
    edicao.ler = ler;
  }
  function aoTerminarDesenho({ layer }) {
    mapa.off('pm:drawstart', aoComecarDesenho); mapa.off('pm:create', aoTerminarDesenho);
    document.removeEventListener('keydown', escNoDesenho);
    if (!edicao) { layer.remove(); return; }
    // Fechou o polígono (clique no primeiro canto ou Salvar): grava direto, sem passar pela edição.
    // Para ajustar depois, Editar
    edicao.modo = 'editar'; edicao.camada = layer;
    salvarEdicao();
  }
  function desfazerPonto() {
    const d = mapa && mapa.pm && mapa.pm.Draw && mapa.pm.Draw.Polygon;
    if (d && d._removeLastVertex) { d._removeLastVertex(); if (edicao && edicao.ler) edicao.ler(); }
  }

  // na edição também se troca o talhão da geometria (campo Talhão na barra embaixo do mapa ou clique no
  // polígono). Talhão com várias partes: os vértices de todas as partes se editam
  function iniciarEdicao(nome) {
    if (!nome || !podeDesenhar()) return;
    if (edicao && edicao.talhao === nome) return;
    sairDaEdicao();
    const camada = camadas[nome]; if (!camada) return;
    edicao = { talhao: nome, destino: nome, modo: 'editar', novo: false, camada };
    destacar(nome);
    camada.setStyle(ESTILO_EDICAO); semDica(camada);
    mapa.fitBounds(camada.getBounds(), { padding: [40, 40], maxZoom: 17 });
    ligarEdicao(camada);
  }

  // Tira a dica do polígono em edição. O Leaflet não desliga a dica ao receber foco (clique no polígono),
  // o que dava erro no console; por isso o foco é desligado junto
  function semDica(camada) {
    camada.closeTooltip(); camada.unbindTooltip();
    const el = camada.getElement && camada.getElement(); if (el) L.DomEvent.off(el, 'focus');
  }

  // Clicar no polígono sem talhão abre a edição dele, já com "Nenhum talhão" no campo Talhão
  function iniciarEdicaoSolto(i) {
    if (!podeDesenhar()) return;
    sairDaEdicao();
    const camada = camadasSoltas[i]; const coords = soltos()[i]; if (!camada || !coords) return;
    edicao = { talhao: null, solto: i, destino: '', modo: 'editar', novo: false, camada };
    ui.talhao = null; ui.selecionados.clear(); marcarLinha(null, false);
    Object.values(camadas).forEach((c) => c.setStyle(ESTILO_APAGADO));
    mapa.getContainer().classList.add('cad-mapa--editando');
    camada.setStyle(ESTILO_EDICAO); semDica(camada);
    mapa.fitBounds(camada.getBounds(), { padding: [40, 40], maxZoom: 17 });
    pintarAcoes();
    ligarEdicao(camada);
  }

  // Lista dos talhões da fazenda para trocar o talhão da geometria em edição: a mesma da importação (busca, "Sem
  // geometria" e área). Abre embaixo do campo Talhão (ancora: elemento) ou no ponto do clique no polígono ({x, y}).
  // Talhão que já tem geometria pode ser escolhido: ao salvar, a geometria dele é substituída
  let listaEdicao = null;
  function fecharListaEdicao() {
    if (!listaEdicao) return;
    document.removeEventListener('mousedown', listaEdicao.fora);
    listaEdicao.painel.remove(); listaEdicao = null;
    conteudo?.querySelector('#cad-edicao-talhao')?.setAttribute('aria-expanded', 'false');
  }
  function abrirTalhaoDaEdicao(ancora) {
    if (!edicao || edicao.novo) return;
    if (listaEdicao) { fecharListaEdicao(); if (ancora.getBoundingClientRect) return; }
    const painel = document.createElement('div');
    painel.className = 'cad-escolha__painel';
    painel.innerHTML = `
      <div class="cad-escolha__busca">${Icones.busca}<input type="text" placeholder="Buscar talhão..." aria-label="Buscar talhão" autocomplete="off"></div>
      <div class="cad-escolha__lista" role="listbox" aria-label="Talhões do ${ERP}"></div>`;
    document.body.appendChild(painel);
    const r = ancora.getBoundingClientRect ? ancora.getBoundingClientRect() : { left: ancora.x, top: ancora.y, bottom: ancora.y, width: 0 };
    const largura = Math.max(r.width, 300);
    painel.style.width = `${largura}px`;
    painel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - largura - 8))}px`;
    if (innerHeight - r.bottom < 360 && r.top > innerHeight - r.bottom) painel.style.bottom = `${innerHeight - r.top + 4}px`;
    else painel.style.top = `${r.bottom + 4}px`;
    const lista = painel.querySelector('.cad-escolha__lista'); const busca = painel.querySelector('input');
    const pintarLista = () => {
      const q = Util.normalizar(busca.value).trim();
      const ts = talhoesDa().filter((t) => !q || Util.normalizar(t.nome).includes(q));
      // sem a opção "Nenhum talhão": a geometria sempre fica com um talhão
      lista.innerHTML = (ts.length ? `<div class="cad-escolha__grupo" role="presentation"><span>Talhão</span><span>Área</span></div>${ts.map((t) => {
        const atual = t.nome === edicao.destino;
        return `<button class="cad-escolha__item ${atual ? 'cad-escolha__item--atual' : ''}" type="button" role="option" data-valor="${esc(t.nome)}" aria-selected="${atual}">
          <span class="cad-escolha__nome">${esc(t.nome)}${!temGeo(t.nome) ? '<span class="cad-imp__tag">Sem geometria</span>' : ''}</span>
          <span class="cad-escolha__area">${n1(t.area)} ha</span></button>`;
      }).join('')}` : `<p class="cad-escolha__vazio">Nada encontrado com "${esc(busca.value.trim())}".</p>`);
    };
    pintarLista();
    lista.querySelector('.cad-escolha__item--atual')?.scrollIntoView({ block: 'nearest' });
    busca.addEventListener('input', pintarLista);
    lista.addEventListener('click', (e) => {
      const b = e.target.closest('.cad-escolha__item'); if (!b || !edicao) return;
      edicao.destino = b.dataset.valor; fecharListaEdicao(); pintarBarra();
      conteudo?.querySelector('#cad-edicao-talhao')?.focus();
    });
    painel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fecharListaEdicao(); } });
    const btn = conteudo?.querySelector('#cad-edicao-talhao'); if (btn) btn.setAttribute('aria-expanded', 'true');
    const fora = (e) => { if (!painel.contains(e.target) && !(btn && btn.contains(e.target))) fecharListaEdicao(); };
    listaEdicao = { painel, fora };
    setTimeout(() => document.addEventListener('mousedown', fora), 0);
    busca.focus();
  }
  // Cantos (bolinha branca): arrastar move, botão direito remove; o que fazem aparece ao passar o mouse.
  // Criar canto como no QGIS: ao passar o mouse sobre um lado, o lado se destaca e um "+" acompanha o mouse;
  // o clique cria o canto exatamente ali. Sem os pontos fixos no meio dos lados (hideMiddleMarkers)
  const OPCOES_EDICAO = { allowSelfIntersection: true, snappable: true, snapDistance: 12, draggable: false, removeVertexOn: 'contextmenu', hideMiddleMarkers: true };
  function ligarEdicao(camada) {
    camada.pm.enable(OPCOES_EDICAO);
    camada.on('pm:markerdrag pm:edit pm:vertexadded pm:vertexremoved', () => { pintarBarra(); setTimeout(dicasDosPontos, 0); });
    camada.on('pm:markerdragstart', () => { arrastandoCanto = true; esconderFantasma(); });
    camada.on('pm:markerdragend', () => { arrastandoCanto = false; });
    pintarBarra(); dicasDosPontos();
  }
  function dicasDosPontos() {
    if (!mapa) return;
    mapa.getContainer().querySelectorAll('.marker-icon').forEach((m) => { m.title = 'Arraste para mover o vértice · botão direito para remover'; });
  }

  let fantasma = null; let ladoRealce = null; let alvoCanto = null; let arrastandoCanto = false;
  const aneisDe = (camada) => partesLL(camada).flat(1);
  function ligarCriarCanto(el) {
    mapa.on('mousemove', aoMoverNaEdicao);
    el.addEventListener('mouseleave', esconderFantasma);
  }
  function aoMoverNaEdicao(e) {
    if (!edicao || edicao.modo !== 'editar' || !edicao.camada || arrastandoCanto) { esconderFantasma(); return; }
    const p = mapa.latLngToLayerPoint(e.latlng);
    let melhor = null;
    for (const [r, anel] of aneisDe(edicao.camada).entries()) {
      for (let i = 0; i < anel.length; i++) {
        const a = mapa.latLngToLayerPoint(anel[i]); const b = mapa.latLngToLayerPoint(anel[(i + 1) % anel.length]);
        if (p.distanceTo(a) < 12) { esconderFantasma(); return; } // em cima de um canto: vale o canto
        const q = L.LineUtil.closestPointOnSegment(p, a, b); const d = p.distanceTo(q);
        if (d < 10 && (!melhor || d < melhor.d)) melhor = { d, r, i, q, a, b };
      }
    }
    if (!melhor) { esconderFantasma(); return; }
    const ll = mapa.layerPointToLatLng(melhor.q);
    alvoCanto = { r: melhor.r, i: melhor.i, ll };
    if (!fantasma) {
      ladoRealce = L.polyline([], { color: '#ffd400', weight: 10, opacity: 0.45, interactive: false, pmIgnore: true }).addTo(mapa);
      fantasma = L.marker(ll, { pmIgnore: true, keyboard: false, zIndexOffset: 1000, title: 'Clique para criar um vértice aqui',
        icon: L.divIcon({ className: 'cad-mais', html: '+', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(mapa)
        .on('click', (ev) => { L.DomEvent.stopPropagation(ev); criarCanto(); });
    }
    fantasma.setLatLng(ll);
    ladoRealce.setLatLngs([mapa.layerPointToLatLng(melhor.a), mapa.layerPointToLatLng(melhor.b)]);
  }
  function esconderFantasma() {
    if (fantasma) { fantasma.remove(); fantasma = null; }
    if (ladoRealce) { ladoRealce.remove(); ladoRealce = null; }
    alvoCanto = null;
  }
  function criarCanto() {
    if (!edicao || !edicao.camada || !alvoCanto) return;
    const c = edicao.camada; const ll = c.getLatLngs(); const anel = aneisDe(c)[alvoCanto.r];
    anel.splice(alvoCanto.i + 1, 0, alvoCanto.ll);
    esconderFantasma();
    c.pm.disable(); c.setLatLngs(ll); c.pm.enable(OPCOES_EDICAO);
    pintarBarra(); setTimeout(dicasDosPontos, 0);
  }

  // Sai do desenho ou da edição sem gravar: o mapa volta ao desenho gravado (o talhão continua selecionado)
  function sairDaEdicao() {
    esconderFantasma(); fecharListaEdicao();
    if (mapa) mapa.getContainer().querySelector('.aviso--dentro')?.remove(); // aviso de sobreposição sai junto
    document.removeEventListener('keydown', escNoDesenho);
    if (!edicao) return;
    const e = edicao; edicao = null;
    if (mapa && mapa.pm) {
      mapa.pm.disableDraw();
      mapa.off('pm:drawstart', aoComecarDesenho); mapa.off('pm:create', aoTerminarDesenho);
    }
    if (e.camada && e.camada.pm) { e.camada.pm.disable(); e.camada.off('pm:markerdrag pm:edit pm:vertexadded pm:vertexremoved'); }
    if (e.novo && e.camada) e.camada.remove();
    if (!e.novo && e.camada && e.solto !== undefined) {
      const coords = soltos()[e.solto];
      if (coords) { e.camada.setLatLngs(coords); e.camada.bindTooltip(dicaSolto(coords), { sticky: true, direction: 'top', className: 'mapa-detalhe' }); }
    } else if (!e.novo && e.camada) {
      const g = Geo.daFazenda(ui.fazenda);
      e.camada.setLatLngs(g[e.talhao]);
      e.camada.bindTooltip(dicaPoligono(e.talhao, g[e.talhao]), { sticky: true, direction: 'top', className: 'mapa-detalhe' });
    }
    Object.entries(camadas).forEach(([t, c]) => c.setStyle(estiloDe(t)));
    camadasSoltas.forEach((c) => c.setStyle(ESTILO_SOLTO));
    if (mapa) mapa.getContainer().classList.remove('cad-mapa--editando');
    marcarLinha(ui.talhao, false);
    pintarAcoes();
    pintarBarra();
  }

  function salvarEdicao() {
    if (!edicao || !edicao.camada) return;
    esconderFantasma(); fecharListaEdicao();
    // parte que invade outra: o Salvar fica ativo até a primeira tentativa; ao clicar, o aviso aparece no mapa e fica
    // até a pessoa clicar em outro ponto do mapa; o Salvar fica desativado enquanto a sobreposição continuar
    if (edicao.modo === 'editar' && invade()) {
      edicao.tentouSalvar = true;
      const aviso = Aviso.mostrar(MSG_SOBREPOE, { dentro: mapa.getContainer(), fixo: true });
      const tirar = () => { aviso.remove(); mapa.getContainer().removeEventListener('pointerdown', tirar, true); };
      setTimeout(() => mapa.getContainer().addEventListener('pointerdown', tirar, true), 0);
      pintarBarra(); return;
    }
    const erro = edicao.modo === 'editar' ? erroDesenho() : '';
    if (erro) { pintarBarra(erro); return; }
    const g = Geo.daFazenda(ui.fazenda); const solto = edicao.solto;
    const coords = coordsEdicao(edicao.camada);
    const aneis = Geo.partes(coords).flat(1);
    if (!aneis.length || aneis.some((a) => a.length < 3)) { pintarBarra('O polígono precisa de pelo menos 3 vértices.'); return; }
    const nome = edicao.talhao; const novo = edicao.novo; const destino = edicao.destino ?? nome;
    if (edicao.camada.pm) edicao.camada.pm.disable(); edicao = null;
    if (solto !== undefined) { // polígono sem talhão: continua sem talhão ou passa para o talhão escolhido
      if (destino === '') { soltos()[solto] = coords; salvo('Polígono sem talhão atualizado'); redesenhar(); return; }
      const substitui = !!g[destino];
      soltos().splice(solto, 1); g[destino] = coords;
      ui.selecionados.clear(); ui.selecionados.add(destino); ui.talhao = destino;
      salvo(`Polígono ligado ao ${destino}`); redesenhar();
      Aviso.mostrar(`Polígono ligado ao ${esc(destino)}${substitui ? ' (a geometria anterior do ' + esc(destino) + ' foi substituída)' : ''} · ${n1(Geo.areaHa(coords))} ha de área geométrica`);
      return;
    }
    if (destino === '') { // Nenhum talhão: o polígono fica no mapa sem talhão, para ser ligado a outro talhão depois
      delete g[nome]; soltos().push(coords);
      ui.selecionados.clear(); ui.talhao = null;
      salvo(`Polígono do ${nome} ficou sem talhão`); redesenhar();
      Aviso.mostrar(`O polígono do ${esc(nome)} ficou sem talhão. Clique nele no mapa para ligar a outro talhão.`);
      return;
    }
    if (destino !== nome) {
      // a geometria passa para o outro talhão; se ele já tinha geometria, ela é substituída
      const substitui = !!g[destino];
      delete g[nome]; g[destino] = coords;
      ui.selecionados.clear(); ui.selecionados.add(destino); ui.talhao = destino;
      salvo(`Geometria passou do ${nome} para o ${destino}`); redesenhar();
      Aviso.mostrar(`Geometria do ${esc(nome)} passou para o ${esc(destino)}${substitui ? ' (a geometria anterior do ' + esc(destino) + ' foi substituída)' : ''} · ${n1(Geo.areaHa(coords))} ha de área geométrica`);
      return;
    }
    g[nome] = coords;
    salvo(novo ? `Polígono de ${nome} salvo` : `Polígono de ${nome} atualizado`); redesenhar();
    Aviso.mostrar(`${novo ? 'Polígono salvo' : 'Polígono atualizado'}: ${esc(nome)} · ${n1(Geo.areaHa(coords))} ha de área geométrica`);
  }

  // Excluir o polígono: do talhão em edição ou dos selecionados (botão Excluir da barra; em lote).
  // Talhão selecionado sem polígono é ignorado. Confirmação e Desfazer valem para todos de uma vez
  function excluirPoligono() {
    if (edicao && edicao.novo) return;
    if (edicao && edicao.solto !== undefined) {
      const i = edicao.solto;
      Modal.confirmar({ titulo: 'Excluir o polígono sem talhão?', botoes: [{ rotulo: 'Cancelar' }, { rotulo: 'Excluir', classe: 'perigo', acao: () => {
        if (edicao && edicao.camada && edicao.camada.pm) edicao.camada.pm.disable();
        edicao = null; soltos().splice(i, 1); salvo('Polígono sem talhão excluído'); redesenhar();
      } }] });
      return;
    }
    const f = ui.fazenda; const g = Geo.daFazenda(f);
    const nomes = (edicao ? [edicao.talhao] : [...ui.selecionados]).filter((n) => g[n]);
    if (!nomes.length) return;
    const um = nomes.length === 1;
    Modal.confirmar({
      // só a quantidade, sem os nomes dos talhões e sem texto explicativo
      titulo: `Excluir o polígono de ${nomes.length} ${um ? 'talhão' : 'talhões'}?`,
      botoes: [{ rotulo: 'Cancelar' }, { rotulo: 'Excluir', classe: 'perigo', acao: () => {
        if (edicao && edicao.camada) edicao.camada.pm.disable();
        edicao = null;
        nomes.forEach((n) => delete g[n]);
        const rotulo = um ? `Polígono de ${nomes[0]}` : `${nomes.length} polígonos`;
        // sem o aviso com Desfazer (a confirmação já protege a exclusão)
        salvo(`${rotulo} ${um ? 'excluído' : 'excluídos'}`); redesenhar();
      } }]
    });
  }

  // Unir polígonos: os polígonos dos talhões selecionados viram as partes de um talhão só, escolhido pela
  // pessoa entre eles; os demais ficam sem geometria. As divisas entre as partes ficam (sem fundir os contornos)
  function unirPoligonos() {
    const f = ui.fazenda; const g = Geo.daFazenda(f);
    const nomes = talhoesDa().map((t) => t.nome).filter((n) => ui.selecionados.has(n) && g[n]);
    if (nomes.length < 2) return;
    let alvo = ui.talhao && nomes.includes(ui.talhao) ? ui.talhao : nomes[0];
    const modal = Modal.abrir(`
      <div class="modal__corpo">
        <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        <h2 class="modal__titulo" id="modal-titulo">Unir polígonos</h2>
        <p class="modal__subtitulo">Selecione o talhão que receberá a geometria resultante da união. Os demais ficarão sem geometria.</p>
        <div class="cad-unir" role="radiogroup" aria-label="Talhão que fica com os polígonos unidos">
          <div class="cad-unir__cab" aria-hidden="true"><span>Talhão</span><span>Área geométrica</span></div>
          ${nomes.map((n) => `<label class="cad-unir__linha"><input type="radio" name="cad-unir" value="${esc(n)}" ${n === alvo ? 'checked' : ''}>
            <strong>${esc(n)}</strong><span class="cad-unir__ha">${n1(Geo.areaHa(g[n]))} ha</span></label>`).join('')}
        </div>
        <p class="cad-unir__total">Área total: <strong>${n1(nomes.reduce((s, n) => s + Geo.areaHa(g[n]), 0))} ha</strong></p>
      </div>
      <div class="modal__rodape">
        <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
        <button class="botao botao--primario" type="button" id="unir-confirmar">Unir</button>
      </div>`, { classe: 'modal--cad-unir' });
    const raiz = modal.elemento;
    raiz.querySelectorAll('input[name="cad-unir"]').forEach((r) => r.addEventListener('change', () => { alvo = r.value; }));
    raiz.querySelector('#unir-confirmar').addEventListener('click', () => {
      const partes = nomes.flatMap((n) => Geo.partes(g[n]));
      nomes.forEach((n) => delete g[n]);
      g[alvo] = partes;
      ui.selecionados.clear(); ui.selecionados.add(alvo); ui.talhao = alvo;
      modal.fechar(); salvo(`Polígonos unidos no ${alvo}`); redesenhar();
      Aviso.mostrar(`Polígonos unidos no talhão ${esc(alvo)} · Área total: ${n1(Geo.areaHa(partes))} ha`);
    });
  }

  // Dividir polígono: só no talhão selecionado com mais de uma parte. Cada parte aparece numerada no mapa e
  // na lista, e a pessoa escolhe o talhão de cada uma (todas começam no talhão de origem). As partes que ficam no mesmo
  // talhão continuam juntas; o talhão de destino que já tem geometria fica só com as partes recebidas
  function dividirPoligono() {
    const f = ui.fazenda; const g = Geo.daFazenda(f);
    const origem = ui.selecionados.size === 1 ? [...ui.selecionados][0] : null;
    if (!origem || !g[origem] || Geo.quantasPartes(g[origem]) < 2) return;
    const partes = Geo.partes(g[origem]); const destino = partes.map(() => origem);
    const ts = talhoesDa();
    const opcoes = (i) => ts.map((t) => `<option value="${esc(t.nome)}" ${t.nome === destino[i] ? 'selected' : ''}>${esc(t.nome)}${t.nome !== origem && g[t.nome] ? ' · substitui a geometria' : t.nome !== origem ? ' · sem geometria' : ''}</option>`).join('');
    const modal = Modal.abrir(`
      <div class="modal__corpo">
        <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        <h2 class="modal__titulo" id="modal-titulo">Dividir polígono · ${esc(origem)}</h2>
        <p class="modal__subtitulo">Selecione o talhão que receberá cada parte do polígono. As partes atribuídas ao mesmo talhão permanecerão unidas.</p>
        <div class="cad-dividir">
          <table class="tabela cad-dividir__tabela">
            <thead><tr><th>Parte</th><th class="tabela__numero">Área (ha)</th><th>Talhão</th></tr></thead>
            <tbody>${partes.map((pt, i) => `<tr><td><span class="cad-dividir__num">${i + 1}</span></td>
              <td class="tabela__numero">${n1(Geo.areaHa([pt]))}</td>
              <td><select class="campo__controle" data-i="${i}" aria-label="Talhão da parte ${i + 1}">${opcoes(i)}</select></td></tr>`).join('')}</tbody>
          </table>
          <div id="dividir-mapa" class="cad-mapa cad-dividir__mapa"></div>
        </div>
      </div>
      <div class="modal__rodape">
        <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
        <button class="botao botao--primario" type="button" id="dividir-confirmar" disabled title="Escolha outro talhão para pelo menos uma parte">Dividir</button>
      </div>`, { classe: 'modal--cad-largo modal--cad-dividir' });
    const raiz = modal.elemento; const botao = raiz.querySelector('#dividir-confirmar');
    let mapaDiv = null; let camadas = [];
    const pintarMapa = () => camadas.forEach((c, i) => c.setStyle(destino[i] === origem
      ? { color: '#ffffff', weight: 2, fillColor: '#1baf7a', fillOpacity: 0.5 }
      : { color: '#ffd400', weight: 2.5, fillColor: '#ffd400', fillOpacity: 0.35 }));
    raiz.querySelectorAll('select[data-i]').forEach((sel) => sel.addEventListener('change', () => {
      destino[Number(sel.dataset.i)] = sel.value;
      const muda = destino.some((d) => d !== origem);
      botao.disabled = !muda; botao.title = muda ? '' : 'Escolha outro talhão para pelo menos uma parte';
      pintarMapa();
    }));
    if (window.L) {
      mapaDiv = L.map(raiz.querySelector('#dividir-mapa'), { zoomControl: true });
      L.tileLayer(SATELITE, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' }).addTo(mapaDiv);
      camadas = partes.map((pt, i) => {
        const c = L.polygon(pt, {}).addTo(mapaDiv).bindTooltip(() => `Parte ${i + 1} · ${n1(Geo.areaHa([pt]))} ha → ${destino[i] === '' ? 'Nenhum talhão' : esc(destino[i])}`, { sticky: true, className: 'mapa-detalhe' });
        L.marker(Geo.centro([pt]), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'cad-dividir__rotulo', html: String(i + 1), iconSize: null }) }).addTo(mapaDiv);
        return c;
      });
      pintarMapa();
      setTimeout(() => { mapaDiv.invalidateSize(); mapaDiv.fitBounds(L.latLngBounds(Geo.pontos(g[origem])), { padding: [24, 24] }); }, 0);
    } else raiz.querySelector('#dividir-mapa').innerHTML = `<p class="mapa__sem">${Icones.info} Mapa indisponível: sem conexão com a internet.</p>`;
    botao.addEventListener('click', () => {
      const porTalhao = new Map(); const semTalhao = [];
      partes.forEach((pt, i) => { if (destino[i] === '') semTalhao.push(pt); else porTalhao.set(destino[i], [...(porTalhao.get(destino[i]) || []), pt]); });
      if (!porTalhao.has(origem)) delete g[origem];
      semTalhao.forEach((pt) => soltos().push(pt.length === 1 ? pt[0] : [pt]));
      porTalhao.forEach((ps, n) => { g[n] = ps.length === 1 && ps[0].length === 1 ? ps[0][0] : ps; });
      ui.selecionados.clear(); porTalhao.forEach((_, n) => ui.selecionados.add(n)); ui.talhao = origem;
      if (mapaDiv) mapaDiv.remove();
      const n = porTalhao.size; const k = semTalhao.length;
      modal.fechar(); salvo(`Polígono do ${origem} dividido`); redesenhar();
      Aviso.mostrar(`Polígono do ${esc(origem)} dividido${n ? ` em ${n} ${n === 1 ? 'talhão' : 'talhões'}` : ''}${k ? `${n ? ' e' : ''} ${k} ${k === 1 ? 'parte sem talhão' : 'partes sem talhão'}` : ''}`);
    });
  }

  // Barra embaixo do mapa, só durante o desenho ou a edição: o que está sendo feito, a área ao vivo e os botões
  function pintarBarra(erro = '') {
    const el = conteudo && conteudo.querySelector('#cad-edicao'); if (!el) return;
    if (!edicao) { el.className = 'cad-edicao'; el.innerHTML = ''; return; }
    const problema = edicao.modo === 'editar' && !invade() ? erroDesenho() : ''; // sobreposição só avisa ao Salvar
    const seCruza = !!problema || !!(edicao.tentouSalvar && invade()); // depois da tentativa com sobreposição, Salvar desativado
    const aviso = erro || problema;
    el.className = 'cad-edicao cad-edicao--ativa';
    // Desenho: a orientação fica na faixa embaixo do mapa durante todo o desenho e some quando o
    // polígono é criado (clique no primeiro vértice, que já grava) ou cancelado (Esc)
    if (edicao.modo === 'desenhar') {
      el.className = 'cad-edicao cad-edicao--ativa cad-edicao--desenho';
      el.innerHTML = `<p class="cad-edicao__titulo">${Icones.poligono}<span>Clique no mapa para definir os vértices do polígono e finalize clicando no primeiro ponto. Pressione Esc para cancelar o desenho.</span></p>`;
      return;
    }
    // Edição: só "Editando T04", sem as áreas e sem Excluir polígono (excluir fica no ícone da barra)
    // Uma linha só, fundo branco. "Editando polígono" · Talhão (vazio: "Selecionar talhão")
    // · Cancelar e Salvar. Sem orientação embaixo: o campo já diz o que fazer; o amarelo fica só no polígono do mapa
    const destino = edicao.destino ?? edicao.talhao;
    el.innerHTML = `<div class="cad-edicao__info">
           <p class="cad-edicao__titulo">${Icones.lapis}<strong>Editando polígono</strong>
             <span class="cad-edicao__divisor" aria-hidden="true"></span>
             <span class="cad-edicao__talhao"><span id="cad-edicao-talhao-rotulo">Talhão</span>
               <button class="cad-escolha ${destino === '' ? 'cad-escolha--vazio' : ''}" type="button" id="cad-edicao-talhao" data-acao="edicao-talhao" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="cad-edicao-talhao-rotulo cad-edicao-talhao">
                 <span>${destino === '' ? 'Selecionar talhão' : esc(destino)}</span>${Icones.abaixo}</button></span>
             ${aviso ? `<span class="cad-erro" role="alert">${aviso}</span>` : ''}</p>
         </div>
         <div class="cad-edicao__acoes">
           <button class="botao botao--secundario botao--p" type="button" data-acao="edicao-cancelar">Cancelar</button>
           <button class="botao botao--primario botao--p" type="button" data-acao="edicao-salvar" ${seCruza ? 'disabled' : ''}>Salvar</button>
         </div>`;
  }

  const campo = (nome, rotulo, valor = '', extra = '') => `<div class="campo"><label class="campo__rotulo" for="cf-${nome}">${rotulo}</label>
    <input class="campo__controle" id="cf-${nome}" name="${nome}" value="${esc(valor)}" autocomplete="off" ${extra}></div>`;
  const lista = (nome, rotulo, opcoes, valor = '', vazio = null) => `<div class="campo"><label class="campo__rotulo" for="cf-${nome}">${rotulo}</label>
    <select class="campo__controle" id="cf-${nome}" name="${nome}">${vazio !== null ? `<option value="">${vazio}</option>` : ''}
      ${opcoes.map((o) => `<option ${o === valor ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
  const igual = (a, b) => Util.normalizar(a).trim() === Util.normalizar(b).trim();

  // ----- Importar geometria: arquivo → conferência (mapa + correspondência com o ERP Compass) → importar -----
  // Só recebe desenho o talhão que já existe no cadastro (vem do ERP). Talhão que não está no cadastro não é criado aqui.
  // O arquivo também substitui o polígono de um talhão que já tem (já vem marcado).
  // Uma importação só: o arquivo vai sempre para a conferência, com a
  // correspondência entre os talhões e os polígonos do arquivo. Com um talhão selecionado e o arquivo com uma linha só,
  // essa linha já vem ligada ao talhão selecionado. Pequena na escolha do arquivo; do tamanho da janela na conferência
  function modalImportar() {
    const f = ui.fazenda; let feicoes = null; let coluna = ''; let mapaImp = null;
    const alvoUm = ui.selecionados.size === 1 ? [...ui.selecionados][0] : '';
    // Janela do tamanho da tela, em duas etapas, como o Criar Plano de Safra: 1 Escolher arquivo ── 2 Associar talhões.
    // Topo (etapas) e rodapé fixos; o tamanho é o mesmo nas duas etapas
    // na etapa 2, a fazenda vai para a faixa de resumo (com os polígonos e o Nome dos talhões)
    const cabecalho = (sub, id, comFazenda = true) => `
          <h2 class="modal__titulo" id="${id}">Importar geometria</h2>
          <p class="modal__subtitulo">${sub}</p>
          ${comFazenda ? `<p class="imp-tela__fazenda">Fazenda: ${esc(f)}</p>` : ''}`;
    const modal = Modal.abrir(`
      <div class="cp-tela imp-tela">
        <header class="cp-tela__topo">
          <ol class="cp-etapas" aria-label="Etapas">
            <li class="cp-etapas__item" data-imp-etapa="1"><span class="cp-etapas__num">1</span> Escolher arquivo</li>
            <li class="cp-etapas__linha" aria-hidden="true"></li>
            <li class="cp-etapas__item" data-imp-etapa="2"><span class="cp-etapas__num">2</span> Associar talhões</li>
          </ol>
          <button class="modal__fechar cp-tela__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        </header>
        <div class="cp-tela__corpo" data-imp-passo="1">
          <div class="cp-tela__miolo">${cabecalho('Selecione os arquivos com as geometrias dos talhões da fazenda.', 'imp-titulo')}
            <div id="imp-arquivo"></div>
          </div>
        </div>
        <div class="cp-tela__corpo imp-tela__passo2" data-imp-passo="2" hidden>
          <div class="cp-tela__miolo imp-tela__miolo2">${cabecalho('Associe os polígonos importados aos talhões cadastrados.', 'imp-titulo-2', false)}
            <div id="imp-corpo"></div>
          </div>
        </div>
        <div class="modal__rodape cp-tela__rodape">
          <button class="botao botao--secundario cp-tela__voltar" type="button" id="imp-voltar" data-imp-so="2" hidden>${Icones.anterior} Voltar</button>
          <p class="cad-imp__substitui" id="imp-substitui" hidden>${Icones.alerta}<span>Geometria já cadastrada. Ao importar, ela será substituída.</span></p>
          <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
          <button class="botao botao--primario" type="button" id="imp-proximo" data-imp-so="1" disabled>Próximo ${Icones.proxima}</button>
          <button class="botao botao--primario" type="button" id="imp-confirmar" data-imp-so="2" disabled hidden>Importar</button>
        </div>
      </div>`, { classe: 'modal--tela modal--cad-imp modal--imp-tela', idTitulo: 'imp-titulo' });
    const raiz = modal.elemento; const corpo = raiz.querySelector('#imp-corpo');
    const botao = raiz.querySelector('#imp-confirmar'); const proximo = raiz.querySelector('#imp-proximo');
    const avisoSubstitui = raiz.querySelector('#imp-substitui');
    // o erro da etapa 2 não existe mais (a leitura do arquivo é na etapa 1); fica um elemento solto para o código da associação
    const erro = document.createElement('p');

    // Botão Enquadrar abaixo do + e − nos mapas da importação, como no mapa de Talhões
    function botaoEnquadrar(m, titulo, aoClicar) {
      const Enquadrar = L.Control.extend({
        options: { position: 'topleft' },
        onAdd() {
          const b = L.DomUtil.create('button', 'leaflet-bar cad-enquadrar');
          b.type = 'button'; b.title = titulo; b.setAttribute('aria-label', titulo);
          b.innerHTML = Icones.enquadrar;
          L.DomEvent.disableClickPropagation(b);
          L.DomEvent.on(b, 'click', aoClicar);
          return b;
        }
      });
      new Enquadrar().addTo(m);
    }

    // ----- Etapas -----
    let etapa = 1;
    function mostrarEtapa(n) {
      etapa = n;
      raiz.querySelectorAll('[data-imp-passo]').forEach((p) => { p.hidden = Number(p.dataset.impPasso) !== n; });
      raiz.querySelectorAll('[data-imp-so]').forEach((b) => { b.hidden = Number(b.dataset.impSo) !== n; });
      raiz.querySelectorAll('[data-imp-etapa]').forEach((li) => {
        const k = Number(li.dataset.impEtapa);
        li.classList.toggle('cp-etapas__item--ativa', k === n);
        li.classList.toggle('cp-etapas__item--feita', k < n);
        if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      if (n === 1) avisoSubstitui.hidden = true;
    }

    // ----- Etapa 1: Escolher arquivo -----
    // Quadro tracejado com o ícone, "Arraste os arquivos aqui", "ou selecione no computador" e Selecionar arquivos;
    // embaixo, os formatos aceitos e a lista dos arquivos escolhidos (nome, tamanho e X para remover).
    // Uma geometria por vez: um .zip, um .kml, um .kmz ou um shapefile solto (.shp + .shx + .dbf + .prj, escolhidos
    // juntos). Escolher de novo troca a seleção inteira (não soma). A leitura e a validação são feitas na hora: com erro,
    // a mensagem fica embaixo da lista e o Próximo fica desativado
    let arquivos = []; let lidos = null; let versaoArquivos = 0; let versaoAssociada = -1;
    const extDe = (n) => (n.split('.').pop() || '').toLowerCase();
    const completos = ['zip', 'kml', 'kmz'];
    const tamanho = (b) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${n1(b / 1024)} KB` : `${n1(b / 1024 / 1024)} MB`);
    const areaArq = raiz.querySelector('#imp-arquivo');
    areaArq.innerHTML = `
      <div class="cad-arq imp-arq" id="imp-soltar">
        <span class="cad-arq__icone">${Icones.arquivo}</span>
        <span class="imp-arq__divisor" aria-hidden="true"></span>
        <div class="cad-arq__texto"><span class="cad-arq__titulo">Arraste os arquivos aqui</span><span>ou selecione no computador</span></div>
        <label class="botao botao--primario cad-arq__botao" tabindex="0">Selecionar arquivos
          <input type="file" multiple accept=".zip,.shp,.shx,.dbf,.prj,.kml,.kmz" hidden></label>
      </div>
      <div class="imp-formatos"><span class="imp-formatos__selo">Formatos aceitos</span><p>Shapefile (.zip ou .shp + .shx + .dbf + .prj), KML e KMZ.</p></div>
      <div class="imp-arquivos" id="imp-arquivos" hidden>
        <h3 class="cp-secao">Arquivos selecionados</h3>
        <ul class="imp-arquivos__lista" id="imp-lista"></ul>
      </div>
      <p class="cad-erro imp-arquivos__erro" id="imp-erro" role="alert"></p>`;
    const soltar = areaArq.querySelector('#imp-soltar'); const entrada = soltar.querySelector('input');
    const listaArq = areaArq.querySelector('#imp-lista'); const erroArq = areaArq.querySelector('#imp-erro');
    entrada.addEventListener('change', (e) => { acrescentar(e.target.files); e.target.value = ''; });
    soltar.querySelector('.cad-arq__botao').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.click(); } });
    ['dragenter', 'dragover'].forEach((ev) => soltar.addEventListener(ev, (e) => { e.preventDefault(); soltar.classList.add('cad-arq--sobre'); }));
    ['dragleave', 'drop'].forEach((ev) => soltar.addEventListener(ev, (e) => { e.preventDefault(); soltar.classList.remove('cad-arq--sobre'); }));
    soltar.addEventListener('drop', (e) => acrescentar(e.dataTransfer.files));
    // clicar em qualquer ponto do quadro também abre a escolha dos arquivos (o botão já abre sozinho, por ser o rótulo do campo)
    soltar.addEventListener('click', (e) => { if (!e.target.closest('.cad-arq__botao')) entrada.click(); });
    listaArq.addEventListener('click', (e) => {
      const b = e.target.closest('[data-remover]'); if (!b) return;
      arquivos.splice(Number(b.dataset.remover), 1); mudouArquivos();
      (listaArq.querySelector('[data-remover]') || entrada.closest('label')).focus();
    });

    function acrescentar(novos) {
      const lista = [...(novos || [])]; if (!lista.length) return;
      arquivos = lista; // a nova escolha troca a anterior
      mudouArquivos();
    }
    async function mudouArquivos() {
      const v = ++versaoArquivos; lidos = null; proximo.disabled = true; erroArq.textContent = '';
      pintarArquivos();
      if (!arquivos.length) return;
      // mais de uma geometria (ex.: 2 KML, um KML e um .zip, 2 shapefiles): não lê
      const exts = arquivos.map((a) => extDe(a.name));
      const partesRepetidas = ['shp', 'shx', 'dbf', 'prj'].some((x) => exts.filter((e) => e === x).length > 1);
      if (exts.filter((e) => completos.includes(e)).length + (exts.includes('shp') ? 1 : 0) > 1 || partesRepetidas) {
        erroArq.textContent = 'Selecione apenas um arquivo .zip, .kml ou .kmz, ou os quatro arquivos de um shapefile (.shp + .shx + .dbf + .prj).';
        return;
      }
      try {
        const r = await ArquivoGeo.ler(arquivos); // shapefile: .shp, .shx, .dbf e .prj obrigatórios
        if (v !== versaoArquivos) return;
        lidos = r; proximo.disabled = false;
      } catch (e) { if (v === versaoArquivos) erroArq.textContent = e.message || 'Não foi possível ler o arquivo.'; }
    }
    function pintarArquivos() {
      areaArq.querySelector('#imp-arquivos').hidden = !arquivos.length;
      listaArq.innerHTML = arquivos.map((a, i) => `<li class="imp-arquivos__item">
          <span class="imp-arquivos__icone">${Icones.arquivo}</span>
          <span class="imp-arquivos__nome">${esc(a.name)}</span>
          <span class="imp-arquivos__tamanho">${tamanho(a.size)}</span>
          <button class="botao-icone" type="button" data-remover="${i}" title="Remover arquivo" aria-label="Remover ${esc(a.name)}">${Icones.fechar}</button></li>`).join('');
    }

    // Próximo: abre Associar talhões. Com os mesmos arquivos de antes, a associação feita continua; com arquivos
    // trocados, a associação é refeita (nome igual já vem ligado)
    proximo.addEventListener('click', () => {
      if (!lidos) return;
      mostrarEtapa(2);
      if (versaoAssociada === versaoArquivos) { if (mapaImp) mapaImp.invalidateSize(); return; }
      versaoAssociada = versaoArquivos;
      feicoes = lidos.map((x) => ({ ...x }));
      const colunas = [...new Set(feicoes.flatMap((x) => Object.keys(x.atributos)))];
      coluna = ['talh', 'nome', 'name', 'gleba', 'field', 'descr'].map((p) => colunas.find((c) => c.toLowerCase().includes(p))).find(Boolean) || colunas[0] || '';
      feicoes.forEach((x) => { x.area = Geo.areaHa(x.coords); x.alvo = ''; });
      feicoes.forEach((x, i) => ligarPeloNome(x, i));
      // Talhão selecionado e arquivo com uma linha só: a linha já vem ligada ao talhão selecionado
      if (feicoes.length === 1 && alvoUm) { feicoes[0].alvo = alvoUm; feicoes[0].incluir = true; }
      fecharEscolha(); camadasImp = [];
      if (mapaImp) { mapaImp.remove(); mapaImp = null; }
      passoConferir(colunas);
    });
    // Voltar: etapa 1 com os arquivos escolhidos (nada é importado)
    raiz.querySelector('#imp-voltar').addEventListener('click', () => { fecharEscolha(); mostrarEtapa(1); proximo.focus(); });

    // Correspondência com o ERP Compass: cada polígono do arquivo é ligado a um talhão do cadastro. Nome igual
    // (sem diferença de maiúsculas e acentos) já vem ligado; nome diferente fica em "Selecionar talhão" para a pessoa escolher.
    // N polígonos para 1 talhão. Os polígonos com o mesmo nome vão juntos para o talhão desse nome, e a pessoa
    // pode ligar mais polígonos (de nomes diferentes) ao mesmo talhão; ao importar, cada polígono vira uma parte do talhão.
    // toda linha ligada a um talhão já vem marcada, inclusive a que substitui um polígono que já existe (a linha
    // avisa "Substitui o polígono atual"); quem não quiser trocar, desmarca. Antes, a que substituía vinha desmarcada.
    let escolhaAberta = null;
    function fecharEscolha() {
      if (!escolhaAberta) return;
      document.removeEventListener('mousedown', escolhaAberta.fora);
      escolhaAberta.painel.remove(); if (escolhaAberta.btn) escolhaAberta.btn.setAttribute('aria-expanded', 'false');
      escolhaAberta = null;
    }
    const nomeDa = (x, i) => String((coluna && x.atributos[coluna]) || '').trim() || `Polígono ${i + 1}`;
    const talhoesFaz = () => DADOS.talhoes[f] || [];
    const temPoligono = (nome) => !!Geo.daFazenda(f)[nome];
    function ligarPeloNome(x, i) {
      x.nome = nomeDa(x, i);
      const t = talhoesFaz().find((tt) => igual(tt.nome, x.nome));
      x.alvo = t ? t.nome : '';
      x.incluir = !!t;
    }

    // Tabela invertida: uma linha por talhão do ERP Compass (à esquerda, com "Sem geometria" nos que
    // ainda não têm polígono) e, à direita, o polígono do arquivo ligado a ele. Polígonos do arquivo que não ficaram ligados
    // a nenhum talhão aparecem numa nota embaixo da tabela (ficam de fora da importação)
    function passoConferir(colunas) {
      corpo.innerHTML = `
        <div class="imp-faixa">
          <span class="imp-faixa__item">${Icones.fazendaArvores}<span>Fazenda: <strong>${esc(f)}</strong></span></span>
          <strong class="imp-faixa__item">${Icones.camadas}<span>${feicoes.length} ${feicoes.length === 1 ? 'polígono' : 'polígonos'} · ${n1(feicoes.reduce((s, x) => s + x.area, 0))} ha</span></strong>
          <div class="imp-faixa__item imp-faixa__coluna"><span id="imp-coluna-rotulo">Nome dos talhões</span>
            <button class="cad-escolha" type="button" id="imp-coluna" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="imp-coluna-rotulo imp-coluna"></button></div>
        </div>
        <div class="cad-imp">
          <div class="cad-imp__lado">
            <div class="cad-imp__tabela"><table class="tabela cad-imp__corresp">
              <thead><tr>
                <th class="tabela__marcar"><input type="checkbox" id="imp-todos" aria-label="Marcar todos os talhões ligados a um polígono"></th>
                <th>Talhão ERP</th><th class="tabela__numero">Área (ha)</th>
                <th>Talhão no arquivo</th></tr></thead>
              <tbody id="imp-linhas"></tbody></table></div>
          </div>
          <div class="cad-imp__lado-mapa">
            <div id="imp-mapa" class="cad-mapa cad-mapa--p"></div>
            <p class="cad-imp__legenda"><span><i class="cad-imp__cor cad-imp__cor--cadastrado"></i>Talhão cadastrado</span><span><i class="cad-imp__cor cad-imp__cor--sem"></i>Polígono sem talhão</span><span><i class="cad-imp__cor cad-imp__cor--importado"></i>Polígono ligado ao talhão</span></p>
          </div>
        </div>`; // sem a dica embaixo, sem o "N selecionados" e sem o aviso dos polígonos sem talhão
      const linhas = corpo.querySelector('#imp-linhas'); const todos = corpo.querySelector('#imp-todos');
      const lado = corpo.querySelector('.cad-imp__lado'); const box = corpo.querySelector('.cad-imp__tabela');
      // Polígonos do arquivo ligados ao talhão (podem ser vários)
      const doTalhao = (nome) => feicoes.filter((x) => x.alvo === nome);
      const pintar = () => {
        linhas.innerHTML = talhoesFaz().map((t, k) => {
          const xs = doTalhao(t.nome); const tem = temPoligono(t.nome); const ha = xs.reduce((s, x) => s + x.area, 0);
          const nomes = xs.map((x) => x.nome).join(', '); // mais de um polígono: os nomes em lista
          return `<tr>
            <td class="tabela__marcar"><input type="checkbox" data-k="${k}" ${xs.length && xs.every((x) => x.incluir) ? 'checked' : ''} ${xs.length ? '' : 'disabled'}
                 aria-label="Importar a geometria do ${esc(t.nome)}" title="${xs.length ? '' : 'Escolha o polígono do arquivo para poder importar'}"></td>
            <td><strong>${esc(t.nome)}</strong>${!tem ? '<span class="cad-imp__tag">Sem geometria</span>' : xs.length ? '<span class="cad-imp__tag cad-imp__tag--troca" title="O polígono atual deste talhão é substituído pelo do arquivo">Substitui</span>' : ''}</td>
            <td class="tabela__numero">${n1(t.area)}</td>
            <td><button class="cad-escolha ${xs.length ? '' : 'cad-escolha--vazio'}" type="button" data-k="${k}" aria-haspopup="listbox" aria-expanded="false"
                  aria-label="Polígonos do arquivo para o ${esc(t.nome)}: ${xs.length ? esc(nomes) : 'nenhum'}" title="${xs.length > 1 ? `${esc(nomes)} (${n1(ha)} ha)` : ''}">
                  <span>${xs.length ? `${esc(nomes)} <span class="cad-escolha__ha">(${n1(ha)} ha)</span>` : 'Selecionar talhão'}</span>${Icones.abaixo}</button></td></tr>`;
        }).join('');
        const ligados = feicoes.filter((x) => x.alvo);
        const n = ligados.filter((x) => x.incluir).length;
        todos.disabled = !ligados.length;
        todos.checked = ligados.length > 0 && ligados.every((x) => x.incluir);
        todos.indeterminate = n > 0 && !todos.checked;
        botao.disabled = !n; botao.textContent = 'Importar'; // sempre "Importar", sem a contagem (como em Um talhão)
        // Aviso amarelo no rodapé, à esquerda: alguma linha marcada substitui o polígono que o talhão já tem
        avisoSubstitui.hidden = etapa !== 2 || !ligados.some((x) => x.incluir && temPoligono(x.alvo));
        ajustarImp(); pintarMapaImp();
      };
      pintar();
      // Só linhas inteiras na área de rolagem (a altura que sobra no modal),
      // com a rolagem parando no começo de uma linha. Refeito ao pintar e ao mudar o tamanho da janela
      function ajustarImp() {
        const tr = linhas.querySelector('tr'); const cab = box.querySelector('thead');
        if (!tr || !lado.clientHeight) return;
        const h = tr.getBoundingClientRect().height; const c = cab.getBoundingClientRect().height; const borda = box.offsetHeight - box.clientHeight;
        box.style.scrollPaddingTop = `${c}px`;
        const n = Math.max(1, Math.floor((lado.clientHeight - c - borda) / h));
        box.style.maxHeight = `${c + n * h + borda}px`;
      }
      ajustarImp();
      const aoRedimensionar = () => { if (box.isConnected) { ajustarImp(); if (mapaImp) mapaImp.invalidateSize(); } else window.removeEventListener('resize', aoRedimensionar); };
      window.addEventListener('resize', aoRedimensionar);
      linhas.addEventListener('change', (e) => {
        const t = talhoesFaz()[e.target.dataset.k]; const xs = t ? doTalhao(t.nome) : [];
        if (!xs.length || e.target.type !== 'checkbox') return;
        xs.forEach((x) => { x.incluir = e.target.checked; });
        erro.textContent = '';
        pintar();
      });
      linhas.addEventListener('click', (e) => {
        const b = e.target.closest('.cad-escolha'); if (!b) return;
        if (escolhaAberta && escolhaAberta.btn === b) fecharEscolha(); else abrirEscolha(Number(b.dataset.k), b);
      });
      corpo.querySelector('.cad-imp__tabela').addEventListener('scroll', () => fecharEscolha());

      // Lista suspensa (nossa, não a do navegador): busca, uma lista só com o título Talhão · Área (sem os grupos
      // Disponíveis e Já associados nesta importação, nem a etiqueta de onde está ligado; escolher um já associado passa para cá) e a opção de desfazer. Altura limitada, só linhas inteiras; a rolagem para no começo de
      // uma linha. Abre embaixo do botão (ancora: elemento) ou no ponto do clique no mapa (ancora: {x, y})
      // multi: caixinhas; escolher marca ou desmarca e a lista fica aberta (marcados: valores marcados)
      function abrirLista({ ancora, rotulo, placeholder, nenhum, itens, atual, aoEscolher, multi, marcados }) {
        fecharEscolha();
        const painel = document.createElement('div');
        painel.className = 'cad-escolha__painel';
        painel.innerHTML = `
          <div class="cad-escolha__busca">${Icones.busca}<input type="text" placeholder="${placeholder}" aria-label="${placeholder.replace('...', '')}" autocomplete="off"></div>
          <div class="cad-escolha__lista" role="listbox" aria-label="${rotulo}"></div>`;
        raiz.appendChild(painel);
        const r = ancora.getBoundingClientRect ? ancora.getBoundingClientRect() : { left: ancora.x, right: ancora.x, top: ancora.y, bottom: ancora.y, width: 0 };
        const largura = Math.max(r.width, 300); // cabe a etiqueta Sem geometria
        painel.style.width = `${largura}px`;
        painel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - largura - 8))}px`;
        if (innerHeight - r.bottom < 360 && r.top > innerHeight - r.bottom) painel.style.bottom = `${innerHeight - r.top + 4}px`;
        else painel.style.top = `${r.bottom + 4}px`;
        const lista = painel.querySelector('.cad-escolha__lista'); const busca = painel.querySelector('input');
        const sel = (it) => (multi ? marcados().has(it.valor) : it.valor === atual);
        const item = (it) => `<button class="cad-escolha__item ${sel(it) ? 'cad-escolha__item--atual' : ''}" type="button" role="option"
            data-valor="${esc(it.valor)}" aria-selected="${sel(it)}">
            <span class="cad-escolha__nome">${multi ? `<span class="cad-escolha__marca" aria-hidden="true">${sel(it) ? '✓' : ''}</span>` : ''}${esc(it.nome)}${it.semGeo ? '<span class="cad-imp__tag">Sem geometria</span>' : ''}</span>
            <span class="cad-escolha__area">${n1(it.area)} ha</span></button>`;
        const pintarLista = () => {
          const q = Util.normalizar(busca.value).trim();
          const xs = itens().filter((it) => !q || Util.normalizar(it.nome).includes(q));
          const algum = multi ? marcados().size > 0 : atual !== '';
          lista.innerHTML = (algum && !q ? `<button class="cad-escolha__item cad-escolha__limpar" type="button" role="option" data-valor="">${nenhum}</button>` : '')
            + (xs.length ? `<div class="cad-escolha__grupo" role="presentation"><span>Talhão</span><span>Área</span></div>${xs.map(item).join('')}` : '')
            + (xs.length ? '' : `<p class="cad-escolha__vazio">Nada encontrado com "${esc(busca.value.trim())}".</p>`);
          lista.scrollTop = 0;
        };
        pintarLista();
        const marcado = lista.querySelector('.cad-escolha__item--atual'); if (marcado) marcado.scrollIntoView({ block: 'nearest' });
        busca.addEventListener('input', pintarLista);
        lista.addEventListener('click', (e) => {
          const b = e.target.closest('.cad-escolha__item'); if (!b || b.disabled) return;
          const v = b.dataset.valor; aoEscolher(v);
          if (multi && v !== '' && escolhaAberta && escolhaAberta.painel === painel) { // continua aberta, no mesmo lugar da rolagem
            const topo = lista.scrollTop; pintarLista(); lista.scrollTop = topo;
            lista.querySelector(`.cad-escolha__item[data-valor="${v}"]`)?.focus();
          }
        });
        const voltar = () => { if (ancora.focus) ancora.focus(); };
        painel.addEventListener('keydown', (e) => {
          const its = [...lista.querySelectorAll('.cad-escolha__item:not(:disabled)')];
          const pos = its.indexOf(document.activeElement);
          if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fecharEscolha(); voltar(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); (its[pos + 1] || its[0])?.focus(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (pos <= 0) busca.focus(); else its[pos - 1].focus(); }
          else if (e.key === 'Enter' && document.activeElement === busca && its.length === 1) { e.preventDefault(); aoEscolher(its[0].dataset.valor); }
          else if (e.key === 'Tab') fecharEscolha();
        });
        const btn = ancora.setAttribute ? ancora : null;
        if (btn) btn.setAttribute('aria-expanded', 'true');
        const fora = (e) => { const bt = escolhaAberta && escolhaAberta.btn; if (!painel.contains(e.target) && !(bt && bt.contains(e.target))) fecharEscolha(); };
        escolhaAberta = { painel, btn, fora };
        setTimeout(() => document.addEventListener('mousedown', fora), 0);
        busca.focus();
      }

      // Pela tabela: na linha do talhão, marcar os polígonos do arquivo (um ou mais, com caixinhas)
      function abrirEscolha(k, btn) {
        const t = talhoesFaz()[k];
        abrirLista({ ancora: btn, rotulo: 'Polígonos do arquivo', placeholder: 'Buscar talhão...', nenhum: 'Nenhum talhão', multi: true,
          marcados: () => new Set(doTalhao(t.nome).map((x) => String(feicoes.indexOf(x)))),
          itens: () => feicoes.map((x, i) => ({ valor: String(i), nome: x.nome, area: x.area })),
          aoEscolher: (v) => escolher(k, v) });
      }
      // Pelo mapa: clicar no polígono do arquivo abre ali a lista dos talhões do Compass
      // (com a etiqueta Sem geometria nos talhões que ainda não têm polígono, como na tabela)
      function abrirEscolhaMapa(i, ponto) {
        const x = feicoes[i];
        abrirLista({ ancora: ponto, rotulo: 'Talhões do Compass', placeholder: 'Buscar talhão...', nenhum: 'Nenhum talhão', atual: x.alvo || '',
          itens: () => talhoesFaz().map((t) => ({ valor: t.nome, nome: t.nome, area: t.area, semGeo: !temPoligono(t.nome) })),
          aoEscolher: (nome) => {
            // talhão já ligado a outro polígono fica com os dois (um talhão recebe um ou mais polígonos)
            x.alvo = nome; x.incluir = !!nome;
            fecharEscolha(); erro.textContent = ''; pintar();
            const k = talhoesFaz().findIndex((t) => t.nome === nome);
            const linha = k >= 0 && linhas.querySelector(`.cad-escolha[data-k="${k}"]`)?.closest('tr');
            if (linha) { linha.scrollIntoView({ block: 'nearest' }); linha.classList.add('cad-imp__linha--nova'); setTimeout(() => linha.classList.remove('cad-imp__linha--nova'), 1400); }
          } });
      }
      // Marca ou desmarca o polígono i no talhão da linha k; i vazio desliga todos e fecha a lista. Marcar já marca a
      // linha; um polígono ligado a outro talhão passa para este. Com a lista aberta, ela continua presa ao botão da linha
      function escolher(k, i) {
        const t = talhoesFaz()[k];
        const x = i === '' || i === undefined ? null : feicoes[Number(i)];
        if (!x) doTalhao(t.nome).forEach((o) => { o.alvo = ''; o.incluir = false; });
        else if (x.alvo === t.nome) { x.alvo = ''; x.incluir = false; }
        else { x.alvo = t.nome; doTalhao(t.nome).forEach((o) => { o.incluir = true; }); }
        erro.textContent = '';
        if (!x) { fecharEscolha(); pintar(); linhas.querySelector(`.cad-escolha[data-k="${k}"]`)?.focus(); return; }
        pintar();
        const b = linhas.querySelector(`.cad-escolha[data-k="${k}"]`);
        if (escolhaAberta && b) { escolhaAberta.btn = b; b.setAttribute('aria-expanded', 'true'); }
      }
      todos.addEventListener('change', () => { feicoes.forEach((x) => { if (x.alvo) x.incluir = todos.checked; }); pintar(); });
      // Coluna com o nome dos talhões: lista suspensa nossa, sempre visível, com busca, "Nenhum", uma linha
      // e as colunas do arquivo, cada uma com três valores de exemplo. Escolher já aplica (sem Cancelar nem Confirmar)
      const btnColuna = corpo.querySelector('#imp-coluna');
      const exemplos = (c) => {
        const vs = feicoes.map((x) => String(x.atributos[c] ?? '').trim()).filter(Boolean).slice(0, 3);
        return vs.join(vs.some((v) => v.includes(',')) ? '; ' : ', ') || '—';
      };
      const pintarColuna = () => {
        btnColuna.classList.toggle('cad-escolha--vazio', !coluna);
        btnColuna.innerHTML = `<span>${coluna ? esc(coluna) : 'Nenhum'}</span>${Icones.abaixo}`;
      };
      pintarColuna();
      function abrirColunas() {
        fecharEscolha();
        const painel = document.createElement('div');
        painel.className = 'cad-escolha__painel cad-colunas';
        painel.innerHTML = `
          <div class="cad-escolha__busca">${Icones.busca}<input type="text" placeholder="Buscar coluna..." aria-label="Buscar coluna" autocomplete="off"></div>
          <div class="cad-escolha__lista" role="listbox" aria-label="Colunas do arquivo"></div>`;
        raiz.appendChild(painel);
        const r = btnColuna.getBoundingClientRect(); const largura = Math.min(480, innerWidth - 16);
        painel.style.width = `${largura}px`;
        painel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - largura - 8))}px`;
        painel.style.top = `${r.bottom + 4}px`;
        const lista = painel.querySelector('.cad-escolha__lista'); const busca = painel.querySelector('input');
        const item = (valor, nome, ex) => `<button class="cad-escolha__item ${valor === coluna ? 'cad-escolha__item--atual' : ''}" type="button" role="option"
            data-valor="${esc(valor)}" aria-selected="${valor === coluna}"><span class="cad-colunas__nome">${esc(nome)}</span><span class="cad-colunas__ex">${esc(ex)}</span></button>`;
        const pintarLista = () => {
          const q = Util.normalizar(busca.value).trim();
          const cs = colunas.filter((c) => !q || Util.normalizar(c).includes(q));
          lista.innerHTML = (q ? '' : `${item('', 'Nenhum', '')}<div class="cad-escolha__grupo cad-escolha__grupo--sep cad-colunas__cab" role="presentation"><span>Nome da coluna</span><span>Exemplos de valores</span></div>`)
            + (q && cs.length ? '<div class="cad-escolha__grupo cad-colunas__cab" role="presentation"><span>Nome da coluna</span><span>Exemplos de valores</span></div>' : '')
            + cs.map((c) => item(c, c, exemplos(c))).join('')
            + (cs.length ? '' : `<p class="cad-escolha__vazio">Nenhuma coluna com "${esc(busca.value.trim())}".</p>`);
          lista.scrollTop = 0;
        };
        pintarLista();
        const marcado = lista.querySelector('.cad-escolha__item--atual'); if (marcado) marcado.scrollIntoView({ block: 'nearest' });
        busca.addEventListener('input', pintarLista);
        lista.addEventListener('click', (e) => {
          const b = e.target.closest('.cad-escolha__item'); if (!b) return;
          coluna = b.dataset.valor;
          feicoes.forEach((x) => { x.alvo = ''; }); feicoes.forEach((x, i) => ligarPeloNome(x, i));
          fecharEscolha(); erro.textContent = ''; pintarColuna(); pintar(); btnColuna.focus();
        });
        painel.addEventListener('keydown', (e) => {
          const its = [...lista.querySelectorAll('.cad-escolha__item')];
          const pos = its.indexOf(document.activeElement);
          if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fecharEscolha(); btnColuna.focus(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); (its[pos + 1] || its[0])?.focus(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (pos <= 0) busca.focus(); else its[pos - 1].focus(); }
          else if (e.key === 'Enter' && document.activeElement === busca && its.length === 1) { e.preventDefault(); its[0].click(); }
          else if (e.key === 'Tab') fecharEscolha();
        });
        btnColuna.setAttribute('aria-expanded', 'true');
        const fora = (e) => { if (!painel.contains(e.target) && !btnColuna.contains(e.target)) fecharEscolha(); };
        escolhaAberta = { painel, btn: btnColuna, fora };
        setTimeout(() => document.addEventListener('mousedown', fora), 0);
        busca.focus();
      }
      btnColuna.addEventListener('click', () => { if (escolhaAberta && escolhaAberta.btn === btnColuna) fecharEscolha(); else abrirColunas(); });
      // Mapa da conferência: em cinza, os polígonos que os talhões já têm (com o nome), para comparar; por cima, os
      // polígonos do arquivo: amarelo = sem talhão (rótulo com o nome do arquivo), verde = ligado (rótulo com o nome do talhão)
      if (window.L) {
        mapaImp = L.map(corpo.querySelector('#imp-mapa'), { zoomControl: true });
        L.tileLayer(SATELITE, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' }).addTo(mapaImp);
        const pontos = [];
        Geo.poligonos(f).forEach((pg) => {
          // como em Um talhão, os já cadastrados em cinza com a etiqueta de nome preto
          L.polygon(pg.coords, { color: '#e3e6e8', weight: 1.5, fillColor: '#9ca3a8', fillOpacity: 0.6, interactive: false }).addTo(mapaImp);
          Geo.partes(pg.coords).forEach((pt) => L.marker(Geo.centro([pt]), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'cad-imp__rotulo cad-imp__rotulo--cadastrado', html: esc(pg.talhao), iconSize: null }) }).addTo(mapaImp));
          pontos.push(...Geo.pontos(pg.coords));
        });
        camadasImp = feicoes.map((x, i) => {
          const c = L.polygon(x.coords, {}).addTo(mapaImp)
            .bindTooltip(() => `${esc(x.nome)} · ${n1(x.area)} ha${partesTxt(x.coords)}${x.alvo ? ` → ${esc(x.alvo)}` : ''}<br><span class="cad-imp__dica-mapa">Clique para escolher o talhão</span>`, { sticky: true, className: 'mapa-detalhe' })
            .on('click', (e) => { L.DomEvent.stopPropagation(e); abrirEscolhaMapa(i, { x: e.originalEvent.clientX, y: e.originalEvent.clientY }); });
          // polígono multiparte com o nome em cada parte
          const rotulos = Geo.partes(x.coords).map((pt) => L.marker(Geo.centro([pt]), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'cad-imp__rotulo', html: '', iconSize: null }) }).addTo(mapaImp));
          pontos.push(...Geo.pontos(x.coords));
          return { c, rotulos };
        });
        mapaImp.on('movestart', () => fecharEscolha());
        const caixaTudo = L.latLngBounds(pontos.length ? pontos : feicoes.flatMap((x) => Geo.pontos(x.coords)));
        // Enquadrar volta a mostrar todos os polígonos (do arquivo e cadastrados)
        botaoEnquadrar(mapaImp, 'Enquadrar todos os polígonos', () => mapaImp.fitBounds(caixaTudo, { padding: [24, 24] }));
        mapaImp.fitBounds(caixaTudo, { padding: [24, 24] });
        pintarMapaImp(); // depois do enquadramento: antes dele os rótulos ainda não existem
      } else corpo.querySelector('#imp-mapa').innerHTML = `<p class="mapa__sem">${Icones.info} Mapa indisponível: sem conexão com a internet.</p>`;
    }
    let camadasImp = [];
    function pintarMapaImp() {
      camadasImp.forEach(({ c, rotulos }, i) => {
        const x = feicoes[i]; const ok = !!x.alvo;
        c.setStyle(ok ? { color: '#ffffff', weight: 2, fillColor: '#1baf7a', fillOpacity: 0.55 } : { color: '#ffd400', weight: 2.5, fillColor: '#ffd400', fillOpacity: 0.3 });
        rotulos.forEach((rotulo) => {
          const el = rotulo.getElement();
          if (el) { el.textContent = ok ? x.alvo : x.nome; el.classList.toggle('cad-imp__rotulo--ok', ok); }
        });
      });
    }

    // Polígono do arquivo sem talhão do ERP fica de fora da importação. Antes de importar,
    // a confirmação "Geometria sem vínculo" diz quantos são; Cancelar volta para a conferência, Importar segue sem eles
    botao.addEventListener('click', () => {
      const sem = feicoes.filter((x) => !x.alvo).length;
      if (!sem) { importar(); return; }
      const um = sem === 1;
      const conf = Modal.abrir(`
        <div class="modal__corpo">
          <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
          <h2 class="modal__titulo" id="modal-titulo">Geometria sem vínculo</h2>
          <p class="modal__texto">${sem} ${um ? 'polígono não está associado' : 'polígonos não estão associados'} a um talhão do ${ERP} e não ${um ? 'será importado' : 'serão importados'}.</p>
          <p class="modal__texto"><strong>Deseja continuar com a importação?</strong></p>
        </div>
        <div class="modal__rodape">
          <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
          <button class="botao botao--primario" type="button" id="imp-sem-vinculo">Importar</button>
        </div>`, { classe: 'modal--sem-vinculo' });
      const ok = conf.elemento.querySelector('#imp-sem-vinculo');
      ok.addEventListener('click', () => { conf.fechar(); importar(); });
      ok.focus();
    });
    function importar() {
      // os polígonos de um mesmo talhão viram as partes dele (cada parte com os seus buracos; as divisas ficam)
      const porTalhao = new Map();
      feicoes.filter((x) => x.incluir && x.alvo).forEach((x) => porTalhao.set(x.alvo, [...(porTalhao.get(x.alvo) || []), x]));
      const g = Geo.daFazenda(f);
      porTalhao.forEach((xs, nome) => { g[nome] = xs.length === 1 ? xs[0].coords : xs.flatMap((x) => Geo.partes(x.coords)); });
      if (mapaImp) mapaImp.remove();
      fecharEscolha(); modal.fechar(); salvo(); redesenhar({ enquadrar: true }); // depois de importar, o mapa mostra a fazenda inteira
      const n = porTalhao.size;
      Aviso.mostrar(`Geometria importada em ${n} ${n === 1 ? 'talhão' : 'talhões'}`);
    }


    mostrarEtapa(1);
  }

  // ===== Safras (só consulta) =====
  function guiaSafras() {
    // quadro "Safras cadastradas" com a etiqueta Consulta · ERP Compass; colunas Safra · Data início ·
    // Data fim · Ano agrícola (o ano se repete em cada linha), todas com o mesmo texto; ordem de ordenarSafras
    const porNome = Object.fromEntries(DADOS.cadastroSafras.map((s) => [s.nome, s]));
    const data = (d) => (d ? Util.data(d) : '—');
    // sem safras no ERP, "Nenhuma safra cadastrada" (como as outras telas sem dados)
    const linhas = Util.ordenarSafras(Object.keys(porNome)).map((n) => { const s = porNome[n]; return `<tr>
        <td>${esc(s.nome)}</td><td>${data(s.inicio)}</td><td>${data(s.fim)}</td><td>${esc(String(s.anoAgricola ?? '—'))}</td></tr>`; }).join('');
    return `
      <section class="cartao cad-safras">
        <div class="cad-safras__topo">
          <h2 class="cad-safras__titulo">Safras cadastradas</h2>
        </div>
        ${linhas ? `<div class="tabela-rolagem"><table class="tabela">
          <thead><tr><th>Safra</th><th>Data início</th><th>Data fim</th><th>Ano agrícola</th></tr></thead>
          <tbody>${linhas}</tbody>
        </table></div>` : `<div class="cad-vazio"><h3>Nenhuma safra cadastrada</h3><p>As safras são cadastradas no ${ERP}.</p></div>`}
      </section>`;
  }

  // ===== Culturas e variedades (atividade › cultura › variedades) =====
  // Lista de culturas à esquerda, usada em Culturas e variedades e em Operações: como a lista de operações
  // do plano, título "Cultura" com o botão de recolher (recolhida, fica só o botão de mostrar); culturas por atividade.
  // opcoes: { atual, acao (data-acao do item), sub(cultura) (texto embaixo do nome), recolhida, alternar (data-acao do botão) }
  function listaCulturas({ atual, acao, sub, recolhida, alternar, titulo = 'Cultura' }) {
    // Recolhida: faixa estreita, da altura do quadro, com o » no topo e o título escrito na vertical,
    // centralizado na faixa (sem as culturas; a troca é pelas setas ‹ › ou abrindo a lista)
    if (recolhida) {
      return `<aside class="cartao cad-culturas cad-culturas--faixa" aria-label="${esc(titulo)}">
          <button class="botao-icone" type="button" data-acao="${alternar}" title="Mostrar lista" aria-label="Mostrar lista de culturas">${Icones.expandir}</button>
          <span class="cad-culturas__rotulo-vertical">${esc(titulo.toUpperCase())}</span>
        </aside>`;
    }
    const itens = DADOS.cadastroCulturas.map((x) => `<li><button class="cad-item ${x.nome === atual ? 'cad-item--ativo' : ''}" type="button" data-acao="${acao}" data-nome="${esc(x.nome)}">
          <span>${esc(x.nome)}${sub ? `<span class="cad-item__sub">${sub(x)}</span>` : ''}</span></button></li>`).join('') || '<li class="cad-lista__vazio">Nenhuma cultura cadastrada</li>';
    return `<aside class="cartao cad-culturas" aria-label="Culturas">
        <div class="ops-lista__topo cad-culturas__topo">
          <h2 class="rotulo-secao">${titulo}</h2>
          <button class="botao-icone" type="button" data-acao="${alternar}" title="Recolher lista" aria-label="Recolher lista de culturas">${Icones.recolher}</button>
        </div>
        <ul class="cad-lista">${itens}</ul>
      </aside>`;
  }

  function guiaCulturas() {
    const c = DADOS.cadastroCulturas.find((x) => x.nome === ui.cultura);
    // título "Culturas"; embaixo do nome, o número de variedades ("6 variedades", "1 variedade", "0 variedades")
    const lista = listaCulturas({ atual: ui.cultura, acao: 'cultura', recolhida: ui.culturasRecolhida, alternar: 'alternar-culturas', titulo: 'Culturas',
      sub: (x) => { const n = DADOS.variedades.filter((v) => v.cultura === x.nome).length; return `${n} ${n === 1 ? 'variedade' : 'variedades'}`; } });
    return `
      <div class="cad-duas ${ui.culturasRecolhida ? 'cad-duas--recolhida' : ''}">
        ${lista}
        <div class="cad-coluna">${c ? painelCultura(c) : '<section class="cartao cad-vazio"><h3>Nenhuma cultura cadastrada</h3></section>'}</div>
      </div>`;
  }


  // Filtro Safra: no ERP o ciclo é por safra, região e variedade. Abre na safra de hoje (início ≤ hoje ≤ fim;
  // a primeira do cadastro), senão na mais recente; sem "Todas"
  function safraCicloAtual() {
    const nomes = Util.ordenarSafras(DADOS.cadastroSafras.map((s) => s.nome));
    if (!nomes.includes(ui.safraCiclo)) {
      const hoje = Util.hojeISO();
      ui.safraCiclo = (DADOS.cadastroSafras.find((s) => s.inicio <= hoje && hoje <= s.fim) || {}).nome || nomes[0] || null; // ordenarSafras: mais recente primeiro
    }
    return { nomes, atual: ui.safraCiclo };
  }
  function filtroSafraCiclo() {
    const { nomes, atual } = safraCicloAtual();
    return `<div class="campo"><label class="campo__rotulo" for="cad-f-safra">Safra</label>
        <select class="campo__controle" id="cad-f-safra" data-campo="safra-ciclo">
          ${nomes.map((n) => `<option ${n === atual ? 'selected' : ''}>${esc(n)}</option>`).join('')}
        </select></div>`;
  }

  function painelCultura(c) {
    const vs = DADOS.variedades.filter((v) => v.cultura === c.nome).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); // ordem alfabética
    return `
      <section class="cartao ${ui.guiaCultura === 'tarefas' ? 'cad-ops-quadro' : ''}">
        <div class="cad-topo cad-topo--cultura">
          ${navegacaoCulturas(c)}<h2 class="cad-topo__titulo">${esc(c.nome)}</h2>
        </div>
        ${guiasCultura()}
        ${ui.guiaCultura === 'tarefas' ? `<div class="cad-tarefas">${tarefasDaCultura(c.nome)}</div>`
          : `<div class="cad-cultura__corpo">${ui.guiaCultura === 'ciclos' ? tabelaCiclos(c, vs) : ['pragas', 'doencas'].includes(ui.guiaCultura) ? tabelaBiblioteca(c.nome, ui.guiaCultura) : listaVariedades(c, vs)}</div>`}
      </section>`;
  }

  // Setas ‹ › antes do nome da cultura, como as de operação no plano: anterior e próxima na ordem da
  // lista (ordem alfabética); na primeira, ‹ fica apagada; na última, ›
  function navegacaoCulturas(c, acao = 'cultura') {
    const todas = DADOS.cadastroCulturas; // ordem alfabética, sem atividades
    const i = todas.indexOf(c);
    if (todas.length < 2) return '';
    const botao = (destino, sentido) => {
      const rotulo = sentido === 'anterior' ? 'Cultura anterior' : 'Próxima cultura';
      const icone = sentido === 'anterior' ? Icones.anterior : Icones.proxima;
      if (!destino) return `<button class="botao-icone op-navegar" type="button" disabled title="${rotulo}" aria-label="${rotulo}">${icone}</button>`;
      const dica = `${rotulo}: ${esc(destino.nome)}`;
      return `<button class="botao-icone op-navegar" type="button" data-acao="${acao}" data-nome="${esc(destino.nome)}" title="${dica}" aria-label="${dica}">${icone}</button>`;
    };
    return `<div class="op-navegacao">${botao(todas[i - 1], 'anterior')}${botao(todas[i + 1], 'proxima')}</div>`;
  }

  // Guias Variedades · Ciclos · Tarefas · Pragas · Doenças (Tarefas, antes item do menu, 22/12/2026;
  // Pragas e Doenças em construção: a biblioteca agronômica do monitoramento)
  const GUIAS_CULTURA = [['variedades', 'Variedades'], ['ciclos', 'Ciclos'], ['tarefas', 'Tarefas'], ['pragas', 'Pragas'], ['doencas', 'Doenças']];
  const guiasCultura = () => `<div class="cad-cult-guias" role="tablist" aria-label="Informações da cultura">${GUIAS_CULTURA.map(([id, nome]) =>
    `<button class="cad-cult-guia ${ui.guiaCultura === id ? 'cad-cult-guia--ativa' : ''}" type="button" role="tab" aria-selected="${ui.guiaCultura === id}"
      data-acao="guia-cultura" data-cguia="${id}">${nome}</button>`).join('')}</div>`;

  // ===== Pragas e Doenças: a biblioteca agronômica do monitoramento, por cultura =====
  // Cadastrada aqui (não vem do ERP Compass): + Adicionar e o lápis de cada linha abrem a mesma janela.
  // Pragas: Foto · Nome · Nome científico · Amostragem (método e unidade) · Fase fenológica · Classificação da infestação · Nível de ação (MIP)
  // Doenças: Foto · Nome · Agente causal · Avaliação · Parte da planta · Fase fenológica · Classificação da infestação
  const NIVEIS_INF = ['Baixa', 'Média', 'Alta'];
  const bibDa = (cultura, tipo) => {
    const b = (DADOS.bibliotecaMonitoramento ||= {});
    const c = (b[cultura] ||= { pragas: [], doencas: [] });
    return (c[tipo] ||= []);
  };
  // Foto: miniatura na primeira coluna; sem foto, um ícone (inseto nas pragas, folha nas doenças)
  const ICONE_PRAGA = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="14" rx="4.5" ry="6"/><circle cx="12" cy="6.5" r="2.5"/><path d="M7.5 11H4M7.5 15H4M7.8 18.5 5 20.5M16.5 11H20M16.5 15H20M16.2 18.5 19 20.5M10.5 4.5 9 2.5M13.5 4.5 15 2.5M12 8v12"/></svg>';
  const ICONE_DOENCA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15Z"/><path d="M5 19l8-8"/><circle cx="12.5" cy="9" r="1"/><circle cx="15.5" cy="12" r="1"/><circle cx="10" cy="13.5" r="1"/></svg>';
  const fotoCel = (x, praga) => x.foto
    ? `<img class="cad-bib__foto" src="${x.foto}" alt="Foto de ${esc(x.nome)}">`
    : `<span class="cad-bib__foto cad-bib__foto--vazia" title="Sem foto">${praga ? ICONE_PRAGA : ICONE_DOENCA}</span>`;
  const classifCel = (cl) => `<ul class="cad-bib__classif">${NIVEIS_INF.map((n, i) =>
    `<li><span class="cad-bib__nivel cad-bib__nivel--${i}">${n}</span> ${esc(cl?.[i] || '—')}</li>`).join('')}</ul>`;
  function tabelaBiblioteca(cultura, tipo) {
    const itens = bibDa(cultura, tipo).map((x, i) => [x, i]).sort(([a], [b]) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const praga = tipo === 'pragas'; const nomeTipo = praga ? 'praga' : 'doença';
    const topo = `<div class="cad-bib__topo"><p class="cad-nota cad-nota--solta">${praga
        ? 'A UniSystem fornece uma lista padrão de pragas por cultura. Inclua, edite ou exclua pragas conforme o manejo da sua empresa.'
        : 'A UniSystem fornece uma lista padrão de doenças por cultura. Inclua, edite ou exclua doenças conforme o manejo da sua empresa.'}</p>
      <button class="botao botao--primario" type="button" data-acao="bib-adicionar">${Icones.mais} Adicionar</button></div>`;
    if (!itens.length) return `${topo}<div class="cad-vazio"><h3>Nenhuma ${nomeTipo} cadastrada para ${esc(cultura)}</h3></div>`;
    const cab = '<th>Foto</th>' + (praga
      ? '<th>Nome</th><th>Nome científico</th><th>Amostragem</th><th>Fase fenológica</th><th>Classificação da infestação</th><th>Nível de ação (MIP)</th>'
      : '<th>Nome</th><th>Agente causal</th><th>Avaliação</th><th>Parte da planta</th><th>Fase fenológica</th><th>Classificação da infestação</th>');
    const linha = ([x, i]) => `<tr>
        <td class="cad-bib__celfoto">${fotoCel(x, praga)}</td>
        <td class="cad-bib__nome">${esc(x.nome)}</td>
        <td class="cad-bib__cientifico">${x.cientifico ? esc(x.cientifico) : '—'}</td>
        ${praga ? `<td>${esc(x.metodo || '—')}${x.unidade ? `<span class="cad-bib__sub">${esc(x.unidade)}</span>` : ''}</td>`
          : `<td>${esc(x.avaliacao || '—')}</td><td>${esc(x.parte || '—')}</td>`}
        <td>${esc(x.fases || '—')}</td>
        <td>${classifCel(x.classificacao)}</td>
        ${praga ? `<td>${esc(x.nivelAcao || '—')}</td>` : ''}
        <td class="cad-bib__acoes"><button class="botao-icone" type="button" data-acao="bib-editar" data-i="${i}"
          title="Editar ${esc(x.nome)}" aria-label="Editar ${esc(x.nome)}">${Icones.lapis}</button><button class="botao-icone" type="button" data-acao="bib-excluir" data-i="${i}"
          title="Excluir ${esc(x.nome)}" aria-label="Excluir ${esc(x.nome)}">${Icones.lixeira}</button></td></tr>`;
    return `${topo}<div class="tabela-rolagem"><table class="tabela cad-bib"><thead><tr>${cab}<th><span class="cad-oculto">Ações</span></th></tr></thead>
      <tbody>${itens.map(linha).join('')}</tbody></table></div>`;
  }
  // Janela Nova praga · Editar praga (e Nova doença · Editar doença): Nome é obrigatório
  function janelaBiblioteca(i) {
    const tipo = ui.guiaCultura; const praga = tipo === 'pragas'; const lista = bibDa(ui.cultura, tipo);
    const x = i == null ? { classificacao: [] } : lista[i];
    const t = praga ? 'praga' : 'doença';
    const campo = (id, rotulo, valor, extra = '') => `<div class="campo"><label class="campo__rotulo" for="bib-${id}">${rotulo}</label>
        <input class="campo__controle" id="bib-${id}" value="${esc(valor || '')}" ${extra}></div>`;
    const opcoes = (lista, atual) => ['', ...lista].map((o) => `<option ${o === (atual || '') ? 'selected' : ''} value="${esc(o)}">${o || 'Selecione'}</option>`).join('');
    const modal = Modal.abrir(`
      <div class="modal__corpo">
        <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        <h2 class="modal__titulo" id="modal-titulo">${i == null ? (praga ? 'Nova praga' : 'Nova doença') : (praga ? 'Editar praga' : 'Editar doença')}</h2>
        <p class="modal__subtitulo">${esc(ui.cultura)}</p>
        <div class="cad-bib__form">
          <div class="campo cad-bib__largo cad-bib__campo-foto"><span class="campo__rotulo">Foto</span>
            <div class="cad-bib__foto-linha"><span id="bib-foto-previa">${fotoCel(x, praga)}</span>
              <label class="botao botao--secundario cad-bib__foto-botao">Escolher imagem<input type="file" id="bib-foto" accept="image/*" hidden></label>
              <button class="botao botao--secundario" type="button" id="bib-foto-remover" ${x.foto ? '' : 'hidden'}>Remover</button></div></div>
          <div class="campo"><label class="campo__rotulo" for="bib-nome">Nome <span class="obrigatorio">*</span></label>
            <input class="campo__controle" id="bib-nome" value="${esc(x.nome || '')}"><p class="erro-campo" id="bib-nome-erro" hidden>Informe o nome.</p></div>
          ${campo('cientifico', praga ? 'Nome científico' : 'Agente causal', x.cientifico)}
          ${praga ? `<div class="campo"><label class="campo__rotulo" for="bib-metodo">Método de amostragem</label>
              <select class="campo__controle" id="bib-metodo">${opcoes(['Pano de batida', 'Visual', 'Armadilha'], x.metodo)}</select></div>
            ${campo('unidade', 'Unidade de contagem', x.unidade, 'placeholder="Ex.: percevejos/m"')}`
          : `<div class="campo"><label class="campo__rotulo" for="bib-avaliacao">Avaliação</label>
              <select class="campo__controle" id="bib-avaliacao">${opcoes(['Incidência (% de plantas)', 'Severidade (% da folha)'], x.avaliacao)}</select></div>
            ${campo('parte', 'Parte da planta', x.parte, 'placeholder="Ex.: Folha · terço inferior"')}`}
          <div class="cad-bib__largo">${campo('fases', 'Fase fenológica', x.fases, 'placeholder="Ex.: V3 a R5"')}</div>
          <fieldset class="cad-bib__largo cad-bib__faixas"><legend class="campo__rotulo">Classificação da infestação</legend>
            ${NIVEIS_INF.map((n, k) => `<label class="cad-bib__faixa"><span class="cad-bib__nivel cad-bib__nivel--${k}">${n}</span>
              <input class="campo__controle" id="bib-classif-${k}" value="${esc(x.classificacao?.[k] || '')}" aria-label="Classificação ${n}"></label>`).join('')}
          </fieldset>
          ${praga ? `<div class="cad-bib__largo">${campo('nivel', 'Nível de ação (MIP)', x.nivelAcao, 'placeholder="Ex.: 2 percevejos/m"')}</div>` : ''}
        </div>
      </div>
      <div class="modal__rodape">
        <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
        <button class="botao botao--primario" type="button" id="bib-salvar">Salvar</button>
      </div>`, { classe: 'modal--cad-bib' });
    const raiz = modal.elemento; const v = (id) => raiz.querySelector(`#bib-${id}`)?.value.trim() || '';
    raiz.querySelector('#bib-nome').focus();
    // Foto escolhida no computador: fica só na memória do navegador, como os demais dados do protótipo
    let foto = x.foto || '';
    const mostrarFoto = () => { raiz.querySelector('#bib-foto-previa').innerHTML = fotoCel({ foto, nome: v('nome') }, praga); raiz.querySelector('#bib-foto-remover').hidden = !foto; };
    raiz.querySelector('#bib-foto').addEventListener('change', (e) => {
      const arq = e.target.files[0]; if (!arq) return;
      const leitor = new FileReader(); leitor.onload = () => { foto = leitor.result; mostrarFoto(); }; leitor.readAsDataURL(arq);
    });
    raiz.querySelector('#bib-foto-remover').addEventListener('click', () => { foto = ''; raiz.querySelector('#bib-foto').value = ''; mostrarFoto(); });
    raiz.querySelector('#bib-salvar').addEventListener('click', () => {
      const erro = raiz.querySelector('#bib-nome-erro');
      if (!v('nome')) { erro.hidden = false; raiz.querySelector('#bib-nome').classList.add('campo__controle--erro'); raiz.querySelector('#bib-nome').focus(); return; }
      const novo = { foto, nome: v('nome'), cientifico: v('cientifico'), fases: v('fases'), classificacao: NIVEIS_INF.map((_, k) => v(`classif-${k}`)),
        ...(praga ? { metodo: v('metodo'), unidade: v('unidade'), nivelAcao: v('nivel') } : { avaliacao: v('avaliacao'), parte: v('parte') }) };
      if (i == null) lista.push(novo); else lista[i] = novo;
      modal.fechar(); redesenhar(); salvo(`${praga ? 'Praga' : 'Doença'} ${novo.nome} ${i == null ? 'adicionada' : 'atualizada'}`);
    });
  }

  // Variedades: só o nome, em ordem alfabética (a origem está na etiqueta do ERP Compass, na linha da cultura)
  function listaVariedades(c, vs) {
    if (!vs.length) return `<div class="cad-vazio"><h3>Nenhuma variedade de ${esc(c.nome)}</h3></div>`;
    return `<div class="tabela-rolagem"><table class="tabela cad-variedades"><thead><tr><th>Variedade</th></tr></thead>
      <tbody>${vs.map((v) => `<tr><td>${esc(v.nome)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // Ciclos: filtros Safra · Variedade · Região e uma coluna por região, em ordem alfabética (no ERP, Safra · Região ·
  // Variedade → Ciclo). Variedade mostra e esconde as linhas; Região, as colunas. A região é ligada à fazenda
  // (ou, sem ela, ao aglomerado: Util.regiaoDaFazenda); aqui o ciclo é o da região, sem as fazendas
  const regioesCiclo = () => Util.regioes();
  const estCiclo = () => ({ ...caixaFiltro, ...ui.filtroCiclo });
  function tabelaCiclos(c, vs) {
    if (!vs.length) return `<div class="cad-vazio"><h3>Nenhuma variedade de ${esc(c.nome)}</h3></div>`;
    const todas = regioesCiclo(); const est = estCiclo(); const marcado = Telas.calendario.marcado;
    const regioes = todas.filter((r) => marcado(est, 'regiao', r));
    const linhas = vs.filter((v) => marcado(est, 'variedade', v.nome));
    const ciclo = (v, r) => Util.cicloNaRegiao(v, r, ui.safraCiclo);
    const semCiclo = linhas.some((v) => regioes.some((r) => ciclo(v, r) === null));
    const caixa = (chave, opcoes, textos, rotulo) => `<div class="campo"><span class="campo__rotulo">${rotulo}</span>
        ${Telas.calendario.filtroCaixa(est, chave, opcoes, textos, rotulo)}</div>`;
    const filtros = `<div class="cad-ciclos__barra">
        ${filtroSafraCiclo()}
        ${caixa('variedade', vs.map((v) => ({ valor: v.nome, nome: v.nome })), ['Todas', 'Nenhuma', 'variedades'], 'Variedade')}
        ${caixa('regiao', todas.map((r) => ({ valor: r, nome: r })), ['Todas', 'Nenhuma', 'regiões'], 'Região')}
        <button class="botao botao--secundario bf__botao cad-ciclos__limpar" type="button" data-acao="limpar-ciclos"
                title="Limpar filtros" aria-label="Limpar filtros">${Icones.limpar}<span class="bf__texto">Limpar filtros</span></button>
      </div>`;
    const corpo = !linhas.length || !regioes.length
      ? '<p class="cad-ciclos__nada">Nenhuma informação com esses filtros.</p>'
      : `<div class="tabela-rolagem"><table class="tabela cad-ciclos" style="min-width: ${240 + regioes.length * 120}px">
      <thead><tr><th class="cad-ciclos__variedade">Variedade</th>${regioes.map((r) => `<th class="cad-ciclos__num">${esc(r)}</th>`).join('')}</tr></thead>
      <tbody>${linhas.map((v) => `<tr><td>${esc(v.nome)}</td>${regioes.map((r) => `<td class="cad-ciclos__num">${ciclo(v, r) ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${semCiclo ? '<p class="cad-legenda">— Ciclo não informado.</p>' : ''}`;
    return `${filtros}<p class="cad-nota cad-nota--solta">O ciclo da variedade é cadastrado por safra e região no ${ERP}.</p>${corpo}`;
  }
  // Marcar ou desmarcar Variedade ou Região: guarda os marcados ('todos' quando estão todos) e redesenha com a caixa aberta
  function aoMarcarCiclo(el) {
    const chave = el.dataset.filtro;
    const valores = chave === 'regiao' ? regioesCiclo()
      : DADOS.variedades.filter((v) => v.cultura === ui.cultura).map((v) => v.nome);
    const atual = ui.filtroCiclo[chave];
    let marcados = atual === 'todos' ? [...valores] : [...atual];
    if (el.value === 'todos') marcados = el.checked ? [...valores] : [];
    else if (el.checked) marcados.push(el.value);
    else marcados = marcados.filter((n) => n !== el.value);
    marcados = valores.filter((v) => marcados.includes(v));
    ui.filtroCiclo[chave] = marcados.length === valores.length ? 'todos' : marcados;
    caixaFiltro.filtroAberto = chave; redesenhar();
    conteudo.querySelector(`.cal-filtro[data-filtro="${chave}"] input[value="${CSS.escape(el.value)}"]`)?.focus();
  }

  // ===== Operações (grupo de operação › operação), por cultura: só consulta =====
  // Operações: à esquerda, a mesma lista de culturas; à direita, "‹ › Soja" e os grupos de operação da
  // cultura, um embaixo do outro, cada um com o Tipo (Plantio · Aplicação de insumos · Operação de campo · Colheita)
  // e as operações com o DAP padrão. Grupos e operações vêm do ERP Compass; aqui só se escolhem o Tipo e o DAP padrão,
  // que valem para os planos criados depois pelo "Usar operações cadastradas no ERP Compass" (planos já criados não mudam)
  // as quatro opções sempre, em ordem alfabética
  const TIPOS_CADASTRO = ['Aplicação de insumos', 'Colheita', 'Operação de campo', 'Plantio'];
  const TIPOS_UNICOS = ['Plantio', 'Colheita']; // um grupo só de cada, por cultura
  // Tipo mostrado a partir do tipo do modelo: Sementes = Plantio; Defensivos e Fertilidade = Aplicação de insumos
  const tipoMostrado = (t) => ({ Sementes: 'Plantio', Defensivos: 'Aplicação de insumos', Fertilidade: 'Aplicação de insumos' }[t] || t);
  // Ordem: ao chegar do ERP, os grupos ficam em ordem alfabética e o grupo do tipo Colheita sempre por
  // último; o usuário pode arrastar um grupo inteiro pela alça ⋮⋮ à direita, menos a Colheita.
  // As tarefas (o DAP só existe nesta plataforma) seguem sempre o DAP; as sem DAP vêm depois, em ordem alfabética.
  const ordemSalva = {}; // cultura → índices dos grupos na ordem escolhida pelo usuário
  function ordemGrupos(cultura, grupos) {
    const salva = ordemSalva[cultura];
    // Com ordem escolhida, vale a do modelo (gravada nele); grupo que o ERP incluir entra no lugar da ordem alfabética
    // e o que o ERP excluir some, sem mexer nos outros (o protótipo não simula o ERP mudando os grupos)
    const base = salva ? grupos.map((_, i) => i)
      : grupos.map((_, i) => i).sort((a, b) => grupos[a].nome.localeCompare(grupos[b].nome, 'pt-BR'));
    const colheita = (i) => tipoMostrado(grupos[i].tipo) === 'Colheita';
    return [...base.filter((i) => !colheita(i)), ...base.filter(colheita)];
  }
  function tarefasEmOrdem(g) {
    return g.operacoes.map((o, i) => [o, i])
      .sort(([a], [b]) => ((a.dap ?? Infinity) - (b.dap ?? Infinity)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  // Move o grupo gi para antes (ou depois) do grupo alvo, sem passar da Colheita (sempre a última)
  function moverGrupo(gi, alvo, depois) {
    const grupos = modelo(ui.cultura) || []; if (gi === alvo) return;
    const ordem = ordemGrupos(ui.cultura, grupos).filter((i) => i !== gi);
    const livres = ordem.filter((i) => tipoMostrado(grupos[i].tipo) !== 'Colheita').length;
    const pos = Math.max(0, Math.min(ordem.indexOf(alvo) + (depois ? 1 : 0), livres));
    ordem.splice(pos, 0, gi);
    const g = grupos[gi];
    aplicarOrdem(grupos, ordem);
    salvo('Ordem salva'); redesenhar();
    conteudo.querySelector(`[data-arrastar="${grupos.indexOf(g)}"]`)?.focus();
  }
  // Grava a ordem no próprio modelo da cultura: os planos criados depois pelo "Usar tarefas cadastradas no
  // ERP Compass" saem nessa ordem; os planos já criados não mudam
  function aplicarOrdem(grupos, ordem) {
    const novos = ordem.map((i) => grupos[i]);
    grupos.splice(0, grupos.length, ...novos);
    ordemSalva[ui.cultura] = grupos.map((_, i) => i);
  }
  // Arrastar pela alça; a linha verde mostra onde o grupo vai entrar. Pelo teclado, na alça, as setas ↑ ↓ movem uma posição
  function ligarOrdemGrupos(raiz) {
    let arrastado = null;
    const limpar = () => raiz.querySelectorAll('.cad-grupo--antes, .cad-grupo--depois, .cad-grupo--arrastando')
      .forEach((x) => x.classList.remove('cad-grupo--antes', 'cad-grupo--depois', 'cad-grupo--arrastando'));
    const alvoDe = (e) => {
      const sec = e.target.closest && e.target.closest('.cad-grupo--ops[data-grupo-pos]');
      if (!sec || arrastado === null) return null;
      const r = sec.getBoundingClientRect();
      return { sec, gi: Number(sec.dataset.grupoPos), depois: e.clientY > r.top + r.height / 2 };
    };
    raiz.addEventListener('dragstart', (e) => {
      const alca = e.target.closest && e.target.closest('[data-arrastar]'); if (!alca) return;
      arrastado = Number(alca.dataset.arrastar);
      const sec = alca.closest('.cad-grupo'); sec.classList.add('cad-grupo--arrastando');
      e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(arrastado));
      const r = sec.getBoundingClientRect(); e.dataTransfer.setDragImage(sec, e.clientX - r.left, e.clientY - r.top);
    });
    raiz.addEventListener('dragover', (e) => {
      const a = alvoDe(e); if (!a) return;
      e.preventDefault();
      raiz.querySelectorAll('.cad-grupo--antes, .cad-grupo--depois').forEach((x) => x.classList.remove('cad-grupo--antes', 'cad-grupo--depois'));
      if (a.gi !== arrastado) a.sec.classList.add(a.depois ? 'cad-grupo--depois' : 'cad-grupo--antes');
    });
    raiz.addEventListener('drop', (e) => {
      const a = alvoDe(e); if (!a) return;
      e.preventDefault(); const gi = arrastado; arrastado = null; limpar();
      moverGrupo(gi, a.gi, a.depois);
    });
    raiz.addEventListener('dragend', () => { arrastado = null; limpar(); });
    raiz.addEventListener('keydown', (e) => {
      const alca = e.target.closest && e.target.closest('[data-arrastar]');
      if (!alca || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      const gi = Number(alca.dataset.arrastar); const ordem = ordemGrupos(ui.cultura, modelo(ui.cultura) || []);
      const vizinho = ordem[ordem.indexOf(gi) + (e.key === 'ArrowUp' ? -1 : 1)];
      if (vizinho !== undefined) moverGrupo(gi, vizinho, e.key === 'ArrowDown');
    });
  }
  // Recolher e expandir o grupo: a tabela de tarefas some e volta; começa expandido
  const gruposRecolhidos = new Set(); // "cultura|grupo"
  function alternarGrupo(gi) {
    const g = (modelo(ui.cultura) || [])[gi]; if (!g) return;
    const chave = `${ui.cultura}|${g.nome}`;
    if (gruposRecolhidos.has(chave)) gruposRecolhidos.delete(chave); else gruposRecolhidos.add(chave);
    redesenhar(); conteudo.querySelector(`[data-acao="recolher-grupo"][data-g="${gi}"]`)?.focus();
  }

  // Guia Tarefas de Culturas: a instrução e os grupos de tarefa da cultura, um embaixo do outro
  function tarefasDaCultura(cultura) {
    const grupos = modelo(cultura) || [];
    const corpo = !grupos.length
      ? `<div class="cad-vazio"><h3>Nenhum grupo de tarefa para ${esc(cultura || '')}</h3><p>Os grupos e as tarefas desta cultura são cadastrados no ${ERP}.</p></div>`
      : ordemGrupos(cultura, grupos).map((gi) => {
        const g = grupos[gi];
        const colheita = tipoMostrado(g.tipo) === 'Colheita';
        const recolhido = gruposRecolhidos.has(`${cultura}|${g.nome}`);
        return `
        <section class="cad-grupo cad-grupo--ops ${recolhido ? 'cad-grupo--recolhido' : ''}" aria-label="Grupo ${esc(g.nome)}" data-grupo-pos="${gi}">
          <div class="cad-grupo__topo">
            <button type="button" class="cad-grupo__alternar" data-acao="recolher-grupo" data-g="${gi}" aria-expanded="${!recolhido}"
              aria-label="${recolhido ? 'Expandir' : 'Recolher'} o grupo ${esc(g.nome)}" title="${recolhido ? 'Expandir' : 'Recolher'} o grupo">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
            <strong class="cad-grupo__nome">${esc(g.nome)}</strong>
            <div class="cad-grupo__tipo"><span id="cad-tipo-${gi}" class="cad-oculto">Tipo</span>
              <!-- lista própria, com a etiqueta "Já vinculado" à direita de Plantio e Colheita quando já são de
                   outro grupo da cultura (só um grupo de cada por cultura); a opção escolhida tem o ✓ -->
              <details class="cad-tipo" data-g="${gi}">
                <summary class="campo__controle cad-tipo__botao" aria-labelledby="cad-tipo-${gi}" aria-label="Tipo do grupo ${esc(g.nome)}: ${esc(tipoMostrado(g.tipo))}">
                  <span>${esc(tipoMostrado(g.tipo))}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
                <div class="cad-tipo__lista" role="listbox" aria-label="Tipo do grupo ${esc(g.nome)}">
                  ${TIPOS_CADASTRO.map((t) => {
                    const atual = t === tipoMostrado(g.tipo);
                    const vinculado = TIPOS_UNICOS.includes(t) && !atual && grupos.some((x) => tipoMostrado(x.tipo) === t);
                    return { t, atual, vinculado };
                  // a escolhida primeiro, as livres em ordem alfabética e as "Já vinculado" por último
                  }).sort((a, b) => (b.atual - a.atual) || (a.vinculado - b.vinculado)).map(({ t, atual, vinculado }) => {
                    return `<button type="button" class="cad-tipo__opcao" role="option" aria-selected="${atual}" data-acao="op-tipo" data-g="${gi}" data-tipo="${t}"
                      ${vinculado ? 'disabled' : ''}><span>${t}</span>${vinculado ? '<span class="cad-tipo__etiqueta">Já vinculado</span>'
                      : atual ? '<svg class="cad-tipo__check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</button>`;
                  }).join('')}
                </div>
              </details></div>
            <!-- alça para arrastar o grupo e mudar a ordem, à direita (no lugar do número de tarefas); a Colheita
                 não tem alça e fica sempre por último. Com os grupos recolhidos, fica mais fácil ordenar -->
            <div class="cad-grupo__fim">${colheita ? '' : `<button type="button" class="cad-grupo__alca" draggable="true" data-arrastar="${gi}"
              aria-label="Mover o grupo ${esc(g.nome)}" title="Arraste para mudar a ordem do grupo">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/>
              <circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg></button>`}</div>
          </div>
          ${g.operacoes.length ? `<table class="tabela tabela--compacta cad-ops">
            <thead class="cad-oculto"><tr><th>Tarefa</th><th>DAP</th></tr></thead>
            <tbody>${tarefasEmOrdem(g).map(([o, oi]) => `<tr>
              <td>${esc(o.nome)}</td>
              <td class="tabela__numero">${g.tipo === 'Colheita'
                // na Colheita o DAP não se edita: é sempre a data de plantio + o ciclo da variedade
                ? '<span class="cad-pelo-ciclo" title="Data de plantio + ciclo da variedade">pelo ciclo</span>'
                : `<input class="cad-campo cad-campo--num" data-campo="op-dap" data-g="${gi}" data-o="${oi}" inputmode="numeric" value="${o.dap ?? ''}"
                placeholder="—" aria-label="DAP de ${esc(o.nome)}">`}</td>
            </tr>`).join('')}</tbody></table>` : '<p class="cad-nota">Nenhuma tarefa neste grupo.</p>'}
        </section>`;
      }).join('');
    // Um título só para todos os grupos: Grupo / Tarefa · Tipo · Dias Após o Plantio (DAP), com as colunas alinhadas
    return `${grupos.length ? `<p class="cad-nota cad-nota--ops">Configure os tipos de tarefa e o DAP padrão para os planos de safra desta cultura.</p>
          <div class="cad-tarefas__cab" aria-hidden="true"><span>Grupo / Tarefa</span><span>Tipo</span><span></span>
            <span class="cad-tarefas__periodo titulo-dica" title="Utilize valores negativos de DAP para tarefas realizadas antes do plantio.">Dias Após o Plantio (DAP)</span><span></span></div>` : ''}
          ${corpo}`;
  }


  // ===== Eventos =====
  // Tipo do grupo: Plantio = Sementes; Aplicação de insumos mantém Defensivos/Fertilidade quando já era um deles
  function definirTipo(gi, v) {
    const grupos = modelo(ui.cultura) || []; const g = grupos[gi]; if (!g) return;
    if (v !== tipoMostrado(g.tipo)) {
      if (TIPOS_UNICOS.includes(v) && grupos.some((x) => x !== g && tipoMostrado(x.tipo) === v)) return; // "Já vinculado"
      const eraColheita = tipoMostrado(g.tipo) === 'Colheita';
      g.tipo = v === 'Plantio' ? 'Sementes' : v;
      // passou a Colheita, o DAP das tarefas é apagado (a colheita é pelo ciclo)
      if (v === 'Colheita') {
        g.operacoes.forEach((o) => { o.dap = undefined; });
        if (ordemSalva[ui.cultura]) aplicarOrdem(grupos, ordemGrupos(ui.cultura, grupos)); // e vai para o fim da ordem
      }
      // deixou de ser Colheita, entra no lugar da ordem alfabética entre os outros grupos
      if (eraColheita && ordemSalva[ui.cultura]) {
        const ordem = ordemGrupos(ui.cultura, grupos).filter((i) => i !== gi);
        const livres = ordem.filter((i) => tipoMostrado(grupos[i].tipo) !== 'Colheita');
        const depois = livres.find((i) => grupos[i].nome.localeCompare(g.nome, 'pt-BR') > 0);
        ordem.splice(depois === undefined ? livres.length : ordem.indexOf(depois), 0, gi);
        aplicarOrdem(grupos, ordem);
      }
      salvo('Tipo salvo');
    }
    // redesenha: as etiquetas "Já vinculado" dos outros grupos e o DAP "pelo ciclo" da Colheita mudam
    redesenhar(); conteudo.querySelector(`.cad-tipo[data-g="${grupos.indexOf(g)}"] summary`)?.focus();
  }

  function aoClicar(e) {
    const alvo = e.target.closest('[data-acao]'); if (!alvo || alvo.disabled) return;
    const acoes = {
      'op-tipo': () => definirTipo(Number(alvo.dataset.g), alvo.dataset.tipo),
      'recolher-grupo': () => alternarGrupo(Number(alvo.dataset.g)),
      selecionar: () => selecionar(alvo.dataset.talhao, 'lista', modoDe(e)),
      'filtro-geo'() { ui.filtroGeo = ui.filtroGeo === 'sem' ? 'todos' : 'sem'; redesenhar(); },
      'alternar-lista': alternarLista,
      'busca-limpar': limparBusca,
      unir: unirPoligonos,
      dividir: dividirPoligono,
      'busca-ir': () => { const r = resultados[Number(alvo.dataset.i)]; if (r) irPara(r); },
      importar() { sairDaEdicao(); modalImportar(); },
      desenhar: () => iniciarDesenho(ui.selecionados.size === 1 ? [...ui.selecionados][0] : null),
      editar: () => iniciarEdicao(ui.selecionados.size === 1 ? [...ui.selecionados][0] : null),
      excluir: excluirPoligono,
      'desfazer-ponto': desfazerPonto,
      'edicao-cancelar': () => sairDaEdicao(),
      'fechar-aviso-mapa': fecharAvisoMapa,
      'edicao-salvar': salvarEdicao,
      'edicao-talhao': () => abrirTalhaoDaEdicao(alvo),
      'poligono-excluir': excluirPoligono,
      // Vassoura: limpa os filtros e o Talhão (volta a Todos, sem seleção, e enquadra a fazenda).
      // volta à abertura, na primeira fazenda em ordem alfabética, com os níveis dela
      'limpar-niveis'() { sairDaEdicao(); ui.filtro = { empresa: empresaInicial(), filial: '', aglomerado: '' }; ui.fazenda = null; ui.talhao = null; ui.selecionados.clear(); talhaoNenhum = false; caixaFiltro.busca = {}; preparar(); redesenhar({ enquadrar: true }); },
      cultura() {
        if (ui.cultura !== alvo.dataset.nome) ui.filtroCiclo.variedade = 'todos';
        ui.cultura = alvo.dataset.nome; const seta = alvo.classList.contains('op-navegar') && alvo.querySelector('path')?.getAttribute('d');
        redesenhar();
        // pelas setas, o foco continua na mesma seta (ou na outra, se esta ficou apagada)
        if (seta) { const bs = [...conteudo.querySelectorAll('.cad-topo--cultura .op-navegar')]; (bs.find((b) => !b.disabled && b.querySelector('path')?.getAttribute('d') === seta) || bs.find((b) => !b.disabled))?.focus(); }
      },
      'cultura-op'() {
        ui.cultura = alvo.dataset.nome; const seta = alvo.classList.contains('op-navegar') && alvo.querySelector('path')?.getAttribute('d');
        redesenhar();
        if (seta) { const bs = [...conteudo.querySelectorAll('.cad-topo--cultura .op-navegar')]; (bs.find((b) => !b.disabled && b.querySelector('path')?.getAttribute('d') === seta) || bs.find((b) => !b.disabled))?.focus(); }
      },
      'alternar-ops'() { ui.opsRecolhida = !ui.opsRecolhida; redesenhar(); conteudo.querySelector('[data-acao="alternar-ops"]')?.focus(); },
      // Limpar filtros dos Ciclos: safra de hoje, todas as variedades e regiões, sem pesquisa
      'limpar-ciclos'() { ui.safraCiclo = null; ui.filtroCiclo = { variedade: 'todos', regiao: 'todos' }; caixaFiltro.busca = {}; caixaFiltro.filtroAberto = null; redesenhar(); },
      'bib-adicionar': () => janelaBiblioteca(null),
      'bib-editar': () => janelaBiblioteca(Number(alvo.dataset.i)),
      // Excluir: confirmação; a lista é de cada cliente (parte da lista padrão da UniSystem)
      'bib-excluir'() {
        const praga = ui.guiaCultura === 'pragas'; const lista = bibDa(ui.cultura, ui.guiaCultura); const x = lista[Number(alvo.dataset.i)]; if (!x) return;
        Modal.confirmar({ titulo: praga ? 'Excluir praga?' : 'Excluir doença?',
          texto: `${praga ? 'A praga' : 'A doença'} <strong>${esc(x.nome)}</strong> será removida da lista de ${esc(ui.cultura)}.`,
          botoes: [{ rotulo: 'Cancelar' }, { rotulo: 'Excluir', classe: 'perigo', acao: () => {
            lista.splice(lista.indexOf(x), 1); redesenhar(); salvo(`${praga ? 'Praga' : 'Doença'} ${x.nome} excluída`); } }] });
      },
      'guia-cultura'() { ui.guiaCultura = alvo.dataset.cguia; redesenhar(); conteudo.querySelector(`[data-acao="guia-cultura"][data-cguia="${ui.guiaCultura}"]`)?.focus(); },
      'alternar-culturas'() { ui.culturasRecolhida = !ui.culturasRecolhida; redesenhar(); conteudo.querySelector('[data-acao="alternar-culturas"]')?.focus(); },
    };
    if (acoes[alvo.dataset.acao]) acoes[alvo.dataset.acao]();
  }

  function aoMudar(e) {
    const el = e.target; const c = el.dataset.campo; if (!c) return;
    const f = ui.fazenda;
    // Filtros: os campos sempre combinam com a fazenda. Trocar a Empresa, a Filial ou o Aglomerado leva à
    // primeira fazenda (ordem alfabética) da empresa com aquele valor, se a atual não tiver; os outros campos se
    // preenchem com os níveis dela (preparar)
    if (c === 'nivel') {
      const nivel = el.dataset.nivel; ui.filtro[nivel] = el.value;
      const cabem = fazendasFiltradas().filter((x) => nivel === 'empresa' || niveis(x)[nivel] === el.value);
      const antes = ui.fazenda; sairDaEdicao();
      if (!cabem.includes(ui.fazenda)) { ui.fazenda = cabem[0] || null; ui.talhao = null; ui.selecionados.clear(); }
      preparar(); redesenhar({ enquadrar: ui.fazenda !== antes }); return;
    }
    // Fazenda: uma por vez; trocar enquadra os talhões da nova fazenda
    if (c === 'fazenda') {
      sairDaEdicao(); ui.fazenda = el.value || null; ui.talhao = null; ui.selecionados.clear(); ui.filtroGeo = 'todos';
      redesenhar({ enquadrar: true }); return;
    }
    if (c === 'cal-filtro' && el.dataset.filtro === 'talhao') { aoMarcarTalhao(el); return; }
    if (c === 'cal-filtro' && (el.dataset.filtro === 'variedade' || el.dataset.filtro === 'regiao')) { aoMarcarCiclo(el); return; }
    if (c === 'cultura-op') { ui.cultura = el.value; redesenhar(); return; }
    if (c === 'safra-ciclo') { ui.safraCiclo = el.value; redesenhar(); conteudo.querySelector('#cad-f-safra')?.focus(); return; }
    // DAP padrão da operação: número inteiro (negativo = antes do plantio); vazio, sem DAP. Reordena o grupo pelo DAP
    // Tipo do grupo: Plantio = Sementes; Aplicação de insumos mantém Defensivos/Fertilidade quando já era um deles
    if (c === 'op-dap') {
      const g = (modelo(ui.cultura) || [])[el.dataset.g]; const o = g && g.operacoes[el.dataset.o]; if (!o) return;
      const v = el.value.trim(); const n = v === '' ? null : Number(v.replace(',', '.'));
      if (v !== '' && !Number.isFinite(n)) { el.value = o.dap ?? ''; Aviso.mostrar('Informe o DAP em dias (número inteiro).'); return; }
      o.dap = n === null ? undefined : Math.round(n);
      g.operacoes.sort((a, b) => ((a.dap ?? Infinity) - (b.dap ?? Infinity)) || a.nome.localeCompare(b.nome, 'pt-BR'));
      salvo('DAP salvo'); redesenhar();
    }
  }

  const guia = () => ui.guia;
  const titulo = () => (GUIAS.find(([g]) => g === ui.guia) || [])[1] || 'Cadastros';
  return { desenhar, aoMostrar, guia, titulo };
})();
