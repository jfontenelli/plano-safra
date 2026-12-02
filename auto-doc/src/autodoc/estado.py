"""Persistência do AutoDoc: documentos, filas, solicitações de decisão, alterações do protótipo e histórico.

Tudo fica em auto-doc/dados/estado.json, gravado de forma atômica e com trava de arquivo, porque a interface
(Streamlit) e o orquestrador (com uma linha de execução por agente) leem e gravam ao mesmo tempo.
"""
from __future__ import annotations

import json
import os
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from . import config

# ----- Status -----
# Internos (gravados no estado). A interface mostra os 7 status de STATUS, com o responsável separado.
AGUARDANDO_EDICAO = "Aguardando edição"
EDITANDO = "Editando"
AGUARDANDO_REVISAO = "Aguardando revisão"
REVISANDO = "Revisando"
AGUARDANDO_APROVACAO = "Aguardando aprovação"
AGUARDANDO_DECISAO = "Aguardando decisão da Fontenelli"
PUBLICANDO = "Publicando no Git"
AGUARDANDO_CRM = "Aguardando CRM"
REGISTRANDO = "Registrando chamado"
FINALIZADO = "Finalizado"
IMPEDIMENTO = "Impedimento"

# Nomes usados em versões anteriores (o estado gravado é convertido ao carregar)
_MIGRACAO = {
    "Aguardando elaboração": AGUARDANDO_EDICAO, "Editando — elaboração": EDITANDO, "Editando — correção": EDITANDO,
    "Editando — aplicação das decisões": EDITANDO, "Em elaboração (Claudinho)": EDITANDO,
    "Em correção (Claudinho)": EDITANDO, "Aplicando decisões (Claudinho)": EDITANDO,
    "Aplicando decisões — Claudinho": EDITANDO, "Corrigindo — Claudinho": EDITANDO,
    "Editando — Claudinho": EDITANDO,
    "Aguardando revisão automática": AGUARDANDO_REVISAO, "Aguardando revisão do Gepeto": AGUARDANDO_REVISAO,
    "Em revisão (Gepeto)": REVISANDO, "Revisando — Gepeto": REVISANDO,
    "Aguardando revisão humana": AGUARDANDO_APROVACAO, "Aguardando revisão da Fontenelli": AGUARDANDO_APROVACAO,
    "Integrando na main": PUBLICANDO, "Aprovado": AGUARDANDO_CRM, "Concluído": FINALIZADO,
}

STATUS = ["Aguardando edição", "Editando", "Aguardando revisão", "Revisando", "Aguardando aprovação",
          "Aguardando CRM", "Finalizado"]
STATUS_IMPEDIMENTO = "Impedimento"
RESPONSAVEL = {
    "Aguardando edição": "Claudinho", "Editando": "Claudinho",
    "Aguardando revisão": "Gepeto", "Revisando": "Gepeto",
    "Aguardando aprovação": "Fontenelli", "Aguardando CRM": "Fontenelli",
    "Finalizado": "—", STATUS_IMPEDIMENTO: "Fontenelli",
}
_EXIBIDO = {
    AGUARDANDO_EDICAO: "Aguardando edição", EDITANDO: "Editando",
    AGUARDANDO_REVISAO: "Aguardando revisão", REVISANDO: "Revisando",
    AGUARDANDO_APROVACAO: "Aguardando aprovação", AGUARDANDO_DECISAO: "Aguardando aprovação",
    PUBLICANDO: "Aguardando aprovação",
    AGUARDANDO_CRM: "Aguardando CRM", REGISTRANDO: "Aguardando CRM",
    FINALIZADO: "Finalizado", IMPEDIMENTO: STATUS_IMPEDIMENTO,
}

# Filas: cada agente processa um documento por vez; as filas rodam em paralelo (documentos diferentes).
FILAS = ("claudinho", "gepeto", "autodoc")


def status_exibido(doc: dict, tarefa: dict | None = None) -> str:  # noqa: ARG001
    return _EXIBIDO.get(doc["status"], STATUS_IMPEDIMENTO)


def agora() -> str:
    return datetime.now().isoformat(timespec="seconds")


def novo_id() -> str:
    return uuid.uuid4().hex[:8]


def _arquivo() -> Path:
    return config.dados() / "estado.json"


def _vazio() -> dict:
    return {"versao": 2, "documentos": {}, "fila": [], "solicitacoes": [], "alteracoes_prototipo": [],
            "decisoes_produto": []}


ACOES_FILA = {"editar": "claudinho", "revisar": "gepeto", "publicar": "autodoc", "registrar_crm": "autodoc"}


def fila_da_acao(acao: str) -> str:
    return ACOES_FILA.get(acao, "autodoc")


def _migrar(dados: dict) -> dict:
    for doc in dados["documentos"].values():
        doc["status"] = _MIGRACAO.get(doc.get("status"), doc.get("status"))
        # Versão anterior: as correções do Gepeto que acompanhavam um pedido de decisão ficavam só no resultado
        if doc["status"] == AGUARDANDO_DECISAO and "correcoes_pendentes" not in doc and doc.get("resultados"):
            doc["correcoes_pendentes"] = list(doc["resultados"][-1].get("correcoes_necessarias", []))
            doc.setdefault("etapa", "Decisão pendente")
    for t in dados["fila"]:
        t.setdefault("fila", fila_da_acao(t["acao"]))
        t.setdefault("prioridade", 0)
    for s in dados["solicitacoes"]:
        s.setdefault("solicitante", "gepeto")
        s.setdefault("alternativas", [])
        if s.get("situacao") == "recusada":
            s["situacao"] = "rejeitada"
    dados["versao"] = 2
    return dados


def carregar() -> dict:
    arq = _arquivo()
    if not arq.exists():
        return _vazio()
    for _ in range(40):
        try:
            with open(arq, encoding="utf-8") as f:
                dados = json.load(f)
            base = _vazio()
            base.update(dados)
            return _migrar(base)
        except (json.JSONDecodeError, PermissionError):
            time.sleep(0.05)
    raise RuntimeError(f"Não foi possível ler {arq}")


def _salvar(dados: dict) -> None:
    arq = _arquivo()
    tmp = arq.with_suffix(f".{os.getpid()}.{threading.get_ident()}.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
    for _ in range(50):
        try:
            os.replace(tmp, arq)
            return
        except PermissionError:  # Windows: leitor com o arquivo aberto
            time.sleep(0.05)
    raise RuntimeError(f"Não foi possível gravar {arq}")


_trava_local = threading.RLock()


@contextmanager
def _trava(tempo_max: float = 60.0):
    trava = config.dados() / "estado.lock"
    with _trava_local:  # linhas de execução do mesmo processo
        inicio = time.time()
        while True:
            try:
                fd = os.open(trava, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
                os.write(fd, str(os.getpid()).encode())
                os.close(fd)
                break
            except FileExistsError:
                try:
                    if time.time() - trava.stat().st_mtime > 60:  # trava abandonada
                        trava.unlink(missing_ok=True)
                        continue
                except FileNotFoundError:
                    continue
                if time.time() - inicio > tempo_max:
                    raise TimeoutError("Estado do AutoDoc travado por outro processo")
                time.sleep(0.05)
        try:
            yield
        finally:
            trava.unlink(missing_ok=True)


@contextmanager
def alterar():
    """Bloco de alteração: carrega, deixa alterar e grava (só se mudou), com trava."""
    with _trava():
        dados = carregar()
        antes = json.dumps(dados, sort_keys=True, ensure_ascii=False)
        yield dados
        if json.dumps(dados, sort_keys=True, ensure_ascii=False) != antes or not _arquivo().exists():
            _salvar(dados)


# ----- Documento -----

def registrar(dados: dict, chave: str, evento: str, detalhe: str = "", **extra) -> None:
    doc = dados["documentos"][chave]
    doc.setdefault("historico", []).append({"quando": agora(), "evento": evento, "detalhe": detalhe, **extra})


def mudar_status(dados: dict, chave: str, status: str, detalhe: str = "", etapa: str | None = None) -> None:
    doc = dados["documentos"][chave]
    anterior = doc.get("status")
    doc["status"] = status
    doc["atualizado_em"] = agora()
    if etapa is not None:
        doc["etapa"] = etapa
    if status != IMPEDIMENTO:
        doc.pop("impedimento", None)
    registrar(dados, chave, "status", f"{anterior} → {status}" + (f": {detalhe}" if detalhe else ""))


# ----- Filas -----

def enfileirar(dados: dict, chave: str, acao: str, prioridade: int = 0, **params) -> dict:
    tarefa = {"id": novo_id(), "chave": chave, "acao": acao, "fila": fila_da_acao(acao), "params": params,
              "prioridade": prioridade, "situacao": "pendente", "criada_em": agora()}
    dados["fila"].append(tarefa)
    registrar(dados, chave, "fila", f"{acao} na fila do {tarefa['fila']}" + (" (prioridade)" if prioridade else ""))
    return tarefa


def tarefa_pendente_do_documento(dados: dict, chave: str) -> dict | None:
    return next((t for t in dados["fila"] if t["chave"] == chave and t["situacao"] in ("pendente", "executando")),
                None)


def pendentes(dados: dict, fila: str) -> list[dict]:
    """Tarefas pendentes de uma fila, na ordem de execução: prioridade e, depois, ordem de chegada."""
    lista = [t for t in dados["fila"] if t["situacao"] == "pendente" and t["fila"] == fila]
    return sorted(lista, key=lambda t: (-t.get("prioridade", 0), t["criada_em"], t["id"]))


# ----- Solicitações de decisão -----

def nova_solicitacao(dados: dict, chave: str, item: dict, solicitante: str) -> dict:
    sol = {
        "id": novo_id(), "chave": chave, "criada_em": agora(), "situacao": "pendente", "solicitante": solicitante,
        "tipo": item.get("tipo", "prototipo"),          # "prototipo" ou "publicacao" (mudança do protótipo na main)
        "funcionalidade": item.get("funcionalidade", ""),
        "problema": item.get("problema", ""),
        "evidencia": item.get("evidencia", ""),
        "comportamento_atual": item.get("comportamento_atual", ""),
        "proposta": item.get("proposta", ""),
        "comentario_word": str(item.get("comentario_word", "") or ""),
        "alternativas": item.get("alternativas", []),
        "impacto": item.get("impacto", ""),
        "documentos": item.get("documentos", []),
        "comentario_fontenelli": "", "decidida_em": None,
    }
    dados["solicitacoes"].append(sol)
    registrar(dados, chave, "solicitacao", sol["problema"][:200], solicitacao=sol["id"])
    return sol


def solicitacoes_do_documento(dados: dict, chave: str, situacao: str | None = None) -> list[dict]:
    return [s for s in dados["solicitacoes"] if s["chave"] == chave and (situacao is None or s["situacao"] == situacao)]


# ----- Alterações do protótipo -----

ESTADOS_PROTOTIPO = {
    "em_implementacao": "Em implementação", "em_teste": "Em teste", "aguardando_aprovacao": "Aguardando aprovação",
    "aprovada": "Aprovada", "rejeitada": "Rejeitada",
}
PROTOTIPO_ATIVO = {"em_implementacao", "em_teste", "aguardando_aprovacao"}


def alteracoes_do_documento(dados: dict, chave: str, estados: set[str] | None = None) -> list[dict]:
    return [a for a in dados["alteracoes_prototipo"]
            if a["chave"] == chave and (estados is None or a["estado"] in estados)]
