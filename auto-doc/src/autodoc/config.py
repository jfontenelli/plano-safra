"""Caminhos e parâmetros do AutoDoc.

A raiz do repositório é descoberta a partir deste arquivo (auto-doc/src/autodoc/config.py), sem depender da
pasta de onde o programa é chamado. Para os testes, AUTODOC_RAIZ aponta para um repositório de teste.
"""
from __future__ import annotations

import os
from pathlib import Path

SRC = Path(__file__).resolve().parents[1]          # auto-doc/src
_RAIZ_CODIGO = Path(__file__).resolve().parents[3]  # raiz do projeto que contém o código


def raiz() -> Path:
    """Raiz do repositório Git onde estão auto-doc/documentacao e o protótipo."""
    return Path(os.environ.get("AUTODOC_RAIZ", _RAIZ_CODIGO)).resolve()


def autodoc() -> Path:
    return raiz() / "auto-doc"


def documentacao() -> Path:
    return autodoc() / "documentacao"


def dados() -> Path:
    p = Path(os.environ.get("AUTODOC_DADOS", autodoc() / "dados"))
    p.mkdir(parents=True, exist_ok=True)
    return p


def temporarios() -> Path:
    p = autodoc() / "temporarios"
    p.mkdir(parents=True, exist_ok=True)
    return p


def worktrees() -> Path:
    # Nome curto: o Windows limita o caminho completo a 260 caracteres
    p = temporarios() / "wt"
    p.mkdir(parents=True, exist_ok=True)
    return p


def logs() -> Path:
    p = temporarios() / "logs"
    p.mkdir(parents=True, exist_ok=True)
    return p


# Caminho da documentação dentro do repositório (igual em qualquer worktree)
DOCUMENTACAO_REL = "auto-doc/documentacao"
INSTRUCOES_REL = "auto-doc/instrucoes"

# Teste piloto: só estes documentos podem ser processados (chave "grupo/id_nome").
HABILITADOS = {"cadastro/2_Cadastro_Talhoes"}
# Processamento em lote: liberado só depois da aprovação do piloto pela Fontenelli.
LOTE_LIBERADO = os.environ.get("AUTODOC_LOTE_LIBERADO") == "1"

# Rodadas automáticas de correção (Claudinho corrige, Gepeto valida) antes de ir para a Fontenelli.
MAX_RODADAS = 2

# Branch principal e remoto
MAIN = "main"
REMOTO = "origin"

# Autores dos comentários nativos do Word
AUTOR_GEPETO = "Gepeto (Codex)"
AUTOR_CLAUDINHO = "Claudinho (Claude)"
AUTORES_AGENTES = {AUTOR_GEPETO, AUTOR_CLAUDINHO, "Gepeto", "Claudinho"}

# Interface
PORTA = int(os.environ.get("AUTODOC_PORTA", "8501"))
ENDERECO = "127.0.0.1"

# Agentes: "real" (Claude Code e Codex CLI) ou "simulado" (testes)
MODO_AGENTES = os.environ.get("AUTODOC_AGENTES", "real")
CLAUDE_CMD = os.environ.get("AUTODOC_CLAUDE", "claude")
CODEX_CMD = os.environ.get("AUTODOC_CODEX", "codex")
TEMPO_LIMITE_AGENTE = int(os.environ.get("AUTODOC_TEMPO_LIMITE", str(60 * 60)))  # segundos
