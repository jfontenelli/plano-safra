"""Persistência do AutoDoc: estado dos documentos, solicitações, decisões, histórico e fila de tarefas.

Tudo fica em auto-doc/dados/estado.json, gravado de forma atômica e com trava de arquivo, porque a interface
(Streamlit) e o orquestrador (processo separado) leem e gravam ao mesmo tempo.
"""
from __future__ import annotations

import json
import os
import time
import uuid
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from . import config

# Status internos do fluxo (detalhe da etapa; ficam no histórico)
AGUARDANDO_ELABORACAO = "Aguardando edição"
EM_ELABORACAO = "Editando — elaboração"
AGUARDANDO_GEPETO = "Aguardando revisão automática"
EM_REVISAO_GEPETO = "Revisando"
EM_CORRECAO = "Editando — correção"
AGUARDANDO_DECISAO = "Aguardando decisão da Fontenelli"
EM_ALTERACAO = "Editando — aplicação das decisões"
AGUARDANDO_FONTENELLI = "Aguardando revisão humana"
EM_INTEGRACAO = "Integrando na main"
AGUARDANDO_CRM = "Aguardando CRM"
EM_REGISTRO_CRM = "Registrando chamado"
CONCLUIDO = "Finalizado"
IMPEDIMENTO = "Impedimento"

EM_EXECUCAO = {EM_ELABORACAO, EM_REVISAO_GEPETO, EM_CORRECAO, EM_ALTERACAO, EM_INTEGRACAO, EM_REGISTRO_CRM}
CLAUDINHO = {EM_ELABORACAO, EM_CORRECAO, EM_ALTERACAO}
GEPETO = {EM_REVISAO_GEPETO}

# Status mostrados na interface (filtro, cartões e tabela), nesta ordem, com o responsável separado
STATUS = ["Aguardando edição", "Editando", "Aguardando revisão automática", "Revisando",
          "Aguardando revisão humana", "Aguardando CRM", "Finalizado"]
STATUS_IMPEDIMENTO = "Impedimento"
RESPONSAVEL = {
    "Aguardando edição": "Claudinho", "Editando": "Claudinho",
    "Aguardando revisão automática": "Gepeto", "Revisando": "Gepeto",
    "Aguardando revisão humana": "Fontenelli", "Aguardando CRM": "Fontenelli",
    "Finalizado": "—", STATUS_IMPEDIMENTO: "Fontenelli",
}
_EXIBIDO = {
    AGUARDANDO_ELABORACAO: "Aguardando edição",
    EM_ELABORACAO: "Editando", EM_CORRECAO: "Editando", EM_ALTERACAO: "Editando",
    AGUARDANDO_GEPETO: "Aguardando revisão automática",
    EM_REVISAO_GEPETO: "Revisando",
    AGUARDANDO_FONTENELLI: "Aguardando revisão humana", AGUARDANDO_DECISAO: "Aguardando revisão humana",
    EM_INTEGRACAO: "Aguardando CRM", AGUARDANDO_CRM: "Aguardando CRM", EM_REGISTRO_CRM: "Aguardando CRM",
    CONCLUIDO: "Finalizado",
    IMPEDIMENTO: STATUS_IMPEDIMENTO,
    # nomes de versões anteriores (estado gravado antes da padronização)
    "Aguardando elaboração": "Aguardando edição", "Aguardando revisão do Gepeto": "Aguardando revisão automática",
    "Em revisão (Gepeto)": "Revisando", "Em elaboração (Claudinho)": "Editando", "Em correção (Claudinho)": "Editando",
    "Aplicando decisões (Claudinho)": "Editando", "Aguardando revisão da Fontenelli": "Aguardando revisão humana",
    "Aprovado": "Aguardando CRM", "Concluído": "Finalizado",
}
# Tarefas que começam pelo Claudinho: com uma delas na fila, o documento está aguardando edição
ACOES_CLAUDINHO = {"aplicar_decisoes", "comentarios_fontenelli"}


def status_exibido(doc: dict, tarefa: dict | None = None) -> str:
    """Status da interface. tarefa: a tarefa pendente do documento na fila, se houver."""
    if tarefa and tarefa.get("situacao") == "pendente":
        if tarefa["acao"] in ACOES_CLAUDINHO or (tarefa["acao"] == "iniciar"
                                                  and doc["status"] == AGUARDANDO_ELABORACAO):
            return "Aguardando edição"
        if tarefa["acao"] == "iniciar":
            return "Aguardando revisão automática"
    return _EXIBIDO.get(doc["status"], STATUS_IMPEDIMENTO)


def agora() -> str:
    return datetime.now().isoformat(timespec="seconds")


def novo_id() -> str:
    return uuid.uuid4().hex[:8]


def _arquivo() -> Path:
    return config.dados() / "estado.json"


def _vazio() -> dict:
    return {"versao": 1, "documentos": {}, "fila": [], "solicitacoes": []}


def carregar() -> dict:
    arq = _arquivo()
    if not arq.exists():
        return _vazio()
    for _ in range(20):
        try:
            with open(arq, encoding="utf-8") as f:
                dados = json.load(f)
            base = _vazio()
            base.update(dados)
            return base
        except (json.JSONDecodeError, PermissionError):
            time.sleep(0.05)
    raise RuntimeError(f"Não foi possível ler {arq}")


def _salvar(dados: dict) -> None:
    arq = _arquivo()
    tmp = arq.with_suffix(f".{os.getpid()}.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
    for _ in range(50):
        try:
            os.replace(tmp, arq)
            return
        except PermissionError:  # Windows: leitor com o arquivo aberto
            time.sleep(0.05)
    raise RuntimeError(f"Não foi possível gravar {arq}")


@contextmanager
def _trava(tempo_max: float = 30.0):
    trava = config.dados() / "estado.lock"
    inicio = time.time()
    while True:
        try:
            fd = os.open(trava, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode())
            os.close(fd)
            break
        except FileExistsError:
            # Trava abandonada (processo encerrado no meio): libera depois de 60 s
            try:
                if time.time() - trava.stat().st_mtime > 60:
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
    """Bloco de alteração: carrega, deixa alterar e grava, com trava."""
    with _trava():
        dados = carregar()
        antes = json.dumps(dados, sort_keys=True, ensure_ascii=False)
        yield dados
        if json.dumps(dados, sort_keys=True, ensure_ascii=False) != antes or not _arquivo().exists():
            _salvar(dados)


# ----- Documento -----

def documento(dados: dict, chave: str) -> dict:
    return dados["documentos"][chave]


def registrar(dados: dict, chave: str, evento: str, detalhe: str = "", **extra) -> None:
    """Histórico do documento (o que aconteceu, quando e com que detalhe)."""
    doc = dados["documentos"][chave]
    doc.setdefault("historico", []).append({"quando": agora(), "evento": evento, "detalhe": detalhe, **extra})


def mudar_status(dados: dict, chave: str, status: str, detalhe: str = "") -> None:
    doc = dados["documentos"][chave]
    anterior = doc.get("status")
    doc["status"] = status
    doc["atualizado_em"] = agora()
    doc["atividade"] = detalhe if status in EM_EXECUCAO else ""
    if status != IMPEDIMENTO:
        doc.pop("impedimento", None)
    registrar(dados, chave, "status", f"{anterior} → {status}" + (f": {detalhe}" if detalhe else ""))


# ----- Fila de tarefas (a interface põe; o orquestrador executa, uma por vez) -----

def enfileirar(dados: dict, chave: str, acao: str, **params) -> dict:
    tarefa = {"id": novo_id(), "chave": chave, "acao": acao, "params": params, "situacao": "pendente",
              "criada_em": agora()}
    dados["fila"].append(tarefa)
    registrar(dados, chave, "tarefa", f"{acao} enfileirada")
    return tarefa


def tarefa_pendente_do_documento(dados: dict, chave: str) -> dict | None:
    return next((t for t in dados["fila"] if t["chave"] == chave and t["situacao"] in ("pendente", "executando")),
                None)


# ----- Solicitações de decisão (alteração do protótipo ou conflito entre fontes) -----

def nova_solicitacao(dados: dict, chave: str, item: dict) -> dict:
    sol = {
        "id": novo_id(), "chave": chave, "criada_em": agora(), "situacao": "pendente",
        "tipo": item.get("tipo", "decisao"),            # "prototipo" ou "decisao"
        "funcionalidade": item.get("funcionalidade", ""),
        "problema": item.get("problema", ""),
        "evidencia": item.get("evidencia", ""),
        "proposta": item.get("proposta", ""),
        "impacto": item.get("impacto", ""),
        "documentos": item.get("documentos", []),
        "comentario_fontenelli": "", "decidida_em": None,
    }
    dados["solicitacoes"].append(sol)
    registrar(dados, chave, "solicitacao", sol["problema"][:200], solicitacao=sol["id"])
    return sol


def solicitacoes_do_documento(dados: dict, chave: str, situacao: str | None = None) -> list[dict]:
    return [s for s in dados["solicitacoes"] if s["chave"] == chave and (situacao is None or s["situacao"] == situacao)]
