"""Páginas da interface do AutoDoc. As ações só registram decisões e põem tarefas na fila; o orquestrador executa."""
from __future__ import annotations

import os
import subprocess
import sys
from datetime import datetime
from html import escape
from pathlib import Path

import streamlit as st

import fluxograma
from autodoc import agentes, config, configuracoes, estado, fluxo, inventario, orquestrador, word
from autodoc.processos import SEM_JANELA

CLASSE_STATUS = {
    "Aguardando edição": "st-ag-edicao", "Editando": "st-editando", "Aguardando revisão": "st-ag-revisao",
    "Revisando": "st-revisando", "Aguardando aprovação": "st-ag-aprovacao", "Aguardando CRM": "st-ag-crm",
    "Finalizado": "st-finalizado", "Impedimento": "st-impedimento",
}
GRUPOS = {"cadastro": "Cadastros", "plano_safra": "Plano de Safra", "menu_geral": "Menu geral"}
ORDEM_TABELA = {"Aguardando aprovação": 0, "Aguardando CRM": 1, "Impedimento": 2, "Editando": 3, "Revisando": 3,
                "Aguardando edição": 4, "Aguardando revisão": 4, "Finalizado": 5}
CARTOES = [
    ("todos", "Todos", [], False),
    ("fila", "Na fila", ["Aguardando edição", "Aguardando revisão"], True),
    ("aprovacao", "Aguardando aprovação", ["Aguardando aprovação"], False),
    ("crm", "Aguardando CRM", ["Aguardando CRM"], False),
    ("final", "Finalizados", ["Finalizado"], False),
]

PAGINA_DECISOES = None  # definida pelo app.py (navegação)

TRADUCAO = """
<script>
const doc = window.parent.document;
if (!window.parent.__autodocTraducao) {
  window.parent.__autodocTraducao = true;
  const mapa = {"Select all": "Selecionar todos", "Choose options": "Selecionar", "Clear all": "Limpar seleção",
                "No results": "Nenhum resultado", "Choose an option": "Selecionar"};
  const traduzir = (raiz) => {
    const w = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (mapa[t]) n.nodeValue = n.nodeValue.replace(t, mapa[t]); }
  };
  traduzir(doc.body);
  new MutationObserver((ms) => ms.forEach((m) => {
    m.addedNodes.forEach((x) => { if (x.nodeType === 1) traduzir(x); else if (x.parentNode) traduzir(x.parentNode); });
    if (m.type === "characterData" && m.target.parentNode) traduzir(m.target.parentNode);
  })).observe(doc.body, {childList: true, subtree: true, characterData: true});
}
</script>
"""


def tradutor() -> None:
    """Textos em inglês dos componentes do Streamlit, traduzidos na página."""
    with st.container(key="tradutor"):
        st.iframe(TRADUCAO, height=1)


def esc(t) -> str:
    return escape(str(t or ""))


def contar_decisoes(dados: dict) -> int:
    return (sum(1 for s in dados["solicitacoes"] if s["situacao"] == "pendente" and s["tipo"] in ("prototipo", "publicacao"))
            + sum(1 for a in dados["alteracoes_prototipo"] if a["estado"] == "aguardando_aprovacao"))


def decorrido(iso: str | None) -> str:
    if not iso:
        return ""
    seg = max(0, int((datetime.now() - datetime.fromisoformat(iso)).total_seconds()))
    h, r = divmod(seg, 3600)
    m, s = divmod(r, 60)
    return f"{h} h {m:02d} min" if h else f"{m} min {s:02d} s"


def tokens(n) -> str:
    if not n:
        return ""
    return f"{n / 1000:.1f} mil tokens".replace(".", ",") if n >= 1000 else f"{n} tokens"


def aviso(msg: str, erro: bool = False) -> None:
    st.session_state["_aviso"] = (msg, erro)


def mostrar_aviso() -> None:
    if "_aviso" in st.session_state:
        msg, erro = st.session_state.pop("_aviso")
        st.toast(msg, icon=":material/error:" if erro else ":material/check:")


def acao(funcao, *args, sucesso: str = "") -> None:
    try:
        funcao(*args)
        if sucesso:
            aviso(sucesso)
    except (fluxo.ErroFluxo, ValueError, PermissionError) as e:
        aviso(str(e), erro=True)


def abrir_copia(caminho: Path) -> None:
    """Abre uma cópia do Word, só para leitura: o original fica livre para o Claudinho e o Gepeto (Word aberto
    trava o arquivo e seguraria a fila). O que for mudado na cópia não volta para o documento."""
    if not caminho.exists():
        aviso(f"Não encontrado: {caminho}", erro=True)
        return
    import shutil
    pasta = config.temporarios() / "leitura"
    pasta.mkdir(parents=True, exist_ok=True)
    copia = pasta / f"{caminho.stem} (cópia para leitura {datetime.now():%H%M%S}){caminho.suffix}"
    try:
        shutil.copy2(caminho, copia)
        os.startfile(str(copia))  # type: ignore[attr-defined]
        aviso(f"Abrindo uma cópia para leitura de {caminho.name}. O que você mudar nela não vale para o documento.")
    except Exception as e:  # noqa: BLE001
        aviso(f"Não foi possível abrir: {e}", erro=True)


def abrir(caminho: Path, pasta: bool = False) -> None:
    alvo = caminho.parent if pasta else caminho
    if not alvo.exists():
        aviso(f"Não encontrado: {alvo}", erro=True)
        return
    try:
        os.startfile(str(alvo))  # type: ignore[attr-defined]
        aviso(f"Abrindo {alvo.name}")
    except Exception as e:  # noqa: BLE001
        aviso(f"Não foi possível abrir: {e}", erro=True)


def abrir_dialogo(tipo: str, chave: str | None = None) -> None:
    st.session_state["dialogo"] = {"tipo": tipo, "chave": chave}


def fechar_dialogo() -> None:
    st.session_state.pop("dialogo", None)


# ----- Atualização automática -----

def acompanhar_estado() -> None:
    @st.fragment(run_every="4s")
    def _vigia():
        arq = config.dados() / "estado.json"
        marca = arq.stat().st_mtime if arq.exists() else 0
        anterior = st.session_state.get("_marca_estado")
        st.session_state["_marca_estado"] = marca
        if anterior is not None and marca != anterior and "dialogo" not in st.session_state:
            st.rerun(scope="app")
    _vigia()


# =====================================================================================================
# Documentações
# =====================================================================================================

def _preparar_docs(dados: dict) -> tuple[list[dict], dict]:
    docs = [d for d in dados["documentos"].values() if not d["chave"].startswith("invalido/") or d.get("presente")]
    fila = {t["chave"]: t for t in dados["fila"] if t["situacao"] in ("pendente", "executando")}
    posicoes = {}
    for f in ("claudinho", "gepeto"):
        for i, t in enumerate(estado.pendentes(dados, f), 1):
            posicoes[t["chave"]] = (f, i)
    for d in docs:
        d["_exibido"] = estado.status_exibido(d)
        t = fila.get(d["chave"])
        d["_tarefa"] = t
        d["_na_fila"] = bool(t and t["situacao"] == "pendente" and t["fila"] in ("claudinho", "gepeto"))
        d["_posicao"] = posicoes.get(d["chave"])
        d["_nome"] = inventario.nome_legivel(d.get("nome") or d["chave"])
    return docs, fila


def _escolher_cartao(status: list[str], so_fila: bool) -> None:
    st.session_state["f_status"] = list(status)
    st.session_state["f_fila"] = so_fila


def _limpar_filtros() -> None:
    for k in ("f_status", "f_grupo"):
        st.session_state[k] = []
    st.session_state["f_busca"] = ""
    st.session_state["f_fila"] = False
    st.session_state["f_hab"] = False


def _passa(d: dict) -> bool:
    busca = st.session_state.get("f_busca", "").strip().lower()
    if busca and busca not in (d["_nome"] + " " + d.get("arquivo", "") + " " + str(d.get("chamado") or "")).lower():
        return False
    if st.session_state.get("f_grupo") and d.get("grupo") not in st.session_state["f_grupo"]:
        return False
    if st.session_state.get("f_status") and d["_exibido"] not in st.session_state["f_status"]:
        return False
    if st.session_state.get("f_fila") and not d["_na_fila"]:
        return False
    if st.session_state.get("f_hab") and not d.get("habilitado"):
        return False
    return True


def _filtros(docs: list[dict], impedidos: bool) -> None:
    st.session_state.setdefault("f_status", [])
    st.session_state.setdefault("f_fila", False)
    opcoes = estado.STATUS + ([estado.STATUS_IMPEDIMENTO] if impedidos else [])
    st.session_state["f_status"] = [s for s in st.session_state["f_status"] if s in opcoes]
    c = st.columns([3.2, 2, 2, 1.6, 0.4], vertical_alignment="center")
    c[0].text_input("Buscar", key="f_busca", placeholder="Buscar documentação ou nº do chamado",
                    label_visibility="collapsed")
    c[1].multiselect("Grupo", sorted({d.get("grupo", "") for d in docs}), key="f_grupo", placeholder="Grupo",
                     label_visibility="collapsed", format_func=lambda g: GRUPOS.get(g, g))
    c[2].multiselect("Status", opcoes, key="f_status", placeholder="Status", label_visibility="collapsed",
                     on_change=lambda: st.session_state.__setitem__("f_fila", False))
    c[3].toggle("Somente habilitados", key="f_hab")
    c[4].button("", icon=":material/filter_alt_off:", key="limpar_filtros", help="Limpar filtros",
                on_click=_limpar_filtros)


def _cartoes(docs: list[dict]) -> None:
    atual, so_fila = set(st.session_state["f_status"]), st.session_state["f_fila"]
    for col, (k, rotulo, status, fila_) in zip(st.columns(len(CARTOES)), CARTOES):
        n = sum((not status or d["_exibido"] in status) and (not fila_ or d["_na_fila"]) for d in docs)
        sel = set(status) == atual and fila_ == so_fila
        with col:
            with st.container(key=f"cartao_{k}"):
                st.markdown(f'<div class="ad-card{" sel" if sel else ""}"><div class="num">{n}</div>'
                            f'<div class="rot">{rotulo}</div></div>', unsafe_allow_html=True)
                st.button(f"Filtrar: {rotulo}", key=f"btn_{k}", on_click=_escolher_cartao, args=(status, fila_))


def _cartao_agente(titulo: str, agente: str, fila: str, status_filtro: str, dados: dict, progresso: dict) -> None:
    t = next((t for t in dados["fila"] if t["fila"] == fila and t["situacao"] == "executando"), None)
    sel = st.session_state.get("f_status") == [status_filtro]
    limite = None if t else configuracoes.limite_uso(fila)
    if limite:
        quando = (limite.get("em") or "")[11:16]
        corpo = (f'<div class="doc">Parado: limite de uso atingido</div>'
                 f'<div class="aviso">{esc(limite.get("mensagem") or "")}</div>'
                 f'<div class="rodape"><span>Parou às {esc(quando)}</span><span>O {agente} retoma do ponto em que '
                 f'parou</span></div>')
    elif not t:
        corpo = f'<div class="ocioso">Aguardando</div>'
    else:
        doc = dados["documentos"].get(t["chave"], {})
        p = progresso.get(t["id"], {})
        pct = p.get("percentual")
        barra = (f'<div class="trilho"><div class="cheio" style="width:{pct}%"></div></div>'
                 f'<span class="pct">{pct}%</span>') if pct is not None else \
            '<div class="trilho"><div class="indet"></div></div><span class="pct"></span>'
        etapa = doc.get("etapa") or ""
        rod_dir = esc(etapa) + (f' · {tokens(p.get("tokens"))}' if p.get("tokens") else "")
        corpo = (f'<div class="doc">{esc(inventario.nome_legivel(doc.get("nome", t["chave"])))}</div>'
                 f'<div class="barra">{barra}</div>'
                 f'<div class="ativ">{esc(p.get("atividade") or "Iniciando")}</div>'
                 f'<div class="aviso">Não abra este Word durante o processamento.</div>'
                 f'<div class="rodape"><span>⏱ {decorrido(t.get("iniciada_em"))}</span><span>{rod_dir}</span></div>')
    with st.container(key=f"agente_{fila}"):
        st.markdown(f'<div class="ad-ag{" sel" if sel else ""}"><div class="top"><b>{titulo}</b><span>{agente}</span>'
                    f'</div>{corpo}</div>', unsafe_allow_html=True)
        if st.button(f"Filtrar: {titulo}", key=f"btn_agente_{fila}"):
            _escolher_cartao([status_filtro], False)
            st.rerun(scope="app")
    if limite and st.button(f"Retomar {agente}", key=f"retomar_{fila}", type="primary", icon=":material/play_arrow:",
                            help="Clique quando o limite de uso tiver voltado. O documento que parou é o primeiro "
                                 "da fila."):
        configuracoes.retomar(fila)
        aviso(f"Fila do {agente} retomada")
        st.rerun(scope="app")


@st.fragment(run_every="3s")
def _agentes() -> None:
    dados = estado.carregar()
    progresso = orquestrador.ler_progresso()
    a, b = st.columns(2)
    with a:
        _cartao_agente("Editando", "Claudinho", "claudinho", "Editando", dados, progresso)
    with b:
        _cartao_agente("Revisando", "Gepeto", "gepeto", "Revisando", dados, progresso)


def _menu_secundario(d: dict, itens: list[str]) -> None:
    ch = d["chave"]
    with st.popover("⋯", help="Mais ações"):
        if "detalhes" in itens and st.button("Consultar detalhes", key=f"det_{ch}", type="tertiary"):
            abrir_dialogo("detalhes", ch)
            st.rerun()
        if "historico" in itens and st.button("Consultar histórico", key=f"hist_{ch}", type="tertiary"):
            abrir_dialogo("historico", ch)
            st.rerun()
        if "priorizar" in itens:
            alta = (d["_tarefa"] or {}).get("prioridade", 0) > 0
            if st.button("Prioridade normal" if alta else "Priorizar na fila", key=f"pri_{ch}", type="tertiary"):
                acao(fluxo.priorizar, ch, 0 if alta else 1, sucesso="Prioridade alterada")
                st.rerun()
        if "retirar" in itens and st.button("Retirar da fila", key=f"ret_{ch}", type="tertiary"):
            acao(fluxo.retirar_da_fila, ch, sucesso="Retirado da fila")
            st.rerun()
        if "leitura" in itens and st.button("Abrir Word (cópia para leitura)", key=f"lei_{ch}", type="tertiary",
                                             help="Abre uma cópia: o documento continua livre para os agentes."):
            abrir_copia(fluxo.caminho_trabalho(d))
            st.rerun()
        if "pasta" in itens and st.button("Abrir pasta do documento", key=f"pas_{ch}", type="tertiary"):
            abrir(fluxo.caminho_trabalho(d), pasta=True)
            st.rerun()


def _acoes(d: dict) -> None:
    ch, exibido, interno = d["chave"], d["_exibido"], d["status"]
    caminho = fluxo.caminho_trabalho(d)
    with st.container(horizontal=True, vertical_alignment="center", gap="small"):
        if exibido in ("Editando", "Revisando"):
            st.markdown('<span class="ad-execucao">Em execução</span>', unsafe_allow_html=True)
            _menu_secundario(d, ["detalhes"])
        elif exibido in ("Aguardando edição", "Aguardando revisão"):
            if d["_na_fila"]:
                pos = d["_posicao"]
                st.markdown(f'<span class="ad-sub">Na fila{f" · {pos[1]}º" if pos else ""}</span>',
                            unsafe_allow_html=True)
                _menu_secundario(d, ["leitura", "priorizar", "retirar", "detalhes", "pasta"])
            elif d.get("habilitado") and not d["_tarefa"]:
                if st.button("Adicionar à fila", key=f"add_{ch}", type="primary"):
                    acao(fluxo.adicionar_a_fila, ch, sucesso="Adicionado à fila")
                    st.rerun()
                _menu_secundario(d, ["leitura", "detalhes", "pasta"])
            else:
                _menu_secundario(d, ["leitura", "detalhes", "pasta"])
        elif interno == estado.AGUARDANDO_DECISAO:
            if st.button("Ver decisões", key=f"vdec_{ch}", type="primary"):
                st.switch_page(PAGINA_DECISOES)
            _menu_secundario(d, ["leitura", "detalhes", "pasta"])
        elif interno == estado.PUBLICANDO:
            st.markdown('<span class="ad-execucao">Publicando no Git</span>', unsafe_allow_html=True)
            _menu_secundario(d, ["detalhes"])
        elif interno == estado.AGUARDANDO_APROVACAO:
            if st.button("Abrir Word", key=f"w_{ch}"):
                abrir(caminho)
                st.rerun()
            if st.button("Enviar correções", key=f"cor_{ch}",
                         help="Envia os seus comentários novos do Word ao Claudinho, com prioridade."):
                acao(fluxo.enviar_correcoes, ch, sucesso="Correções enviadas ao Claudinho")
                st.rerun()
            if st.button("Aprovar", key=f"apr_{ch}", type="primary",
                         help="Encerra o ciclo de revisão e publica no Git."):
                abrir_dialogo("aprovar", ch)
                st.rerun()
            _menu_secundario(d, ["detalhes", "pasta"])
        elif interno == estado.AGUARDANDO_CRM:
            if st.button("Abrir Word", key=f"w_{ch}"):
                abrir(caminho)
                st.rerun()
            if st.button("Registrar chamado", key=f"crm_{ch}", type="primary"):
                abrir_dialogo("chamado", ch)
                st.rerun()
            _menu_secundario(d, ["detalhes", "historico", "pasta"])
        elif interno == estado.REGISTRANDO:
            st.markdown('<span class="ad-execucao">Registrando o chamado</span>', unsafe_allow_html=True)
        elif exibido == "Finalizado":
            if st.button("Abrir Word", key=f"w_{ch}"):
                abrir(caminho)
                st.rerun()
            _menu_secundario(d, ["historico", "detalhes", "pasta"])
        elif exibido == estado.STATUS_IMPEDIMENTO:
            if d.get("acao_para_retomar") and not d["_tarefa"]:
                if st.button("Tentar novamente", key=f"ret_{ch}", type="primary"):
                    acao(fluxo.retomar, ch, sucesso="Etapa posta de novo na fila")
                    st.rerun()
            _menu_secundario(d, ["leitura", "detalhes", "historico", "pasta"])


def _organizar_fila_e_pausa() -> None:
    cfg = configuracoes.carregar()
    pausado = cfg["fila_claudinho_pausada"] and cfg["fila_gepeto_pausada"]
    with st.container(horizontal=True, horizontal_alignment="right", gap="small"):
        if st.button("Organizar fila", key="org_fila", icon=":material/low_priority:"):
            abrir_dialogo("fila")
            st.rerun()
        if st.button("Retomar" if pausado else "Pausar", key="pausar", icon=":material/play_arrow:" if pausado
                     else ":material/pause:", help="Pausa o início de novas tarefas do Claudinho e do Gepeto. "
                     "O que já está em execução termina normalmente."):
            if pausado:
                configuracoes.retomar()
            else:
                configuracoes.salvar({"fila_claudinho_pausada": True, "fila_gepeto_pausada": True})
            aviso("Filas retomadas" if pausado else "Filas pausadas: nada novo começa até retomar")
            st.rerun()


def _tabela(docs: list[dict]) -> None:
    lista = sorted(filter(_passa, docs), key=lambda d: (ORDEM_TABELA.get(d["_exibido"], 6), d.get("grupo", ""),
                                                         int(d.get("id") or 0)))
    st.markdown('<div style="height:6px"></div>', unsafe_allow_html=True)
    cab_t, cab_b = st.columns([3, 2], vertical_alignment="center")
    cab_t.markdown(f'<div class="ad-titulo">Documentações <span class="ad-sub">({len(lista)})</span></div>',
                   unsafe_allow_html=True)
    with cab_b:
        _organizar_fila_e_pausa()
    larguras = [3.0, 1.1, 1.7, 1.0, 1.0, 3.6]
    with st.container(key="tabela"):
        cab = st.columns(larguras)
        for c, t in zip(cab, ("Documento", "Grupo", "Status", "Responsável", "Nº do chamado", "Ações")):
            c.markdown(f'<span class="ad-tab-cab">{t}</span>', unsafe_allow_html=True)
        if not lista:
            st.markdown('<span class="ad-sub">Nenhuma documentação com esses filtros.</span>', unsafe_allow_html=True)
        for d in lista:
            with st.container(key=f"linha_{d['chave'].replace('/', '__')}"):
                c = st.columns(larguras, vertical_alignment="center")
                sub = d.get("aviso") or d.get("impedimento") or (d.get("etapa") if d["_exibido"] not in
                                                                 ("Finalizado",) else "")
                if d["status"] == estado.AGUARDANDO_APROVACAO and d.get("conversas_abertas"):
                    sub = (f"{d['conversas_abertas']} comentário(s) aberto(s) no Word"
                           + (f" · {d['conversas_fontenelli']} para você" if d.get("conversas_fontenelli") else ""))
                c[0].markdown(f'<div class="ad-doc">{esc(d["_nome"])}</div>'
                              + (f'<div class="ad-sub">{esc(sub)[:120]}</div>' if sub else ""),
                              unsafe_allow_html=True)
                c[1].markdown(f'<span class="ad-sub">{esc(GRUPOS.get(d.get("grupo"), d.get("grupo")))}</span>',
                              unsafe_allow_html=True)
                c[2].markdown(f'<span class="ad-st {CLASSE_STATUS.get(d["_exibido"], "")}">{esc(d["_exibido"])}</span>',
                              unsafe_allow_html=True)
                c[3].markdown(f'<span class="ad-sub">{estado.RESPONSAVEL.get(d["_exibido"], "—")}</span>',
                              unsafe_allow_html=True)
                chamado = d.get("chamado") or (d.get("prefixo", "").split(" ")[-1]
                                               if d.get("prefixo") and d["prefixo"].split(" ")[-1].strip("0") else "")
                c[4].markdown(f'<span class="ad-sub">{esc(chamado) or "—"}</span>', unsafe_allow_html=True)
                with c[5]:
                    _acoes(d)


# ----- Janelas -----

@st.dialog("Registrar chamado", on_dismiss=fechar_dialogo)
def _dialogo_chamado(chave: str) -> None:
    doc = estado.carregar()["documentos"][chave]
    st.markdown(f"**{esc(inventario.nome_legivel(doc['nome']))}**")
    numero = st.text_input("Nº do chamado", placeholder="ex.: 123675")
    st.caption(f"O arquivo passará a {inventario.nome_final(doc, numero.strip() or '<número>')}")
    a, b = st.columns(2)
    if a.button("Cancelar", use_container_width=True):
        fechar_dialogo()
        st.rerun()
    if b.button("Registrar", type="primary", use_container_width=True, disabled=not numero.strip()):
        acao(fluxo.registrar_chamado, chave, numero, sucesso="Registro do chamado na fila do AutoDoc")
        fechar_dialogo()
        st.rerun()


@st.dialog("Aprovar documentação", on_dismiss=fechar_dialogo)
def _dialogo_aprovar(chave: str) -> None:
    doc = estado.carregar()["documentos"][chave]
    st.markdown(f"**{esc(inventario.nome_legivel(doc['nome']))}**")
    st.caption("Encerra o ciclo de revisão e inicia a publicação automática no Git (commit, merge na main, push e "
               "exclusão da branch e do worktree). Feche o Word antes.")
    if doc.get("pendencias_abertas"):
        st.warning(f"{len(doc['pendencias_abertas'])} pendência(s) do Gepeto não resolvida(s) nas rodadas "
                   "automáticas. Confira em Consultar detalhes.")
    a, b = st.columns(2)
    if a.button("Cancelar", use_container_width=True):
        fechar_dialogo()
        st.rerun()
    if b.button("Aprovar", type="primary", use_container_width=True):
        acao(fluxo.aprovar, chave, sucesso="Aprovado: publicação no Git iniciada")
        fechar_dialogo()
        st.rerun()


def _conteudo_detalhes(doc: dict, so_historico: bool = False) -> None:
    if so_historico:
        for h in reversed(doc.get("historico", [])[-80:]):
            st.markdown(f"`{h['quando']}` **{h['evento']}** — {h.get('detalhe', '')}")
        return
    aba1, aba3, aba4 = st.tabs(["Detalhes", "Resultados", "Histórico"])
    with aba1:
        caminho = fluxo.caminho_trabalho(doc)
        linhas = [("Arquivo", doc.get("arquivo")), ("Status", f"{estado.status_exibido(doc)} · {doc['status']}"),
                  ("Etapa", doc.get("etapa")), ("Rodada", f"{doc.get('rodada', 0)} de {configuracoes.limite_rodadas()}"),
                  ("Branch", doc.get("branch")), ("Worktree", doc.get("worktree")), ("Word de trabalho", str(caminho)),
                  ("Protótipo (HTML)", str(Path(doc["worktree"]) / "index.html") if doc.get("worktree") else None),
                  ("Chamado", doc.get("chamado")),
                  ("Comentários abertos no Word", (f"{doc['conversas_abertas']}"
                                                   + (f" ({doc.get('conversas_fontenelli', 0)} para a Fontenelli)"
                                                      if doc.get("conversas_fontenelli") else ""))
                   if doc.get("conversas_abertas") is not None else None)]
        for rot, val in linhas:
            if val:
                st.markdown(f'<span class="ad-rot">{rot}</span><br>{esc(val)}', unsafe_allow_html=True)
        st.caption("A discussão da documentação fica no Word: abra o documento para ler e responder os comentários.")
        if doc.get("pendencias_abertas"):
            st.markdown("**Pendências não resolvidas**")
            for p in doc["pendencias_abertas"]:
                st.markdown(f"- {p}")
    with aba3:
        for r in reversed(doc.get("resultados", [])):
            st.markdown(f"`{r['quando']}` **{r['agente']}** · {r['tipo']} · `{r['resultado']}`"
                        + (f" · {tokens(r.get('tokens'))}" if r.get("tokens") else ""))
            st.write(r["resumo"])
            for rotulo, campo in (("Correções necessárias", "correcoes_necessarias"),
                                  ("Sugestões opcionais", "sugestoes_opcionais"),
                                  ("Testes não executados", "testes_nao_executados")):
                if r.get(campo):
                    st.caption(rotulo)
                    for item in r[campo]:
                        st.markdown(f"- {item}")
        if not doc.get("resultados"):
            st.caption("Sem resultados ainda.")
    with aba4:
        for h in reversed(doc.get("historico", [])[-80:]):
            st.markdown(f"`{h['quando']}` **{h['evento']}** — {h.get('detalhe', '')}")


@st.dialog("Detalhes", width="large", on_dismiss=fechar_dialogo)
def _dialogo_detalhes(chave: str) -> None:
    doc = estado.carregar()["documentos"][chave]
    st.markdown(f"**{esc(inventario.nome_legivel(doc['nome']))}**")
    _conteudo_detalhes(doc)


@st.dialog("Histórico", width="large", on_dismiss=fechar_dialogo)
def _dialogo_historico(chave: str) -> None:
    doc = estado.carregar()["documentos"][chave]
    st.markdown(f"**{esc(inventario.nome_legivel(doc['nome']))}**")
    _conteudo_detalhes(doc, so_historico=True)


@st.dialog("Organizar fila", width="large", on_dismiss=fechar_dialogo)
def _dialogo_fila() -> None:
    dados = estado.carregar()
    for fila, titulo in (("claudinho", "Claudinho"), ("gepeto", "Gepeto")):
        st.markdown(f"**{titulo}**")
        exec_ = [t for t in dados["fila"] if t["fila"] == fila and t["situacao"] == "executando"]
        for t in exec_:
            st.markdown(f"<span class='ad-execucao'>Em execução:</span> "
                        f"{esc(inventario.nome_legivel(dados['documentos'][t['chave']]['nome']))}",
                        unsafe_allow_html=True)
        pend = estado.pendentes(dados, fila)
        if not pend and not exec_:
            st.caption("Fila vazia.")
        for i, t in enumerate(pend, 1):
            c = st.columns([0.4, 4, 1.2, 1.4, 1.2], vertical_alignment="center")
            c[0].markdown(f"{i}º")
            nome = inventario.nome_legivel(dados["documentos"][t["chave"]]["nome"])
            c[1].markdown(f"{esc(nome)}<br><span class='ad-sub'>{esc(dados['documentos'][t['chave']].get('etapa'))}"
                          f"{' · ' + esc(t.get('aviso')) if t.get('aviso') else ''}</span>", unsafe_allow_html=True)
            c[2].markdown(f"<span class='ad-sub'>{'Prioridade' if t.get('prioridade') else 'Normal'}</span>",
                          unsafe_allow_html=True)
            if c[3].button("Normal" if t.get("prioridade") else "Priorizar", key=f"fp_{t['id']}"):
                acao(fluxo.priorizar, t["chave"], 0 if t.get("prioridade") else 1)
                st.rerun(scope="fragment")
            if c[4].button("Retirar", key=f"fr_{t['id']}"):
                acao(fluxo.retirar_da_fila, t["chave"])
                st.rerun(scope="fragment")
    st.caption("A ordem é: prioridade (as correções da Fontenelli entram com prioridade) e, depois, ordem de chegada. "
               "O que está em execução não é interrompido.")


def _janelas() -> None:
    dlg = st.session_state.get("dialogo")
    if not dlg:
        return
    tipo, chave = dlg["tipo"], dlg.get("chave")
    {"chamado": _dialogo_chamado, "aprovar": _dialogo_aprovar, "detalhes": _dialogo_detalhes,
     "historico": _dialogo_historico}.get(tipo, lambda _c: _dialogo_fila())(chave)


def documentacoes() -> None:
    mostrar_aviso()
    dados = inventario.sincronizar()
    docs, _fila = _preparar_docs(dados)
    impedidos = any(d["_exibido"] == estado.STATUS_IMPEDIMENTO for d in docs)
    _filtros(docs, impedidos)
    _cartoes(docs)
    st.markdown('<div style="height:2px"></div>', unsafe_allow_html=True)
    _agentes()
    _tabela(docs)
    _janelas()
    acompanhar_estado()


# =====================================================================================================
# Decisões pendentes
# =====================================================================================================

def _decidir(chave: str, sid: str, decisao: str) -> None:
    acao(fluxo.decidir, chave, sid, decisao, st.session_state.get(f"com_{sid}", ""),
         sucesso={"autorizar": "Autorizado", "rejeitar": "Rejeitado", "ajustes": "Ajustes solicitados"}[decisao])


def decisoes() -> None:
    mostrar_aviso()
    dados = estado.carregar()
    nomes = {ch: inventario.nome_legivel(d.get("nome", ch)) for ch, d in dados["documentos"].items()}
    pend = [s for s in dados["solicitacoes"] if s["situacao"] == "pendente" and s["tipo"] in ("prototipo", "publicacao")]
    alts = [a for a in dados["alteracoes_prototipo"] if a["estado"] == "aguardando_aprovacao"]
    st.markdown(f'<div class="ad-titulo">Decisões pendentes <span class="ad-sub">({len(pend) + len(alts)})</span></div>',
                unsafe_allow_html=True)
    st.markdown('<span class="ad-sub">Somente alterações do protótipo que dependem da sua autorização. As questões da '
                'documentação ficam nos comentários do Word.</span>', unsafe_allow_html=True)
    if not pend and not alts:
        st.markdown('<span class="ad-sub">Nenhuma decisão pendente.</span>', unsafe_allow_html=True)
    for s in pend:
        with st.container(border=True):
            tipo = {"prototipo": "Alteração do protótipo", "publicacao": "Protótipo alterado na main"}
            st.markdown(f"<span class='ad-rot'>{tipo.get(s['tipo'], 'Decisão')} · solicitado por "
                        f"{s['solicitante'].capitalize() if s['solicitante'] != 'autodoc' else 'AutoDoc'}</span><br>"
                        f"<b>{esc(nomes.get(s['chave'], s['chave']))}</b> · {esc(s['funcionalidade'])}",
                        unsafe_allow_html=True)
            campos = [("Problema identificado", s["problema"]), ("Evidência", s["evidencia"]),
                      ("Comportamento atual", s.get("comportamento_atual")), ("Alteração proposta", s["proposta"]),
                      ("Impactos esperados", s["impacto"])]
            texto = "".join(f"<span class='ad-rot'>{r}</span><br>{esc(v)}<br>" for r, v in campos if v)
            if s.get("alternativas"):
                texto += "<span class='ad-rot'>Alternativas</span><br>" + "<br>".join(f"· {esc(a)}" for a in
                                                                                       s["alternativas"]) + "<br>"
            if s.get("documentos"):
                texto += f"<span class='ad-rot'>Documentações impactadas</span><br>{esc(', '.join(s['documentos']))}<br>"
            if s.get("comentario_word"):
                texto += f"<span class='ad-rot'>Origem</span><br>comentário nº {esc(s['comentario_word'])} no Word"
            st.markdown(texto, unsafe_allow_html=True)
            st.text_area("Comentário", key=f"com_{s['id']}", placeholder="Sua orientação (obrigatória para ajustes)",
                         height=70)
            with st.container(horizontal=True, gap="small"):
                st.button("Autorizar", key=f"aut_{s['id']}", type="primary", on_click=_decidir,
                          args=(s["chave"], s["id"], "autorizar"))
                st.button("Rejeitar", key=f"rej_{s['id']}", on_click=_decidir, args=(s["chave"], s["id"], "rejeitar"))
                st.button("Solicitar ajustes", key=f"aju_{s['id']}", on_click=_decidir,
                          args=(s["chave"], s["id"], "ajustes"))
    for a in alts:
        _cartao_alteracao(a, nomes, dados)
    decididas = [s for s in dados["solicitacoes"] if s["situacao"] not in ("pendente", "migrada_word")
                 and s["tipo"] in ("prototipo", "publicacao")]
    if decididas:
        with st.expander(f"Histórico de decisões ({len(decididas)})"):
            for s in reversed(decididas):
                st.markdown(f"`{s.get('decidida_em') or ''}` **{esc(nomes.get(s['chave'], s['chave']))}** · "
                            f"{esc(s['funcionalidade'])} — **{s['situacao']}**"
                            + (f" — {esc(s['comentario_fontenelli'])}" if s.get("comentario_fontenelli") else ""))
    acompanhar_estado()


# =====================================================================================================
# Protótipo
# =====================================================================================================

def _aprovar_alt(aid: str, aprovar_: bool) -> None:
    acao(fluxo.aprovar_prototipo, aid, aprovar_, st.session_state.get(f"calt_{aid}", ""),
         sucesso="Alteração aprovada" if aprovar_ else "Ajustes solicitados ao Claudinho")


def _cartao_alteracao(a: dict, nomes: dict, dados: dict) -> None:
    doc = dados["documentos"].get(a["chave"], {})
    with st.container(border=True):
        st.markdown(f"<span class='ad-rot'>Alteração do protótipo · {estado.ESTADOS_PROTOTIPO[a['estado']]}</span><br>"
                    f"<b>{esc(nomes.get(a['chave'], a['chave']))}</b> · {esc(a['funcionalidade'])}<br>"
                    f"<span class='ad-rot'>Proposta</span><br>{esc(a['proposta'])}", unsafe_allow_html=True)
        if a.get("arquivos"):
            st.markdown(f"<span class='ad-rot'>Arquivos alterados</span><br>{esc(', '.join(a['arquivos']))}",
                        unsafe_allow_html=True)
        if doc.get("worktree"):
            st.markdown("<span class='ad-rot'>Protótipo desta documentação (abra manualmente no navegador)</span>",
                        unsafe_allow_html=True)
            st.code(str(Path(doc["worktree"]) / "index.html"), language=None)
        if a.get("pendencias"):
            st.markdown("<span class='ad-rot'>Pendências do teste</span><br>" + "<br>".join(
                f"· {esc(p)}" for p in a["pendencias"]), unsafe_allow_html=True)
        if a["estado"] == "aguardando_aprovacao":
            st.text_area("Comentário", key=f"calt_{a['id']}", placeholder="Obrigatório para solicitar ajustes",
                         height=70)
            with st.container(horizontal=True, gap="small"):
                st.button("Aprovar protótipo", key=f"aalt_{a['id']}", type="primary", on_click=_aprovar_alt,
                          args=(a["id"], True))
                st.button("Solicitar ajustes", key=f"jalt_{a['id']}", on_click=_aprovar_alt, args=(a["id"], False))


def prototipo() -> None:
    mostrar_aviso()
    dados = estado.carregar()
    nomes = {ch: inventario.nome_legivel(d.get("nome", ch)) for ch, d in dados["documentos"].items()}
    aguardando = [s for s in dados["solicitacoes"] if s["tipo"] == "prototipo" and s["situacao"] == "pendente"]
    st.markdown('<div class="ad-titulo">Alterações do protótipo</div>', unsafe_allow_html=True)
    st.markdown(f'<span class="ad-sub">Protótipo principal: {esc(config.raiz() / "index.html")}</span>',
                unsafe_allow_html=True)
    secoes = [("Aguardando autorização", None), ("Em implementação", "em_implementacao"), ("Em teste", "em_teste"),
              ("Aguardando aprovação", "aguardando_aprovacao"), ("Histórico", "historico")]
    for titulo, est in secoes:
        if est is None:
            itens = aguardando
        elif est == "historico":
            itens = [a for a in dados["alteracoes_prototipo"] if a["estado"] in ("aprovada", "rejeitada")]
        else:
            itens = [a for a in dados["alteracoes_prototipo"] if a["estado"] == est]
        st.markdown(f"**{titulo}** <span class='ad-sub'>({len(itens)})</span>", unsafe_allow_html=True)
        if not itens:
            st.markdown('<span class="ad-sub">Nenhuma.</span>', unsafe_allow_html=True)
        for it in itens:
            if est is None:
                with st.container(border=True):
                    st.markdown(f"<b>{esc(nomes.get(it['chave'], it['chave']))}</b> · {esc(it['funcionalidade'])}<br>"
                                f"{esc(it['proposta'])}<br><span class='ad-sub'>Decida em Decisões pendentes.</span>",
                                unsafe_allow_html=True)
            else:
                _cartao_alteracao(it, nomes, dados)
    acompanhar_estado()


# =====================================================================================================
# Fluxo de trabalho
# =====================================================================================================

PALETA_PADRAO = {"superficie": "#191F2A", "texto": "#E2E8F0", "secundario": "#94A3B8"}


def fluxo_trabalho() -> None:
    p = st.session_state.get("paleta") or PALETA_PADRAO
    st.markdown('<div class="ad-titulo">Fluxo de trabalho</div>', unsafe_allow_html=True)
    with st.container(border=True):
        st.markdown(fluxograma.svg(configuracoes.limite_rodadas(), p), unsafe_allow_html=True)
    st.markdown(fluxograma.legenda(p), unsafe_allow_html=True)


# =====================================================================================================
# Configurações
# =====================================================================================================

def pagina_configuracoes() -> None:
    mostrar_aviso()
    cfg = configuracoes.carregar()
    st.markdown('<div class="ad-titulo">Configurações</div>', unsafe_allow_html=True)
    a, b = st.columns(2)
    with a:
        with st.container(border=True):
            tema = st.radio("Tema", ["escuro", "claro"], index=0 if cfg["tema"] == "escuro" else 1,
                            format_func=lambda t: "Escuro" if t == "escuro" else "Claro", horizontal=True)
            limite = st.number_input("Limite de rodadas automáticas (Claudinho corrige, Gepeto revisa)", 1, 10,
                                     int(cfg["limite_rodadas"]))
            modo = st.radio("Processamento", ["lote", "piloto"], index=0 if cfg["modo"] == "lote" else 1,
                            format_func=lambda m: "Todas as documentações (início manual, uma a uma ou várias na fila)"
                            if m == "lote" else "Piloto: só o Cadastro de Talhões")
            pc = st.toggle("Pausar fila do Claudinho", value=cfg["fila_claudinho_pausada"])
            pg = st.toggle("Pausar fila do Gepeto", value=cfg["fila_gepeto_pausada"])
            if st.button("Salvar", type="primary"):
                mudou_tema = tema != cfg["tema"]
                configuracoes.salvar({"tema": tema, "limite_rodadas": limite, "modo": modo,
                                      "fila_claudinho_pausada": pc, "fila_gepeto_pausada": pg})
                soltas = [f for f, p in (("claudinho", pc), ("gepeto", pg)) if not p]
                if soltas:  # fila despausada aqui também perde o aviso de limite de uso
                    configuracoes.retomar(*soltas)
                if mudou_tema:
                    subprocess.Popen([sys.executable, "-m", "autodoc.servicos", "reiniciar-interface"],
                                     cwd=str(config.raiz()), creationflags=SEM_JANELA | 0x00000008,
                                     env={**os.environ, "PYTHONPATH": str(config.SRC)})
                    st.info("Tema salvo. A interface está sendo reiniciada: recarregue a página em alguns segundos. "
                            "O processamento continua.")
                else:
                    aviso("Configurações salvas")
                    st.rerun()
    with b:
        with st.container(border=True):
            st.markdown("**Agentes (CLIs)**")
            for nome, versao in _versoes().items():
                st.markdown(f"{nome}: <span class='ad-sub'>{esc(versao or 'não encontrado')}</span>",
                            unsafe_allow_html=True)
            st.markdown(f"Modo dos agentes: <span class='ad-sub'>{esc(os.environ.get('AUTODOC_AGENTES', config.MODO_AGENTES))}</span>",
                        unsafe_allow_html=True)
            orq = orquestrador.situacao()
            st.markdown(f"Orquestrador: <span class='ad-sub'>{'ativo' if orq['ativo'] else 'parado'}"
                        f"{' · ' + esc(orq['tarefa']) if orq.get('tarefa') else ''}</span>", unsafe_allow_html=True)


@st.cache_data(ttl=600, show_spinner=False)
def _versoes() -> dict:
    return agentes.disponibilidade()
