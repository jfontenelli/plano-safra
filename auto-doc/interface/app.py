"""Interface do AutoDoc (Streamlit). Só põe tarefas na fila e registra decisões; quem processa é o orquestrador.

Iniciar: auto-doc\\interface\\iniciar_autodoc.bat (ou python -m autodoc.servicos iniciar).
"""
from __future__ import annotations

import html
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import streamlit as st  # noqa: E402

from autodoc import agentes, config, estado, fluxo, inventario, orquestrador, word  # noqa: E402

st.set_page_config(page_title="AutoDoc", layout="wide")

AZUL = "#1D4ED8"
ESTILO = f"""
<style>
:root {{ --azul: {AZUL}; --azul-claro: #EFF4FF; --borda: #E2E6EC; --texto: #1F2933; --cinza: #6B7280; }}
.stApp {{ background: #F6F7F9; }}
header[data-testid="stHeader"] {{ background: transparent; }}
.block-container {{ padding-top: 2rem; padding-bottom: 2rem; }}
h1 {{ font-size: 1.55rem !important; font-weight: 600 !important; color: var(--texto); padding: 0 0 .25rem 0 !important; }}
h3 {{ font-size: 1.05rem !important; font-weight: 600 !important; color: var(--texto); }}
.ad-card {{ background: #fff; border: 1px solid var(--borda); border-radius: 6px; padding: 9px 14px;
            height: 84px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; }}
.ad-card div {{ margin: 0; }}
.ad-card.sel {{ border-color: var(--azul); box-shadow: inset 0 0 0 1px var(--azul); }}
.ad-card .num {{ font-size: 1.35rem; font-weight: 600; color: var(--texto); line-height: 1.25; }}
.ad-card .rot {{ font-size: .8rem; line-height: 1.3; color: var(--texto); white-space: nowrap; overflow: hidden;
                 text-overflow: ellipsis; }}
.ad-card .resp {{ font-size: .72rem; line-height: 1.25; color: var(--cinza); }}
div[class*="st-key-cartao_"] {{ position: relative; gap: 0; }}
div[class*="st-key-cartao_"] [data-testid="stElementContainer"]:has(.stButton) {{
    position: absolute; inset: 0; z-index: 2; margin: 0; }}
div[class*="st-key-cartao_"] .stButton, div[class*="st-key-cartao_"] .stButton button {{
    width: 100%; height: 100%; min-height: 84px; opacity: 0; cursor: pointer; }}
.ad-ativ {{ background: #fff; border: 1px solid var(--borda); border-radius: 6px; padding: 9px 14px; height: 56px;
            margin-top: 10px;
            box-sizing: border-box; display: flex; align-items: center; gap: 12px; }}
.ad-ativ .tit {{ font-size: .8rem; font-weight: 600; color: var(--texto); min-width: 72px; }}
.ad-ativ .agente {{ font-size: .72rem; color: var(--azul); background: var(--azul-claro); border: 1px solid #C9D7FB;
                    border-radius: 4px; padding: 1px 7px; }}
.ad-ativ .arq {{ font-size: .82rem; color: var(--texto); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }}
.ad-ativ .det {{ font-size: .75rem; color: var(--cinza); white-space: nowrap; }}
.ad-ativ .ocioso {{ font-size: .82rem; color: var(--cinza); }}
.ad-status {{ display: inline-block; font-size: .75rem; border: 1px solid var(--borda); border-radius: 4px;
              padding: 1px 8px; color: var(--texto); background: #fff; }}
.ad-status.ativo {{ border-color: #C9D7FB; color: var(--azul); background: var(--azul-claro); }}
.ad-status.imp {{ border-color: #F3C2C2; color: #B42318; background: #FEF3F2; }}
.ad-cab {{ font-size: .75rem; color: var(--cinza); text-transform: uppercase; letter-spacing: .03em; }}
.ad-arq {{ font-size: .9rem; font-weight: 600; color: var(--texto); }}
.ad-sub {{ font-size: .75rem; color: var(--cinza); }}
div[data-testid="stVerticalBlockBorderWrapper"] {{ border-radius: 6px; }}
.st-key-tradutor {{ display: none; }}
</style>
"""
st.markdown(ESTILO, unsafe_allow_html=True)

# Textos em inglês do filtro de seleção múltipla do Streamlit, traduzidos na página
TRADUCAO = """
<script>
const doc = window.parent.document;
if (!window.parent.__autodocTraducao) {
  window.parent.__autodocTraducao = true;
  const mapa = {"Select all": "Selecionar todos", "Choose options": "Selecionar status", "Clear all": "Limpar seleção",
                "No results": "Nenhum resultado", "Choose an option": "Selecionar"};
  const traduzir = (raiz) => {
    const w = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue.trim();
      if (mapa[t]) n.nodeValue = n.nodeValue.replace(t, mapa[t]);
    }
    raiz.querySelectorAll && raiz.querySelectorAll("input[placeholder]").forEach((i) => {
      if (mapa[i.placeholder]) i.placeholder = mapa[i.placeholder];
    });
  };
  traduzir(doc.body);
  new MutationObserver((ms) => ms.forEach((m) => {
    m.addedNodes.forEach((x) => { if (x.nodeType === 1) traduzir(x); else if (x.parentNode) traduzir(x.parentNode); });
    if (m.type === "characterData" && m.target.parentNode) traduzir(m.target.parentNode);
  })).observe(doc.body, {childList: true, subtree: true, characterData: true});
}
</script>
"""
with st.container(key="tradutor"):
    st.iframe(TRADUCAO, height=1)

ATIVIDADE_GEPETO = {"revisao_inicial": "Revisão inicial", "validacao_correcoes": "Validação das correções",
                    "validacao_alteracao": "Validação das alterações do protótipo"}


def esc(t) -> str:
    return html.escape(str(t or ""))


def enfileirar(chave: str, acao: str, **params) -> None:
    with estado.alterar() as dados:
        if estado.tarefa_pendente_do_documento(dados, chave):
            st.toast("Já existe uma tarefa na fila para esta documentação.")
            return
        dados["documentos"][chave].pop("aviso", None)
        estado.enfileirar(dados, chave, acao, **params)
    st.toast(f"Tarefa enfileirada: {acao}")


@st.cache_data(ttl=600, show_spinner=False)
def versoes_agentes() -> dict:
    return agentes.disponibilidade()


def abrir_no_word(caminho: Path) -> None:
    if not caminho.exists():
        st.error(f"Arquivo não encontrado: {caminho}")
        return
    try:
        os.startfile(str(caminho))  # type: ignore[attr-defined]  # Windows: abre no Word
        st.toast(f"Abrindo {caminho.name} no Word")
    except Exception as e:  # noqa: BLE001
        st.error(f"Não foi possível abrir o Word: {e}")


# ----- Dados -----

dados = inventario.sincronizar()
docs = [d for d in dados["documentos"].values() if not d["chave"].startswith("invalido/") or d.get("presente")]
fila = {t["chave"]: t for t in dados["fila"] if t["situacao"] in ("pendente", "executando")}
for d in docs:
    d["_exibido"] = estado.status_exibido(d, fila.get(d["chave"]))
    d["_na_fila"] = fila.get(d["chave"], {}).get("situacao") == "pendente"
pend_sol = [s for s in dados["solicitacoes"] if s["situacao"] == "pendente"]
impedidos = [d for d in docs if d["_exibido"] == estado.STATUS_IMPEDIMENTO]

# ----- Cartões e filtro de status sincronizados -----
# Cada cartão equivale a uma seleção do filtro de status; "Na fila" também exige tarefa na fila.
CARTOES = [
    ("todos", "Todos", "", [], False),
    ("fila", "Na fila", "Claudinho · Gepeto", ["Aguardando edição", "Aguardando revisão automática"], True),
    ("humana", "Aguardando revisão humana", "Fontenelli", ["Aguardando revisão humana"], False),
    ("crm", "Aguardando CRM", "Fontenelli", ["Aguardando CRM"], False),
    ("final", "Finalizados", "", ["Finalizado"], False),
]
st.session_state.setdefault("f_status", [])
st.session_state.setdefault("f_fila", False)


def escolher_cartao(status: list[str], so_fila: bool) -> None:
    st.session_state["f_status"] = list(status)
    st.session_state["f_fila"] = so_fila
    st.session_state["menu"] = "Documentos"


def ao_mudar_status() -> None:
    st.session_state["f_fila"] = False  # escolha manual no filtro desfaz o "Na fila"


def cartao_selecionado() -> str | None:
    atual, so_fila = set(st.session_state["f_status"]), st.session_state["f_fila"]
    for chave, _r, _p, status, fila_ in CARTOES:
        if set(status) == atual and fila_ == so_fila:
            return chave
    return None


def contar(status: list[str], so_fila: bool) -> int:
    return sum((not status or d["_exibido"] in status) and (not so_fila or d["_na_fila"]) for d in docs)


# ----- Barra lateral: menu, filtros e situação -----

with st.sidebar:
    st.markdown("### AutoDoc")
    opcoes_menu = ["Documentos", f"Decisões pendentes ({len(pend_sol)})"]
    if impedidos:
        opcoes_menu.append(f"Impedimentos ({len(impedidos)})")
    rotulos = {o.split(" (")[0]: o for o in opcoes_menu}
    st.session_state.setdefault("menu", "Documentos")
    if st.session_state["menu"] not in rotulos:
        st.session_state["menu"] = "Documentos"
    menu = st.radio("Menu", list(rotulos), format_func=lambda o: rotulos[o], key="menu", label_visibility="collapsed")
    st.divider()
    filtro_busca = st.text_input("Buscar documento", key="f_busca")
    grupos = sorted({d.get("grupo", "") for d in docs})
    filtro_grupo = st.multiselect("Grupo", grupos, key="f_grupo", placeholder="Selecionar grupo")
    opcoes_status = estado.STATUS + ([estado.STATUS_IMPEDIMENTO] if impedidos else [])
    st.session_state["f_status"] = [s for s in st.session_state["f_status"] if s in opcoes_status]
    st.multiselect("Status", opcoes_status, key="f_status", placeholder="Selecionar status", on_change=ao_mudar_status)
    so_habilitados = st.checkbox("Só habilitados para processamento", key="f_hab")
    st.caption("Teste piloto: só o Cadastro de Talhões está habilitado."
               if not config.LOTE_LIBERADO else "Processamento em lote liberado.")
    st.divider()
    orq = orquestrador.situacao()
    st.caption(f"Orquestrador: {'ativo' if orq['ativo'] else 'parado — execute iniciar_autodoc.bat'}")
    with st.expander("Agentes"):
        for nome, versao in versoes_agentes().items():
            st.caption(f"{nome}: {versao or 'não encontrado'}")
        st.caption(f"Modo: {os.environ.get('AUTODOC_AGENTES', config.MODO_AGENTES)}")
    if st.button("Atualizar inventário", use_container_width=True):
        inventario.sincronizar()
        st.toast("Inventário atualizado")

# ----- Cabeçalho -----

st.title("AutoDoc")

selecionado = cartao_selecionado()
for col, (chave, rotulo, resp, status, so_fila) in zip(st.columns(len(CARTOES)), CARTOES):
    with col:
        with st.container(key=f"cartao_{chave}"):
            classe = "ad-card sel" if chave == selecionado else "ad-card"
            st.markdown(f'<div class="{classe}"><div class="num">{contar(status, so_fila)}</div>'
                        f'<div class="rot">{esc(rotulo)}</div><div class="resp">{esc(resp) or "&nbsp;"}</div></div>',
                        unsafe_allow_html=True)
            st.button(f"Filtrar: {rotulo}", key=f"btn_{chave}", on_click=escolher_cartao, args=(status, so_fila))


def cartao_atividade(titulo: str, agente: str, internos: set[str]) -> str:
    doc = next((d for d in docs if d["status"] in internos), None)
    if not doc:
        return (f'<div class="ad-ativ"><span class="tit">{titulo}</span>'
                f'<span class="ocioso">Aguardando</span></div>')
    detalhe = doc.get("atividade", "")
    if agente == "Gepeto":
        detalhe = ATIVIDADE_GEPETO.get(detalhe, detalhe)
    elif doc["status"] == estado.EM_ELABORACAO:
        detalhe = "Elaboração"
    elif doc["status"] == estado.EM_ALTERACAO:
        detalhe = "Aplicação das decisões da Fontenelli"
    else:
        detalhe = f"Correção ({detalhe})" if detalhe else "Correção"
    return (f'<div class="ad-ativ"><span class="tit">{titulo}</span><span class="agente">{agente}</span>'
            f'<span class="arq">{esc(doc.get("arquivo"))}</span><span class="det">{esc(detalhe)}</span></div>')


a1, a2 = st.columns(2)
a1.markdown(cartao_atividade("Editando", "Claudinho", estado.CLAUDINHO), unsafe_allow_html=True)
a2.markdown(cartao_atividade("Revisando", "Gepeto", estado.GEPETO), unsafe_allow_html=True)
st.write("")


# ----- Decisões pendentes -----

def tela_decisoes() -> None:
    st.subheader("Decisões pendentes")
    if not pend_sol:
        st.caption("Nenhuma decisão pendente.")
    for s in pend_sol:
        with st.container(border=True):
            tipo = "Alteração do protótipo" if s["tipo"] == "prototipo" else "Decisão"
            st.markdown(f"**{tipo}** · {esc(s['chave'])} · {esc(s['funcionalidade'])}")
            st.markdown(f"**Problema:** {s['problema']}  \n**Evidência:** {s['evidencia']}  \n"
                        f"**Proposta:** {s['proposta']}  \n**Impacto:** {s['impacto']}")
            if s["documentos"]:
                st.caption("Documentos impactados: " + ", ".join(s["documentos"]))
            comentario = st.text_area("Seu comentário", key=f"com_{s['id']}",
                                      placeholder="Orientação para o Claudinho e o Gepeto")
            c1, c2, _ = st.columns([1, 1, 4])
            rotulo_sim = "Autorizar alteração" if s["tipo"] == "prototipo" else "Aceitar proposta"
            if c1.button(rotulo_sim, key=f"sim_{s['id']}", type="primary"):
                fluxo.decidir(s["chave"], s["id"], True, comentario)
                st.rerun()
            if c2.button("Recusar", key=f"nao_{s['id']}"):
                fluxo.decidir(s["chave"], s["id"], False, comentario)
                st.rerun()


# ----- Documentos -----

def passa(d: dict, so_impedidos: bool) -> bool:
    if so_impedidos:
        return d["_exibido"] == estado.STATUS_IMPEDIMENTO
    if filtro_grupo and d.get("grupo") not in filtro_grupo:
        return False
    if st.session_state["f_status"] and d["_exibido"] not in st.session_state["f_status"]:
        return False
    if st.session_state["f_fila"] and not d["_na_fila"]:
        return False
    if so_habilitados and not d.get("habilitado"):
        return False
    if filtro_busca and filtro_busca.lower() not in (d.get("arquivo", "") + d["chave"]).lower():
        return False
    return True


def detalhes(d: dict, caminho: Path) -> None:
    with st.expander("Detalhes: histórico, resultados e comentários do Word"):
        aba_h, aba_r, aba_c = st.tabs(["Histórico", "Resultados dos agentes", "Comentários"])
        with aba_h:
            for h in reversed(d.get("historico", [])[-50:]):
                st.markdown(f"`{h['quando']}` **{h['evento']}** — {h.get('detalhe', '')}")
        with aba_r:
            for r in reversed(d.get("resultados", [])):
                st.markdown(f"`{r['quando']}` **{r['agente']}** · {r['tipo']} · `{r['resultado']}`")
                st.write(r["resumo"])
                for rotulo, campo in (("Correções necessárias", "correcoes_necessarias"),
                                      ("Sugestões opcionais", "sugestoes_opcionais"),
                                      ("Testes não executados", "testes_nao_executados")):
                    if r.get(campo):
                        st.caption(rotulo)
                        for item in r[campo]:
                            st.markdown(f"- {item}")
            if not d.get("resultados"):
                st.caption("Sem resultados ainda.")
        with aba_c:
            if caminho.suffix.lower() == ".docx" and caminho.exists():
                try:
                    comentarios = word.listar(caminho)
                except Exception as e:  # noqa: BLE001
                    comentarios = []
                    st.caption(f"Não foi possível ler os comentários: {e}")
                tratados = set(d.get("comentarios_tratados", []))
                for c in comentarios:
                    marca = "tratado" if c["id"] in tratados else ("humano" if c["humano"] else "agente")
                    st.markdown(f"**{c['autor']}** ({marca}): {c['texto']}  \n:gray[“{c['trecho'][:150]}”]")
                if not comentarios:
                    st.caption("Sem comentários.")
            else:
                st.caption("Comentários só são lidos em arquivos .docx.")


def acoes(d: dict, caminho: Path, tarefa: dict | None) -> None:
    ch = d["chave"]
    botoes = st.columns(5)
    if botoes[0].button("Abrir no Word", key=f"w_{ch}"):
        abrir_no_word(caminho)
    pode_iniciar = (d.get("habilitado") and not d.get("gerenciado") and not tarefa
                    and d["status"] in (estado.AGUARDANDO_GEPETO, estado.AGUARDANDO_ELABORACAO))
    if pode_iniciar and botoes[1].button("Iniciar processamento", key=f"i_{ch}", type="primary"):
        enfileirar(ch, "iniciar")
        st.rerun()
    if d.get("gerenciado") and d["status"] == estado.AGUARDANDO_FONTENELLI and not tarefa:
        if botoes[1].button("Enviar meus comentários", key=f"c_{ch}",
                            help="Lê os seus comentários no Word; o Claudinho corrige e o Gepeto valida."):
            enfileirar(ch, "comentarios_fontenelli")
            st.rerun()
        confirmar = botoes[3].checkbox("Confirmo a aprovação", key=f"ok_{ch}")
        if botoes[2].button("Aprovar documentação", key=f"a_{ch}", type="primary", disabled=not confirmar,
                            help="Commit, merge na main, push, exclusão da branch e do worktree."):
            enfileirar(ch, "aprovar")
            st.rerun()
    registrar_de_novo = d["status"] == estado.IMPEDIMENTO and d.get("acao_para_retomar") == "registrar_crm"
    if (d["status"] == estado.AGUARDANDO_CRM or registrar_de_novo) and d.get("ext") == "docx" and not tarefa:
        numero = botoes[1].text_input("Nº do chamado", key=f"n_{ch}", placeholder="ex.: 123675")
        if botoes[2].button("Registrar chamado", key=f"r_{ch}", type="primary", disabled=not numero.strip()):
            enfileirar(ch, "registrar_crm", numero=numero.strip())
            st.rerun()
    if d["status"] == estado.IMPEDIMENTO and d.get("acao_para_retomar") and not registrar_de_novo and not tarefa:
        if botoes[1].button("Tentar novamente", key=f"t_{ch}"):
            enfileirar(ch, "retomar")
            st.rerun()


def tela_documentos(so_impedidos: bool = False) -> None:
    lista = sorted((d for d in docs if passa(d, so_impedidos)),
                   key=lambda d: (not d.get("habilitado"), d.get("grupo", ""), d.get("id", "")))
    st.subheader("Impedimentos" if so_impedidos else f"Documentos ({len(lista)})")
    if not lista:
        st.caption("Nenhum documento com esses filtros.")
        return
    cab = st.columns([6, 3, 2, 2])
    for c, t in zip(cab, ("Documento", "Status", "Responsável", "Processamento")):
        c.markdown(f'<span class="ad-cab">{t}</span>', unsafe_allow_html=True)
    for d in lista:
        ch = d["chave"]
        tarefa = fila.get(ch)
        with st.container(border=True):
            linha = st.columns([6, 3, 2, 2])
            linha[0].markdown(f'<div class="ad-arq">{esc(d.get("arquivo", ch))}</div>'
                              f'<div class="ad-sub">{esc(d.get("grupo", ""))}'
                              + (f' · branch {esc(d["branch"])}' if d.get("branch") else "") + "</div>",
                              unsafe_allow_html=True)
            exibido = d["_exibido"]
            classe = "ad-status imp" if exibido == estado.STATUS_IMPEDIMENTO else (
                "ad-status ativo" if exibido in ("Editando", "Revisando") else "ad-status")
            extra = d["status"] if d["status"] not in (exibido,) and d["status"] != estado.IMPEDIMENTO else ""
            fila_txt = " · na fila" if d["_na_fila"] else ""
            linha[1].markdown(f'<span class="{classe}">{esc(exibido)}</span>'
                              f'<div class="ad-sub">{esc(extra)}{fila_txt}</div>', unsafe_allow_html=True)
            linha[2].markdown(f'<span class="ad-sub">{esc(estado.RESPONSAVEL.get(exibido, "—"))}</span>',
                              unsafe_allow_html=True)
            linha[3].markdown(f'<span class="ad-sub">{"Habilitado" if d.get("habilitado") else "Sem processamento"}'
                              "</span>", unsafe_allow_html=True)
            if d.get("aviso"):
                st.warning(d["aviso"])
            if d["status"] == estado.IMPEDIMENTO and d.get("impedimento"):
                st.error(d["impedimento"])
            if not ch.startswith("invalido/"):
                caminho = fluxo.caminho_trabalho(d)
                acoes(d, caminho, tarefa)
                detalhes(d, caminho)


if menu == "Decisões pendentes":
    tela_decisoes()
elif menu == "Impedimentos":
    tela_documentos(so_impedidos=True)
else:
    tela_documentos()


@st.fragment(run_every="5s")
def acompanhar_mudancas() -> None:
    """Recarrega a página quando o orquestrador grava um novo estado (andamento sem precisar clicar)."""
    arq = config.dados() / "estado.json"
    marca = arq.stat().st_mtime if arq.exists() else 0
    anterior = st.session_state.get("_marca_estado")
    st.session_state["_marca_estado"] = marca
    if anterior is not None and marca != anterior:
        st.rerun(scope="app")


acompanhar_mudancas()
