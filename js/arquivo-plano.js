/*
 * Exportar o plano em .xlsx (SheetJS, por CDN).
 * Abas (16/12/2026): plano · operacoes · uma aba por grupo de tarefa, com o nome e na ordem do plano
 * (a Colheita não tem aba: não tem planejamento, a previsão sai no Plantio). Colunas pelo tipo do grupo:
 *   Plantio: uma linha por variedade do talhão; insumos: uma linha por talhão × tarefa × produto;
 *   Operação de campo: uma linha por talhão × tarefa, com a área da operação. Sem custos e sem coluna de recomendação.
 */
window.ArquivoPlano = (function () {
  const FORMATO = 'plano-safra-prototipo';
  const VERSAO = 1;

  // ----- Exportar -----
  function nomeArquivo(plano) {
    const limpo = (t) => Util.normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `plano_safra_${limpo(plano.safra)}_${limpo(plano.fazenda)}_${limpo(plano.cultura || '')}.xlsx`;
  }

  // Nome da aba: o do grupo, sem os caracteres que o Excel não aceita e com até 31 caracteres; repetido ganha (2)
  function nomeAba(nome, usados) {
    const base = (String(nome || 'Grupo').replace(/[\\/?*:\[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Grupo').slice(0, 31);
    let n = base; let k = 2;
    while (usados.has(n.toLowerCase())) { const suf = ` (${k++})`; n = base.slice(0, 31 - suf.length) + suf; }
    usados.add(n.toLowerCase()); return n;
  }

  function exportar(plano) {
    if (!window.XLSX) {
      Aviso.mostrar('Não foi possível exportar: sem conexão com a internet para carregar o gerador de planilhas.');
      return;
    }
    // Área planejada do talhão no plano (a cadastrada, se não foi mudada)
    const talhoes = Util.talhoesPlano(plano);
    const sementes = plano.grupos.find((g) => g.tipo === 'Sementes');
    const plantio = sementes && sementes.operacoes[0];

    const abaPlano = [
      ['campo', 'valor'],
      ['formato', FORMATO], ['versao', VERSAO],
      // Sem o nível Empresa (Util.comEmpresa), a planilha sai sem a linha empresa
      ['safra', plano.safra], ...(Util.comEmpresa() ? [['empresa', plano.empresa]] : []), ['fazenda', plano.fazenda], ['cultura', plano.cultura],
      ['versao_plano', `${plano.versaoAberta} · ${Versoes.rotuloStatus(plano, Versoes.aberta(plano))}`],
      ['exportado_em', Util.hojeISO()], ['exportado_por', DADOS.usuario.nome]
    ];

    // Sem o prazo de conclusão das tarefas (nem o da colheita)
    const abaOperacoes = [['grupo_operacao', 'tipo_grupo', 'operacao', 'dap']];
    plano.grupos.forEach((g) => {
      if (!g.operacoes.length) abaOperacoes.push([g.nome, g.tipo || '', '', '']);
      g.operacoes.forEach((op) => abaOperacoes.push([g.nome, g.tipo || '', op.nome, op.dap ?? '']));
    });

    // Área de plantio do talhão: soma das áreas das variedades (sem variedade, 0), como no Resumo › Produtos
    const areaPlantioDe = (t) => {
      const ls = Planos.linhasPlantio(plantio, t.nome);
      return Math.round(ls.reduce((s_, l, i) => s_ + (l.variedade ? Planos.areaLinhaPlantio(ls, i, t.area) || 0 : 0), 0) * 100) / 100;
    };
    const variedadesDe = (t) => Planos.linhasPlantio(plantio, t.nome).map((l) => l.variedade).filter(Boolean).join(' + ');
    // Embalagem da cultura, como na tabela do Plantio (soja: bag de 5 milhões de sementes; milho: saco de 20 kg, 60 mil)
    const emb = DADOS.embalagemSemente[plano.cultura] || DADOS.embalagemSemente.Soja;

    // Plantio: uma linha por variedade (o talhão pode ter várias, cada uma com a sua área de plantio)
    function abaPlantio(g) {
      const linhas = [['fazenda', 'talhao', 'area_talhao', 'area_plantio', 'cultura', 'grupo_operacao', 'operacao', 'variedade',
        'data_plantio', 'pop_plantas_planejada', 'perc_germinacao', 'quantidade_total_sementes', 'embalagem', 'qtd_embalagens']];
      g.operacoes.forEach((op) => talhoes.forEach((t) => {
        const ls = Planos.linhasPlantio(op, t.nome);
        ls.forEach((p, i) => {
          const germ = Planos.germinacaoLinha(op, t.nome, p);
          const areaVar = Planos.areaLinhaPlantio(ls, i, t.area);
          const sem = p.populacao && germ && areaVar ? p.populacao * 1000 * areaVar / (germ / 100) : null;
          linhas.push([plano.fazenda, t.nome, t.area, areaVar ?? '', plano.cultura, g.nome, op.nome, p.variedade || '',
            p.data || '', p.populacao || '', germ || '', sem ? Math.round(sem) : '', sem ? emb.descricao : '', sem ? Math.round(sem / emb.sementes * 10) / 10 : '']);
        });
      }));
      return linhas;
    }
    // Operação de campo: uma linha por talhão × tarefa, com a área da operação (guardada em % do talhão)
    function abaCampo(g) {
      const linhas = [['fazenda', 'talhao', 'area_talhao', 'area_operacao', 'unidade_area', 'cultura', 'variedade', 'grupo_operacao', 'operacao', 'dap']];
      g.operacoes.forEach((op) => talhoes.forEach((t) => {
        const a = op.talhoes && op.talhoes[t.nome];
        if (!a || !a.pct) return;
        linhas.push([plano.fazenda, t.nome, t.area, Math.round(t.area * a.pct) / 100, 'ha', plano.cultura, variedadesDe(t), g.nome, op.nome, op.dap ?? '']);
      }));
      return linhas;
    }
    // Insumos: uma linha por talhão × tarefa × produto; área de aplicação = área de plantio; volume = dose × área de aplicação
    function abaInsumos(g) {
      const linhas = [['fazenda', 'talhao', 'area_talhao', 'area_aplicacao', 'unidade_area', 'cultura', 'variedade', 'grupo_operacao', 'operacao', 'dap',
        g.tipo === 'Fertilidade' ? 'materia_prima' : 'principio_ativo', 'nome_produto_comercial', 'unidade_produto', 'dose_ha', 'volume']];
      g.operacoes.forEach((op) => talhoes.forEach((t) => {
        const ajuste = op.talhoes[t.nome];
        if (!ajuste) return;
        const r = Planos.receitaDoTalhao(op, ajuste);
        if (!r) return;
        const area = areaPlantioDe(t);
        r.produtos.filter(Planos.linhaPreenchida).forEach((l) => {
          const dose = Planos.doseTalhao(op, ajuste, l);
          linhas.push([plano.fazenda, t.nome, t.area, area, 'ha', plano.cultura, variedadesDe(t), g.nome, op.nome, op.dap ?? '',
            l.principioAtivo || '', l.produto || '', l.unidade || '', dose ?? '', dose !== null && dose !== undefined ? Math.round(dose * area * 100) / 100 : '']);
        });
      }));
      return linhas;
    }

    const livro = XLSX.utils.book_new();
    const usados = new Set();
    const anexar = (nome, linhas) => XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(linhas), nomeAba(nome, usados));
    anexar('plano', abaPlano);
    anexar('operacoes', abaOperacoes);
    plano.grupos.filter((g) => g.tipo !== 'Colheita').forEach((g) => {
      anexar(g.nome, g.tipo === 'Sementes' ? abaPlantio(g) : g.tipo === 'Operação de campo' ? abaCampo(g) : abaInsumos(g));
    });
    XLSX.writeFile(livro, nomeArquivo(plano));
    Aviso.mostrar(`Plano exportado: ${nomeArquivo(plano)}`);
  }

  return { exportar };
})();
