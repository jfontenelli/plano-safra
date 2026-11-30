/*
 * Casca do protótipo: navegação entre telas, estado do menu lateral e menu do usuário.
 * A navegação usa o endereço com # (ex.: index.html#/cadastros), assim funciona
 * abrindo o arquivo direto no navegador e no Netlify, e o botão Voltar funciona.
 */
(function () {
  // Rotas. "menu" diz qual item do menu fica destacado.
  // "desenhar" devolve o HTML da tela; "aoMostrar" (opcional) roda depois que ele está na página.
  const ROTAS = {
    // Planos (lista de planos). Sem planos: Tela 01. Com planos: Tela 03.
    'plano-safra':    { titulo: 'Planos de Safra', menu: 'planos',
                        desenhar: () => temPlanos() ? Telas.listaPlanos.desenhar() : Telas.primeiroUso(),
                        aoMostrar: (conteudo) => { if (temPlanos()) Telas.listaPlanos.aoMostrar(conteudo); } },
    // Plano aberto: #/plano/<id>/<aba>, só pela lista de planos. Abre no Planejamento (Tela 04); Resumo = Tela 05
    // (aba calendario); Validação = Tela 04.0 (aba revisao). No menu, fica destacado o item Planos.
    'plano':          { titulo: 'Planejamento', menu: 'planos',
                        desenhar: () => Telas.planoOperacoes.desenhar(),
                        aoMostrar: (conteudo, id, etapa) => Telas.planoOperacoes.aoMostrar(conteudo, buscarPlano(id), etapa) },
    // Cronograma de Safras (11/11/2026: antes guia da página Planos), com filtros próprios
    'cronograma-safras': { titulo: 'Cronograma de Safras', menu: 'cronograma',
                        desenhar: () => temPlanos() ? Telas.cronogramaSafras.desenhar() : Telas.semPlanos('cronograma'),
                        aoMostrar: (conteudo) => { if (temPlanos()) Telas.cronogramaSafras.aoMostrar(conteudo); } },
    // Orçamento de Insumos: fora do menu desde 11/11/2026 (rascunhos/orcamento/README.md, marca git orcamento-11-11-2026)
    // Gestão da Lavoura (vários planos somados), dois itens no menu (11/11/2026): Operações (guias Acompanhamento,
    // Calendário, Desvios de data e Central OS; o nome do grupo leva a ele) e Estoque (guias Desvios de dose e Risco de
    // falta de produto). Calendário e Central OS são guias de Operações (antes itens do menu): no menu, fica destacado Operações
    'calendario-agricola': { titulo: 'Calendário · Operações', menu: 'planejado-executado',
                        desenhar: () => temPlanos() ? Telas.osCalendario.desenhar() : Telas.semPlanos('calendario'),
                        aoMostrar: (conteudo) => { if (temPlanos()) Telas.osCalendario.aoMostrar(conteudo); } },
    'estoque':        { titulo: 'Estoque', menu: 'estoque',
                        desenhar: (guia) => temPlanos() ? Telas.monitoramentoAplicacoes.desenhar(guia) : Telas.semPlanos('estoque'),
                        aoMostrar: (conteudo, guia) => { if (temPlanos()) Telas.monitoramentoAplicacoes.aoMostrar(conteudo, guia); } },
    'central-os':     { titulo: 'Central OS · Operações', menu: 'planejado-executado',
                        desenhar: () => temPlanos() ? Telas.centralCorp.desenhar() : Telas.semPlanos('central-os'),
                        aoMostrar: (conteudo) => { if (temPlanos()) Telas.centralCorp.aoMostrar(conteudo); } },
    'planejado-executado': { titulo: 'Operações', menu: 'planejado-executado',
                        desenhar: (guia) => temPlanos() ? Telas.monitoramentoAplicacoes.desenhar(guia) : Telas.semPlanos('planejado-executado'),
                        aoMostrar: (conteudo, guia) => { if (temPlanos()) Telas.monitoramentoAplicacoes.aoMostrar(conteudo, guia); } },
    // Cadastros (11/11/2026): #/cadastros/<guia> (talhoes, safras, culturas, operacoes)
    // 12/11/2026: cada guia é um item do grupo Cadastros no menu (cadastros-talhoes, -safras, -culturas, -operacoes; 13/11/2026: fazendas virou talhoes)
    'cadastros':      { titulo: () => `${Telas.cadastros.titulo()} · Cadastros`, menu: () => `cadastros-${Telas.cadastros.guia()}`,
                        desenhar: (guia) => Telas.cadastros.desenhar(guia),
                        aoMostrar: (conteudo) => Telas.cadastros.aoMostrar(conteudo) }
  };
  const ROTA_INICIAL = 'plano-safra';

  // Estado da sessão (só em memória)
  const estado = {
    menuRecolhido: true, // menu começa minimizado (29/11/2026); o ícone da UniSystem expande
    gruposFechados: new Set(), // grupos do menu (Plano de Safra, Gestão da Lavoura) começam abertos; a setinha minimiza
    proximoIdPlano: 1
  };

  const menu = document.getElementById('menu');
  const botaoAlternar = document.getElementById('menu-alternar');
  const botoesGrupo = document.querySelectorAll('.menu__grupo-alternar');
  const conteudo = document.getElementById('conteudo');
  const botaoUsuario = document.getElementById('menu-usuario');
  const opcoesUsuario = document.getElementById('usuario-opcoes');
  // Menu minimizado (29/11/2026): o painel lateral com os itens do menu principal (ver mais abaixo)
  const painelMenu = Object.assign(document.createElement('div'), { className: 'menu-painel', hidden: true });
  document.body.append(painelMenu);
  let paiAberto = null;
  let fecharDepois = null;
  // O nome do item vai para o leitor de tela, sem a dica do navegador (no menu minimizado, o painel já mostra o nome)
  menu.querySelectorAll('.menu__item[title]').forEach((item) => {
    item.dataset.nome = item.title;
    item.setAttribute('aria-label', item.title);
    item.removeAttribute('title');
  });
  function fecharPainelMenu() {
    clearTimeout(fecharDepois);
    if (!paiAberto) return;
    painelMenu.hidden = true;
    paiAberto.classList.remove('menu__pai--aberto');
    paiAberto.removeAttribute('aria-expanded');
    paiAberto = null;
  }

  function temPlanos() {
    return DADOS.planos.length > 0;
  }

  function buscarPlano(id) {
    return DADOS.planos.find((p) => String(p.id) === id);
  }

  function rotaAtual() {
    const [nome, parametro, extra] = location.hash.replace(/^#\/?/, '').split('/');
    // Endereço desconhecido (inclusive o antigo #/planejamento): a lista de planos; nenhum plano abre sozinho
    if (!ROTAS[nome]) return { nome: ROTA_INICIAL };
    // Operações e Estoque (11/11/2026). Sem guia no endereço (o item do menu): a guia aberta por último; no começo, a
    // primeira (Acompanhamento; Desvios de dose). Guia da outra página (ex.: o antigo #/planejado-executado/falta): vai
    // para a página dela. Calendário e Central OS são páginas à parte, com o cabeçalho de Operações
    if (nome === 'planejado-executado' || nome === 'estoque') {
      const MA = Telas.monitoramentoAplicacoes;
      let pagina = nome === 'estoque' ? 'estoque' : 'operacoes';
      let guia = parametro;
      if (guia && MA.paginaDe(guia) !== pagina) {
        if (pagina === 'operacoes') pagina = 'estoque'; else guia = null;
      }
      if (!guia) guia = MA.guiaAberta(pagina);
      const destino = guia === 'calendario' ? 'calendario-agricola' : guia === 'central' ? 'central-os'
        : pagina === 'estoque' ? 'estoque' : 'planejado-executado';
      const hash = ['calendario-agricola', 'central-os'].includes(destino) ? `#/${destino}` : `#/${destino}/${guia}`;
      if (location.hash !== hash) history.replaceState(null, '', hash);
      return { nome: destino, parametro: hash.split('/')[2] };
    }
    // Plano que não existe mais (ex.: página recarregada) volta para a lista
    if (nome === 'plano' && !buscarPlano(parametro)) return { nome: ROTA_INICIAL };
    // Endereço de um plano ainda não iniciado (ex.: página atualizada: os dados voltam ao exemplo inicial): lista de planos,
    // no ano agrícola dele, sem abrir o modal de início (ele só abre ao clicar na linha do plano)
    if (nome === 'plano' && Versoes.aIniciar(buscarPlano(parametro))) {
      const plano = buscarPlano(parametro);
      history.replaceState(null, '', `#/${ROTA_INICIAL}`);
      Telas.listaPlanos.mostrarSafra(plano.safra);
      return { nome: ROTA_INICIAL };
    }
    return { nome, parametro, extra };
  }

  function mostrarTela() {
    const { nome, parametro, extra } = rotaAtual();
    const rota = ROTAS[nome];

    hashAtual = location.hash;
    // O plano aberto não muda o menu (29/11/2026): fica como o usuário deixou (antes recolhia ao abrir o plano)

    document.querySelector('.aviso')?.remove();
    conteudo.innerHTML = rota.desenhar(parametro, extra);
    if (rota.aoMostrar) rota.aoMostrar(conteudo, parametro, extra);
    conteudo.scrollTop = 0;
    const valor = (v) => (typeof v === 'function' ? v(parametro) : v);
    document.title = `${valor(rota.titulo)} · UniSystem`;

    const menuAtivo = valor(rota.menu);
    document.querySelectorAll('.menu__item[data-rota]').forEach((item) => {
      const ativo = item.dataset.rota === menuAtivo;
      item.classList.toggle('menu__item--ativo', ativo);
      if (ativo) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    // Menu recolhido: o menu principal da página aberta fica destacado (29/11/2026)
    document.querySelectorAll('.menu__grupo').forEach((grupo) => grupo.querySelector('.menu__pai')
      .classList.toggle('menu__pai--atual', !!grupo.querySelector('.menu__sub.menu__item--ativo')));
    fecharPainelMenu();
  }

  // Vai para a tela; se já estiver nela, desenha de novo
  function irPara(hash) {
    if (location.hash === hash) mostrarTela();
    else location.hash = hash;
  }

  function aplicarEstadoMenu() {
    menu.classList.toggle('menu--recolhido', estado.menuRecolhido);
    botaoAlternar.setAttribute('aria-expanded', String(!estado.menuRecolhido));
    botaoAlternar.title = estado.menuRecolhido ? 'Expandir menu' : 'Recolher menu';
    fecharPainelMenu();
    botoesGrupo.forEach((botao) => {
      const fechado = estado.gruposFechados.has(botao.dataset.grupo);
      botao.closest('.menu__grupo').classList.toggle('menu__grupo--fechado', fechado);
      botao.setAttribute('aria-expanded', String(!fechado));
      botao.title = `${fechado ? 'Abrir' : 'Minimizar'} ${botao.dataset.grupo}`;
    });
  }

  function desenharUsuario() {
    const { nome, iniciais } = window.DADOS.usuario;
    document.getElementById('menu-usuario').innerHTML = `
      <span class="menu__avatar" title="${nome}">${iniciais}</span>
      <span class="menu__usuario-nome">${nome}</span>
    `;
  }

  // Cria o plano do Criar Plano de Safra (09/11/2026: tela inteira, uma fazenda, duas etapas). Safra + Fazenda + Cultura
  // identificam o plano. Nasce já iniciado, pela opção da etapa 2 (Como iniciar): a 0.1 publicada (registro inicial) e
  // a 0.2 em construção com o conteúdo escolhido (DECISOES 4.1.1), e abre no Planejamento.
  // talhoes: os talhões incluídos (pode ser vazio: Área de cultivo "Pendente"); areas: as áreas planejadas diferentes
  // da cadastrada ({ T02: 60 }). O primeiro plano criado (a partir do primeiro uso) entra junto com os planos de exemplo.
  function criarPlanos({ fazenda, talhoes, areas, grupos, aviso, ...contexto }) {
    if (!temPlanos()) carregarPlanosExemplo();
    const plano = {
      id: estado.proximoIdPlano++,
      ...contexto,
      // Sem o nível Empresa no modal (Util.comEmpresa), a empresa da fazenda
      empresa: contexto.empresa || Util.empresaDaFazenda(fazenda),
      fazenda,
      talhoes,
      areas: areas && Object.keys(areas).length ? { ...areas } : null,
      custo: null,
      receita: null,
      atualizadoEm: Util.hojeISO(),
      atualizadoPor: DADOS.usuario.nome
    };
    Versoes.iniciar(plano, []);
    DADOS.planos.push(plano);
    Versoes.comecar(plano, grupos || []);
    // O aviso entra depois da troca de tela (a troca apaga o aviso anterior)
    window.addEventListener('hashchange', () => Aviso.mostrar(aviso ? `Plano criado · ${aviso}` : 'Plano criado'), { once: true });
    location.hash = `#/plano/${plano.id}`;
  }

  // O exemplo anda com o ano agrícola (DADOS.dataReferencia): as datas do exemplo andam os anos agrícolas entre hoje e a
  // data de referência (o ano agrícola vira em 01/09), mantendo o dia e o mês: o plantio e a colheita ficam sempre na
  // época certa (soja de 20/09 a 10/10, milho safrinha de 08/01 a 05/02; 03/11/2026, antes andavam os dias e saíam da
  // janela). Os nomes das safras andam os mesmos anos (26/27 → 27/28), inclusive no cadastro de safras (a safra começa
  // sempre em 01/09): assim, a safra do exemplo é sempre a safra atual. Uma vez, ao abrir.
  function ajustarCenario() {
    const ref = DADOS.dataReferencia;
    if (!ref) return;
    const hoje = Util.hojeISO();
    const anoAgricola = (iso) => (+iso.slice(5, 7) >= 9 ? +iso.slice(0, 4) : +iso.slice(0, 4) - 1);
    const anos = anoAgricola(hoje) - anoAgricola(ref);
    if (!anos) return;
    const dois = (n) => String(n).padStart(2, '0');
    const data = (iso) => {
      const [d, hora] = iso.split('T');
      const [a, m, dd] = d.split('-').map(Number);
      const dt = new Date(a + anos, m - 1, dd);
      const nova = `${dt.getFullYear()}-${dois(dt.getMonth() + 1)}-${dois(dt.getDate())}`;
      return hora ? `${nova}T${hora}` : nova;
    };
    const safra = (nome) => nome.replace(/(\d\d)\/(\d\d)/, (_, a, b) => `${dois((+a + anos) % 100)}/${dois((+b + anos) % 100)}`);
    const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:]+)?$/;
    const SAFRA = /^\d\d\/\d\d$/;
    // Percorre o dado: datas andam os anos; nomes de safra (também nas chaves, ex.: "Boa Vista 26/27") andam os anos
    const andar = (v) => {
      if (typeof v === 'string') return ISO.test(v) ? data(v) : anos && SAFRA.test(v) ? safra(v) : v;
      if (Array.isArray(v)) return v.map(andar);
      if (v && typeof v === 'object') {
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [anos ? k.replace(/\b\d\d\/\d\d\b/, safra) : k, andar(x)]));
      }
      return v;
    };
    ['planosExemplo', 'ordensServico', 'osFechadasAte', 'justificativasOperacoes', 'monitoramento', 'historico', 'safras']
      .forEach((chave) => { if (chave in DADOS) DADOS[chave] = andar(DADOS[chave]); });
    if (anos) {
      DADOS.cadastroSafras = DADOS.cadastroSafras.map((c) => {
        const [a, b] = c.descricao.split('/').map(Number);
        const ano = (iso) => `${+iso.slice(0, 4) + anos}${iso.slice(4)}`;
        return { ...c, nome: safra(c.nome), descricao: `${a + anos}/${b + anos}`, apelido: String(+c.apelido + anos),
          inicio: ano(c.inicio), fim: ano(c.fim), anoAgricola: c.anoAgricola + anos };
      });
    }
  }

  // Mantém as safras já cadastradas (inclusive a criada no modal) e inclui a dos exemplos
  function carregarPlanosExemplo() {
    DADOS.planos = DADOS.planosExemplo.map(({ operacoes, versoes, modelo, inicio, ...p }) => {
      if (!DADOS.safras.includes(p.safra)) DADOS.safras.push(p.safra);
      const plano = { ...p, id: estado.proximoIdPlano++ };
      // Versões do exemplo: 0.1 publicada e 0.2 com o planejamento (em construção ou publicada).
      // inicio 'modelo': iniciado pelo "Usar modelo" (as operações do modelo da cultura, sem planejamento).
      // Sem "operacoes" nem inicio: plano não iniciado (só a 0.1, vazia)
      const criada = new Date(versoes.criadaEm);
      const grupos = operacoes ? Planos.montarExemplo(operacoes, modelo ? DADOS.modelosCultura[modelo] : undefined)
        : inicio === 'modelo' ? Planos.gruposModelo(Planos.modeloDaCultura(p.cultura)) : [];
      Versoes.iniciar(plano, grupos, { quando: criada, por: p.atualizadoPor });
      if (versoes.publicadaEm) {
        Versoes.publicar(plano);
        Object.assign(Versoes.aberta(plano), { publicadaEm: new Date(versoes.publicadaEm), publicadaPor: p.atualizadoPor });
      }
      return plano;
    });
  }

  // ----- Menu do usuário (rodapé): Configurações e Sair -----
  function abrirUsuario(abrir) {
    opcoesUsuario.hidden = !abrir;
    botaoUsuario.setAttribute('aria-expanded', String(abrir));
    if (abrir) opcoesUsuario.querySelector('.usuario__opcao').focus();
  }

  botaoUsuario.addEventListener('click', () => abrirUsuario(opcoesUsuario.hidden));

  opcoesUsuario.addEventListener('click', (e) => {
    const opcao = e.target.closest('[data-usuario]');
    if (!opcao) return;
    abrirUsuario(false);
    if (opcao.dataset.usuario === 'configuracoes') Configuracoes.abrir();
    else Aviso.mostrar('Sair ainda não faz parte do protótipo.');
  });

  // Fecha as opções ao clicar fora ou com Esc
  document.addEventListener('click', (e) => {
    if (!opcoesUsuario.hidden && !e.target.closest('.usuario')) abrirUsuario(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !opcoesUsuario.hidden) { abrirUsuario(false); botaoUsuario.focus(); }
  });

  // ----- Eventos gerais -----
  // ----- Menu minimizado (29/11/2026): começa assim; barra estreita só com os menus principais -----
  // Ao passar o mouse (ou focar pelo teclado) num menu principal, abre ao lado o painel da altura da página, com o nome
  // do menu e os itens dele (o da página aberta destacado). Fecha ao tirar o mouse do ícone e do painel, ao escolher um
  // item, ao clicar fora ou com Esc. Clicar no ícone da UniSystem expande o menu; clicar de novo, minimiza.
  function abrirPainelMenu(pai) {
    clearTimeout(fecharDepois);
    if (!estado.menuRecolhido || paiAberto === pai) return;
    fecharPainelMenu();
    const itens = [...pai.closest('.menu__grupo').querySelectorAll('.menu__sub')];
    painelMenu.innerHTML = `<p class="menu-painel__titulo">${pai.dataset.nome}</p>
      <nav class="menu-painel__itens menu__subitens" aria-label="${pai.dataset.nome}">${itens.map((item) => {
        const ativo = item.classList.contains('menu__item--ativo');
        return `<a class="menu__item menu__sub${ativo ? ' menu__item--ativo' : ''}" href="${item.getAttribute('href')}"${ativo ? ' aria-current="page"' : ''}>
          ${item.querySelector('.menu__icone').outerHTML}<span class="menu__texto">${item.dataset.nome}</span></a>`;
      }).join('')}</nav>`;
    painelMenu.style.left = `${menu.getBoundingClientRect().right}px`;
    painelMenu.hidden = false;
    paiAberto = pai;
    pai.classList.add('menu__pai--aberto');
    pai.setAttribute('aria-expanded', 'true');
  }
  // Um instante antes de fechar, para o mouse passar do ícone para o painel
  function fecharPainelEmSeguida() { clearTimeout(fecharDepois); fecharDepois = setTimeout(fecharPainelMenu, 200); }

  menu.addEventListener('mouseover', (e) => {
    const pai = e.target.closest('.menu__pai');
    if (pai) abrirPainelMenu(pai); else if (paiAberto) fecharPainelEmSeguida();
  });
  menu.addEventListener('mouseleave', () => { if (paiAberto) fecharPainelEmSeguida(); });
  painelMenu.addEventListener('mouseenter', () => clearTimeout(fecharDepois));
  painelMenu.addEventListener('mouseleave', fecharPainelEmSeguida);
  menu.addEventListener('focusin', (e) => {
    const pai = e.target.closest('.menu__pai');
    if (pai) abrirPainelMenu(pai); else fecharPainelMenu();
  });
  menu.addEventListener('click', (e) => {
    const pai = e.target.closest('.menu__pai');
    if (!pai || !estado.menuRecolhido) return;
    e.preventDefault();
    abrirPainelMenu(pai);
    if (e.detail === 0) painelMenu.querySelector('.menu__item')?.focus(); // Enter pelo teclado: vai para os itens
  });
  painelMenu.addEventListener('click', (e) => { if (e.target.closest('.menu__item')) fecharPainelMenu(); });
  painelMenu.addEventListener('focusout', (e) => {
    if (!painelMenu.contains(e.relatedTarget) && e.relatedTarget !== paiAberto) fecharPainelMenu();
  });
  document.addEventListener('click', (e) => {
    if (paiAberto && !painelMenu.contains(e.target) && !menu.contains(e.target)) fecharPainelMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && paiAberto) fecharPainelMenu();
  });
  addEventListener('resize', fecharPainelMenu);

  botaoAlternar.addEventListener('click', () => {
    estado.menuRecolhido = !estado.menuRecolhido;
    aplicarEstadoMenu();
  });
  botoesGrupo.forEach((botao) => botao.addEventListener('click', () => {
    const grupo = botao.dataset.grupo;
    if (estado.gruposFechados.has(grupo)) estado.gruposFechados.delete(grupo); else estado.gruposFechados.add(grupo);
    aplicarEstadoMenu();
  }));

  // Botões das telas avisam o que fazer pelo atributo data-acao
  conteudo.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-acao]');
    if (!botao) return;
    if (botao.dataset.acao === 'criar-plano') Telas.criarPlano();
  });

  // Abre o modal Criar Plano; inicial: { safra, empresa, fazenda } já preenchidos (ex.: Painel, fazenda sem plano)
  Telas.criarPlano = (inicial = {}) => Telas.abrirModalCriarPlano({ aoCriar: criarPlanos, inicial });

  // Voltar e Avançar do navegador: com alteração não salva no painel do talhão, o endereço volta para o plano e a
  // pergunta aparece; "Descartar" segue para onde a pessoa ia. (Os links e botões da tela já perguntam antes.)
  let hashAtual = location.hash;
  window.addEventListener('hashchange', () => {
    const destino = location.hash;
    if (hashAtual.startsWith('#/plano/') && Telas.planoOperacoes.temAlteracaoPendente()) {
      history.pushState(null, '', hashAtual);
      Telas.planoOperacoes.confirmarSaida(() => { location.hash = destino; });
      return;
    }
    mostrarTela();
  });

  desenharUsuario();
  aplicarEstadoMenu();
  // Ao abrir o protótipo, já vem com os planos de exemplo, com as datas andadas para hoje
  ajustarCenario();
  carregarPlanosExemplo();
  mostrarTela();
})();
