"""Comentários nativos do Word: inserir, responder (conversa no próprio comentário), resolver e listar; e
verificação de arquivo aberto.

O Word guarda a conversa e o "resolvido" na parte commentsExtended (w15:commentEx): cada comentário tem um
paraId (w14:paraId do parágrafo do comentário); a resposta aponta para o pai em paraIdParent; done="1" = resolvido.

Usado pelo orquestrador e pelos agentes (linha de comando):
  python -m autodoc.word listar    --arquivo DOC.docx [--json] [--abertos]
  python -m autodoc.word comentar  --arquivo DOC.docx --trecho "texto do documento" --texto "comentário" --autor "Gepeto (Codex)"
  python -m autodoc.word responder --arquivo DOC.docx --id 3 --texto "resposta" --autor "Claudinho (Claude)"
  python -m autodoc.word resolver  --arquivo DOC.docx --id 3
  python -m autodoc.word aberto    --arquivo DOC.docx
Comentar, responder e resolver não alteram o texto do documento.
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

import docx
from docx.opc.packuri import PackURI
from docx.opc.part import Part
from docx.text.paragraph import Paragraph
from lxml import etree

from . import config

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W14 = "http://schemas.microsoft.com/office/word/2010/wordml"
W15 = "http://schemas.microsoft.com/office/word/2012/wordml"
MC = "http://schemas.openxmlformats.org/markup-compatibility/2006"
W16CID = "http://schemas.microsoft.com/office/word/2016/wordml/cid"
REL_EXT = "http://schemas.microsoft.com/office/2011/relationships/commentsExtended"
CT_EXT = "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml"
REL_IDS = "http://schemas.microsoft.com/office/2016/09/relationships/commentsIds"
CT_IDS = "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsIds+xml"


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


def _verificar_fechado(caminho) -> None:
    if aberto(caminho):
        raise PermissionError(f"Documento aberto no Word: {caminho}")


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


def _runs_por_trecho(d, trecho: str):
    trecho = trecho.strip()
    for par in _paragrafos(d):
        runs = _runs_do_trecho(par, trecho) if trecho else []
        if runs:
            return runs
    return []


# ----- commentsExtended (conversa e resolvido) -----

def _parte_ext(d, criar: bool):
    for rel in d.part.rels.values():
        if rel.reltype == REL_EXT:
            return rel.target_part
    if not criar:
        return None
    xml = (f'<w15:commentsEx xmlns:w15="{W15}" xmlns:mc="{MC}" mc:Ignorable="w15"/>').encode()
    parte = Part(PackURI("/word/commentsExtended.xml"), CT_EXT, xml, d.part.package)
    d.part.relate_to(parte, REL_EXT)
    return parte


def _ler_ext(d) -> dict[str, dict]:
    parte = _parte_ext(d, criar=False)
    if parte is None:
        return {}
    raiz = etree.fromstring(parte.blob)
    itens = {}
    for el in raiz.iter(f"{{{W15}}}commentEx"):
        itens[el.get(f"{{{W15}}}paraId")] = {"pai": el.get(f"{{{W15}}}paraIdParent"),
                                            "resolvido": el.get(f"{{{W15}}}done") == "1"}
    return itens


def _gravar_ext(d, alteracoes: dict[str, dict]) -> None:
    """alteracoes: {paraId: {"pai": paraId|None, "resolvido": bool}} (cria ou atualiza)."""
    parte = _parte_ext(d, criar=True)
    raiz = etree.fromstring(parte.blob)
    existentes = {el.get(f"{{{W15}}}paraId"): el for el in raiz.iter(f"{{{W15}}}commentEx")}
    for pid, info in alteracoes.items():
        el = existentes.get(pid)
        if el is None:
            el = etree.SubElement(raiz, f"{{{W15}}}commentEx")
            el.set(f"{{{W15}}}paraId", pid)
        if info.get("pai"):
            el.set(f"{{{W15}}}paraIdParent", info["pai"])
        el.set(f"{{{W15}}}done", "1" if info.get("resolvido") else "0")
    parte._blob = etree.tostring(raiz, xml_declaration=True, encoding="UTF-8", standalone=True)
    _gravar_ids(d, list(alteracoes))


def _gravar_ids(d, pids: list[str]) -> None:
    """commentsIds: identificador durável de cada comentário (o Word usa para montar a conversa)."""
    parte = None
    for rel in d.part.rels.values():
        if rel.reltype == REL_IDS:
            parte = rel.target_part
    if parte is None:
        xml = f'<w16cid:commentsIds xmlns:w16cid="{W16CID}" xmlns:mc="{MC}" mc:Ignorable="w16cid"/>'.encode()
        parte = Part(PackURI("/word/commentsIds.xml"), CT_IDS, xml, d.part.package)
        d.part.relate_to(parte, REL_IDS)
    raiz = etree.fromstring(parte.blob)
    existentes = {el.get(f"{{{W16CID}}}paraId") for el in raiz.iter(f"{{{W16CID}}}commentId")}
    for pid in pids:
        if pid not in existentes:
            el = etree.SubElement(raiz, f"{{{W16CID}}}commentId")
            el.set(f"{{{W16CID}}}paraId", pid)
            el.set(f"{{{W16CID}}}durableId", f"{random.randint(0x10000000, 0x7FFFFFFE):08X}")
    parte._blob = etree.tostring(raiz, xml_declaration=True, encoding="UTF-8", standalone=True)


def _para_id(comentario, criar: bool) -> str | None:
    """paraId do último parágrafo do comentário (o Word usa esse para a conversa)."""
    pars = comentario._comment_elm.findall(f"{{{W}}}p")
    if not pars:
        return None
    p = pars[-1]
    pid = p.get(f"{{{W14}}}paraId")
    if pid is None and criar:
        pid = f"{random.randint(0x10000000, 0x7FFFFFFE):08X}"
        p.set(f"{{{W14}}}paraId", pid)
    return pid


def _comentario(d, cid: int):
    for c in d.comments:
        if c.comment_id == cid:
            return c
    raise ValueError(f"Comentário {cid} não encontrado")


# ----- Operações -----

def comentar(caminho: str | Path, trecho: str, texto: str, autor: str, iniciais: str = "") -> int:
    """Insere um comentário ancorado na primeira ocorrência do trecho. Devolve o id do comentário."""
    _verificar_fechado(caminho)
    d = docx.Document(str(caminho))
    runs = _runs_por_trecho(d, trecho)
    if not runs:
        raise ValueError(f"Trecho não encontrado no documento: {trecho[:80]!r}")
    c = d.add_comment(runs, text=texto, author=autor, initials=iniciais or autor[:2].upper())
    pid = _para_id(c, criar=True)
    _gravar_ext(d, {pid: {"pai": None, "resolvido": False}})
    d.save(str(caminho))
    return c.comment_id


def _ancorar_resposta(d, ids_conversa: list[int], novo: int) -> bool:
    """Coloca os marcadores da resposta como o Word faz: início logo depois do início da conversa e fim depois da
    última referência da conversa. Devolve False se não achar a conversa no corpo do documento."""
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    corpo = d.element.body
    inicios = [el for el in corpo.iter(qn("w:commentRangeStart")) if int(el.get(qn("w:id"))) in ids_conversa]
    refs = [el for el in corpo.iter(qn("w:commentReference")) if int(el.get(qn("w:id"))) in ids_conversa]
    if not inicios or not refs:
        return False
    ini = OxmlElement("w:commentRangeStart")
    ini.set(qn("w:id"), str(novo))
    inicios[-1].addnext(ini)
    ultimo_run = refs[-1].getparent()
    fim = OxmlElement("w:commentRangeEnd")
    fim.set(qn("w:id"), str(novo))
    ultimo_run.addnext(fim)
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    estilo = OxmlElement("w:rStyle")
    estilo.set(qn("w:val"), "CommentReference")
    rpr.append(estilo)
    run.append(rpr)
    ref = OxmlElement("w:commentReference")
    ref.set(qn("w:id"), str(novo))
    run.append(ref)
    fim.addnext(run)
    return True


def responder(caminho: str | Path, cid: int, texto: str, autor: str, iniciais: str = "") -> int:
    """Responde a um comentário: a resposta entra na conversa do comentário original (no mesmo trecho)."""
    _verificar_fechado(caminho)
    d = docx.Document(str(caminho))
    ext = _ler_ext(d)
    pai = _comentario(d, cid)
    pid_pai = _para_id(pai, criar=True)
    pid_raiz = ext.get(pid_pai, {}).get("pai") or pid_pai  # resposta a uma resposta vai para o comentário raiz
    por_pid = {_para_id(c, criar=False): c.comment_id for c in d.comments}
    raiz_id = por_pid.get(pid_raiz, cid)
    conversa = [raiz_id] + [por_pid[p] for p, info in ext.items() if info.get("pai") == pid_raiz and p in por_pid]
    c = d.comments.add_comment(text=texto, author=autor, initials=iniciais or autor[:2].upper())
    if not _ancorar_resposta(d, conversa, c.comment_id):
        raise ValueError(f"Comentário {cid} sem trecho ancorado no documento")
    pid = _para_id(c, criar=True)
    alteracoes = {pid: {"pai": pid_raiz, "resolvido": False}}
    if pid_raiz not in ext:
        alteracoes[pid_raiz] = {"pai": None, "resolvido": False}
    _gravar_ext(d, alteracoes)
    d.save(str(caminho))
    return c.comment_id


def resolver(caminho: str | Path, cid: int, resolvido: bool = True) -> None:
    """Marca a conversa do comentário (o comentário raiz e as respostas) como resolvida."""
    _verificar_fechado(caminho)
    d = docx.Document(str(caminho))
    ext = _ler_ext(d)
    alvo = _para_id(_comentario(d, cid), criar=True)
    raiz = ext.get(alvo, {}).get("pai") or alvo
    alteracoes = {raiz: {"pai": None, "resolvido": resolvido}}
    for pid, info in ext.items():
        if info.get("pai") == raiz:
            alteracoes[pid] = {"pai": raiz, "resolvido": resolvido}
    _gravar_ext(d, alteracoes)
    d.save(str(caminho))


def _ancoras(d) -> dict[int, str]:
    """Texto ancorado de cada comentário (entre commentRangeStart e commentRangeEnd)."""
    corpo = d.element.body
    textos: dict[int, list[str]] = {}
    abertos: set[int] = set()
    for el in corpo.iter():
        tag = el.tag
        if tag == f"{{{W}}}commentRangeStart":
            abertos.add(int(el.get(f"{{{W}}}id")))
        elif tag == f"{{{W}}}commentRangeEnd":
            abertos.discard(int(el.get(f"{{{W}}}id")))
        elif tag == f"{{{W}}}t" and abertos:
            for cid in abertos:
                textos.setdefault(cid, []).append(el.text or "")
    return {k: "".join(v) for k, v in textos.items()}


def listar(caminho: str | Path) -> list[dict]:
    """Todos os comentários, com a conversa: resposta_de (id do comentário raiz) e resolvido."""
    d = docx.Document(str(caminho))
    ancoras = _ancoras(d)
    ext = _ler_ext(d)
    por_pid = {}
    itens = []
    for c in d.comments:
        pid = _para_id(c, criar=False)
        por_pid[pid] = c.comment_id
        itens.append({
            "id": c.comment_id, "autor": c.author or "", "texto": c.text,
            "quando": c.timestamp.isoformat() if c.timestamp else None,
            "trecho": ancoras.get(c.comment_id, ""), "humano": (c.author or "") not in config.AUTORES_AGENTES,
            "_pid": pid,
        })
    for i in itens:
        info = ext.get(i["_pid"], {}) if i["_pid"] else {}
        i["resposta_de"] = por_pid.get(info.get("pai")) if info.get("pai") else None
        i["resolvido"] = bool(info.get("resolvido"))
    # A resposta herda o "resolvido" da conversa
    raiz = {i["id"]: i for i in itens}
    for i in itens:
        if i["resposta_de"] in raiz:
            i["resolvido"] = i["resolvido"] or raiz[i["resposta_de"]]["resolvido"]
        del i["_pid"]
    return itens


def conversas(caminho: str | Path, so_abertas: bool = False) -> list[dict]:
    """Comentários raiz com as respostas: [{id, autor, texto, trecho, resolvido, respostas: [...]}]."""
    itens = listar(caminho)
    raizes = [dict(i, respostas=[]) for i in itens if i["resposta_de"] is None]
    por_id = {r["id"]: r for r in raizes}
    for i in itens:
        if i["resposta_de"] in por_id:
            por_id[i["resposta_de"]]["respostas"].append(i)
    return [r for r in raizes if not (so_abertas and r["resolvido"])]


def comentarios_humanos(caminho: str | Path) -> list[dict]:
    return [c for c in listar(caminho) if c["humano"]]


def _main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m autodoc.word")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("listar")
    a.add_argument("--arquivo", required=True)
    a.add_argument("--json", action="store_true")
    a.add_argument("--abertos", action="store_true", help="só as conversas não resolvidas")
    b = sub.add_parser("comentar")
    b.add_argument("--arquivo", required=True)
    b.add_argument("--trecho", required=True)
    b.add_argument("--texto", required=True)
    b.add_argument("--autor", required=True)
    r = sub.add_parser("responder")
    r.add_argument("--arquivo", required=True)
    r.add_argument("--id", type=int, required=True)
    r.add_argument("--texto", required=True)
    r.add_argument("--autor", required=True)
    s = sub.add_parser("resolver")
    s.add_argument("--arquivo", required=True)
    s.add_argument("--id", type=int, required=True)
    c = sub.add_parser("aberto")
    c.add_argument("--arquivo", required=True)
    args = ap.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        if args.cmd == "listar":
            itens = conversas(args.arquivo, so_abertas=args.abertos)
            if args.json:
                print(json.dumps(itens, ensure_ascii=False, indent=2))
            else:
                for i in itens:
                    marca = "resolvido" if i["resolvido"] else "aberto"
                    print(f"[{i['id']}] ({marca}) {i['autor']}: {i['texto']}  ← \"{i['trecho'][:80]}\"")
                    for resp in i["respostas"]:
                        print(f"    ↳ [{resp['id']}] {resp['autor']}: {resp['texto']}")
        elif args.cmd == "comentar":
            print(f"Comentário {comentar(args.arquivo, args.trecho, args.texto, args.autor)} inserido")
        elif args.cmd == "responder":
            print(f"Resposta {responder(args.arquivo, args.id, args.texto, args.autor)} inserida")
        elif args.cmd == "resolver":
            resolver(args.arquivo, args.id)
            print(f"Comentário {args.id} resolvido")
        elif args.cmd == "aberto":
            print("sim" if aberto(args.arquivo) else "nao")
    except (ValueError, PermissionError) as e:
        print(f"ERRO: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(_main())
