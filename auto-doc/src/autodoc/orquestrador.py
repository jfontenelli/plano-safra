"""Orquestrador do AutoDoc: processo em segundo plano com duas filas coordenadas (Claudinho e Gepeto) e a fila
do AutoDoc (publicação no Git e registro do chamado).

- Cada agente trabalha em um documento por vez; os dois trabalham ao mesmo tempo em documentos diferentes.
- Nunca dois passos do mesmo documento ao mesmo tempo.
- Ordem de cada fila: prioridade (correções da Fontenelli) e, depois, ordem de chegada.
- Passo que não pode rodar agora (Word aberto, outra alteração do protótipo em andamento) volta à fila e é tentado
  de novo depois, sem travar os demais.
- A interface só põe tarefas na fila; nenhuma documentação é processada sem a Fontenelli pôr na fila.
- Reinicialização: o passo que estava em execução volta para o início da fila do responsável.

  python -m autodoc.orquestrador          (laço contínuo)
  python -m autodoc.orquestrador --uma    (executa no máximo uma tarefa e sai; usado nos testes)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import threading
import time
import traceback
from datetime import datetime, timedelta

from . import agentes, config, configuracoes, estado, fluxo, processos

INTERVALO = 1.5
BATIMENTO_MAX = 30
ADIAMENTO = 20  # segundos até tentar de novo um passo adiado


def _arquivo_sinal():
    return config.dados() / "orquestrador.json"


_trava_sinal = threading.Lock()
_em_execucao: dict[str, str] = {}  # fila -> descrição


def sinal() -> None:
    with _trava_sinal:
        dados = {"pid": os.getpid(), "batimento": time.time(), "tarefas": dict(_em_execucao),
                 "tarefa": " | ".join(_em_execucao.values()) or None}
        tmp = _arquivo_sinal().with_suffix(f".{threading.get_ident()}.tmp")
        tmp.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
        for _ in range(40):
            try:
                os.replace(tmp, _arquivo_sinal())
                return
            except PermissionError:  # Windows: a interface lendo o arquivo no mesmo instante
                time.sleep(0.05)


def situacao() -> dict:
    """{"ativo": bool, "pid": int|None, "tarefa": str|None}. Ativo = o processo existe."""
    arq = _arquivo_sinal()
    if not arq.exists():
        return {"ativo": False, "pid": None, "tarefa": None, "tarefas": {}}
    try:
        d = json.loads(arq.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"ativo": False, "pid": None, "tarefa": None, "tarefas": {}}
    ativo = processos.vivo(d.get("pid"))
    return {"ativo": ativo, "pid": d.get("pid"), "tarefa": d.get("tarefa") if ativo else None,
            "tarefas": d.get("tarefas", {}) if ativo else {},
            "sem_sinal": ativo and time.time() - d.get("batimento", 0) > BATIMENTO_MAX}


def recuperar_interrompidas() -> None:
    """O passo que estava em execução quando o AutoDoc foi encerrado volta para o início da fila do responsável."""
    voltar = {"editar": estado.AGUARDANDO_EDICAO, "revisar": estado.AGUARDANDO_REVISAO, "publicar": estado.PUBLICANDO,
              "registrar_crm": estado.AGUARDANDO_CRM}
    with estado.alterar() as dados:
        for t in dados["fila"]:
            if t["situacao"] == "executando":
                t["situacao"] = "pendente"
                t["prioridade"] = max(1, t.get("prioridade", 0))
                t.pop("progresso", None)
                t.pop("iniciada_em", None)
                doc = dados["documentos"].get(t["chave"])
                if doc:
                    estado.mudar_status(dados, t["chave"], voltar.get(t["acao"], doc["status"]),
                                        "retomada após reinicialização do AutoDoc")


def _escolher(dados: dict, fila: str) -> dict | None:
    ocupados = {t["chave"] for t in dados["fila"] if t["situacao"] == "executando"}
    agora = estado.agora()
    for t in estado.pendentes(dados, fila):
        if t["chave"] in ocupados or (t.get("adiada_ate") and t["adiada_ate"] > agora):
            continue
        return t
    return None


def pegar(fila: str) -> dict | None:
    """Marca a próxima tarefa da fila como em execução e a devolve."""
    if configuracoes.carregar().get(f"fila_{fila}_pausada"):
        return None
    with estado.alterar() as dados:
        t = _escolher(dados, fila)
        if t:
            t["situacao"] = "executando"
            t["iniciada_em"] = estado.agora()
            t.pop("adiada_ate", None)
            t.pop("aviso", None)
            dados["documentos"][t["chave"]].pop("aviso", None)
        return dict(t) if t else None


_trava_progresso = threading.Lock()


def _arquivo_progresso():
    return config.dados() / "progresso.json"


def ler_progresso() -> dict:
    """Progresso das tarefas em execução ({id da tarefa: {...}}). Fica fora do estado.json para a interface
    atualizar os cartões dos agentes sem recarregar a página inteira."""
    try:
        return json.loads(_arquivo_progresso().read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _gravar_progresso(tarefa_id: str, p: dict | None) -> None:
    with _trava_progresso:
        dados = ler_progresso()
        if p is None:
            dados.pop(tarefa_id, None)
        else:
            dados[tarefa_id] = {**p, "atualizado": estado.agora()}
        tmp = _arquivo_progresso().with_suffix(f".{threading.get_ident()}.tmp")
        tmp.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
        for _ in range(20):
            try:
                os.replace(tmp, _arquivo_progresso())
                break
            except PermissionError:
                time.sleep(0.05)


def _progresso(tarefa_id: str):
    def ao_progresso(p: dict) -> None:
        _gravar_progresso(tarefa_id, p)
    return ao_progresso


def executar(tarefa: dict) -> None:
    """Executa uma tarefa já marcada como em execução e registra o desfecho."""
    _em_execucao[tarefa["fila"]] = f"{tarefa['acao']} · {tarefa['chave']}"
    sinal()
    desfecho, erro = "concluida", None
    try:
        fluxo.executar(tarefa, ao_progresso=_progresso(tarefa["id"]))
    except fluxo.Adiar as e:
        desfecho, erro = "adiada", str(e)
    except agentes.LimiteUso as e:
        # Limite de uso da conta: o passo volta ao início da fila, sem impedimento, e a fila do agente fica pausada
        # até a Fontenelli clicar em Retomar. O outro agente continua.
        desfecho, erro = "limite", f"{e} Fila do {tarefa['fila'].capitalize()} pausada: clique em Retomar quando " \
                                   "o limite voltar."
        configuracoes.pausar_por_limite(tarefa["fila"], erro)
    except Exception as e:  # noqa: BLE001
        desfecho, erro = "erro", str(e)
        with (config.logs() / "orquestrador-erros.log").open("a", encoding="utf-8") as f:
            f.write(f"{estado.agora()} {tarefa['acao']} {tarefa['chave']}\n{traceback.format_exc()}\n")
    with estado.alterar() as dados:
        for t in dados["fila"]:
            if t["id"] != tarefa["id"]:
                continue
            if desfecho in ("adiada", "limite"):
                t["situacao"] = "pendente"
                t["aviso"] = erro
                if desfecho == "adiada":
                    t["adiada_ate"] = (datetime.now() + timedelta(seconds=ADIAMENTO)).isoformat(timespec="seconds")
                else:
                    t["prioridade"] = max(1, t.get("prioridade", 0))
                t.pop("iniciada_em", None)
                t.pop("progresso", None)
                doc = dados["documentos"][t["chave"]]
                doc["aviso"] = erro
                if doc["status"] in (estado.EDITANDO, estado.REVISANDO):
                    estado.mudar_status(dados, t["chave"], estado.AGUARDANDO_EDICAO if t["fila"] == "claudinho"
                                        else estado.AGUARDANDO_REVISAO, "adiada")
            else:
                t["situacao"] = desfecho
                t["erro"] = erro
                t["terminada_em"] = estado.agora()
        ativas = [t for t in dados["fila"] if t["situacao"] in ("pendente", "executando")]
        dados["fila"] = ativas + [t for t in dados["fila"] if t not in ativas][-300:]
    _gravar_progresso(tarefa["id"], None)
    _em_execucao.pop(tarefa["fila"], None)
    sinal()


def executar_uma(fila: str | None = None) -> bool:
    """Executa (de forma síncrona) a próxima tarefa disponível; usado nos testes. Ignora pausas."""
    for f in ([fila] if fila else estado.FILAS):
        with estado.alterar() as dados:
            t = _escolher(dados, f)
            if t:
                t["situacao"] = "executando"
                t["iniciada_em"] = estado.agora()
                t = dict(t)
        if t:
            executar(t)
            return True
    return False


def laco(parar: threading.Event | None = None) -> None:
    atual = situacao()
    if parar is None and atual["ativo"] and atual["pid"] != os.getpid():
        print(f"Orquestrador já ativo (PID {atual['pid']}).")
        return
    recuperar_interrompidas()
    sinal()
    linhas: dict[str, threading.Thread] = {}
    parar = parar or threading.Event()

    def bater():
        while not parar.wait(10):
            sinal()
    threading.Thread(target=bater, daemon=True).start()
    while not parar.is_set():
        for fila in estado.FILAS:
            if fila in linhas and linhas[fila].is_alive():
                continue
            try:
                t = pegar(fila)
            except Exception:  # noqa: BLE001
                t = None
            if t:
                linhas[fila] = threading.Thread(target=executar, args=(t,), daemon=True, name=f"fila-{fila}")
                linhas[fila].start()
        parar.wait(INTERVALO)
    for th in linhas.values():
        th.join(timeout=60)


def _main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m autodoc.orquestrador")
    ap.add_argument("--uma", action="store_true")
    args = ap.parse_args(argv)
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass
    if args.uma:
        executar_uma()
        return 0
    laco()
    return 0


if __name__ == "__main__":
    raise SystemExit(_main())
