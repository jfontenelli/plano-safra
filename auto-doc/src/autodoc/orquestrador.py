"""Orquestrador do AutoDoc: processo em segundo plano que executa as tarefas da fila, uma por vez.

A interface só põe tarefas na fila; o processamento continua mesmo com a aba do navegador fechada.
Nenhuma documentação é processada sem uma tarefa posta pela Fontenelli na interface.

  python -m autodoc.orquestrador          (laço contínuo)
  python -m autodoc.orquestrador --uma    (executa no máximo uma tarefa e sai; usado nos testes)
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import traceback

from . import config, estado, fluxo, processos

INTERVALO = 2.0
BATIMENTO_MAX = 30  # segundos sem sinal = orquestrador parado


def _arquivo_sinal():
    return config.dados() / "orquestrador.json"


def sinal(tarefa: str | None = None) -> None:
    dados = {"pid": os.getpid(), "batimento": time.time(), "tarefa": tarefa}
    tmp = _arquivo_sinal().with_suffix(".tmp")
    tmp.write_text(json.dumps(dados), encoding="utf-8")
    os.replace(tmp, _arquivo_sinal())


def situacao() -> dict:
    """{"ativo": bool, "pid": int|None, "tarefa": str|None}"""
    arq = _arquivo_sinal()
    if not arq.exists():
        return {"ativo": False, "pid": None, "tarefa": None}
    try:
        d = json.loads(arq.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"ativo": False, "pid": None, "tarefa": None}
    ativo = processos.vivo(d.get("pid")) and time.time() - d.get("batimento", 0) < BATIMENTO_MAX
    return {"ativo": ativo, "pid": d.get("pid"), "tarefa": d.get("tarefa")}


def recuperar_interrompidas() -> None:
    """Tarefa que estava executando quando o orquestrador parou vira impedimento, com a opção de retomar."""
    with estado.alterar() as dados:
        for t in dados["fila"]:
            if t["situacao"] == "executando":
                t["situacao"] = "interrompida"
                t["terminada_em"] = estado.agora()
                ch = t["chave"]
                doc = dados["documentos"].get(ch)
                if doc:
                    estado.mudar_status(dados, ch, estado.IMPEDIMENTO, "processamento interrompido")
                    doc["impedimento"] = ("O processamento foi interrompido (AutoDoc encerrado no meio da tarefa "
                                          f"{t['acao']}). Use Tentar novamente.")
                    doc["acao_para_retomar"] = doc.get("acao_para_retomar") or t["acao"]


def executar_uma() -> bool:
    with estado.alterar() as dados:
        tarefa = next((t for t in dados["fila"] if t["situacao"] == "pendente"), None)
        if not tarefa:
            return False
        tarefa["situacao"] = "executando"
        tarefa["iniciada_em"] = estado.agora()
    sinal(f"{tarefa['acao']} · {tarefa['chave']}")
    erro = None
    try:
        fluxo.executar(tarefa)
    except Exception as e:  # noqa: BLE001
        erro = f"{e}"
        (config.logs() / "orquestrador-erros.log").open("a", encoding="utf-8").write(
            f"{estado.agora()} {tarefa['acao']} {tarefa['chave']}\n{traceback.format_exc()}\n")
    with estado.alterar() as dados:
        for t in dados["fila"]:
            if t["id"] == tarefa["id"]:
                t["situacao"] = "erro" if erro else "concluida"
                t["erro"] = erro
                t["terminada_em"] = estado.agora()
        # A fila guarda só as 200 tarefas mais recentes
        dados["fila"] = [t for t in dados["fila"] if t["situacao"] in ("pendente", "executando")] + \
            [t for t in dados["fila"] if t["situacao"] not in ("pendente", "executando")][-200:]
    sinal(None)
    return True


def laco() -> None:
    atual = situacao()
    if atual["ativo"] and atual["pid"] != os.getpid():
        print(f"Orquestrador já ativo (PID {atual['pid']}).")
        return
    recuperar_interrompidas()
    sinal(None)
    while True:
        if not executar_uma():
            sinal(None)
            time.sleep(INTERVALO)


def _main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m autodoc.orquestrador")
    ap.add_argument("--uma", action="store_true")
    args = ap.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure") and sys.stdout:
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
