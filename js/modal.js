/*
 * Janela modal reutilizável (fundo escurecido + caixa central).
 * Pode abrir um modal por cima de outro.
 * Fecha pela tecla Esc, clicando fora, em qualquer elemento com data-fechar
 * ou ao trocar de tela pelo menu. Enquanto aberto, o Tab fica preso dentro dele.
 * opcoes.devolverFoco: elemento que recebe o foco ao fechar (padrão: o que tinha o foco ao abrir).
 * opcoes.aoClicarFora: se informado, clicar fora não fecha; chama esta função (ex.: pedir para finalizar).
 * opcoes.idTitulo: id do título (padrão "modal-titulo"; outro id quando abre por cima de outro modal).
 */
window.Modal = {
  abrir(html, opcoes = {}) {
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.innerHTML = `<div class="modal ${opcoes.classe || ''}" role="dialog" aria-modal="true"
                            aria-labelledby="${opcoes.idTitulo || 'modal-titulo'}">${html}</div>`;

    const focoAnterior = opcoes.devolverFoco || document.activeElement;

    function fechar() {
      document.removeEventListener('keydown', aoTeclar);
      window.removeEventListener('hashchange', fechar);
      fundo.remove();
      if (focoAnterior && document.body.contains(focoAnterior)) focoAnterior.focus();
    }

    // Com um modal aberto por cima de outro, o Esc fecha só o de cima
    function aoTeclar(e) {
      const abertos = document.querySelectorAll('.modal-fundo');
      if (abertos[abertos.length - 1] !== fundo) return;
      if (e.key === 'Escape') fechar();
      if (e.key === 'Tab') prenderFoco(e);
    }

    // Tab no último elemento volta ao primeiro (e Shift+Tab no primeiro vai ao último)
    function prenderFoco(e) {
      const focaveis = [...fundo.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (!fundo.contains(document.activeElement)) { e.preventDefault(); primeiro.focus(); }
      else if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }

    fundo.addEventListener('click', (e) => {
      if (e.target === fundo && opcoes.aoClicarFora) { opcoes.aoClicarFora(); return; }
      if (e.target === fundo || e.target.closest('[data-fechar]')) fechar();
    });
    document.addEventListener('keydown', aoTeclar);
    window.addEventListener('hashchange', fechar);

    document.body.appendChild(fundo);
    return { elemento: fundo.firstElementChild, fechar };
  },

  /*
   * Pergunta com botões. botoes: [{ rotulo, classe ('primario' | 'secundario' | 'perigo'), acao }]
   * O primeiro botão "secundario" sem ação funciona como Cancelar.
   */
  confirmar({ titulo, texto, botoes }) {
    const modal = Modal.abrir(`
      <div class="modal__corpo">
        <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        ${titulo ? `<h2 class="modal__titulo" id="modal-titulo">${titulo}</h2>` : ''}
        ${texto ? `<p class="modal__texto${titulo ? '' : ' modal__texto--so'}">${texto}</p>` : ''}
      </div>
      <div class="modal__rodape">
        ${botoes.map((b, i) => `<button class="botao botao--${b.classe || 'secundario'}" type="button" data-botao="${i}">${b.rotulo}</button>`).join('')}
      </div>
    `, { classe: 'modal--pequeno' });

    modal.elemento.addEventListener('click', (e) => {
      const b = e.target.closest('[data-botao]');
      if (!b) return;
      modal.fechar();
      const acao = botoes[b.dataset.botao].acao;
      if (acao) acao();
    });
    modal.elemento.querySelector('.modal__rodape .botao:last-child').focus();
    return modal;
  }
};

/*
 * Mensagem curta no rodapé da tela ("Recomendação aplicada em 11 talhões"),
 * com ação opcional (ex.: Desfazer). Some sozinha depois de alguns segundos.
 */
window.Aviso = {
  // Só para o leitor de tela (ex.: "Salvo"), sem mostrar nada nem tirar o foco. A região fica sempre na página;
  // o texto é trocado depois de um instante para ser lido de novo quando repete.
  anunciar(texto) {
    let regiao = document.getElementById('anuncio-leitor');
    if (!regiao) {
      regiao = document.createElement('div');
      regiao.id = 'anuncio-leitor'; regiao.className = 'so-leitor'; regiao.setAttribute('role', 'status');
      document.body.appendChild(regiao);
    }
    regiao.textContent = '';
    setTimeout(() => { regiao.textContent = texto; }, 50);
  },

  // dentro: mostra o aviso dentro de um elemento (ex.: o mapa), embaixo à esquerda;
  // fixo: não some sozinho; tem o X para fechar (quem chamou também pode tirar com o remove() do elemento devolvido)
  mostrar(texto, { acao, aoAgir, dentro, fixo } = {}) {
    document.querySelector('.aviso')?.remove();
    const aviso = document.createElement('div');
    aviso.className = dentro ? 'aviso aviso--dentro' : 'aviso';
    aviso.setAttribute('role', 'status');
    aviso.innerHTML = `<span>${texto}</span>${acao ? `<button class="aviso__acao" type="button">${acao}</button>` : ''}`
      + (fixo ? `<button class="aviso__fechar" type="button" aria-label="Fechar" title="Fechar">${Icones.fechar}</button>` : '');
    (dentro || document.body).appendChild(aviso);
    const sumir = () => aviso.remove();
    const tempo = fixo ? null : setTimeout(sumir, acao ? 7000 : 4000);
    aviso.querySelector('.aviso__acao')?.addEventListener('click', () => {
      clearTimeout(tempo); sumir(); aoAgir();
    });
    aviso.querySelector('.aviso__fechar')?.addEventListener('click', (e) => { e.stopPropagation(); sumir(); });
    return aviso;
  }
};
