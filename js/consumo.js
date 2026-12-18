/*
 * Necessidade de insumos de um plano, talhão a talhão: a conta usada pelo Resumo › Produtos
 * (js/telas/indicadores.js) e pelo Risco de falta de produto (js/telas/falta-produtos.js).
 * Produtos das recomendações: dose do talhão × área de plantio do talhão (soma das variedades no Plantio; 11/12/2026).
 * Sementes, uma por variedade do talhão: população × área de plantio ÷ germinação, na embalagem da cultura.
 */
window.Consumo = (function () {
  const cadastroDe = (nome) => DADOS.defensivos.find((d) => d.produto === nome) || {};
  // Grupo de insumo pela classe do produto no cadastro (Fertilizantes, Defensivos, Corretivos…)
  const grupoDe = (cad) => DADOS.grupoInsumoPorClasse[cad.classe] || (cad.fertilidade ? 'Fertilizantes' : 'Defensivos');

  // p: o plano; grupos: os grupos de uma versão; talhoes: os talhões considerados.
  // Devolve uma linha por talhão × produto: { plano, talhao, area, produto, grupo, unidade, unidadeDose?, areaAplicada, quantidade }
  function doPlano(p, grupos, talhoes) {
    const itens = [];
    // Área de plantio do talhão: a soma das áreas das variedades no grupo Plantio da versão (sem variedade, 0)
    const opPl = ((grupos.find((g) => g.tipo === 'Sementes') || {}).operacoes || [])[0];
    const areaPlantio = (t) => {
      const ls = opPl ? Planos.linhasPlantio(opPl, t.nome) : [];
      return ls.reduce((s_, l, i) => s_ + (l.variedade ? Planos.areaLinhaPlantio(ls, i, t.area) || 0 : 0), 0);
    };
    grupos.forEach((g) => g.operacoes.forEach((op) => talhoes.forEach((t) => {
      const base = { plano: p, talhao: t.nome, area: t.area };
      const linhasPl = Planos.linhasPlantio(op, t.nome);
      linhasPl.forEach((pl, i) => {
        if (!pl.variedade || !pl.populacao) return;
        const areaVar = Planos.areaLinhaPlantio(linhasPl, i, t.area) || 0;
        const germ = (Planos.germinacaoLinha(op, t.nome, pl) || 100) / 100;
        const emb = DADOS.embalagemSemente[p.cultura] || DADOS.embalagemSemente.Soja;
        itens.push({ ...base, produto: pl.variedade, grupo: 'Sementes', unidade: emb.texto, unidadeDose: `${emb.nome}/ha`, areaAplicada: areaVar,
          quantidade: pl.populacao * 1000 * areaVar / germ / emb.sementes });
      });
      const ajuste = op.talhoes && op.talhoes[t.nome];
      if (!ajuste) return;
      Planos.linhasTalhao(op, ajuste).forEach((linha) => {
        const cad = cadastroDe(linha.produto);
        const dose = Planos.doseTalhao(op, ajuste, linha);
        itens.push({ ...base, produto: linha.produto, grupo: grupoDe(cad), unidade: linha.unidade || cad.unidade || '', areaAplicada: areaPlantio(t),
          dose, quantidade: dose * areaPlantio(t) });
      });
    })));
    return itens;
  }

  return { doPlano };
})();
