"""Inventário dos documentos Word das chamadas do CRM (auto-doc/documentacao/<grupo>/).

Nome dos arquivos: "CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx"
  prefixo  "CH 00000" (sem número de chamada) ou "Ch 123675" (número real)
  id       "2"
  nome     "Cadastro_Talhoes"
  etapa    "_revisar_gepeto" · "_revisar_fontenelli" · "_aprovado" · (nenhuma)
Nome final, depois do registro no CRM: "Ch <número>_<id>_<nome>.docx".
"""
from __future__ import annotations

import re
import unicodedata
from pathlib import Path

from . import config, estado

PADRAO = re.compile(
    r"^(?P<prefixo>[Cc][Hh] (?P<chamado>\d+))_(?P<id>\d+)_(?P<nome>.+?)"
    r"(?:_(?P<etapa>revisar_gepeto|revisar_fontenelli|aprovado))?\.(?P<ext>docx?)$")

ETAPAS = {"revisar_gepeto", "revisar_fontenelli", "aprovado"}
SEM_CHAMADO = "00000"


def analisar(nome_arquivo: str) -> dict | None:
    m = PADRAO.match(nome_arquivo)
    if not m:
        return None
    d = m.groupdict()
    d["tem_chamado"] = d["chamado"].strip("0") != ""
    return d


def chave(grupo: str, id_doc: str, nome: str) -> str:
    return f"{grupo}/{id_doc}_{nome}"


def status_pelo_nome(info: dict) -> str:
    """Status inicial de um documento que o AutoDoc ainda não processou.
    Número de chamado preenchido e sem sufixo: finalizado. Sufixo _aprovado (chamado 00000): aguardando o CRM."""
    if info["tem_chamado"] and not info["etapa"]:
        return estado.FINALIZADO
    return {
        "revisar_gepeto": estado.AGUARDANDO_REVISAO,
        "revisar_fontenelli": estado.AGUARDANDO_APROVACAO,
        "aprovado": estado.AGUARDANDO_CRM,
    }.get(info["etapa"] or "", estado.AGUARDANDO_EDICAO)


# Nome legível de cada documentação (coluna Documento); sem entrada, o nome do arquivo com espaços
NOMES = {
    "menu_plano_safra": "Menu Plano de Safra",
    "Cadastro_Safra": "Cadastro de Safras", "Cadastro_Talhoes": "Cadastro de Talhões",
    "Culturas": "Cadastro de Culturas", "Tarefas": "Cadastro de Tarefas",
    "Planos_Safra": "Planos de Safra", "Criacao_Plano_Safra": "Criação do Plano de Safra",
    "Versoes_Plano_Safra": "Versões do Plano de Safra", "Planejamento_Plantio": "Planejamento do plantio",
    "Planejamento_Tarefas": "Planejamento de tarefas", "Planejamento_Insumos": "Planejamento de insumos",
    "Resumo_Plano": "Resumo do plano", "Validacao_Plano": "Validação do plano",
    "Cronograma_Safras": "Cronograma de Safras",
}


def nome_legivel(nome: str) -> str:
    return NOMES.get(nome, nome.replace("_", " "))


def nome_com_etapa(info: dict, etapa: str | None) -> str:
    sufixo = f"_{etapa}" if etapa else ""
    return f"{info['prefixo']}_{info['id']}_{info['nome']}{sufixo}.{info['ext']}"


def nome_final(info: dict, numero: str) -> str:
    return f"Ch {numero}_{info['id']}_{info['nome']}.{info['ext']}"


def slug(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


def nome_branch(info: dict) -> str:
    return f"doc/{info['id']}-{slug(info['nome'])}"


def habilitado(ch: str, doc: dict | None = None) -> bool:
    """Pode ser posto na fila pela Fontenelli. Nada começa sozinho: o início é sempre manual, documento a documento.
    Aprovados e finalizados não voltam à fila."""
    from . import configuracoes
    if doc is not None and (doc.get("ext") != "docx" or doc.get("status") in (estado.AGUARDANDO_CRM, estado.FINALIZADO,
                                                                              estado.REGISTRANDO)):
        return False
    if config.LOTE_LIBERADO or configuracoes.carregar()["modo"] == "lote":
        return True
    return ch in config.HABILITADOS


def varrer(pasta: Path | None = None) -> list[dict]:
    """Lê os arquivos da pasta documentacao (sem alterar nada)."""
    pasta = pasta or config.documentacao()
    itens = []
    if not pasta.exists():
        return itens
    for arq in sorted(pasta.rglob("*")):
        if not arq.is_file() or arq.name.startswith("~$") or arq.suffix.lower() not in (".doc", ".docx"):
            continue
        info = analisar(arq.name)
        grupo = arq.parent.relative_to(pasta).as_posix() if arq.parent != pasta else ""
        if info is None:
            itens.append({"arquivo": arq.name, "grupo": grupo, "valido": False, "caminho": str(arq)})
            continue
        itens.append({**info, "arquivo": arq.name, "grupo": grupo, "valido": True, "caminho": str(arq),
                      "chave": chave(grupo, info["id"], info["nome"])})
    return itens


def sincronizar() -> dict:
    """Acrescenta ao estado os documentos novos e atualiza os que o AutoDoc ainda não está processando.

    Documento em processamento (com branch) ou já concluído pelo AutoDoc mantém o status do estado: o arquivo da
    pasta principal pode estar com o nome antigo enquanto a versão de trabalho está no worktree.
    """
    itens = varrer()
    with estado.alterar() as dados:
        docs = dados["documentos"]
        vistos = set()
        for it in itens:
            if not it["valido"]:
                docs.setdefault(f"invalido/{it['arquivo']}", {
                    "chave": f"invalido/{it['arquivo']}", "arquivo": it["arquivo"], "grupo": it["grupo"],
                    "status": estado.IMPEDIMENTO, "gerenciado": False,
                    "impedimento": "Nome fora do padrão CH <chamado>_<id>_<nome>[_etapa].docx",
                    "caminho_principal": it["caminho"]})
                continue
            ch = it["chave"]
            vistos.add(ch)
            rel = f"{config.DOCUMENTACAO_REL}/{it['grupo']}/{it['arquivo']}".replace("//", "/")
            doc = docs.get(ch)
            if doc is None or not doc.get("gerenciado"):
                novo = {
                    "chave": ch, "grupo": it["grupo"], "id": it["id"], "nome": it["nome"], "prefixo": it["prefixo"],
                    "ext": it["ext"], "arquivo": it["arquivo"], "caminho_rel": rel, "caminho_principal": it["caminho"],
                    "status": status_pelo_nome(it), "gerenciado": False,
                }
                if doc:
                    doc.update(novo)
                else:
                    novo["historico"] = [{"quando": estado.agora(), "evento": "inventario",
                                          "detalhe": f"Encontrado: {it['arquivo']}"}]
                    docs[ch] = novo
            else:
                doc["caminho_principal"] = it["caminho"]
        for ch, doc in docs.items():
            doc["habilitado"] = habilitado(ch, doc)
            doc["presente"] = ch in vistos or doc.get("gerenciado", False)
        return dados
