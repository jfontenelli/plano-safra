/*
 * Tela 03 — Planos de Safra, lista de planos (docs/telas/03-lista-planos.md)
 * Aparece no menu Plano de Safra › Planos quando existe ao menos um plano.
 * Duas guias com os mesmos filtros: Planos de Safra (o Painel: Telas.painelPlanos, uma linha por fazenda e safra) e
 * Histórico de versões (uma linha por versão de cada plano). O Cronograma de Safras é item do
 * menu (js/telas/cronograma-safras.js).
 */
window.Telas = window.Telas || {};

window.Telas.listaPlanos = (function () {
  const esc = Util.escapar;

  // sem a coluna Atividade (os planos são todos de Agricultura)
  // Filtros (padronizados: js/barra-filtros.js): os seis filtros-base (Ano agrícola, Atividade produtiva,
  // Safra, Cultura, Empresa e Fazenda), compartilhados com as outras páginas, e o filtro de cada guia: Situação do plano
  // (Planos de Safra) e Status do plano (Histórico de versões, o status de cada versão). Caixas de várias escolhas;
  // o que não cabe na linha vai para o Mais filtros. Dependentes: Ano agrícola e Atividade limitam Safra e Cultura;
  // Empresa limita Fazenda (as da empresa, mesmo sem plano)
  // Status do plano (nome nas duas guias): só Em construção e
  // Atualizado (o plano criado já nasce Em construção; o filtro não tem Não iniciado)
  const STATUS_PLANO = [['construcao', 'Em construção'], ['publicada', 'Atualizado']];
  const STATUS = [['construcao', 'Em construção'], ['revisada', 'Atualizado']];
  const filtros = { statusPlano: 'todos', status: 'todos', filial: 'todos', aglomerado: 'todos', busca: {}, filtroAberto: null };
  const BASE = [
    ['ano', 'Ano agrícola', ['Todos', 'Nenhum', 'anos'], 104],
    ['safra', 'Safra', ['Todas', 'Nenhuma', 'safras'], 92],
    ['cultura', 'Cultura', ['Todas', 'Nenhuma', 'culturas'], 104],
    ['fazenda', 'Fazenda', ['Todas', 'Nenhuma', 'fazendas'], 124]
  ];
  // Empresa, Filial e Aglomerado no Mais filtros; os três limitam a Fazenda (Filial e Aglomerado vêm da
  // fazenda de cada plano, como em Cadastros › Talhões)
  const DEPENDE = { safra: ['ano', 'atividade'], cultura: ['ano', 'atividade'], fazenda: ['empresa', 'filial', 'aglomerado'] };
  const nivelDe = (fazenda, campo) => ((DADOS.filialAglomerado || {})[fazenda] || {})[campo] || '';
  const CHAVES = [...FiltrosBase.CHAVES, 'filial', 'aglomerado'];
  const marcado = (chave, valor) => Telas.calendario.marcado(filtros, chave, valor);

  const valorDe = (p, campo) => (campo === 'ano' ? String(Util.anoAgricola(p.safra))
    : campo === 'filial' || campo === 'aglomerado' ? nivelDe(p.fazenda, campo)
    : campo !== 'status' ? p[campo] : Versoes.aIniciar(p) ? 'nao-iniciado' : Versoes.deTrabalho(p).status);
  // Planos que passam pelos filtros de que a chave depende
  const planosPara = (chave) => DADOS.planos.filter((p) => (DEPENDE[chave] || []).every((c) => marcado(c, valorDe(p, c))));
  const comoOpcoes = (lista) => lista.map((x) => (Array.isArray(x) ? { valor: x[0], nome: x[1] } : { valor: x, nome: x }));
  // Opções de cada filtro: só os valores que aparecem nos planos da lista (na ordem do cadastro)
  function opcoes(chave) {
    if (chave === 'ano') return comoOpcoes([...Telas.painelPlanos.anos()].reverse());
    if (chave === 'statusPlano') return comoOpcoes(STATUS_PLANO);
    if (chave === 'status') {
      const naLista = new Set();
      DADOS.planos.forEach((p) => Versoes.lista(p).forEach((v) => naLista.add(statusVersao(p, v))));
      return comoOpcoes(STATUS.filter(([v]) => naLista.has(v)));
    }
    const naLista = new Set(planosPara(chave).map((p) => valorDe(p, chave)));
    if (chave === 'safra') return comoOpcoes(Util.ordenarSafras([...naLista]));
    // Empresa e Fazenda: também as fazendas de cada empresa, que aparecem no Painel ainda sem plano
    const porEmpresa = DADOS.fazendasPorEmpresa || {};
    if (chave === 'empresa') Object.keys(porEmpresa).forEach((e) => naLista.add(e));
    const cabe = (f) => marcado('filial', nivelDe(f, 'filial')) && marcado('aglomerado', nivelDe(f, 'aglomerado'));
    if (chave === 'fazenda') Object.entries(porEmpresa).forEach(([e, fs]) => { if (marcado('empresa', e)) fs.filter(cabe).forEach((f) => naLista.add(f)); });
    // Filial e Aglomerado: os das fazendas da lista (em ordem alfabética)
    if (chave === 'filial' || chave === 'aglomerado') {
      const vs = new Set(DADOS.fazendas.map((f) => nivelDe(f, chave)).filter(Boolean));
      return comoOpcoes([...vs].sort((x, y) => x.localeCompare(y, 'pt-BR')));
    }
    const cadastro = { atividade: DADOS.atividades, cultura: DADOS.culturasPlanos, empresa: DADOS.empresas, fazenda: DADOS.fazendas }[chave];
    return comoOpcoes(cadastro.filter((x) => naLista.has(x)));
  }
  const passa = (p) => CHAVES.every((c) => marcado(c, valorDe(p, c)));
  // Para o Painel: o filtro dos planos e do status, e os valores únicos (para o modal Criar Plano do aviso sem plano)
  const unico = (c) => (Array.isArray(filtros[c]) && filtros[c].length === 1 ? filtros[c][0] : '');
  const paraPainel = () => ({ passa, passaStatus: (s) => marcado('statusPlano', s),
    anoAgricola: unico('ano'), safra: unico('safra'), empresa: unico('empresa'), fazenda: unico('fazenda') });

  const barra = BarraFiltros.criar({
    id: 'lp',
    estado: () => filtros,
    // O filtro de cada guia: Situação do plano (Planos de Safra), Status do plano (Histórico)
    campos: () => [...BASE, guia === 'painel'
      ? ['statusPlano', 'Status do plano', ['Todos', 'Nenhum', 'status'], 140]
      : ['status', 'Status do plano', ['Todos', 'Nenhum', 'status'], 140]],
    mais: () => [
      ['empresa', 'Empresa', ['Todas', 'Nenhuma', 'empresas']],
      ['filial', 'Filial', ['Todas', 'Nenhuma', 'filiais']],
      ['aglomerado', 'Aglomerado', ['Todas', 'Nenhuma', 'aglomerados']]
    ],
    empresaNoMais: true,
    opcoes,
    depende: DEPENDE,
    padrao: () => ({ statusPlano: 'todos', status: 'todos', filial: 'todos', aglomerado: 'todos' }),
    aoMudar: () => atualizar(document.getElementById('conteudo'))
  });

  // Safra que a lista deve mostrar na próxima vez que for desenhada (ex.: a dos planos recém-criados): o filtro
  // vai para o ano agrícola dela, na guia Planos de Safra
  let safraPedida = null;
  function mostrarSafra(safra) { safraPedida = safra; guia = 'painel'; }

  // Chegada à lista vinda de outra página (inclusive de um plano): os filtros voltam ao começo (só o Ano agrícola).
  // Este arquivo carrega antes do app.js, então este aviso de troca de endereço chega antes do desenho da tela.
  let entrou = true;
  window.addEventListener('hashchange', (e) => {
    const de = new URL(e.oldURL).hash;
    const para = new URL(e.newURL).hash;
    if (para !== de && !de.startsWith('#/plano-safra')) entrou = true;
  });

  // Guia aberta: 'painel' (Planos de Safra) ou 'historico' (Histórico de versões).
  // Abre em Planos de Safra; a guia escolhida se mantém ao navegar.
  const GUIAS = [['painel', 'Planos de Safra'], ['historico', 'Histórico de versões']];
  let guia = 'painel';
  // Status de uma versão: a 0.1 de um plano ainda não iniciado aparece como "Não iniciado"
  // Status de cada versão: toda versão publicada tem o status Atualizado (Versoes.statusExibido)
  const statusVersao = (p, v) => (Versoes.aIniciar(p) ? 'nao-iniciado' : Versoes.statusExibido(p, v));

  function desenhar() {
    // Abre sempre só no Ano agrícola: o ano vem das outras páginas (no começo, o atual) e os demais filtros
    // em Todas (as safras, culturas e fazendas daquele ano), também ao voltar de um plano. Depois de criar planos, no
    // ano agrícola deles. Os demais filtros só mudam as outras páginas se a pessoa mexer neles aqui.
    if (safraPedida) {
      FiltrosBase.gravar({ ano: [String(Util.anoAgricola(safraPedida))] }, ['ano']);
      safraPedida = null;
      entrou = true;
    }
    if (entrou) {
      FiltrosBase.ler(filtros);
      Object.assign(filtros, { atividade: 'todos', safra: 'todos', cultura: 'todos', empresa: 'todos', fazenda: 'todos', filial: 'todos', aglomerado: 'todos',
        statusPlano: 'todos', status: 'todos' });
      entrou = false;
    }

    return `
      <header class="cabecalho cabecalho--guias vg-cabecalho">
        <!-- Fundo do campo no topo: só aparece no modo escuro -->
        <span class="vg-cabecalho__fundo" style="background-image: url('img/fundo-plano-safra.jpg')" aria-hidden="true"></span>
        <div class="vg-cabecalho__titulo">
          <h1 class="cabecalho__titulo">Planos de Safra</h1>
        </div>
        <div class="vg-cabecalho__guias">
          <nav class="etapas" aria-label="Guias dos Planos de Safra">
            ${GUIAS.map(([id, nome]) => `
              <button class="etapa ${id === guia ? 'etapa--ativa' : ''}" type="button" data-guia="${id}"
                      ${id === guia ? 'aria-current="page"' : ''}>${nome}</button>`).join('')}
          </nav>
        </div>
      </header>

      <div class="pagina">
        <section class="cartao filtros" aria-label="Filtrar planos" data-lp-filtros></section>

        ${Telas.painelPlanos.desenhar()}

        <section class="cartao lista-planos" aria-labelledby="titulo-historico" data-guia-painel="historico" ${guia === 'historico' ? '' : 'hidden'}>
          <div class="secao__topo lista-planos__topo">
            <h2 class="secao__titulo" id="titulo-historico">Histórico de versões</h2>
          </div>
          <div class="tabela-rolagem" data-hist="tabela">
            <table class="tabela">
              <thead id="lp-historico-cab">${cabecalhoHistorico()}</thead>
              <tbody id="lp-historico"></tbody>
            </table>
          </div>
          <div class="painel-vazio" data-hist="vazio" hidden>
            <p class="painel-vazio__titulo">Nenhum Plano de Safra cadastrado</p>
            <p class="painel-vazio__texto">Clique em <button class="botao botao--primario painel-vazio__botao" type="button" data-hist-criar>${Icones.mais} Criar Plano Safra</button> para começar seu planejamento.</p>
          </div>
        </section>
      </div>
    `;
  }

  // Depois que o HTML está na página: liga os filtros e desenha números e lista
  function aoMostrar(conteudo) {
    barra.ligar(conteudo.querySelector('[data-lp-filtros]'));
    trocarGuia(conteudo, guia);
    Telas.painelPlanos.ligar(conteudo, { abrirPlano, abrirMenuPlano });
    // Guias: troca o painel sem desenhar a tela de novo (os filtros continuam)
    conteudo.querySelector('.cabecalho--guias').addEventListener('click', (e) => {
      const botao = e.target.closest('[data-guia]');
      if (botao) trocarGuia(conteudo, botao.dataset.guia);
    });
    // Histórico: clicar na linha (ou Enter) abre aquela versão
    const historico = conteudo.querySelector('[data-guia-painel="historico"]');
    const abrirDaLinha = (tr) => abrirVersao(DADOS.planos.find((x) => x.id === Number(tr.dataset.plano)), tr.dataset.versao);
    historico.addEventListener('click', (e) => {
      // Seta do título: ordena (1º clique crescente, 2º decrescente)
      const seta = e.target.closest('[data-hist-ordenar]');
      if (seta) {
        const c = seta.dataset.histOrdenar;
        ordemHist = { coluna: c, sentido: ordemHist && ordemHist.coluna === c && ordemHist.sentido === 'asc' ? 'desc' : 'asc' };
        atualizar(conteudo);
        historico.querySelector(`[data-hist-ordenar="${c}"]`).focus();
        return;
      }
      if (e.target.closest('[data-hist-criar]')) {
        Telas.painelPlanos.criarDosFiltros();
        return;
      }
      const tr = e.target.closest('tr[data-versao]');
      if (tr) abrirDaLinha(tr);
    });
    historico.addEventListener('keydown', (e) => {
      const tr = e.target.closest('tr[data-versao]');
      if (tr && e.target === tr && e.key === 'Enter') abrirDaLinha(tr);
    });
  }

  // ----- Menu do plano -----
  let menuAberto = null;

  // alinharDireita: o menu termina em x (usado pelo ⋯, que fica no fim da linha)
  function abrirMenuPlano(id, ancora, x, y, alinharDireita = false) {
    fecharMenuPlano();
    const p = DADOS.planos.find((x) => x.id === id);
    if (!p) return;
    const menu = document.createElement('div');
    menu.className = 'menu-contexto';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', `Plano ${p.safra} · ${p.fazenda}`);
    // Abrir · Criar nova versão · Histórico de versões · Exportar XLSX · (separador) · Excluir plano
    // Criar nova versão: a partir da última publicada; desabilitado quando já há uma versão em construção.
    // Excluir plano: permitido enquanto o plano não gerou OS (no protótipo ainda não há OS).
    const construcao = Versoes.emConstrucao(p);
    const publicada = Versoes.ultimaPublicada(p);
    const item = (id, rotulo, { motivo = '', bloqueado = false, perigo = false } = {}) => `
      <button class="menu-contexto__item ${perigo ? 'menu-contexto__item--perigo' : ''}" type="button" role="menuitem" data-item="${id}"
              ${bloqueado ? `aria-disabled="true" title="${esc(motivo)}"` : ''}>${rotulo}${motivo
              ? `<span class="menu-contexto__motivo">${esc(motivo)}</span>` : ''}</button>`;
    menu.innerHTML = [
      item('abrir', 'Abrir'),
      item('nova-versao', 'Criar nova versão', Versoes.aIniciar(p)
        ? { motivo: 'O plano ainda não foi iniciado', bloqueado: true }
        : construcao ? { motivo: `A versão ${construcao.num} já está em construção`, bloqueado: true }
        : { motivo: `A partir da versão ${publicada.num} (Atualizado)` }),
      item('historico', 'Histórico de versões'),
      item('exportar', 'Exportar XLSX'),
      '<hr class="menu-contexto__separador">',
      item('excluir', 'Excluir plano', { perigo: true })
    ].join('');
    mostrarMenu(menu, ancora, x, y, alinharDireita, (acao) => {
      if (acao === 'abrir') abrirPlano(p);
      else if (acao === 'nova-versao') criarNovaVersao(p);
      else if (acao === 'historico') verHistorico(p);
      else if (acao === 'exportar') ArquivoPlano.exportar(p);
      else excluirPlano(p);
    });
  }

  // Põe o menu na tela (perto de x, y), com teclado e clique fora; aoEscolher recebe o data-item escolhido
  function mostrarMenu(menu, ancora, x, y, alinharDireita, aoEscolher) {
    document.body.appendChild(menu);
    const { width, height } = menu.getBoundingClientRect();
    if (alinharDireita) x -= width;
    menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - width - 8))}px`;
    menu.style.top = `${y + height + 8 > window.innerHeight ? Math.max(8, y - height) : y}px`;
    const itens = [...menu.querySelectorAll('[data-item]')];
    const fora = (ev) => { if (!menu.contains(ev.target)) fecharMenuPlano(); };
    menu.addEventListener('click', (ev) => {
      const item = ev.target.closest('[data-item]');
      if (!item || item.getAttribute('aria-disabled') === 'true') return;
      fecharMenuPlano();
      aoEscolher(item.dataset.item);
    });
    menu.addEventListener('keydown', (ev) => {
      const i = itens.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown') { ev.preventDefault(); itens[(i + 1) % itens.length].focus(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); itens[(i - 1 + itens.length) % itens.length].focus(); }
      else if (ev.key === 'Escape' || ev.key === 'Tab') { ev.preventDefault(); fecharMenuPlano(); if (ancora.isConnected) ancora.focus(); }
    });
    document.addEventListener('mousedown', fora, true);
    menuAberto = { menu, fora };
    itens[0].focus();
  }

  function trocarGuia(conteudo, nova) {
    guia = nova;
    conteudo.querySelectorAll('[data-guia]').forEach((b) => {
      const ativa = b.dataset.guia === guia;
      b.classList.toggle('etapa--ativa', ativa);
      if (ativa) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    conteudo.querySelectorAll('[data-guia-painel]').forEach((painel) => { painel.hidden = painel.dataset.guiaPainel !== guia; });
    // Cada guia mostra o seu filtro Status do plano (o do plano no Planos de Safra, o da versão no Histórico)
    barra.redesenhar();
    atualizar(conteudo);
  }

  // "Histórico de versões" do menu ⋯: a guia Histórico, com os filtros naquele plano
  function verHistorico(p) {
    const conteudo = document.getElementById('conteudo');
    Object.assign(filtros, { ano: [valorDe(p, 'ano')], atividade: 'todos', safra: [p.safra],
      cultura: [p.cultura], empresa: [p.empresa], fazenda: [p.fazenda], filial: 'todos', aglomerado: 'todos', statusPlano: 'todos', status: 'todos' });
    FiltrosBase.gravar(filtros);
    trocarGuia(conteudo, 'historico');
    atualizar(conteudo);
  }

  // Abrir uma versão pelo Histórico. Plano não iniciado: o modal de início.
  function abrirVersao(p, num) {
    if (Versoes.aIniciar(p)) { abrirPlano(p); return; }
    if (num !== p.versaoAberta) Versoes.abrir(p, num);
    location.hash = `#/plano/${p.id}`;
  }

  // Abrir um plano. Ainda não iniciado (só a 0.1, vazia): primeiro o modal "Como deseja iniciar o plano?";
  // ao começar, nasce a 0.2 em construção e o plano abre no Planejamento.
  function abrirPlano(p) {
    if (!Versoes.aIniciar(p)) {
      prepararAbrir(p);
      location.hash = `#/plano/${p.id}`;
      return;
    }
    Telas.inicioPlano.abrir(p, {
      aoComecar: (grupos, aviso) => {
        Versoes.comecar(p, grupos);
        // O aviso entra depois da troca de tela (a troca apaga o aviso anterior)
        if (aviso) window.addEventListener('hashchange', () => Aviso.mostrar(aviso), { once: true });
        location.hash = `#/plano/${p.id}`;
      }
    });
  }

  // Abrir pela lista: vai para a versão de trabalho. Se ela já está aberta, nada muda
  // (alterações não salvas da versão em construção continuam na área de trabalho).
  function prepararAbrir(p) {
    const trabalho = Versoes.deTrabalho(p);
    if (trabalho && trabalho.num !== p.versaoAberta) Versoes.abrir(p, trabalho.num);
  }

  // Criar nova versão pela lista: a partir da última publicada, já aberta no Planejamento
  function criarNovaVersao(p) {
    const r = Versoes.criarNova(p, Versoes.ultimaPublicada(p).num);
    if (r.jaExiste) return;
    location.hash = `#/plano/${p.id}`;
    Aviso.mostrar(`Versão ${r.num} criada a partir da ${r.origem}`);
  }

  // Excluir plano: confirmação; sem nenhum plano, volta ao primeiro uso (Tela 01)
  function excluirPlano(p) {
    Modal.confirmar({
      titulo: 'Excluir plano?',
      texto: `<strong>${esc(p.cultura)} · Safra ${esc(p.safra)} · Fazenda ${esc(p.fazenda)}</strong><br>
              As tarefas, recomendações e talhões planejados desse plano serão apagados. Essa ação não pode ser desfeita.`,
      botoes: [{ rotulo: 'Cancelar' }, { rotulo: 'Excluir plano', classe: 'perigo', acao: () => {
        DADOS.planos.splice(DADOS.planos.indexOf(p), 1);
        window.dispatchEvent(new HashChangeEvent('hashchange')); // redesenha a tela (lista ou primeiro uso)
        Aviso.mostrar('Plano excluído');
      } }]
    });
  }

  function fecharMenuPlano() {
    if (!menuAberto) return;
    document.removeEventListener('mousedown', menuAberto.fora, true);
    menuAberto.menu.remove();
    menuAberto = null;
  }

  const porTexto = (a, b) => a.localeCompare(b, 'pt-BR');

  function atualizar(conteudo) {
    const versoes = versoesFiltradas();
    conteudo.querySelector('#lp-historico-cab').innerHTML = cabecalhoHistorico();
    // Sem versão nos filtros: o mesmo aviso da guia Planos de Safra, no lugar da tabela
    conteudo.querySelector('#lp-historico').innerHTML = versoes.map(linhaVersao).join('');
    conteudo.querySelector('[data-hist="tabela"]').hidden = !versoes.length;
    conteudo.querySelector('[data-hist="vazio"]').hidden = !!versoes.length;
    Telas.painelPlanos.atualizar(conteudo, paraPainel());
  }

  // ----- Histórico de versões -----
  // Uma linha por versão. Colunas: Safra · (Empresa) · Fazenda · Cultura · Versão · Status · Última atualização ·
  // Atualizado por, cada uma com a seta de ordenar (1º clique crescente, 2º decrescente; vazios no fim). Sem escolha,
  // a ordem padrão: primeiro o plano mexido por último (a última atualização ou o último salvamento de qualquer
  // versão dele), com as versões dele juntas, da maior para a menor; no empate, Safra (mais recente), Fazenda e Cultura.
  // O filtro Status vale para o status de cada versão.
  let ordemHist = null; // { coluna, sentido: 'asc' | 'desc' }
  const numVersao = (v) => Number(String(v.num).split('.')[1] || 0) + 1000 * Number(String(v.num).split('.')[0] || 0);
  const quandoDe = (p, v) => { const q = statusVersao(p, v) === 'construcao' ? v.salvaEm : v.publicadaEm; return q ? new Date(q).getTime() : null; };
  const quemDe = (p, v) => (statusVersao(p, v) === 'construcao' ? v.salvaPor : v.publicadaPor) || null;
  const posSafra = (s) => Util.posicaoSafra(s, DADOS.planos.map((x) => x.safra));
  const COLUNAS_HIST = [
    ['safra', 'Safra', ({ p }) => posSafra(p.safra)],
    ['empresa', 'Empresa', ({ p }) => p.empresa || null],
    ['fazenda', 'Fazenda', ({ p }) => p.fazenda],
    ['cultura', 'Cultura', ({ p }) => p.cultura || null],
    ['versao', 'Versão', ({ v }) => numVersao(v)],
    ['status', 'Status', ({ p, v }) => ['construcao', 'revisada'].indexOf(statusVersao(p, v))],
    ['data', 'Última atualização', ({ p, v }) => quandoDe(p, v)],
    ['por', 'Atualizado por', ({ p, v }) => quemDe(p, v)]
  ];
  const colunasHist = () => COLUNAS_HIST.filter(([c]) => c !== 'empresa' || Util.comEmpresa());
  function cabecalhoHistorico() {
    return `<tr>${colunasHist().map(([coluna, rotulo]) => {
      const ativa = ordemHist && ordemHist.coluna === coluna;
      const sentido = ativa ? ordemHist.sentido : null;
      return `
        <th ${ativa ? `aria-sort="${sentido === 'asc' ? 'ascending' : 'descending'}"` : ''}>
          <span class="titulo-coluna"><span>${rotulo}</span>
            <button class="titulo-ordenar ${ativa ? 'titulo-ordenar--ativo' : ''} ${sentido === 'desc' ? 'titulo-ordenar--desc' : ''}" type="button"
                    data-hist-ordenar="${coluna}" title="Ordenar por ${rotulo.toLowerCase()}"
                    aria-label="Ordenar por ${rotulo.toLowerCase()}${ativa ? (sentido === 'asc' ? ', crescente' : ', decrescente') : ''}">${ativa ? Icones.acima : Icones.ordenar}</button>
          </span>
        </th>`;
    }).join('')}</tr>`;
  }
  function versoesFiltradas() {
    const linhas = DADOS.planos
      .filter(passa)
      .flatMap((p) => Versoes.lista(p).map((v) => ({ p, v })))
      .filter(({ p, v }) => marcado('status', statusVersao(p, v)));
    // Ordem padrão: plano mexido por último primeiro; depois Safra (mais recente), Fazenda, Cultura, Versão (maior primeiro)
    const ultimaDoPlano = new Map(DADOS.planos.map((p) => [p, Math.max(0, ...Versoes.lista(p).map((v) => quandoDe(p, v) || 0))]));
    const padrao = (a, b) => ultimaDoPlano.get(b.p) - ultimaDoPlano.get(a.p) || posSafra(a.p.safra) - posSafra(b.p.safra) || porTexto(a.p.fazenda, b.p.fazenda)
      || porTexto(a.p.cultura, b.p.cultura) || numVersao(b.v) - numVersao(a.v);
    if (!ordemHist) return linhas.sort(padrao);
    const valor = COLUNAS_HIST.find(([c]) => c === ordemHist.coluna)[2];
    const sinal = ordemHist.sentido === 'asc' ? 1 : -1;
    return linhas.sort((a, b) => {
      const va = valor(a); const vb = valor(b);
      if (va === null || va === undefined) return vb === null || vb === undefined ? padrao(a, b) : 1;
      if (vb === null || vb === undefined) return -1;
      return sinal * (typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR')) || padrao(a, b);
    });
  }

  // Última atualização da versão: em construção, o último "Salvar alterações"; publicada, a publicação
  function linhaVersao({ p, v }) {
    const status = statusVersao(p, v);
    const quando = status === 'construcao' ? v.salvaEm : v.publicadaEm;
    const quem = status === 'construcao' ? v.salvaPor : v.publicadaPor;
    const rotulo = Object.fromEntries(STATUS)[status];
    const classe = { 'nao-iniciado': 'status--nao-iniciado', construcao: 'status--construcao', revisada: 'status--aprovado' }[status];
    return `
      <tr class="lista-planos__linha" data-plano="${p.id}" data-versao="${esc(v.num)}" tabindex="0"
          title="Abrir a versão ${esc(v.num)}${status === 'revisada' ? ' (Atualizado, em consulta)' : ''}"
          aria-label="Abrir plano ${esc(p.safra)} · ${esc(p.fazenda)}, versão ${esc(v.num)}">
        <td>${esc(p.safra)}</td>
        ${Util.comEmpresa() ? `<td>${esc(p.empresa)}</td>` : ''}
        <td>${esc(p.fazenda)}</td>
        <td>${esc(p.cultura)}</td>
        <td>${esc(v.num)}</td>
        <td><span class="status ${classe}">${rotulo}</span></td>
        <td>${quando ? new Date(quando).toLocaleDateString('pt-BR') : '—'}</td>
        <td>${esc(quem || '—')}</td>
      </tr>`;
  }

  return { desenhar, aoMostrar, mostrarSafra, abrirPlano };
})();
