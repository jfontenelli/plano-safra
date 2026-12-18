/*
 * Versões do plano (docs/DECISOES.md, 4.1.1).
 *
 * plano.versoes = [versao], da mais antiga para a mais nova
 * versao        = { num: '0.1', status: 'construcao' | 'publicada', grupos (cópia do planejamento),
 *                   talhoes (nomes dos talhões incluídos na versão; null = todos os da fazenda),
 *                   areas (área planejada dos talhões, só as diferentes da cadastrada: { T02: 60 }; null = todas
 *                   as cadastradas),
 *                   reservas (volume a reservar de cada produto, no Resumo › Produtos: { produto: quantidade }),
 *                   criadaEm, criadaPor, origem ('0.1' | null),
 *                   salvaEm, salvaPor (em construção), publicadaEm, publicadaPor }
 * plano.versaoAberta = número da versão na tela.
 * plano.grupos       = área de trabalho: o planejamento da versão aberta, que as telas leem e alteram.
 * plano.talhoes      = área de trabalho: os talhões da versão aberta (Editar talhões, só na versão em construção).
 * plano.areas        = área de trabalho: as áreas planejadas da versão aberta (Criar Plano; Editar talhões).
 * plano.reservas     = área de trabalho: o volume a reservar da versão aberta (16/12/2026: de cada versão; a nova
 *                      versão começa com o da origem; na versão Atualizado, só consulta).
 *                      Na versão em construção, cada alteração é salva na hora (salvamento automático).
 *
 * Versão publicada é imutável. Só pode haver uma versão em construção por plano.
 * Status mostrado nas telas: toda versão publicada tem o status "Atualizado". Ficam só Em construção e Atualizado (e o plano Não iniciado), o mesmo nome no plano e nas versões.
 * A chave interna continua 'revisada'.
 */
window.Versoes = (function () {
  const copiar = (grupos) => structuredClone(grupos || []);
  const copiarTalhoes = (t) => (t ? [...t] : null);
  const copiarAreas = (a) => (a ? { ...a } : null);

  // Versões sem talhões (e áreas) próprios: recebem os do plano (os escolhidos no Criar Plano)
  function garantirTalhoes(plano) {
    lista(plano).forEach((v) => {
      if (!('talhoes' in v)) v.talhoes = copiarTalhoes(plano.talhoes);
      if (!('areas' in v)) v.areas = copiarAreas(plano.areas);
      if (!('reservas' in v)) v.reservas = copiarAreas(plano.reservas);
    });
  }

  function agora() { return new Date(); }
  function usuario() { return DADOS.usuario.nome; }

  function lista(plano) { return plano.versoes || []; }
  function buscar(plano, num) { return lista(plano).find((v) => v.num === num) || null; }
  function aberta(plano) { return buscar(plano, plano.versaoAberta); }
  function emConstrucao(plano) { return lista(plano).find((v) => v.status === 'construcao') || null; }
  function ultimaPublicada(plano) {
    return [...lista(plano)].reverse().find((v) => v.status === 'publicada') || null;
  }
  // A versão que a seta da Visão Geral abre: a em construção ou, se não houver, a última publicada
  // Última publicada com planejamento: a 0.1 vazia (registro da criação do plano) não conta. É a que entra nas telas
  // que somam planos publicados (Calendário Agrícola, Operações, Estoque)
  function publicadaComPlanejamento(plano) {
    const v = ultimaPublicada(plano);
    return v && v.grupos && v.grupos.length ? v : null;
  }
  function deTrabalho(plano) { return emConstrucao(plano) || ultimaPublicada(plano); }
  function somenteLeitura(plano) { const v = aberta(plano); return !v || v.status === 'publicada'; }

  // Próximo número da sequência: 0.1, 0.2… (nunca reutiliza)
  function proximoNumero(plano) {
    const maior = lista(plano).reduce((m, v) => Math.max(m, Number(v.num.split('.')[1])), 0);
    return `0.${maior + 1}`;
  }

  /*
   * Ao criar o plano nasce a 0.1, publicada (registro inicial, sem operações).
   * grupos: o conteúdo escolhido para começar (modelo ou arquivo); com conteúdo, nasce também a 0.2 em construção.
   * datas: { criadaEm, publicadaEm, por } para os planos de exemplo.
   */
  function iniciar(plano, grupos, { quando = agora(), por = usuario() } = {}) {
    const talhoes = copiarTalhoes(plano.talhoes);
    const areas = copiarAreas(plano.areas);
    plano.versoes = [{ num: '0.1', status: 'publicada', grupos: [], talhoes, areas, criadaEm: quando, criadaPor: por,
                       origem: null, publicadaEm: quando, publicadaPor: por }];
    plano.versaoAberta = '0.1';
    plano.grupos = [];
    if (grupos && grupos.length) {
      plano.versoes.push({ num: '0.2', status: 'construcao', grupos: copiar(grupos), talhoes: copiarTalhoes(talhoes), areas: copiarAreas(areas), reservas: null, criadaEm: quando, criadaPor: por,
                           origem: '0.1', salvaEm: quando, salvaPor: por });
      abrir(plano, '0.2');
    }
  }

  // Plano criado pelo Criar Plano de Safra (01/12/2026): nasce só a 0.1, em construção, com o conteúdo escolhido
  // na etapa Como iniciar; vira Atualizado quando o usuário atualiza o planejamento.
  function criar(plano, grupos, { quando = agora(), por = usuario() } = {}) {
    plano.versoes = [{ num: '0.1', status: 'construcao', grupos: copiar(grupos), talhoes: copiarTalhoes(plano.talhoes),
                       areas: copiarAreas(plano.areas), criadaEm: quando, criadaPor: por, origem: null, salvaEm: quando, salvaPor: por }];
    plano.versaoAberta = null;
    abrir(plano, '0.1');
  }

  // Plano recém-criado: só a 0.1, vazia. O Planejamento mostra as opções de início (Telas.inicioPlano).
  function aIniciar(plano) {
    const l = lista(plano);
    return l.length === 1 && !l[0].grupos.length;
  }

  // Opção de início escolhida: nasce a 0.2 em construção com esse conteúdo (pode ser vazio) e abre
  function comecar(plano, grupos) {
    const num = proximoNumero(plano);
    garantirTalhoes(plano);
    plano.versoes.push({ num, status: 'construcao', grupos: copiar(grupos), talhoes: copiarTalhoes(buscar(plano, '0.1').talhoes),
                         areas: copiarAreas(buscar(plano, '0.1').areas), reservas: copiarAreas(buscar(plano, '0.1').reservas), criadaEm: agora(), criadaPor: usuario(), origem: '0.1', salvaEm: agora(), salvaPor: usuario() });
    abrir(plano, num);
    return num;
  }

  // Abre a versão na área de trabalho. Antes, grava a versão em construção que estava aberta (salvamento automático).
  function abrir(plano, num) {
    const v = buscar(plano, num);
    if (!v) return;
    garantirTalhoes(plano);
    const anterior = aberta(plano);
    if (anterior && anterior !== v && anterior.status === 'construcao') salvar(plano);
    plano.versaoAberta = num;
    plano.grupos = copiar(v.grupos);
    plano.talhoes = copiarTalhoes(v.talhoes);
    plano.areas = copiarAreas(v.areas);
    plano.reservas = copiarAreas(v.reservas);
  }

  function salvar(plano) {
    const v = aberta(plano);
    if (!v || v.status !== 'construcao') return;
    v.grupos = copiar(plano.grupos);
    v.talhoes = copiarTalhoes(plano.talhoes);
    v.areas = copiarAreas(plano.areas);
    v.reservas = copiarAreas(plano.reservas);
    v.salvaEm = agora();
    v.salvaPor = usuario();
  }

  function publicar(plano) {
    const v = aberta(plano);
    if (!v || v.status !== 'construcao') return;
    salvar(plano);
    v.status = 'publicada';
    v.publicadaEm = agora();
    v.publicadaPor = usuario();
  }

  // Cria a próxima versão a partir de uma publicada e já abre. Com outra em construção, não cria nada.
  function criarNova(plano, origemNum) {
    const existente = emConstrucao(plano);
    if (existente) return { jaExiste: existente.num };
    garantirTalhoes(plano);
    const origem = buscar(plano, origemNum) || ultimaPublicada(plano);
    const num = proximoNumero(plano);
    plano.versoes.push({ num, status: 'construcao', grupos: copiar(origem.grupos), talhoes: copiarTalhoes(origem.talhoes), areas: copiarAreas(origem.areas), reservas: copiarAreas(origem.reservas),
                         criadaEm: agora(), criadaPor: usuario(),
                         origem: origem.num, salvaEm: agora(), salvaPor: usuario() });
    abrir(plano, num);
    return { num, origem: origem.num };
  }

  // Planejamento da versão (a aberta usa a área de trabalho)
  function grupos(plano, v) {
    return v.num === plano.versaoAberta ? plano.grupos : v.grupos;
  }

  // Talhões da versão (a aberta usa a área de trabalho); null = todos os da fazenda
  function talhoes(plano, v) {
    if (!v || v.num === plano.versaoAberta) return plano.talhoes;
    return 'talhoes' in v ? v.talhoes : plano.talhoes;
  }

  // Áreas planejadas da versão (a aberta usa a área de trabalho); null = todas as cadastradas
  function areas(plano, v) {
    if (!v || v.num === plano.versaoAberta) return plano.areas || null;
    return 'areas' in v ? v.areas : plano.areas || null;
  }

  // "13/10 às 14:20"
  function quando(data) {
    if (!data) return '';
    const d = new Date(data);
    return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }

  // 'construcao' | 'revisada' (toda versão publicada, mostrada como Atualizado)
  function statusExibido(plano, v) {
    return v.status === 'construcao' ? 'construcao' : 'revisada';
  }
  const ROTULOS = { construcao: 'Em construção', revisada: 'Atualizado' };
  function rotuloStatus(plano, v) { return ROTULOS[statusExibido(plano, v)]; }

  // Linha de detalhe: "Atualizado em 12/10 às 17:05 por Maria Gonçalves"
  function detalhe(v) {
    return v.status === 'publicada'
      ? `Atualizado em ${quando(v.publicadaEm)} por ${v.publicadaPor}`
      : `Salva em ${quando(v.salvaEm)} por ${v.salvaPor}${v.origem ? ` · origem ${v.origem}` : ''}`;
  }

  return {
    lista, buscar, aberta, emConstrucao, ultimaPublicada, publicadaComPlanejamento, deTrabalho, somenteLeitura, proximoNumero,
    iniciar, criar, aIniciar, comecar, abrir, salvar, publicar, criarNova, grupos, talhoes, areas, quando, statusExibido, rotuloStatus, detalhe
  };
})();
