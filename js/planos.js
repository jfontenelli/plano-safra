/*
 * Estrutura de um plano e cálculos das operações.
 *
 * plano.grupos = [{ id, nome, tipo, operacoes: [operacao] }]
 * operacao     = { id, nome, dap, fenologia, receitas: [receita], talhoes: { 'T01': ajuste } }
 * receita      = { id, numero, nome, produtos: [linha] }
 *                Receita agronômica = conjunto de produtos + doses padrão. A composição de produtos
 *                determina a identidade da receita; a dose pode variar por talhão sem mudar a receita.
 * linha        = { id, principioAtivo, produto, unidade, dose }
 *                dose = dose padrão, sempre do produto comercial (princípio ativo só filtra o produto).
 * ajuste       = { receitaId, doses: { linhaId: dose } }
 *                Talhão presente em "talhoes" = recebe a operação, por uma receita só.
 *                Sem dose própria, o talhão segue a dose padrão da receita.
 *                O DAP é um só por operação (outro DAP = outra operação).
 */
window.Planos = (function () {
  let sequencia = 0;
  const novoId = (prefixo) => `${prefixo}${++sequencia}`;
  const vazio = (v) => v === null || v === undefined || v === '';

  function produtoDoCadastro(nome) {
    return DADOS.defensivos.find((d) => d.produto === nome);
  }

  // Faixa da dose do produto na cultura (16/12/2026): a Dosagem Fornecedor e os limites da empresa com a
  // tolerância aplicada em cada ponta (mínima − tolerância %, máxima + tolerância %). Sem dosagem cadastrada: null.
  function faixaDose(produto, cultura) {
    const d = DADOS.dosagens && DADOS.dosagens[produto] && DADOS.dosagens[produto][cultura];
    if (!d) return null;
    const [fornecedor, minima, maxima, tolerancia] = d;
    const r = (n) => Math.round(n * 1000) / 1000;
    return { fornecedor, minima: r(minima * (1 - tolerancia / 100)), maxima: r(maxima * (1 + tolerancia / 100)) };
  }

  function novaLinha(dados = {}) {
    return { id: novoId('l'), principioAtivo: '', produto: '', unidade: '', dose: null,
             ...dados };
  }

  function linhaDoProduto(nome, dose) {
    const d = produtoDoCadastro(nome);
    return novaLinha({ principioAtivo: d.principioAtivo || '', produto: d.produto || '', unidade: d.unidade,
                       dose });
  }

  // prazo: prazo para encerramento da OS, em dias (informado no Calendário Agrícola; null = padrão do grupo)
  function novaOperacao(nome, dap = null, prazo = null) {
    // Só no grupo Plantio: plantio { 'T01': [variedades do talhão] } (ver linhasPlantio) e germinacao (%), o número
    // geral do plano (o título da coluna Germinação aplica em todas as linhas; cada linha pode ter a sua)
    return { id: novoId('o'), nome, dap, fenologia: '', prazo, receitas: [], talhoes: {}, plantio: {}, germinacoes: {} };
  }

  // ----- Receitas -----
  // Numeração automática: maior número já usado + 1 (renomear ou excluir não renumera)
  function proximoNumero(op) {
    return op.receitas.reduce((m, r) => Math.max(m, r.numero), 0) + 1;
  }

  // Nome padrão: "Recomendação 1"
  function novaReceita(op, produtos = [], base = 'Recomendação') {
    const numero = proximoNumero(op);
    return { id: novoId('r'), numero, nome: `${base} ${numero}`, produtos };
  }

  function novoAjuste(receitaId) {
    return { receitaId, doses: {} };
  }

  function novoGrupo(nome, tipo) {
    return { id: novoId('g'), nome, tipo, operacoes: [] };
  }

  // Grupos e operações do modelo (o da soja, ou o de outra cultura), sem receitas e sem talhões
  function gruposModelo(modelo = DADOS.modeloOperacoes) {
    return modelo.map((g) => ({
      ...novoGrupo(g.nome, g.tipo),
      operacoes: g.operacoes.map((o) => ({ ...novaOperacao(o.nome, o.dap, o.prazo ?? null), fenologia: o.fenologia || '' }))
    }));
  }

  // Modelo de operações da cultura do plano (o de milho, em DADOS.modelosCultura); sem modelo próprio, o da soja
  function modeloDaCultura(cultura) {
    return (DADOS.modelosCultura || {})[cultura] || DADOS.modeloOperacoes;
  }

  // 17/12/2026: a cultura tem tarefa cadastrada no ERP Compass (Cadastros › Culturas › guia Tarefas)? Sem tarefa, o plano não é criado
  function temTarefas(cultura) {
    const m = cultura === 'Soja' ? DADOS.modeloOperacoes : (DADOS.modelosCultura || {})[cultura];
    return !!m && m.some((g) => g.operacoes.length);
  }

  // Só os grupos fixos do modelo (Plantio e Colheita): o "Começar do zero" do início do plano
  function gruposFixos(modelo) {
    return gruposModelo(modelo).filter((g) => g.tipo === 'Sementes' || g.tipo === 'Colheita');
  }

  // "Copiar plano existente": grupos, operações e recomendações (produtos e doses padrão),
  // sem talhões, áreas, plantio e germinação
  function copiarSemTalhoes(grupos) {
    return structuredClone(grupos).map((g) => ({
      ...g,
      operacoes: g.operacoes.map((op) => ({ ...op, talhoes: {}, ...(op.plantio ? { plantio: {}, germinacoes: {} } : {}) }))
    }));
  }

  // Modelo preenchido com o detalhe dos planos de exemplo (ver dados-exemplo.js).
  // Os produtos de cada operação viram a Receita 1, aplicada nos talhões listados.
  // Operação do exemplo que o modelo não tem (com "grupo", o nome do grupo): entra no grupo, na ordem do DAP.
  function montarExemplo(detalhes, modelo) {
    const grupos = gruposModelo(modelo);
    Object.entries(detalhes).forEach(([nome, d]) => {
      const g = d.grupo && grupos.find((x) => x.nome === d.grupo);
      if (!g || g.operacoes.some((op) => op.nome === nome)) return;
      const op = { ...novaOperacao(nome, d.dap ?? null, d.prazo ?? null), fenologia: '' };
      const i = g.operacoes.findIndex((o) => o.dap !== null && o.dap > (d.dap ?? 0));
      g.operacoes.splice(i < 0 ? g.operacoes.length : i, 0, op);
    });
    grupos.forEach((g) => g.operacoes.forEach((op) => {
      const d = detalhes[op.nome];
      if (!d) return;
      if (d.fenologia) op.fenologia = d.fenologia; // senão, fica a do modelo
      if (d.dap !== undefined) op.dap = d.dap; // tarefa sem DAP no modelo
      // Plantio: uma entrada por variedade; o mesmo talhão pode aparecer mais de uma vez (cada uma com a sua área)
      (d.plantio || []).forEach(({ talhao, variedade, data, populacao, area }) => {
        (op.plantio[talhao] = op.plantio[talhao] || []).push({ variedade, data, populacao, area: area ?? null, germinacao: d.germinacao || null,
          ...(area ? { areaDigitada: true } : {}) });
      });
      // Germinação dos exemplos: o número geral do plano
      if (d.germinacao) op.germinacao = d.germinacao;
      if (!d.produtos || !d.produtos.length) return;
      const receita = novaReceita(op, d.produtos.map(([nome, dose]) => linhaDoProduto(nome, dose)));
      op.receitas.push(receita);
      (d.talhoes || []).forEach((t) => { op.talhoes[t] = novoAjuste(receita.id); });
      Object.entries(d.ajustes || {}).forEach(([talhao, aj]) => {
        const ajuste = op.talhoes[talhao];
        Object.entries(aj.doses || {}).forEach(([produto, dose]) => {
          ajuste.doses[receita.produtos.find((l) => l.produto === produto).id] = dose;
        });
      });
    }));
    return grupos;
  }

  // ----- Identidade: a composição de produtos -----
  // Linha ainda sem princípio ativo e sem produto (recém-adicionada) não conta
  function linhaPreenchida(linha) {
    return !!(linha.produto || linha.principioAtivo);
  }

  function chaveLinha(linha) {
    return Util.normalizar(linha.produto || linha.principioAtivo);
  }

  function composicao(produtos) {
    return [...new Set(produtos.filter(linhaPreenchida).map(chaveLinha))].sort().join('|');
  }

  function receitaDoTalhao(op, ajuste) {
    return ajuste ? op.receitas.find((r) => r.id === ajuste.receitaId) || null : null;
  }

  function talhoesDaReceita(op, receita) {
    return Object.keys(op.talhoes).filter((t) => op.talhoes[t].receitaId === receita.id);
  }

  // ----- Valores de cada talhão (o que é dele ou o que vem da receita) -----
  function linhasTalhao(op, ajuste) {
    const receita = receitaDoTalhao(op, ajuste);
    return receita ? receita.produtos.filter(linhaPreenchida) : [];
  }

  function doseTalhao(op, ajuste, linha) {
    return linha.id in ajuste.doses ? ajuste.doses[linha.id] : linha.dose;
  }

  function temAjuste(ajuste) {
    return Object.keys(ajuste.doses).length > 0;
  }

  // Completo: recebe a operação e cada produto tem dose. Sem dose: recebe, mas falta produto ou dose.
  // Sem operação: não recebe. Todo talhão da fazenda que não recebe a operação fica "Sem operação".
  function statusTalhao(op, nomeTalhao) {
    const ajuste = op.talhoes[nomeTalhao];
    if (!ajuste) return 'Sem operação';
    const linhas = linhasTalhao(op, ajuste);
    const completo = linhas.length > 0 &&
      linhas.every((l) => l.produto && !vazio(doseTalhao(op, ajuste, l)));
    return completo ? 'Completo' : 'Sem dose';
  }

  // Resumo da operação: área (ha) e número de talhões que recebem; quantos estão sem operação e sem dose
  function resumo(op, talhoesFazenda) {
    const recebem = talhoesFazenda.filter((t) => op.talhoes[t.nome]);
    return {
      area: recebem.reduce((s, t) => s + t.area, 0),
      talhoes: recebem.length,
      semOperacao: talhoesFazenda.length - recebem.length,
      semDose: recebem.filter((t) => statusTalhao(op, t.nome) === 'Sem dose').length
    };
  }

  // Colunas de dose da tabela de talhões: um produto por coluna, juntando as receitas já aplicadas
  // (receita sem talhões não aparece na tabela até ser aplicada)
  function colunasDose(op) {
    const vistas = new Set();
    const aplicadas = op.receitas.filter((r) => talhoesDaReceita(op, r).length);
    return aplicadas.flatMap((r) => r.produtos.filter(linhaPreenchida)).filter((l) => {
      const chave = chaveLinha(l);
      if (vistas.has(chave)) return false;
      vistas.add(chave);
      return true;
    });
  }

  // Linha da receita do talhão com o mesmo produto da coluna (ou null: o talhão não recebe)
  function linhaNoTalhao(op, ajuste, coluna) {
    return linhasTalhao(op, ajuste).find((l) => chaveLinha(l) === chaveLinha(coluna)) || null;
  }

  // "L/ha"; unidade do cadastro que já traz a base ("mL/100 kg") fica como está.
  // Sem produto comercial não há unidade (a dose é do produto).
  function unidadeDose(linha) {
    if (!linha.produto || !linha.unidade) return '';
    return linha.unidade.includes('/') ? linha.unidade : `${linha.unidade}/ha`;
  }

  function nomeLinha(linha) {
    return linha.produto || linha.principioAtivo || 'Produto';
  }

  // ----- Plantio: várias variedades no mesmo talhão (DECISOES 4.4) -----
  // op.plantio[talhao] = [{ variedade, area (ha da variedade; null = a área do talhão, quando é a única), data,
  // populacao (mil plantas/ha), germinacao (%; null = a geral do plano), areaDigitada (a área foi informada pelo usuário:
  // ao inserir outra variedade, ela não muda) }]. Plano antigo (um objeto por talhão): uma linha.
  function linhasPlantio(op, talhao) {
    const x = ((op && op.plantio) || {})[talhao];
    return !x ? [] : Array.isArray(x) ? x : [x];
  }
  // Área de aplicação da linha i: a informada; sem área e sendo a única variedade, a área do talhão; senão, null (falta informar)
  function areaLinhaPlantio(linhas, i, areaTalhao) {
    const a = linhas[i] && linhas[i].area;
    if (a !== null && a !== undefined && a !== '') return Number(a);
    return linhas.length === 1 ? areaTalhao : null;
  }
  // Germinação da linha: a dela, a do talhão, a geral do plano ou, sem nenhuma, a padrão (95%)
  const GERMINACAO_PADRAO = 95;
  function germinacaoLinha(op, talhao, linha) {
    return (linha && linha.germinacao) || ((op && op.germinacoes) || {})[talhao] || (op && op.germinacao) || GERMINACAO_PADRAO;
  }
  // Primeira data de plantio do talhão (a mais antiga entre as variedades; 15/12/2026): dela partem as outras tarefas (DAP)
  function dataPlantioTalhao(op, talhao) {
    return linhasPlantio(op, talhao).map((l) => l.data).filter(Boolean).sort()[0] || null;
  }
  // Talhão com variedade (planejado no Plantio)
  function temVariedadePlantio(op, talhao) {
    return linhasPlantio(op, talhao).some((l) => l.variedade);
  }

  return {
    novoId, novaLinha, linhaDoProduto, novaOperacao, novaReceita, novoAjuste, novoGrupo,
    gruposModelo, modeloDaCultura, temTarefas, gruposFixos, copiarSemTalhoes, montarExemplo, produtoDoCadastro, faixaDose,
    linhaPreenchida, chaveLinha, composicao, receitaDoTalhao, talhoesDaReceita,
    linhasTalhao, doseTalhao, temAjuste, statusTalhao, resumo,
    colunasDose, linhaNoTalhao, unidadeDose, nomeLinha,
    linhasPlantio, areaLinhaPlantio, germinacaoLinha, GERMINACAO_PADRAO, dataPlantioTalhao, temVariedadePlantio
  };
})();
