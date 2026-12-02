"""Configurações do AutoDoc, escolhidas na página Configurações e preservadas entre reinicializações
(auto-doc/dados/configuracoes.json)."""
from __future__ import annotations

import json
import os

from . import config

PADRAO = {
    "tema": "escuro",                 # "escuro" ou "claro"
    "limite_rodadas": 3,              # rodadas automáticas de correção (Claudinho corrige, Gepeto revisa)
    "modo": "lote",                   # "lote": todos os .docx podem ser iniciados; "piloto": só config.HABILITADOS
    "fila_claudinho_pausada": False,
    "fila_gepeto_pausada": False,
}


def _arquivo():
    return config.dados() / "configuracoes.json"


def carregar() -> dict:
    cfg = dict(PADRAO)
    try:
        cfg.update(json.loads(_arquivo().read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError):
        pass
    return cfg


def salvar(alteracoes: dict) -> dict:
    cfg = carregar()
    cfg.update(alteracoes)
    cfg["limite_rodadas"] = max(1, min(10, int(cfg["limite_rodadas"])))
    tmp = _arquivo().with_suffix(f".{os.getpid()}.tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, _arquivo())
    return cfg


def pausar_por_limite(fila: str, mensagem: str) -> None:
    """A CLI do agente parou por limite de uso: pausa só a fila dele e guarda o aviso para o cartão do agente."""
    salvar({f"fila_{fila}_pausada": True, f"limite_{fila}": {"mensagem": mensagem, "em": _agora()}})


def limite_uso(fila: str) -> dict | None:
    """{"mensagem", "em"} enquanto a fila estiver parada por limite de uso; senão None."""
    cfg = carregar()
    return cfg.get(f"limite_{fila}") if cfg.get(f"fila_{fila}_pausada") else None


def retomar(*filas: str) -> None:
    """Retoma as filas (todas, sem argumento) e apaga o aviso de limite de uso."""
    filas = filas or ("claudinho", "gepeto")
    salvar({k: v for f in filas for k, v in ((f"fila_{f}_pausada", False), (f"limite_{f}", None))})


def _agora() -> str:
    from datetime import datetime
    return datetime.now().isoformat(timespec="seconds")


def limite_rodadas() -> int:
    return int(carregar()["limite_rodadas"])
