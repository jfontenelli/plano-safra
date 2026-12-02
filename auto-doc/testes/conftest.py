"""Ambiente de teste: um repositório Git temporário com remoto próprio (bare), documentos Word de teste e
agentes simulados. Nada aqui toca o repositório real nem os documentos reais."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import docx
import pytest

SRC = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC))

TALHOES = "CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx"


def git(*args, cwd):
    r = subprocess.run(["git", *args], cwd=str(cwd), capture_output=True, text=True, encoding="utf-8")
    assert r.returncode == 0, r.stderr
    return r.stdout.strip()


def novo_docx(caminho: Path, paragrafos: list[str]) -> None:
    d = docx.Document()
    d.add_heading("Objetivo", 1)
    for p in paragrafos:
        d.add_paragraph(p)
    caminho.parent.mkdir(parents=True, exist_ok=True)
    d.save(str(caminho))


@pytest.fixture
def ambiente(tmp_path_factory, monkeypatch):
    # Pasta curta: o Windows limita o caminho completo a 260 caracteres (o worktree repete a estrutura do projeto)
    tmp_path = tmp_path_factory.mktemp("x")
    remoto = tmp_path / "remoto.git"
    git("init", "--bare", "-b", "main", str(remoto), cwd=tmp_path)
    repo = tmp_path / "r"
    git("clone", str(remoto), str(repo), cwd=tmp_path)
    git("config", "user.name", "Teste", cwd=repo)
    git("config", "user.email", "teste@exemplo.invalid", cwd=repo)
    git("checkout", "-b", "main", cwd=repo)

    ad = repo / "auto-doc"
    (ad / "instrucoes").mkdir(parents=True)
    (ad / "instrucoes" / "manual_revisao.md").write_text("# Manual de revisão (teste)\n", encoding="utf-8")
    (ad / "AGENTS.md").write_text("# Gepeto (teste)\n", encoding="utf-8")
    doc = ad / "documentacao"
    novo_docx(doc / "cadastro" / TALHOES, ["Permitir a consulta dos talhões.",
                                           "A área geométrica é a área do talhão.",
                                           "Clicar em Excluir apaga o polígono."])
    novo_docx(doc / "cadastro" / "CH 00000_1_Cadastro_Safra_aprovado.docx", ["Safras."])
    novo_docx(doc / "cadastro" / "CH 00000_3_Culturas_aprovado.docx", ["Culturas."])
    novo_docx(doc / "plano_safra" / "CH 00000_4_Planejamento_Plantio.docx", ["Plantio."])
    (doc / "menu_geral").mkdir(parents=True)
    (doc / "menu_geral" / "Ch 123675_0_menu_plano_safra.doc").write_bytes(b"doc antigo")
    (repo / "js").mkdir()
    (repo / "js" / "app.js").write_text("// protótipo\n", encoding="utf-8")
    (repo / ".gitignore").write_text("auto-doc/dados/\nauto-doc/temporarios/\n", encoding="utf-8")
    git("add", "-A", cwd=repo)
    git("commit", "-m", "inicial", cwd=repo)
    git("push", "-u", "origin", "main", cwd=repo)
    # A pasta de trabalho da "Fontenelli" fica numa branch de trabalho, como no projeto real
    git("checkout", "-b", "trabalho", cwd=repo)

    roteiro = tmp_path / "roteiro.json"
    monkeypatch.setenv("AUTODOC_RAIZ", str(repo))
    monkeypatch.setenv("AUTODOC_DADOS", str(repo / "auto-doc" / "dados"))
    monkeypatch.setenv("AUTODOC_AGENTES", "simulado")
    monkeypatch.setenv("AUTODOC_SIMULACAO", str(roteiro))

    class Amb:
        pass
    a = Amb()
    a.repo, a.remoto, a.roteiro, a.tmp = repo, remoto, roteiro, tmp_path
    a.chave = "cadastro/2_Cadastro_Talhoes"

    def definir_roteiro(gepeto=(), claudinho=()):
        roteiro.write_text(json.dumps({"gepeto": list(gepeto), "claudinho": list(claudinho)}, ensure_ascii=False),
                           encoding="utf-8")
    a.definir_roteiro = definir_roteiro

    def chamadas():
        reg = roteiro.with_suffix(".chamadas.json")
        return json.loads(reg.read_text(encoding="utf-8")) if reg.exists() else []
    a.chamadas = chamadas
    return a


def resultado(resultado, **extra):
    base = {"resultado": resultado, "resumo": f"simulado: {resultado}", "correcoes_necessarias": [],
            "sugestoes_opcionais": [], "decisoes_pendentes": [], "testes_nao_executados": []}
    base.update(extra)
    return base


def rodar_fila():
    from autodoc import orquestrador
    n = 0
    while orquestrador.executar_uma():
        n += 1
        assert n < 50
    return n
