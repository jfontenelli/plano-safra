"""Chamada dos agentes: Gepeto (Codex CLI) revisa; Claudinho (Claude Code) corrige e aplica decisões.

O orquestrador é quem faz a comunicação entre os dois: passa a cada um o documento, a tarefa, os comentários a
tratar e as decisões da Fontenelli, e recebe um resultado estruturado (esquema_resultado.json).
Com AUTODOC_AGENTES=simulado, os agentes são substituídos por uma simulação roteirizada (testes técnicos).
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from . import config

ESQUEMA = Path(__file__).with_name("esquema_resultado.json")
RESULTADOS_VALIDOS = {"aprovado_tecnicamente", "correcao_necessaria", "decisao_humana", "revisao_incompleta",
                      "concluido", "impedimento"}

LEITURAS = ("auto-doc/instrucoes/contexto_plano_safra.md, auto-doc/instrucoes/escopo_documentacoes.md, "
            "auto-doc/instrucoes/manual_documentacao.md, auto-doc/instrucoes/manual_revisao.md")


class ErroAgente(RuntimeError):
    pass


# ----- Prompts -----

def _bloco_lista(titulo: str, itens: list) -> str:
    if not itens:
        return ""
    linhas = "\n".join(f"- {json.dumps(i, ensure_ascii=False) if isinstance(i, dict) else i}" for i in itens)
    return f"\n{titulo}\n{linhas}\n"


def _contrato() -> str:
    return ("\nEncerre com UMA resposta final que seja só um objeto JSON neste formato (sem texto antes ou depois):\n"
            + ESQUEMA.read_text(encoding="utf-8")
            + "\nUse listas vazias quando não houver itens. Não declare sucesso sem evidência.\n")


def prompt_gepeto(ctx: dict) -> str:
    tipos = {
        "revisao_inicial": "Revisão inicial completa do documento.",
        "validacao_correcoes": "Validação das correções feitas pelo Claudinho: confira os pontos apontados antes e "
                               "regressões diretamente relacionadas.",
        "validacao_alteracao": "Validação das alterações do protótipo autorizadas pela Fontenelli e do impacto no "
                               "documento (teste o comportamento e analise o git diff).",
    }
    return f"""Você é o Gepeto (Codex), revisor independente do AutoDoc.
Antes de tudo, leia auto-doc/AGENTS.md e siga-o, junto com {LEITURAS} e auto-doc/decisoes/.
Os documentos já aprovados em auto-doc/documentacao/cadastro/ (sufixo _aprovado) são a referência de linguagem,
estrutura, formatação e nível de detalhamento; não os altere.

Tarefa: {tipos.get(ctx['tipo'], ctx['tipo'])}
Documento: {ctx['documento']}
Versão de referência: commit {ctx['versao']} (branch {ctx['branch']}; alterações ainda sem commit fazem parte do teste)
Rodada automática de correção: {ctx['rodada']} de {config.MAX_RODADAS}
{_bloco_lista('Comentários já existentes no Word (preserve todos, sobretudo os humanos):', ctx.get('comentarios', []))}{_bloco_lista('Decisões da Fontenelli já tomadas:', ctx.get('decisoes', []))}
Regras desta tarefa:
- Não altere o texto do Word, o protótipo, os manuais, o contexto nem as decisões. Não renomeie arquivos, não faça commit.
- Insira cada apontamento como comentário nativo do Word, ancorado no trecho, com o comando:
  python -m autodoc.word comentar --arquivo "{ctx['documento']}" --trecho "<texto exato do documento>" --texto "<problema, evidência e correção esperada>" --autor "{config.AUTOR_GEPETO}"
  Para ver os comentários: python -m autodoc.word listar --arquivo "{ctx['documento']}"
- Teste no protótipo (index.html) o que estiver no escopo, no navegador, com o Playwright para Python já instalado,
  usando o Edge: sync_playwright().chromium.launch(channel="msedge", headless=True). Registre em
  testes_nao_executados o que não conseguiu testar.
- Conflito entre fontes ou necessidade de mudar o protótipo: não decida; inclua em decisoes_pendentes
  (tipo "prototipo" quando exigir alteração do protótipo; "decisao" nos demais casos).
- resultado: "aprovado_tecnicamente" (sem correção necessária), "correcao_necessaria", "decisao_humana" ou
  "revisao_incompleta" (impedimento técnico). Sugestões opcionais não bloqueiam a aprovação.
{_contrato()}"""


def prompt_claudinho(ctx: dict) -> str:
    tipos = {
        "elaboracao": "Elaborar o documento no Word existente, conforme o escopo e os manuais.",
        "correcao_gepeto": "Corrigir o documento conforme os comentários do Gepeto listados abaixo.",
        "correcao_fontenelli": "Corrigir o documento conforme os comentários da Fontenelli listados abaixo "
                               "(têm prioridade sobre os do Gepeto).",
        "aplicar_decisoes": "Aplicar as decisões da Fontenelli listadas abaixo: implementar no protótipo só as "
                            "alterações autorizadas e ajustar o documento ao que foi decidido.",
    }
    return f"""Você é o Claudinho (Claude Code), redator do AutoDoc. Siga a seção "AutoDoc: Claudinho" do CLAUDE.md e
leia {LEITURAS} e auto-doc/decisoes/. Os documentos aprovados de Cadastros são a referência de linguagem, estrutura,
formatação e nível de detalhamento; não os altere.

Tarefa: {tipos.get(ctx['tipo'], ctx['tipo'])}
Documento: {ctx['documento']}
Branch: {ctx['branch']} (worktree desta documentação)
{_bloco_lista('Comentários a tratar:', ctx.get('comentarios', []))}{_bloco_lista('Decisões da Fontenelli:', ctx.get('decisoes', []))}
Regras desta tarefa:
- Edite o Word no próprio arquivo (python-docx), preservando modelo, estilos, imagens e TODOS os comentários.
- Não renomeie nem crie documentos. Não faça commit, merge nem push (o orquestrador faz isso após a aprovação).
- Só altere o protótipo se houver decisão com "autorizada": true, e só no que foi autorizado. Liste os arquivos
  alterados em arquivos_prototipo_alterados.
- Dúvida ou conflito novo: não decida; inclua em decisoes_pendentes.
- resultado: "concluido" ou "impedimento".
- Para listar os comentários: python -m autodoc.word listar --arquivo "{ctx['documento']}"
{_contrato()}"""


# ----- Execução -----

def _extrair_json(texto: str) -> dict:
    texto = (texto or "").strip()
    try:
        return json.loads(texto)
    except json.JSONDecodeError:
        pass
    blocos = re.findall(r"\{.*\}", texto, flags=re.S)
    for b in reversed(blocos):
        try:
            return json.loads(b)
        except json.JSONDecodeError:
            continue
    raise ErroAgente("O agente não devolveu o resultado no formato combinado.")


def normalizar(res: dict) -> dict:
    base = {"resultado": "revisao_incompleta", "resumo": "", "comentarios_inseridos": 0, "correcoes_necessarias": [],
            "sugestoes_opcionais": [], "decisoes_pendentes": [], "testes_nao_executados": [],
            "arquivos_prototipo_alterados": []}
    base.update({k: v for k, v in res.items() if k in base})
    if base["resultado"] not in RESULTADOS_VALIDOS:
        raise ErroAgente(f"Resultado desconhecido: {base['resultado']}")
    return base


def _ambiente() -> dict:
    env = dict(os.environ)
    env["PYTHONPATH"] = str(config.SRC) + os.pathsep + env.get("PYTHONPATH", "")
    env["PYTHONIOENCODING"] = "utf-8"
    return env


def _executavel(nome: str) -> str:
    caminho = shutil.which(nome)
    if not caminho:
        raise ErroAgente(f"Comando não encontrado: {nome}")
    return caminho


def _rodar(cmd: list[str], entrada: str, pasta: Path, log: Path) -> subprocess.CompletedProcess:
    try:
        r = subprocess.run(cmd, input=entrada, cwd=str(pasta), capture_output=True, text=True, encoding="utf-8",
                           errors="replace", env=_ambiente(), timeout=config.TEMPO_LIMITE_AGENTE)
    except subprocess.TimeoutExpired:
        raise ErroAgente(f"O agente passou do tempo limite ({config.TEMPO_LIMITE_AGENTE} s).")
    log.write_text(f"$ {' '.join(cmd[:3])} …\n--- entrada ---\n{entrada}\n--- saída ---\n{r.stdout}\n--- erros ---\n"
                   f"{r.stderr}\n", encoding="utf-8")
    return r


def gepeto(ctx: dict, pasta: Path, log: Path) -> dict:
    if os.environ.get("AUTODOC_AGENTES", config.MODO_AGENTES) == "simulado":
        return Simulacao().gepeto(ctx, pasta)
    ultima = log.with_suffix(".resposta.json")
    cmd = [_executavel(config.CODEX_CMD), "exec", "--cd", str(pasta), "--sandbox", "workspace-write",
           "--output-schema", str(ESQUEMA), "-o", str(ultima), "-c", "shell_environment_policy.inherit=all", "-"]
    r = _rodar(cmd, prompt_gepeto(ctx), pasta, log)
    if r.returncode != 0 and not ultima.exists():
        raise ErroAgente(f"Codex terminou com erro: {(r.stderr or r.stdout).strip()[-500:]}")
    texto = ultima.read_text(encoding="utf-8") if ultima.exists() else r.stdout
    return normalizar(_extrair_json(texto))


def claudinho(ctx: dict, pasta: Path, log: Path) -> dict:
    if os.environ.get("AUTODOC_AGENTES", config.MODO_AGENTES) == "simulado":
        return Simulacao().claudinho(ctx, pasta)
    ferramentas = ("Read,Edit,Write,Glob,Grep,Bash(python *),Bash(python3 *),Bash(git status *),Bash(git diff *),"
                   "Bash(git log *)")
    cmd = [_executavel(config.CLAUDE_CMD), "-p", "--output-format", "json", "--permission-mode", "acceptEdits",
           "--allowedTools", ferramentas]
    r = _rodar(cmd, prompt_claudinho(ctx), pasta, log)
    if r.returncode != 0:
        raise ErroAgente(f"Claude Code terminou com erro: {(r.stderr or r.stdout).strip()[-500:]}")
    try:
        envelope = json.loads(r.stdout)
        texto = envelope.get("result", "")
    except json.JSONDecodeError:
        texto = r.stdout
    return normalizar(_extrair_json(texto))


def disponibilidade() -> dict:
    """Versão dos CLIs (sem chamar o modelo)."""
    info = {}
    for nome, cmd in (("Claude Code", config.CLAUDE_CMD), ("Codex CLI", config.CODEX_CMD)):
        caminho = shutil.which(cmd)
        if not caminho:
            info[nome] = None
            continue
        try:
            r = subprocess.run([caminho, "--version"], capture_output=True, text=True, timeout=30)
            info[nome] = (r.stdout or r.stderr).strip().splitlines()[0]
        except Exception as e:  # noqa: BLE001
            info[nome] = f"erro: {e}"
    return info


# ----- Simulação roteirizada (testes) -----

class Simulacao:
    """Roteiro em AUTODOC_SIMULACAO (JSON): {"gepeto": [passo, ...], "claudinho": [passo, ...]}.

    Passo do Gepeto: resultado + "comentarios": [{"trecho", "texto"}] (inseridos no Word).
    Passo do Claudinho: resultado + "editar": [{"de", "para"}] (troca texto no Word)
                        + "prototipo": [{"arquivo", "conteudo"}] (grava arquivo no worktree).
    Cada chamada consome o próximo passo e é registrada em <roteiro>.chamadas.json.
    """

    def __init__(self):
        self.roteiro = Path(os.environ["AUTODOC_SIMULACAO"])

    def _proximo(self, agente: str, ctx: dict) -> dict:
        dados = json.loads(self.roteiro.read_text(encoding="utf-8"))
        reg = self.roteiro.with_suffix(".chamadas.json")
        chamadas = json.loads(reg.read_text(encoding="utf-8")) if reg.exists() else []
        n = sum(1 for c in chamadas if c["agente"] == agente)
        passos = dados.get(agente, [])
        if n >= len(passos):
            raise ErroAgente(f"Simulação sem passo {n + 1} para {agente}")
        chamadas.append({"agente": agente, "tipo": ctx["tipo"], "ctx": ctx})
        reg.write_text(json.dumps(chamadas, ensure_ascii=False, indent=2), encoding="utf-8")
        return passos[n]

    def gepeto(self, ctx: dict, pasta: Path) -> dict:
        from . import word
        passo = self._proximo("gepeto", ctx)
        doc = pasta / ctx["documento"]
        for c in passo.get("comentarios", []):
            word.comentar(doc, c["trecho"], c["texto"], config.AUTOR_GEPETO)
        res = {k: v for k, v in passo.items() if k != "comentarios"}
        res.setdefault("comentarios_inseridos", len(passo.get("comentarios", [])))
        return normalizar(res)

    def claudinho(self, ctx: dict, pasta: Path) -> dict:
        import docx
        passo = self._proximo("claudinho", ctx)
        doc = pasta / ctx["documento"]
        if passo.get("editar"):
            d = docx.Document(str(doc))
            for troca in passo["editar"]:
                for par in d.paragraphs:
                    for run in par.runs:
                        if troca["de"] in run.text:
                            run.text = run.text.replace(troca["de"], troca["para"])
            d.save(str(doc))
        for arq in passo.get("prototipo", []):
            destino = pasta / arq["arquivo"]
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_text(arq["conteudo"], encoding="utf-8")
        res = {k: v for k, v in passo.items() if k not in ("editar", "prototipo")}
        res.setdefault("arquivos_prototipo_alterados", [a["arquivo"] for a in passo.get("prototipo", [])])
        return normalizar(res)
