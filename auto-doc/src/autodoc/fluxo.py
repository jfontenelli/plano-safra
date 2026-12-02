"""Fluxo de uma documentação no AutoDoc (executado pelo orquestrador, uma tarefa por vez).

  iniciar ─► (elaborar) ─► revisar (Gepeto) ─┬─ aprovado_tecnicamente ─► Aguardando revisão da Fontenelli
                                             ├─ correcao_necessaria ─► corrigir (Claudinho) ─► revisar (até 2 rodadas)
                                             ├─ decisao_humana ─► Aguardando decisão ─► aplicar_decisoes ─► revisar
                                             └─ revisao_incompleta ─► Impedimento
  Fontenelli: comentários no Word ─► comentarios_fontenelli (Claudinho corrige, Gepeto valida) ─► Aguardando Fontenelli
              aprovar ─► commit, conflitos, merge, push, limpeza ─► Aguardando CRM ─► registrar_crm ─► Concluído
"""
from __future__ import annotations

import re
from pathlib import Path

from . import agentes, config, estado, git_ops, inventario, word


class ErroFluxo(RuntimeError):
    pass


# ----- Apoio -----

def _doc(chave: str) -> dict:
    return estado.carregar()["documentos"][chave]


def _info(doc: dict) -> dict:
    return {"prefixo": doc["prefixo"], "id": doc["id"], "nome": doc["nome"], "ext": doc["ext"]}


def _pasta_rel(doc: dict) -> str:
    return f"{config.DOCUMENTACAO_REL}/{doc['grupo']}".rstrip("/")


def caminho_trabalho(doc: dict) -> Path:
    """Arquivo que está sendo trabalhado (no worktree, se houver)."""
    if doc.get("worktree") and doc.get("arquivo_trabalho"):
        return Path(doc["worktree"]) / doc["arquivo_trabalho"]
    return Path(doc["caminho_principal"])


def _status(chave: str, status: str, detalhe: str = "") -> None:
    with estado.alterar() as dados:
        estado.mudar_status(dados, chave, status, detalhe)


def _registrar(chave: str, evento: str, detalhe: str = "", **extra) -> None:
    with estado.alterar() as dados:
        estado.registrar(dados, chave, evento, detalhe, **extra)


def _atualizar(chave: str, **campos) -> None:
    with estado.alterar() as dados:
        dados["documentos"][chave].update(campos)


def impedimento(chave: str, mensagem: str, acao: str | None = None) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        estado.mudar_status(dados, chave, estado.IMPEDIMENTO, mensagem)
        doc["impedimento"] = mensagem
        if acao:
            doc["acao_para_retomar"] = acao


def _garantir_fechado(doc: dict) -> None:
    arq = caminho_trabalho(doc)
    if word.aberto(arq):
        raise ErroFluxo(f"O documento está aberto no Word ({arq.name}). Feche-o e tente de novo.")


def _renomear_etapa(chave: str, etapa: str | None) -> None:
    """Troca o sufixo de etapa do arquivo no worktree (o orquestrador controla os nomes)."""
    doc = _doc(chave)
    atual = caminho_trabalho(doc)
    novo_nome = inventario.nome_com_etapa(_info(doc), etapa)
    if atual.name == novo_nome:
        return
    _garantir_fechado(doc)
    novo = atual.with_name(novo_nome)
    atual.rename(novo)
    _atualizar(chave, arquivo=novo_nome, arquivo_trabalho=f"{_pasta_rel(doc)}/{novo_nome}")
    _registrar(chave, "arquivo", f"{atual.name} → {novo_nome}")


def _guardar_resultado(chave: str, agente: str, tipo: str, res: dict) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        doc.setdefault("resultados", []).append({"quando": estado.agora(), "agente": agente, "tipo": tipo, **res})
        estado.registrar(dados, chave, agente, f"{tipo}: {res['resultado']} — {res['resumo'][:300]}")


def _log(chave: str, agente: str, tipo: str) -> Path:
    nome = re.sub(r"[^A-Za-z0-9_-]+", "_", chave)
    return config.logs() / f"{nome}-{agente}-{tipo}-{estado.agora().replace(':', '')}.log"


def _comentarios_novos(chave: str, humanos: bool | None) -> list[dict]:
    doc = _doc(chave)
    tratados = set(doc.get("comentarios_tratados", []))
    todos = word.listar(caminho_trabalho(doc))
    return [c for c in todos if c["id"] not in tratados and (humanos is None or c["humano"] == humanos)
            and c["autor"] != config.AUTOR_CLAUDINHO]


def _marcar_tratados(chave: str, ids: list[int]) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        doc["comentarios_tratados"] = sorted(set(doc.get("comentarios_tratados", [])) | set(ids))


def _abrir_solicitacoes(chave: str, itens: list[dict]) -> None:
    with estado.alterar() as dados:
        for item in itens:
            estado.nova_solicitacao(dados, chave, item)
        estado.mudar_status(dados, chave, estado.AGUARDANDO_DECISAO, f"{len(itens)} solicitação(ões) de decisão")


def _ctx(chave: str, tipo: str, **extra) -> dict:
    doc = _doc(chave)
    versao = git_ops.git("rev-parse", "--short", "HEAD", cwd=doc["worktree"]).stdout.strip()
    return {"tipo": tipo, "documento": doc["arquivo_trabalho"], "branch": doc["branch"], "versao": versao,
            "rodada": doc.get("rodada", 0), **extra}


# ----- Ações -----

def iniciar(chave: str) -> None:
    doc = _doc(chave)
    if doc.get("gerenciado"):
        raise ErroFluxo("A documentação já está em processamento.")
    if not inventario.habilitado(chave):
        raise ErroFluxo("Documentação não habilitada para processamento automático nesta etapa (teste piloto).")
    if doc.get("ext") != "docx":
        raise ErroFluxo("Só arquivos .docx podem ser processados.")
    if doc["status"] not in (estado.AGUARDANDO_GEPETO, estado.AGUARDANDO_ELABORACAO):
        raise ErroFluxo(f"Status atual não permite iniciar: {doc['status']}.")
    if word.aberto(doc["caminho_principal"]):
        raise ErroFluxo("O documento está aberto no Word. Feche-o e tente de novo.")

    nota = git_ops.atualizar_main()
    _registrar(chave, "git", nota)
    if not git_ops.existe_no_ref(config.MAIN, doc["caminho_rel"]):
        raise ErroFluxo(f"O documento não está na main ({doc['caminho_rel']}). Leve a pasta auto-doc para a main "
                        "antes de processar.")
    if not git_ops.existe_no_ref(config.MAIN, f"{config.INSTRUCOES_REL}/manual_revisao.md"):
        raise ErroFluxo("Os manuais de auto-doc/instrucoes não estão na main.")

    branch = inventario.nome_branch(_info(doc))
    pasta = config.worktrees() / branch.split("/", 1)[1]
    git_ops.criar_worktree(branch, pasta)
    with estado.alterar() as dados:
        d = dados["documentos"][chave]
        d.update(gerenciado=True, branch=branch, worktree=str(pasta), arquivo_trabalho=d["caminho_rel"],
                 rodada=0, comentarios_tratados=[], integracao={},
                 base=git_ops.git("rev-parse", "--short", config.MAIN).stdout.strip())
        estado.registrar(dados, chave, "git", f"branch {branch} e worktree criados a partir da main ({d['base']})")
    if doc["status"] == estado.AGUARDANDO_ELABORACAO:
        elaborar(chave)
    else:
        revisar(chave, "revisao_inicial")


def elaborar(chave: str) -> None:
    _status(chave, estado.EM_ELABORACAO)
    if not _executar_claudinho(chave, "elaboracao"):
        return
    revisar(chave, "revisao_inicial")


def revisar(chave: str, tipo: str) -> None:
    _renomear_etapa(chave, "revisar_gepeto")
    _status(chave, estado.EM_REVISAO_GEPETO, tipo)
    doc = _doc(chave)
    _garantir_fechado(doc)
    decisoes = [s for s in estado.carregar()["solicitacoes"] if s["chave"] == chave and s["situacao"] != "pendente"]
    ctx = _ctx(chave, tipo, comentarios=word.listar(caminho_trabalho(doc)), decisoes=decisoes)
    res = agentes.gepeto(ctx, Path(doc["worktree"]), _log(chave, "gepeto", tipo))
    _guardar_resultado(chave, "Gepeto", tipo, res)

    if res["resultado"] == "aprovado_tecnicamente":
        _para_fontenelli(chave, "Aprovado tecnicamente pelo Gepeto.")
    elif res["resultado"] == "correcao_necessaria":
        doc = _doc(chave)
        if doc.get("rodada", 0) >= config.MAX_RODADAS:
            _para_fontenelli(chave, f"Limite de {config.MAX_RODADAS} rodadas automáticas atingido; restam pontos "
                                    "do Gepeto para a Fontenelli avaliar.")
            return
        _atualizar(chave, rodada=doc.get("rodada", 0) + 1)
        _status(chave, estado.EM_CORRECAO, f"rodada {doc.get('rodada', 0) + 1}")
        comentarios = _comentarios_novos(chave, humanos=False)
        if _executar_claudinho(chave, "correcao_gepeto", comentarios=comentarios,
                               correcoes=res["correcoes_necessarias"]):
            _marcar_tratados(chave, [c["id"] for c in comentarios])
            revisar(chave, "validacao_correcoes")
    elif res["resultado"] == "decisao_humana":
        _abrir_solicitacoes(chave, res["decisoes_pendentes"])
    else:
        impedimento(chave, "Revisão incompleta: " + (res["resumo"] or "impedimento técnico do Gepeto"),
                    acao=f"revisar:{tipo}")


def _executar_claudinho(chave: str, tipo: str, comentarios=None, correcoes=None, decisoes=None) -> bool:
    """Roda o Claudinho. Devolve False quando o fluxo parou (impedimento ou nova decisão pendente)."""
    doc = _doc(chave)
    _garantir_fechado(doc)
    lista = list(comentarios or []) + [{"correcao_necessaria": c} for c in (correcoes or [])]
    ctx = _ctx(chave, tipo, comentarios=lista, decisoes=decisoes or [])
    res = agentes.claudinho(ctx, Path(doc["worktree"]), _log(chave, "claudinho", tipo))
    _guardar_resultado(chave, "Claudinho", tipo, res)
    if res["arquivos_prototipo_alterados"]:
        autorizadas = [s for s in estado.carregar()["solicitacoes"]
                       if s["chave"] == chave and s["situacao"] == "autorizada" and s["tipo"] == "prototipo"]
        if not autorizadas:
            impedimento(chave, "O Claudinho alterou o protótipo sem autorização: "
                        + ", ".join(res["arquivos_prototipo_alterados"]) + ". Nada foi registrado em commit.")
            return False
        with estado.alterar() as dados:
            d = dados["documentos"][chave]
            d["arquivos_prototipo"] = sorted(set(d.get("arquivos_prototipo", [])) |
                                             set(res["arquivos_prototipo_alterados"]))
    if res["resultado"] == "impedimento":
        impedimento(chave, "Claudinho: " + (res["resumo"] or "impedimento"), acao=f"claudinho:{tipo}")
        return False
    if res["decisoes_pendentes"]:
        _abrir_solicitacoes(chave, res["decisoes_pendentes"])
        return False
    return True


def _para_fontenelli(chave: str, detalhe: str) -> None:
    _renomear_etapa(chave, "revisar_fontenelli")
    _atualizar(chave, rodada=0)
    _status(chave, estado.AGUARDANDO_FONTENELLI, detalhe)


# ----- Decisões da Fontenelli -----

def decidir(chave: str, solicitacao: str, autorizar: bool, comentario: str) -> bool:
    """Registra a decisão (chamada pela interface). Devolve True quando todas as decisões do documento foram tomadas
    e a aplicação foi enfileirada."""
    with estado.alterar() as dados:
        sol = next(s for s in dados["solicitacoes"] if s["id"] == solicitacao)
        if sol["situacao"] != "pendente":
            raise ErroFluxo("Solicitação já decidida.")
        sol["situacao"] = "autorizada" if autorizar else "recusada"
        sol["comentario_fontenelli"] = comentario.strip()
        sol["decidida_em"] = estado.agora()
        estado.registrar(dados, chave, "decisao", f"{sol['situacao']}: {sol['problema'][:120]}",
                         solicitacao=solicitacao)
        restantes = estado.solicitacoes_do_documento(dados, chave, "pendente")
        if not restantes and not estado.tarefa_pendente_do_documento(dados, chave):
            estado.enfileirar(dados, chave, "aplicar_decisoes")
            return True
    return False


def aplicar_decisoes(chave: str) -> None:
    dados = estado.carregar()
    novas = [s for s in dados["solicitacoes"] if s["chave"] == chave and s["situacao"] in ("autorizada", "recusada")
             and not s.get("aplicada")]
    _status(chave, estado.EM_ALTERACAO, f"{len(novas)} decisão(ões)")
    decisoes = [{"id": s["id"], "tipo": s["tipo"], "problema": s["problema"], "proposta": s["proposta"],
                 "autorizada": s["situacao"] == "autorizada", "comentario_fontenelli": s["comentario_fontenelli"]}
                for s in novas]
    if not _executar_claudinho(chave, "aplicar_decisoes", decisoes=decisoes):
        return
    with estado.alterar() as dados:
        for s in dados["solicitacoes"]:
            if s["id"] in {n["id"] for n in novas}:
                s["aplicada"] = True
    houve_prototipo = any(d["autorizada"] and d["tipo"] == "prototipo" for d in decisoes)
    revisar(chave, "validacao_alteracao" if houve_prototipo else "validacao_correcoes")


def comentarios_fontenelli(chave: str) -> None:
    doc = _doc(chave)
    _garantir_fechado(doc)
    comentarios = _comentarios_novos(chave, humanos=True)
    if not comentarios:
        _registrar(chave, "fontenelli", "Nenhum comentário novo da Fontenelli no Word.")
        _status(chave, estado.AGUARDANDO_FONTENELLI, "nenhum comentário novo encontrado")
        return
    _atualizar(chave, rodada=1)
    _status(chave, estado.EM_CORRECAO, f"{len(comentarios)} comentário(s) da Fontenelli")
    if _executar_claudinho(chave, "correcao_fontenelli", comentarios=comentarios):
        _marcar_tratados(chave, [c["id"] for c in comentarios])
        revisar(chave, "validacao_correcoes")


# ----- Aprovação e integração -----

def aprovar(chave: str) -> None:
    """Depois da aprovação da Fontenelli: commit, conflitos, merge, push, limpeza e Aguardando CRM.
    Retomável: as etapas já feitas ficam em doc["integracao"]."""
    doc = _doc(chave)
    feito = dict(doc.get("integracao") or {})
    _status(chave, estado.EM_INTEGRACAO)
    pasta = Path(doc["worktree"]) if doc.get("worktree") else None

    if not feito.get("commit"):
        _garantir_fechado(doc)
        antigo_rel = doc["arquivo_trabalho"]
        _renomear_etapa(chave, "aprovado")
        doc = _doc(chave)
        permitidos = {antigo_rel, doc["arquivo_trabalho"], doc["caminho_rel"]} | set(doc.get("arquivos_prototipo", []))
        alterados = git_ops.alteracoes(pasta)
        fora = [p for p in alterados if p not in permitidos and not p.startswith(".autodoc")]
        if fora:
            _registrar(chave, "git", "Fora do commit (não são da documentação): " + ", ".join(fora[:20]))
        caminhos = sorted(p for p in permitidos if p in alterados)
        mensagem = (f"{doc['nome'].replace('_', ' ')}: documentação aprovada pela Fontenelli (AutoDoc)\n\n"
                    f"Documento: {doc['arquivo_trabalho']}\n"
                    + (f"Alterações autorizadas do protótipo: {', '.join(doc.get('arquivos_prototipo', []))}\n"
                       if doc.get("arquivos_prototipo") else "")
                    + "\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>")
        feito["commit"] = git_ops.commit(pasta, caminhos, mensagem)
        _atualizar(chave, integracao=feito)
        _registrar(chave, "git", f"commit {feito['commit'][:7]}: {', '.join(caminhos)}")

    if not feito.get("merge"):
        conflitos = git_ops.conflitos_com_main(doc["branch"])
        if conflitos:
            impedimento(chave, "Conflito com a main em: " + ", ".join(conflitos) + ". A branch foi preservada.",
                        acao="aprovar")
            return
        try:
            feito["merge"] = git_ops.merge_na_main(doc["branch"], f"Merge da documentação {doc['branch']} (AutoDoc)")
        except git_ops.ErroGit as e:
            impedimento(chave, f"{e} A branch foi preservada.", acao="aprovar")
            return
        _atualizar(chave, integracao=feito)
        _registrar(chave, "git", f"merge na main ({feito['merge'][:7]})")

    if not feito.get("push"):
        try:
            feito["push"] = git_ops.push_main()
        except git_ops.ErroGit as e:
            impedimento(chave, f"Falha no push da main: {e}. A branch foi preservada.", acao="aprovar")
            return
        _atualizar(chave, integracao=feito)
        _registrar(chave, "git", feito["push"])

    if not feito.get("limpeza"):
        if pasta and pasta.exists():
            git_ops.remover_worktree(pasta)
        notas = git_ops.excluir_branch(doc["branch"])
        feito["limpeza"] = True
        _atualizar(chave, integracao=feito, worktree=None, arquivo_main=doc["arquivo_trabalho"])
        _registrar(chave, "git", "worktree removido; " + "; ".join(notas))

    _status(chave, estado.AGUARDANDO_CRM, "documentação integrada na main")


def registrar_crm(chave: str, numero: str) -> None:
    numero = numero.strip()
    if not re.fullmatch(r"\d{3,10}", numero) or not numero.strip("0"):
        raise ErroFluxo("Informe só o número do chamado (dígitos).")
    doc = _doc(chave)
    if doc["status"] not in (estado.AGUARDANDO_CRM, estado.IMPEDIMENTO):
        raise ErroFluxo(f"Status atual não permite registrar o chamado: {doc['status']}.")
    if doc.get("ext") != "docx":
        raise ErroFluxo("Só arquivos .docx podem ter o chamado registrado.")
    # Documento aprovado fora do AutoDoc (ex.: os de Cadastros): o arquivo _aprovado precisa estar na main
    atual_rel = doc.get("arquivo_main") or doc["caminho_rel"]
    if not doc.get("gerenciado"):
        if not doc["arquivo"].endswith(f"_aprovado.{doc['ext']}"):
            raise ErroFluxo("O documento não está aprovado (sufixo _aprovado).")
        if word.aberto(doc["caminho_principal"]):
            raise ErroFluxo("O documento está aberto no Word. Feche-o e tente de novo.")
        git_ops.atualizar_main()
        if not git_ops.existe_no_ref(config.MAIN, atual_rel):
            raise ErroFluxo(f"O documento não está na main ({atual_rel}). Leve a pasta auto-doc para a main antes de "
                            "registrar o chamado.")
        _atualizar(chave, gerenciado=True, arquivo_main=atual_rel)
    _status(chave, estado.EM_REGISTRO_CRM, f"chamado {numero}")
    novo_nome = inventario.nome_final(_info(doc), numero)
    novo_rel = f"{_pasta_rel(doc)}/{novo_nome}"
    with git_ops.PastaMain() as pasta:
        if word.aberto(pasta / atual_rel):
            raise ErroFluxo("O documento está aberto no Word. Feche-o e tente de novo.")
        git_ops.git("mv", atual_rel, novo_rel, cwd=pasta)
        git_ops.git("commit", "-m", f"{doc['nome'].replace('_', ' ')}: chamado {numero} registrado no CRM "
                    f"(AutoDoc)\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>", cwd=pasta)
    nota = git_ops.push_main()
    with estado.alterar() as dados:
        d = dados["documentos"][chave]
        d.update(chamado=numero, arquivo=novo_nome, arquivo_main=novo_rel)
        estado.registrar(dados, chave, "crm", f"Chamado {numero}: {novo_nome}; {nota}")
        estado.mudar_status(dados, chave, estado.CONCLUIDO, f"chamado {numero}")


# ----- Execução de tarefas da fila -----

ACOES = {
    "iniciar": lambda ch, p: iniciar(ch),
    "aplicar_decisoes": lambda ch, p: aplicar_decisoes(ch),
    "comentarios_fontenelli": lambda ch, p: comentarios_fontenelli(ch),
    "aprovar": lambda ch, p: aprovar(ch),
    "registrar_crm": lambda ch, p: registrar_crm(ch, p["numero"]),
    "retomar": lambda ch, p: retomar(ch),
}


def retomar(chave: str) -> None:
    acao = _doc(chave).get("acao_para_retomar") or ""
    if acao == "aprovar":
        aprovar(chave)
    elif acao.startswith("revisar:"):
        revisar(chave, acao.split(":", 1)[1])
    elif acao.startswith("claudinho:"):
        tipo = acao.split(":", 1)[1]
        if tipo == "aplicar_decisoes":
            aplicar_decisoes(chave)
        elif tipo == "correcao_fontenelli":
            comentarios_fontenelli(chave)
        else:
            revisar(chave, "validacao_correcoes")
    elif acao == "iniciar":
        iniciar(chave)
    else:
        raise ErroFluxo("Não há ação para retomar.")


def executar(tarefa: dict) -> None:
    chave = tarefa["chave"]
    try:
        _atualizar(chave, acao_para_retomar=None)
        ACOES[tarefa["acao"]](chave, tarefa.get("params", {}))
    except Exception as e:  # noqa: BLE001 — qualquer falha vira impedimento visível na interface
        doc = _doc(chave)
        if doc["status"] != estado.IMPEDIMENTO:
            acao = tarefa["acao"] if tarefa["acao"] != "retomar" else doc.get("acao_para_retomar")
            if not doc.get("gerenciado"):
                # Nada foi criado: o documento volta ao status de antes, com o aviso
                with estado.alterar() as dados:
                    estado.registrar(dados, chave, "erro", str(e))
                    dados["documentos"][chave]["aviso"] = str(e)
                return
            impedimento(chave, str(e), acao=acao)
        raise
