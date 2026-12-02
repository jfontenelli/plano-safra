/*
 * Páginas que dependem de plano (Cronograma, Calendário, Operações, Estoque, Central OS) sem nenhum plano cadastrado (docs/DECISOES.md, 4.0):
 * convite para criar o primeiro plano.
 */
window.Telas = window.Telas || {};

window.Telas.semPlanos = function (item) {
  const TEXTO_PLANO = 'O Plano de Safra organiza as necessidades de compra de insumos, gera o Calendário Agrícola e, '
    + 'a partir da versão atualizada, cria automaticamente as Ordens de Serviço.';
  const ITENS = {
    calendario:   { titulo: 'Calendário', alvo: 'o Calendário', texto: TEXTO_PLANO, icone: Icones.calendario },
    cronograma:   { titulo: 'Cronograma de Safras', alvo: 'o Cronograma de Safras', texto: TEXTO_PLANO, icone: Icones.calendario },
    'central-os': { titulo: 'Central OS', alvo: 'a Central OS', texto: TEXTO_PLANO, icone: Icones.documento },
    'planejado-executado': { titulo: 'Operações', alvo: 'as Operações', texto: TEXTO_PLANO, icone: Icones.prancheta },
    estoque:      { titulo: 'Estoque', alvo: 'o Estoque', texto: TEXTO_PLANO, icone: Icones.caixaOk },
  };
  const i = ITENS[item];
  return `
    <header class="cabecalho">
      <h1 class="cabecalho__titulo">${i.titulo}</h1>
    </header>
    <section class="em-construcao sem-planos">
      <div class="em-construcao__icone" aria-hidden="true">${i.icone}</div>
      <h2 class="em-construcao__titulo">Crie seu primeiro plano para visualizar ${i.alvo}</h2>
      <p class="em-construcao__texto">${i.texto}</p>
      <button class="botao botao--primario" type="button" data-acao="criar-plano">${Icones.mais} Criar Plano de Safra</button>
    </section>
  `;
};
