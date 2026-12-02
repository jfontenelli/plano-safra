"""Chamada dos agentes: Gepeto (Codex CLI) revisa e testa; Claudinho (Claude Code) elabora, corrige e implementa
alterações autorizadas do protótipo.

O orquestrador faz a comunicação entre os dois: passa a cada um o documento, a tarefa, os comentários a tratar e as
decisões da Fontenelli, e recebe um resultado estruturado (esquema_resultado.json).

Acompanhamento: as CLIs rodam com saída de eventos (Codex --json; Claude stream-json). Cada evento atualiza a
atividade atual, os passos, o consumo de tokens e, quando o agente publica uma lista de tarefas, o percentual
(tarefas concluídas ÷ total). Nenhuma chamada extra às IAs é feita para alimentar a interface.
Com AUTODOC_AGENTES=simulado, os agentes são substituídos por uma simulação roteirizada (testes técnicos).
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import threading
import time
from pathlib import Path
from typing import Callable

from . import config, configuracoes
from .processos import SEM_JANELA

ESQUEMA = Path(__file__).with_name("esquema_resultado.json")
RESULTADOS_VALIDOS = {"aprovado_tecnicamente", "correcao_necessaria", "consulta_fontenelli", "decisao_humana",
                      "revisao_incompleta", "concluido", "impedimento"}

LEITURAS = ("auto-doc/instrucoes/contexto_plano_safra.md, auto-doc/instrucoes/escopo_documentacoes.md, "
            "auto-doc/instrucoes/manual_documentacao.md, auto-doc/instrucoes/manual_revisao.md")

Progresso = Callable[[dict], None]


class ErroAgente(RuntimeError):
    pass


class LimiteUso(ErroAgente):
    """A CLI parou porque o limite de uso da conta acabou. Não é impedimento do documento: o orquestrador devolve o
    passo para a fila e pausa a fila do agente até a Fontenelli clicar em Retomar."""


# Mensagens das CLIs quando o limite de uso da conta acaba (Claude Code e Codex). Só são procuradas quando a CLI
# terminou sem um resultado válido, para não confundir com o conteúdo do documento.
_SINAL_LIMITE = re.compile(r"usage limit|limit reached|hit your (?:[\w-]+ )?limit|\d+-hour limit|weekly limit|out of (?:extra )?usage|"
                           r"insufficient_quota|quota exceeded|exceeded your (?:current )?quota|limite de uso", re.I)


def _previsao(texto: str) -> str:
    """Quando a mensagem diz a hora em que o limite volta, devolve esse trecho (ex.: "3pm", "in 2 hours")."""
    m = re.search(r"limit reached\|(\d{9,})", texto)
    if m:
        from datetime import datetime
        return datetime.fromtimestamp(int(m.group(1))).strftime("%d/%m às %H:%M")
    m = re.search(r"resets?\s+(?:at\s+)?([^\n·|\"}]{1,40})", texto, re.I) or \
        re.search(r"try again ((?:in|at) [^\n.\"}]{1,40})", texto, re.I)
    return m.group(1).strip() if m else ""


def verificar_limite(agente: str, *textos) -> None:
    """Levanta LimiteUso se algum dos textos for a mensagem de limite de uso da CLI."""
    texto = "\n".join(str(t) for t in textos if t)
    if not _SINAL_LIMITE.search(texto):
        return
    prev = _previsao(texto)
    raise LimiteUso(f"Limite de uso do {agente} atingido" + (f" (previsão de volta: {prev})" if prev else "") + ".")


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


TIPOS_GEPETO = {
    "revisao_inicial": "Revisão inicial completa do documento.",
    "validacao_correcoes": "Validação das correções feitas pelo Claudinho: confira os pontos tratados e as regressões "
                           "diretamente relacionadas. Não repita toda a revisão.",
    "validacao_decisoes": "Validação da aplicação das decisões da Fontenelli no documento e das regressões "
                          "diretamente relacionadas. Não repita toda a revisão.",
    "teste_prototipo": "Teste funcional das alterações do protótipo autorizadas pela Fontenelli (teste o "
                       "comportamento e analise o git diff). Não revise o documento nesta tarefa.",
    "ajuste_decisao": "A Fontenelli pediu ajustes nas suas solicitações de decisão (comentários abaixo). Reformule-as "
                      "em decisoes_pendentes, com evidência, proposta e alternativas.",
    "revalidacao_main": "A main mudou depois da revisão (arquivos abaixo). Verifique se as mudanças afetam o "
                        "documento ou as funcionalidades revisadas.",
}

TIPOS_CLAUDINHO = {
    "elaboracao": "Elaborar o documento no Word existente, conforme o escopo e os manuais.",
    "correcao_gepeto": "Corrigir o documento conforme os comentários e as correções do Gepeto listados abaixo.",
    "correcao_fontenelli": "Corrigir o documento conforme os comentários da Fontenelli listados abaixo "
                           "(têm prioridade sobre os do Gepeto).",
    "aplicar_decisoes": "Aplicar ao documento as decisões da Fontenelli listadas abaixo e as correções pendentes.",
    "implementar_prototipo": "Implementar no protótipo SOMENTE as alterações autorizadas listadas abaixo. Não altere "
                             "o documento Word nesta tarefa.",
    "ajuste_decisao": "A Fontenelli pediu ajustes nas suas solicitações de decisão (comentários abaixo). Reformule-as "
                      "em decisoes_pendentes.",
}


def _cabecalho(ctx: dict) -> str:
    rodada = ctx.get("rodada", 0)
    texto = f"Rodada automática de correção: {rodada} de {ctx.get('limite', configuracoes.limite_rodadas())}" \
        if rodada else "Rodada: revisão inicial (não conta como rodada de correção)"
    return (f"Documento: {ctx['documento']}\nVersão de referência: commit {ctx['versao']} (branch {ctx['branch']}; "
            f"alterações ainda sem commit fazem parte do trabalho)\n{texto}\n")


def prompt_gepeto(ctx: dict) -> str:
    return f"""Você é o Gepeto (Codex), revisor independente do AutoDoc.
Antes de tudo, leia auto-doc/AGENTS.md e siga-o, junto com {LEITURAS} e auto-doc/decisoes/.
Os documentos já aprovados em auto-doc/documentacao/cadastro/ (sufixo _aprovado) são a referência de linguagem,
estrutura, formatação e nível de detalhamento; não os altere.

Tarefa: {TIPOS_GEPETO.get(ctx['tipo'], ctx['tipo'])}
{_cabecalho(ctx)}{_bloco_lista('Conversas abertas no Word (preserve todos os comentários, sobretudo os da Fontenelli):', ctx.get('comentarios', []))}{_bloco_lista('Decisões de produto já tomadas pela Fontenelli (valem para todas as documentações):', ctx.get('decisoes_produto', []))}{_bloco_lista('Decisões e pedidos de ajuste da Fontenelli neste documento:', ctx.get('decisoes', []))}{_bloco_lista('Alterações do protótipo nesta tarefa:', ctx.get('alteracoes', []))}{_bloco_lista('Arquivos alterados na main depois da revisão:', ctx.get('arquivos_main', []))}
Regras desta tarefa:
- Não altere o texto do Word, o protótipo, os manuais, o contexto nem as decisões. Não renomeie arquivos, não faça commit.
- O Word é o lugar da revisão: todo apontamento documental vira comentário nativo, ancorado no trecho:
  python -m autodoc.word comentar --arquivo "{ctx['documento']}" --trecho "<texto exato do documento>" --texto "<problema, evidência e correção esperada>" --autor "{config.AUTOR_GEPETO}"
  Ver as conversas abertas: python -m autodoc.word listar --arquivo "{ctx['documento']}" --abertos
- Nas validações, para cada conversa aberta respondida pelo Claudinho: se a pendência foi resolvida, resolva a conversa
  (python -m autodoc.word resolver --arquivo "{ctx['documento']}" --id <id>); se não, responda na própria conversa
  explicando o que falta (python -m autodoc.word responder --arquivo "{ctx['documento']}" --id <id> --texto "..." --autor "{config.AUTOR_GEPETO}").
  Não resolva conversas iniciadas pela Fontenelli: ela resolve as dela.
- Questão documental que dependa da opinião da Fontenelli (regra não definida, ambiguidade que o contexto não resolve,
  divergência com o Claudinho): deixe no Word, em comentário ou resposta que comece com "Para a Fontenelli:". Não use
  decisoes_pendentes para isso.
- Teste no protótipo (index.html) o que estiver no escopo, no navegador, com o Playwright para Python já instalado,
  usando o Edge: sync_playwright().chromium.launch(channel="msedge", headless=True). Registre em
  testes_nao_executados o que não conseguiu testar.
- Não crie apontamentos de pouca relevância. Sugestões opcionais não bloqueiam a aprovação.
- decisoes_pendentes: SOMENTE alterações no protótipo que dependam de autorização da Fontenelli (tipo "prototipo"),
  com funcionalidade, problema, evidência, comportamento atual, alteração proposta, alternativas, impacto e, se a
  necessidade surgiu de um comentário do Word, o id dele em comentario_word ("" se não houver).
- resultado: "aprovado_tecnicamente" (sem pendências relevantes), "correcao_necessaria" (o Claudinho consegue corrigir),
  "consulta_fontenelli" (o que resta depende da opinião da Fontenelli e está no Word), "decisao_humana" (há
  alteração do protótipo a autorizar) ou "revisao_incompleta" (impedimento técnico).
- Para acompanhamento, mantenha uma lista de tarefas (plano) atualizada enquanto trabalha.
{_contrato()}"""


def prompt_claudinho(ctx: dict) -> str:
    return f"""Você é o Claudinho (Claude Code), redator do AutoDoc. Siga a seção "AutoDoc: Claudinho" do CLAUDE.md e
leia {LEITURAS} e auto-doc/decisoes/. Os documentos aprovados de Cadastros são a referência de linguagem, estrutura,
formatação e nível de detalhamento; não os altere.

Tarefa: {TIPOS_CLAUDINHO.get(ctx['tipo'], ctx['tipo'])}
{_cabecalho(ctx)}{_bloco_lista('Conversas a tratar (comentários do Word, com as respostas):', ctx.get('comentarios', []))}{_bloco_lista('Decisões de produto já tomadas pela Fontenelli (valem para todas as documentações):', ctx.get('decisoes_produto', []))}{_bloco_lista('Decisões e pedidos de ajuste da Fontenelli neste documento:', ctx.get('decisoes', []))}{_bloco_lista('Alterações do protótipo autorizadas:', ctx.get('alteracoes', []))}
Regras desta tarefa:
- Edite o Word no próprio arquivo (python-docx), preservando modelo, estilos, imagens e TODOS os comentários.
- Responda no próprio Word a cada conversa que você tratou, dizendo o que mudou ou por que não mudou:
  python -m autodoc.word responder --arquivo "{ctx['documento']}" --id <id> --texto "..." --autor "{config.AUTOR_CLAUDINHO}"
  Não resolva conversas (quem resolve é o Gepeto, depois de validar, ou a Fontenelli, nas dela).
  Ver as conversas abertas: python -m autodoc.word listar --arquivo "{ctx['documento']}" --abertos
- Questão que dependa da opinião da Fontenelli: responda na conversa começando com "Para a Fontenelli:".
- Não renomeie nem crie documentos. Não faça commit, merge nem push (o orquestrador faz isso após a aprovação).
- Só altere o protótipo na tarefa de implementação, e só no que foi autorizado. Liste em
  arquivos_prototipo_alterados só os arquivos do protótipo que você alterou NESTA tarefa (não os de alterações
  anteriores que já aparecem no git status).
- decisoes_pendentes: SOMENTE alterações no protótipo que dependam de autorização da Fontenelli, com comportamento
  atual e o id do comentário do Word relacionado em comentario_word ("" se não houver).
- resultado: "concluido" ou "impedimento".
- Para acompanhamento, mantenha uma lista de tarefas (TodoWrite) atualizada enquanto trabalha.
{_contrato()}"""


# ----- Resultado -----

def _extrair_json(texto: str) -> dict:
    texto = (texto or "").strip()
    try:
        return json.loads(texto)
    except json.JSONDecodeError:
        pass
    for b in reversed(re.findall(r"\{.*\}", texto, flags=re.S)):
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
    for d in base["decisoes_pendentes"]:
        d.setdefault("alternativas", [])
        d.setdefault("comportamento_atual", "")
        d.setdefault("comentario_word", "")
        d["tipo"] = "prototipo"
    return base


# ----- Eventos das CLIs (acompanhamento) -----

class Acompanhamento:
    """Interpreta os eventos JSONL das CLIs e informa o progresso (sem chamar as IAs)."""

    def __init__(self, ao_progresso: Progresso | None):
        self.ao_progresso = ao_progresso
        self.passos = 0
        self.atividade = "Iniciando"
        self.tarefas: list[tuple[str, bool]] = []
        self._lista_claude: dict[str, dict] = {}  # TaskCreate/TaskUpdate do Claude Code
        self.tokens = 0
        self._ultimo = 0.0

    def percentual(self) -> int | None:
        if not self.tarefas:
            return None
        feitas = sum(1 for _, ok in self.tarefas if ok)
        return min(99, int(100 * feitas / len(self.tarefas)))  # 100% só depois da validação do resultado

    def _avisar(self, forcar=False):
        if self.ao_progresso and (forcar or time.time() - self._ultimo > 2):
            self._ultimo = time.time()
            self.ao_progresso({"atividade": self.atividade[:160], "passos": self.passos,
                               "percentual": self.percentual(), "tokens": self.tokens or None})

    @staticmethod
    def _curto(texto: str) -> str:
        texto = " ".join(str(texto).split())
        return texto[:140]

    def evento_codex(self, ev: dict) -> None:
        tipo = ev.get("type", "")
        item = ev.get("item") or {}
        it = item.get("type") or item.get("item_type") or ""
        if tipo.startswith("item."):
            self.passos += tipo == "item.completed"
            if it == "command_execution":
                self.atividade = "Executando: " + self._curto(item.get("command", ""))
            elif it == "reasoning":
                self.atividade = "Analisando"
            elif it == "file_change":
                self.atividade = "Alterando arquivo"
            elif it == "agent_message":
                self.atividade = self._curto(item.get("text", "")) or self.atividade
            elif it == "todo_list":
                self.tarefas = [(t.get("text", ""), bool(t.get("completed"))) for t in item.get("items", [])]
                pend = next((t for t, ok in self.tarefas if not ok), None)
                if pend:
                    self.atividade = self._curto(pend)
        elif tipo == "turn.completed":
            uso = ev.get("usage") or {}
            self.tokens += int(uso.get("input_tokens", 0)) + int(uso.get("output_tokens", 0))
        self._avisar()

    def _tarefa_claude(self, nome: str, entrada: dict) -> None:
        """Lista de tarefas do Claude Code no formato novo: TaskCreate cria uma tarefa (ids 1, 2, 3… na ordem de
        criação) e TaskUpdate muda o status (pending, in_progress, completed, deleted) ou o título."""
        lista = self._lista_claude
        if nome == "TaskCreate":
            lista[str(len(lista) + 1)] = {"titulo": entrada.get("subject", ""), "status": "pending",
                                          "ativo": entrada.get("activeForm", "")}
        else:
            t = lista.get(str(entrada.get("taskId", "")))
            if t is None:
                return
            t["status"] = entrada.get("status") or t["status"]
            t["titulo"] = entrada.get("subject") or t["titulo"]
            t["ativo"] = entrada.get("activeForm") or t["ativo"]
        validas = [t for t in lista.values() if t["status"] != "deleted"]
        self.tarefas = [(t["titulo"], t["status"] == "completed") for t in validas]
        atual = next((t["ativo"] or t["titulo"] for t in validas if t["status"] == "in_progress"), None)
        if atual:
            self.atividade = self._curto(atual)

    def evento_claude(self, ev: dict) -> None:
        tipo = ev.get("type", "")
        if tipo == "assistant":
            for bloco in (ev.get("message") or {}).get("content", []):
                if bloco.get("type") == "tool_use":
                    self.passos += 1
                    nome, entrada = bloco.get("name", ""), bloco.get("input") or {}
                    if nome == "TodoWrite":
                        self.tarefas = [(t.get("content", ""), t.get("status") == "completed")
                                        for t in entrada.get("todos", [])]
                        atual = next((t.get("activeForm") or t.get("content") for t in entrada.get("todos", [])
                                      if t.get("status") == "in_progress"), None)
                        if atual:
                            self.atividade = self._curto(atual)
                    elif nome in ("TaskCreate", "TaskUpdate"):
                        self._tarefa_claude(nome, entrada)
                    elif nome == "Bash":
                        self.atividade = "Executando: " + self._curto(entrada.get("description")
                                                                       or entrada.get("command", ""))
                    elif nome in ("Edit", "Write"):
                        self.atividade = "Editando " + Path(entrada.get("file_path", "")).name
                    elif nome == "Read":
                        self.atividade = "Lendo " + Path(entrada.get("file_path", "")).name
                    else:
                        self.atividade = nome
                elif bloco.get("type") == "text" and bloco.get("text", "").strip():
                    self.atividade = self._curto(bloco["text"])
            uso = (ev.get("message") or {}).get("usage") or {}
            self.tokens += int(uso.get("output_tokens", 0))
        elif tipo == "result":
            uso = ev.get("usage") or {}
            total = int(uso.get("input_tokens", 0)) + int(uso.get("output_tokens", 0)) + \
                int(uso.get("cache_read_input_tokens", 0)) + int(uso.get("cache_creation_input_tokens", 0))
            self.tokens = max(self.tokens, total)
        self._avisar()


# ----- Execução -----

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


def _rodar(cmd: list[str], entrada: str, pasta: Path, log: Path,
           ao_evento: Callable[[dict], None]) -> tuple[int, list[dict], str]:
    """Roda a CLI lendo os eventos JSONL à medida que saem. Devolve (código, eventos, erros)."""
    erros_arq = log.with_suffix(".erros.txt")
    with open(erros_arq, "w", encoding="utf-8") as erros, open(log, "w", encoding="utf-8") as saida:
        saida.write(f"$ {' '.join(cmd[:3])} …\n--- entrada ---\n{entrada}\n--- eventos ---\n")
        p = subprocess.Popen(cmd, cwd=str(pasta), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=erros,
                             text=True, encoding="utf-8", errors="replace", env=_ambiente(), creationflags=SEM_JANELA)
        estourou = threading.Event()

        def limite():
            if p.poll() is None:
                estourou.set()
                p.kill()
        relogio = threading.Timer(config.TEMPO_LIMITE_AGENTE, limite)
        relogio.start()
        try:
            p.stdin.write(entrada)
            p.stdin.close()
            eventos = []
            for linha in p.stdout:
                saida.write(linha)
                linha = linha.strip()
                if not linha.startswith("{"):
                    continue
                try:
                    ev = json.loads(linha)
                except json.JSONDecodeError:
                    continue
                eventos.append(ev)
                try:
                    ao_evento(ev)
                except Exception:  # noqa: BLE001 — o acompanhamento nunca derruba a tarefa
                    pass
            codigo = p.wait()
        finally:
            relogio.cancel()
    if estourou.is_set():
        raise ErroAgente(f"O agente passou do tempo limite ({config.TEMPO_LIMITE_AGENTE} s).")
    return codigo, eventos, erros_arq.read_text(encoding="utf-8", errors="replace")


def _simulado() -> bool:
    return os.environ.get("AUTODOC_AGENTES", config.MODO_AGENTES) == "simulado"


def gepeto(ctx: dict, pasta: Path, log: Path, ao_progresso: Progresso | None = None) -> dict:
    if _simulado():
        return Simulacao().gepeto(ctx, pasta, ao_progresso)
    ultima = log.with_suffix(".resposta.json")
    acomp = Acompanhamento(ao_progresso)
    cmd = [_executavel(config.CODEX_CMD), "exec", "--json", "--cd", str(pasta), "--sandbox", "workspace-write",
           "--output-schema", str(ESQUEMA), "-o", str(ultima), "-c", "shell_environment_policy.inherit=all", "-"]
    codigo, eventos, erros = _rodar(cmd, prompt_gepeto(ctx), pasta, log, acomp.evento_codex)
    if codigo != 0 or not ultima.exists():
        falhas = [e.get("message") or (e.get("error") or {}).get("message") for e in eventos
                  if e.get("type") in ("error", "turn.failed")]
        verificar_limite("Codex", erros, *falhas)
    if codigo != 0 and not ultima.exists():
        raise ErroAgente(f"Codex terminou com erro: {erros.strip()[-500:]}")
    if ultima.exists():
        texto = ultima.read_text(encoding="utf-8")
    else:
        msgs = [e.get("item", {}).get("text", "") for e in eventos if e.get("item", {}).get("type") == "agent_message"]
        texto = msgs[-1] if msgs else ""
    res = normalizar(_extrair_json(texto))
    res["tokens"] = acomp.tokens or None
    return res


def claudinho(ctx: dict, pasta: Path, log: Path, ao_progresso: Progresso | None = None) -> dict:
    if _simulado():
        return Simulacao().claudinho(ctx, pasta, ao_progresso)
    acomp = Acompanhamento(ao_progresso)
    ferramentas = ("Read,Edit,Write,Glob,Grep,TodoWrite,Bash(python *),Bash(python3 *),Bash(git status *),"
                   "Bash(git diff *),Bash(git log *)")
    cmd = [_executavel(config.CLAUDE_CMD), "-p", "--output-format", "stream-json", "--verbose",
           "--permission-mode", "acceptEdits", "--allowedTools", ferramentas]
    codigo, eventos, erros = _rodar(cmd, prompt_claudinho(ctx), pasta, log, acomp.evento_claude)
    final = next((e for e in reversed(eventos) if e.get("type") == "result"), None)
    texto_final = str((final or {}).get("result") or "")
    if codigo != 0 or not final or final.get("is_error") or "{" not in texto_final:
        verificar_limite("Claude", erros, texto_final)
    if codigo != 0 and not final:
        raise ErroAgente(f"Claude Code terminou com erro: {erros.strip()[-500:]}")
    if final and final.get("is_error"):
        raise ErroAgente(f"Claude Code terminou com erro: {str(final.get('result'))[-500:]}")
    res = normalizar(_extrair_json((final or {}).get("result", "")))
    res["tokens"] = acomp.tokens or None
    return res


def disponibilidade() -> dict:
    """Versão dos CLIs (sem chamar o modelo)."""
    info = {}
    for nome, cmd in (("Claude Code", config.CLAUDE_CMD), ("Codex CLI", config.CODEX_CMD)):
        caminho = shutil.which(cmd)
        if not caminho:
            info[nome] = None
            continue
        try:
            r = subprocess.run([caminho, "--version"], capture_output=True, text=True, timeout=30,
                               creationflags=SEM_JANELA)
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
    "espera": segundos de duração simulada (testes de paralelismo).
    Cada chamada consome o próximo passo do agente e é registrada em <roteiro>.chamadas.json.
    """

    _trava = threading.Lock()

    def __init__(self):
        self.roteiro = Path(os.environ["AUTODOC_SIMULACAO"])

    def _proximo(self, agente: str, ctx: dict) -> dict:
        with Simulacao._trava:
            dados = json.loads(self.roteiro.read_text(encoding="utf-8"))
            reg = self.roteiro.with_suffix(".chamadas.json")
            chamadas = json.loads(reg.read_text(encoding="utf-8")) if reg.exists() else []
            n = sum(1 for c in chamadas if c["agente"] == agente)
            passos = dados.get(agente, [])
            if n >= len(passos):
                raise ErroAgente(f"Simulação sem passo {n + 1} para {agente}")
            chamadas.append({"agente": agente, "tipo": ctx["tipo"], "ctx": ctx, "inicio": time.time()})
            reg.write_text(json.dumps(chamadas, ensure_ascii=False, indent=2), encoding="utf-8")
            return passos[n]

    @staticmethod
    def _esperar(passo: dict, ao_progresso: Progresso | None):
        if ao_progresso:
            ao_progresso({"atividade": "Simulação", "passos": 1, "percentual": None, "tokens": None})
        if passo.get("espera"):
            time.sleep(passo["espera"])
        if passo.get("limite"):  # simula a CLI parando por limite de uso
            verificar_limite("simulação", passo["limite"])

    def gepeto(self, ctx: dict, pasta: Path, ao_progresso: Progresso | None = None) -> dict:
        from . import word
        passo = self._proximo("gepeto", ctx)
        self._esperar(passo, ao_progresso)
        doc = pasta / ctx["documento"]
        for c in passo.get("comentarios", []):
            word.comentar(doc, c["trecho"], c["texto"], config.AUTOR_GEPETO)
        res = {k: v for k, v in passo.items() if k not in ("comentarios", "espera")}
        res.setdefault("comentarios_inseridos", len(passo.get("comentarios", [])))
        return normalizar(res)

    def claudinho(self, ctx: dict, pasta: Path, ao_progresso: Progresso | None = None) -> dict:
        import docx
        passo = self._proximo("claudinho", ctx)
        self._esperar(passo, ao_progresso)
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
        res = {k: v for k, v in passo.items() if k not in ("editar", "prototipo", "espera")}
        res.setdefault("arquivos_prototipo_alterados", [a["arquivo"] for a in passo.get("prototipo", [])])
        return normalizar(res)
