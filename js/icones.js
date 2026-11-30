/*
 * Ícones em SVG usados nas telas (traço, herdam a cor do texto).
 */
window.Icones = (function () {
  const svg = (conteudo) =>
    `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${conteudo}</svg>`;

  return {
    // Limpar filtros (vassoura)
    limpar: svg('<path d="M12 3v7"/><path d="M8 10h8l1.5 10h-11z"/><path d="M10 20v-4M14 20v-4"/>'),
    fechar: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    mais:   svg('<path d="M12 5v14M5 12h14"/>'),
    lista:  svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h1M12 9h4M8 12h1M12 12h4M8 15h1M12 15h4"/>'),
    lapis:  svg('<path d="M4 20l1-4L16 5a2 2 0 0 1 3 3L8 19Z"/><path d="M14 7l3 3"/>'),
    planilha: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9.5 12.5l5 5M14.5 12.5l-5 5"/>'),
    broto:  svg('<path d="M12 21v-9"/><path d="M12 12c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5Z"/><path d="M12 14c0-3.5-2.2-5.5-6.5-5.5 0 3.8 2.2 5.5 6.5 5.5Z"/>'),
    moedas: svg('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/><path d="M5 14v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>'),
    grafico: svg('<path d="M4 20h16"/><rect x="6" y="12" width="3" height="6" rx=".5"/><rect x="11" y="8" width="3" height="10" rx=".5"/><rect x="16" y="4" width="3" height="14" rx=".5"/>'),
    seta:   svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    voltar: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    lixeira: svg('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>'),
    mapa:   svg('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z"/><path d="M9 4v14M15 6v14"/>'),
    talhoes: svg('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>'),
    anterior: svg('<path d="M15 6l-6 6 6 6"/>'),
    proxima: svg('<path d="M9 6l6 6-6 6"/>'),
    abaixo: svg('<path d="M6 9l6 6 6-6"/>'),
    documento:  svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>'),
    engrenagem: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
    info:   svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    alerta: svg('<path d="M12 3l10 18H2Z"/><path d="M12 10v5M12 18h.01"/>'),
    busca:  svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    recolher: svg('<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/>'),
    expandir: svg('<path d="M13 6l6 6-6 6M5 6l6 6-6 6"/>'),
    // Painel do talhão: ampliar (setas diagonais para fora) e reduzir (setas diagonais para dentro)
    ampliar: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
    reduzir: svg('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
    certo:  svg('<path d="M5 12l5 5 9-10"/>'),
    tabela: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>'),
    carregando: svg('<path d="M12 3a9 9 0 1 0 9 9"/>'),
    // Disquete em dois tons: corpo com preenchimento claro (classe icone-disquete__fundo), tampa e etiqueta
    disquete: svg('<path class="icone-disquete__fundo" d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2Z"/><path d="M8 3v5h7V3M13 5v1"/><rect x="7" y="12" width="10" height="8" rx="1"/><path d="M9.5 15h5M9.5 17.5h5"/>'),
    cadeado: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    casa:   svg('<path d="M3 20h18"/><path d="M5 20V9l7-5 7 5v11"/><path d="M10 20v-6h4v6"/>'),
    // Resumo › Indicadores: a guia (gráfico de pizza) e o cartão Colheita (espiga)
    // Mais filtros (controles deslizantes)
    ajustes: svg('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
    // Resumo › Produtos (caixa)
    // Estoque suficiente (Risco de falta de produto): a caixa com o check
    caixaOk: svg('<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 1.5-.8"/><path d="M21 8v6"/><path d="M12 13v8"/><path d="M15.5 18.5l2 2 4-4"/>'),
    // Estoque insuficiente (Risco de falta de produto): a caixa com o x
    caixaX: svg('<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 1.5-.8"/><path d="M21 8v6"/><path d="M12 13v8"/><path d="M16 16l4.5 4.5M20.5 16 16 20.5"/>'),
    // Quantidade total planejada (modal do Risco de falta de produto): as camadas
    camadas: svg('<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>'),
    // Dados atualizados (Gestão da Lavoura › Operações): as setas em círculo
    sincronizar: svg('<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>'),
    caixa: svg('<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>'),
    pizza: svg('<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>'),
    colheita: svg('<path d="M12 21V9"/><path d="M12 9c-2.5 0-3.5-2-3.5-4 2.5 0 3.5 2 3.5 4Zm0 0c2.5 0 3.5-2 3.5-4-2.5 0-3.5 2-3.5 4Zm0 5c-2.5 0-3.5-2-3.5-4 2.5 0 3.5 2 3.5 4Zm0 0c2.5 0 3.5-2 3.5-4-2.5 0-3.5 2-3.5 4Zm0 5c-2.5 0-3.5-2-3.5-4 2.5 0 3.5 2 3.5 4Zm0 0c2.5 0 3.5-2 3.5-4-2.5 0-3.5 2-3.5 4Z"/>'),
    // Validação: Resumo da validação (prancheta com o visto)
    prancheta: svg('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 13l2 2 4-4"/>'),
    // Validação: Ignorar (círculo cortado), pendência ignorada (olho fechado) e Desfazer (seta que volta)
    proibido: svg('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
    olhoFechado: svg('<path d="M3 12s3.5-6 9-6c1.6 0 3 .5 4.2 1.2M21 12s-3.5 6-9 6c-1.6 0-3-.5-4.2-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M4 4l16 16"/>'),
    desfazer: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    inserir: svg('<path d="M4 5h16M4 19h16"/><path d="M12 8.5v7M8.5 12h7"/>'),
    copiar: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    // Monitoramento › Aplicações: aplicação pendente (exclamação no círculo) e futura (calendário com relógio)
    pendente: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>'),
    // Executada (Calendário, 10/11/2026): o check no círculo, da mesma família da exclamação da Atrasada
    executada: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 10"/>'),
    futura: svg('<path d="M11 19H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M4 10h14M8 3v4M14 3v4"/><circle cx="17" cy="17" r="4"/><path d="M17 15.5V17l1 1"/>'),
    relogio: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    calendario: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    ordenar: svg('<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>'),
    acima: svg('<path d="M8 14l4-4 4 4"/>'),
    // Central de Operações: balão (justificativas)
    balao: svg('<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>'),
    funil: svg('<path d="M4 5h16l-6 8v5l-4 2v-7Z"/>'),
    // Filtro do Calendário de Operações (25/11/2026): funil de topo arredondado, com a haste cortada em diagonal
    filtro: svg('<path d="M5.6 4h12.8a1.5 1.5 0 0 1 1.1 2.5L14 12.6V18l-4 3v-8.4L4.5 6.5A1.5 1.5 0 0 1 5.6 4Z"/>'),
    baixar: svg('<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>'),
    alfinete: svg('<path d="M12 17v5"/><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3Z"/>'),
    // Geometria dos talhões (13/11/2026): importar arquivo (seta para cima), desenhar polígono e enquadrar a fazenda
    // Arquivo com seta para cima (30/11/2026): escolha do arquivo no Importar geometria
    arquivo: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M12 18v-6M9.5 14.5 12 12l2.5 2.5"/>'),
    importar: svg('<path d="M12 15V4M7 9l5-5 5 5"/><path d="M5 15v4h14v-4"/>'),
    poligono: svg('<path d="M4 8l8-5 8 5-2 12H6Z"/><path d="M12 9v6M9 12h6"/>'),
    // Unir polígonos (30/11/2026): dois quadrados sobrepostos, um tracejado; Dividir polígono: colchetes com uma linha no meio
    unir: svg('<rect x="3" y="3" width="12" height="12" rx="1"/><rect x="9" y="9" width="12" height="12" rx="1" stroke-dasharray="2.5 2.5"/>'),
    dividir: svg('<path d="M8 4H4v16h4M16 4h4v16h-4M12 3v18"/>'),
    enquadrar: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1"/>'),
    mais_opcoes: svg('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>')
  };
})();
