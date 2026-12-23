/*
 * Modal "Como deseja iniciar o plano?"
 * Abre por cima da Visão Geral ao abrir um plano ainda não iniciado (só a versão 0.1, vazia: Versoes.aIniciar).
 * Opções: Usar tarefas cadastradas no ERP Compass · Copiar outro plano de safra (uma embaixo da outra).
 * "Começar o planejamento" cria a 0.2 em construção com esse conteúdo (Versoes.comecar) e abre o plano no Planejamento.
 * Cancelar ou X: fecha sem iniciar (o plano continua não iniciado).
 * Também é a etapa 2 do Criar Plano de Safra (Telas.abrirModalCriarPlano): embutir desenha as opções
 * dentro dele, para o plano que ainda vai nascer (rascunho: safra, fazenda, cultura, talhões e áreas).
 */
window.Telas = window.Telas || {};

window.Telas.inicioPlano = (function () {
  const esc = Util.escapar;

  const OPCOES = [
    { valor: 'modelo', titulo: 'Usar tarefas cadastradas no ERP Compass', icone: Icones.lista,
      texto: 'As tarefas são criadas e editadas somente no ERP Compass.' },
    { valor: 'copiar', titulo: 'Copiar outro plano de safra', icone: Icones.copiar,
      texto: 'Copie um plano de safra da mesma cultura.' }
  ];
  // Sem o nível Empresa (Util.comEmpresa), a Empresa não aparece
  const empresaTexto = (empresa) => (Util.comEmpresa() ? `${esc(empresa)} · ` : '');

  // Estado da escolha, por plano (só enquanto a página está aberta)
  const estados = {};
  function estadoDe(plano) {
    return estados[plano.id] = estados[plano.id] || { opcao: semTarefa(plano) ? 'copiar' : 'modelo', copiarDe: '', tentou: false };
  }

  // 17/12/2026: cultura sem tarefa cadastrada no ERP Compass: "Usar tarefas" indisponível (só a cópia)
  const semTarefa = (plano) => !Planos.temTarefas(plano.cultura);

  // Planos que podem ser copiados: mesma cultura, qualquer fazenda e safra, só os que têm versão publicada
  // com operações. Usa sempre a última versão publicada.
  function copiaveis(plano) {
    return DADOS.planos.filter((p) => p !== plano && p.cultura === plano.cultura)
      .map((p) => ({ p, v: Versoes.ultimaPublicada(p) }))
      .filter(({ v }) => v && v.grupos.length);
  }

  // Conteúdo do corpo do modal (redesenhado a cada escolha)
  function desenhar(plano) {
    const e = estadoDe(plano);
    return `
        <fieldset class="inicios">
          <legend class="so-leitor">Como deseja iniciar o plano?</legend>
          <div class="inicios__grade inicios__grade--lista">
            ${OPCOES.map((o) => { const off = o.valor === 'modelo' && semTarefa(plano); return `
              <label class="card-inicio${off ? ' card-inicio--off' : ''}">
                <input class="card-inicio__radio" type="radio" name="ini-opcao" value="${o.valor}" ${o.valor === e.opcao ? 'checked' : ''}${off ? ' disabled' : ''}>
                <span class="card-inicio__icone">${o.icone}</span>
                <span class="card-inicio__textos">
                  <span class="card-inicio__titulo">${o.titulo}</span>
                  <span class="card-inicio__texto">${off ? `Nenhuma tarefa cadastrada no ERP Compass para a cultura ${esc(plano.cultura)}.` : o.texto}</span>
                </span>
              </label>`; }).join('')}
          </div>
        </fieldset>
        ${e.opcao === 'copiar' ? detalheCopiar(plano, e) : ''}`;
  }

  // Abre o modal. aoComecar(grupos, aviso): chamado com o conteúdo escolhido.
  function abrir(plano, { aoComecar }) {
    delete estados[plano.id]; // cada abertura começa do zero (Usar modelo marcado)
    const modal = Modal.abrir(`
      <div class="modal__corpo">
        <button class="modal__fechar" type="button" aria-label="Fechar" data-fechar>${Icones.fechar}</button>
        <h2 class="modal__titulo" id="modal-titulo">Como deseja iniciar o plano?</h2>
        <p class="modal__subtitulo">Safra ${esc(plano.safra)} · ${empresaTexto(plano.empresa)}Fazenda ${esc(plano.fazenda)} · ${esc(plano.cultura)}</p>
        <div data-ini-corpo></div>
      </div>
      <div class="modal__rodape">
        <button class="botao botao--secundario" type="button" data-fechar>Cancelar</button>
        <button class="botao botao--primario" type="button" data-ini="comecar">Começar o planejamento</button>
      </div>
    `, { classe: 'modal--formulario modal--largo' });
    const corpo = modal.elemento.querySelector('[data-ini-corpo]');
    const redesenhar = () => { corpo.innerHTML = desenhar(plano); };
    redesenhar();
    ligar(modal.elemento, plano, {
      redesenhar,
      aoComecar: (grupos, aviso) => { modal.fechar(); aoComecar(grupos, aviso); }
    });
    corpo.querySelector('[name="ini-opcao"]:checked')?.focus();
  }

  function detalheCopiar(plano, e) {
    const lista = copiaveis(plano);
    return `
      <div class="importar">
        <label class="campo__rotulo" for="ini-copiar">Plano para copiar <span class="obrigatorio" aria-hidden="true">*</span></label>
        ${lista.length ? `
          <select class="campo__controle inicio-plano__copiar" id="ini-copiar" data-ini="copiar-de">
            <option value="" disabled ${e.copiarDe ? '' : 'selected'}>Selecione um plano de ${esc(plano.cultura)}</option>
            ${lista.map(({ p, v }) => `
              <option value="${p.id}" ${String(p.id) === e.copiarDe ? 'selected' : ''}>
                Safra ${esc(p.safra)} · ${empresaTexto(p.empresa)}Fazenda ${esc(p.fazenda)} · versão ${esc(v.num)}
              </option>`).join('')}
          </select>
          <p class="inicio-plano__nota">Copia a última versão atualizada do plano escolhido: grupos de tarefa, tarefas, recomendações com produtos e doses padrão.</p>
          ${e.tentou && !e.copiarDe ? '<p class="erro-campo" role="alert">Escolha o plano para copiar.</p>' : ''}`
          : `<p class="inicio-plano__nota">Ainda não há plano de ${esc(plano.cultura)} atualizado para copiar.</p>`}
      </div>`;
  }

  // Liga os eventos. aoComecar(grupos, aviso) cria a versão; redesenhar desenha a tela de novo.
  function ligar(el, plano, { aoComecar, redesenhar }) {
    const e = estadoDe(plano);
    el.addEventListener('change', (ev) => {
      if (ev.target.name === 'ini-opcao') {
        e.opcao = ev.target.value; e.tentou = false; redesenhar();
        el.querySelector(`[name="ini-opcao"][value="${e.opcao}"]`)?.focus();
      } else if (ev.target.dataset.ini === 'copiar-de') {
        e.copiarDe = ev.target.value; redesenhar();
      }
    });
    el.addEventListener('click', (ev) => {
      const acao = ev.target.closest('[data-ini]')?.dataset.ini;
      if (acao === 'comecar') comecar(plano, e, el, { aoComecar, redesenhar });
    });
  }

  function comecar(plano, e, el, { aoComecar, redesenhar }) {
    e.tentou = true;
    // Usar modelo: pelo modelo da cultura do plano (milho tem o seu)
    if (e.opcao === 'modelo' && !semTarefa(plano)) return fim(Planos.gruposModelo(Planos.modeloDaCultura(plano.cultura)), '');
    // Copiar plano existente
    const origem = DADOS.planos.find((p) => String(p.id) === e.copiarDe);
    if (!origem) { redesenhar(); el.querySelector('#ini-copiar')?.focus(); return; }
    const v = Versoes.ultimaPublicada(origem);
    fim(Planos.copiarSemTalhoes(v.grupos), `Copiado do plano da Fazenda ${esc(origem.fazenda)} (safra ${esc(origem.safra)}, versão ${esc(v.num)})`);

    function fim(grupos, aviso) {
      delete estados[plano.id];
      aoComecar(grupos, aviso);
    }
  }

  // Etapa 2 do Criar Plano: desenha as opções em "caixa" e liga os eventos em "el" (que tem o botão
  // data-ini="comecar"). Devolve desenhar, para desenhar de novo ao voltar à etapa.
  function embutir(el, caixa, plano, { aoComecar }) {
    delete estados[plano.id];
    const redesenhar = () => { caixa.innerHTML = desenhar(plano); };
    ligar(el, plano, { redesenhar, aoComecar: (grupos, aviso) => aoComecar(grupos, aviso) });
    // A opção marcada depende da cultura, escolhida na etapa 1: cultura nova começa do zero (Usar tarefas, ou a cópia
    // se ela não tem tarefa). Voltar e avançar com a mesma cultura mantém o que foi escolhido
    let cultura = null;
    return () => {
      if (plano.cultura !== cultura) {
        cultura = plano.cultura;
        Object.assign(estadoDe(plano), { opcao: semTarefa(plano) ? 'copiar' : 'modelo', copiarDe: '', tentou: false });
      }
      redesenhar();
    };
  }

  return { abrir, embutir, copiaveis };
})();
