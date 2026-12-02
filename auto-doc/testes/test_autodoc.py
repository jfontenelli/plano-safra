"""Testes técnicos do AutoDoc: repositório Git de teste com remoto próprio e agentes SIMULADOS.
Não servem de evidência da integração real com o Claude Code e o Codex (ver o relatório de entrega)."""
from __future__ import annotations

import json
import threading
import time
from pathlib import Path

import docx
import pytest

from conftest import TALHOES, git, resultado, rodar_fila

from autodoc import agentes, config, configuracoes, estado, fluxo, inventario, orquestrador, word

PROJETO = Path(__file__).resolve().parents[2]
PLANTIO = "plano_safra/4_Planejamento_Plantio"


def doc(chave):
    return estado.carregar()["documentos"][chave]


def arquivo_trabalho(chave):
    return fluxo.caminho_trabalho(doc(chave))


def comentar_fontenelli(chave, texto):
    arq = arquivo_trabalho(chave)
    d = docx.Document(str(arq))
    d.add_comment(d.paragraphs[-1].runs, text=texto, author="Julyane Fontenelli")
    d.save(str(arq))


def decisao(funcionalidade="Excluir polígono", comentario_word=""):
    return {"tipo": "prototipo", "funcionalidade": funcionalidade, "problema": "p", "evidencia": "e",
            "comportamento_atual": "hoje faz X", "proposta": "x", "alternativas": ["y"], "impacto": "i",
            "documentos": [TALHOES], "comentario_word": comentario_word}


# ----- Inventário e status -----

def test_inventario_real_nomes_e_status():
    itens = {i["chave"]: i for i in inventario.varrer(PROJETO / "auto-doc" / "documentacao") if i["valido"]}
    t = itens["cadastro/2_Cadastro_Talhoes"]
    assert inventario.status_pelo_nome(t) == estado.AGUARDANDO_REVISAO
    assert inventario.nome_legivel("Cadastro_Talhoes") == "Cadastro de Talhões"
    assert inventario.status_pelo_nome(itens["menu_geral/0_menu_plano_safra"]) == estado.FINALIZADO
    assert inventario.status_pelo_nome(itens["cadastro/3_Culturas"]) == estado.AGUARDANDO_CRM
    assert inventario.status_pelo_nome(itens["plano_safra/4_Planejamento_Plantio"]) == estado.AGUARDANDO_EDICAO
    assert estado.STATUS == ["Aguardando edição", "Editando", "Aguardando revisão", "Revisando",
                             "Aguardando aprovação", "Aguardando CRM", "Finalizado"]
    assert [estado.RESPONSAVEL[s] for s in estado.STATUS] == ["Claudinho", "Claudinho", "Gepeto", "Gepeto",
                                                              "Fontenelli", "Fontenelli", "—"]


def test_migracao_do_estado_anterior(ambiente):
    inventario.sincronizar()
    with estado.alterar() as d:
        x = d["documentos"][ambiente.chave]
        x.update(status="Aguardando decisão da Fontenelli", gerenciado=True,
                 resultados=[{"correcoes_necessarias": ["c1", "c2"]}])
        d["documentos"]["cadastro/3_Culturas"]["status"] = "Aprovado"
        d["solicitacoes"].append({"id": "s1", "chave": ambiente.chave, "situacao": "recusada", "tipo": "decisao"})
    dados = estado.carregar()
    assert dados["documentos"][ambiente.chave]["correcoes_pendentes"] == ["c1", "c2"]
    assert dados["documentos"]["cadastro/3_Culturas"]["status"] == estado.AGUARDANDO_CRM
    assert dados["solicitacoes"][0]["situacao"] == "rejeitada" and dados["solicitacoes"][0]["solicitante"] == "gepeto"


def test_habilitados_por_modo(ambiente):
    docs = inventario.sincronizar()["documentos"]
    assert docs[ambiente.chave]["habilitado"] and docs[PLANTIO]["habilitado"]
    assert not docs["cadastro/3_Culturas"]["habilitado"]          # aprovado não volta à fila
    assert not docs["menu_geral/0_menu_plano_safra"]["habilitado"]  # .doc e finalizado
    configuracoes.salvar({"modo": "piloto"})
    docs = inventario.sincronizar()["documentos"]
    assert docs[ambiente.chave]["habilitado"] and not docs[PLANTIO]["habilitado"]
    assert estado.carregar()["fila"] == []  # nada começa sozinho


# ----- Word -----

def test_comentarios_nativos_e_arquivo_aberto(tmp_path):
    arq = tmp_path / "CH 00000_9_Teste.docx"
    d = docx.Document()
    d.add_paragraph("Primeira frase. A área geométrica é calculada.")
    d.save(str(arq))
    antes = [p.text for p in docx.Document(str(arq)).paragraphs]
    cid = word.comentar(arq, "área geométrica", "Diferenciar.", config.AUTOR_GEPETO)
    d = docx.Document(str(arq))
    d.add_comment(d.paragraphs[0].runs, text="Da Fontenelli", author="Julyane Fontenelli")
    d.save(str(arq))
    itens = word.listar(arq)
    assert [p.text for p in docx.Document(str(arq)).paragraphs] == antes
    assert next(i for i in itens if i["id"] == cid)["humano"] is False
    assert any(i["humano"] for i in itens)
    (tmp_path / "~$ 00000_9_Teste.docx").write_text("lock")
    assert word.aberto(arq)
    with pytest.raises(PermissionError):
        word.comentar(arq, "Primeira", "x", config.AUTOR_GEPETO)


# ----- Fluxo principal -----

def test_fluxo_completo(ambiente):
    a = ambiente
    a.definir_roteiro(
        gepeto=[resultado("correcao_necessaria", correcoes_necessarias=["Diferenciar as áreas"],
                          comentarios=[{"trecho": "área geométrica", "texto": "Diferenciar."}]),
                resultado("aprovado_tecnicamente"), resultado("aprovado_tecnicamente")],
        claudinho=[resultado("concluido", editar=[{"de": "é a área do talhão", "para": "é calculada"}]),
                   resultado("concluido")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.adicionar_a_fila(a.chave)  # já na fila
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_APROVACAO, d.get("impedimento")
    assert arquivo_trabalho(a.chave).name == "CH 00000_2_Cadastro_Talhoes_revisar_fontenelli.docx"
    assert git("rev-list", "--count", f"main..{d['branch']}", cwd=a.repo) == "0"  # nada de commit antes
    assert [(c["agente"], c["tipo"], c["ctx"]["rodada"]) for c in a.chamadas()] == [
        ("gepeto", "revisao_inicial", 0), ("claudinho", "correcao_gepeto", 1), ("gepeto", "validacao_correcoes", 1)]
    assert a.chamadas()[1]["ctx"]["comentarios"][-1] == {"correcao_necessaria": "Diferenciar as áreas"}

    # Enviar correções: só com comentário novo; Word aberto bloqueia
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.enviar_correcoes(a.chave)
    comentar_fontenelli(a.chave, "Usar o rótulo exato.")
    trava = arquivo_trabalho(a.chave).with_name("~$" + arquivo_trabalho(a.chave).name[2:])
    trava.write_text("x")
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.enviar_correcoes(a.chave)
    trava.unlink()
    assert fluxo.enviar_correcoes(a.chave) == 1
    t = estado.carregar()["fila"][-1]
    assert t["acao"] == "editar" and t["prioridade"] == 1 and doc(a.chave)["status"] == estado.AGUARDANDO_EDICAO
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO
    assert a.chamadas()[3]["tipo"] == "correcao_fontenelli" and a.chamadas()[3]["ctx"]["rodada"] == 0

    (Path(doc(a.chave)["worktree"]) / "solto.txt").write_text("fora")
    fluxo.aprovar(a.chave)
    assert doc(a.chave)["status"] == estado.PUBLICANDO
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_CRM, d.get("impedimento")
    git("fetch", "origin", cwd=a.repo)
    arquivos = git("ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo).splitlines()
    assert "auto-doc/documentacao/cadastro/CH 00000_2_Cadastro_Talhoes_aprovado.docx" in arquivos
    assert "solto.txt" not in arquivos
    assert git("branch", "--list", "doc/*", cwd=a.repo) == ""
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.registrar_chamado(a.chave, "00000")
    fluxo.registrar_chamado(a.chave, "123675")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.FINALIZADO
    git("fetch", "origin", cwd=a.repo)
    assert "auto-doc/documentacao/cadastro/Ch 123675_2_Cadastro_Talhoes.docx" in git(
        "ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo)
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.adicionar_a_fila(a.chave)  # finalizado não volta à fila
    assert git("branch", "--show-current", cwd=a.repo) == "trabalho"


def test_limite_de_tres_rodadas_e_configuravel(ambiente):
    a = ambiente
    corr = resultado("correcao_necessaria", correcoes_necessarias=["x"])
    a.definir_roteiro(gepeto=[corr] * 4, claudinho=[resultado("concluido")] * 3)
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_APROVACAO and d["etapa"] == "Pendências não resolvidas"
    assert d["pendencias_abertas"] == ["x"]
    assert [c["agente"] for c in a.chamadas()].count("claudinho") == 3
    assert [c["ctx"]["rodada"] for c in a.chamadas() if c["agente"] == "claudinho"] == [1, 2, 3]
    configuracoes.salvar({"limite_rodadas": 2})
    assert configuracoes.limite_rodadas() == 2


def test_encerramento_antecipado(ambiente):
    ambiente.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(ambiente.chave)
    rodar_fila()
    assert doc(ambiente.chave)["status"] == estado.AGUARDANDO_APROVACAO
    assert len(ambiente.chamadas()) == 1


def test_elaboracao_pelo_claudinho_vai_ao_gepeto(ambiente):
    ambiente.definir_roteiro(claudinho=[resultado("concluido")], gepeto=[resultado("aprovado_tecnicamente")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(PLANTIO)
    rodar_fila()
    assert [(c["agente"], c["tipo"]) for c in ambiente.chamadas()] == [("claudinho", "elaboracao"),
                                                                       ("gepeto", "revisao_inicial")]
    assert doc(PLANTIO)["status"] == estado.AGUARDANDO_APROVACAO


# ----- Decisões e protótipo -----

def test_decisoes_prototipo_e_publicacao(ambiente):
    a = ambiente
    a.definir_roteiro(
        gepeto=[resultado("decisao_humana", correcoes_necessarias=["c1"],
                          comentarios=[{"trecho": "Excluir apaga", "texto": "A mensagem difere do protótipo."}],
                          decisoes_pendentes=[decisao(comentario_word="0")]),
                resultado("aprovado_tecnicamente"),    # teste do protótipo
                resultado("aprovado_tecnicamente")],   # validação das decisões
        claudinho=[resultado("concluido", prototipo=[{"arquivo": "js/app.js", "conteudo": "// ajustado\n"}]),
                   # ao aplicar as decisões, cita de novo o arquivo já autorizado (segue no git status): não é impedimento
                   resultado("concluido", arquivos_prototipo_alterados=["js/app.js"])])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_DECISAO
    sol = estado.carregar()["solicitacoes"][0]
    assert sol["tipo"] == "prototipo" and sol["comentario_word"] == "0" and sol["comportamento_atual"] == "hoje faz X"
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.decidir(a.chave, sol["id"], "ajustes", "")  # ajuste exige comentário
    fluxo.decidir(a.chave, sol["id"], "autorizar", "Pode ajustar")
    assert estado.carregar()["alteracoes_prototipo"][0]["estado"] == "em_implementacao"
    rodar_fila()  # Claudinho implementa, Gepeto testa
    dados = estado.carregar()
    assert dados["alteracoes_prototipo"][0]["estado"] == "aguardando_aprovacao"
    assert dados["documentos"][a.chave]["etapa"] == "Aprovação do protótipo"
    fluxo.aprovar_prototipo(dados["alteracoes_prototipo"][0]["id"], True)
    rodar_fila()  # Claudinho aplica, Gepeto valida
    tipos = [(c["agente"], c["tipo"]) for c in a.chamadas()]
    assert tipos == [("gepeto", "revisao_inicial"), ("claudinho", "implementar_prototipo"),
                     ("gepeto", "teste_prototipo"), ("claudinho", "aplicar_decisoes"), ("gepeto", "validacao_decisoes")]
    ctx = a.chamadas()[3]["ctx"]
    assert {"correcao_necessaria": "c1"} in ctx["comentarios"]
    assert any(c.get("texto") == "A mensagem difere do protótipo." for c in ctx["comentarios"])  # conversa do Word
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO
    fluxo.aprovar(a.chave)
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_CRM, doc(a.chave).get("impedimento")
    git("fetch", "origin", cwd=a.repo)
    assert git("show", "origin/main:js/app.js", cwd=a.repo) == "// ajustado"


def test_conversas_no_word_e_consulta_a_fontenelli(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("consulta_fontenelli", comentarios=[
        {"trecho": "área geométrica", "texto": "Para a Fontenelli: a regra da área não está definida."}])])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_APROVACAO and d["etapa"] == "Comentários para a Fontenelli"
    assert d["conversas_abertas"] == 1 and d["conversas_fontenelli"] == 1
    assert estado.carregar()["solicitacoes"] == []  # nada no AutoDoc: a questão está no Word
    arq = arquivo_trabalho(a.chave)
    cid = word.conversas(arq)[0]["id"]
    rid = word.responder(arq, cid, "Vale a área do polígono.", "Julyane Fontenelli")
    assert word.conversas(arq)[0]["respostas"][0]["id"] == rid
    assert fluxo.enviar_correcoes(a.chave) == 1  # a resposta dela é um comentário novo
    word.resolver(arq, cid)
    assert word.conversas(arq, so_abertas=True) == []


def test_migracao_das_decisoes_documentais_para_o_word(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    with estado.alterar() as d:
        estado.mudar_status(d, a.chave, estado.AGUARDANDO_DECISAO)
        estado.nova_solicitacao(d, a.chave, {"tipo": "decisao", "funcionalidade": "Excluir polígono",
                                             "problema": "Regra?", "evidencia": "e", "proposta": "x"}, "gepeto")
    assert fluxo.migrar_decisoes_documentais(a.chave) == 1
    sol = estado.carregar()["solicitacoes"][0]
    assert sol["situacao"] == "migrada_word" and sol["comentario_word"]
    c = next(c for c in word.conversas(arquivo_trabalho(a.chave)) if str(c["id"]) == sol["comentario_word"])
    assert c["texto"].startswith("Para a Fontenelli:") and "Excluir" in c["trecho"]
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO


def test_solicitar_ajustes_volta_ao_solicitante(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("decisao_humana", decisoes_pendentes=[decisao()]),
                              resultado("decisao_humana", decisoes_pendentes=[decisao("Excluir polígono v2")])])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    sid = estado.carregar()["solicitacoes"][0]["id"]
    fluxo.decidir(a.chave, sid, "ajustes", "Traga a alternativa B")
    rodar_fila()
    sols = estado.carregar()["solicitacoes"]
    assert sols[0]["situacao"] == "reformulada" and sols[1]["situacao"] == "pendente"
    assert a.chamadas()[1]["tipo"] == "ajuste_decisao"
    assert a.chamadas()[1]["ctx"]["decisoes"][0]["comentario_fontenelli"] == "Traga a alternativa B"


def test_prototipo_alterado_sem_autorizacao(ambiente):
    ambiente.definir_roteiro(
        claudinho=[resultado("concluido", prototipo=[{"arquivo": "js/app.js", "conteudo": "// indevido\n"}])])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(PLANTIO)
    rodar_fila()
    d = doc(PLANTIO)
    assert d["status"] == estado.IMPEDIMENTO and "fora de uma alteração autorizada" in d["impedimento"]


# ----- Filas -----

def test_filas_paralelas_sem_o_mesmo_documento(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente", espera=8)],
                      claudinho=[resultado("concluido", espera=8)])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)   # Gepeto
    fluxo.adicionar_a_fila(PLANTIO)   # Claudinho
    parar = threading.Event()
    th = threading.Thread(target=orquestrador.laco, args=(parar,), daemon=True)
    th.start()
    fim = time.time() + 60
    while time.time() < fim and not (doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO
                                     and doc(PLANTIO)["status"] == estado.AGUARDANDO_REVISAO):
        time.sleep(0.3)
    parar.set()
    th.join(timeout=30)
    inicios = sorted(c["inicio"] for c in a.chamadas()[:2])
    # os dois trabalharam ao mesmo tempo: o segundo começou antes de o primeiro terminar (8 s)
    assert len(a.chamadas()) == 2 and inicios[1] - inicios[0] < 6
    # Nunca dois passos do mesmo documento ao mesmo tempo
    with estado.alterar() as dados:
        estado.enfileirar(dados, a.chave, "editar", tipo="correcao_gepeto")
        estado.enfileirar(dados, a.chave, "revisar", tipo="validacao_correcoes")
        dados["fila"][-1]["situacao"] = "executando"
    assert orquestrador._escolher(estado.carregar(), "claudinho") is None


def test_prioridade_e_organizacao_da_fila(ambiente):
    inventario.sincronizar()
    with estado.alterar() as d:
        d["documentos"]["cadastro/1_Cadastro_Safra"]["status"] = estado.AGUARDANDO_EDICAO
        d["documentos"]["cadastro/1_Cadastro_Safra"]["habilitado"] = True
    fluxo.adicionar_a_fila(PLANTIO)
    fluxo.adicionar_a_fila("cadastro/1_Cadastro_Safra")
    fluxo.priorizar("cadastro/1_Cadastro_Safra", 1)
    ordem = [t["chave"] for t in estado.pendentes(estado.carregar(), "claudinho")]
    assert ordem == ["cadastro/1_Cadastro_Safra", PLANTIO]
    fluxo.retirar_da_fila(PLANTIO)
    assert [t["chave"] for t in estado.pendentes(estado.carregar(), "claudinho")] == ["cadastro/1_Cadastro_Safra"]
    fluxo.adicionar_a_fila(PLANTIO)  # volta com o mesmo passo
    assert estado.pendentes(estado.carregar(), "claudinho")[-1]["params"] == {"tipo": "elaboracao"}


def test_documento_aguardando_nao_bloqueia_os_demais(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("decisao_humana", decisoes_pendentes=[decisao()]),
                              resultado("aprovado_tecnicamente")],
                      claudinho=[resultado("concluido")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_DECISAO
    fluxo.adicionar_a_fila(PLANTIO)
    rodar_fila()
    assert doc(PLANTIO)["status"] == estado.AGUARDANDO_APROVACAO


def test_word_aberto_adia_sem_impedimento(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente")])
    inventario.sincronizar()
    pasta = a.repo / "auto-doc" / "documentacao" / "cadastro"
    trava = pasta / ("~$" + TALHOES[2:])
    trava.write_text("lock")
    fluxo.adicionar_a_fila(a.chave)
    orquestrador.executar_uma()
    t = estado.carregar()["fila"][0]
    assert t["situacao"] == "pendente" and "aberto no Word" in t["aviso"] and t.get("adiada_ate")
    assert doc(a.chave)["status"] == estado.AGUARDANDO_REVISAO
    trava.unlink()
    with estado.alterar() as d:
        d["fila"][0].pop("adiada_ate")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO


def test_limite_de_uso_pausa_a_fila_ate_retomar(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[{"limite": "You've hit your limit · resets 3pm (America/Sao_Paulo)"},
                              resultado("aprovado_tecnicamente")])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    orquestrador.executar_uma()
    t = estado.carregar()["fila"][0]
    assert t["situacao"] == "pendente" and t["prioridade"] == 1 and "Limite de uso" in t["aviso"]
    assert doc(a.chave)["status"] == estado.AGUARDANDO_REVISAO  # sem impedimento
    assert "3pm" in configuracoes.limite_uso("gepeto")["mensagem"]
    assert configuracoes.limite_uso("claudinho") is None  # o Claudinho continua
    assert orquestrador.pegar("gepeto") is None  # nada começa até a Fontenelli retomar
    configuracoes.retomar("gepeto")
    assert configuracoes.limite_uso("gepeto") is None
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO


def test_mensagens_de_limite_das_clis():
    with pytest.raises(agentes.LimiteUso, match="previsão de volta: in 2 hours"):
        agentes.verificar_limite("Codex", "You've hit your usage limit. Upgrade to Pro or try again in 2 hours.")
    with pytest.raises(agentes.LimiteUso, match=r"previsão de volta: \d\d/\d\d às \d\d:\d\d"):
        agentes.verificar_limite("Claude", "Claude AI usage limit reached|1796200000")
    with pytest.raises(agentes.LimiteUso, match=r"Claude atingido\.$"):
        agentes.verificar_limite("Claude", "Usage limit reached for your plan")
    with pytest.raises(agentes.LimiteUso, match=r"previsão de volta: 12:40pm \(America/Cuiaba\)"):  # mensagem real
        agentes.verificar_limite("Claude", "You've hit your 5-hour limit · resets 12:40pm (America/Cuiaba)")
    with pytest.raises(agentes.LimiteUso):
        agentes.verificar_limite("Claude", "You've hit your weekly limit · resets Dec 7")
    agentes.verificar_limite("Claude", "Erro de rede", "")  # outro erro: segue como impedimento


def test_recuperacao_apos_reinicializacao(ambiente):
    inventario.sincronizar()
    fluxo.adicionar_a_fila(ambiente.chave)
    with estado.alterar() as d:
        d["fila"][0]["situacao"] = "executando"
        estado.mudar_status(d, ambiente.chave, estado.REVISANDO)
    orquestrador.recuperar_interrompidas()
    t = estado.carregar()["fila"][0]
    assert t["situacao"] == "pendente" and t["prioridade"] == 1
    assert doc(ambiente.chave)["status"] == estado.AGUARDANDO_REVISAO


# ----- Publicação -----

def _ate_aprovacao(a):
    a.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente")] * 3)
    inventario.sincronizar()
    fluxo.adicionar_a_fila(a.chave)
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_APROVACAO


def _commit_na_main(a, nome, arquivo, conteudo):
    outro = a.tmp / nome
    git("clone", str(a.remoto), str(outro), cwd=a.tmp)
    git("config", "user.name", "Outro", cwd=outro)
    git("config", "user.email", "o@exemplo.invalid", cwd=outro)
    alvo = outro / arquivo
    if alvo.suffix == ".docx":
        d = docx.Document(str(alvo))
        d.add_paragraph(conteudo)
        d.save(str(alvo))
    else:
        alvo.write_text(conteudo, encoding="utf-8")
    git("commit", "-am", "concorrente", cwd=outro)
    git("push", "origin", "main", cwd=outro)


def test_main_mudou_o_prototipo_pede_decisao(ambiente):
    a = ambiente
    _ate_aprovacao(a)
    _commit_na_main(a, "o1", "js/app.js", "// mudou na main\n")
    fluxo.aprovar(a.chave)
    from autodoc import git_ops
    git_ops.atualizar_main()
    rodar_fila()
    sol = estado.carregar()["solicitacoes"][-1]
    assert sol["tipo"] == "publicacao" and "js/app.js" in sol["evidencia"] and sol["solicitante"] == "autodoc"
    fluxo.decidir(a.chave, sol["id"], "autorizar")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_CRM, doc(a.chave).get("impedimento")


def test_conflito_preserva_branch_e_retoma(ambiente):
    a = ambiente
    _ate_aprovacao(a)
    _commit_na_main(a, "o2", f"auto-doc/documentacao/cadastro/{TALHOES}", "na main")
    word.comentar(arquivo_trabalho(a.chave), "Permitir a consulta", "ok", "Julyane Fontenelli")
    fluxo.aprovar(a.chave)
    rodar_fila()
    sol = estado.carregar()["solicitacoes"][-1]
    fluxo.decidir(a.chave, sol["id"], "autorizar")  # publicar mesmo assim
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.IMPEDIMENTO and "preservados" in d["impedimento"]
    assert git("branch", "--list", "doc/2-cadastro-talhoes", cwd=a.repo) != ""
    assert Path(d["worktree"]).exists() and d["acao_para_retomar"]["acao"] == "publicar"
    fluxo.retomar(a.chave)
    assert estado.carregar()["fila"][-1]["acao"] == "publicar"


def test_registrar_chamado_de_aprovado_fora_do_autodoc(ambiente):
    a = ambiente
    inventario.sincronizar()
    ch = "cadastro/1_Cadastro_Safra"
    fluxo.registrar_chamado(ch, "123700")
    rodar_fila()
    assert doc(ch)["status"] == estado.FINALIZADO
    git("fetch", "origin", cwd=a.repo)
    assert "auto-doc/documentacao/cadastro/Ch 123700_1_Cadastro_Safra.docx" in git(
        "ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo)
    inventario.sincronizar()
    assert doc(ch)["status"] == estado.FINALIZADO


# ----- Acompanhamento dos agentes (eventos das CLIs, sem chamar as IAs) -----

def test_acompanhamento_pelos_eventos():
    recebidos = []
    ac = agentes.Acompanhamento(recebidos.append)
    ac._ultimo = -1e9
    ac.evento_codex({"type": "item.completed", "item": {"type": "todo_list", "items": [
        {"text": "Ler manuais", "completed": True}, {"text": "Testar importação", "completed": False}]}})
    assert recebidos[-1]["percentual"] == 50 and recebidos[-1]["atividade"] == "Testar importação"
    ac.evento_codex({"type": "turn.completed", "usage": {"input_tokens": 1000, "output_tokens": 200}})
    assert ac.tokens == 1200
    ac2 = agentes.Acompanhamento(None)
    ac2.evento_claude({"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "TodoWrite", "input": {
        "todos": [{"content": "a", "status": "completed"}, {"content": "b", "status": "completed"}]}}]}})
    assert ac2.percentual() == 99  # 100% só depois da validação
    assert agentes.Acompanhamento(None).percentual() is None  # sem lista: barra indeterminada
    ac3 = agentes.Acompanhamento(None)  # formato novo do Claude Code: TaskCreate e TaskUpdate
    for i, titulo in enumerate(["Ler o Word", "Escrever", "Revisar", "Sobra"], 1):
        ac3.evento_claude({"type": "assistant", "message": {"content": [
            {"type": "tool_use", "name": "TaskCreate", "input": {"subject": titulo}}]}})
    for mud in ({"taskId": "1", "status": "completed"}, {"taskId": "2", "status": "in_progress"},
                {"taskId": "4", "status": "deleted"}):
        ac3.evento_claude({"type": "assistant", "message": {"content": [
            {"type": "tool_use", "name": "TaskUpdate", "input": mud}]}})
    assert ac3.percentual() == 33 and ac3.atividade == "Escrever"


def test_prompts_contrato_e_rodadas():
    ctx = {"tipo": "validacao_correcoes", "documento": "auto-doc/x.docx", "branch": "doc/x", "versao": "abc",
           "rodada": 2, "limite": 3, "comentarios": [], "decisoes": []}
    p = agentes.prompt_gepeto(ctx)
    assert "Rodada automática de correção: 2 de 3" in p and "Não repita toda a revisão" in p
    assert "decisoes_pendentes" in p and "alternativas" in p
    esquema = json.loads(agentes.ESQUEMA.read_text(encoding="utf-8"))
    item = esquema["properties"]["decisoes_pendentes"]["items"]
    assert set(item["required"]) == set(item["properties"]) and "alternativas" in item["required"]


def test_estado_com_gravacoes_concorrentes(ambiente):
    with estado.alterar() as dados:
        dados["contador"] = 0

    def somar():
        for _ in range(25):
            with estado.alterar() as dados:
                dados["contador"] = dados.get("contador", 0) + 1
    ths = [threading.Thread(target=somar) for _ in range(4)]
    [t.start() for t in ths]
    [t.join() for t in ths]
    assert estado.carregar()["contador"] == 100


# ----- Interface -----

def _app():
    from streamlit.testing.v1 import AppTest
    return AppTest.from_file(str(PROJETO / "auto-doc" / "interface" / "app.py"), default_timeout=90)


def test_interface_documentacoes(ambiente):
    at = _app().run()
    assert not at.exception, at.exception
    rotulos = [b.label for b in at.button]
    assert [r for r in rotulos if r.startswith("Filtrar:")] == [
        "Filtrar: Todos", "Filtrar: Na fila", "Filtrar: Aguardando aprovação", "Filtrar: Aguardando CRM",
        "Filtrar: Finalizados", "Filtrar: Editando", "Filtrar: Revisando"]
    assert rotulos.count("Adicionar à fila") == 2          # Talhões (revisão) e Plantio (edição)
    assert rotulos.count("Registrar chamado") == 2         # aprovados aguardando CRM
    assert "Organizar fila" in rotulos and "Pausar" in rotulos
    assert at.multiselect(key="f_status").options == estado.STATUS
    at.button(key="btn_crm").click().run()
    assert at.multiselect(key="f_status").value == ["Aguardando CRM"]
    assert [b.label for b in at.button].count("Adicionar à fila") == 0
    at.button(key="limpar_filtros").click().run()
    at.button(key=f"add_{ambiente.chave}").click().run()
    assert not at.exception
    assert estado.carregar()["fila"][0]["acao"] == "revisar"
    at.button(key="btn_fila").click().run()
    assert at.multiselect(key="f_status").value == ["Aguardando edição", "Aguardando revisão"]
    assert [b.label for b in at.button].count("Adicionar à fila") == 0


def test_interface_paginas(ambiente):
    from streamlit.testing.v1 import AppTest
    ambiente.definir_roteiro(gepeto=[resultado("decisao_humana", decisoes_pendentes=[decisao(),
                                                                                    decisao("Importar geometria")])])
    inventario.sincronizar()
    fluxo.adicionar_a_fila(ambiente.chave)
    rodar_fila()
    interface = PROJETO / "auto-doc" / "interface"
    for pagina in ("decisoes", "prototipo", "fluxo_trabalho", "pagina_configuracoes"):
        script = chr(10).join(["import sys", f"sys.path.insert(0, r'{config.SRC}')",
                             f"sys.path.insert(0, r'{interface}')", "import paginas", f"paginas.{pagina}()", ""])
        at = AppTest.from_string(script, default_timeout=90).run()
        assert not at.exception, (pagina, at.exception)
        if pagina == "decisoes":
            assert [b.label for b in at.button].count("Autorizar") == 2
            assert "Solicitar ajustes" in [b.label for b in at.button]
            at.text_area(key=f"com_{estado.carregar()['solicitacoes'][0]['id']}").input("ok")
            at.button(key=f"aut_{estado.carregar()['solicitacoes'][0]['id']}").click().run()
            assert estado.carregar()["solicitacoes"][0]["situacao"] == "autorizada"
    import fluxograma
    svg = fluxograma.svg(configuracoes.limite_rodadas(), {"superficie": "#191F2A", "texto": "#E2E8F0",
                                                          "secundario": "#94A3B8"})
    assert "até 3 rodadas" in svg and "Publicação no Git" in svg and "Implementação" in svg
