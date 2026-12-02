"""Interface do AutoDoc (Streamlit): navegação superior, tema escuro (padrão) ou claro, páginas Documentações,
Decisões pendentes, Protótipo, Fluxo de trabalho e Configurações. Só põe tarefas na fila e registra decisões;
quem processa é o orquestrador.

Iniciar: auto-doc\\interface\\iniciar_autodoc.bat (ou python -m autodoc.servicos iniciar).
"""
from __future__ import annotations

import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent / "src"))
sys.path.insert(0, str(AQUI))

import streamlit as st  # noqa: E402

import paginas  # noqa: E402
from autodoc import configuracoes, estado, orquestrador  # noqa: E402

st.set_page_config(page_title="AutoDoc", layout="wide", initial_sidebar_state="collapsed")

PALETAS = {
    "escuro": {"fundo": "#10141C", "superficie": "#191F2A", "borda": "#293241", "azul": "#2563EB",
               "destaque": "#93B4FF", "texto": "#E2E8F0", "secundario": "#94A3B8", "sucesso": "#86D5AF",
               "atencao": "#E8C17C", "erro": "#F28B82", "azul_fundo": "#1B2A47", "trilho": "#263042"},
    "claro": {"fundo": "#F6F7F9", "superficie": "#FFFFFF", "borda": "#E2E6EC", "azul": "#2563EB",
              "destaque": "#1D4ED8", "texto": "#1F2933", "secundario": "#64748B", "sucesso": "#15803D",
              "atencao": "#B45309", "erro": "#B42318", "azul_fundo": "#EFF4FF", "trilho": "#E5E9F0"},
}
cfg = configuracoes.carregar()
P = PALETAS.get(cfg["tema"], PALETAS["escuro"])
st.session_state["paleta"] = P

st.markdown(f"""
<style>
:root {{ --fundo:{P['fundo']}; --sup:{P['superficie']}; --borda:{P['borda']}; --azul:{P['azul']};
         --dest:{P['destaque']}; --txt:{P['texto']}; --sec:{P['secundario']}; --ok:{P['sucesso']};
         --at:{P['atencao']}; --erro:{P['erro']}; --azulf:{P['azul_fundo']}; --trilho:{P['trilho']}; }}
.stApp {{ background: var(--fundo); }}
header[data-testid="stHeader"], [data-testid="stSidebar"], [data-testid="stSidebarCollapsedControl"] {{ display:none; }}
.block-container {{ padding: 1.1rem 2rem 2rem 2rem; max-width: 100%; }}
div[data-testid="stVerticalBlock"] {{ gap: .55rem; }}
p, label, .stMarkdown {{ font-size: .88rem; }}
/* Cabeçalho */
.ad-marca {{ font-size: 1.2rem; font-weight: 650; color: var(--txt); letter-spacing: .01em; }}
.ad-orq {{ text-align: right; font-size: .78rem; color: var(--sec); padding-top: .3rem; }}
.ad-orq i {{ display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:6px; }}
div[class*="st-key-nav_"] a {{ padding: .15rem .1rem !important; border-radius: 0 !important; background: none !important; }}
div[class*="st-key-nav_"] a, div[class*="st-key-nav_"] a * {{ color: var(--sec) !important; font-size: .88rem !important; }}
div[class*="st-key-nav_"] a:hover, div[class*="st-key-nav_"] a:hover * {{ color: var(--txt) !important; }}
div[class*="st-key-nav_"][class*="_ativo"] a {{ border-bottom: 2px solid var(--dest) !important; }}
div[class*="st-key-nav_"][class*="_ativo"] a, div[class*="st-key-nav_"][class*="_ativo"] a * {{ color: var(--dest) !important; font-weight: 600; }}
.ad-linha {{ border-top: 1px solid var(--borda); margin: .2rem 0 .4rem 0; }}
/* Cartões */
.ad-card {{ background: var(--sup); border: 1px solid var(--borda); border-radius: 8px; padding: 10px 14px;
            height: 78px; box-sizing: border-box; display:flex; flex-direction:column; justify-content:center;
            margin-bottom: 4px; }}
.ad-card.sel {{ border-color: var(--azul); background: var(--azulf); }}
.ad-card .num {{ font-size: 1.45rem; font-weight: 650; color: var(--txt); line-height: 1.2; }}
.ad-card .rot {{ font-size: .8rem; color: var(--txt); white-space: nowrap; overflow:hidden; text-overflow:ellipsis; }}
div[class*="st-key-cartao_"] {{ position: relative; gap: 0; }}
div[class*="st-key-cartao_"] [data-testid="stElementContainer"]:has(.stButton) {{ position:absolute; inset:0; z-index:2; margin:0; }}
div[class*="st-key-cartao_"] .stButton, div[class*="st-key-cartao_"] .stButton button {{ width:100%; height:100%;
    min-height: 78px; opacity: 0; cursor: pointer; }}
/* Agentes */
.ad-ag {{ background: var(--sup); border: 1px solid var(--borda); border-radius: 8px; padding: 12px 16px;
          min-height: 128px; box-sizing: border-box; margin-bottom: 6px; }}
.ad-ag.sel {{ border-color: var(--azul); }}
.ad-ag .top {{ display:flex; justify-content:space-between; font-size:.85rem; color: var(--txt); }}
.ad-ag .top b {{ font-weight: 650; }} .ad-ag .top span {{ color: var(--sec); }}
.ad-ag .doc {{ font-weight: 650; color: var(--txt); margin-top: 6px; font-size: .92rem; }}
.ad-ag .barra {{ display:flex; align-items:center; gap:10px; margin-top: 8px; }}
.ad-ag .trilho {{ flex:1; height:6px; background: var(--trilho); border-radius: 4px; overflow: hidden; position: relative; }}
.ad-ag .cheio {{ height:100%; background: var(--azul); border-radius: 4px; }}
.ad-ag .indet {{ position:absolute; height:100%; width:35%; background: var(--azul); border-radius:4px;
                 animation: ad-ind 1.6s ease-in-out infinite; }}
@keyframes ad-ind {{ 0% {{ left:-35%; }} 100% {{ left: 100%; }} }}
.ad-ag .pct {{ font-size: .75rem; color: var(--dest); min-width: 32px; text-align: right; }}
.ad-ag .ativ {{ font-size: .82rem; color: var(--txt); margin-top: 8px; white-space: nowrap; overflow:hidden; text-overflow: ellipsis; }}
.ad-ag .rodape {{ display:flex; justify-content:space-between; border-top:1px solid var(--borda); margin-top:10px;
                  padding-top: 8px; font-size: .78rem; color: var(--sec); }}
.ad-ag .ocioso {{ color: var(--sec); font-size: .85rem; margin-top: 18px; }}
.ad-ag .aviso {{ color: var(--at); font-size: .74rem; margin-top: 6px; }}
div[class*="st-key-agente_"] {{ position: relative; gap: 0; }}
div[class*="st-key-agente_"] [data-testid="stElementContainer"]:has(.stButton) {{ position:absolute; inset:0; z-index:2; margin:0; }}
div[class*="st-key-agente_"] .stButton, div[class*="st-key-agente_"] .stButton button {{ width:100%; height:100%;
    min-height: 128px; opacity: 0; cursor: pointer; }}
/* Tabela */
.ad-tab-cab {{ font-size: .78rem; color: var(--sec); }}
div[class*="st-key-linha_"] {{ border-top: 1px solid var(--borda); padding: 6px 0 2px 0; }}
.ad-doc {{ font-size: .88rem; color: var(--txt); }}
.ad-sub {{ font-size: .74rem; color: var(--sec); }}
.ad-st {{ font-size: .8rem; }}
.st-ag-edicao {{ color: var(--sec); }} .st-editando {{ color: var(--dest); }} .st-ag-revisao {{ color: var(--sec); }}
.st-revisando {{ color: var(--dest); }} .st-ag-aprovacao {{ color: var(--at); }} .st-ag-crm {{ color: var(--at); }}
.st-finalizado {{ color: var(--ok); }} .st-impedimento {{ color: var(--erro); }}
.ad-execucao {{ font-size: .78rem; color: var(--dest); }}
div[class*="st-key-linha_"] .stButton button, div[class*="st-key-linha_"] [data-testid="stPopover"] button {{
    min-height: 28px; padding: 2px 10px; font-size: .8rem; }}
div[class*="st-key-tabela"] {{ background: var(--sup); border: 1px solid var(--borda); border-radius: 8px; padding: 8px 14px; }}
.ad-titulo {{ font-size: 1.02rem; font-weight: 650; color: var(--txt); }}
/* Diversos */
.ad-bloco {{ background: var(--sup); border: 1px solid var(--borda); border-radius: 8px; padding: 12px 16px; }}
.ad-rot {{ font-size: .74rem; color: var(--sec); text-transform: none; }}
.ad-legenda {{ display:flex; flex-wrap:wrap; gap: 18px; font-size: .8rem; color: var(--sec); margin-top: 6px; }}
.ad-legenda i {{ display:inline-block; width:12px; height:12px; border-radius:3px; margin-right:6px; vertical-align:-1px; }}
.ad-legenda i.trac {{ border-top: 2px dashed var(--sec); height:0; width:18px; border-radius:0; vertical-align: 3px; }}
.ad-legenda i.los {{ width:10px; height:10px; border:1.5px solid #93B4FF; transform: rotate(45deg); border-radius:1px; }}
.ad-legenda b {{ color: var(--txt); font-weight: 600; margin-right: 4px; }}
.st-key-tradutor {{ display: none; }}
</style>
""", unsafe_allow_html=True)

paginas.tradutor()

# ----- Navegação superior -----
dados_menu = estado.carregar()
n_dec = paginas.contar_decisoes(dados_menu)
PAGINAS = [
    st.Page(paginas.documentacoes, title="Documentações", url_path="documentacoes", default=True),
    st.Page(paginas.decisoes, title="Decisões pendentes", url_path="decisoes"),
    st.Page(paginas.prototipo, title="Protótipo", url_path="prototipo"),
    st.Page(paginas.fluxo_trabalho, title="Fluxo de trabalho", url_path="fluxo"),
    st.Page(paginas.pagina_configuracoes, title="Configurações", url_path="configuracoes"),
]
atual = st.navigation(PAGINAS, position="hidden")
paginas.PAGINA_DECISOES = PAGINAS[1]

c1, c2 = st.columns([6, 2], vertical_alignment="center")
c1.markdown('<div class="ad-marca">AutoDoc</div>', unsafe_allow_html=True)
orq = orquestrador.situacao()
cor = P["sucesso"] if orq["ativo"] else P["erro"]
c2.markdown(f'<div class="ad-orq"><i style="background:{cor}"></i>'
            f'{"Orquestrador ativo" if orq["ativo"] else "Orquestrador parado"}</div>', unsafe_allow_html=True)

nav = st.columns([1.25, 1.6, 0.95, 1.4, 7.4, 0.4], vertical_alignment="center")
rotulos = {"documentacoes": "Documentações", "decisoes": f"Decisões pendentes ({n_dec})", "prototipo": "Protótipo",
           "fluxo": "Fluxo de trabalho"}
pagina_atual = atual.url_path or "documentacoes"
for col, pg, (slug, rotulo) in zip(nav[:4], PAGINAS[:4], rotulos.items()):
    with col:
        with st.container(key=f"nav_{slug}" + ("_ativo" if pagina_atual == slug else "")):
            st.page_link(pg, label=rotulo)
with nav[5]:
    with st.container(key="nav_configuracoes" + ("_ativo" if pagina_atual == "configuracoes" else "")):
        st.page_link(PAGINAS[4], label="", icon=":material/settings:", help="Configurações")
st.markdown('<div class="ad-linha"></div>', unsafe_allow_html=True)

atual.run()
