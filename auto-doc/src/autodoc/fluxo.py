"""Fluxo das documentações no AutoDoc, em passos. Cada passo é uma tarefa na fila de um responsável:

  Claudinho (fila "claudinho"): editar — elaboração, correções, aplicação de decisões, implementação do protótipo
  Gepeto    (fila "gepeto"):    revisar — revisão inicial, validações, teste do protótipo, revalidação
  AutoDoc   (fila "autodoc"):   publicar (Git) e registrar_crm

Cada agente faz um documento por vez; os dois trabalham ao mesmo tempo em documentos diferentes; nunca dois passos
do mesmo documento ao mesmo tempo. Ao terminar, o passo põe o próximo na fila certa:

  Adicionar à fila ─► editar (elaboração) ou revisar (revisão inicial)
  revisar ─┬─ sem pendências relevantes ─► Aguardando aprovação (Fontenelli)
           ├─ correções ─► editar (rodada 1..limite) ─► revisar ... ─► após o limite: Aguardando aprovação com pendências
           ├─ decisão de produto / protótipo ─► Decisões pendentes (Fontenelli)
           └─ impedimento técnico ─► Impedimento
  Decisões: Autorizar · Rejeitar · Solicitar ajustes ─► protótipo (implementar ─► testar ─► aprovar) ─► aplicar ─► revisar
  Fontenelli: Enviar correções (prioridade; rodadas zeradas) · Aprovar ─► publicar ─► Aguardando CRM ─► Registrar chamado
"""
from __future__ import annotations

import re
import shutil
from pathlib import Path

from . import agentes, config, configuracoes, estado, git_ops, inventario, word


class ErroFluxo(RuntimeError):
    pass


class Adiar(RuntimeError):
    """O passo não pode rodar agora (ex.: Word aberto, outra alteração do protótipo em andamento); volta à fila."""


ETAPAS_GEPETO = {
    "revisao_inicial": "Revisão inicial", "validacao_correcoes": "Validação das correções",
    "validacao_decisoes": "Validação das decisões", "teste_prototipo": "Teste do protótipo",
    "ajuste_decisao": "Ajuste das solicitações", "revalidacao_main": "Revalidação após mudança na main",
}
ETAPAS_CLAUDINHO = {
    "elaboracao": "Elaboração", "correcao_gepeto": "Correção", "correcao_fontenelli": "Correções da Fontenelli",
    "aplicar_decisoes": "Aplicação das decisões", "implementar_prototipo": "Implementação do protótipo",
    "ajuste_decisao": "Ajuste das solicitações",
}
ARQUIVOS_PROTOTIPO = ("index.html", "js/", "css/", "img/", "icone/")


# ----- Apoio -----

def _doc(chave: str) -> dict:
    return estado.carregar()["documentos"][chave]


def _info(doc: dict) -> dict:
    return {"prefixo": doc["prefixo"], "id": doc["id"], "nome": doc["nome"], "ext": doc["ext"]}


def _pasta_rel(doc: dict) -> str:
    return f"{config.DOCUMENTACAO_REL}/{doc['grupo']}".rstrip("/")


def caminho_trabalho(doc: dict) -> Path:
    """O único Word de trabalho da documentação: no worktree, depois de preparada; antes, o da pasta principal."""
    if doc.get("worktree") and doc.get("arquivo_trabalho"):
        return Path(doc["worktree"]) / doc["arquivo_trabalho"]
    return Path(doc["caminho_principal"])


def em_execucao(dados: dict, chave: str) -> bool:
    return any(t["chave"] == chave and t["situacao"] == "executando" for t in dados["fila"])


def _status(chave: str, status: str, detalhe: str = "", etapa: str | None = None) -> None:
    with estado.alterar() as dados:
        estado.mudar_status(dados, chave, status, detalhe, etapa)


def _registrar(chave: str, evento: str, detalhe: str = "", **extra) -> None:
    with estado.alterar() as dados:
        estado.registrar(dados, chave, evento, detalhe, **extra)


def _atualizar(chave: str, **campos) -> None:
    with estado.alterar() as dados:
        dados["documentos"][chave].update(campos)


def _proximo(chave: str, acao: str, status: str, etapa: str, prioridade: int = 0, **params) -> None:
    """Muda o status e põe o próximo passo na fila do responsável."""
    with estado.alterar() as dados:
        estado.mudar_status(dados, chave, status, etapa=etapa)
        estado.enfileirar(dados, chave, acao, prioridade=prioridade, **params)


def impedimento(chave: str, mensagem: str, acao: dict | None = None) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        estado.mudar_status(dados, chave, estado.IMPEDIMENTO, mensagem)
        doc["impedimento"] = mensagem
        if acao:
            doc["acao_para_retomar"] = acao


def _garantir_fechado(doc: dict) -> None:
    arq = caminho_trabalho(doc)
    if word.aberto(arq):
        raise Adiar(f"O documento está aberto no Word ({arq.name}). O AutoDoc aguarda o arquivo ser fechado.")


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
        doc.setdefault("resultados", []).append({"quando": estado.agora(), "agente": agente, "tipo": tipo,
                                                 "rodada": doc.get("rodada", 0), **res})
        estado.registrar(dados, chave, agente, f"{tipo}: {res['resultado']} — {res['resumo'][:300]}")


def _log(chave: str, agente: str, tipo: str) -> Path:
    nome = re.sub(r"[^A-Za-z0-9_-]+", "_", chave)
    return config.logs() / f"{nome}-{agente}-{tipo}-{estado.agora().replace(':', '')}.log"


def _conversas_abertas(chave: str) -> list[dict]:
    """Conversas não resolvidas do Word (comentário e respostas), no formato passado aos agentes."""
    doc = _doc(chave)
    return [{"id": c["id"], "autor": c["autor"], "texto": c["texto"], "trecho": c["trecho"][:200],
             "respostas": [{"id": r["id"], "autor": r["autor"], "texto": r["texto"]} for r in c["respostas"]]}
            for c in word.conversas(caminho_trabalho(doc), so_abertas=True)]


def _novos_da_fontenelli(chave: str) -> list[dict]:
    """Comentários e respostas da Fontenelli ainda não enviados ao Claudinho."""
    doc = _doc(chave)
    vistos = set(doc.get("comentarios_tratados", []))
    return [c for c in word.listar(caminho_trabalho(doc)) if c["humano"] and c["id"] not in vistos]


def _marcar_tratados(chave: str, ids: list[int]) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        doc["comentarios_tratados"] = sorted(set(doc.get("comentarios_tratados", [])) | set(ids))


def atualizar_conversas(chave: str) -> None:
    """Quantas conversas do Word estão abertas (e quantas esperam a opinião da Fontenelli)."""
    doc = _doc(chave)
    arq = caminho_trabalho(doc)
    if arq.suffix.lower() != ".docx" or not arq.exists():
        return
    abertas = word.conversas(arq, so_abertas=True)
    para_ela = sum(1 for c in abertas if c["humano"] or any("para a fontenelli" in (m["texto"] or "").lower()
                                                            for m in [c] + c["respostas"]))
    _atualizar(chave, conversas_abertas=len(abertas), conversas_fontenelli=para_ela)


def _abrir_solicitacoes(chave: str, itens: list[dict], solicitante: str, correcoes: list[str] | None = None) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        if correcoes:
            doc["correcoes_pendentes"] = list(correcoes)
        for item in itens:
            estado.nova_solicitacao(dados, chave, item, solicitante)
        estado.mudar_status(dados, chave, estado.AGUARDANDO_DECISAO, f"{len(itens)} solicitação(ões) de decisão",
                            etapa="Decisão pendente")


def _decisoes_produto(dados: dict) -> list[dict]:
    return [{"funcionalidade": d["funcionalidade"], "decisao": d["decisao"], "comentario": d.get("comentario", ""),
             "documento": d["chave"]} for d in dados.get("decisoes_produto", [])]


def _decisoes_do_documento(dados: dict, chave: str) -> list[dict]:
    return [{"id": s["id"], "tipo": s["tipo"], "funcionalidade": s["funcionalidade"], "problema": s["problema"],
             "proposta": s["proposta"], "decisao": s["situacao"], "comentario_fontenelli": s["comentario_fontenelli"]}
            for s in dados["solicitacoes"] if s["chave"] == chave and s["situacao"] != "pendente"]


def _ctx(chave: str, tipo: str, **extra) -> dict:
    dados = estado.carregar()
    doc = dados["documentos"][chave]
    versao = git_ops.git("rev-parse", "--short", "HEAD", cwd=doc["worktree"]).stdout.strip()
    return {"tipo": tipo, "documento": doc["arquivo_trabalho"], "branch": doc["branch"], "versao": versao,
            "rodada": doc.get("rodada", 0), "limite": configuracoes.limite_rodadas(),
            "decisoes_produto": _decisoes_produto(dados), **extra}


# ----- Preparação: branch e worktree (no primeiro passo) -----

def preparar(chave: str) -> None:
    doc = _doc(chave)
    if doc.get("gerenciado") and (doc.get("integracao") or {}).get("limpeza"):
        return  # já publicado
    if doc.get("gerenciado") and doc.get("worktree") and Path(doc["worktree"]).exists():
        return
    if word.aberto(doc["caminho_principal"]):
        raise Adiar("O documento está aberto no Word. O AutoDoc aguarda o arquivo ser fechado.")
    with git_ops.TRAVA:
        nota = git_ops.atualizar_main()
        if not git_ops.existe_no_ref(config.MAIN, doc["caminho_rel"]):
            raise ErroFluxo(f"O documento não está na main ({doc['caminho_rel']}).")
        if not git_ops.existe_no_ref(config.MAIN, f"{config.INSTRUCOES_REL}/manual_revisao.md"):
            raise ErroFluxo("Os manuais de auto-doc/instrucoes não estão na main.")
        branch = inventario.nome_branch(_info(doc))
        pasta = config.worktrees() / branch.split("/", 1)[1]
        git_ops.criar_worktree(branch, pasta)
        base = git_ops.git("rev-parse", "--short", config.MAIN).stdout.strip()
    # O Word da pasta de trabalho (com comentários ainda não publicados) passa a ser o único arquivo de trabalho
    principal = Path(doc["caminho_principal"])
    destino = pasta / doc["caminho_rel"]
    if principal.exists() and principal.read_bytes() != destino.read_bytes():
        shutil.copy2(principal, destino)
    with estado.alterar() as dados:
        d = dados["documentos"][chave]
        d.update(gerenciado=True, branch=branch, worktree=str(pasta), arquivo_trabalho=d["caminho_rel"], base=base,
                 rodada=d.get("rodada", 0), comentarios_tratados=d.get("comentarios_tratados", []), integracao={})
        estado.registrar(dados, chave, "git", f"{nota} Branch {branch} e worktree criados a partir da main ({base}).")


# ----- Ações da Fontenelli (interface) -----

def adicionar_a_fila(chave: str, prioridade: int = 0) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        if estado.tarefa_pendente_do_documento(dados, chave):
            raise ErroFluxo("A documentação já está na fila.")
        if not inventario.habilitado(chave, doc):
            raise ErroFluxo("Documentação não habilitada para processamento.")
        if doc["status"] not in (estado.AGUARDANDO_EDICAO, estado.AGUARDANDO_REVISAO):
            raise ErroFluxo(f"O status atual não permite pôr na fila: {estado.status_exibido(doc)}.")
        proximo = doc.pop("proximo", None) or (
            {"acao": "editar", "params": {"tipo": "elaboracao"}} if doc["status"] == estado.AGUARDANDO_EDICAO
            else {"acao": "revisar", "params": {"tipo": "revisao_inicial"}})
        doc.pop("aviso", None)
        etapas = ETAPAS_CLAUDINHO if proximo["acao"] == "editar" else ETAPAS_GEPETO
        doc["etapa"] = etapas.get(proximo["params"].get("tipo"), "")
        estado.enfileirar(dados, chave, proximo["acao"], prioridade=prioridade, **proximo["params"])


def retirar_da_fila(chave: str) -> None:
    with estado.alterar() as dados:
        t = next((t for t in dados["fila"] if t["chave"] == chave and t["situacao"] == "pendente"), None)
        if not t:
            raise ErroFluxo("A documentação não está na fila (ou já está em execução).")
        t["situacao"] = "retirada"
        t["terminada_em"] = estado.agora()
        dados["documentos"][chave]["proximo"] = {"acao": t["acao"], "params": t["params"]}
        estado.registrar(dados, chave, "fila", f"{t['acao']} retirada da fila")


def priorizar(chave: str, prioridade: int = 1) -> None:
    with estado.alterar() as dados:
        t = next((t for t in dados["fila"] if t["chave"] == chave and t["situacao"] == "pendente"), None)
        if not t:
            raise ErroFluxo("A documentação não está na fila.")
        t["prioridade"] = prioridade
        estado.registrar(dados, chave, "fila", "prioridade " + ("alta" if prioridade else "normal"))


def enviar_correcoes(chave: str) -> int:
    """Fontenelli comentou no Word e fechou o arquivo: os comentários novos vão ao Claudinho, com prioridade."""
    doc = _doc(chave)
    if doc["status"] != estado.AGUARDANDO_APROVACAO:
        raise ErroFluxo("Só documentos em Aguardando aprovação.")
    if word.aberto(caminho_trabalho(doc)):
        raise ErroFluxo("Feche o documento no Word antes de enviar as correções.")
    novos = _novos_da_fontenelli(chave)
    if not novos:
        raise ErroFluxo("Nenhum comentário novo seu no Word. Comente no documento, salve, feche e tente de novo.")
    with estado.alterar() as dados:
        d = dados["documentos"][chave]
        d["rodada"] = 0
        d["pendencias_abertas"] = []
        d["ciclos_fontenelli"] = d.get("ciclos_fontenelli", 0) + 1
        estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO, f"{len(novos)} comentário(s) da Fontenelli",
                            etapa="Correções da Fontenelli")
        estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="correcao_fontenelli")
    return len(novos)


def aprovar(chave: str) -> None:
    doc = _doc(chave)
    if doc["status"] != estado.AGUARDANDO_APROVACAO:
        raise ErroFluxo("Só documentos em Aguardando aprovação.")
    if word.aberto(caminho_trabalho(doc)):
        raise ErroFluxo("Feche o documento no Word antes de aprovar.")
    with estado.alterar() as dados:
        if estado.solicitacoes_do_documento(dados, chave, "pendente"):
            raise ErroFluxo("Há decisões pendentes nesta documentação.")
        dados["documentos"][chave]["aprovado_em"] = estado.agora()
        estado.registrar(dados, chave, "aprovacao", "Aprovado pela Fontenelli")
        estado.mudar_status(dados, chave, estado.PUBLICANDO, etapa="Publicação no Git")
        estado.enfileirar(dados, chave, "publicar", prioridade=1)


def registrar_chamado(chave: str, numero: str) -> None:
    numero = numero.strip()
    if not re.fullmatch(r"\d{3,10}", numero) or not numero.strip("0"):
        raise ErroFluxo("Informe só o número do chamado (dígitos).")
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        if doc["status"] not in (estado.AGUARDANDO_CRM, estado.IMPEDIMENTO):
            raise ErroFluxo("Só documentos em Aguardando CRM.")
        if estado.tarefa_pendente_do_documento(dados, chave):
            raise ErroFluxo("Já existe uma tarefa na fila para esta documentação.")
        doc.pop("aviso", None)
        estado.enfileirar(dados, chave, "registrar_crm", numero=numero)


def retomar(chave: str) -> None:
    with estado.alterar() as dados:
        doc = dados["documentos"][chave]
        acao = doc.get("acao_para_retomar")
        if not acao:
            raise ErroFluxo("Não há etapa para retomar.")
        doc["acao_para_retomar"] = None
        novo = {"editar": estado.AGUARDANDO_EDICAO, "revisar": estado.AGUARDANDO_REVISAO,
                "publicar": estado.PUBLICANDO, "registrar_crm": estado.AGUARDANDO_CRM}.get(acao["acao"], doc["status"])
        estado.mudar_status(dados, chave, novo, "retomada")
        estado.enfileirar(dados, chave, acao["acao"], prioridade=1, **acao.get("params", {}))


# ----- Decisões da Fontenelli -----

def decidir(chave: str, solicitacao: str, decisao: str, comentario: str = "") -> None:
    """decisao: "autorizar", "rejeitar" ou "ajustes". Depois da última decisão do documento, o fluxo segue sozinho."""
    if decisao not in ("autorizar", "rejeitar", "ajustes"):
        raise ErroFluxo("Decisão inválida.")
    if decisao == "ajustes" and not comentario.strip():
        raise ErroFluxo("Escreva no comentário o ajuste que você quer.")
    with estado.alterar() as dados:
        sol = next(s for s in dados["solicitacoes"] if s["id"] == solicitacao)
        if sol["situacao"] != "pendente":
            raise ErroFluxo("Solicitação já decidida.")
        sol["situacao"] = {"autorizar": "autorizada", "rejeitar": "rejeitada", "ajustes": "ajustes"}[decisao]
        sol["comentario_fontenelli"] = comentario.strip()
        sol["decidida_em"] = estado.agora()
        estado.registrar(dados, chave, "decisao", f"{sol['situacao']}: {sol['problema'][:120]}",
                         solicitacao=solicitacao)
        if sol["tipo"] == "decisao" and sol["situacao"] == "autorizada":
            dados["decisoes_produto"].append({"id": sol["id"], "chave": chave, "funcionalidade": sol["funcionalidade"],
                                              "decisao": sol["proposta"], "comentario": sol["comentario_fontenelli"],
                                              "quando": sol["decidida_em"]})
        if not estado.solicitacoes_do_documento(dados, chave, "pendente"):
            _resolver(dados, chave)


def _resolver(dados: dict, chave: str) -> None:
    """Todas as decisões do documento tomadas: põe na fila o passo seguinte."""
    sols = estado.solicitacoes_do_documento(dados, chave)
    ajustes = [s for s in sols if s["situacao"] == "ajustes"]
    if ajustes:
        por_agente = {s["solicitante"] for s in ajustes}
        for s in ajustes:
            s["situacao"] = "ajuste_enviado"
        if "gepeto" in por_agente or "autodoc" in por_agente:
            estado.mudar_status(dados, chave, estado.AGUARDANDO_REVISAO, etapa="Ajuste das solicitações")
            estado.enfileirar(dados, chave, "revisar", prioridade=1, tipo="ajuste_decisao")
        else:
            estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO, etapa="Ajuste das solicitações")
            estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="ajuste_decisao")
        return
    publicacao = [s for s in sols if s["tipo"] == "publicacao" and not s.get("aplicada")]
    if publicacao:
        for s in publicacao:
            s["aplicada"] = True
        if publicacao[-1]["situacao"] == "autorizada":
            estado.mudar_status(dados, chave, estado.PUBLICANDO, etapa="Publicação no Git")
            estado.enfileirar(dados, chave, "publicar", prioridade=1, forcar=True)
        else:
            estado.mudar_status(dados, chave, estado.AGUARDANDO_REVISAO, etapa=ETAPAS_GEPETO["revalidacao_main"])
            estado.enfileirar(dados, chave, "revisar", prioridade=1, tipo="revalidacao_main")
        return
    novas_prototipo = [s for s in sols if s["tipo"] == "prototipo" and s["situacao"] == "autorizada"
                       and not s.get("alteracao")]
    if novas_prototipo:
        for s in novas_prototipo:
            alt = {"id": estado.novo_id(), "chave": chave, "solicitacao": s["id"],
                   "funcionalidade": s["funcionalidade"], "proposta": s["proposta"], "problema": s["problema"],
                   "comentario_fontenelli": s["comentario_fontenelli"], "estado": "em_implementacao", "arquivos": [],
                   "comentarios": [], "rodada": 0, "historico": [{"quando": estado.agora(), "evento": "autorizada"}]}
            dados["alteracoes_prototipo"].append(alt)
            s["alteracao"] = alt["id"]
        estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO, etapa=ETAPAS_CLAUDINHO["implementar_prototipo"])
        estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="implementar_prototipo")
        return
    estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO, etapa=ETAPAS_CLAUDINHO["aplicar_decisoes"])
    estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="aplicar_decisoes")


def aprovar_prototipo(alteracao: str, aprovar_: bool, comentario: str = "") -> None:
    """Fontenelli aprova a alteração do protótipo testada pelo Gepeto, ou pede ajustes (volta ao Claudinho)."""
    with estado.alterar() as dados:
        alt = next(a for a in dados["alteracoes_prototipo"] if a["id"] == alteracao)
        if alt["estado"] != "aguardando_aprovacao":
            raise ErroFluxo("A alteração não está aguardando aprovação.")
        chave = alt["chave"]
        if aprovar_:
            alt["estado"] = "aprovada"
            alt["historico"].append({"quando": estado.agora(), "evento": "aprovada", "comentario": comentario})
            estado.registrar(dados, chave, "prototipo", f"Alteração aprovada: {alt['funcionalidade']}")
            if not estado.alteracoes_do_documento(dados, chave, estado.PROTOTIPO_ATIVO):
                estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO,
                                    etapa=ETAPAS_CLAUDINHO["aplicar_decisoes"])
                estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="aplicar_decisoes")
        else:
            if not comentario.strip():
                raise ErroFluxo("Escreva no comentário o ajuste que você quer.")
            alt["estado"] = "em_implementacao"
            alt["comentarios"].append(comentario.strip())
            alt["historico"].append({"quando": estado.agora(), "evento": "ajustes solicitados",
                                     "comentario": comentario})
            estado.mudar_status(dados, chave, estado.AGUARDANDO_EDICAO, etapa=ETAPAS_CLAUDINHO["implementar_prototipo"])
            estado.enfileirar(dados, chave, "editar", prioridade=1, tipo="implementar_prototipo")


# ----- Passos dos agentes -----

def _etapa_claudinho(doc: dict, tipo: str) -> str:
    if tipo == "correcao_gepeto":
        return f"Correção {doc.get('rodada', 1)} de {configuracoes.limite_rodadas()}"
    return ETAPAS_CLAUDINHO.get(tipo, tipo)


def editar(chave: str, tipo: str, ao_progresso=None) -> None:
    preparar(chave)
    doc = _doc(chave)
    _garantir_fechado(doc)
    dados = estado.carregar()
    comentarios, decisoes, alteracoes = [], [], []
    if tipo == "implementar_prototipo":
        # Uma alteração do protótipo por vez: espera só a que já começou (sendo feita pelo Claudinho, em teste ou
        # aguardando a Fontenelli). As que ainda não começaram não seguram as outras (senão uma espera a outra
        # para sempre).
        def comecou(a: dict) -> bool:
            if a["estado"] in ("em_teste", "aguardando_aprovacao"):
                return True
            outro = dados["documentos"].get(a["chave"], {})
            return a["estado"] == "em_implementacao" and outro.get("status") == estado.EDITANDO                 and outro.get("etapa") == ETAPAS_CLAUDINHO["implementar_prototipo"]
        outras = [a for a in dados["alteracoes_prototipo"] if a["chave"] != chave and comecou(a)]
        if outras:
            raise Adiar("Outra alteração do protótipo está em andamento; esta aguarda para não haver conflito.")
        alteracoes = [{"id": a["id"], "funcionalidade": a["funcionalidade"], "proposta": a["proposta"],
                       "problema": a["problema"], "comentario_fontenelli": a["comentario_fontenelli"],
                       "ajustes_pedidos": a["comentarios"]}
                      for a in estado.alteracoes_do_documento(dados, chave, {"em_implementacao"})]
    elif tipo in ("correcao_gepeto", "correcao_fontenelli"):
        comentarios = _conversas_abertas(chave)
    elif tipo == "aplicar_decisoes":
        comentarios = _conversas_abertas(chave)
        decisoes = _decisoes_do_documento(dados, chave)
        alteracoes = [{"funcionalidade": a["funcionalidade"], "proposta": a["proposta"], "estado": "aprovada"}
                      for a in estado.alteracoes_do_documento(dados, chave, {"aprovada"})]
    elif tipo == "ajuste_decisao":
        decisoes = [d for d in _decisoes_do_documento(dados, chave) if d["decisao"] == "ajuste_enviado"]
    novos_dela = [c["id"] for c in _novos_da_fontenelli(chave)] if tipo == "correcao_fontenelli" else []
    correcoes = doc.get("correcoes_pendentes", []) if tipo in ("correcao_gepeto", "correcao_fontenelli",
                                                               "aplicar_decisoes") else []
    lista = comentarios + [{"correcao_necessaria": c} for c in correcoes]
    with estado.alterar() as d:
        estado.mudar_status(d, chave, estado.EDITANDO, tipo, etapa=_etapa_claudinho(d["documentos"][chave], tipo))
    ctx = _ctx(chave, tipo, comentarios=lista, decisoes=decisoes, alteracoes=alteracoes)
    res = agentes.claudinho(ctx, Path(doc["worktree"]), _log(chave, "claudinho", tipo), ao_progresso)
    _guardar_resultado(chave, "Claudinho", tipo, res)

    # Os arquivos de alterações já autorizadas deste documento continuam sem commit no worktree (só vão para a main
    # na aprovação): o Claudinho pode citá-los de novo em etapas seguintes sem que isso seja alteração nova.
    autorizados = set(_doc(chave).get("arquivos_prototipo", []))
    fora = sorted(set(res["arquivos_prototipo_alterados"]) - autorizados)
    if fora and tipo != "implementar_prototipo":
        impedimento(chave, "O Claudinho alterou o protótipo fora de uma alteração autorizada: "
                    + ", ".join(fora) + ". Nada foi publicado.")
        return
    if res["resultado"] == "impedimento":
        impedimento(chave, "Claudinho: " + (res["resumo"] or "impedimento"),
                    acao={"acao": "editar", "params": {"tipo": tipo}})
        return
    if res["decisoes_pendentes"]:
        _abrir_solicitacoes(chave, res["decisoes_pendentes"], "claudinho")
        return

    atualizar_conversas(chave)
    if tipo in ("correcao_gepeto", "correcao_fontenelli", "aplicar_decisoes"):
        _marcar_tratados(chave, novos_dela)
        _atualizar(chave, correcoes_pendentes=[])
    if tipo == "aplicar_decisoes":
        with estado.alterar() as d:
            for s in d["solicitacoes"]:
                if s["chave"] == chave and s["situacao"] != "pendente":
                    s["aplicada"] = True
    if tipo == "ajuste_decisao":
        with estado.alterar() as d:
            for s in estado.solicitacoes_do_documento(d, chave, "ajuste_enviado"):
                s["situacao"] = "rejeitada"
            _resolver(d, chave)
        return
    if tipo == "implementar_prototipo":
        with estado.alterar() as d:
            for a in estado.alteracoes_do_documento(d, chave, {"em_implementacao"}):
                a["estado"] = "em_teste"
                a["arquivos"] = sorted(set(a["arquivos"]) | set(res["arquivos_prototipo_alterados"]))
                a["historico"].append({"quando": estado.agora(), "evento": "implementada"})
            dd = d["documentos"][chave]
            dd["arquivos_prototipo"] = sorted(set(dd.get("arquivos_prototipo", []))
                                              | set(res["arquivos_prototipo_alterados"]))
        _proximo(chave, "revisar", estado.AGUARDANDO_REVISAO, ETAPAS_GEPETO["teste_prototipo"], prioridade=1,
                 tipo="teste_prototipo")
        return
    seguinte = {"elaboracao": "revisao_inicial", "aplicar_decisoes": "validacao_decisoes"}.get(
        tipo, "validacao_correcoes")
    _proximo(chave, "revisar", estado.AGUARDANDO_REVISAO, ETAPAS_GEPETO[seguinte],
             prioridade=1 if tipo == "correcao_fontenelli" else 0, tipo=seguinte)


def revisar(chave: str, tipo: str, arquivos_main: list[str] | None = None, ao_progresso=None) -> None:
    preparar(chave)
    if tipo != "teste_prototipo":
        _renomear_etapa(chave, "revisar_gepeto")
    doc = _doc(chave)
    _garantir_fechado(doc)
    dados = estado.carregar()
    alteracoes = []
    if tipo == "teste_prototipo":
        alteracoes = [{"id": a["id"], "funcionalidade": a["funcionalidade"], "proposta": a["proposta"],
                       "arquivos": a["arquivos"]} for a in estado.alteracoes_do_documento(dados, chave, {"em_teste"})]
    decisoes = _decisoes_do_documento(dados, chave)
    if tipo == "ajuste_decisao":
        decisoes = [d for d in decisoes if d["decisao"] == "ajuste_enviado"]
    if tipo == "revalidacao_main" and not arquivos_main:
        arquivos_main = git_ops.arquivos_mudados_na_main(doc.get("base") or config.MAIN)
    with estado.alterar() as d:
        estado.mudar_status(d, chave, estado.REVISANDO, tipo, etapa=ETAPAS_GEPETO.get(tipo, tipo))
    ctx = _ctx(chave, tipo, comentarios=_conversas_abertas(chave), decisoes=decisoes, alteracoes=alteracoes,
               arquivos_main=arquivos_main or [])
    res = agentes.gepeto(ctx, Path(doc["worktree"]), _log(chave, "gepeto", tipo), ao_progresso)
    _guardar_resultado(chave, "Gepeto", tipo, res)
    atualizar_conversas(chave)
    limite = configuracoes.limite_rodadas()

    if res["resultado"] == "revisao_incompleta":
        impedimento(chave, "Revisão incompleta: " + (res["resumo"] or "impedimento técnico do Gepeto"),
                    acao={"acao": "revisar", "params": {"tipo": tipo}})
        return
    if tipo == "ajuste_decisao":
        with estado.alterar() as d:
            for s in estado.solicitacoes_do_documento(d, chave, "ajuste_enviado"):
                s["situacao"] = "reformulada"
            if not res["decisoes_pendentes"]:
                _resolver(d, chave)
        if res["decisoes_pendentes"]:
            _abrir_solicitacoes(chave, res["decisoes_pendentes"], "gepeto")
        return
    if res["decisoes_pendentes"]:
        _abrir_solicitacoes(chave, res["decisoes_pendentes"], "gepeto", res["correcoes_necessarias"])
        return

    if tipo == "teste_prototipo":
        with estado.alterar() as d:
            alts = estado.alteracoes_do_documento(d, chave, {"em_teste"})
            if res["resultado"] == "correcao_necessaria" and all(a["rodada"] < limite for a in alts):
                for a in alts:
                    a["estado"] = "em_implementacao"
                    a["rodada"] += 1
                    a["comentarios"].extend(res["correcoes_necessarias"])
                    a["historico"].append({"quando": estado.agora(), "evento": "correção pedida pelo Gepeto"})
                estado.mudar_status(d, chave, estado.AGUARDANDO_EDICAO,
                                    etapa=ETAPAS_CLAUDINHO["implementar_prototipo"])
                estado.enfileirar(d, chave, "editar", prioridade=1, tipo="implementar_prototipo")
            else:
                for a in alts:
                    a["estado"] = "aguardando_aprovacao"
                    a["pendencias"] = res["correcoes_necessarias"]
                    a["historico"].append({"quando": estado.agora(), "evento": "testada pelo Gepeto"})
                estado.mudar_status(d, chave, estado.AGUARDANDO_DECISAO, etapa="Aprovação do protótipo")
        return

    if res["resultado"] == "consulta_fontenelli":
        _para_aprovacao(chave, "Questões documentais para a Fontenelli, abertas no Word.",
                        etapa="Comentários para a Fontenelli")
        return
    if res["resultado"] == "aprovado_tecnicamente":
        if tipo == "revalidacao_main":
            with estado.alterar() as d:
                d["documentos"][chave]["base"] = git_ops.git("rev-parse", "--short", config.MAIN).stdout.strip()
                estado.mudar_status(d, chave, estado.PUBLICANDO, etapa="Publicação no Git")
                estado.enfileirar(d, chave, "publicar", prioridade=1, forcar=True)
            return
        _para_aprovacao(chave, "Sem pendências relevantes do Gepeto.")
        return
    # correcao_necessaria
    doc = _doc(chave)
    if doc.get("rodada", 0) >= limite:
        _para_aprovacao(chave, f"Limite de {limite} rodadas automáticas atingido; pendências não resolvidas.",
                        pendencias=res["correcoes_necessarias"])
        return
    rodada = doc.get("rodada", 0) + 1
    with estado.alterar() as d:
        dd = d["documentos"][chave]
        dd["rodada"] = rodada
        dd["correcoes_pendentes"] = res["correcoes_necessarias"]
        estado.mudar_status(d, chave, estado.AGUARDANDO_EDICAO, etapa=f"Correção {rodada} de {limite}")
        estado.enfileirar(d, chave, "editar", tipo="correcao_gepeto")


def _para_aprovacao(chave: str, detalhe: str, pendencias: list[str] | None = None, etapa: str | None = None) -> None:
    _renomear_etapa(chave, "revisar_fontenelli")
    with estado.alterar() as d:
        dd = d["documentos"][chave]
        dd["rodada"] = 0
        dd["pendencias_abertas"] = pendencias or []
        estado.mudar_status(d, chave, estado.AGUARDANDO_APROVACAO, detalhe,
                            etapa=etapa or ("Pendências não resolvidas" if pendencias else "Aprovação"))


# ----- Publicação via Git e CRM -----

def publicar(chave: str, forcar: bool = False, ao_progresso=None) -> None:  # noqa: ARG001
    """Depois da aprovação: commit, conflitos, merge, push, limpeza e Aguardando CRM. Retomável: as etapas já
    feitas ficam em doc["integracao"]."""
    preparar(chave)  # documento aprovado sem ter passado pelos agentes: cria a branch e o worktree agora
    with git_ops.TRAVA:
        git_ops.atualizar_main()  # conferir as mudanças contra a main atualizada
    doc = _doc(chave)
    feito = dict(doc.get("integracao") or {})
    pasta = Path(doc["worktree"]) if doc.get("worktree") else None

    if not feito.get("commit") and not forcar:
        mudancas = git_ops.arquivos_mudados_na_main(doc.get("base") or config.MAIN)
        afetam = [f for f in mudancas if f == doc["caminho_rel"] or f.startswith(ARQUIVOS_PROTOTIPO)]
        if afetam:
            _abrir_solicitacoes(chave, [{
                "tipo": "publicacao", "funcionalidade": "Publicação",
                "problema": "A main mudou depois da revisão em arquivos que podem afetar o documento ou as "
                            "funcionalidades revisadas.",
                "evidencia": ", ".join(afetam[:15]) + (" …" if len(afetam) > 15 else ""),
                "proposta": "Publicar mesmo assim.",
                "alternativas": ["Rejeitar: o Gepeto revalida o documento com as mudanças da main antes de publicar."],
                "impacto": "O documento aprovado pode ficar desatualizado em relação à main.",
                "documentos": [doc["arquivo"]]}], "autodoc")
            return

    with git_ops.TRAVA:
        if not feito.get("commit"):
            _garantir_fechado(doc)
            antigo_rel = doc["arquivo_trabalho"]
            _renomear_etapa(chave, "aprovado")
            doc = _doc(chave)
            dados = estado.carregar()
            # Decisões de produto deste documento: registradas junto (contexto compartilhado em auto-doc/decisoes)
            decisoes = [d for d in dados.get("decisoes_produto", []) if d["chave"] == chave]
            arq_decisoes = None
            if decisoes:
                arq_decisoes = f"auto-doc/decisoes/produto/{doc['id']}_{doc['nome']}.md"
                destino = pasta / arq_decisoes
                destino.parent.mkdir(parents=True, exist_ok=True)
                linhas = [f"# Decisões de produto — {inventario.nome_legivel(doc['nome'])}", ""]
                for d in decisoes:
                    linhas.append(f"- **{d['funcionalidade']}** ({d['quando'][:10]}): {d['decisao']}"
                                  + (f" — {d['comentario']}" if d.get("comentario") else ""))
                destino.write_text("\n".join(linhas) + "\n", encoding="utf-8")
            permitidos = {antigo_rel, doc["arquivo_trabalho"], doc["caminho_rel"]} | \
                set(doc.get("arquivos_prototipo", [])) | ({arq_decisoes} if arq_decisoes else set())
            alterados = git_ops.alteracoes(pasta)
            fora = [p for p in alterados if p not in permitidos]
            if fora:
                _registrar(chave, "git", "Fora do commit (não são da documentação): " + ", ".join(fora[:20]))
            caminhos = sorted(p for p in permitidos if p in alterados)
            mensagem = (f"{inventario.nome_legivel(doc['nome'])}: documentação aprovada pela Fontenelli (AutoDoc)\n\n"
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
                impedimento(chave, "Conflito com a main em: " + ", ".join(conflitos) + ". A branch e o worktree "
                            "foram preservados.", acao={"acao": "publicar", "params": {"forcar": True}})
                return
            try:
                feito["merge"] = git_ops.merge_na_main(doc["branch"],
                                                       f"Merge da documentação {doc['branch']} (AutoDoc)")
            except git_ops.ErroGit as e:
                impedimento(chave, f"{e} A branch e o worktree foram preservados.",
                            acao={"acao": "publicar", "params": {"forcar": True}})
                return
            _atualizar(chave, integracao=feito)
            _registrar(chave, "git", f"merge na main ({feito['merge'][:7]})")

        if not feito.get("push"):
            try:
                feito["push"] = git_ops.push_main()
            except git_ops.ErroGit as e:
                impedimento(chave, f"Falha no push da main: {e}. A branch e o worktree foram preservados.",
                            acao={"acao": "publicar", "params": {"forcar": True}})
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

    _status(chave, estado.AGUARDANDO_CRM, "documentação publicada na main", etapa="")


def registrar_crm(chave: str, numero: str, ao_progresso=None) -> None:  # noqa: ARG001
    doc = _doc(chave)
    if doc.get("ext") != "docx":
        raise ErroFluxo("Só arquivos .docx podem ter o chamado registrado.")
    atual_rel = doc.get("arquivo_main") or doc["caminho_rel"]
    if not doc.get("gerenciado"):
        # Aprovado fora do AutoDoc (ex.: os de Cadastros): o arquivo _aprovado precisa estar na main
        if not doc["arquivo"].endswith(f"_aprovado.{doc['ext']}"):
            raise ErroFluxo("O documento não está aprovado (sufixo _aprovado).")
        if word.aberto(doc["caminho_principal"]):
            raise ErroFluxo("O documento está aberto no Word. Feche-o e tente de novo.")
        with git_ops.TRAVA:
            git_ops.atualizar_main()
        if not git_ops.existe_no_ref(config.MAIN, atual_rel):
            raise ErroFluxo(f"O documento não está na main ({atual_rel}).")
        _atualizar(chave, gerenciado=True, arquivo_main=atual_rel)
    _status(chave, estado.REGISTRANDO, f"chamado {numero}", etapa="Registro do chamado")
    novo_nome = inventario.nome_final(_info(doc), numero)
    novo_rel = f"{_pasta_rel(doc)}/{novo_nome}"
    with git_ops.TRAVA:
        with git_ops.PastaMain() as pasta:
            if word.aberto(pasta / atual_rel):
                raise ErroFluxo("O documento está aberto no Word. Feche-o e tente de novo.")
            git_ops.git("mv", atual_rel, novo_rel, cwd=pasta)
            git_ops.git("commit", "-m", f"{inventario.nome_legivel(doc['nome'])}: chamado {numero} registrado no "
                        "CRM (AutoDoc)\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>", cwd=pasta)
        nota = git_ops.push_main()
    with estado.alterar() as dados:
        d = dados["documentos"][chave]
        d.update(chamado=numero, arquivo=novo_nome, arquivo_main=novo_rel)
        estado.registrar(dados, chave, "crm", f"Chamado {numero}: {novo_nome}; {nota}")
        estado.mudar_status(dados, chave, estado.FINALIZADO, f"chamado {numero}", etapa="")


# ----- Execução de tarefas da fila -----

PASSOS = {"editar": editar, "revisar": revisar, "publicar": publicar, "registrar_crm": registrar_crm}


def executar(tarefa: dict, ao_progresso=None) -> None:
    chave, acao, params = tarefa["chave"], tarefa["acao"], dict(tarefa.get("params", {}))
    try:
        PASSOS[acao](chave, ao_progresso=ao_progresso, **params)
    except (Adiar, agentes.LimiteUso):
        raise  # o orquestrador devolve o passo à fila (no limite de uso, também pausa a fila do agente)
    except Exception as e:  # noqa: BLE001 — qualquer falha vira impedimento visível na interface
        doc = _doc(chave)
        if not doc.get("gerenciado"):
            # Nada foi criado: o documento continua como estava, com o aviso
            with estado.alterar() as dados:
                estado.registrar(dados, chave, "erro", str(e))
                d = dados["documentos"][chave]
                d["aviso"] = str(e)
                if acao in ("editar", "revisar"):
                    d["proximo"] = {"acao": acao, "params": params}
            raise
        if doc["status"] != estado.IMPEDIMENTO:
            impedimento(chave, str(e), acao={"acao": acao, "params": params})
        raise


def migrar_decisoes_documentais(chave: str) -> int:
    """Versão anterior: o Gepeto pedia decisões documentais no AutoDoc. Agora elas ficam no Word, como comentários
    "Para a Fontenelli:". Cada solicitação pendente que não é de protótipo vira um comentário ancorado no trecho
    mais próximo do assunto; a referência fica guardada na solicitação. Devolve quantas foram levadas ao Word."""
    dados = estado.carregar()
    doc = dados["documentos"][chave]
    sols = [s for s in dados["solicitacoes"] if s["chave"] == chave and s["situacao"] == "pendente"
            and s["tipo"] not in ("prototipo", "publicacao")]
    if not sols or not doc.get("worktree"):
        return 0
    arq = caminho_trabalho(doc)
    if word.aberto(arq):
        raise Adiar("O documento está aberto no Word.")
    import docx as _docx
    textos = [p.text for p in word._paragrafos(_docx.Document(str(arq))) if p.text.strip()]
    ids = {}
    for s_ in sols:
        palavras = sorted({w.strip(",.;:") for w in s_["funcionalidade"].split()} | {"UniGestor", "vértice"},
                          key=len, reverse=True)
        trecho = next((w for w in palavras if len(w) > 4 and any(w in t for t in textos)), None) or textos[0][:40]
        texto = (f"Para a Fontenelli: {s_['funcionalidade']}. {s_['problema']} Evidência: {s_['evidencia']} "
                 f"Proposta: {s_['proposta']} (questão levada do AutoDoc para o Word)")
        ids[s_["id"]] = word.comentar(arq, trecho, texto, config.AUTOR_GEPETO)
    with estado.alterar() as d:
        for s_ in d["solicitacoes"]:
            if s_["id"] in ids:
                s_["situacao"] = "migrada_word"
                s_["comentario_word"] = str(ids[s_["id"]])
        estado.registrar(d, chave, "word", f"{len(ids)} questão(ões) documental(is) levada(s) ao Word como "
                         "comentários para a Fontenelli")
        resta = estado.solicitacoes_do_documento(d, chave, "pendente")
    if not resta and doc["status"] == estado.AGUARDANDO_DECISAO:
        _para_aprovacao(chave, "Questões documentais no Word para a Fontenelli.", etapa="Comentários para a Fontenelli")
    atualizar_conversas(chave)
    return len(ids)
