/*
 * Exportar o plano em .xlsx (SheetJS, por CDN).
 * Abas e colunas seguem a planilha de rascunho do cliente (plano_safra_piccini_rascunho.xlsx), sem custos:
 *   plano · operacoes · cultura_variedade · tratamento_sementes · corretivo_fertilizante · aplicacao_defensivo
 * Uma linha por talhão × operação × produto. Sem coluna de recomendação.
 */
window.ArquivoPlano = (function () {
  const FORMATO = 'plano-safra-prototipo';
  const VERSAO = 1;
  const ABAS_REC = ['tratamento_sementes', 'corretivo_fertilizante', 'aplicacao_defensivo'];

  // ----- Exportar -----
  function nomeArquivo(plano) {
    const limpo = (t) => Util.normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `plano_safra_${limpo(plano.safra)}_${limpo(plano.fazenda)}_${limpo(plano.cultura || '')}.xlsx`;
  }

  function abaDoGrupo(grupo) {
    if (grupo.tipo === 'Tratamento de sementes') return 'tratamento_sementes';
    if (grupo.tipo === 'Fertilidade') return 'corretivo_fertilizante';
    return 'aplicacao_defensivo';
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

    // previsao_cumprimento: prazo para encerramento da OS, em dias (vazio = padrão do grupo)
    const abaOperacoes = [['grupo_operacao', 'tipo_grupo', 'operacao', 'dap', 'previsao_cumprimento']];
    plano.grupos.forEach((g) => {
      if (!g.operacoes.length) abaOperacoes.push([g.nome, g.tipo || '', '', '', '', '']);
      g.operacoes.forEach((op) => abaOperacoes.push([g.nome, g.tipo || '', op.nome, op.dap ?? '', op.prazo ?? '']));
    });
    if (plantio && plantio.prazoColheita) abaPlano.push(['prazo_colheita', plantio.prazoColheita]);

    // Uma linha por variedade (o talhão pode ter várias, cada uma com a sua área de aplicação)
    const abaVariedade = [['fazenda', 'talhao', 'area_talhao', 'area_aplicacao', 'cultura', 'grupo_operacao', 'operacao', 'variedade',
      'data_plantio', 'pop_plantas_planejada', 'perc_germinacao', 'quantidade_total_sementes', 'embalagem', 'qtd_embalagens']];
    // Embalagem da cultura, como na tabela do Plantio (soja: bag de 5 milhões de sementes; milho: saco de 20 kg, 60 mil)
    const emb = DADOS.embalagemSemente[plano.cultura] || DADOS.embalagemSemente.Soja;
    if (sementes) {
      sementes.operacoes.forEach((op) => {
        talhoes.forEach((t) => {
          const linhas = Planos.linhasPlantio(op, t.nome);
          linhas.forEach((p, i) => {
            const g = Planos.germinacaoLinha(op, t.nome, p);
            const areaVar = Planos.areaLinhaPlantio(linhas, i, t.area);
            const v = p.variedade ? DADOS.variedades.find((x) => x.nome === p.variedade) : null;
            const sem = p.populacao && g && areaVar ? p.populacao * 1000 * areaVar / (g / 100) : null;
            abaVariedade.push([plano.fazenda, t.nome, t.area, areaVar ?? '', plano.cultura, sementes.nome, op.nome, p.variedade || '',
              p.data || '', p.populacao || '',
              g || '', sem ? Math.round(sem) : '', sem ? emb.descricao : '', sem ? Math.round(sem / emb.sementes * 10) / 10 : '']);
          });
        });
      });
    }

    const abasRec = {};
    ABAS_REC.forEach((nome) => {
      abasRec[nome] = [['fazenda', 'talhao', 'area_talhao', 'area_aplicacao', 'unidade_area', 'cultura', 'variedade',
        'grupo_operacao', 'operacao', 'dap',
        nome === 'corretivo_fertilizante' ? 'materia_prima' : 'principio_ativo', 'nome_produto_comercial',
        'unidade_produto', 'dose_padrao', 'dose_ha', 'volume']];
    });
    plano.grupos.forEach((g) => {
      const aba = abasRec[abaDoGrupo(g)];
      g.operacoes.forEach((op) => {
        talhoes.forEach((t) => {
          const ajuste = op.talhoes[t.nome];
          if (!ajuste) return;
          const r = Planos.receitaDoTalhao(op, ajuste);
          if (!r) return;
          const variedade = Planos.linhasPlantio(plantio, t.nome).map((l) => l.variedade).filter(Boolean).join(' + ');
          r.produtos.filter(Planos.linhaPreenchida).forEach((l) => {
            const dose = Planos.doseTalhao(op, ajuste, l);
            aba.push([plano.fazenda, t.nome, t.area, t.area, 'ha', plano.cultura, variedade, g.nome, op.nome,
              op.dap ?? '', l.principioAtivo || '', l.produto || '', l.unidade || '',
              l.dose ?? '', dose ?? '', dose !== null && dose !== undefined ? Math.round(dose * t.area * 100) / 100 : '']);
          });
        });
      });
    });

    const livro = XLSX.utils.book_new();
    const anexar = (nome, linhas) => XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(linhas), nome);
    anexar('plano', abaPlano);
    anexar('operacoes', abaOperacoes);
    anexar('cultura_variedade', abaVariedade);
    ABAS_REC.forEach((nome) => anexar(nome, abasRec[nome]));
    XLSX.writeFile(livro, nomeArquivo(plano));
    Aviso.mostrar(`Plano exportado: ${nomeArquivo(plano)}`);
  }

  return { exportar };
})();
