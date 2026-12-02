"""Testes técnicos do AutoDoc (repositório de teste e agentes simulados)."""
from __future__ import annotations

import json
import threading
from pathlib import Path

import docx
import pytest

from conftest import TALHOES, git, resultado, rodar_fila

from autodoc import agentes, config, estado, fluxo, inventario, orquestrador, word

PROJETO = Path(__file__).resolve().parents[2]


def enfileirar(chave, acao, **params):
    with estado.alterar() as dados:
        estado.enfileirar(dados, chave, acao, **params)


def doc(chave):
    return estado.carregar()["documentos"][chave]


def arquivo_trabalho(a):
    d = doc(a.chave)
    return Path(d["worktree"]) / d["arquivo_trabalho"]


# ----- Inventário -----

def test_inventario_dos_documentos_reais_somente_leitura():
    itens = {i["arquivo"]: i for i in inventario.varrer(PROJETO / "auto-doc" / "documentacao")}
    talhoes = next(i for i in itens.values() if i.get("chave") == "cadastro/2_Cadastro_Talhoes")
    assert talhoes["etapa"] == "revisar_gepeto"
    assert inventario.status_pelo_nome(talhoes) == estado.AGUARDANDO_GEPETO
    assert all(i["valido"] for i in itens.values()), [i["arquivo"] for i in itens.values() if not i["valido"]]
    menu = next(i for i in itens.values() if i["arquivo"].startswith("Ch 123675"))
    assert inventario.status_pelo_nome(menu) == estado.CONCLUIDO
    assert inventario.nome_branch(talhoes) == "doc/2-cadastro-talhoes"
    assert inventario.nome_final(talhoes, "123675") == "Ch 123675_2_Cadastro_Talhoes.docx"


def test_sincronizar_e_habilitados(ambiente):
    dados = inventario.sincronizar()
    docs = dados["documentos"]
    assert docs[ambiente.chave]["status"] == estado.AGUARDANDO_GEPETO
    assert docs[ambiente.chave]["habilitado"] is True
    assert docs["cadastro/3_Culturas"]["status"] == estado.AGUARDANDO_CRM
    assert docs["cadastro/3_Culturas"]["habilitado"] is False
    assert docs["menu_geral/0_menu_plano_safra"]["status"] == estado.CONCLUIDO
    assert docs["plano_safra/4_Planejamento_Plantio"]["status"] == estado.AGUARDANDO_ELABORACAO
    assert not any(d.get("gerenciado") for d in docs.values())
    assert dados["fila"] == []  # abrir o AutoDoc não processa nada


# ----- Word -----

def test_comentarios_nativos_e_arquivo_aberto(tmp_path):
    arq = tmp_path / "CH 00000_9_Teste.docx"
    d = docx.Document()
    d.add_paragraph("Primeira frase. A área geométrica é calculada.")
    d.save(str(arq))
    texto_antes = [p.text for p in docx.Document(str(arq)).paragraphs]
    cid = word.comentar(arq, "área geométrica", "Diferenciar da área cadastrada.", config.AUTOR_GEPETO)
    d = docx.Document(str(arq))
    d.add_comment(d.paragraphs[0].runs, text="Comentário da Fontenelli", author="Julyane Fontenelli")
    d.save(str(arq))
    itens = word.listar(arq)
    assert [p.text for p in docx.Document(str(arq)).paragraphs] == texto_antes  # texto não muda
    g = next(i for i in itens if i["id"] == cid)
    assert g["humano"] is False and "área geométrica" in g["trecho"]
    assert any(i["humano"] and i["autor"] == "Julyane Fontenelli" for i in itens)
    with pytest.raises(ValueError):
        word.comentar(arq, "trecho inexistente", "x", config.AUTOR_GEPETO)
    assert word.aberto(arq) is False
    (tmp_path / "~$ 00000_9_Teste.docx").write_text("lock")
    assert word.aberto(arq) is True
    with pytest.raises(PermissionError):
        word.comentar(arq, "Primeira", "x", config.AUTOR_GEPETO)


# ----- Fluxo completo -----

def test_fluxo_completo_ate_o_chamado(ambiente):
    a = ambiente
    a.definir_roteiro(
        gepeto=[
            resultado("correcao_necessaria", correcoes_necessarias=["Diferenciar as áreas"],
                      comentarios=[{"trecho": "área geométrica", "texto": "Diferenciar da área cadastrada."}]),
            resultado("aprovado_tecnicamente"),
            resultado("aprovado_tecnicamente"),
        ],
        claudinho=[
            resultado("concluido", editar=[{"de": "é a área do talhão", "para": "é calculada a partir do polígono"}]),
            resultado("concluido", editar=[{"de": "apaga o polígono", "para": "exclui o polígono"}]),
        ])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()

    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_FONTENELLI, d.get("impedimento")
    assert d["branch"] == "doc/2-cadastro-talhoes"
    arq = arquivo_trabalho(a)
    assert arq.name == "CH 00000_2_Cadastro_Talhoes_revisar_fontenelli.docx"
    assert "calculada a partir do polígono" in " ".join(p.text for p in docx.Document(str(arq)).paragraphs)
    assert git("rev-list", "--count", f"main..{d['branch']}", cwd=a.repo) == "0"  # nenhum commit antes da aprovação
    tipos = [(c["agente"], c["tipo"]) for c in a.chamadas()]
    assert tipos == [("gepeto", "revisao_inicial"), ("claudinho", "correcao_gepeto"),
                     ("gepeto", "validacao_correcoes")]
    # O comentário do Gepeto foi passado ao Claudinho
    assert a.chamadas()[1]["ctx"]["comentarios"][0]["autor"] == config.AUTOR_GEPETO

    # Revisão humana: comentário da Fontenelli no Word
    dd = docx.Document(str(arq))
    dd.add_comment(dd.paragraphs[-1].runs, text="Usar o rótulo exato do botão.", author="Julyane Fontenelli")
    dd.save(str(arq))
    enfileirar(a.chave, "comentarios_fontenelli")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_FONTENELLI
    humano = next(c for c in word.listar(arquivo_trabalho(a)) if c["humano"])
    assert humano["id"] in d["comentarios_tratados"]
    assert a.chamadas()[3]["tipo"] == "correcao_fontenelli"
    assert a.chamadas()[3]["ctx"]["comentarios"][0]["texto"] == "Usar o rótulo exato do botão."

    # Sem comentário novo: nada é chamado
    n = len(a.chamadas())
    enfileirar(a.chave, "comentarios_fontenelli")
    rodar_fila()
    assert len(a.chamadas()) == n and doc(a.chave)["status"] == estado.AGUARDANDO_FONTENELLI

    # Arquivo que não é da documentação não entra no commit
    (Path(d["worktree"]) / "rascunho-solto.txt").write_text("não é da documentação")
    enfileirar(a.chave, "aprovar")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_CRM, d.get("impedimento")
    git("fetch", "origin", cwd=a.repo)
    arquivos = git("ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo).splitlines()
    assert "auto-doc/documentacao/cadastro/CH 00000_2_Cadastro_Talhoes_aprovado.docx" in arquivos
    assert f"auto-doc/documentacao/cadastro/{TALHOES}" not in arquivos
    assert "rascunho-solto.txt" not in arquivos
    assert git("branch", "--list", "doc/2-cadastro-talhoes", cwd=a.repo) == ""
    assert not Path(d["worktree"] or "inexistente").exists()
    assert "doc/2-cadastro-talhoes" not in git("worktree", "list", cwd=a.repo)

    # Registro do chamado e nome final
    enfileirar(a.chave, "registrar_crm", numero="123675")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.CONCLUIDO, d.get("impedimento")
    git("fetch", "origin", cwd=a.repo)
    arquivos = git("ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo).splitlines()
    assert "auto-doc/documentacao/cadastro/Ch 123675_2_Cadastro_Talhoes.docx" in arquivos
    assert not any("_aprovado" in f and "Talhoes" in f for f in arquivos)
    # A pasta de trabalho da Fontenelli continua na branch dela, sem alterações
    assert git("branch", "--show-current", cwd=a.repo) == "trabalho"


def test_limite_de_duas_rodadas(ambiente):
    a = ambiente
    corr = resultado("correcao_necessaria", correcoes_necessarias=["x"])
    a.definir_roteiro(gepeto=[corr, corr, corr], claudinho=[resultado("concluido"), resultado("concluido")])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_FONTENELLI
    assert "Limite de 2 rodadas" in d["historico"][-1]["detalhe"]
    agentes_chamados = [c["agente"] for c in a.chamadas()]
    assert agentes_chamados.count("gepeto") == 3 and agentes_chamados.count("claudinho") == 2


def test_alteracao_do_prototipo_autorizada(ambiente):
    a = ambiente
    pedido = {"tipo": "prototipo", "funcionalidade": "Excluir polígono", "problema": "Mensagem diferente do doc",
              "evidencia": "teste no navegador", "proposta": "Ajustar a mensagem", "impacto": "baixo",
              "documentos": [TALHOES]}
    a.definir_roteiro(
        gepeto=[resultado("decisao_humana", decisoes_pendentes=[pedido]), resultado("aprovado_tecnicamente")],
        claudinho=[resultado("concluido", prototipo=[{"arquivo": "js/app.js", "conteudo": "// ajustado\n"}])])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_DECISAO
    sol = estado.carregar()["solicitacoes"][0]
    assert sol["situacao"] == "pendente" and sol["tipo"] == "prototipo"

    assert fluxo.decidir(a.chave, sol["id"], True, "Pode ajustar; manter o texto do doc.") is True
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.AGUARDANDO_FONTENELLI, d.get("impedimento")
    assert d["arquivos_prototipo"] == ["js/app.js"]
    ctx = a.chamadas()[1]["ctx"]
    assert ctx["decisoes"][0]["autorizada"] is True
    assert ctx["decisoes"][0]["comentario_fontenelli"] == "Pode ajustar; manter o texto do doc."
    assert a.chamadas()[2]["tipo"] == "validacao_alteracao"

    enfileirar(a.chave, "aprovar")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_CRM
    git("fetch", "origin", cwd=a.repo)
    assert git("show", "origin/main:js/app.js", cwd=a.repo) == "// ajustado"


def test_alteracao_sem_autorizacao_vira_impedimento(ambiente):
    a = ambiente
    pedido = {"tipo": "prototipo", "funcionalidade": "f", "problema": "p", "evidencia": "e", "proposta": "x",
              "impacto": "i", "documentos": []}
    a.definir_roteiro(
        gepeto=[resultado("decisao_humana", decisoes_pendentes=[pedido])],
        claudinho=[resultado("concluido", prototipo=[{"arquivo": "js/app.js", "conteudo": "// indevido\n"}])])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    sol = estado.carregar()["solicitacoes"][0]
    fluxo.decidir(a.chave, sol["id"], False, "Não alterar o protótipo.")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.IMPEDIMENTO
    assert "sem autorização" in d["impedimento"]
    assert a.chamadas()[1]["ctx"]["decisoes"][0]["autorizada"] is False


def test_conflito_com_a_main_preserva_a_branch(ambiente):
    a = ambiente
    a.definir_roteiro(gepeto=[resultado("aprovado_tecnicamente")],
                      claudinho=[])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    assert doc(a.chave)["status"] == estado.AGUARDANDO_FONTENELLI
    # Alguém altera o mesmo documento na main enquanto ele está em revisão
    outro = a.tmp / "outro"
    git("clone", str(a.remoto), str(outro), cwd=a.tmp)
    git("config", "user.name", "Outro", cwd=outro)
    git("config", "user.email", "outro@exemplo.invalid", cwd=outro)
    alvo = outro / "auto-doc" / "documentacao" / "cadastro" / TALHOES
    d2 = docx.Document(str(alvo))
    d2.add_paragraph("Parágrafo novo na main.")
    d2.save(str(alvo))
    git("commit", "-am", "mudança concorrente", cwd=outro)
    git("push", "origin", "main", cwd=outro)

    # O documento também mudou no worktree (comentário), para haver conflito real
    word.comentar(arquivo_trabalho(a), "Permitir a consulta", "ok", "Julyane Fontenelli")
    enfileirar(a.chave, "aprovar")
    rodar_fila()
    d = doc(a.chave)
    if d["status"] == estado.AGUARDANDO_CRM:
        pytest.skip("Git resolveu sem conflito (renomeação detectada como arquivo diferente).")
    assert d["status"] == estado.IMPEDIMENTO
    assert "preservada" in d["impedimento"]
    assert git("branch", "--list", "doc/2-cadastro-talhoes", cwd=a.repo) != ""
    assert d["acao_para_retomar"] == "aprovar"


def test_conflito_real_no_merge(ambiente):
    """Conflito garantido: a main altera o mesmo arquivo de protótipo autorizado."""
    a = ambiente
    pedido = {"tipo": "prototipo", "funcionalidade": "f", "problema": "p", "evidencia": "e", "proposta": "x",
              "impacto": "i", "documentos": []}
    a.definir_roteiro(
        gepeto=[resultado("decisao_humana", decisoes_pendentes=[pedido]), resultado("aprovado_tecnicamente")],
        claudinho=[resultado("concluido", prototipo=[{"arquivo": "js/app.js", "conteudo": "// versão do doc\n"}])])
    inventario.sincronizar()
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    fluxo.decidir(a.chave, estado.carregar()["solicitacoes"][0]["id"], True, "")
    rodar_fila()
    outro = a.tmp / "outro2"
    git("clone", str(a.remoto), str(outro), cwd=a.tmp)
    git("config", "user.name", "Outro", cwd=outro)
    git("config", "user.email", "outro@exemplo.invalid", cwd=outro)
    (outro / "js" / "app.js").write_text("// versão concorrente\n", encoding="utf-8")
    git("commit", "-am", "concorrente", cwd=outro)
    git("push", "origin", "main", cwd=outro)
    # A main local recebe a mudança (como a "main atualizada")
    from autodoc import git_ops
    git_ops.atualizar_main()

    enfileirar(a.chave, "aprovar")
    rodar_fila()
    d = doc(a.chave)
    assert d["status"] == estado.IMPEDIMENTO, d["status"]
    assert "js/app.js" in d["impedimento"] and "preservada" in d["impedimento"]
    assert git("branch", "--list", "doc/2-cadastro-talhoes", cwd=a.repo) != ""
    assert Path(d["worktree"]).exists()


def test_documento_nao_habilitado_nao_processa(ambiente):
    inventario.sincronizar()
    enfileirar("cadastro/3_Culturas", "iniciar")
    rodar_fila()
    d = doc("cadastro/3_Culturas")
    assert not d.get("gerenciado") and d["status"] == estado.AGUARDANDO_CRM
    assert "não habilitada" in d["aviso"]
    assert git("branch", "--list", "doc/*", cwd=ambiente.repo) == ""


def test_documento_aberto_no_word_bloqueia(ambiente):
    a = ambiente
    inventario.sincronizar()
    pasta = a.repo / "auto-doc" / "documentacao" / "cadastro"
    (pasta / ("~$" + TALHOES[2:])).write_text("lock")
    enfileirar(a.chave, "iniciar")
    rodar_fila()
    d = doc(a.chave)
    assert "aberto no Word" in d["aviso"] and not d.get("gerenciado")


def test_documento_fora_da_main(ambiente):
    a = ambiente
    novo = a.repo / "auto-doc" / "documentacao" / "cadastro" / "CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx"
    git("mv", str(novo), str(novo.with_name("CH 00000_2_Cadastro_Talhoes_revisar_gepeto.docx")), cwd=a.repo) \
        if False else None
    # Na main o arquivo tem outro nome: simula documento ainda não levado para a main
    (a.repo / "auto-doc" / "documentacao" / "cadastro" / "CH 00000_6_Cadastro_Novo_revisar_gepeto.docx").write_bytes(
        novo.read_bytes())
    config.HABILITADOS.add("cadastro/6_Cadastro_Novo")
    try:
        inventario.sincronizar()
        enfileirar("cadastro/6_Cadastro_Novo", "iniciar")
        rodar_fila()
        assert "não está na main" in doc("cadastro/6_Cadastro_Novo")["aviso"]
    finally:
        config.HABILITADOS.discard("cadastro/6_Cadastro_Novo")


def test_registrar_chamado_invalido(ambiente):
    inventario.sincronizar()
    with estado.alterar() as dados:
        dados["documentos"][ambiente.chave]["status"] = estado.AGUARDANDO_CRM
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.registrar_crm(ambiente.chave, "abc")
    with pytest.raises(fluxo.ErroFluxo):
        fluxo.registrar_crm(ambiente.chave, "00000")


def test_registrar_chamado_de_documento_aprovado_fora_do_autodoc(ambiente):
    a = ambiente
    inventario.sincronizar()
    ch = "cadastro/1_Cadastro_Safra"
    assert doc(ch)["status"] == estado.AGUARDANDO_CRM and not doc(ch).get("gerenciado")
    enfileirar(ch, "registrar_crm", numero="123700")
    rodar_fila()
    d = doc(ch)
    assert d["status"] == estado.CONCLUIDO, d.get("aviso") or d.get("impedimento")
    git("fetch", "origin", cwd=a.repo)
    arquivos = git("ls-tree", "-r", "--name-only", "origin/main", cwd=a.repo).splitlines()
    assert "auto-doc/documentacao/cadastro/Ch 123700_1_Cadastro_Safra.docx" in arquivos
    assert "auto-doc/documentacao/cadastro/CH 00000_1_Cadastro_Safra_aprovado.docx" not in arquivos
    # Na pasta de trabalho o arquivo antigo continua, mas o status não volta para Aguardando CRM
    inventario.sincronizar()
    assert doc(ch)["status"] == estado.CONCLUIDO
    assert estado.status_exibido(doc(ch)) == "Finalizado"


def test_registrar_chamado_de_aprovado_fora_da_main(ambiente):
    a = ambiente
    pasta = a.repo / "auto-doc" / "documentacao" / "cadastro"
    (pasta / "CH 00000_7_Cadastro_Novo_aprovado.docx").write_bytes((pasta / TALHOES).read_bytes())
    inventario.sincronizar()
    ch = "cadastro/7_Cadastro_Novo"
    enfileirar(ch, "registrar_crm", numero="123701")
    rodar_fila()
    d = doc(ch)
    assert "não está na main" in d["aviso"]
    assert d["status"] == estado.AGUARDANDO_CRM and not d.get("gerenciado")


# ----- Orquestrador e estado -----

def test_tarefa_interrompida_vira_impedimento_retomavel(ambiente):
    inventario.sincronizar()
    with estado.alterar() as dados:
        t = estado.enfileirar(dados, ambiente.chave, "aprovar")
        t["situacao"] = "executando"
    orquestrador.recuperar_interrompidas()
    d = doc(ambiente.chave)
    assert d["status"] == estado.IMPEDIMENTO and d["acao_para_retomar"] == "aprovar"
    assert "interrompido" in d["impedimento"]


def test_estado_com_gravacoes_concorrentes(ambiente):
    with estado.alterar() as dados:
        dados["contador"] = 0

    def somar():
        for _ in range(25):
            with estado.alterar() as dados:
                dados["contador"] = dados.get("contador", 0) + 1
    threads = [threading.Thread(target=somar) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert estado.carregar()["contador"] == 100


def test_prompts_e_contrato():
    ctx = {"tipo": "revisao_inicial", "documento": "auto-doc/documentacao/cadastro/" + TALHOES, "branch": "doc/x",
           "versao": "abc1234", "rodada": 0, "comentarios": [], "decisoes": []}
    p = agentes.prompt_gepeto(ctx)
    assert "auto-doc/AGENTS.md" in p and "python -m autodoc.word comentar" in p and config.AUTOR_GEPETO in p
    p2 = agentes.prompt_claudinho({**ctx, "tipo": "correcao_fontenelli"})
    assert "CLAUDE.md" in p2 and "Não renomeie" in p2
    esquema = json.loads(agentes.ESQUEMA.read_text(encoding="utf-8"))
    assert set(esquema["required"]) == set(esquema["properties"])
    assert agentes.normalizar({"resultado": "concluido", "resumo": "ok"})["decisoes_pendentes"] == []
    assert agentes._extrair_json('texto\n{"resultado": "concluido", "resumo": "x"}')["resultado"] == "concluido"
    with pytest.raises(agentes.ErroAgente):
        agentes.normalizar({"resultado": "talvez"})


# ----- Interface -----

def test_status_exibidos_e_fila(ambiente):
    inventario.sincronizar()
    dados = estado.carregar()["documentos"]
    assert estado.status_exibido(dados[ambiente.chave]) == "Aguardando revisão automática"
    assert estado.status_exibido(dados["cadastro/3_Culturas"]) == "Aguardando CRM"
    assert estado.status_exibido(dados["menu_geral/0_menu_plano_safra"]) == "Finalizado"
    assert estado.status_exibido(dados["plano_safra/4_Planejamento_Plantio"]) == "Aguardando edição"
    assert estado.status_exibido({"status": estado.AGUARDANDO_DECISAO},
                                 {"acao": "aplicar_decisoes", "situacao": "pendente"}) == "Aguardando edição"
    assert estado.status_exibido({"status": estado.EM_CORRECAO}) == "Editando"
    assert estado.status_exibido({"status": "Aguardando revisão do Gepeto"}) == "Aguardando revisão automática"
    assert [estado.RESPONSAVEL[s] for s in estado.STATUS] == ["Claudinho", "Claudinho", "Gepeto", "Gepeto",
                                                              "Fontenelli", "Fontenelli", "—"]


def test_interface_streamlit(ambiente):
    from streamlit.testing.v1 import AppTest
    at = AppTest.from_file(str(PROJETO / "auto-doc" / "interface" / "app.py"), default_timeout=60).run()
    assert not at.exception, at.exception
    assert at.title[0].value == "AutoDoc"
    rotulos = [b.label for b in at.button]
    assert rotulos.count("Iniciar processamento") == 1  # só o Cadastro de Talhões
    assert [r for r in rotulos if r.startswith("Filtrar:")] == [
        "Filtrar: Todos", "Filtrar: Na fila", "Filtrar: Aguardando revisão humana", "Filtrar: Aguardando CRM",
        "Filtrar: Finalizados"]
    assert at.multiselect(key="f_status").options == estado.STATUS  # sem Impedimento quando não há
    assert at.radio(key="menu").options == ["Documentos", "Decisões pendentes (0)"]

    # Cartão Aguardando CRM: filtra a tabela e sincroniza o filtro de status
    at.button(key="btn_crm").click().run()
    assert at.multiselect(key="f_status").value == ["Aguardando CRM"]
    assert any("Documentos (2)" in h.value for h in at.subheader)
    # Escolha manual no filtro
    at.multiselect(key="f_status").set_value([]).run()
    assert any("Documentos (5)" in h.value for h in at.subheader)

    at.button(key=f"i_{ambiente.chave}").click().run()
    assert not at.exception
    fila = estado.carregar()["fila"]
    assert len(fila) == 1 and fila[0]["acao"] == "iniciar" and fila[0]["situacao"] == "pendente"
    # Na fila: só o documento com tarefa pendente
    at.button(key="btn_fila").click().run()
    assert at.multiselect(key="f_status").value == ["Aguardando edição", "Aguardando revisão automática"]
    assert any("Documentos (1)" in h.value for h in at.subheader)
