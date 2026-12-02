"""Operações Git do AutoDoc: branch e worktree por documentação, commit, merge na main, push e limpeza.

Regras (CLAUDE.md, "Versionamento Git por documentação"):
- branch doc/<id>-<nome> a partir da main atualizada, num worktree próprio (não mexe na pasta de trabalho da Fontenelli);
- nenhum commit antes da aprovação; depois dela: commit, conferência de conflitos, merge, push, exclusão da branch e
  do worktree. Conflito ou falha: a branch fica preservada.
- nunca entra no commit o que não for da documentação (só os caminhos informados).
"""
from __future__ import annotations

import os
import shutil
import stat
import subprocess
import threading
import time
from pathlib import Path

from . import config
from .processos import SEM_JANELA


class ErroGit(RuntimeError):
    pass


# Operações que mexem no repositório compartilhado (worktrees, refs da main, merge, push) nunca rodam ao mesmo
# tempo, mesmo com Claudinho e Gepeto trabalhando em paralelo.
TRAVA = threading.RLock()


def git(*args: str, cwd: Path | str | None = None, verificar: bool = True) -> subprocess.CompletedProcess:
    r = subprocess.run(["git", "-c", "core.longpaths=true", *args], cwd=str(cwd or config.raiz()), capture_output=True, text=True,
                       encoding="utf-8", errors="replace", creationflags=SEM_JANELA)
    if verificar and r.returncode != 0:
        raise ErroGit(f"git {' '.join(args)}: {(r.stderr or r.stdout).strip()}")
    return r


def tem_remoto() -> bool:
    return config.REMOTO in git("remote").stdout.split()


def existe_ref(ref: str, cwd=None) -> bool:
    return git("rev-parse", "--verify", "--quiet", ref, cwd=cwd, verificar=False).returncode == 0


def existe_no_ref(ref: str, caminho: str) -> bool:
    return git("cat-file", "-e", f"{ref}:{caminho}", verificar=False).returncode == 0


def branch_em_uso(branch: str) -> Path | None:
    """Pasta onde a branch está aberta (pasta principal ou outro worktree), se estiver."""
    atual = None
    for linha in git("worktree", "list", "--porcelain").stdout.splitlines():
        if linha.startswith("worktree "):
            atual = Path(linha[9:])
        elif linha.strip() == f"branch refs/heads/{branch}":
            return atual
    return None


def atualizar_main() -> str:
    """Traz a main do remoto (só avanço rápido). Devolve uma observação para o histórico."""
    if not tem_remoto():
        return "Sem remoto: usada a main local."
    r = git("fetch", config.REMOTO, verificar=False)
    if r.returncode != 0:
        return f"Sem acesso ao remoto (usada a main local): {r.stderr.strip()[:200]}"
    remota = f"{config.REMOTO}/{config.MAIN}"
    if not existe_ref(remota):
        return "Remoto sem main: usada a main local."
    if git("merge-base", "--is-ancestor", config.MAIN, remota, verificar=False).returncode != 0:
        return "A main local tem commits que o remoto não tem: usada a main local."
    pasta = branch_em_uso(config.MAIN)
    if pasta:
        if git("status", "--porcelain", cwd=pasta).stdout.strip():
            return "main aberta com alterações em outra pasta: usada a main local."
        git("merge", "--ff-only", remota, cwd=pasta)
    else:
        git("update-ref", f"refs/heads/{config.MAIN}", remota)
    return "main atualizada a partir do remoto."


def criar_worktree(branch: str, pasta: Path) -> None:
    if existe_ref(f"refs/heads/{branch}"):
        raise ErroGit(f"A branch {branch} já existe. Remova-a ou retome a documentação.")
    if pasta.exists():
        raise ErroGit(f"A pasta do worktree já existe: {pasta}")
    git("worktree", "add", "-b", branch, str(pasta), config.MAIN)


def alteracoes(pasta: Path) -> list[str]:
    """Caminhos alterados no worktree (relativos à raiz), incluindo arquivos novos e apagados."""
    saida = git("status", "--porcelain", "-z", "-uall", cwd=pasta).stdout
    partes = saida.split(chr(0))
    caminhos, i = [], 0
    while i < len(partes):
        item = partes[i]
        if not item:
            i += 1
            continue
        codigo, caminho = item[:2], item[3:]
        caminhos.append(caminho)
        if "R" in codigo or "C" in codigo:  # renomeado: o próximo item é o nome antigo
            caminhos.append(partes[i + 1])
            i += 1
        i += 1
    return caminhos


def commit(pasta: Path, caminhos: list[str], mensagem: str) -> str:
    """Commit só dos caminhos informados (os da documentação). Devolve o hash."""
    if not caminhos:
        raise ErroGit("Nada a registrar em commit.")
    git("add", "-A", "--", *caminhos, cwd=pasta)
    if not git("diff", "--cached", "--name-only", cwd=pasta).stdout.strip():
        raise ErroGit("Nenhuma alteração da documentação para registrar.")
    git("commit", "-m", mensagem, cwd=pasta)
    return git("rev-parse", "HEAD", cwd=pasta).stdout.strip()


def conflitos_com_main(branch: str) -> list[str]:
    """Simula o merge sem tocar em nada (git merge-tree). Devolve os arquivos em conflito."""
    r = git("merge-tree", "--write-tree", "--name-only", "--no-messages", config.MAIN, branch, verificar=False)
    if r.returncode == 0:
        return []
    if r.returncode == 1:
        linhas = r.stdout.strip().splitlines()
        return linhas[1:] or ["(conflito)"]
    raise ErroGit(f"git merge-tree: {r.stderr.strip()}")


class PastaMain:
    """Worktree temporário da main, para fazer o merge sem mexer na pasta de trabalho da Fontenelli."""

    def __init__(self):
        self.pasta = None
        self.temporaria = False

    def __enter__(self) -> Path:
        em_uso = branch_em_uso(config.MAIN)
        if em_uso:
            if git("status", "--porcelain", cwd=em_uso).stdout.strip():
                raise ErroGit(f"A main está aberta com alterações em {em_uso}. Salve ou guarde essas alterações e "
                              "tente de novo.")
            self.pasta = em_uso
            return em_uso
        self.pasta = config.worktrees() / f"_main-{int(time.time())}"
        git("worktree", "add", str(self.pasta), config.MAIN)
        self.temporaria = True
        return self.pasta

    def __exit__(self, *exc):
        if self.temporaria and self.pasta:
            remover_worktree(self.pasta)
        return False


def merge_na_main(branch: str, mensagem: str) -> str:
    with PastaMain() as pasta:
        r = git("merge", "--no-ff", "-m", mensagem, branch, cwd=pasta, verificar=False)
        if r.returncode != 0:
            git("merge", "--abort", cwd=pasta, verificar=False)
            raise ErroGit(f"Falha no merge: {(r.stderr or r.stdout).strip()[:400]}")
        return git("rev-parse", "HEAD", cwd=pasta).stdout.strip()


def push_main() -> str:
    if not tem_remoto():
        return "Sem remoto configurado: push não realizado."
    git("push", config.REMOTO, config.MAIN)
    return "push da main realizado."


def remover_worktree(pasta: Path) -> None:
    r = git("worktree", "remove", "--force", str(pasta), verificar=False)
    if r.returncode != 0 and Path(pasta).exists():
        # Windows: arquivos somente leitura ou presos por um instante (OneDrive, indexador)
        def liberar(funcao, caminho, _erro):
            os.chmod(caminho, stat.S_IWRITE)
            funcao(caminho)
        for _ in range(3):
            try:
                shutil.rmtree(pasta, onexc=liberar)
                break
            except OSError:
                time.sleep(2)
    git("worktree", "prune", verificar=False)


def excluir_branch(branch: str) -> list[str]:
    notas = []
    if existe_ref(f"refs/heads/{branch}"):
        # Só apaga se a branch já estiver inteira na main (o "git branch -d" compara com a branch aberta na pasta
        # principal, que pode não ser a main)
        if git("merge-base", "--is-ancestor", branch, config.MAIN, verificar=False).returncode != 0:
            raise ErroGit(f"A branch {branch} não está inteira na main: não foi excluída.")
        git("update-ref", "-d", f"refs/heads/{branch}")
        notas.append(f"branch {branch} excluída localmente")
    if tem_remoto():
        r = git("ls-remote", "--heads", config.REMOTO, branch, verificar=False)
        if r.returncode == 0 and r.stdout.strip():
            git("push", config.REMOTO, "--delete", branch)
            notas.append(f"branch {branch} excluída no remoto")
    return notas


def arquivos_mudados_na_main(base: str) -> list[str]:
    """Arquivos alterados na main desde a versão de base da documentação."""
    r = git("diff", "--name-only", base, config.MAIN, verificar=False)
    return [l for l in r.stdout.splitlines() if l.strip()] if r.returncode == 0 else []
