"""Inicia, encerra e informa a situação do AutoDoc (orquestrador + interface Streamlit), sem duplicar processos.

  python -m autodoc.servicos iniciar [--sem-navegador]
  python -m autodoc.servicos parar
  python -m autodoc.servicos situacao
Usado pelos arquivos iniciar_autodoc.bat e parar_autodoc.bat.
"""
from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

from . import config, configuracoes, orquestrador, processos

TEMAS = {
    "escuro": {"base": "dark", "primaryColor": "#2563EB", "backgroundColor": "#10141C",
               "secondaryBackgroundColor": "#191F2A", "textColor": "#E2E8F0", "borderColor": "#293241",
               "baseRadius": "6px"},
    "claro": {"base": "light", "primaryColor": "#2563EB", "backgroundColor": "#F6F7F9",
              "secondaryBackgroundColor": "#FFFFFF", "textColor": "#1F2933", "borderColor": "#E2E6EC",
              "baseRadius": "6px"},
}


def argumentos_tema() -> list[str]:
    tema = TEMAS.get(configuracoes.carregar()["tema"], TEMAS["escuro"])
    args = []
    for k, v in tema.items():
        args += [f"--theme.{k}", v]
    return args

APP = Path(__file__).resolve().parents[2] / "interface" / "app.py"
SEM_JANELA = 0x08000000 | 0x00000008 | 0x00000200 if sys.platform == "win32" else 0
# CREATE_NO_WINDOW | DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP: segue rodando depois que a janela do .bat fecha


def _url() -> str:
    return f"http://{config.ENDERECO}:{config.PORTA}"


def _arquivo() -> Path:
    return config.dados() / "servicos.json"


def _ler() -> dict:
    try:
        return json.loads(_arquivo().read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _gravar(d: dict) -> None:
    _arquivo().write_text(json.dumps(d, indent=2), encoding="utf-8")


def porta_ocupada() -> bool:
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex((config.ENDERECO, config.PORTA)) == 0


def interface_ativa() -> bool:
    try:
        with urllib.request.urlopen(f"{_url()}/_stcore/health", timeout=2) as r:
            return r.read().decode().strip() == "ok"
    except Exception:  # noqa: BLE001
        return False


def _python_sem_console() -> str:
    exe = Path(sys.executable)
    w = exe.with_name("pythonw.exe")
    return str(w if w.exists() else exe)


def _ambiente() -> dict:
    env = dict(os.environ)
    env["PYTHONPATH"] = str(config.SRC) + os.pathsep + env.get("PYTHONPATH", "")
    env["PYTHONIOENCODING"] = "utf-8"
    return env


def _abrir(cmd: list[str], log: Path) -> int:
    saida = open(log, "a", encoding="utf-8")
    p = subprocess.Popen(cmd, cwd=str(config.raiz()), stdout=saida, stderr=subprocess.STDOUT,
                         stdin=subprocess.DEVNULL, env=_ambiente(), creationflags=SEM_JANELA, close_fds=True)
    return p.pid


def iniciar(abrir_navegador: bool = True) -> int:
    servicos = _ler()
    msgs = []

    orq = orquestrador.situacao()
    novo_orq = None
    if orq["ativo"]:
        msgs.append(f"Orquestrador já estava ativo (PID {orq['pid']}).")
    else:
        pid = _abrir([_python_sem_console(), "-m", "autodoc.orquestrador"], config.logs() / "orquestrador.log")
        servicos["orquestrador"] = novo_orq = pid
        for _ in range(40):
            if orquestrador.situacao()["ativo"]:
                break
            time.sleep(0.25)
        else:
            print("ERRO: o orquestrador não iniciou. Veja auto-doc\\temporarios\\logs\\orquestrador.log")
            return 2
        msgs.append(f"Orquestrador iniciado (PID {pid}).")

    if interface_ativa():
        msgs.append(f"Interface já estava ativa em {_url()}.")
    elif porta_ocupada():
        print(f"ERRO: a porta {config.PORTA} está ocupada por outro programa. Feche-o ou defina AUTODOC_PORTA.")
        processos.encerrar(novo_orq)
        return 3
    else:
        cmd = [_python_sem_console(), "-m", "streamlit", "run", str(APP),
               "--server.address", config.ENDERECO, "--server.port", str(config.PORTA),
               "--server.headless", "true", "--browser.gatherUsageStats", "false",
               "--client.toolbarMode", "minimal", *argumentos_tema()]
        pid = _abrir(cmd, config.logs() / "streamlit.log")
        servicos["interface"] = pid
        for _ in range(120):
            if interface_ativa():
                break
            time.sleep(0.5)
        else:
            print("ERRO: a interface não respondeu em 60 s. Veja auto-doc\\temporarios\\logs\\streamlit.log")
            processos.encerrar(novo_orq)
            processos.encerrar(pid)
            return 4
        msgs.append(f"Interface iniciada em {_url()} (PID {pid}).")

    _gravar(servicos)
    print("\n".join(msgs))
    if abrir_navegador:
        webbrowser.open(_url())
        print("Navegador aberto. Pode fechar a aba: o processamento continua.")
    return 0


def reiniciar_interface() -> int:
    """Reinicia só a interface (ex.: troca de tema). O orquestrador e as tarefas em andamento continuam."""
    servicos = _ler()
    processos.encerrar(servicos.get("interface"))
    time.sleep(1.5)
    servicos.pop("interface", None)
    _gravar(servicos)
    return iniciar(abrir_navegador=False)


def parar() -> int:
    servicos = _ler()
    orq = orquestrador.situacao()
    encerrados = []
    for nome, pid in (("orquestrador", orq.get("pid")), ("orquestrador", servicos.get("orquestrador")),
                      ("interface", servicos.get("interface"))):
        if processos.encerrar(pid):
            encerrados.append(f"{nome} (PID {pid})")
    _gravar({})
    if orq.get("tarefa"):
        print(f"Atenção: havia uma tarefa em execução ({orq['tarefa']}). Ela aparecerá como Impedimento, com a "
              "opção Tentar novamente, na próxima vez que o AutoDoc for iniciado.")
    print("Encerrados: " + (", ".join(encerrados) if encerrados else "nenhum processo do AutoDoc estava ativo."))
    return 0


def mostrar_situacao() -> int:
    orq = orquestrador.situacao()
    print(f"Orquestrador: {'ativo (PID %s)' % orq['pid'] if orq['ativo'] else 'parado'}"
          + (f" · executando {orq['tarefa']}" if orq.get("tarefa") else ""))
    print(f"Interface: {'ativa em ' + _url() if interface_ativa() else 'parada'}")
    return 0


def _main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m autodoc.servicos")
    sub = ap.add_subparsers(dest="cmd", required=True)
    i = sub.add_parser("iniciar")
    i.add_argument("--sem-navegador", action="store_true")
    sub.add_parser("parar")
    sub.add_parser("reiniciar-interface")
    sub.add_parser("situacao")
    args = ap.parse_args(argv)
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass
    if args.cmd == "iniciar":
        return iniciar(abrir_navegador=not args.sem_navegador and os.environ.get("AUTODOC_SEM_NAVEGADOR") != "1")
    if args.cmd == "parar":
        return parar()
    if args.cmd == "reiniciar-interface":
        return reiniciar_interface()
    return mostrar_situacao()


if __name__ == "__main__":
    raise SystemExit(_main())
