"""Processos no Windows: verificar se um PID está vivo e encerrar uma árvore de processos.

(os.kill no Windows encerra o processo, por isso não é usado para "verificar".)
"""
from __future__ import annotations

import os
import subprocess
import sys

# Programas chamados pelo orquestrador (que roda sem janela) não devem abrir janela de console no Windows
SEM_JANELA = 0x08000000 if sys.platform == "win32" else 0  # CREATE_NO_WINDOW


def vivo(pid: int | None) -> bool:
    if not pid:
        return False
    if sys.platform != "win32":
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False
    import ctypes
    from ctypes import wintypes
    k32 = ctypes.windll.kernel32
    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    h = k32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not h:
        return False
    try:
        codigo = wintypes.DWORD()
        if not k32.GetExitCodeProcess(h, ctypes.byref(codigo)):
            return False
        return codigo.value == 259  # STILL_ACTIVE
    finally:
        k32.CloseHandle(h)


def encerrar(pid: int | None) -> bool:
    if not vivo(pid):
        return False
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True, creationflags=SEM_JANELA)
    else:
        os.kill(pid, 15)
    return True
