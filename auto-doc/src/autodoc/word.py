"""Comentários nativos do Word e verificação de arquivo aberto.

Usado pelo orquestrador e pelos agentes (linha de comando):
  python -m autodoc.word listar   --arquivo DOC.docx [--json]
  python -m autodoc.word comentar --arquivo DOC.docx --trecho "texto do documento" --texto "comentário" --autor "Gepeto (Codex)"
  python -m autodoc.word aberto   --arquivo DOC.docx
Comentar não altera o texto do documento: só ancora o comentário nos trechos (runs) que contêm o texto.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import docx
from docx.text.paragraph import Paragraph

from . import config


# ----- Arquivo aberto no Word -----

def aberto(caminho: str | Path) -> bool:
    """O Word cria "~$" + nome (sem os 2 primeiros caracteres) ao abrir um documento; também tenta abrir para escrita."""
    p = Path(caminho)
    if not p.exists():
        return False
    for cand in p.parent.glob("~$*"):
        if cand.name[2:] == p.name[2:] or cand.name[2:] == p.name[1:] or cand.name[2:] == p.name:
            return True
    try:
        with open(p, "r+b"):
            pass
    except PermissionError:
        return True
    return False


# ----- Parágrafos (corpo e tabelas) -----

def _paragrafos(documento) -> list[Paragraph]:
    pars = list(documento.paragraphs)

    def tabelas(container):
        for t in container.tables:
            for linha in t.rows:
                for cel in linha.cells:
                    pars.extend(cel.paragraphs)
                    tabelas(cel)
    tabelas(documento)
    return pars


def _runs_do_trecho(par: Paragraph, trecho: str):
    texto = "".join(r.text for r in par.runs)
    i = texto.find(trecho)
    if i < 0:
        return []
    fim = i + len(trecho)
    runs, pos = [], 0
    for r in par.runs:
        ini_r, fim_r = pos, pos + len(r.text)
        if fim_r > i and ini_r < fim and r.text:
            runs.append(r)
        pos = fim_r
    return runs


def comentar(caminho: str | Path, trecho: str, texto: str, autor: str, iniciais: str = "") -> int:
    """Insere um comentário ancorado na primeira ocorrência do trecho. Devolve o id do comentário."""
    if aberto(caminho):
        raise PermissionError(f"Documento aberto no Word: {caminho}")
    d = docx.Document(str(caminho))
    trecho = trecho.strip()
    for par in _paragrafos(d):
        runs = _runs_do_trecho(par, trecho) if trecho else []
        if runs:
            c = d.add_comment(runs, text=texto, author=autor, initials=iniciais or autor[:2].upper())
            d.save(str(caminho))
            return c.comment_id
    raise ValueError(f"Trecho não encontrado no documento: {trecho[:80]!r}")


def _ancoras(d) -> dict[int, str]:
    """Texto ancorado de cada comentário (entre commentRangeStart e commentRangeEnd)."""
    ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    corpo = d.element.body
    textos: dict[int, list[str]] = {}
    abertos: set[int] = set()
    for el in corpo.iter():
        tag = el.tag
        if tag == f"{ns}commentRangeStart":
            abertos.add(int(el.get(f"{ns}id")))
        elif tag == f"{ns}commentRangeEnd":
            abertos.discard(int(el.get(f"{ns}id")))
        elif tag == f"{ns}t" and abertos:
            for cid in abertos:
                textos.setdefault(cid, []).append(el.text or "")
    return {k: "".join(v) for k, v in textos.items()}


def listar(caminho: str | Path) -> list[dict]:
    d = docx.Document(str(caminho))
    ancoras = _ancoras(d)
    itens = []
    for c in d.comments:
        itens.append({
            "id": c.comment_id, "autor": c.author or "", "texto": c.text,
            "quando": c.timestamp.isoformat() if c.timestamp else None,
            "trecho": ancoras.get(c.comment_id, ""),
            "humano": (c.author or "") not in config.AUTORES_AGENTES,
        })
    return itens


def comentarios_humanos(caminho: str | Path) -> list[dict]:
    return [c for c in listar(caminho) if c["humano"]]


def _main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m autodoc.word")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("listar"); a.add_argument("--arquivo", required=True); a.add_argument("--json", action="store_true")
    b = sub.add_parser("comentar")
    b.add_argument("--arquivo", required=True); b.add_argument("--trecho", required=True)
    b.add_argument("--texto", required=True); b.add_argument("--autor", required=True)
    c = sub.add_parser("aberto"); c.add_argument("--arquivo", required=True)
    args = ap.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")
    if args.cmd == "listar":
        itens = listar(args.arquivo)
        if args.json:
            print(json.dumps(itens, ensure_ascii=False, indent=2))
        else:
            for i in itens:
                print(f"[{i['id']}] {i['autor']}: {i['texto']}  ← \"{i['trecho'][:80]}\"")
        return 0
    if args.cmd == "comentar":
        try:
            cid = comentar(args.arquivo, args.trecho, args.texto, args.autor)
        except (ValueError, PermissionError) as e:
            print(f"ERRO: {e}", file=sys.stderr)
            return 2
        print(f"Comentário {cid} inserido")
        return 0
    if args.cmd == "aberto":
        print("sim" if aberto(args.arquivo) else "nao")
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(_main())
