# Pendentes para as próximas seções

Itens já decididos que vão para a seção de uma tela ainda não documentada. Ao escrever a seção, levar o item e apagar daqui.

## Regras

| Vai para a seção | Regra | Origem |
|---|---|---|
| Plano de Safra › Criar plano de safra | A escolha da safra oferece todas as safras do cadastro (Cadastros › Safras); senão, não daria para criar o primeiro plano de uma safra. | 4.1 Safras |
| Telas com filtros Ano agrícola e Safra | Os filtros mostram só as safras e os anos agrícolas que têm plano de safra cadastrado, para não trazer opção sem resultado. Ordem: a da regra "Ordem da tabela" da 4.1. | 4.1 Safras |
| Telas com filtro Safra | Safra atual: a safra cujo período (Data início a Data fim) contém a data de hoje; as telas abrem filtradas nela. Se nenhuma safra com plano contém a data de hoje, abrem na safra mais recente que tem plano, ordenadas pelo Ano Agrícola. | 4.1 Safras |
| Plano de Safra › Planejamento › Plantio (visão Mapa) e Gestão › Operações › Acompanhamento (Visão Atual das Operações e Progresso da Operação) | Os mapas mostram os talhões pelo polígono preenchido em Cadastros › Talhões. | 4.2 Talhões |
| As mesmas telas com mapa | Talhão sem polígono fora dos mapas: o talhão sem polígono não aparece nos mapas; continua nas tabelas e no planejamento normalmente e passa a aparecer no mapa quando o polígono for preenchido. (No protótipo, esses mapas usam um desenho de exemplo feito pela área do talhão.) | 4.2 Talhões |
| Rodapé do usuário (documento próprio, a escrever) | O rodapé do menu lateral, com o usuário e as opções Configurações e Sair, terá documento próprio e fica fora da seção do Menu. | 4.1 Menu e Navegação |

## Cenários de teste

| Vai para a seção | Cenário | Origem |
|---|---|---|
| Plano de Safra › Criar plano de safra | A escolha da safra mostra todas as safras do cadastro (Cadastros › Safras). | 4.1 Safras |
| Telas com filtros Ano agrícola e Safra | Os filtros mostram só as safras com plano de safra cadastrado. | 4.1 Safras |
| Telas com filtro Safra | A tela abre filtrada na safra atual; sem plano na safra atual, abre na safra mais recente que tem plano. | 4.1 Safras |
| Telas com mapa (Plantio e Acompanhamento) | Talhão sem polígono não aparece no mapa, mas continua na tabela; depois de desenhar o polígono em Cadastros › Talhões, passa a aparecer. | 4.2 Talhões |
| Plano de Safra (previsão de colheita) | Previsão de colheita em fazenda sem região gerencial: num plano com uma fazenda sem região gerencial própria, a colheita prevista é a data de plantio + o ciclo da variedade na região do aglomerado da fazenda. | 4.3 Culturas |
