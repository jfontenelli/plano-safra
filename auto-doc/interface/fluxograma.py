"""Fluxograma do AutoDoc (página Fluxo de trabalho): SVG estático, montado com as regras implementadas no fluxo
(src/autodoc/fluxo.py). Só informativo: não interfere nas filas e não usa IA."""
from __future__ import annotations

from html import escape

CORES = {
    "claudinho": "#2563EB", "gepeto": "#93B4FF", "fontenelli": "#E8C17C", "autodoc": "#94A3B8",
    "fim": "#86D5AF",
}


def _caixa(x, y, w, h, titulo, sub, quem, p):
    cor = CORES[quem]
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{p["superficie"]}" stroke="{cor}" '
            f'stroke-width="1.5"/>'
            f'<rect x="{x}" y="{y}" width="4" height="{h}" rx="2" fill="{cor}"/>'
            f'<text x="{x + w / 2 + 2}" y="{y + h / 2 - 3}" text-anchor="middle" font-size="13" font-weight="600" '
            f'fill="{p["texto"]}">{escape(titulo)}</text>'
            f'<text x="{x + w / 2 + 2}" y="{y + h / 2 + 14}" text-anchor="middle" font-size="11" '
            f'fill="{p["secundario"]}">{escape(sub)}</text>')


def _losango(cx, cy, r, texto, p):
    pts = f"{cx},{cy - r} {cx + r * 1.6},{cy} {cx},{cy + r} {cx - r * 1.6},{cy}"
    return (f'<polygon points="{pts}" fill="{p["superficie"]}" stroke="{CORES["gepeto"]}" stroke-width="1.5"/>'
            f'<text x="{cx}" y="{cy + 4}" text-anchor="middle" font-size="11.5" fill="{p["texto"]}">'
            f'{escape(texto)}</text>')


def _seta(x1, y1, x2, y2, p, tracejada=False, rotulo="", rx=None, ry=None, cor=None):
    cor = cor or p["secundario"]
    traco = ' stroke-dasharray="5 4"' if tracejada else ""
    s = (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{cor}" stroke-width="1.4"{traco} '
         f'marker-end="url(#ponta)"/>')
    if rotulo:
        s += (f'<text x="{rx if rx is not None else (x1 + x2) / 2}" y="{ry if ry is not None else (y1 + y2) / 2 - 6}" '
              f'text-anchor="middle" font-size="11" fill="{p["secundario"]}">{escape(rotulo)}</text>')
    return s


def _curva(d, p, rotulo="", rx=0, ry=0, cor=None):
    cor = cor or p["secundario"]
    s = f'<path d="{d}" fill="none" stroke="{cor}" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ponta)"/>'
    if rotulo:
        s += f'<text x="{rx}" y="{ry}" text-anchor="middle" font-size="11" fill="{p["secundario"]}">{escape(rotulo)}</text>'
    return s


def svg(limite_rodadas: int, p: dict) -> str:
    w, h = 1360, 520
    y = 70
    bw, bh = 150, 54
    xs = [20, 210, 400, 620, 840, 1030, 1200]
    partes = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg" '
              f'font-family="Segoe UI, Source Sans Pro, sans-serif">',
              f'<defs><marker id="ponta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
              f'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{p["secundario"]}"/></marker></defs>',
              f'<text x="20" y="34" font-size="13" font-weight="600" fill="{p["texto"]}">Fluxo principal</text>']
    caixas = [
        ("Aguardando edição", "fila do Claudinho", "claudinho"),
        ("Claudinho", "elaboração e correção", "claudinho"),
        ("Gepeto", "revisão e testes", "gepeto"),
        ("Aguardando aprovação", "Fontenelli", "fontenelli"),
        ("Publicação no Git", "AutoDoc", "autodoc"),
        ("Aguardando CRM", "Fontenelli", "fontenelli"),
        ("Finalizado", "chamado registrado", "fim"),
    ]
    larguras = [bw, bw, bw, bw + 10, bw, bw, 140]
    for (t, s, q), x, lw in zip(caixas, xs, larguras):
        partes.append(_caixa(x, y, lw, bh, t, s, q, p))
    for i in range(len(xs) - 1):
        partes.append(_seta(xs[i] + larguras[i], y + bh / 2, xs[i + 1] - 4, y + bh / 2, p,
                            rotulo={2: "sem pendências", 3: "Aprovar", 5: "nº do chamado"}.get(i, ""),
                            ry=y + bh + 16, rx=(xs[i] + larguras[i] + xs[i + 1]) / 2))
    # Ciclo de correção Gepeto -> Claudinho
    partes.append(_curva(f"M{xs[2] + 40},{y} C{xs[2] + 20},{y - 45} {xs[1] + 110},{y - 45} {xs[1] + 95},{y - 2}", p,
                         f"correções (até {limite_rodadas} rodadas)", (xs[1] + xs[2] + 150) / 2, y - 38,
                         cor=CORES["gepeto"]))
    # Correções da Fontenelli -> Claudinho (prioridade)
    partes.append(_curva(f"M{xs[3] + 60},{y + bh} C{xs[3] + 40},{y + bh + 70} {xs[1] + 90},{y + bh + 70} "
                         f"{xs[1] + 75},{y + bh + 4}", p, "Enviar correções (prioridade; rodadas zeradas)",
                         (xs[1] + xs[3] + 150) / 2, y + bh + 66, cor=CORES["fontenelli"]))
    # Após o limite
    partes.append(_curva(f"M{xs[2] + 110},{y} C{xs[2] + 150},{y - 40} {xs[3] + 30},{y - 40} {xs[3] + 50},{y - 2}", p,
                         "limite atingido: com pendências", (xs[2] + xs[3] + 170) / 2, y - 34, cor=CORES["gepeto"]))
    # Decisão
    dy = y + 190
    partes.append(_losango(xs[2] + 75, dy, 28, "protótipo?", p))
    partes.append(_seta(xs[2] + 75, y + bh, xs[2] + 75, dy - 30, p, cor=CORES["gepeto"]))
    partes.append(_caixa(xs[3], dy - 27, bw + 10, bh, "Decisões pendentes", "alteração do protótipo", "fontenelli", p))
    partes.append(_seta(xs[2] + 75 + 45, dy, xs[3] - 4, dy, p, rotulo="precisa alterar"))
    partes.append(_caixa(xs[4] + 20, dy - 27, bw + 60, bh, "Comentários no Word", "questões para a Fontenelli", "fontenelli", p))
    partes.append(_curva(f"M{xs[2] + 135},{y + bh} C{xs[2] + 230},{dy - 30} {xs[4] - 60},{dy} {xs[4] + 16},{dy}",
                         p, "questões documentais", xs[3] + 230, dy - 18, cor=CORES["gepeto"]))
    partes.append(_curva(f"M{xs[4] + 95},{dy - 27} C{xs[4] + 80},{dy - 80} {xs[3] + 120},{dy - 80} {xs[3] + 80},{y + bh + 4}",
                         p, "respostas no Word", xs[4] + 40, dy - 70, cor=CORES["fontenelli"]))
    partes.append(_curva(f"M{xs[3]},{dy + 10} C{xs[2] + 60},{dy + 70} {xs[1] + 120},{dy + 40} {xs[1] + 60},{y + bh + 4}",
                         p, "Autorizar · Rejeitar · Solicitar ajustes", xs[1] + 170, dy + 52, cor=CORES["fontenelli"]))
    # Protótipo
    py = 400
    partes.append(f'<text x="20" y="{py - 20}" font-size="13" font-weight="600" fill="{p["texto"]}">'
                  f'Alterações do protótipo</text>')
    proto = [("Necessidade", "Gepeto ou Claudinho", "gepeto"), ("Autorização", "Fontenelli", "fontenelli"),
             ("Implementação", "Claudinho", "claudinho"), ("Teste", "Gepeto", "gepeto"),
             ("Aprovação", "Fontenelli", "fontenelli"), ("Documentação", "Claudinho atualiza", "claudinho"),
             ("Segue o fluxo", "revisão do Gepeto", "gepeto")]
    pxs = [20, 210, 400, 590, 780, 970, 1160]
    for (t, s, q), x in zip(proto, pxs):
        partes.append(_caixa(x, py, bw, bh, t, s, q, p))
    for i in range(len(pxs) - 1):
        partes.append(_seta(pxs[i] + bw, py + bh / 2, pxs[i + 1] - 4, py + bh / 2, p))
    partes.append(_curva(f"M{pxs[3] + 75},{py + bh} C{pxs[3] + 60},{py + bh + 40} {pxs[2] + 90},{py + bh + 40} "
                         f"{pxs[2] + 75},{py + bh + 4}", p, "correção", (pxs[2] + pxs[3] + 150) / 2, py + bh + 36,
                         cor=CORES["gepeto"]))
    partes.append(_curva(f"M{pxs[4] + 75},{py} C{pxs[4] + 50},{py - 40} {pxs[2] + 100},{py - 40} {pxs[2] + 85},{py - 2}",
                         p, "ajustes", (pxs[2] + pxs[4] + 150) / 2, py - 32, cor=CORES["fontenelli"]))
    partes.append("</svg>")
    return "".join(partes)


def legenda(p: dict) -> str:
    itens = [("claudinho", "Claudinho", "Elaboração e correção"), ("gepeto", "Gepeto", "Revisão e testes"),
             ("fontenelli", "Fontenelli", "Decisões, aprovação e CRM"),
             ("autodoc", "AutoDoc", "Orquestração e publicação"), ("fim", "Finalizado", "Etapa concluída")]
    html = "".join(f'<span class="ad-leg"><i style="background:{CORES[k]}"></i><b>{n}</b> {d}</span>'
                   for k, n, d in itens)
    html += (f'<span class="ad-leg"><i class="trac"></i>Ciclos e retornos</span>'
             f'<span class="ad-leg"><i class="los"></i>Ponto de decisão</span>')
    return f'<div class="ad-legenda">{html}</div>'
