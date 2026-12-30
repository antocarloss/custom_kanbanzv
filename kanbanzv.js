/*! LCbank \u00b7 Kanban Zeev \u00b7 v2.0.0
 * Carregado por Configurar > Personaliza\u00e7\u00e3o > C\u00f3digo customizado (com SHA fixo + SRI).
 *
 * O que mostra para quem est\u00e1 logado:
 *  A) Tarefas com a pessoa (lidas da pr\u00f3pria tela Minhas tarefas)  -> Backlog / Atrasadas
 *  B) Leads de que ela \u00e9 DONA e que est\u00e3o com participantes        -> colunas da esteira
 *     (lidos do endpoint de Acompanhar solicita\u00e7\u00f5es, com a sess\u00e3o e as permiss\u00f5es dela)
 *
 * Seguran\u00e7a: s\u00f3 GET no mesmo dom\u00ednio, nenhum token, nada de dado de lead gravado no navegador,
 * nenhum conte\u00fado da tela vira HTML (s\u00f3 textContent).
 */
// \u2550\u2550\u2550 TENTATIVAS DE CONTATO \u2014 ajudante do formul\u00e1rio \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// A tabela "Registrar Tentativa de Contato" tem v\u00e1rias linhas, e o export do Zeev n\u00e3o traz tabelas.
// Se o formul\u00e1rio tiver os campos simples abaixo (criados pelo admin), este ajudante mant\u00e9m:
//   qtdTentativasContato*        = quantas tentativas est\u00e3o preenchidas na tabela
//   dataUltimaTentativaContato*  = data e hora (dd/mm/aaaa hh:mm) da \u00faltima tentativa registrada
// S\u00f3 escreve nesses dois campos; n\u00e3o mexe em nada mais do formul\u00e1rio.
(function () {
  'use strict';
  if (window.__lcbTentativas) return;
  window.__lcbTentativas = true;
  var SEL = 'select[data-name^="tentativaDeContato"], input[data-name^="tentativaDeContato"]';
  function campo(prefixo) { return document.querySelector('[data-name^="' + prefixo + '"]'); }
  function definir(el, v) {
    if (!el || el.value === v) return;
    el.value = v;
    ['input', 'change'].forEach(function (t) { try { el.dispatchEvent(new Event(t, { bubbles: true })); } catch (e) { /* ignora */ } });
  }
  function agora() {
    var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function contar() {
    var n = 0;
    [].forEach.call(document.querySelectorAll(SEL), function (s) { if (String(s.value || '').trim()) n++; });
    return n;
  }
  function atualizar(registrou) {
    var q = campo('qtdTentativasContato');
    if (!q && !campo('dataUltimaTentativaContato')) return;
    var n = contar();
    definir(q, String(n));
    if (registrou) definir(campo('dataUltimaTentativaContato'), agora());
  }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches(SEL)) atualizar(!!String(t.value || '').trim());
  }, true);
  document.addEventListener('click', function (e) {            // Inserir / Excluir linha da tabela
    if (e.target && e.target.closest && e.target.closest('table') && document.querySelector(SEL)) setTimeout(function () { atualizar(false); }, 400);
  }, true);
  var ini = function () { if (document.querySelector(SEL)) atualizar(false); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ini); else ini();
  setTimeout(ini, 1500);
})();

(function () {
  'use strict';
  if (window.__lcbKanban) return;
  window.__lcbKanban = true;
  if (window.name === 'lcbk-painel-tarefa') {
    if (/^\/(my\/tasks|report\/(my|main))\/?$/.test(location.pathname)) {
      try { window.parent.postMessage({ lcbk: 'voltar' }, location.origin); } catch (e) { /* ignora */ }
    }
    return;
  }

  // \u2550\u2550\u2550 CONFIGURA\u00c7\u00c3O \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var CFG = {
    path: /^\/my\/tasks\/?$/,          // Minhas tarefas (visual novo)
    // Acompanhar solicita\u00e7\u00f5es / Monitorar: qualquer p\u00e1gina /my/... ou /report/... que tenha a
    // tabela de inst\u00e2ncias. A detec\u00e7\u00e3o final \u00e9 pelo HTML (td.instance-cell).
    pathInstancias: /^\/(my|report)\//,
    // Informa\u00e7\u00f5es do card, lidas do RESUMO da solicita\u00e7\u00e3o/tarefa (o que o Zeev mostra na lista).
    // Lista branca: s\u00f3 estes r\u00f3tulos s\u00e3o lidos. CPF, telefone, e-mail etc. s\u00e3o ignorados.
    // Propostas: da mais recente para a mais antiga; o card mostra a primeira que tiver valor.
    resumo: {
      // CPF do cliente no card: 'mascarado' (***.456.789-**, clique mostra completo), 'completo' ou 'oculto'
      cpf: 'mascarado',
      processo: /^(n[u\u00fa]mero (do|de) )?processo( de origem| judicial| principal)?$|^n[u\u00fa]mero do (precat[o\u00f3]rio|rpv)/i,
      face: /valor de face|\bvta\b|\bvthc\b|valor total do ativo|valor total dos honor/i,
      tipo: /^tipo (de|do) (cr[e\u00e9]dito|ativo)$|^ativo$/i,
      propostas: [
        [/corrigid/i, 'corrigida'],
        [/diretor financeiro|\bdf\b|para hoje/i, 'diretor financeiro'],
        [/segunda proposta|2[\u00aaa\u00b0o]? ?proposta|\bvsp/i, '2\u00aa proposta'],
        [/primeira proposta|1[\u00aaa\u00b0o]? ?proposta|\bvpp/i, '1\u00aa proposta'],
        [/^valor d[ao] proposta|^proposta( vigente)?$/i, 'proposta']
      ]
    },

    // Produ\u00e7\u00e3o e fechamentos (Vis\u00e3o do gestor): lidos do LOG DE TAREFAS do pr\u00f3prio Zeev
    // (export "tarefas"), com as mesmas regras da Torre de Controle.
    producao: {
      // [c\u00f3digo, vers\u00e3o, papel] \u2014 papel: pai | carteira | filho | relacionamento
      fluxos: [
        ['131', 'ed27886d-d993-4dae-9aad-e850268e0b36', 'pai'],
        ['144', '09f5cfe1-e50b-4ae6-b796-f98b67721377', 'carteira'],
        ['121', 'a70ebe16-6ed9-49d5-bd84-41417947efc1', 'filho'],
        ['128', '333a27bc-23a1-4663-80f8-52483f065654', 'filho'],
        ['163', '2febb29d-cb69-4fcb-95f4-b6a5e771252b', 'filho'],   // Negocia\u00e7\u00e3o com Advogado Sucumbencial v2
        ['153', 'd8a2b914-5316-4224-bdf5-2cf874e6f8aa', 'relacionamento'],
        // Migra\u00e7\u00e3o Jur\u00eddico Acompanhamento (28/12/2026): 4.760 solicita\u00e7\u00f5es de acompanhamento p\u00f3s-compra.
        // N\u00c3O \u00e9 negocia\u00e7\u00e3o. Precisa estar aqui porque fluxosNegociacao() trata como negocia\u00e7\u00e3o TUDO que
        // aparece na base e n\u00e3o est\u00e1 cadastrado como outra coisa \u2014 sem esta linha o script pede log de
        // tarefas, export de formul\u00e1rios e busca por n\u00famero para as 4.760, e elas entram nas contas.
        ['177', '554b7caa-19d7-42f0-8c31-31b2fc76f3b7', 'acompanhamento']
      ],
      inicioBase: '01/01/2020',   // solicita\u00e7\u00f5es em andamento abertas desde esta data
      limiteLinhas: 1000,         // o Zeev corta o export aqui: com 1.000 linhas, divide o per\u00edodo
      atualizarMin: 15,
      triagem: 'T01',             // Pai: T01-Analisar Viabilidade finalizada = 1 triagem (data de finaliza\u00e7\u00e3o)
      aceite: 'T07',              // Filho: entrou na T07 = proposta aceita (data de recebimento da 1\u00aa T07)
      // Pagos pelo financeiro (relat\u00f3rio di\u00e1rio): s\u00f3 os N\u00daMEROS das propostas, nenhum valor ou dado pessoal.
      // Uma negocia\u00e7\u00e3o com uma dessas propostas vai para Fechados (PAGO), em qualquer etapa.
      // Valor pago informado pelo financeiro (n\u00ba da SOLICITA\u00c7\u00c3O \u2192 valor). Vale acima de qualquer regra.
      // Use para corrigir opera\u00e7\u00f5es em que o valor negociado n\u00e3o est\u00e1 no formul\u00e1rio.
      // (planilha "Propostas com valor pago divergente", conferida pelo financeiro em 25/11/2026)
      valoresPagos: {
        '26482': 6079, '26725': 12500, '26733': 7916, '26761': 3381, '26768': 1025, '27061': 5597, '27190': 37563,
        '27201': 34297, '27209': 31931, '27218': 13633, '27237': 61300, '27397': 109000, '27408': 3174, '27746': 2841,
        '27814': 37221, '27890': 6453, '27919': 2390, '27927': 45615, '27941': 19438, '28092': 48144, '28101': 5548,
        '28142': 4458, '28156': 1263, '28160': 197907, '28167': 4473, '28171': 899, '28195': 5067, '28200': 8845,
        '28226': 1042, '28233': 8959, '28290': 46271, '28432': 3971, '28443': 3381, '28460': 2757, '28751': 24500,
        '28800': 7292, '28832': 18979, '28853': 4609, '28866': 1154, '28872': 7025, '28884': 1813, '28941': 28923,
        '28952': 3507, '29108': 7224, '29117': 4349, '29137': 3073, '29619': 29820, '29670': 23300, '29679': 6474,
        '29682': 9952, '29726': 2230, '29729': 24121, '29730': 3236, '29744': 2506, '29746': 9334, '29766': 2359,
        '29790': 2819, '29876': 5600, '29901': 11286, '29912': 2193, '29917': 6636, '29963': 1449, '29985': 50575,
        '29997': 7742, '30013': 39653, '30023': 35000, '30138': 19436, '30155': 62000, '30202': 24597, '30213': 3070,
        '30233': 5525, '30237': 4503, '30313': 4498, '30353': 7542, '30934': 24285, '30976': 4025,
        '22980': 24165, '25194': 14025
      },
      // Data do pagamento informada pelo financeiro (n\u00ba da SOLICITA\u00c7\u00c3O -> dd/mm/aaaa).
      // Vale ACIMA da data da T31/T30: corrige opera\u00e7\u00e3o paga num m\u00eas e conclu\u00edda no Zeev em outro.
      // (confer\u00eancia do relat\u00f3rio do financeiro de novembro/2026)
      datasPagas: { '24474': '29/10/2026', '25194': '30/10/2026', '24825': '30/10/2026',
                    '24545': '27/10/2026', '25516': '30/10/2026', '23949': '27/10/2026' },
      // Pagamento no log do Zeev, mas a negocia\u00e7\u00e3o n\u00e3o \u00e9 encontrada na lista (permiss\u00e3o, cancelada
      // ou n\u00e3o criada). Ficam fora da busca e do aviso da coluna, at\u00e9 o time acertar no Zeev.
      pagasIgnoradas: ['25510'],
      propostasPagas: ['1863', '1864', '1865', '1866', '1867', '1870', '1873', '1874', '1875',
                       '3717', '3752', '3787', '3791', '3795'],
      // PPP com o vendedor: campo "Tentativas de contato" (no resumo do Zeev). 0 = Novo; 1 a 4 = Tentativa de
      // contato; a partir deste n\u00famero (ou texto "sem sucesso") = Contato sem sucesso.
      // Administrativo: tarefas com estas pessoas v\u00e3o para a coluna "Administrativo" (comercial e diretor).
      // O Zeev mostra o NOME do respons\u00e1vel; a compara\u00e7\u00e3o usa as partes do e-mail (joao + sousa, iara + santos).
      administrativo: ['joao.sousa@lcbank.com.br', 'iara.santos@lcbank.com.br'],
      tentativasSemSucesso: 5,
      tentativaIntervaloH: 2,     // o diretor quer uma tentativa a cada 2 horas
      formal: 'T24',              // Filho: chegou na T24 = fechado formalmente (data de recebimento da T24)
      sdr: ['Raphisa'],
      // Perdida "pelo jur\u00eddico" = a negocia\u00e7\u00e3o passou por uma destas tarefas (reprova\u00e7\u00e3o):
      // T11 Analisar Reprova\u00e7\u00e3o, T15 Analisar Recusa da Reprova\u00e7\u00e3o, T16 Conselho. Sen\u00e3o, "pelo cliente".
      perdaJuridico: ['T11', 'T15', 'T16'],
      // Campos do formul\u00e1rio das negocia\u00e7\u00f5es (export de solicita\u00e7\u00f5es do Zeev). Lista branca:
      // s\u00f3 estes s\u00e3o lidos; CPF, endere\u00e7o, telefone e o resto s\u00e3o descartados na leitura.
      // Propostas: da mais recente para a mais antiga (a 1\u00aa preenchida \u00e9 a vigente).
      form: {
        // Valor de face = o campo "Valor de Face" da PARTE comprada, que j\u00e1 desconta o percentual
        // adquirido e o PSS: vFA (Autor), vFHC (Honor\u00e1rios Contratuais), face dos Sucumbenciais.
        // O "Valor Total do Cr\u00e9dito Principal" (vTCP) \u00e9 o processo inteiro e s\u00f3 entra como \u00faltimo recurso.
        face: ['vFA', 'vFHC', 'valorDeFaceDosHononariosSucumbenciais', 'vTHS', 'vTCP', 'vTA', 'vTHC', 'valorEstimadoDoProcesso'],
        // quais deles s\u00e3o honor\u00e1rios (o card escreve "Valor de face (honor\u00e1rios)")
        faceHonorarios: ['vFHC', 'valorDeFaceDosHononariosSucumbenciais', 'vTHS', 'vTHC'],
        propostas: [['vPAutorCorrigida', 'corrigida'], ['vPAdvCCorrigida', 'corrigida'], ['vPAdvogadoContratualCorrigida', 'corrigida'],
                    ['vPDFParaAutor', 'diretor financeiro'], ['vPDFParaAdvogado', 'diretor financeiro'], ['vPDFParaAdvogadoContratual', 'diretor financeiro'],
                    ['vSPAutor', '2\u00aa proposta'], ['vSPAdvogadoContratual', '2\u00aa proposta'],
                    ['vPPAutor', '1\u00aa proposta'], ['vPPAdvogadoContratual', '1\u00aa proposta']],
        // Advogado Sucumbencial: nomes exatos do formul\u00e1rio (Filho Adv). Cada proposta: [valor, des\u00e1gio, r\u00f3tulo].
        // Uma proposta igual ao valor de face com des\u00e1gio 0 \u00e9 preenchimento autom\u00e1tico do formul\u00e1rio: ignorada.
        sucumbencial: {
          face: ['valorDeFaceDosHononariosSucumbenciais', 'vTHS'],
          propostas: [['vPDFAdvogadoSucumbencia', 'dPDFAdvogadoSucumbencia', 'diretor financeiro'],
                      ['vSPAdvogadoSucumbencia', 'dSPAdvogadoSucumbencia', '2\u00aa proposta'],
                      ['vPPAdvogadoSucumbencia', 'dPPAdvogadoSucumbencia', '1\u00aa proposta']],
          numeroProposta: ['numeroPropostaFundoAdvSucumbencial']
        },
        tipo: ['tipoDeAtivo'],
        numeroProposta: ['numeroPropostaFundo'],
        fundo: ['fundoResponsavelAutor', 'fundoResponsavelAdvogado'],
        motivoJuridico: ['motivoDaReprovacaoProcessualDocumental', 'justificativaDiretoraJuridica', 'JustificativaCEO',
                         'justificativaDaRecusa', 'parecerSobreReprovacaoCEO', 'parecerSobreRecusaDiretoraJuridica', 'parecerDaReprovacao'],
        pendencias: ['descricaoDasPendenciasDeDocumentos', 'ListaPendenciasJuridicas', 'pendenciaDocumentalAnaliseJuridica',
                     'pendenciasProcessualAnaliseJuridica', 'observacaoDasPendencias', 'motivoDaReprovacaoProcessualDocumental'],
        motivoCliente: ['justificativaNegociacaoCanceladaCliente', 'justificativaDoCancelamentoCliente', 'justificativaDoCancelamento',
                        'justificativaDaRecusaDiretorFinanceiro', 'justificativaDoCancelamenoDiretorFinanceiro']
      },
      // Filho: tarefas que s\u00f3 existem DEPOIS do aceite (entrou na T07) e antes da cess\u00e3o (T23/T24)
      posAceite: ['T07', 'T08', 'T09', 'T10', 'T11', 'T12', 'T13', 'T14', 'T14.01', 'T15', 'T16',
                  'T17', 'T18', 'T19', 'T20', 'T21', 'T22']            // se a SDR for a solicitante do Filho, o dono \u00e9 quem fez a T01-Negociar Compra
    },

    // Vis\u00e3o do gestor: s\u00f3 nesta p\u00e1gina (Monitorar > Solicita\u00e7\u00f5es). Quem controla o acesso \u00e9 a
    // permiss\u00e3o de Monitorar do pr\u00f3prio Zeev; o script s\u00f3 mostra o painel onde ela j\u00e1 vale.
    pathGestor: /^\/report\/main\/?$/,
    // Lista completa: o script repete a MESMA consulta que a tela fez (mesmos filtros),
    // p\u00e1gina por p\u00e1gina. S\u00f3 GET no pr\u00f3prio Zeev, com a sess\u00e3o da pessoa.
    lista: {
      padrao: /\/api\/internal\/bpms\/[\d.]+\/instances\?/i,
      autoAte: 25000,        // carrega sozinho at\u00e9 esse total (acima, s\u00f3 com o bot\u00e3o)
      maxItens: 25000,       // teto absoluto por carga
      tamanhoPagina: 500,    // pede p\u00e1ginas grandes; se o Zeev limitar, o script se ajusta
      cardsPorColuna: 100,   // desenha at\u00e9 isso por coluna ("Mostrar mais" para o resto); contagens s\u00e3o do total
      paralelo: 4,           // p\u00e1ginas lidas ao mesmo tempo na carga completa
      cacheHoras: 12,        // validade da c\u00f3pia local criptografada da lista
      funilAcima: 3000,      // esteira comercial/jur\u00eddica numa lista maior que isso, sem filtro de fluxo: carrega s\u00f3 o funil
      atualizarMin: 2,       // rel\u00ea a lista completa sozinho a cada X min (aba vis\u00edvel), sem piscar a tela
      atualizarMinGrande: 10,// ... e a cada Y min quando a lista passa de 2.000 itens (protege o Zeev)
      grande: 2000
    },
    inst: {
      cell: 'td.instance-cell',
      numero: '.instance-cell--number',
      solicitacao: '.instance-cell--instance, .instance-cell--request, .instance-cell--title',
      status: '.instance-cell--status',
      fim: '.instance-cell--end',
      atual: '.instance-cell--current-activity',
      atividade: '.instance-summary-value.fw-bold',
      responsavel: '.instance-summary-username',
      prazo: '.instance-summary-count',
      acao: '.instance-cell--action'
    },
    pilot: false,                        // true = s\u00f3 liga com localStorage.lcbKanban = 'on'
    // Vis\u00e3o Financeiro: liberada por computador com "lcb:financeiro <c\u00f3digo>" na busca do Kanban.
    // Aqui fica s\u00f3 o SHA-256 do c\u00f3digo (o c\u00f3digo n\u00e3o aparece no reposit\u00f3rio). Para trocar, gere um novo hash.
    financeiroHash: '0216717b14dd4ec539e2f955bad78a979d8b694bfce40b4a388871da4aadfe35',
    // Vis\u00f5es dos fundos (pessoas externas): liberadas por computador com "lcb:fundo1 <c\u00f3digo>" / "lcb:fundo2 <c\u00f3digo>".
    // Num computador liberado para um fundo, o Kanban mostra S\u00d3 a vis\u00e3o desse fundo.
    fundosHash: { fundo1: 'f6b4a9bb2c8167b4d6b2290aa521e8d5000c8c152bd438405ca89cf2cd38fe6a',
                  fundo2: '9172fc51d1457a4ad9afdb948054cf2e5f5043ac9277219424d5679f3b828bd1' },
    keys: { flag: 'lcbKanban', gestor: 'lcbGestor', financeiro: 'lcbFinanceiro', view: 'lcbKanbanView', layout: 'lcbKanbanLayout',
            viewInst: 'lcbKanbanViewInst', layoutInst: 'lcbKanbanLayoutInst', operacoes: 'lcbOperacoes' },
    // Acompanhamento de Opera\u00e7\u00f5es (aplicativo 177). S\u00f3 o SHA-256: o c\u00f3digo nunca fica no arquivo.
    operacoesHash: '9b1fb444d92871cd333aa129fbabf9e834178a18333f692ba3331e86ad8c4997',

    // Atalhos no menu lateral do Zeev. Cada atalho s\u00f3 aparece para quem ligou a chave dele
    // no pr\u00f3prio navegador (localStorage ou link ?chave=on). Isso controla s\u00f3 a TELA:
    // o destino precisa ter o pr\u00f3prio controle de acesso.
    atalhos: [
      { chave: 'lcbPainel', texto: 'Dashboard', url: 'https://dashboard.lcbank.com.br/',
        depoisDe: 'Acompanhar solicita\u00e7\u00f5es' },
      // Sistema de Comiss\u00f5es. O destino tem login pr\u00f3prio (/entrar), ent\u00e3o o atalho n\u00e3o guarda
      // segredo nenhum: controla s\u00f3 se o item aparece no menu deste navegador.
      // ATEN\u00c7\u00c3O: URL de preview da Vercel. Quando sair o dom\u00ednio definitivo, trocar aqui.
      { chave: 'lcbComissoes', texto: 'Comiss\u00f5es', url: 'https://comissoes-v2-test.vercel.app/entrar',
        depoisDe: 'Dashboard' }
    ],

    // Seletores da tela Minhas tarefas (DOM visto no v\u00eddeo, out/2026)
    sel: {
      root: '#crudList', table: '.crud-list-table', body: '#taskListBody', row: 'tr.task-card',
      task: '.task-cell--task', title: '.task-title', app: '.task-app-title',
      number: '.task-cell--number', expires: '.task-cell--expires', requester: '.task-cell--requester'
    },

    // Onde o Zeev mostra o e-mail do usu\u00e1rio logado (descobrir com o snippet do guia)
    eu: { seletor: '', atributo: 'textContent' },

    // Vis\u00e3o da equipe (gest\u00e3o). Duas travas, as duas precisam passar:
    //  1) os dados que o Zeev devolve para a pessoa incluem leads de outros donos (permiss\u00e3o no Zeev);
    //  2) o SHA-256 do e-mail dela est\u00e1 nesta lista. Gerar com:  printf '%s' 'email@dominio' | sha256sum
    // Lista vazia = ningu\u00e9m v\u00ea. Isto controla s\u00f3 a TELA; quem controla o DADO \u00e9 a permiss\u00e3o do Zeev.
    equipe: {
      liberados: [],
      minimoDonos: 2
    },

    // Fonte B: lista de Acompanhar solicita\u00e7\u00f5es
    acompanhamento: {
      url: '',              // endpoint GET do mesmo dom\u00ednio, capturado na aba Network (sem token)
      intervaloMin: 3,      // recarrega s\u00f3 com a aba vis\u00edvel
      fechadasDias: 30,     // quanto tempo um lead finalizado fica em Fechadas
      paradoDias: 3,        // destaca lead parado com participante h\u00e1 mais tempo que isso
      limite: 3000,         // prote\u00e7\u00e3o contra resposta gigante
      // Converte a resposta do Zeev no formato do Kanban. AJUSTAR depois de ver a resposta real.
      // N\u00c3O mapear CPF, telefone ou qualquer dado que o card n\u00e3o precise mostrar.
      mapear: function (json) {
        var lista = Array.isArray(json) ? json : (json && (json.items || json.data || json.result)) || [];
        return lista.map(function (r) {
          return {
            numero: r.numero,                   // n\u00ba da solicita\u00e7\u00e3o
            processo: r.processo,               // nome do fluxo
            tipo: r.tipo,                       // 'pai' | 'filho' | 'relacionamento' (opcional: deduz pelo nome)
            titulo: r.titulo,                   // nome do lead / identifica\u00e7\u00e3o curta
            atividade: r.atividade,             // atividade atual
            responsavel: r.responsavel,         // nome de quem est\u00e1 com a atividade atual
            responsavelEmail: r.responsavelEmail,
            donoTriagem: r.donoTriagem,         // e-mail (campo do Pai, repassado ao Filho)
            donoNegociacao: r.donoNegociacao,   // e-mail (campo do Filho)
            donoTriagemNome: r.donoTriagemNome, // nome para exibir (opcional)
            donoNegociacaoNome: r.donoNegociacaoNome,
            finalizado: r.finalizado,           // true/false
            resultado: r.resultado,             // ex.: 'Fechado', 'Desqualificado', 'Perdido'
            desde: r.desde,                     // quando a atividade atual come\u00e7ou
            fimEm: r.fimEm,                     // quando o processo terminou
            url: r.url                          // link da solicita\u00e7\u00e3o no Zeev (mesmo dom\u00ednio)
          };
        });
      }
    },

    // Fase do processo, mostrada em todo card. Reconhecida pelo nome do processo.
    // [id, r\u00f3tulo, regra]. A 1\u00aa que casar vence; a \u00faltima \u00e9 o padr\u00e3o (Pai).
    tipos: [
      ['relacionamento', 'Em negocia\u00e7\u00e3o relacionamento', /relacionamento/i],
      ['filho', 'Em negocia\u00e7\u00e3o', /negocia|filho/i],
      ['pai', 'Triagem', /./]
    ],
    // \u2500\u2500 Mapa das atividades, extra\u00eddo dos fluxos BPMN (raia = \u00e1rea) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
    // C\u00f3digo da atividade -> [\u00e1rea, etapa]. O c\u00f3digo \u00e9 lido do in\u00edcio do nome ("T08-...").
    // Os dois Filhos (Autor e Adv) usam os mesmos c\u00f3digos. Pai e Relacionamento t\u00eam mapa pr\u00f3prio,
    // porque T01..T07 significam outra coisa neles.
    atividades: {
      filho: {
        'T00': ['comercial', 'negociacao'],     // SDR
        'T01': ['comercial', 'negociacao'],     // Negociar Compra
        'T01.01': ['comercial', 'negociacao'],  // Aguarda pr\u00f3ximo contato com o cliente
        'T26': ['comercial', 'negociacao'],     // Nova Negocia\u00e7\u00e3o
        'T02': ['comercial', 'proposta'],       // Parecer do Diretor Comercial
        'T03': ['comercial', 'proposta'],       // Gerar Segunda Proposta
        'T04': ['comercial', 'proposta'],       // Parecer do Diretor Comercial
        'T05': ['financeiro', 'proposta'],      // Gerar Proposta Diretor Financeiro
        'T06': ['comercial', 'proposta'],       // Apresentar Proposta Autor/Advogado
        'T06.01': ['comercial', 'proposta'],    // Parecer do Diretor Comercial
        'T12': ['comercial', 'proposta'],       // Gerar Nova Proposta Corrigida
        'T13': ['comercial', 'proposta'],       // Nova Proposta Diretor Financeiro
        'T14': ['comercial', 'proposta'],       // Apresentar Proposta Diretor Financeiro
        'T10': ['comercial', 'pendencias'],     // Corrigir Pend\u00eancias
        'T11': ['comercial', 'pendencias'],     // Analisar Reprova\u00e7\u00e3o
        'T14.01': ['comercial', 'pendencias'],  // Corrigir Documenta\u00e7\u00e3o
        'T18': ['comercial', 'assinatura'],     // Gerenciar Assinatura do Contrato
        'T20': ['comercial', 'video'],          // Gerenciar grava\u00e7\u00e3o do v\u00eddeo de aceite
        'T07': ['juridico', 'documentacao'],    // Anexar Documenta\u00e7\u00e3o
        'T08': ['juridico', 'analise'],         // Realizar An\u00e1lise Jur\u00eddica
        'T09': ['juridico', 'analise'],         // An\u00e1lise Jur\u00eddica das Pend\u00eancias
        'T22': ['juridico', 'analise'],         // Elaborar o Parecer Jur\u00eddico
        'T15': ['juridico', 'reprovacao'],      // Analisar Recusa da Reprova\u00e7\u00e3o
        'T16': ['conselho', 'reprovacao'],      // Analisar recusa da reprova\u00e7\u00e3o (Conselho)
        'T17': ['juridico', 'contrato'],        // Elaborar Contrato
        'T19': ['juridico', 'contrato'],        // Validar assinatura
        'T21': ['juridico', 'video'],           // Validar v\u00eddeo de aceite
        'T23': ['juridico', 'cessao'],          // Solicitar Aprova\u00e7\u00e3o para o Fundo
        'T24': ['juridico', 'cessao'],          // Protocolar Cess\u00e3o de Cr\u00e9dito
        'T25': ['juridico', 'pos'],             // Acompanhar Liquida\u00e7\u00e3o
        'T27': ['juridico', 'pos'],             // Cadastrar Processo no Astrea
        'SP01.01': ['juridico', 'pos'],         // Iniciar Acompanhamento do Ativo Judicial
        'SP02.01': ['juridico', 'pos']
      },
      pai: {
        'T01': ['triagem', 'triagem'],          // Analisar Viabilidade do Processo
        'T07': ['triagem', 'acompanhar'],       // Acompanhar Lead
        'T02': ['comercial', 'ppp'],            // Analisar Processo e Negociar Compra (vendedores)
        'T06': ['comercial', 'ppp'],
        'T03': ['triagem', 'ppf'],              // Cadastrar Cliente no Astrea
        'T04': ['triagem', 'ppf'],              // Aguardando Pr\u00f3xima An\u00e1lise
        'T05': ['triagem', 'ppf']               // Analisar e Classificar Processo PPF
      },
      relacionamento: {
        'T01': ['triagem', 'triagem'],          // Analisar Relacionamento RD
        'T02': ['comercial', 'ppp'],            // vendedores
        'T06': ['comercial', 'ppp'],
        'T03': ['triagem', 'ppf'],
        'T04': ['triagem', 'ppf'],
        'T05': ['triagem', 'ppf']
      }
    },
    nomesEtapa: {
      negociacao: 'Negocia\u00e7\u00e3o', proposta: 'Proposta & Aprova\u00e7\u00e3o', pendencias: 'Pend\u00eancias',
      assinatura: 'Assinatura (comercial)', video: 'V\u00eddeo de aceite', documentacao: 'Documenta\u00e7\u00e3o',
      analise: 'An\u00e1lise jur\u00eddica', reprovacao: 'Reprova\u00e7\u00e3o', pendjur: 'Pend\u00eancias (jur\u00eddico)', contrato: 'Contrato & Assinatura',
      cessao: 'Cess\u00e3o & Protocolo', pos: 'P\u00f3s-cess\u00e3o', triagem: 'Triagem', acompanhar: 'Acompanhar lead',
      ppf: 'PPF (proposta futura)', ppp: 'PPP (negociar compra)', gestora: 'Aprova\u00e7\u00e3o da gestora',
      gestora1: 'Aprova\u00e7\u00e3o da gestora \u00b7 Fundo I', gestora2: 'Aprova\u00e7\u00e3o da gestora \u00b7 Fundo II', solgestora: 'Solicitar aprova\u00e7\u00e3o da gestora', outros: 'Outra etapa'
    },
    // Filas de grupo: o Zeev s\u00f3 informa o 1\u00ba nome e "+N". Para as filas conhecidas,
    // o Kanban mostra o nome da fila e quem faz parte dela. [fluxo, c\u00f3digo da atividade, nome, membros]
    filas: [
      ['pai', 'T01', 'Triagem', 'Ingrid, Wagner, R\u00e9gis, Gabriel']
    ],
    nomesArea: { comercial: 'Comercial', financeiro: 'Financeiro', juridico: 'Jur\u00eddico', conselho: 'Conselho', triagem: 'Triagem' },
    // Esteiras por time. Coluna = [id, nome, \u00e1reas, etapas] ('*' = qualquer).
    esteiras: {
      comercial: {
        nome: 'Esteira comercial',
        cols: [
          ['ppp', 'PPP (negociar compra)', ['comercial'], ['ppp']],
          ['negociacao', 'Negocia\u00e7\u00e3o', ['comercial'], ['negociacao']],
          ['proposta', 'Proposta & Aprova\u00e7\u00e3o', ['comercial', 'financeiro'], ['proposta']],
          ['pendencias', 'Pend\u00eancias', ['comercial'], ['pendencias']],
          ['assinatura', 'Assinatura & V\u00eddeo', ['comercial'], ['assinatura', 'video']],
          ['juridico', 'Com o Jur\u00eddico', ['juridico', 'conselho'], ['*']]
        ]
      },
      juridico: {
        nome: 'Esteira jur\u00eddica',
        cols: [
          ['datajuri', 'DataJuri', ['juridico'], []],              // T10 antes de \"DataJuri analisado\" ser preenchido
          ['analise', 'An\u00e1lise jur\u00eddica', ['juridico'], ['analise']],
          ['reprovacao', 'Pend\u00eancias', ['juridico', 'conselho'], ['pendjur', 'reprovacao']],
          ['contrato', 'Contrato & Assinatura', ['juridico'], ['contrato']],
          ['video', 'V\u00eddeo de aceite', ['juridico'], ['video']],
          ['solgestora', 'T27-Solicitar Aprova\u00e7\u00e3o da Gestora', ['juridico'], ['solgestora']],
          ['gestora1', 'Aguardando Aprova\u00e7\u00e3o da Gestora - Fundo 1', ['juridico'], ['gestora1']],
          ['gestora2', 'Aguardando Aprova\u00e7\u00e3o da Gestora - Fundo 2', ['juridico'], ['gestora2']],
          ['agu', 'Protocolo AGU', ['juridico'], []],              // T30 antes do protocolo na AGU
          ['cessao', 'Cess\u00e3o & AGU', ['juridico'], ['cessao']],
          ['compPag', 'Comprovante de Pagamento', ['juridico'], []],   // espelho: T32-Nova Negocia\u00e7\u00e3o
          ['pos', 'P\u00f3s-cess\u00e3o', ['juridico'], ['pos']]
        ]
      },
      triagem: {
        nome: 'Esteira de triagem',
        cols: [
          ['triagem', 'Triagem', ['triagem'], ['triagem']],
          ['acompanhar', 'Acompanhar lead', ['triagem'], ['acompanhar']],
          ['ppf', 'PPF (proposta futura)', ['triagem'], ['ppf']],
          ['ppp', 'PPP (negociar compra)', ['triagem', 'comercial'], ['ppp']],
          ['negociacao', 'Em negocia\u00e7\u00e3o', ['comercial', 'financeiro', 'juridico', 'conselho'], ['*']]
        ]
      }
    },
  };

  // \u2550\u2550\u2550 GUARDAS \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  // \u2500\u2500 Ativa\u00e7\u00e3o por link: ?lcbKanban=on|off e ?lcbPainel=on|off (s\u00f3 esses valores) \u2500\u2500
  (function () {
    try {
      var qs = new URLSearchParams(location.search), mudou = false;
      [CFG.keys.flag, CFG.keys.gestor].concat(CFG.atalhos.map(function (a) { return a.chave; })).forEach(function (k) {
        var v = qs.get(k);
        if (v === 'on' || v === 'off') { ls(k, v); qs.delete(k); mudou = true; }
      });
      if (mudou && window.history && history.replaceState) {
        var q = qs.toString();
        history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
      }
    } catch (e) { /* navegador sem URLSearchParams: ignora */ }
  })();

  // \u2500\u2500 Ativa\u00e7\u00e3o sem link (app do Zeev para computador, sem barra de endere\u00e7o):
  //    digitar na busca do Kanban "lcb:dashboard" (ou "lcb:dashboard off", "lcb:gestor", "lcb:gestor off") \u2500\u2500
  function diagnosticoFin(txt) {
    var m = String(txt || '').trim().match(/^lcb:fin\s+(\d+)$/i);
    if (!m) return false;
    var alvo = m[1], achou = [];
    Object.keys(FORM.porSol).forEach(function (sol) {
      var f = FORM.porSol[sol];
      if (sol === alvo || (f.props || []).indexOf(alvo) !== -1 || f.nProp === alvo) achou.push(sol);
    });
    if (!achou.length) { alert('Proposta/solicita\u00e7\u00e3o ' + alvo + ' n\u00e3o est\u00e1 nos formul\u00e1rios lidos (' + Object.keys(FORM.porSol).length + ').'); return true; }
    var dd = function (x) { return x ? ddmmaaaa(new Date(x)) : '\u2014'; };
    alert(achou.map(function (sol) {
      var f = FORM.porSol[sol];
      return 'Solicita\u00e7\u00e3o #' + sol + ' \u00b7 proposta ' + (f.nProp || '\u2014') +
        '\nData do pagamento (campo): ' + dd(f.dtPag) +
        '\nComprovante anexado: ' + (f.comprovante ? 'sim' : 'n\u00e3o') + ' \u00b7 conclus\u00e3o: ' + dd(f.dtConcl) +
        '\nChegada na Finaliza\u00e7\u00e3o da Compra: ' + dd(FIN.compra && FIN.compra[sol]) + ' \u00b7 na Auditoria do Pagamento: ' + dd(FIN.pag && FIN.pag[sol]) +
        '\nAssinatura validada: ' + dd(FIN.val && (FIN.val[sol] || FIN.ass[sol])) +
        '\nValores (fundo): pago ' + brl2(valoresFundo(sol, {}).pago) + (valoresFundo(sol, {}).fixo ? (f.vPagoFundo ? ' (campo "Valor pago pelo fundo")' : ' (lista do financeiro)') + '; a regra daria ' + brl2(valoresFundo(sol, {}).calculado) : '') +
        ' \u00b7 face ' + brl2(valoresFundo(sol, {}).face) +
        (f.partes && f.partes.autor ? '\nAprovada: ' + (f.partes.autor.apDEx ? 'proposta do Diretor Executivo' : f.partes.autor.apSP ? '2\u00aa proposta' : f.partes.autor.apAutor ? '1\u00aa proposta' : 'nenhum parecer de aprova\u00e7\u00e3o') : '') +
        (f.nums ? '\n\nValores no formul\u00e1rio:\n' + Object.keys(f.nums).map(function (k) { return k + ' = ' + brl2(f.nums[k]); }).join('\n') : '') +
        (f.partes && f.partes.autor && f.partes.autor.pp ? '\nAutor: 1\u00aa proposta ' + brl2(f.partes.autor.pp) + ' \u00b7 para hoje (Dir. Exec.) ' + brl2(f.partes.autor.neg[0]) +
          ' \u00b7 novo para hoje ' + brl2(f.partes.autor.neg[1]) + ' \u00b7 para hoje ' + brl2(f.partes.autor.neg[2]) + ' \u00b7 corrigida ' + brl2(f.partes.autor.neg[3]) : '');
    }).join('\n\n'));
    return true;
  }
  function comandoAtivacao(txt) {
    if (diagnosticoFin(txt)) return true;
    var fdm = String(txt || '').trim().match(/^lcb:fundo([12])(?:\s+(\S+))?$/i);
    if (fdm) {
      var chaveF = 'lcbFundo' + fdm[1];
      if (fdm[2] && fdm[2].toLowerCase() === 'off') { ls(chaveF, 'off'); alert('Vis\u00e3o do Fundo ' + (fdm[1] === '1' ? 'I' : 'II') + ' desativada neste computador. A p\u00e1gina vai recarregar.'); location.reload(); return true; }
      if (!fdm[2] || !(window.crypto && crypto.subtle)) { alert('Para liberar, digite: lcb:fundo' + fdm[1] + ' <c\u00f3digo de acesso>'); return true; }
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(fdm[2].toUpperCase())).then(function (buf) {
        var hex = [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        if (hex === CFG.fundosHash['fundo' + fdm[1]]) {
          ls(chaveF, 'on'); ls(CFG.keys.layoutInst, 'fundo' + fdm[1]);
          alert('Vis\u00e3o do Fundo ' + (fdm[1] === '1' ? 'I' : 'II') + ' liberada neste computador. A p\u00e1gina vai recarregar.'); location.reload();
        } else alert('C\u00f3digo de acesso inv\u00e1lido.');
      });
      return true;
    }
    // ---- Sonda do 177 (Migracao Juridico Acompanhamento): descobre como dividir o export ----
    // Diagnostico temporario. Digite "lcb:sonda177" na busca do Kanban. So LE, nao altera nada.
    if (/^lcb:sonda177$/i.test(String(txt || '').trim())) {
      (function () {
        var F177 = ['177', '554b7caa-19d7-42f0-8c31-31b2fc76f3b7'];
        var LIM = CFG.producao.limiteLinhas;
        var base = LC.base || baseDe(LC.url);
        if (!base) { alert('Abra o Kanban em Acompanhar solicitacoes antes de rodar a sonda.'); return; }
        var url = function (extra) {
          var u = new URL(base);
          u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/export/requests/csvsemicolon');
          ['pagenumber', 'recordsperpage', 'keyword', 'startBegin', 'startEnd', 'endBegin', 'endEnd', 'flowStatus', 'taskStatus'].forEach(function (k) { u.searchParams.delete(k); });
          u.searchParams.set('codFlowsOrServices', F177[0] + ';' + F177[1] + ';0;0');
          Object.keys(extra || {}).forEach(function (k) { u.searchParams.set(k, extra[k]); });
          return u.href;
        };
        var conta = function (rotulo, extra) {
          return getJson(nossa(url(extra))).then(function (j) {
            var linhas = lerCsv(decodificar(j && j.success && j.success.fileContent));
            var n = Math.max(0, linhas.length - 1);
            var p1 = (linhas[1] || []).slice(0, 2).join(' ').slice(0, 24);
            return { rotulo: rotulo, n: n, cortou: n >= LIM, cols: linhas.length ? linhas[0].length : 0, p1: p1 };
          }).catch(function (e) { return { rotulo: rotulo, erro: (e && e.message) || 'erro' }; });
        };
        var testes = [
          ['tudo (sem filtro)', {}],
          ['pagina 2 (pagenumber=2)', { pagenumber: '2' }],
          ['pagina 2 + recordsperpage=1000', { pagenumber: '2', recordsperpage: '1000' }],
          ['recordsperpage=5000', { recordsperpage: '5000' }],
          ['flowStatus=S + taskStatus=S', { flowStatus: 'S', taskStatus: 'S' }],
          ['flowStatus=S + taskStatus=N', { flowStatus: 'S', taskStatus: 'N' }],
          ['flowStatus=N + taskStatus=S', { flowStatus: 'N', taskStatus: 'S' }],
          ['flowStatus=N + taskStatus=N', { flowStatus: 'N', taskStatus: 'N' }],
          ['keyword=RPV', { keyword: 'RPV' }],
          ['keyword=Recebida', { keyword: 'Recebida' }],
          ['keyword=1', { keyword: '1' }],
          ['keyword=2', { keyword: '2' }]
        ];
        var out = [], i = 0;
        (function prox() {
          if (i >= testes.length) {
            var txt2 = 'SONDA 177 - limite do Zeev: ' + LIM + ' linhas\n\n' + out.map(function (r) {
              return r.erro ? (r.rotulo + ': ERRO ' + r.erro)
                : (r.rotulo + ': ' + r.n + ' linhas' + (r.cortou ? ' CORTOU' : '') + (r.p1 ? ' | 1o: ' + r.p1 : ''));
            }).join('\n');
            try { console.log(txt2); } catch (e) { /* ignora */ }
            try { navigator.clipboard.writeText(txt2); } catch (e) { /* ignora */ }
            alert(txt2 + '\n\n(copiado para a area de transferencia e para o console)');
            return;
          }
          var t = testes[i++];
          conta(t[0], t[1]).then(function (r) { out.push(r); prox(); });
        })();
      })();
      return true;
    }
    var om = String(txt || '').trim().match(/^lcb:operacoes(?:\s+(\S+))?$/i);
    if (om) {
      if (om[1] && om[1].toLowerCase() === 'off') {
        ls(CFG.keys.operacoes, 'off');
        alert('Acompanhamento de Opera\u00e7\u00f5es desativado neste computador. A p\u00e1gina vai recarregar.'); location.reload(); return true;
      }
      if (!om[1] || !(window.crypto && crypto.subtle)) { alert('Para liberar, digite: lcb:operacoes <c\u00f3digo de acesso>'); return true; }
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(om[1].toUpperCase())).then(function (buf) {
        var hex = [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        if (hex === CFG.operacoesHash) {
          ls(CFG.keys.operacoes, 'on');
          alert('Acompanhamento de Opera\u00e7\u00f5es liberado neste computador. A p\u00e1gina vai recarregar.'); location.reload();
        } else alert('C\u00f3digo de acesso inv\u00e1lido.');
      });
      return true;
    }
    var fm = String(txt || '').trim().match(/^lcb:financeiro(?:\s+(\S+))?$/i);
    if (fm) {
      if (fm[1] && fm[1].toLowerCase() === 'off') {
        ls(CFG.keys.financeiro, 'off');
        alert('Vis\u00e3o Financeiro desativada neste computador. A p\u00e1gina vai recarregar.'); location.reload(); return true;
      }
      if (!fm[1] || !(window.crypto && crypto.subtle)) { alert('Para liberar a vis\u00e3o Financeiro, digite: lcb:financeiro <c\u00f3digo de acesso>'); return true; }
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(fm[1].toUpperCase())).then(function (buf) {
        var hex = [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        if (hex === CFG.financeiroHash) {
          ls(CFG.keys.financeiro, 'on');
          alert('Vis\u00e3o Financeiro liberada neste computador. A p\u00e1gina vai recarregar.'); location.reload();
        } else alert('C\u00f3digo de acesso inv\u00e1lido.');
      });
      return true;
    }
    var m = String(txt || '').trim().toLowerCase().match(/^lcb:(dashboard|comissoes|gestor)(\s+off)?$/);
    if (!m) return false;
    var CHAVES = { dashboard: 'lcbPainel', comissoes: 'lcbComissoes', gestor: CFG.keys.gestor };
    var NOMES = { dashboard: 'Atalho do Dashboard', comissoes: 'Atalho das Comiss\u00f5es', gestor: 'Painel do gestor' };
    ls(CHAVES[m[1]], m[2] ? 'off' : 'on');
    alert(NOMES[m[1]] + (m[2] ? ' desativado' : ' ativado') +
      ' neste computador. A p\u00e1gina vai recarregar.');
    location.reload();
    return true;
  }

  // \u2500\u2500 Atalhos no menu lateral (rodam em todas as p\u00e1ginas, independentes do Kanban) \u2500\u2500
  (function () {
    var ativos = CFG.atalhos.filter(function (a) {
      return ls(a.chave) === 'on' && /^https:\/\//.test(a.url);
    });
    if (!ativos.length) return;
    function norm(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
    function inserir() {
      ativos.forEach(function (a) {
        if (document.querySelector('[data-lcbk-atalho="' + a.chave + '"]')) return;
        var ref = Array.prototype.find.call(document.querySelectorAll('a'), function (x) {
          return norm(x.textContent) === a.depoisDe;
        });
        if (!ref) return;
        var item = (ref.closest('li') && ref.closest('li').contains(ref)) ? ref.closest('li') : ref;
        var clone = item.cloneNode(true);
        clone.setAttribute('data-lcbk-atalho', a.chave);
        clone.removeAttribute('id');
        Array.prototype.forEach.call(clone.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
        [clone].concat(Array.prototype.slice.call(clone.querySelectorAll('*'))).forEach(function (x) {
          x.classList.remove('active', 'is-active', 'selected', 'current');
          x.removeAttribute('aria-current');
          Array.prototype.slice.call(x.attributes).forEach(function (at) {
            if (/^data-/.test(at.name) && at.name !== 'data-lcbk-atalho') x.removeAttribute(at.name);
          });
        });
        var link = clone.tagName === 'A' ? clone : clone.querySelector('a');
        if (!link) return;
        link.href = a.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        // troca s\u00f3 o texto do item, mantendo o \u00edcone e o estilo do Zeev
        var w = document.createTreeWalker(link, NodeFilter.SHOW_TEXT), n, trocou = false;
        while ((n = w.nextNode())) {
          if (norm(n.nodeValue)) {
            if (!trocou) { n.nodeValue = a.texto; trocou = true; } else { n.nodeValue = ''; }
          }
        }
        link.setAttribute('title', a.texto + ' (abre em nova aba)');
        link.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          window.open(a.url, '_blank', 'noopener,noreferrer');
        }, true);
        item.parentNode.insertBefore(clone, item.nextSibling);
      });
    }
    var t, tentativas = 0;
    function agendar() { clearTimeout(t); t = setTimeout(inserir, 300); }
    var timer = setInterval(function () {
      inserir();
      if (++tentativas > 20) clearInterval(timer);
    }, 500);
    try { new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  })();

  // vers\u00e3o do script: aparece na barra (ajuda no suporte) e zera escolhas salvas por vers\u00f5es antigas
  var VERSAO = '2026-12-30a';
  if (ls('lcbKanbanVersao') !== VERSAO) {
    if (ls('lcbKanbanVersao') !== '2026-10-21') { try { localStorage.removeItem('lcbKanbanLayout'); } catch (e) {} }
    ls('lcbKanbanVersao', VERSAO);
  }

  var flag = ls(CFG.keys.flag);
  if (flag === 'off' || (CFG.pilot && flag !== 'on')) return;
  var MODO = CFG.path.test(location.pathname) ? 'tarefas' :
    CFG.pathInstancias.test(location.pathname) ? 'instancias' : '';
  if (!MODO) return;

  // \u2550\u2550\u2550 UTILIT\u00c1RIOS \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var DIA = 86400000;
function fmtN(n) { return Number(n).toLocaleString('pt-BR'); }
  function clean(s) { return (s == null ? '' : String(s)).replace(/\s+/g, ' ').trim(); }
  function lower(s) { return clean(s).toLowerCase(); }
  function txt(el) { return el ? clean(el.textContent) : ''; }
  function digits(s) { var m = clean(s).match(/\d+/); return m ? m[0] : ''; }
  function $$(q, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(q)); }
  function firstLine(el) {
    if (!el) return '';
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var t = clean(n.nodeValue); if (t) return t; }
    return '';
  }
  // Linhas de uma c\u00e9lula pela estrutura do HTML (blocos/linhas de resumo), n\u00e3o pelo texto
  // renderizado: com a tabela escondida, innerText junta tudo numa linha s\u00f3.
  function linhasDe(el) {
    if (!el) return [];
    var rows = el.querySelectorAll('[class*="summary-row"]');
    var out = [];
    if (rows.length) {
      out.push(firstLine(el));
      Array.prototype.forEach.call(rows, function (r) { out.push(clean(r.textContent)); });
    } else {
      Array.prototype.forEach.call(el.children.length ? el.children : [el], function (c) {
        out.push(clean(c.textContent));
      });
    }
    return out.filter(Boolean);
  }
  // Segunda prote\u00e7\u00e3o: nada com cara de CPF/CNPJ chega ao card.
  // R\u00f3tulos que podem vir colados no texto do resumo do Zeev. Tudo a partir do primeiro
  // deles \u00e9 descartado: o card s\u00f3 mostra o nome.
  var ROTULOS = /(cpf|cnpj|rg|telefone|celular|whats\w*|e-?mail|p[a\u00e1]gina de origem|processo|n[u\u00fa]mero do processo|ativo|viabilidade|desqualifica\w*|valor\w*|etapa\w*|oab|endere[c\u00e7]o)\s*(do cliente\s*)?:/i;
  function cortarRotulos(t) {
    var m = String(t || '').search(ROTULOS);
    return m === -1 ? String(t || '') : String(t).slice(0, m);
  }
  // Segunda prote\u00e7\u00e3o: nada com cara de CPF, CNPJ, telefone ou e-mail chega ao card,
  // mesmo colado em outras palavras.
  function semDoc(t) {
    return clean(String(t || '')
      .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '')
      .replace(/(^|\D)\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?!\d)/g, '$1')
      .replace(/(^|\D)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, '$1')
      .replace(/\(?\b\d{2}\)?\s*9?\d{4}[-\s]?\d{4}(?!\d)/g, '')
      .replace(/(cpf|cnpj|telefone|celular)\s*:?\s*$/i, ''));
  }
  function sameOrigin(href) {
    try {
      var u = new URL(href, location.origin);
      return u.origin === location.origin ? u.href : null;
    } catch (e) { return null; }
  }
  function toDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    var s = String(v);
    var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
    var d = m ? new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[4] ? +m[5] : 0) : new Date(s);
    return isNaN(d) ? null : d;
  }
  function dias(d) { return d ? Math.max(0, Math.floor((Date.now() - d.getTime()) / DIA)) : null; }
  function fmtData(d, hora) {
    if (!d) return '';
    var s = d.toLocaleDateString('pt-BR');
    return hora ? s + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : s;
  }

  var NOME_ETAPA = CFG.nomesEtapa;
  function codigoDe(atividade) {
    var m = clean(atividade).match(/^(SP|TP|TI|T)\s*0*(\d+)(?:\.0*(\d+))?/i);
    if (!m) return '';
    return m[1].toUpperCase() + ('0' + m[2]).slice(-2) + (m[3] ? '.' + ('0' + m[3]).slice(-2) : '');
  }
  // Classifica uma atividade pelo c\u00f3digo + fluxo. Sem c\u00f3digo conhecido: \u00e1rea '' e etapa 'outros'.
  // Negocia\u00e7\u00f5es (v1 e v2 t\u00eam c\u00f3digos diferentes para a mesma etapa: na v2, T10 = an\u00e1lise jur\u00eddica,
  // T16 = an\u00e1lise das pend\u00eancias, T22 = validar assinatura, T27 = finaliza\u00e7\u00e3o da compra\u2026). Por isso a
  // etapa \u00e9 reconhecida pelo NOME da tarefa; o c\u00f3digo s\u00f3 \u00e9 usado se o nome n\u00e3o for reconhecido.
  var ETAPA_POR_NOME = [
    [/solicitar aprovacao da gestora/, 'juridico', 'solgestora'],   // T27: o jur\u00eddico pede a aprova\u00e7\u00e3o \u00e0 gestora
    [/gestora.*fundo\s*(ii|2)\b/, 'juridico', 'gestora2'],          // T29-Aprova\u00e7\u00e3o da Gestora do Fundo II
    [/gestora.*fundo\s*(i|1)\b/, 'juridico', 'gestora1'],           // T28-Aprova\u00e7\u00e3o da Gestora do Fundo I
    [/gestora/, 'juridico', 'gestora'],                               // outra tarefa da gestora: fundo pelo formul\u00e1rio
    [/auditar pagamento|finalizacao da compra|liquidacao|astrea|acompanhamento do ativo|acompanhar o ativo|nova negociacao/, 'juridico', 'pos'],
    [/aprovacao para o fundo|aprovacao do fundo|protocol|cessao de credito/, 'juridico', 'cessao'],
    [/validar.*video|video.*validar/, 'juridico', 'video'],
    [/video/, 'comercial', 'video'],
    [/validar.*assinatura/, 'juridico', 'contrato'],
    [/assinatura/, 'comercial', 'assinatura'],
    [/elaborar.*contrato/, 'juridico', 'contrato'],
    [/analise juridica d[ae]s? pendencia|pendencias? juridica/, 'juridico', 'pendjur'],
    [/corrigir|pendencia/, 'comercial', 'pendencias'],
    [/reprova|recusa|conselho/, 'juridico', 'reprovacao'],
    [/analise juridica|parecer juridico/, 'juridico', 'analise'],
    [/anexar documenta|documentacao/, 'juridico', 'documentacao'],
    [/diretor financeiro/, 'financeiro', 'proposta'],
    [/proposta|parecer do diretor comercial/, 'comercial', 'proposta'],
    [/negociar|sdr|proximo contato/, 'comercial', 'negociacao']
  ];
  var ETAPA_PAI_POR_NOME = [
    [/analisar viabilidade|analisar relacionamento/, 'triagem', 'triagem'],
    [/acompanhar lead/, 'triagem', 'acompanhar'],
    [/negociar compra|analisar processo e negociar/, 'comercial', 'ppp'],
    [/astrea|proxima analise|classificar processo ppf|\bppf\b/, 'triagem', 'ppf']
  ];
  function nomeTarefa(atividade) {
    return String(atividade || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^\s*(sp|tp|ti|t)\s*[\d.]+\s*-?\s*/, '');
  }
  // T31-Auditar Pagamento em diante (T31, T32, T33\u2026 e os subprocessos SP01/SP02) \u00e9 p\u00f3s-pagamento.
  // Vale pelo N\u00daMERO, ent\u00e3o tarefa nova criada depois entra sozinha, sem depender do nome.
  function depoisDaAuditoria(atividade) {
    var c = String(codigoDe(atividade) || '').toUpperCase();
    var m = /^T(\d+)$/.exec(c);
    return !!m && parseInt(m[1], 10) >= 31;                       // os subprocessos SP j\u00e1 v\u00eam do mapa de atividades
  }
  function classificar(tipo, atividade) {
    if (atividade) {
      var nm = nomeTarefa(atividade), regras = tipo === 'filho' ? ETAPA_POR_NOME : ETAPA_PAI_POR_NOME;
      if (tipo === 'filho' && depoisDaAuditoria(atividade)) return { area: 'juridico', etapa: 'pos' };
      // T26-Elaborar o Parecer Jur\u00eddico (v2): vai para "Contrato & Assinatura"
      if (tipo === 'filho' && codigoDe(atividade) === 'T26' && /parecer/.test(nm)) return { area: 'juridico', etapa: 'contrato' };
      for (var i = 0; i < regras.length; i++) if (regras[i][0].test(nm)) return { area: regras[i][1], etapa: regras[i][2] };
    }
    var mapa = CFG.atividades[tipo] || CFG.atividades.filho;
    var r = mapa[codigoDe(atividade)];
    return r ? { area: r[0], etapa: r[1] } : { area: '', etapa: 'outros' };
  }
  function colunasEsteira(id) {
    return CFG.esteiras[id].cols.map(function (c) {
      return { id: c[0], name: c[1], areas: c[2], etapas: c[3], precisaB: true,
               unica: c[3].length === 1 && c[3][0] !== '*' };
    });
  }
  function colunaDe(id, it) {
    var cols = CFG.esteiras[id].cols;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      if ((c[2].indexOf('*') !== -1 || c[2].indexOf(it.area) !== -1) &&
          (c[3].indexOf('*') !== -1 || c[3].indexOf(it.stage) !== -1)) return c[0];
    }
    return 'outros';
  }
  // Time prov\u00e1vel da pessoa: \u00e1rea da maioria das tarefas dela em Minhas tarefas.
  var AREA_PARA_ESTEIRA = { comercial: 'comercial', financeiro: 'comercial', juridico: 'juridico',
                            conselho: 'juridico', triagem: 'triagem' };
  function detectarArea(tarefas) {
    var n = {};
    tarefas.forEach(function (t) { if (t.area) n[t.area] = (n[t.area] || 0) + 1; });
    var melhor = '', max = 0;
    Object.keys(n).forEach(function (k) { if (n[k] > max) { max = n[k]; melhor = k; } });
    if (melhor) ls('lcbKanbanArea', AREA_PARA_ESTEIRA[melhor] || '');
    return AREA_PARA_ESTEIRA[melhor] || ls('lcbKanbanArea') || '';
  }

  var NOME_TIPO = {};
  CFG.tipos.forEach(function (t) { NOME_TIPO[t[0]] = t[1]; });
  function tipoDe(processo) {
    for (var i = 0; i < CFG.tipos.length; i++) {
      if (CFG.tipos[i][2].test(processo || '')) return CFG.tipos[i][0];
    }
    return 'pai';
  }

  function quemSouEu() {
    if (!CFG.eu.seletor) return '';
    var el = document.querySelector(CFG.eu.seletor);
    if (!el) return '';
    var v = CFG.eu.atributo === 'textContent' ? el.textContent : el.getAttribute(CFG.eu.atributo);
    var m = clean(v).match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
    return m ? m[0].toLowerCase() : '';
  }

  // \u2550\u2550\u2550 FONTE A: tarefas com a pessoa (DOM de Minhas tarefas) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  function parseDue(cell) {
    if (!cell) return null;
    var t = lower(cell.textContent);
    var m = t.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\D{1,4}(\d{1,2}):(\d{2}))?/);
    var d;
    if (m) {
      if (+m[3] >= 9999) return { none: true };
      d = new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 23, m[4] ? +m[5] : 59);
    } else {
      var rel = /ontem/.test(t) ? -1 : /hoje/.test(t) ? 0 : /amanh/.test(t) ? 1 : null;
      if (rel === null) return null;
      var h = t.match(/(\d{1,2}):(\d{2})/), n = new Date();
      d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + rel, h ? +h[1] : 23, h ? +h[2] : 59);
    }
    return isNaN(d) ? null : { date: d };
  }

  function lerTarefas() {
    var s = CFG.sel;
    return $$(s.body + ' ' + s.row).map(function (tr) {
      var q = function (x) { return tr.querySelector(x); };
      var taskCell = q(s.task), expCell = q(s.expires);
      var due = parseDue(expCell), now = new Date();
      var late = !!(due && due.date && due.date < now) || !!(expCell && expCell.querySelector('.text-danger'));
      var numero = txt(q(s.number)) || ('#' + (tr.getAttribute('data-key') || ''));
      var titulo = txt(q(s.title)) || firstLine(taskCell) || 'Tarefa sem t\u00edtulo';
      var processo = txt(q(s.app));
      var tipo = tipoDe(processo), cl = classificar(tipo, titulo);
      return {
        kind: 'tarefa', tr: tr, taskCell: taskCell,
        link: q('a.task-open-link[href]') || q('a.task-open-button[href]') || (taskCell && taskCell.querySelector('a[href]')),
        info: infoResumo(q('.task-cell--summary') || q('.task-summary')),
        num: digits(numero), numero: numero, titulo: semDoc(titulo), processo: semDoc(processo),
        atividade: semDoc(titulo), quem: firstLine(q(s.requester)),
        due: due, late: late,
        today: !!(due && due.date && !late && due.date.toDateString() === now.toDateString()),
        stage: cl.etapa, area: cl.area,
        tipo: tipo
      };
    });
  }

  // \u2550\u2550\u2550 FONTE B: leads da pessoa (Acompanhar solicita\u00e7\u00f5es) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var B = { status: CFG.acompanhamento.url ? 'carregando' : 'off', rows: [], erro: '', em: null, ocupado: false };
  var eu = '';

  function normalizar(r) {
    if (!r) return null;
    var num = digits(r.numero);
    if (!num) return null;
    var processo = clean(r.processo);
    return {
      num: num, numero: '#' + num, processo: processo,
      tipo: NOME_TIPO[r.tipo] ? r.tipo : tipoDe(processo),
      titulo: clean(r.titulo), atividade: clean(r.atividade),
      responsavel: clean(r.responsavel), responsavelEmail: lower(r.responsavelEmail),
      donoTriagem: lower(r.donoTriagem), donoNegociacao: lower(r.donoNegociacao),
      donoTriagemNome: clean(r.donoTriagemNome), donoNegociacaoNome: clean(r.donoNegociacaoNome),
      finalizado: r.finalizado === true || r.finalizado === 'true' || r.finalizado === 1,
      resultado: clean(r.resultado), desde: toDate(r.desde), fimEm: toDate(r.fimEm),
      href: r.url ? sameOrigin(r.url) : null
    };
  }

  function buscar() {
    var url = CFG.acompanhamento.url ? sameOrigin(CFG.acompanhamento.url) : null;
    if (!url) { B.status = 'off'; render(); return; }
    eu = quemSouEu();
    if (!eu) { B.status = 'semUsuario'; render(); return; }
    if (B.ocupado) return;
    B.ocupado = true;
    var ctrl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    fetch(url, {
      method: 'GET', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (!/json/i.test(r.headers.get('content-type') || '')) throw new Error('a resposta n\u00e3o veio em JSON (sess\u00e3o expirada?)');
      return r.json();
    }).then(function (json) {
      var rows = (CFG.acompanhamento.mapear(json) || []).slice(0, CFG.acompanhamento.limite);
      B.rows = rows.map(normalizar).filter(Boolean);
      B.status = 'ok'; B.erro = ''; B.em = new Date();
      return avaliarEquipe();
    }).catch(function (e) {
      B.status = 'erro';
      B.erro = e && e.name === 'AbortError' ? 'tempo esgotado' : (e && e.message) || 'erro desconhecido';
    }).then(function () {
      clearTimeout(to);
      B.ocupado = false;
      render();
    });
  }

  // \u2500\u2500\u2500 Vis\u00e3o da equipe \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var podeEquipe = false;
  function donoDe(r) { return r.tipo === 'pai' ? r.donoTriagem : r.donoNegociacao; }
  function donoNomeDe(r) {
    var nome = r.tipo === 'pai' ? r.donoTriagemNome : r.donoNegociacaoNome;
    var d = donoDe(r);
    return nome || (d ? d.split('@')[0] : 'Sem dono');
  }
  function sha256(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) {
        return ('0' + x.toString(16)).slice(-2);
      }).join('');
    });
  }
  function avaliarEquipe() {
    var outros = {};
    B.rows.forEach(function (r) { var d = donoDe(r); if (d && d !== eu) outros[d] = 1; });
    var lista = (CFG.equipe.liberados || []).map(lower);
    if (Object.keys(outros).length < CFG.equipe.minimoDonos || !lista.length ||
        !window.crypto || !crypto.subtle || !eu) {
      podeEquipe = false;
      return Promise.resolve();
    }
    return sha256(eu).then(function (h) { podeEquipe = lista.indexOf(h) !== -1; })
      .catch(function () { podeEquipe = false; });
  }
  function lerEquipe() {
    if (B.status !== 'ok' || !podeEquipe) return [];
    var corte = Date.now() - CFG.acompanhamento.fechadasDias * DIA;
    return B.rows.filter(function (r) {
      return !r.finalizado || (r.fimEm && r.fimEm.getTime() >= corte);
    }).map(function (r) {
      var dono = donoDe(r);
      return {
        kind: 'lead', equipe: true,
        num: r.num, numero: r.numero, titulo: r.titulo || r.atividade, processo: r.processo,
        atividade: r.atividade, quem: r.responsavel, tipo: r.tipo, finalizado: r.finalizado,
        resultado: r.resultado, desde: r.desde, fimEm: r.fimEm, href: r.href,
        stage: classificar(r.tipo, r.atividade).etapa, area: classificar(r.tipo, r.atividade).area,
        late: false, today: false,
        dono: dono || '', donoNome: donoNomeDe(r),
        comDono: !r.finalizado && !!dono && r.responsavelEmail === dono
      };
    });
  }

  function lerLeads(numsComigo) {
    if (B.status !== 'ok') return [];
    var corte = Date.now() - CFG.acompanhamento.fechadasDias * DIA;
    var out = [];
    B.rows.forEach(function (r) {
      var meuNeg = r.tipo !== 'pai' && r.donoNegociacao === eu;
      var meuTri = r.donoTriagem === eu;
      if (!meuNeg && !meuTri) return;
      if (r.finalizado && (!r.fimEm || r.fimEm.getTime() < corte)) return;
      var comigo = !r.finalizado && !!r.responsavelEmail && r.responsavelEmail === eu;
      if (comigo && numsComigo[r.num]) return;          // j\u00e1 aparece pela fonte A
      out.push({
        kind: comigo ? 'comigoExt' : 'lead', meuNeg: meuNeg, meuTri: meuTri,
        num: r.num, numero: r.numero, titulo: r.titulo || r.atividade, processo: r.processo,
        atividade: r.atividade, quem: r.responsavel, tipo: r.tipo, finalizado: r.finalizado,
        resultado: r.resultado, desde: r.desde, fimEm: r.fimEm, href: r.href,
        stage: classificar(r.tipo, r.atividade).etapa, area: classificar(r.tipo, r.atividade).area,
        late: false, today: false
      });
    });
    return out;
  }

  // \u2550\u2550\u2550 DISPOSI\u00c7\u00d5ES \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var comVoce = function (it) { return it.kind === 'tarefa' || it.kind === 'comigoExt'; };

  // Executar tarefas: o quadro mostra S\u00d3 as tarefas da pessoa. Nas esteiras, cada tarefa vai
  // para a coluna da etapa em que est\u00e1 (mapa de atividades). Sem colunas que dependem de dados
  // que n\u00e3o existem (dono do lead), para n\u00e3o mostrar coluna vazia com aviso.
  function esteiraTarefas(id, nome) {
    return {
      nome: nome,
      cols: function () {
        return colunasEsteira(id).map(function (c) {
          c.precisaB = false;
          if (id === 'juridico' && c.id === 'pos') { c.name = 'Pagos'; c.ok = true; }
          return c;
        }).concat([{ id: 'outros', name: 'Outras etapas', opcional: true }]);
      },
      place: function (it) {
        if (!comVoce(it)) return null;
        if (id === 'juridico' && it.tipo === 'filho') {
          // T30: s\u00f3 sai de Protocolo AGU quando \"Protocolo realizado na AGU?\" for respondido
          if (/finalizacao da compra/.test(nomeTarefa(it.atividade || it.titulo))) return protocoloAGUFeito(it.num) ? 'cessao' : 'agu';
          if (it.stage === 'gestora') return fundoDe(it) === 'II' ? 'gestora2' : 'gestora1';
        }
        // Executar tarefas \u00e9 fila de trabalho: um card, um lugar s\u00f3 (sem espelho, para n\u00e3o confundir
        // quem executa). A T32 fica s\u00f3 em Comprovante de Pagamento, e n\u00e3o em P\u00f3s-cess\u00e3o.
        if (id === 'juridico' && naT32(it)) return 'compPag';
        var cT = colunaDe(id, it);
        if (id === 'juridico' && cT === 'documentacao') return null;   // T08 n\u00e3o conta no jur\u00eddico
        // T10: s\u00f3 sai de DataJuri quando \"DataJuri analisado\" estiver preenchido
        if (id === 'juridico' && it.tipo === 'filho' && cT === 'analise' && !dataJuriPreenchido(it.num)) return 'datajuri';
        return cT;
      }
    };
  }
  var LAYOUTS = {
    status: {
      nome: 'Por status',
      cols: function () {
        var c = [{ id: 'backlog', name: 'No prazo' }];
        if (B.status !== 'off') c.push({ id: 'andamento', name: 'Em andamento', precisaB: true, dica: 'Seus leads com participantes' },
                                       { id: 'fechadas', name: 'Fechadas', precisaB: true, ok: true });
        c.push({ id: 'atrasadas', name: 'Atrasadas', alert: true });
        return c;
      },
      place: function (it) {
        if (comVoce(it)) return it.late ? 'atrasadas' : 'backlog';
        return it.finalizado ? 'fechadas' : 'andamento';
      }
    },
    negociacao: esteiraTarefas('comercial', 'Esteira comercial'),
    juridico: esteiraTarefas('juridico', 'Esteira jur\u00eddica'),
    triagem: esteiraTarefas('triagem', 'Esteira de triagem')
  };
  var ESTEIRA_PARA_LAYOUT = { comercial: 'negociacao', juridico: 'juridico', triagem: 'triagem' };
  function layoutAtivo() {
    if (LAYOUTS[state.layout] && (!LAYOUTS[state.layout].restrito || podeEquipe)) return state.layout;
    return ESTEIRA_PARA_LAYOUT[state.area] || 'status';
  }

  function ordenar(colId, list) {
    var key;
    if (colId === 'fechadas' || colId === 'encerrados') {
      key = function (x) { return -(x.fimEm ? x.fimEm.getTime() : 0); };
    } else if (colId === 'backlog' || colId === 'atrasadas') {
      key = function (x) {
        var t = x.due && x.due.date ? x.due.date.getTime() : 8.64e15;
        return (x.late ? -1e16 : 0) + t;
      };
    } else {
      key = function (x) { return x.desde ? x.desde.getTime() : 8.64e15; };   // mais parado primeiro
    }
    return list.sort(function (a, b) { return key(a) - key(b); });
  }

  // \u2550\u2550\u2550 RENDER (createElement + textContent) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // \u2550\u2550\u2550 ABRIR A TAREFA SEM SAIR DO KANBAN \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // A tarefa abre num painel por cima do quadro (mesma origem), com "Voltar ao Kanban".
  // Ao voltar, o quadro s\u00f3 rel\u00ea os dados; n\u00e3o recarrega a p\u00e1gina.
  var gaveta = null;
  function urlAbrivel(url) {
    var u = url && !/^\s*(#|javascript:)/i.test(url) ? sameOrigin(url) : null;
    if (!u) return null;
    var x = new URL(u);
    return x.pathname + x.search === location.pathname + location.search ? null : u;
  }
  function abrirNoPainel(url, titulo) {
    var u = urlAbrivel(url);
    if (!u) return false;
    fecharPainel(false);
    var ov = el('div', 'lcbk-gaveta');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', titulo || 'Tarefa');
    var bar = el('div', 'lcbk-gaveta-bar');
    var voltar = el('button', 'lcbk-voltar', '\u2190 Voltar ao Kanban');
    voltar.type = 'button';
    voltar.addEventListener('click', function () { fecharPainel(true); });
    bar.appendChild(voltar);
    bar.appendChild(el('span', 'lcbk-gaveta-tit', titulo || ''));
    var nova = el('a', 'lcbk-btn', 'Abrir em nova aba');
    nova.href = u; nova.target = '_blank'; nova.rel = 'noopener';
    bar.appendChild(nova);
    ov.appendChild(bar);
    var fr = el('iframe', 'lcbk-gaveta-frame');
    fr.name = 'lcbk-painel-tarefa';
    fr.title = titulo || 'Tarefa';
    fr.addEventListener('load', function () {
      try { if (!fr.contentDocument || !fr.contentDocument.body) throw new Error('vazio'); }
      catch (e) { fecharPainel(false); location.assign(u); }   // Zeev n\u00e3o deixou abrir no painel: abre como antes
    });
    fr.src = u;
    ov.appendChild(fr);
    document.body.appendChild(ov);
    document.documentElement.classList.add('lcbk-travado');
    gaveta = { ov: ov, fr: fr };
    voltar.focus();
    return true;
  }
  function fecharPainel(atualizar) {
    if (!gaveta) return;
    gaveta.ov.remove();
    gaveta = null;
    document.documentElement.classList.remove('lcbk-travado');
    if (!atualizar) return;
    if (MODO === 'tarefas') { if (LT.url && !LT.carregando) { buscarContagem(); carregarTarefas(); } }
    else if (LC.url && !LC.carregando) carregarTudo();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && gaveta) fecharPainel(true); });
  window.addEventListener('message', function (e) {
    if (gaveta && e.origin === location.origin && e.source === gaveta.fr.contentWindow && e.data && e.data.lcbk === 'voltar') fecharPainel(true);
  });
  function abrirComTecla(e, url, titulo, padrao) {
    var u = urlAbrivel(url);
    if (u && e && (e.ctrlKey || e.metaKey || e.button === 1)) { window.open(u, '_blank', 'noopener'); return; }
    if (!abrirNoPainel(url, titulo)) padrao();
  }

  function abrirTarefa(t) {
    if (t.tr && document.contains(t.tr)) {
      if (t.link) t.link.click();
      else if (t.taskCell) t.taskCell.click();
      else t.tr.click();
    } else if (t.href) {
      location.assign(t.href);
    }
  }

  function valorNum(v) {
    var m = String(v || '').replace(/[^\d,.-]/g, '');
    if (!m) return 0;
    return parseFloat(m.replace(/\./g, '').replace(',', '.')) || 0;
  }
  function moedaCurta(n) {
    return n >= 1e6 ? 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'
      : n >= 1e3 ? 'R$ ' + Math.round(n / 1e3).toLocaleString('pt-BR') + ' mil' : 'R$ ' + Math.round(n).toLocaleString('pt-BR');
  }
  function mascararCpf(cpf) { return '***.' + cpf.slice(4, 11) + '-**'; }
  function blocoInfo(c, info, comNome, colId, semCpf) {
    if (!info) return;
    if (comNome && info.nome) c.appendChild(el('div', 'lcbk-cli', info.nome));
    if (info.cpf && !semCpf) {
      var completo = CFG.resumo.cpf === 'completo';
      var lin = el('div', 'lcbk-proc');
      lin.appendChild(el('span', null, 'CPF '));
      var v = el(completo ? 'strong' : 'button', completo ? null : 'lcbk-cpf', completo ? info.cpf : mascararCpf(info.cpf));
      if (!completo) {
        v.type = 'button';
        v.title = 'Mostrar o CPF completo';
        v.setAttribute('aria-label', 'Mostrar o CPF completo');
        v.addEventListener('click', function (e) {
          e.stopPropagation();                               // n\u00e3o abre a tarefa
          var aberto = v.textContent === info.cpf;
          v.textContent = aberto ? mascararCpf(info.cpf) : info.cpf;
          v.title = aberto ? 'Mostrar o CPF completo' : 'Ocultar o CPF';
        });
        v.addEventListener('keydown', function (e) { e.stopPropagation(); });
      }
      lin.appendChild(v);
      c.appendChild(lin);
    }
    var linhas = [];
    if (info.procNum) {
      var pr = el('div', 'lcbk-proc');
      pr.appendChild(el('span', null, 'Processo '));
      pr.appendChild(el('strong', null, info.procNum));
      pr.title = 'Processo ' + info.procNum;
      c.appendChild(pr);
    }
    var aceita = ['fecCom', 'cessao', 'fechados', 'pos'].indexOf(colId) !== -1;

    var perdidaCol = /^perd|^rejJur/.test(colId || '');
    var rotProp = colId === 'fechados' || colId === 'pos' ? 'Valor pago' : aceita ? 'Proposta aceita' : perdidaCol ? '\u00daltima proposta' : 'Proposta vigente';
    if (info.face) linhas.push([info.faceRot ? 'Valor de face (honor\u00e1rios)' : 'Valor de face', info.face, '', 'is-face']);
    else if (semCpf) linhas.push(['Valor de face', 'n\u00e3o informado', '', 'is-vazio']);   // jur\u00eddico: sempre mostra a face
    if (info.proposta) linhas.push([rotProp, info.proposta, '', 'is-valor']);
    else if (info.semProposta) linhas.push([rotProp, 'sem proposta', '', 'is-vazio']);
    var elMot = null;
    if (colId === 'pendencias' && info.pend) {
      elMot = el('div', 'lcbk-motivo is-pend', 'Pend\u00eancia: ' + info.pend.replace(/^\s*pend[e\u00ea]ncias?\s*:\s*/i, ''));
      elMot.title = info.pend;
    }
    if (perdidaCol || colId === 'rejJur') {
      var mot = colId === 'perdJur' || colId === 'rejJur' ? (info.motJur || info.motCli) : (info.motCli || info.motJur);
      mot = (mot || '').replace(/^\s*motivo\s*:\s*/i, '').replace(/[\s,;:\u2013-]+$/, '');
      elMot = el('div', 'lcbk-motivo', mot ? 'Motivo: ' + mot : 'Motivo n\u00e3o informado no formul\u00e1rio');
      if (mot) elMot.title = mot;
    }
    if (!linhas.length) { if (elMot) c.appendChild(elMot); return; }
    var g = el('dl', 'lcbk-info');
    linhas.forEach(function (l) {
      g.appendChild(el('dt', null, l[0]));
      var dd = el('dd', l[3], l[1]);
      if (l[2]) dd.appendChild(el('small', null, l[2]));
      g.appendChild(dd);
    });
    c.appendChild(g);
    if (elMot) c.appendChild(elMot);
  }
  function chipTipo(tags, info, semTipo) {
    if (info && info.tipo && !semTipo) tags.appendChild(el('span', 'lcbk-chip is-ativo', info.tipo));
    if (info && info.tentUlt) {
      var hU = (Date.now() - info.tentUlt) / 3600000, lim = CFG.producao.tentativaIntervaloH;
      var tx = hU < 1 ? '\u00faltima h\u00e1 ' + Math.max(1, Math.round(hU * 60)) + ' min' : hU < 48 ? '\u00faltima h\u00e1 ' + Math.floor(hU) + 'h' : '\u00faltima h\u00e1 ' + Math.floor(hU / 24) + ' dias';
      var cu = el('span', 'lcbk-chip is-tent' + (hU >= lim ? ' is-esg' : ''), tx);
      cu.title = '\u00daltima tentativa de contato: ' + new Date(info.tentUlt).toLocaleString('pt-BR') + (hU >= lim ? ' \u2014 passou de ' + lim + 'h' : '');
      tags.appendChild(cu);
    }
    if (info && info.tentTxt) {
      var nT = parseInt(digits(info.tentTxt) || '0', 10);
      tags.appendChild(el('span', 'lcbk-chip is-tent' + (nT >= CFG.producao.tentativasSemSucesso ? ' is-esg' : ''),
        /\d/.test(info.tentTxt) ? 'Tentativas: ' + Math.min(nT, CFG.producao.tentativasSemSucesso) + ' de ' + CFG.producao.tentativasSemSucesso : 'Tentativas: ' + info.tentTxt));
    }
    if (info && info.pagoFin) tags.appendChild(el('span', 'lcbk-chip is-pago', 'Pago (financeiro)'));
    else if (info && info.pagoZeev) tags.appendChild(el('span', 'lcbk-chip is-pago', 'Comprovante no Zeev'));
  }

  // As colunas v\u00e3o at\u00e9 o p\u00e9 da tela: ocultar a faixa de pessoas (ou o aviso) d\u00e1 mais altura ao quadro.
  function ajustarAltura(b) {
    if (!b || !b.isConnected) return;
    var topo = Math.max(0, b.getBoundingClientRect().top);
    b.style.setProperty('--lcbk-alt', Math.max(320, Math.round(window.innerHeight * 0.6), Math.round(window.innerHeight - topo - 70)) + 'px');
  }
  window.addEventListener('resize', function () { ajustarAltura(ui && ui.board); ajustarAltura(uiI && uiI.board); });

  // \u2550\u2550\u2550 TEMA LCbank (Manual Geral V1.0) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var TEMA_LCBANK = [
    ':root{--lcb-marinho:#003050;--lcb-petroleo:#004065;--lcb-indigo:#030094;--lcb-royal:#020381;--lcb-noite:#040F37;--lcb-eletrico:#182EFF;--lcb-vermelho:#C8102E;--lcb-vermelho2:#FF002A;--lcb-bordo:#8B0E22;--lcb-ciano:#D4FFFE;--lcb-superficie:#F5F7FA;--lcb-grafite:#222222;--lcb-linha:#E3E7EE;--lcb-apoio:#5B6B7F;--lcb-t:"Outfit","Montserrat",system-ui,sans-serif;--lcb-c:"Karla","Lato",system-ui,sans-serif}',
    /* barra de filtros: painel de controle */
    '.lcbk-bar{background:#fff;border:1px solid var(--lcb-linha);border-radius:12px;padding:10px 12px;margin:0 0 12px;gap:8px}',
    '.lcbk-tools{gap:8px}',
    '.lcbk-select,.lcbk-search{font-family:var(--lcb-c);font-size:14px;color:var(--lcb-grafite);background:#fff;border:1px solid var(--lcb-linha);border-radius:8px;min-height:36px;padding:6px 10px}',
    '.lcbk-select:hover,.lcbk-search:hover{border-color:#C9D2DE}',
    '.lcbk-seg,.lcbk-btn{font-family:var(--lcb-t);font-weight:500;font-size:13.5px;color:var(--lcb-marinho);background:#fff;border:1px solid var(--lcb-linha);border-radius:8px;min-height:36px;padding:6px 12px;transition:background .15s,border-color .15s,color .15s}',
    '.lcbk-seg:hover,.lcbk-btn:hover{border-color:var(--lcb-marinho);background:#F8FAFC}',
    '.lcbk-seg.is-on{background:var(--lcb-marinho);color:#fff;border-color:var(--lcb-marinho)}',
    '.lcbk-btn.is-on,.lcbk-comigo.is-on{background:var(--lcb-marinho);border-color:var(--lcb-marinho);color:#fff}',
    '.lcbk-seg:focus-visible,.lcbk-btn:focus-visible,.lcbk-select:focus-visible,.lcbk-search:focus-visible,.lcbk-card:focus-visible{outline:2px solid var(--lcb-eletrico);outline-offset:2px}',
    '.lcbk-select:focus,.lcbk-search:focus{border-color:var(--lcb-eletrico);box-shadow:0 0 0 3px rgba(24,46,255,.12);outline:none}',
    '.lcbk-check{font-family:var(--lcb-c);font-size:14px;color:var(--lcb-grafite)}',
    '.lcbk-status{font-family:var(--lcb-c);font-size:12.5px;color:var(--lcb-apoio)}',
    '.lcbk-aviso{font-family:var(--lcb-c);font-size:13.5px;color:var(--lcb-noite);background:var(--lcb-ciano);border:0;border-left:3px solid var(--lcb-petroleo);border-radius:8px;padding:9px 12px}',
    /* distribui\u00e7\u00e3o de trabalho (pessoas e filas) */
    '.lcbk-resumo{gap:8px;padding:0 0 12px}',
    '.lcbk-pessoa{font-family:var(--lcb-c);background:#fff;border:1px solid var(--lcb-linha);border-radius:10px;padding:8px 12px;min-width:170px;box-shadow:none;transition:border-color .15s,background .15s}',
    '.lcbk-pessoa:hover{border-color:var(--lcb-marinho)}',
    '.lcbk-pessoa strong{font-family:var(--lcb-t);font-weight:700;color:var(--lcb-marinho);font-size:14px}',
    '.lcbk-pessoa .lcbk-time{font-family:var(--lcb-t);font-weight:500;letter-spacing:.06em;font-size:10.5px;color:var(--lcb-petroleo)}',
    '.lcbk-pessoa.is-on{border-color:var(--lcb-eletrico);box-shadow:inset 0 0 0 1px var(--lcb-eletrico);background:#F7F8FF}',
    '.lcbk-pessoa.is-fila{background:#FFF7F8;border:1px dashed var(--lcb-vermelho)}',
    '.lcbk-pessoa.is-fila .lcbk-time{color:var(--lcb-vermelho)}',
    '.lcbk-pessoa .is-stuck{color:var(--lcb-vermelho);font-weight:700}',
    /* quadro e colunas */
    '.lcbk-on .lcbk-board{gap:14px}',
    '.lcbk-board.is-loading{position:relative}',
    '.lcbk-board.is-loading::before{content:"";position:absolute;left:0;right:0;top:-6px;height:3px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--lcb-eletrico),transparent);background-size:40% 100%;background-repeat:no-repeat;animation:lcbkCarga 1.2s linear infinite}',
    '@keyframes lcbkCarga{from{background-position:-40% 0}to{background-position:140% 0}}',
    '.lcbk-col{background:var(--lcb-superficie);border:1px solid var(--lcb-linha);border-top:0;border-radius:12px;box-shadow:none;position:relative;overflow:hidden}',
    '.lcbk-col::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--lcbk-cor,var(--lcb-marinho))}',
    '.lcbk-col.is-alert,.lcbk-col.is-ok{background:var(--lcb-superficie)}',
    '.lcbk-head{background:#fff;border-bottom:1px solid var(--lcb-linha);padding:14px 14px 10px;align-items:flex-start}',
    '.lcbk-head h3{font-family:var(--lcb-t);font-weight:700;font-size:13px;letter-spacing:.05em;text-transform:uppercase;color:var(--lcb-marinho)}',
    '.lcbk-head small{font-family:var(--lcb-c);font-size:12px;color:var(--lcb-apoio)}',
    '.lcbk-count{font-family:var(--lcb-t);font-weight:800;font-size:24px;line-height:1;color:var(--lcbk-cor,var(--lcb-marinho));background:none;padding:0;min-width:0}',
    '.lcbk-soma{font-family:var(--lcb-c)!important;font-weight:500!important;font-size:12.5px!important;color:var(--lcb-grafite)!important}',
    '.lcbk-soma.is-prop{color:var(--lcb-marinho)!important;font-weight:700!important}',
    '.lcbk-head>div{min-width:0;flex:1}',
    '.lcbk-head h3{overflow-wrap:anywhere}',
    '.lcbk-head.is-empilhado{display:block}',
    '.lcbk-htop{display:flex;align-items:center;gap:8px;margin-bottom:3px}',
    '.lcbk-htop h3{flex:1;min-width:0;margin:0}',
    '.lcbk-htop .lcbk-exp{margin-left:0}',
    '.lcbk-dica{display:block;font-size:11.5px!important;line-height:1.3;margin-top:1px}',
    '.lcbk-soma{display:flex!important;justify-content:space-between;align-items:baseline;gap:4px 8px;flex-wrap:wrap;font-size:12px!important;line-height:1.35;margin-top:2px}',
    '.lcbk-soma .l{min-width:0}',
    '.lcbk-soma .v{flex:none;white-space:nowrap;font-variant-numeric:tabular-nums;margin-left:auto}',
    '.lcbk-on .lcbk-board{grid-template-columns:repeat(var(--lcbk-cols,4),minmax(240px,1fr))}',
    '.lcbk-ind{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
    '.lcbk-ind-x{font-family:var(--lcb-c);font-weight:700;font-size:11.5px;border-radius:999px;padding:2px 8px}',
    '.lcbk-ind-x.is-atr{background:#FDECEF;color:var(--lcb-vermelho)}',
    '.lcbk-ind-x.is-hoje{background:#FFF4F5;color:var(--lcb-bordo);border:1px solid #F3C6CE}',
    '.lcbk-ind-x.is-fila{background:#EEF1F6;color:var(--lcb-petroleo)}',
    '.lcbk-exp{font-family:var(--lcb-t);font-weight:500;border-color:var(--lcb-linha);color:var(--lcb-marinho);border-radius:8px}',
    '.lcbk-exp:hover{border-color:var(--lcb-marinho);background:#F8FAFC}',
    '.lcbk-list{padding:10px}',
    '.lcbk-empty{font-family:var(--lcb-c);font-size:13px;color:var(--lcb-apoio)}',
    /* cards */
    '.lcbk-card{font-family:var(--lcb-c);background:#fff;border:1px solid var(--lcb-linha);border-left:1px solid var(--lcb-linha);border-radius:10px;padding:12px 13px;box-shadow:0 1px 2px rgba(4,15,55,.04);transition:border-color .12s;contain:layout paint}',
    '.lcbk-card:hover{border-color:#AFBBCB}',
    '.lcbk-list{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scroll-behavior:auto}',
    '.lcbk-card.is-late,.lcbk-card.is-today{border-left:3px solid var(--lcb-vermelho)}',
    '.lcbk-card.is-done{opacity:.92}',
    '.lcbk-top{align-items:center;margin-bottom:4px}',
    '.lcbk-num{font-family:var(--lcb-c);font-weight:500;font-size:12.5px;color:var(--lcb-apoio);font-variant-numeric:tabular-nums}',
    '.lcbk-flag{font-family:var(--lcb-t);font-weight:500;font-size:11px;letter-spacing:.02em;border-radius:999px;padding:2px 8px;background:#EEF1F6;color:var(--lcb-petroleo)}',
    '.lcbk-flag.is-late{background:var(--lcb-vermelho);color:#fff}',
    '.lcbk-flag.is-today{background:#fff;color:var(--lcb-vermelho);box-shadow:inset 0 0 0 1px var(--lcb-vermelho)}',
    '.lcbk-flag.is-avencer{background:#EEF0FF;color:var(--lcb-indigo)}',
    '.lcbk-flag.is-semprazo{background:#F1F3F6;color:var(--lcb-apoio)}',
    '.lcbk-flag.is-stuck{background:#FFF4F5;color:var(--lcb-bordo)}',
    '.lcbk-flag.is-done{background:#F1F3F6;color:var(--lcb-apoio)}',
    '.lcbk-flag.is-lost{background:#FDECEF;color:var(--lcb-bordo)}',
    '.lcbk-title{font-family:var(--lcb-t);font-weight:700;font-size:15px;line-height:1.25;color:var(--lcb-marinho);margin:2px 0 3px}',
    '.lcbk-app{font-family:var(--lcb-c);font-size:12.5px;color:var(--lcb-apoio)}',
    '.lcbk-atv{font-size:13.5px;color:var(--lcb-grafite);font-weight:500}',
    '.lcbk-cli{font-family:var(--lcb-t);font-weight:700;color:var(--lcb-marinho)}',
    '.lcbk-proc{font-family:var(--lcb-c);font-size:12.5px;color:var(--lcb-apoio)}',
    '.lcbk-proc strong,.lcbk-cpf{font-family:var(--lcb-c);font-weight:700;color:var(--lcb-grafite);font-variant-numeric:tabular-nums}',
    '.lcbk-info{background:var(--lcb-superficie);border:1px solid #EDF0F5;border-radius:8px;padding:8px 10px;font-family:var(--lcb-c);font-size:13px}',
    '.lcbk-info dt{color:var(--lcb-apoio);font-weight:500}',
    '.lcbk-info dd.is-face{color:var(--lcb-grafite);font-weight:700}',
    '.lcbk-info dd.is-valor{color:var(--lcb-petroleo);font-weight:700}',
    '.lcbk-info dd.is-vazio{color:var(--lcb-apoio);font-style:normal;font-weight:400}',
    '.lcbk-tags{gap:5px;margin-top:8px}',
    '.lcbk-chip,.lcbk-tipo{font-family:var(--lcb-c);font-weight:700;font-size:11.5px;border-radius:6px;padding:2px 8px;border:0}',
    '.lcbk-tipo{background:#EAF0F6;color:var(--lcb-marinho)}',
    '.lcbk-tipo.is-pai{background:#EAF0F6;color:var(--lcb-marinho)}',
    '.lcbk-tipo.is-filho{background:#EEF0FF;color:var(--lcb-indigo)}',
    '.lcbk-tipo.is-relacionamento{background:var(--lcb-ciano);color:var(--lcb-petroleo)}',
    '.lcbk-chip{background:#F1F3F6;color:var(--lcb-petroleo)}',
    '.lcbk-chip.is-ativo{background:#FFF4F5;color:var(--lcb-bordo)}',
    '.lcbk-chip.is-pago{background:var(--lcb-ciano);color:var(--lcb-petroleo)}',
    '.lcbk-chip.is-tent{background:#EEF0FF;color:var(--lcb-indigo)}',
    '.lcbk-chip.is-tent.is-esg{background:#FDECEF;color:var(--lcb-vermelho)}',
    '.lcbk-chip.is-area{background:#F1F3F6;color:var(--lcb-apoio)}',
    '.lcbk-motivo{font-family:var(--lcb-c);font-size:12.5px;background:#FFF4F5;color:var(--lcb-bordo);border-radius:8px}',
    '.lcbk-motivo.is-pend{background:var(--lcb-ciano);color:var(--lcb-petroleo)}',
    '.lcbk-foot{margin-top:8px;padding-top:8px;border-top:1px solid #EEF1F5;font-family:var(--lcb-c);font-size:12.5px;color:var(--lcb-apoio)}',
    '.lcbk-due{font-weight:500;color:var(--lcb-grafite)}',
    '.is-late .lcbk-due{color:var(--lcb-vermelho);font-weight:700}',
    '.is-today .lcbk-due{color:var(--lcb-vermelho);font-weight:700}',
    '.lcbk-who{color:var(--lcb-apoio)}',
    '.lcbk-mais{font-family:var(--lcb-t);font-weight:500;color:var(--lcb-eletrico)}',
    /* vis\u00e3o do diretor e painel do gestor: mesma tipografia */
    '.lcbk-mtz-box,.lcbk-painel{border-color:var(--lcb-linha)}',
    '.lcbk-mtz-h strong,.lcbk-g-head h2,.lcbk-painel-head h2{font-family:var(--lcb-t);color:var(--lcb-marinho)}',
    '.lcbk-mtz{font-family:var(--lcb-c)}',
    '.lcbk-mtz thead th{font-family:var(--lcb-t);font-weight:500;color:var(--lcb-petroleo)}',
    '.lcbk-mtz td.st-recusada:not(.is-zero),.lcbk-mtz td.st-recusou:not(.is-zero),.lcbk-mtz td.st-fora:not(.is-zero){color:var(--lcb-vermelho)}',
    '.lcbk-mtz td.st-pago:not(.is-zero),.lcbk-mtz td.st-aceita:not(.is-zero){color:var(--lcb-petroleo)}',
    '.lcbk-voltar{font-family:var(--lcb-t);background:var(--lcb-marinho)}',
    '.lcbk-voltar:hover{background:var(--lcb-petroleo)}'
  ].join('\n');
  // Tipografia do Manual LCbank V1.0: Outfit (t\u00edtulos, n\u00fameros, bot\u00f5es) e Karla (dados e textos).
  // Arquivos do pacote @fontsource, vers\u00e3o fixa, com integridade conferida (SRI).
  var FONTES_MARCA = [
    ['outfit', '500', 'sha384-RnPLG9al+0CXZrRGYpsCgD4TJYAi+wbUKWhQaj2J3fDBVfyDGmhf+JUMbxpte1uW'],
    ['outfit', '700', 'sha384-jfZHc8vNiGq0peahdyf918biYu6BEGGkcmoZiC0qc/kOSAP2JdN/EjrBk7u6KmyW'],
    ['outfit', '800', 'sha384-9PlP4JFR3ZNIjthrfIlQ0k4fw6jdY32rkUIy+UikL0Sw5tAffEMPHwcG+mnTPt6d'],
    ['karla', '400', 'sha384-wwHJpWYjstl//Gh07uuI7HSlvkbOnNHhoHf/BCQY38gschMWiio7dYX2NBNO9tHl'],
    ['karla', '500', 'sha384-Bk3xU895W1en3No6Xn+5ItIRvFjddxheNskCeGTGH2DNASymI6sWHjXaiVJEuf19'],
    ['karla', '700', 'sha384-AvmWtd76pipKqEV4FDQZGZlnCBOLHDlVIVXNLeqRZ3BMuxaehvlVuFxoUtFwiraR']
  ];
  function carregarFontesMarca() {
    if (document.getElementById('lcbk-fontes')) return;
    var marca = document.createElement('meta'); marca.id = 'lcbk-fontes'; document.head.appendChild(marca);
    FONTES_MARCA.forEach(function (f) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'https://cdn.jsdelivr.net/npm/@fontsource/' + f[0] + '@5.2.8/latin-' + f[1] + '.css';
      l.integrity = f[2]; l.crossOrigin = 'anonymous'; l.referrerPolicy = 'no-referrer';
      document.head.appendChild(l);
    });
  }
  // cor de identifica\u00e7\u00e3o da coluna (linha superior), conforme o manual: n\u00e3o pinta a coluna inteira
  var COR_COLUNA = {
    triagem: '#003050', acompanhar: '#004065', ppf: '#030094', ppp: '#182EFF', negociacao: '#182EFF',
    proposta: '#030094', pendencias: '#020381', fecCom: '#004065', cessao: '#020381', fechados: '#003050',
    administrativo: '#004065', st_admin: '#004065', gestora: '#030094', prop_hoje: '#182EFF', gestora1: '#030094', gestora2: '#020381', solgestora: '#004065',
    documentacao: '#003050', analise: '#004065', reprovacao: '#020381', contrato: '#030094', video: '#020381', pos: '#003050'
  };
  function corDaColuna(c, i) {
    if (COR_COLUNA[c.id]) return COR_COLUNA[c.id];
    if (c.alert) return '#C8102E';
    return ['#003050', '#004065', '#030094', '#182EFF', '#020381'][i % 5];
  }

  // \u2500\u2500 Rolagem: o quadro \u00e9 redesenhado quando chegam dados (valores, atualiza\u00e7\u00e3o autom\u00e1tica).
  //    A posi\u00e7\u00e3o de cada coluna \u00e9 guardada e devolvida, e o redesenho espera a pessoa parar de rolar.
  var ULT_ROLAGEM = 0;
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.classList && (t.classList.contains('lcbk-list') || t.classList.contains('lcbk-board') || t.classList.contains('lcbk-mtz-sc'))) ULT_ROLAGEM = Date.now();
  }, true);
  document.addEventListener('wheel', function (e) {
    if (e.target && e.target.closest && e.target.closest('.lcbk-board, .lcbk-mtz-sc')) ULT_ROLAGEM = Date.now();
  }, { capture: true, passive: true });
  var ARRASTANDO = false;
  document.addEventListener('mousedown', function (e) {
    if (e.target && e.target.closest && e.target.closest('.lcbk-board, .lcbk-mtz-sc')) ARRASTANDO = true;
  }, true);
  document.addEventListener('mouseup', function () { if (ARRASTANDO) { ARRASTANDO = false; ULT_ROLAGEM = Date.now(); } }, true);
  function rolando() { return ARRASTANDO || Date.now() - ULT_ROLAGEM < 700; }
  function chaveCol(sec, i) { var h = sec.querySelector('h3'); return sec.getAttribute('data-col') || (h ? h.textContent : '') || String(i); }
  function guardarRolagem(board) {
    var m = { _x: board ? board.scrollLeft : 0 };
    if (board) [].forEach.call(board.querySelectorAll('.lcbk-col'), function (sec, i) {
      var l = sec.querySelector('.lcbk-list'); if (l) m[chaveCol(sec, i)] = l.scrollTop;
    });
    return m;
  }
  function restaurarRolagem(board, m) {
    if (!board || !m) return;
    [].forEach.call(board.querySelectorAll('.lcbk-col'), function (sec, i) {
      var l = sec.querySelector('.lcbk-list'), v = m[chaveCol(sec, i)];
      if (l && v) l.scrollTop = v;
    });
    if (m._x) board.scrollLeft = m._x;
  }

  function botaoMais(resto, onClick) {
    var b = el('button', 'lcbk-btn lcbk-mais',
      'Mostrar mais ' + fmtN(Math.min(resto, CFG.lista.cardsPorColuna)) + ' (' + fmtN(resto) + ' restantes)');
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function card(it, layoutId) {
    var lead = it.kind === 'lead';
    var parado = lead && !it.finalizado && it.desde && dias(it.desde) >= CFG.acompanhamento.paradoDias;
    var cls = 'lcbk-card' + (it.late ? ' is-late' : it.today ? ' is-today' : '') +
      (lead ? ' is-lead' : '') + (parado ? ' is-stuck' : '') + (it.finalizado ? ' is-done' : '');
    var c;
    if (it.kind === 'tarefa') {
      c = el('article', cls);
      c.tabIndex = 0;
      c.setAttribute('role', 'button');
      c.addEventListener('click', function (e) {
        var url = it.href || (it.link && it.link.getAttribute('href'));
        abrirComTecla(e, url, it.numero + ' \u00b7 ' + it.titulo, function () { abrirTarefa(it); });
      });
      c.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); }
      });
    } else if (it.href) {
      c = el('a', cls);
      c.href = it.href;
    } else {
      c = el('article', cls);
    }
    c.setAttribute('aria-label', it.numero + ' ' + it.titulo);

    var top = el('div', 'lcbk-top');
    top.appendChild(el('span', 'lcbk-num', it.numero));
    var flag = it.late ? ['Atrasada', ''] : it.today ? ['Vence hoje', 'is-today'] :
      (it.equipe && parado) ? ['Parado h\u00e1 ' + dias(it.desde) + 'd', 'is-stuck'] :
      (it.equipe && it.comDono) ? ['Com o dono', 'is-you'] :
      it.kind === 'comigoExt' ? ['Com voc\u00ea', 'is-you'] :
      it.finalizado ? [it.resultado || 'Finalizado', /desqualif|perd|cancel|reprov/i.test(it.resultado) ? 'is-lost' : 'is-done'] :
      parado ? ['Parado h\u00e1 ' + dias(it.desde) + 'd', 'is-stuck'] : null;
    if (flag) top.appendChild(el('span', 'lcbk-flag ' + flag[1], flag[0]));
    c.appendChild(top);

    var jurT = layoutId === 'juridico';
    if (jurT) {                                              // jur\u00eddico: tipo/fundo/prioridade \u2192 cliente \u2192 aplicativo \u2192 tarefa
      cabecalhoJur(c, it);
      var nomeCli = (it.info && it.info.nome) || (it.kind === 'tarefa' ? '' : it.titulo);
      c.appendChild(el('div', 'lcbk-title', nomeCli || it.titulo));
      if (it.processo) c.appendChild(el('div', 'lcbk-app', nomeAplicativoJur(it.processo)));
      if (nomeCli && it.titulo !== nomeCli) c.appendChild(el('div', 'lcbk-app lcbk-atv', it.titulo));
      extrasT22(c, it);
      blocoInfo(c, it.info, false, null, true);
    } else {
    c.appendChild(el('div', 'lcbk-title', it.titulo));
    if (lead && it.atividade && it.atividade !== it.titulo) c.appendChild(el('div', 'lcbk-app', it.atividade));
    blocoInfo(c, it.info, it.kind === 'tarefa');
    if (it.processo) c.appendChild(el('div', 'lcbk-app', it.processo));
    }

    var tags = el('div', 'lcbk-tags');
    tags.appendChild(el('span', 'lcbk-tipo is-' + it.tipo, NOME_TIPO[it.tipo] || NOME_TIPO.pai));
    chipTipo(tags, it.info, layoutId === 'juridico');
    var mostrarEtapa = !it.finalizado && it.stage && it.stage !== 'outros' && !(it._col && it._col.unica) &&
      !(it.tipo !== 'filho' && it.stage === 'triagem');
    if (mostrarEtapa) tags.appendChild(el('span', 'lcbk-chip', NOME_ETAPA[it.stage] || it.stage));
    c.appendChild(tags);

    var foot = el('div', 'lcbk-foot');
    if (it.kind === 'tarefa') {
      foot.appendChild(el('span', 'lcbk-due', !it.due ? 'Prazo n\u00e3o identificado' :
        it.due.none ? 'Sem prazo' : fmtData(it.due.date, true)));
      if (it.quem) foot.appendChild(el('span', 'lcbk-who', it.quem));
    } else if (it.finalizado) {
      foot.appendChild(el('span', 'lcbk-due', 'Finalizado em ' + fmtData(it.fimEm)));
      if (it.equipe) foot.appendChild(el('span', 'lcbk-who', 'Dono: ' + it.donoNome));
    } else {
      foot.appendChild(el('span', 'lcbk-due', it.desde ? 'Desde ' + fmtData(it.desde) + ' (' + dias(it.desde) + 'd)' : ''));
      if (it.equipe) foot.appendChild(el('span', 'lcbk-who lcbk-owner', 'Dono: ' + it.donoNome));
      if (it.quem && !it.comDono) foot.appendChild(el('span', 'lcbk-who', 'Com ' + it.quem));
    }
    c.appendChild(foot);
    return c;
  }

  function avisoB() {
    var msg = {
      off: 'Acompanhamento de leads ainda n\u00e3o configurado. Aqui v\u00e3o aparecer seus leads que est\u00e3o com participantes.',
      semUsuario: 'N\u00e3o foi poss\u00edvel identificar seu usu\u00e1rio para achar os leads de que voc\u00ea \u00e9 dono.',
      carregando: 'Carregando seus leads...',
      erro: 'N\u00e3o foi poss\u00edvel buscar seus leads (' + B.erro + '). Suas tarefas continuam no Backlog. Use Atualizar para tentar de novo.'
    }[B.status];
    return el('p', 'lcbk-empty' + (B.status === 'erro' ? ' is-err' : ''), msg || '');
  }

  var state = {
    view: ls(CFG.keys.view) || 'kanban',
    layout: LAYOUTS[ls(CFG.keys.layout)] ? ls(CFG.keys.layout) : '',   // vazio = autom\u00e1tico
    area: ls('lcbKanbanArea') || '',
    busca: '',
    lim: {},
    dono: '',
    fase: ''
  };
  var ui = {};

  function combina(it, q) {
    if (!q) return true;
    var inf = it.info || {};
    var cpf = inf.cpf ? inf.cpf + ' ' + inf.cpf.replace(/\D/g, '') : '';
    return [it.numero, it.titulo, it.processo, it.atividade, it.quem, it.donoNome, inf.nome, inf.procNum, cpf].join(' ').toLowerCase().indexOf(q) !== -1;
  }

  function resumoEquipe(itens) {
    var por = {};
    itens.forEach(function (it) {
      if (it.finalizado) return;
      var k = it.dono || '';
      var r = por[k] || (por[k] = { dono: k, nome: it.donoNome, total: 0, parados: 0, comDono: 0 });
      r.total++;
      if (it.comDono) r.comDono++;
      else if (it.desde && dias(it.desde) >= CFG.acompanhamento.paradoDias) r.parados++;
    });
    var lista = Object.keys(por).map(function (k) { return por[k]; })
      .sort(function (a, b) { return b.parados - a.parados || b.total - a.total; });
    var box = el('div', 'lcbk-resumo');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Resumo por dono');
    lista.forEach(function (r) {
      var b = el('button', 'lcbk-pessoa' + (state.dono === r.dono ? ' is-on' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', state.dono === r.dono ? 'true' : 'false');
      b.appendChild(el('strong', null, r.nome));
      b.appendChild(el('span', null, r.total + (r.total === 1 ? ' ativo' : ' ativos')));
      if (r.comDono) b.appendChild(el('span', 'is-you', r.comDono + ' com o dono'));
      if (r.parados) b.appendChild(el('span', 'is-stuck', r.parados + (r.parados === 1 ? ' parado' : ' parados')));
      b.addEventListener('click', function () {
        state.dono = state.dono === r.dono ? '' : r.dono;
        render();
      });
      box.appendChild(b);
    });
    return box;
  }

  function opcoesLayout() {
    var atual = layoutAtivo();
    var chaves = Object.keys(LAYOUTS).filter(function (k) { return !LAYOUTS[k].restrito || podeEquipe; });
    if (ui.layout.options.length !== chaves.length) {
      ui.layout.replaceChildren();
      chaves.forEach(function (k) {
        var o = el('option', null, LAYOUTS[k].nome);
        o.value = k;
        ui.layout.appendChild(o);
      });
    }
    ui.layout.value = atual;
  }

  function opcoesFiltro(itens) {
    var donos = {};
    itens.forEach(function (it) { if (it.dono) donos[it.dono] = it.donoNome; });
    var sel = ui.fDono;
    sel.replaceChildren(el('option', null, 'Todos os donos'));
    sel.options[0].value = '';
    Object.keys(donos).sort(function (a, b) { return donos[a].localeCompare(donos[b]); }).forEach(function (d) {
      var o = el('option', null, donos[d]);
      o.value = d;
      sel.appendChild(o);
    });
    if (state.dono && !donos[state.dono]) state.dono = '';
    sel.value = state.dono;
    ui.fFase.value = state.fase;
  }

  function render() {
    if (!ui.board) return;
    var completoT = !!(LT.completo && LT.completo.base === LT.base);
    var tarefas = completoT ? LT.completo.itens.slice()
      : (LT.carregando && LT.parcial && LT.parcial.length ? LT.parcial.slice() : lerTarefas());
    state.area = detectarArea(tarefas);
    var numsComigo = {};
    tarefas.forEach(function (t) { if (t.num) numsComigo[t.num] = true; });
    var layoutId = layoutAtivo();
    if (layoutId === 'juridico') { carregarFormTarefas(); tarefas.forEach(enriquecer); }
    var equipe = layoutId === 'equipe';
    var itens = equipe ? lerEquipe() : tarefas.concat(lerLeads(numsComigo));
    var L = LAYOUTS[layoutId];
    if (equipe) opcoesFiltro(itens);
    var porFase = equipe ? itens.filter(function (it) { return !state.fase || it.tipo === state.fase; }) : itens;
    var cols = L.cols();
    var buckets = {};
    cols.forEach(function (c) { buckets[c.id] = []; });
    var q = state.busca.toLowerCase();
    var ocultos = 0;
    porFase.forEach(function (it) {
      var col = L.place(it);
      if (!col || !buckets[col]) return;
      if (!combina(it, q) || (equipe && state.dono && it.dono !== state.dono)) { ocultos++; return; }
      buckets[col].push(it);
    });

    // Total de tarefas que o Zeev informa ("Pendentes (60 de 7513)"): a p\u00e1gina traz s\u00f3 uma parte.
    // Contagem oficial do Zeev (count-filtered) quando dispon\u00edvel; sen\u00e3o, o texto "Pendentes (x de N)".
    var cont = LT.cont && LT.cont.base === LT.base ? LT.cont : null;
    var totT = cont ? cont.filtered : totalZeev();
    var limitadoT = completoT && LT.completo.limitado;
    var parcialT = !!(totT && totT > tarefas.length && !(completoT && !limitadoT));
    var backlogTotal = false;
    // Na disposi\u00e7\u00e3o Por status, Backlog = no prazo e Atrasadas = fora do prazo: a contagem do Zeev d\u00e1 os dois exatos.
    var statusExato = layoutId === 'status' && cont && parcialT && !q;

    var frag = document.createDocumentFragment();
    cols.forEach(function (c) {
      var list = buckets[c.id];
      if (c.opcional && !list.length) return;
      var sec = el('section', 'lcbk-col' + (c.alert ? ' is-alert' : '') + (c.ok ? ' is-ok' : ''));
      var head = el('header', 'lcbk-head');
      var h = el('div');
      h.appendChild(el('h3', null, c.name));
      var n = list.length;
      var extN = list.filter(function (x) { return x.kind !== 'tarefa'; }).length;
      if (c.id === 'backlog' && backlogTotal && parcialT && !q) {
        n = totT + extN;
        h.appendChild(el('small', null, list.length + ' nesta p\u00e1gina'));
      } else if (statusExato && (c.id === 'backlog' || c.id === 'atrasadas')) {
        n = (c.id === 'backlog' ? cont.ontime : cont.filtered - cont.ontime) + extN;
        h.appendChild(el('small', null, 'Total do Zeev (' + list.length + ' nesta p\u00e1gina)'));
      } else if (c.dica) {
        h.appendChild(el('small', null, c.dica));
      }
      head.appendChild(h);
      head.appendChild(el('span', 'lcbk-count', fmtN(n)));
      sec.appendChild(head);
      var body = el('div', 'lcbk-list');
      if (c.precisaB && B.status !== 'ok') body.appendChild(avisoB());
      else if (!list.length) body.appendChild(el('p', 'lcbk-empty', q ? 'Nada com esse filtro' : 'Nada aqui'));
      var ordT = ordenar(c.id, list), limT = (state.lim[c.id] || CFG.lista.cardsPorColuna);
      ordT.slice(0, limT).forEach(function (it) { it._col = c; body.appendChild(card(it, layoutId)); });
      if (ordT.length > limT) body.appendChild(botaoMais(ordT.length - limT, function () {
        state.lim[c.id] = limT + CFG.lista.cardsPorColuna; render();
      }));
      sec.appendChild(body);
      frag.appendChild(sec);
    });
    var rolagemT = guardarRolagem(ui.board);
    ui.board.replaceChildren(frag);
    restaurarRolagem(ui.board, rolagemT);
    requestAnimationFrame(function () { ajustarAltura(ui.board); });
    ui.resumo.replaceChildren(equipe ? resumoEquipe(porFase) : document.createTextNode(''));
    ui.resumo.style.display = equipe && state.view === 'kanban' ? '' : 'none';
    ui.filtros.style.display = equipe ? '' : 'none';
    ui.board.style.setProperty('--lcbk-cols', String(ui.board.children.length));

    var st = B.status === 'ok' ? 'Leads atualizados \u00e0s ' + B.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) :
      B.status === 'carregando' ? 'Carregando leads...' : B.status === 'erro' ? 'Falha ao carregar leads' : '';
    if (completoT) {
      st = (limitadoT ? fmtN(tarefas.length) + ' de ' + fmtN(totT) + ' tarefas carregadas'
                      : 'Todas as ' + fmtN(tarefas.length) + ' tarefas carregadas') +
        ' \u00e0s ' + LT.completo.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + (st ? ' | ' + st : '');
    } else if (parcialT) {
      st = tarefas.length + ' de ' + fmtN(totT) + ' tarefas nesta p\u00e1gina' + (st ? ' | ' + st : '');
    }
    var mostrarAviso = (parcialT && !backlogTotal && !statusExato) || LT.erro || limitadoT;
    ui.aviso.textContent = LT.erro ? 'Lista completa: ' + LT.erro + '. Mostrando s\u00f3 a p\u00e1gina atual.'
      : limitadoT ? 'Carregadas as primeiras ' + fmtN(tarefas.length) + ' de ' + fmtN(totT) + ' tarefas (limite de ' +
        fmtN(CFG.lista.maxItens) + ' para n\u00e3o pesar no Zeev). Filtre a lista para ter os n\u00fameros completos.'
      : mostrarAviso ? 'Mostrando ' + tarefas.length + ' de ' + fmtN(totT) +
        ' tarefas. As colunas contam s\u00f3 as desta p\u00e1gina: use "Carregar todas" ou o Filtrar do Zeev.' : '';
    ui.aviso.style.display = mostrarAviso && state.view === 'kanban' ? '' : 'none';
    var faltaT = !completoT && parcialT && LT.url;
    ui.btnTudo.style.display = (faltaT || LT.carregando) && state.view === 'kanban' ? '' : 'none';
    ui.btnTudo.textContent = LT.carregando ? LT.prog + ' (cancelar)' :
      'Carregar todas (' + fmtN(Math.min(totT || 0, CFG.lista.maxItens)) + ')';
    if (LT.carregando) ui.btnTudo.textContent = LT.prog + ' Cancelar';
    ui.btnAtual.style.display = completoT && !LT.carregando && state.view === 'kanban' ? '' : 'none';
    var semFormN = layoutId === 'juridico' ? tarefas.filter(function (t) { return t.tipo === 'filho' && !FORM.porSol[t.num]; }).length : 0;
    var nDJ = 0, nAGU = 0;
    if (layoutId === 'juridico') Object.keys(FORM.porSol || {}).forEach(function (k) {
      var f = FORM.porSol[k]; if (f && f.djAnal) nDJ++; if (f && f.aguProt) nAGU++;
    });
    var stC = layoutId === 'juridico' && FORM.em ? ' | campos lidos \u2192 DataJuri analisado: ' + fmtN(nDJ) + ' \u00b7 Protocolo AGU: ' + fmtN(nAGU) : '';
    var stF = stC + (layoutId === 'juridico' ? (semFormN && FORMT.em && !FORMT.carregando ? ' | ' + semFormN + ' tarefa(s) sem formul\u00e1rio lido' : '') + (FORMT.carregando ? ' | lendo os formul\u00e1rios das negocia\u00e7\u00f5es\u2026' :
      FORMT.em ? (FORMT.lidos ? ' | formul\u00e1rios: ' + fmtN(FORMT.lidos) + ' (' + Object.keys(FORMT.porFluxo || {}).map(function (k) {
          var nm = { '121': 'Autor', '128': 'Contratual', '163': 'Sucumbencial' }[k] || k;
          return nm + ' ' + fmtN(FORMT.porFluxo[k]) + (FORMT.porFluxo[k] ? '' : FORMT.erros[k] ? ' [' + FORMT.erros[k] + ']' : ' [vazio]');
        }).join(' \u00b7 ') + ')' : ' | formul\u00e1rios: nenhum lido' +
        (FORMT.erros && Object.keys(FORMT.erros).length ? ' (' + Object.keys(FORMT.erros).slice(0, 4).map(function (k) { return 'fluxo ' + k.split(':')[0] + ': ' + FORMT.erros[k]; }).join('; ') + ')'
          : ' (o Zeev devolveu a exporta\u00e7\u00e3o vazia para este usu\u00e1rio)')) : '') : '');
    ui.status.textContent = st + (ocultos ? (st ? ' | ' : '') + ocultos + ' oculto(s) pelo filtro' : '') + stF + ' | Kanban ' + VERSAO;
    document.documentElement.classList.toggle('lcbk-on', state.view === 'kanban');
    syncBar();
  }

  function seg(label, value) {
    var b = el('button', 'lcbk-seg', label);
    b.type = 'button';
    b.dataset.value = value;
    b.addEventListener('click', function () {
      state.view = value;
      ls(CFG.keys.view, value);
      render();
    });
    return b;
  }

  function syncBar() {
    $$('.lcbk-seg', ui.bar).forEach(function (b) {
      var on = state.view === b.dataset.value;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    ui.tools.style.display = state.view === 'kanban' ? '' : 'none';
    opcoesLayout();
  }

  function css() {
    if (document.getElementById('lcbk-css')) return;
    var s = el('style');
    s.id = 'lcbk-css';
    carregarFontesMarca();
    s.textContent = [
      '.lcbk-on .crud-list-table{display:none!important}',
      '.lcbk-on .lcbk-oculto{display:none!important}',
      '.lcbk-board{display:none}',
      '.lcbk-on .lcbk-board.lcbk-largo{grid-template-columns:repeat(var(--lcbk-cols,4),minmax(270px,1fr))}',
      '.lcbk-on .lcbk-board{display:grid;grid-template-columns:repeat(var(--lcbk-cols,4),minmax(210px,1fr));gap:12px;overflow-x:auto;padding:4px 0 12px}',
      '.lcbk-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px}',
      '.lcbk-tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;flex:1}',
      '.lcbk-group{display:inline-flex;border:1px solid #d9dce3;border-radius:8px;overflow:hidden}',
      '.lcbk-seg,.lcbk-btn{border:0;background:#fff;color:#404857;font-family:inherit;font-size:13px;font-weight:500;line-height:1;padding:9px 12px;cursor:pointer}',
      '.lcbk-seg+.lcbk-seg{border-left:1px solid #d9dce3}',
      '.lcbk-seg.is-on{background:#1b2f5c;color:#fff}',
      '.lcbk-btn{border:1px solid #d9dce3;border-radius:8px}',
      '.lcbk-select,.lcbk-search{font-family:inherit;font-size:13px;color:#404857;border:1px solid #d9dce3;border-radius:8px;padding:7px 10px;background:#fff}',
      '.lcbk-search{min-width:200px}',
      '.lcbk-status{font-size:12px;color:#6b778c;margin-left:auto}',
      '.lcbk-seg:focus-visible,.lcbk-btn:focus-visible,.lcbk-select:focus-visible,.lcbk-search:focus-visible,.lcbk-card:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}',
      '.lcbk-col{background:#f4f6f9;border-radius:10px;border-top:3px solid #3b6fd8;display:flex;flex-direction:column;min-height:160px;max-height:var(--lcbk-alt,calc(100vh - 260px))}',
      '.lcbk-col.is-alert{border-top-color:#c8372d;background:#fbf3f2}',
      '.lcbk-col.is-ok{border-top-color:#2e8b57}',
      '.lcbk-head{display:flex;justify-content:space-between;align-items:baseline;padding:12px 14px 8px;gap:8px}',
      '.lcbk-head h3{margin:0;font-size:14px;font-weight:600;color:#1b2f5c}',
      '.lcbk-head small{display:block;font-size:11.5px;color:#6b778c;margin-top:2px}',
      '.lcbk-count{font-size:13px;font-weight:600;color:#3b6fd8}',
      '.is-alert .lcbk-count{color:#c8372d}',
      '.is-ok .lcbk-count{color:#2e8b57}',
      '.lcbk-list{overflow-y:auto;padding:0 10px 10px;display:flex;flex-direction:column;gap:8px}',
      '.lcbk-card{display:block;background:#fff;border:1px solid #e3e6ec;border-radius:8px;padding:10px 12px;cursor:pointer;color:inherit;text-decoration:none}',
      'a.lcbk-card:hover,article.lcbk-card[role=button]:hover{border-color:#3b6fd8}',
      '.lcbk-card.is-lead{background:#fbfcfe}',
      '.lcbk-card.is-late{border-left:3px solid #c8372d}',
      '.lcbk-card.is-today{border-left:3px solid #d99a1e}',
      '.lcbk-card.is-stuck{border-left:3px solid #d97a1e}',
      '.lcbk-card.is-done{opacity:.85}',
      '.lcbk-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px}',
      '.lcbk-num{font-size:12px;color:#5e6c84}',
      '.lcbk-flag{font-size:11px;font-weight:600;color:#c8372d;white-space:nowrap}',
      '.lcbk-flag.is-today{color:#a26f0c}',
      '.lcbk-flag.is-stuck{color:#b45f0e}',
      '.lcbk-flag.is-you{color:#3b6fd8}',
      '.lcbk-flag.is-done{color:#2e7d4f}',
      '.lcbk-flag.is-lost{color:#6b778c}',
      '.lcbk-title{font-size:13.5px;font-weight:600;color:#172b4d;line-height:1.3}',
      '.lcbk-app{font-size:12px;color:#6b778c;margin-top:2px;line-height:1.3}',
      '.lcbk-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
      '.lcbk-chip,.lcbk-tipo{display:inline-block;font-size:11px;font-weight:600;border-radius:6px;padding:2px 7px}',
      '.lcbk-chip{color:#1b2f5c;background:#e8eefb}',
      '.lcbk-tipo{border:1px solid currentColor}',
      '.lcbk-tipo.is-pai{color:#6a3fb5}',
      '.lcbk-tipo.is-filho{color:#1d5fbf}',
      '.lcbk-tipo.is-relacionamento{color:#0f7a6c}',
      '.lcbk-foot{display:flex;flex-direction:column;gap:2px;margin-top:8px;font-size:12px;color:#5e6c84}',
      '.is-late .lcbk-due{color:#c8372d;font-weight:600}',
      '.lcbk-who{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.lcbk-empty{font-size:12.5px;color:#6b778c;margin:4px 2px;line-height:1.4}',
      '.lcbk-empty.is-err{color:#a1281f}',
      '.lcbk-filtros{display:inline-flex;gap:10px;flex-wrap:wrap}',
      '.lcbk-resumo{display:flex;gap:8px;overflow-x:auto;padding:0 0 12px}',
      '.lcbk-pessoa{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:150px;text-align:left;border:1px solid #d9dce3;border-radius:8px;background:#fff;padding:8px 12px;font-family:inherit;font-size:12px;color:#5e6c84;cursor:pointer}',
      '.lcbk-pessoa strong{font-size:13px;color:#172b4d}',
      '.lcbk-pessoa.is-fila{border-style:dashed;background:#fafbfc}',
      '.lcbk-pessoa.is-fila .lcbk-time{color:#b45f0e}',
      '.lcbk-time{font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:#6a3fb5}',
      '.lcbk-pessoa .is-stuck{color:#b45f0e;font-weight:600}',
      '.lcbk-pessoa .is-you{color:#3b6fd8}',
      '.lcbk-pessoa.is-on{border-color:#1b2f5c;box-shadow:inset 0 0 0 1px #1b2f5c}',
      '.lcbk-pessoa:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}',
      '.lcbk-owner{color:#1b2f5c;font-weight:600}',
      '.lcbk-atv{color:#404857;font-weight:500}',
      '.lcbk-aviso{margin:0 0 10px;padding:8px 12px;border-radius:8px;background:#fff7e6;color:#7a4a00;font-size:12.5px}',
      '.lcbk-linkbtn{border:0;background:none;padding:0;color:#3b6fd8;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}',
      '.lcbk-painel{margin:0 0 16px;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:18px 20px}',
      '.lcbk-g-head{display:flex;align-items:flex-start;gap:16px;margin:0 0 14px}',
      '.lcbk-g-head h2{margin:0;font-size:20px;font-weight:700;color:#1b2f5c;letter-spacing:-.01em}',
      '.lcbk-g-head p{margin:2px 0 0;font-size:12.5px;color:#6b778c}',
      '.lcbk-g-head .lcbk-btn{margin-left:auto}',
      '.lcbk-funil{display:flex;gap:4px;margin:0 0 10px;overflow-x:auto}',
      '.lcbk-etapa{flex:1 1 0;min-width:130px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:0;margin:0;font-family:inherit;text-align:left;color:#fff;background:var(--c);padding:12px 18px 12px 26px;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 50%,calc(100% - 14px) 100%,0 100%,14px 50%)}',
      '.lcbk-etapa.is-primeira{padding-left:16px;border-radius:8px 0 0 8px;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 50%,calc(100% - 14px) 100%,0 100%)}',
      'button.lcbk-etapa{cursor:pointer}',
      'button.lcbk-etapa:hover{filter:brightness(1.08)}',
      'button.lcbk-etapa:focus-visible{outline:3px solid #172b4d;outline-offset:-3px}',
      '.lcbk-etapa .n{font-size:28px;font-weight:700;line-height:1.05;font-variant-numeric:tabular-nums}',
      '.lcbk-etapa .t{font-size:12.5px;font-weight:600;opacity:.95}',
      '.lcbk-etapa .s{font-size:11.5px;opacity:.8}',
      '.lcbk-alerta{display:inline-flex;align-items:baseline;gap:4px;border:0;background:#fbeceb;color:#8f241c;font-family:inherit;font-size:13px;border-radius:999px;padding:6px 14px;margin:0 0 16px;cursor:pointer}',
      '.lcbk-alerta strong{font-weight:700}',
      '.lcbk-time-sec{margin:18px 0 0}',
      '.lcbk-time-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 10px;padding-left:10px;border-left:4px solid var(--c)}',
      '.lcbk-time-head h3{margin:0 6px 0 0;font-size:16px;font-weight:700;color:#172b4d}',
      '.lcbk-chip-t{font-size:12px;color:#404857;background:#f1f3f7;border-radius:999px;padding:3px 10px}',
      '.lcbk-chip-t.is-alerta{background:#fbeceb;color:#8f241c;font-weight:600}',
      '.lcbk-pc-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}',
      '.lcbk-pc{display:flex;flex-direction:column;gap:6px;text-align:left;font-family:inherit;background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:14px 14px 12px;cursor:pointer;position:relative;overflow:hidden}',
      '.lcbk-pc::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:var(--c)}',
      '.lcbk-pc:hover{border-color:var(--c)}',
      '.lcbk-pc.is-on{border-color:var(--c);box-shadow:inset 0 0 0 1px var(--c)}',
      '.lcbk-pc:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}',
      '.lcbk-pc-topo{display:flex;align-items:center;gap:10px}',
      '.lcbk-av{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--c);color:#fff;font-size:12.5px;font-weight:700}',
      '.lcbk-pc-nome{font-size:13.5px;font-weight:600;color:#172b4d;line-height:1.25;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
      '.lcbk-pc-big{display:flex;align-items:baseline;gap:8px;margin-top:4px}',
      '.lcbk-pc-big .n{font-size:34px;font-weight:800;line-height:1;color:var(--c);font-variant-numeric:tabular-nums}',
      '.lcbk-pc-big .l{font-size:12px;color:#5e6c84;line-height:1.2}',
      '.lcbk-pc-sub{font-size:12px;color:#404857;font-weight:600}',
      '.lcbk-pc-lin{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}',
      '.lcbk-pc-x{font-size:11.5px;color:#404857;background:#f4f6f9;border-radius:6px;padding:3px 7px}',
      '.lcbk-pc-x strong{font-weight:700;color:#172b4d}',
      '.lcbk-pc-x.is-alerta{background:#fbeceb;color:#8f241c}',
      '.lcbk-pc-x.is-alerta strong{color:#8f241c}',
      '.lcbk-pc-alerta{font-size:11.5px;color:#a1281f;margin-top:2px}',
      '.lcbk-viz-larga{margin-top:20px;border:1px solid #e3e6ec;border-radius:12px;padding:14px 16px}',
      '.lcbk-viz-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 32px}',
      '.lcbk-viz-head h3{margin:0;font-size:14px;font-weight:700;color:#172b4d}',
      '.lcbk-viz-head p{margin:2px 0 10px;font-size:12px;color:#6b778c}',
      '.lcbk-viz-vazio,.lcbk-viz-mais{font-size:12.5px;color:#6b778c;margin:6px 0}',
      '.lcbk-bars{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}',
      '.lcbk-bar{display:grid;grid-template-columns:minmax(110px,170px) 1fr auto;align-items:center;column-gap:10px;border-radius:6px;padding:2px 4px}',
      '.lcbk-bar[role=button]{cursor:pointer}',
      '.lcbk-bar[role=button]:hover,.lcbk-bar.is-on{background:#f1f4fa}',
      '.lcbk-bar[role=button]:focus-visible{outline:2px solid #3b6fd8;outline-offset:1px}',
      '.lcbk-bar-nome{font-size:12.5px;color:#172b4d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.lcbk-bar-trilho{display:flex;height:12px;background:#f0f2f6;border-radius:3px;overflow:hidden}',
      '.lcbk-bar-f{display:block;height:100%}',
      '.lcbk-bar-f.is-claro{opacity:.35}',
      '.lcbk-bar-num{font-size:13px;font-weight:700;color:#172b4d;font-variant-numeric:tabular-nums;min-width:34px;text-align:right}',
      '.lcbk-bar-nota{grid-column:2 / 4;font-size:11px;color:#6b778c;margin-top:-2px}',
      '.lcbk-dias{display:flex;align-items:flex-end;gap:3px;height:140px;padding-top:16px}',
      '.lcbk-dia{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:8px;position:relative}',
      '.lcbk-dia-bar{width:100%;max-width:22px;border-radius:3px 3px 0 0;opacity:.45}',
      '.lcbk-dia.is-hoje .lcbk-dia-bar{opacity:1}',
      '.lcbk-dia-v{font-size:11px;font-weight:700;color:#172b4d;margin-bottom:2px;font-variant-numeric:tabular-nums}',
      '.lcbk-dia-d{font-size:10px;color:#8993a4;margin-top:3px}',
      '.lcbk-dia.is-hoje .lcbk-dia-d{color:#172b4d;font-weight:700}',
      '@media (max-width:1100px){.lcbk-viz-grid{grid-template-columns:1fr}}',
      '.lcbk-painel-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 10px}',
      '.lcbk-painel-head h2{margin:0;font-size:16px;font-weight:700;color:#1b2f5c}',
      '.lcbk-painel-head span{font-size:12px;color:#6b778c}',
      '.lcbk-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px;margin:0 0 12px}',
      '.lcbk-kpi{display:block;text-align:left;font-family:inherit;background:#fff;border:1px solid #e3e6ec;border-top:3px solid #3b6fd8;border-radius:10px;padding:10px 12px}',
      'button.lcbk-kpi{cursor:pointer}',
      'button.lcbk-kpi:hover{border-color:#3b6fd8}',
      'button.lcbk-kpi:focus-visible,.lcbk-tab tbody tr:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}',
      '.lcbk-kpi.is-alert{border-top-color:#c8372d}',
      '.lcbk-kpi.is-warn{border-top-color:#d99a1e}',
      '.lcbk-kpi.is-ok{border-top-color:#2e8b57}',
      '.lcbk-kpi .l{font-size:12px;color:#5e6c84;font-weight:600}',
      '.lcbk-kpi .v{font-size:26px;font-weight:700;color:#172b4d;line-height:1.2;margin-top:2px;font-variant-numeric:tabular-nums}',
      '.lcbk-kpi.is-alert .v{color:#c8372d}',
      '.lcbk-kpi .s{font-size:11.5px;color:#6b778c;margin-top:2px}',
      '.lcbk-tabwrap{max-height:340px;overflow:auto;border:1px solid #e3e6ec;border-radius:10px;background:#fff}',
      '.lcbk-tab{width:100%;border-collapse:collapse;font-size:12.5px}',
      '.lcbk-tab th{position:sticky;top:0;background:#f4f6f9;text-align:left;font-weight:600;color:#404857;padding:8px 10px;border-bottom:1px solid #e3e6ec}',
      '.lcbk-tab td{padding:7px 10px;border-bottom:1px solid #f0f2f5;color:#172b4d}',
      '.lcbk-tab td.num{text-align:right;font-variant-numeric:tabular-nums}',
      '.lcbk-tab td.is-late{color:#c8372d;font-weight:700}',
      '.lcbk-tab tbody tr{cursor:pointer}',
      '.lcbk-tab tbody tr:hover{background:#f7f9fc}',
      '.lcbk-tab tbody tr.is-on{background:#e8eefb}',
      '.lcbk-tab tbody tr.is-fila td{color:#6b778c;font-style:italic;cursor:default}',
      '.lcbk-prod{margin-top:16px}',
      '.lcbk-painel-head .lcbk-btn{margin-left:auto;padding:6px 10px}',
      '.lcbk-painel-head span.is-err{color:#a1281f}',
      '.lcbk-nota{font-size:11.5px;color:#6b778c;margin:8px 2px 0}',
      '.lcbk-cli{font-size:12.5px;font-weight:600;color:#1b2f5c;margin-top:3px}',
      '.lcbk-info{display:grid;grid-template-columns:1fr auto;gap:3px 10px;margin:7px 0 2px;padding:7px 9px;background:#f6f8fb;border-radius:6px;font-size:12px;align-items:baseline}',
      '.lcbk-info dd{white-space:nowrap}',
      '.lcbk-info dt{color:#6b778c;margin:0}',
      '.lcbk-info dd{margin:0;color:#172b4d;text-align:right;word-break:break-word}',
      '.lcbk-info dd.is-valor{font-weight:700;font-variant-numeric:tabular-nums}',
      '.lcbk-proc{font-size:11.5px;color:#6b778c;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.lcbk-cpf{border:0;background:none;padding:0;font:inherit;font-weight:600;color:#172b4d;font-variant-numeric:tabular-nums;cursor:pointer;border-bottom:1px dashed #8993a4}',
      '.lcbk-cpf:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}',
      '.lcbk-proc strong{color:#172b4d;font-weight:600;font-variant-numeric:tabular-nums}',
      '.lcbk-info dd small{display:block;font-weight:400;font-size:10.5px;color:#6b778c}',
      '.lcbk-chip.is-ativo{background:#fff4e0;color:#8a5300}',
      '.lcbk-travado,.lcbk-travado body{overflow:hidden!important}',
      '.lcbk-gaveta{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.45);display:flex;flex-direction:column;padding:14px}',
      '.lcbk-gaveta-bar{display:flex;align-items:center;gap:12px;background:#fff;border-radius:12px 12px 0 0;padding:10px 14px;border-bottom:1px solid #e3e6ec}',
      '.lcbk-voltar{border:0;background:#1b2f5c;color:#fff;font-family:inherit;font-size:13.5px;font-weight:700;border-radius:8px;padding:9px 16px;cursor:pointer}',
      '.lcbk-voltar:hover{background:#25407a}',
      '.lcbk-voltar:focus-visible{outline:3px solid #8fb0f0;outline-offset:2px}',
      '.lcbk-gaveta-tit{flex:1;font-size:13px;color:#404857;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.lcbk-gaveta .lcbk-btn{text-decoration:none}',
      '.lcbk-gaveta-frame{flex:1;width:100%;border:0;background:#fff;border-radius:0 0 12px 12px}',
      '.lcbk-busca-vazia{grid-column:1 / -1;font-size:13px;color:#404857;background:#fff;border:1px dashed #c9cfda;border-radius:10px;padding:18px;margin:0}',
      '.lcbk-btn.is-on{background:#e3f4ea;border-color:#2e7d4f;color:#1f5e3b}',
      '.lcbk-comigo.is-on{background:#1b2f5c;color:#fff;border-color:#1b2f5c}',
      '.lcbk-soma{color:#2e7d4f!important;font-weight:600}',
      '.lcbk-info dd.is-face{color:#2e7d4f;font-weight:700;font-variant-numeric:tabular-nums}',
      '.lcbk-info dd.is-desagio{color:#b8860b;font-weight:700}',
      '.lcbk-info dd.is-vazio{color:#6b778c;font-style:italic;font-weight:400}',
      '.lcbk-soma.is-prop{color:#1b2f5c!important}',
      '.lcbk-motivo{margin-top:6px;font-size:11.5px;line-height:1.35;color:#a1281f;background:#fbeceb;border-radius:6px;padding:6px 8px}',
      '.lcbk-motivo.is-pend{color:#7a4b00;background:#fff4e0}',
      '.lcbk-chip.is-tent{background:#eef2fb;color:#1b2f5c}',
      '.lcbk-chip.is-tent.is-esg{background:#fbeceb;color:#8f241c}',
      '.lcbk-chip.is-tent.is-zero{background:#FFF4F5;color:#8B0E22;box-shadow:inset 0 0 0 1px #F3C6CE}',
      '.lcbk-chip.is-pago{background:#e3f4ea;color:#1f5e3b;font-weight:600}',
      '.lcbk-exp{border:1px solid #c9cfda;background:#fff;color:#1b2f5c;font-family:inherit;font-size:11px;font-weight:600;border-radius:6px;padding:3px 8px;margin-left:6px;cursor:pointer}',
      '.lcbk-exp:hover{background:#eef2f9}',
      '.lcbk-exp:disabled{opacity:.6;cursor:wait}',
      '.lcbk-mtz-box{background:#fff;border:1px solid #e3e6ec;border-radius:12px;padding:12px 14px;margin:0 0 12px}',
      '.lcbk-mtz-h{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;margin-bottom:8px}',
      '.lcbk-mtz-h strong{font-size:15px;color:#1b2f5c}',
      '.lcbk-mtz-h span{font-size:12px;color:#6b778c}',
      '.lcbk-mtz-h .lcbk-mtz-tg{margin-left:auto}',
      '.lcbk-mtz-box.is-min{padding:8px 14px}',
      '.lcbk-mtz-box.is-min .lcbk-mtz-h{margin:0;align-items:center}',
      '.lcbk-mtz-sc{overflow:auto;max-height:30vh}',
      '.lcbk-mtz thead th{position:sticky;top:0;background:#fff;z-index:1}',
      '.lcbk-mtz tr.is-tot td,.lcbk-mtz tr.is-tot th{position:sticky;bottom:0;z-index:1}',
      '.lcbk-mtz{border-collapse:collapse;width:100%;font-size:12.5px;min-width:900px}',
      '.lcbk-mtz th,.lcbk-mtz td{padding:6px 8px;border-bottom:1px solid #eef0f4;text-align:left;white-space:nowrap}',
      '.lcbk-mtz thead th{font-size:11.5px;color:#5e6c84;font-weight:600;border-bottom:2px solid #e3e6ec}',
      '.lcbk-mtz td.num{text-align:center;font-variant-numeric:tabular-nums;font-weight:600;cursor:pointer}',
      '.lcbk-mtz td.num:hover{background:#eef2f9}',
      '.lcbk-mtz td.is-zero{color:#c4cad4;font-weight:400;cursor:default}',
      '.lcbk-mtz td.is-zero:hover{background:none}',
      '.lcbk-mtz .mtz-nome{cursor:pointer;color:#1b2f5c;font-weight:600}',
      '.lcbk-mtz .mtz-nome:hover{text-decoration:underline}',
      '.lcbk-mtz tr.is-on td,.lcbk-mtz tr.is-on .mtz-nome{background:#eef6ff}',
      '.lcbk-mtz tr.is-tot td,.lcbk-mtz tr.is-tot th{border-top:2px solid #e3e6ec;background:#f7f8fb}',
      '.lcbk-mtz td.st-pago:not(.is-zero),.lcbk-mtz td.st-aceita:not(.is-zero){color:#1f5e3b}',
      '.lcbk-mtz td.st-recusada:not(.is-zero),.lcbk-mtz td.st-recusou:not(.is-zero),.lcbk-mtz td.st-fora:not(.is-zero){color:#a1281f}',
      '.lcbk-mtz td.mtz-t{color:#172b4d;cursor:default}',
      '.lcbk-mtz td.st-admin:not(.is-zero){color:#004065;background:#F2FBFB}',
      '.lcbk-mtz th.st-admin{border-left:2px solid #E3E7EE}',
      '.lcbk-fin{background:#fff;border:1px solid #e3e7ee;border-radius:12px;padding:14px 16px;margin:0 0 12px}',
      '.lcbk-fin-top{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-bottom:10px}',
      '.lcbk-fin-top h2{margin:0;font-family:"Outfit","Montserrat",system-ui,sans-serif;font-size:18px;color:#003050}',
      '.lcbk-fin-per{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-left:auto}',
      '.lcbk-fin-per input{min-height:34px}',
      '.lcbk-fin-per span{font-family:"Karla","Lato",system-ui,sans-serif;font-size:14px;color:#222}',
      '.lcbk-fin-kpis{display:grid;grid-template-columns:repeat(3,minmax(160px,1fr));gap:10px;margin:6px 0 10px}',
      '.lcbk-fin-kpi{background:#F5F7FA;border-radius:10px;padding:10px 12px}',
      '.lcbk-fin-kpi small{display:block;font-size:12px;color:#5B6B7F}',
      '.lcbk-fin-kpi strong{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-size:22px;color:#003050}',
      '.lcbk-fin-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
      '.lcbk-fin-sc{overflow:auto;max-height:60vh}',
      '.lcbk-fin-t td.num{text-align:right;cursor:default}',
      '.lcbk-fin-t tr.is-falta td{color:#9aa5b4}',
      '.lcbk-fin-t a{color:#182EFF}',
      '.lcbk-fin-vazio{color:#5B6B7F;text-align:center;padding:18px}',
      '.lcbk-fin-msg{font-size:13px;color:#004065;margin:4px 0 8px}',
      '.lcbk-fin-msg.is-erro{color:#C8102E}',
      '.lcbk-fin-nota{font-size:12px;color:#5B6B7F;margin:8px 0 0}',
      '.lcbk-fin tr.is-clic{cursor:pointer}',
      '.lcbk-fin-t tr.is-clic:hover td{background:#EEF2F9}',
      '.lcbk-seg-wrap{display:inline-flex;gap:0}',
      '.lcbk-seg-wrap .lcbk-seg{border-radius:0}',
      '.lcbk-seg-wrap .lcbk-seg:first-child{border-radius:8px 0 0 8px}',
      '.lcbk-seg-wrap .lcbk-seg:last-child{border-radius:0 8px 8px 0;margin-left:-1px}',
      '.lcbk-fin.is-relatorio{background:#F5F7FA;border-color:#E3E7EE}',
      '.lcbk-fin.is-relatorio h2{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:700;color:#003050;position:relative;padding-top:10px}',
      '.lcbk-fin.is-relatorio h2::before{content:"";position:absolute;left:0;top:0;width:32px;height:3px;background:#C8102E;border-radius:2px}',
      '.lcbk-rd-h{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:700;color:#003050}',
      '.lcbk-rd-cards{display:grid;grid-template-columns:repeat(3,minmax(220px,1fr));gap:14px;margin:6px 0 16px}',
      '.lcbk-rd-card{background:#fff;border:1px solid #E3E7EE;border-top:3px solid #003050;border-radius:10px;padding:14px 16px;font-family:"Karla","Lato",system-ui,sans-serif;color:#222}',
      '.lcbk-rd-card:nth-child(2){border-top-color:#182EFF}',
      '.lcbk-rd-card h4{margin:0 0 8px;font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:500;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#004065}',
      '.lcbk-rd-card small{display:block;font-size:12.5px;color:#5B6B7F}',
      '.lcbk-rd-n{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-size:30px;font-weight:800;line-height:1.1;color:#003050;margin:2px 0 8px}',
      '.lcbk-rd-cats div{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:3px 0;color:#222}',
      '.lcbk-rd-cats b{font-family:"Outfit","Montserrat",system-ui,sans-serif;color:#003050}',
      '.lcbk-rd-cats .v,.lcbk-rd-tot strong,.lcbk-rd-comp{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:700;color:#003050;font-variant-numeric:tabular-nums}',
      '.lcbk-rd-tot{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;padding-top:8px;border-top:1px solid #EEF1F5}',
      '.lcbk-rd-tot strong{font-size:16px}',
      '.lcbk-rd-card.is-info{display:flex;flex-direction:column;justify-content:center;background:#003050;border-color:#003050;border-top-color:#C8102E;color:#fff}',
      '.lcbk-rd-card.is-info h4{color:#D4FFFE}',
      '.lcbk-rd-card.is-info .lcbk-rd-comp{color:#fff;font-size:17px}',
      '.lcbk-rd-card.is-info p{font-size:13px;color:#D4FFFE;margin:0;opacity:.9}',
      '.lcbk-rd-comp{margin-bottom:12px}',
      '.lcbk-rd-h{font-size:16px;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #E3E7EE}',
      '.lcbk-rd-t{border-collapse:separate;border-spacing:0;width:100%;min-width:980px;font-family:"Karla","Lato",system-ui,sans-serif;font-size:14px;background:#fff;border:1px solid #E3E7EE;border-radius:10px;overflow:hidden}',
      '.lcbk-rd-t th{background:#003050;color:#fff;font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:500;font-size:12.5px;letter-spacing:.02em;text-align:left;padding:10px 12px;position:sticky;top:0}',
      '.lcbk-rd-t td{padding:9px 12px;border-bottom:1px solid #EEF1F5;color:#222}',
      '.lcbk-rd-t tbody tr:nth-child(even) td{background:#F8FAFC}',
      '.lcbk-rd-t tbody tr:hover td{background:#EEF2F9}',
      '.lcbk-rd-t .num{text-align:right}',
      '.lcbk-rd-t .mono{font-variant-numeric:tabular-nums}',
      '.lcbk-rd-t td.num{font-weight:700;color:#003050}',
      '.lcbk-rd-t tr.is-total td{background:#F5F7FA;font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:700;color:#003050;border-top:2px solid #003050}',
      '.lcbk-rd-t tr.is-falta td{color:#9AA5B4}',
      '.lcbk-rd-t a{color:#182EFF;font-weight:700;text-decoration:none}',
      '.lcbk-rd-t a:hover{text-decoration:underline}',
      '.lcbk-rd-chip{display:inline-block;font-family:"Karla","Lato",system-ui,sans-serif;font-size:11.5px;font-weight:700;border-radius:6px;padding:2px 9px}',
      '.lcbk-rd-chip.is-rpv{background:#D4FFFE;color:#004065}',
      '.lcbk-rd-chip.is-prc{background:#EEF0FF;color:#030094}',
      '@media print{.lcbk-bar,.lcbk-fin-acoes,.lcbk-seg-wrap,.lcbk-fin-per{display:none!important}}',
      '.lcbk-col[data-col="administrativo"],.lcbk-col[data-col="st_admin"]{--lcbk-cor:#004065}',
      '.lcbk-area{font-weight:600;color:#003050;min-width:170px}',
      '.lcbk-jur-cab{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 6px}',
      'select.lcbk-select.is-on{border-color:#003050;box-shadow:inset 0 0 0 1px #003050;font-weight:600}',
      '.lcbk-info.lcbk-t22{background:#EEF0FF;border-color:#DDE1FF;margin-top:6px}',
      '.lcbk-jur-tag{font-family:"Karla","Lato",system-ui,sans-serif;font-weight:700;font-size:11.5px;border-radius:6px;padding:2px 8px}',
      '.lcbk-jur-tag.is-tipo{background:#003050;color:#fff}',
      '.lcbk-jur-tag.is-fundo{background:#EEF0FF;color:#030094}',
      '.lcbk-jur-tag.is-fundo.is-semform{background:#F1F3F6;color:#5B6B7F;border:1px dashed #C9D2DE}',
      '.lcbk-jur-tag.is-prio.is-normal{background:#FFF6DB;color:#7A5200}',
      '.lcbk-jur-tag.is-prio.is-urg{background:#FFE2C2;color:#9A3A00}',
      '.lcbk-jur-tag.is-prio.is-compl{background:#FFD3C9;color:#9F1D0A}',
      '.lcbk-jur-tag.is-prio.is-max{background:#C8102E;color:#fff}',
      '.lcbk-card.lcbk-prio-urg{border-left:3px solid #F28C28}',
      '.lcbk-card.lcbk-prio-compl{border-left:3px solid #E4572E}',
      '.lcbk-card.lcbk-prio-max{border-left:4px solid #C8102E;box-shadow:0 0 0 1px rgba(200,16,46,.25)}',
      '.lcbk-campo{display:inline-flex;flex-direction:column;gap:2px;margin:0}',
      '.lcbk-rot{font-family:"Outfit","Montserrat",system-ui,sans-serif;font-weight:500;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#5B6B7F;padding-left:2px}',
      '.lcbk-mais{width:100%;margin-top:4px;background:#fff}',
      '.lcbk-check{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#404857;cursor:pointer}',
      '.lcbk-chip.is-area{background:#f1f2f5;color:#404857}',
      '@media (max-width:768px){.lcbk-on .lcbk-board{grid-template-columns:repeat(var(--lcbk-cols,4),82vw)}.lcbk-status{margin-left:0}}',
      '@media (prefers-reduced-motion:reduce){.lcbk-card{transition:none}}',
      TEMA_LCBANK
    ].join('\n');
    document.head.appendChild(s);
  }

  function shell(table) {
    css();
    ui.bar = el('div', 'lcbk-bar');
    var views = el('div', 'lcbk-group');
    views.setAttribute('role', 'group');
    views.setAttribute('aria-label', 'Visualiza\u00e7\u00e3o');
    views.appendChild(seg('Lista', 'lista'));
    views.appendChild(seg('Kanban', 'kanban'));
    ui.bar.appendChild(views);

    ui.tools = el('div', 'lcbk-tools');
    ui.layout = el('select', 'lcbk-select');
    ui.layout.setAttribute('aria-label', 'Disposi\u00e7\u00e3o do Kanban');
    ui.layout.addEventListener('change', function () {
      state.layout = ui.layout.value;
      ls(CFG.keys.layout, state.layout);
      render();
    });
    ui.tools.appendChild(ui.layout);

    ui.filtros = el('span', 'lcbk-filtros');
    ui.fDono = el('select', 'lcbk-select');
    ui.fDono.setAttribute('aria-label', 'Filtrar por dono');
    ui.fDono.addEventListener('change', function () { state.dono = ui.fDono.value; render(); });
    ui.fFase = el('select', 'lcbk-select');
    ui.fFase.setAttribute('aria-label', 'Filtrar por fase');
    [['', 'Todas as fases']].concat(CFG.tipos.map(function (t) { return [t[0], t[1]]; }))
      .forEach(function (t) { var o = el('option', null, t[1]); o.value = t[0]; ui.fFase.appendChild(o); });
    ui.fFase.addEventListener('change', function () { state.fase = ui.fFase.value; render(); });
    ui.filtros.appendChild(ui.fDono);
    ui.filtros.appendChild(ui.fFase);
    ui.tools.appendChild(ui.filtros);

    ui.search = el('input', 'lcbk-search');
    ui.search.type = 'search';
    ui.search.placeholder = 'Buscar n\u00ba, nome, CPF, processo ou atividade';
    ui.search.setAttribute('aria-label', 'Buscar no Kanban');
    var tb;
    ui.search.addEventListener('input', function () {
      clearTimeout(tb);
      tb = setTimeout(function () {
        if (comandoAtivacao(ui.search.value)) return;
        state.busca = clean(ui.search.value); render();
      }, 150);
    });
    ui.tools.appendChild(ui.search);

    var btn = el('button', 'lcbk-btn', 'Atualizar leads');
    btn.type = 'button';
    btn.addEventListener('click', buscar);
    if (CFG.acompanhamento.url) ui.tools.appendChild(btn);

    ui.btnTudo = el('button', 'lcbk-btn');
    ui.btnTudo.type = 'button';
    ui.btnTudo.style.display = 'none';
    ui.btnTudo.addEventListener('click', function () {
      if (LT.carregando) { LT.cancelar = true; return; }
      LT.erro = '';
      carregarTarefas();
    });
    ui.tools.appendChild(ui.btnTudo);
    ui.btnAtual = el('button', 'lcbk-btn', 'Atualizar');
    ui.btnAtual.type = 'button';
    ui.btnAtual.style.display = 'none';
    ui.btnAtual.title = 'Buscar de novo todas as p\u00e1ginas';
    ui.btnAtual.addEventListener('click', function () { LT.completo = null; LT.erro = ''; carregarTarefas(); });
    ui.tools.appendChild(ui.btnAtual);
    ui.status = el('span', 'lcbk-status');
    ui.status.setAttribute('aria-live', 'polite');
    ui.tools.appendChild(ui.status);
    ui.bar.appendChild(ui.tools);

    ui.resumo = el('div');
    ui.aviso = el('p', 'lcbk-aviso');
    ui.aviso.setAttribute('role', 'status');
    ui.aviso.style.display = 'none';
    ui.board = el('div', 'lcbk-board');
    table.parentNode.insertBefore(ui.bar, table);
    table.parentNode.insertBefore(ui.aviso, table);
    table.parentNode.insertBefore(ui.resumo, table);
    table.parentNode.insertBefore(ui.board, table.nextSibling);
  }

  // \u2550\u2550\u2550 BOOT \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 150); }

  function boot(tries) {
    if (tries === 0) vigiarAtualizacao();
    if (tries === 0) vigiarConsultas();
    var table = document.querySelector(CFG.sel.table);
    var root = document.querySelector(CFG.sel.root) || (table && table.parentNode);
    if (!table || !root) {
      if (tries < 40) setTimeout(function () { boot(tries + 1); }, 250);
      return;
    }
    shell(table);
    new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var t = recs[i].target;
        if (!ui.board.contains(t) && !ui.bar.contains(t) && !ui.resumo.contains(t) && !ui.aviso.contains(t)) { schedule(); return; }
      }
    }).observe(root, { childList: true, subtree: true, characterData: true });
    render();

    if (CFG.acompanhamento.url) {
      setTimeout(buscar, 600);                  // d\u00e1 tempo do cabe\u00e7alho do Zeev carregar o usu\u00e1rio
      setInterval(function () {
        if (document.visibilityState === 'visible') buscar();
      }, Math.max(1, CFG.acompanhamento.intervaloMin) * 60000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && B.em &&
            Date.now() - B.em.getTime() > CFG.acompanhamento.intervaloMin * 60000) buscar();
      });
    }
  }


  // \u2550\u2550\u2550 ACOMPANHAR SOLICITA\u00c7\u00d5ES: Kanban das inst\u00e2ncias que a pessoa acompanha \u2550\u2550\u2550
  // L\u00ea a tabela que o pr\u00f3prio Zeev renderiza (p\u00e1gina atual, com os filtros da tela).
  // N\u00e3o l\u00ea CPF nem telefone: do resumo s\u00f3 aproveita a linha "Nome".
  var MESES = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
  function parsePrazoTexto(t) {
    t = lower(t);
    if (!t) return null;
    var m = t.match(/(\d{1,2})\/(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\w*(?:\/(\d{2,4}))?/);
    if (m) {
      var hoje = new Date();
      var y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : hoje.getFullYear();
      var h = t.match(/(\d{1,2}):(\d{2})/);
      var d = new Date(y, MESES[m[2]], +m[1], h ? +h[1] : 23, h ? +h[2] : 59);
      if (!m[3] && hoje - d > 180 * DIA) d.setFullYear(y + 1);      // virada de ano
      return { date: d };
    }
    return parseDue({ textContent: t, querySelector: function () { return null; } });
  }

  function tabelaInst() {
    var td = document.querySelector(CFG.inst.cell);
    return td ? td.closest('table') : null;
  }

  // A coluna "Solicita\u00e7\u00e3o" n\u00e3o tem classe conhecida: \u00e9 a c\u00e9lula de texto mais longo que n\u00e3o
  // seja nenhuma das colunas identificadas (n\u00famero, datas, status, solicitante, atividade, a\u00e7\u00e3o).
  var CONHECIDAS = /instance-cell--(number|start|end|status|requester|current-activity|activity|action|select|checkbox)/;
  function celulaSolicitacao(tds) {
    var melhor = null, maior = -1;
    tds.forEach(function (td) {
      if (CONHECIDAS.test(td.className) || td.querySelector('input[type=checkbox]')) return;
      var n = (td.innerText || td.textContent || '').length;
      if (n > maior) { maior = n; melhor = td; }
    });
    return melhor;
  }

  // L\u00ea pares "R\u00f3tulo: valor" do resumo, pela ordem do texto (funciona com r\u00f3tulo em elemento
  // pr\u00f3prio, em negrito ou tudo num texto s\u00f3).
  function lerResumo(root) {
    if (!root) return [];
    var pares = [], atual = null, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var t = clean(n.nodeValue);
      if (!t) continue;
      var m = t.match(/^([^:]{2,60}?):\s*(.*)$/);
      if (m && /[A-Za-z\u00c0-\u00ff]/.test(m[1]) && !/^\d/.test(m[1]) && m[1].split(' ').length <= 8) {
        atual = { rotulo: clean(m[1]), valor: m[2] || '' };
        pares.push(atual);
      } else if (atual) {
        atual.valor = clean(atual.valor + ' ' + t);
      }
    }
    return pares;
  }
  function moeda(v) {
    v = clean(v);
    return /\d/.test(v) && !/^R\$/.test(v) ? 'R$ ' + v : v;
  }
  function infoResumo(root) {
    var R = CFG.resumo, info = {}, props = [];
    lerResumo(root).forEach(function (p) {
      var r = lower(p.rotulo);
      // CPF do CLIENTE (s\u00f3 ele): guardado formatado, para exibir mascarado ou completo
      if (/^cpf( do cliente| do autor)?$/.test(r)) {
        var mc = String(p.valor).match(/(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})/);
        if (mc && !info.cpf && R.cpf !== 'oculto') info.cpf = mc[1] + '.' + mc[2] + '.' + mc[3] + '-' + mc[4];
        return;
      }
      if (/cpf|cnpj|telefone|celular|whats|e-?mail|nascimento|endere|cep|\brg\b/.test(r)) return;   // nunca
      var v = semDoc(cortarRotulos(p.valor));
      if (!v) return;
      if (!info.nome && /^nome( do cliente| do autor| completo do cliente)?$/.test(r)) { info.nome = v; return; }
      if (!info.procNum && R.processo.test(r)) { info.procNum = v; return; }
      if (!info.face && R.face.test(r)) { info.face = moeda(v); return; }
      if (!info.tipo && R.tipo.test(r)) { info.tipo = v; return; }
      if (!info.desq && /desqualifica/.test(r)) { info.desq = v; return; }
      if (!info.viab && /^viabilidade/.test(r)) { info.viab = v; return; }
      if (!info.statusCom && /^status (comercial|do comercial|da negocia)/.test(r)) { info.statusCom = v; return; }
      if (!info.etapaRD && /^etapa no rd/.test(r)) { info.etapaRD = v; return; }
      if (!info.fundoR && /^fundo( respons[a\u00e1]vel)?\b/.test(r)) { info.fundoR = v; return; }
      if (!info.prio && /^prioridade/.test(r)) { info.prio = v; return; }
      if (info.tentTxt == null && /tentativa/.test(r)) { info.tentTxt = clean(p.valor); return; }
      if (!info.nPropR && /^n[u\u00fa]mero da proposta/.test(r)) { var mNP = String(p.valor).match(/\d{3,}/); if (mNP) info.nPropR = mNP[0]; return; }
      if (/n[u\u00fa]mero/.test(r)) return;                       // "n\u00famero da proposta" n\u00e3o \u00e9 valor
      for (var i = 0; i < R.propostas.length; i++) {
        if (R.propostas[i][0].test(r) && /\d/.test(v)) { props.push({ ordem: i, valor: moeda(v), rotulo: R.propostas[i][1] }); break; }
      }
    });
    if (props.length) {
      props.sort(function (a, b) { return a.ordem - b.ordem; });
      info.proposta = props[0].valor;
      info.propostaRot = props[0].rotulo;
    }
    return info;
  }
  function htmlParaRaiz(h) { return h ? new DOMParser().parseFromString(String(h), 'text/html').body : null; }

  function nomeDaCelula(cel) {
    if (!cel) return '';
    var labels = cel.querySelectorAll('[class*="label"], b, strong, dt');
    for (var i = 0; i < labels.length; i++) {
      if (/^\s*nome( do cliente)?\s*:?\s*$/i.test(labels[i].textContent)) {
        // o valor pode ser um texto solto logo depois do r\u00f3tulo, ou o pr\u00f3ximo elemento
        var t = '', ns = labels[i].nextSibling, ne = labels[i].nextElementSibling;
        if (ns && ns.nodeType === 3 && clean(ns.nodeValue)) t = ns.nodeValue;
        else if (ne && !/:\s*$/.test(clean(ne.textContent))) t = ne.textContent;
        var nm = semDoc(cortarRotulos(t));
        if (nm) return nm;
        break;                                   // estrutura inesperada: tenta pelo texto
      }
    }
    var m = clean(cel.textContent).match(/nome( do cliente)?\s*:\s*(.*)$/i);
    return m ? semDoc(cortarRotulos(m[2])) : '';
  }

  // Total que o pr\u00f3prio Zeev informa ("213 inst\u00e2ncia(s) encontrada(s)" / "Pendentes (20 de 7513)")
  function totalZeev() {
    // s\u00f3 texto vis\u00edvel da p\u00e1gina: ignora <script>/<style>, que podem conter os mesmos modelos de frase
    var partes = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
        if (ui.board && ui.board.contains(n)) return NodeFilter.FILTER_REJECT;
        if (uiI.board && uiI.board.contains(n)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }), n;
    while ((n = w.nextNode())) partes.push(n.nodeValue);
    var t = partes.join(' ');
    var m = t.match(/([\d.]+)\s*inst[a\u00e2]ncia\(s\)\s*encontrada/i) || t.match(/pendentes\s*\(\s*\d+\s*de\s*([\d.]+)\s*\)/i);
    return m ? parseInt(m[1].replace(/\./g, ''), 10) : null;
  }

  function lerInstancias() {
    var t = tabelaInst();
    if (!t) return [];
    var S = CFG.inst, now = new Date();
    return $$('tbody tr', t).filter(function (tr) { return tr.querySelector(S.cell); }).map(function (tr) {
      var tds = $$(':scope > td', tr);
      var cSol = tr.querySelector(S.solicitacao) || celulaSolicitacao(tds);
      var cAtv = tr.querySelector(S.atual);
      var cSt = tr.querySelector(S.status);
      var linhas = linhasDe(cSol);
      var nome = nomeDaCelula(cSol);
      var infoSol = infoResumo(cSol);
      var processo = semDoc(cortarRotulos(String(linhas[0] || '').replace(/nome( do cliente)?\s*:.*$/i, '')));
      var atividade = cAtv ? (txt(cAtv.querySelector(S.atividade)) || firstLine(cAtv)) : '';
      var resp = cAtv ? txt(cAtv.querySelector(S.responsavel)) : '';
      var prazoEl = cAtv && cAtv.querySelector(S.prazo);
      var prazoTxt = txt(prazoEl);
      var due = parsePrazoTexto(prazoTxt);
      var status = cSt ? (txt(cSt.querySelector('.badge')) || txt(cSt)) : '';
      var ativo = !status || /andamento/i.test(status);
      var late = ativo && (!!(prazoEl && prazoEl.classList.contains('text-danger')) ||
        !!(due && due.date && due.date < now));
      var fimTxt = txt(tr.querySelector(S.fim)).match(/\d{2}\/\d{2}\/\d{4}/);
      return {
        kind: 'inst', tr: tr,
        num: digits(txt(tr.querySelector(S.numero) || tds[0])),
        numero: txt(tr.querySelector(S.numero) || tds[0]) || ('#' + (tr.getAttribute('data-key') || '')),
        titulo: semDoc(nome || processo) || 'Solicita\u00e7\u00e3o',
        processo: nome ? semDoc(processo) : '',
        atividade: ativo ? atividade : '',
        quem: ativo ? resp.replace(/,\s*\+\d+\s*$/, '') : '',
        info: infoSol,
        fila: ativo && /,\s*\+\d+\s*$/.test(resp),
        mais: (resp.match(/,\s*\+(\d+)\s*$/) || [0, 0])[1] * 1,
        prazoTxt: prazoTxt, due: due, late: late,
        today: !late && !!(due && due.date && due.date.toDateString() === now.toDateString()),
        ativo: ativo, status: status,
        fimEm: fimTxt ? toDate(fimTxt[0]) : null,
        tipo: tipoDe(processo),
        stage: classificar(tipoDe(processo), atividade).etapa,
        area: classificar(tipoDe(processo), atividade).area
      };
    });
  }

  // Esteira comercial (Acompanhar/Monitorar): fecha como a Torre de Controle.
  //  Fundo & Cess\u00e3o = negocia\u00e7\u00e3o na T23/T24; Fechados (cess\u00e3o) = passou da T24 (T25, T27,
  //  acompanhamento do ativo) ou foi conclu\u00edda sem perda; Perdidas = encerrada como
  //  cancelada/recusada/reprovada/rejeitada.
  var RE_PERDA = /cancel|recus|reprov|rejeit|perd|desist|desqualif/i;
  // Fechado formalmente: a negocia\u00e7\u00e3o est\u00e1 NA T24 (ou j\u00e1 passou dela)
  // PAGO = chegou em "Acompanhar Finaliza\u00e7\u00e3o da Compra" (T30; era T27), "Auditar Pagamento" (T31; era T28) ou depois.
  // Reconhecido pelo NOME da tarefa: vale para qualquer numera\u00e7\u00e3o do fluxo (regra \u00fanica, todos os pipelines)
  function noFormal(it) { return it.tipo === 'filho' && it.ativo && it.stage === 'pos'; }
  // etapas que s\u00f3 existem depois que o cliente aceitou a proposta (documenta\u00e7\u00e3o em diante)
  var ETAPAS_ACEITE = ['documentacao', 'analise', 'pendjur', 'reprovacao', 'contrato', 'video', 'assinatura', 'pendencias', 'cessao', 'solgestora', 'gestora', 'gestora1', 'gestora2'];
  function posAceite(it) {
    if (ETAPAS_ACEITE.indexOf(it.stage) !== -1) return true;
    return it.stage === 'outros' && CFG.producao.posAceite.indexOf(codigoDe(it.atividade)) !== -1;
  }
  function pagoConfirmado(it) { var f = it.info || {}; return it.tipo === 'filho' && (f.pagoFin || f.pagoZeev); }
  function perdida(it) { return RE_PERDA.test((it.status || '') + ' ' + (it.resultado || '')); }
  // Recusada pelo jur\u00eddico: o parecer tem motivo de reprova\u00e7\u00e3o preenchido. \u00c9 a mesma fonte que o
  // dashboard usa, e vale esteja a negocia\u00e7\u00e3o encerrada ou ainda aberta.
  // \"Protocolo realizado na AGU?\" \u2192 sai de Protocolo AGU e vai para Cess\u00e3o & AGU quando:
  //   \u2022 N\u00e3o ou Desnecess\u00e1rio \u2192 basta a resposta;
  //   \u2022 Sim \u2192 s\u00f3 com N\u00famero do Processo AGU, Chave do Processo AGU e Comprovante de Protocolo
  //     preenchidos. Sem os tr\u00eas, fica em Protocolo AGU (protocolo come\u00e7ado e n\u00e3o documentado).
  function protocoloAGUFeito(sol) {
    var f = (FORM.porSol || {})[sol] || {}, v = clean(f.aguProt || '');
    if (!v) return false;                                     // ainda n\u00e3o respondeu
    if (!/^(sim|s|yes|true|1)$/.test(semAcentoMin(v))) return true;   // N\u00e3o / Desnecess\u00e1rio / qualquer outra
    return !!clean(f.aguNum || '') && !!clean(f.aguChave || '') && !!clean(f.aguComp || '');
  }
  // \"DataJuri analisado\" PREENCHIDO (qualquer resposta) \u2192 sai de DataJuri e vai para An\u00e1lise jur\u00eddica
  function dataJuriPreenchido(sol) {
    return !!clean(((FORM.porSol || {})[sol] || {}).djAnal || '');
  }
  // T32-Nova Negocia\u00e7\u00e3o: vem depois do pagamento. A coluna \"Comprovante de Pagamento\" \u00e9 ESPELHO:
  // o card aparece l\u00e1 e CONTINUA contando em Fechados (PAGO), para o n\u00famero do financeiro n\u00e3o mudar.
  function naT32(it) {
    if (it.ativo === false || it.tipo !== 'filho') return false;   // na tela de tarefas pode nao haver "ativo"
    var bruto = clean(it.atividade || it.titulo || '');
    return /anexar comprovante|comprovante de pagamento/.test(nomeTarefa(bruto));
  }
  function recusadoJur(it) { return it.tipo === 'filho' && !!clean((it.info || {}).motJur); }
  // Marcada como paga no Zeev, mas sem compra no relat\u00f3rio do financeiro: fica fora das colunas de pago.
  // Exce\u00e7\u00e3o manual por n\u00famero de solicita\u00e7\u00e3o: REMOVIDA de prop\u00f3sito (04/12/2026).
  // Uma lista fixa aqui derrubava negocia\u00e7\u00f5es pagas de verdade (ex.: #29902), antes de qualquer regra
  // ser avaliada, e sem nada avisar. Quem decide \u00e9 o formul\u00e1rio da T31. N\u00c3O reintroduzir.
  function semCompraFin() { return false; }
  // Regra \u00daNICA de \"pago\", igual em todos os pipelines (comercial, diretor e jur\u00eddico):
  // chegou na T31-Auditar Pagamento ou depois (ou concluiu com comprovante) \u2014 a T30 n\u00e3o conta.
  // Fica de fora o que o financeiro n\u00e3o registrou como compra.
  // Chegou na T31-Auditar Pagamento (ou concluiu com comprovante)? \u00c9 a pergunta da Controladoria.
  // A T30-Acompanhar Finaliza\u00e7\u00e3o da Compra sozinha N\u00c3O \u00e9 pagamento.
  // Parecer da auditoria (campo "Situa\u00e7\u00e3o do Pagamento" da T31):
  //   'sim'  = Pagamento Confirmado \u2192 \u00e9 pago
  //   'nao'  = problema / n\u00e3o confirmado \u2192 N\u00c3O \u00e9 pago, fica na auditoria
  //   ''     = campo ainda vazio ou n\u00e3o lido \u2192 vale o crit\u00e9rio antigo (chegada na T31)
  function parecerPagamento(sol) {
    var f = (FORM.porSol || {})[sol] || {}, v = f.sitPag || '';
    if (!v) return '';
    if (/problem|nao confirm|n\u00e3o confirm|negad|recus|divergen|pendent|aguard/i.test(semAcentoMin(v))) return 'nao';
    return /confirm|pago|ok/i.test(semAcentoMin(v)) ? 'sim' : '';
  }
  function chegouAuditoria(it) {
    var f = (FORM.porSol || {})[it.num] || {};
    var pa = parecerPagamento(it.num);
    if (pa === 'sim') return true;                                 // auditoria confirmou o pagamento
    if (pa === 'nao') return false;                                // auditoria apontou problema: n\u00e3o \u00e9 pago
    // parado NA T31 sem parecer: a auditoria ainda pode barrar \u2014 n\u00e3o \u00e9 pago ainda.
    // (o crit\u00e9rio antigo, por chegada na T31, s\u00f3 vale para quem j\u00e1 passou da auditoria)
    if (it.ativo && /auditar pagamento/.test(nomeTarefa(it.atividade))) return false;
    if (f.comprovante && f.dtConcl) return true;
    if (PAGOPER.datas[it.num]) return true;                        // log: T31 (a T30 n\u00e3o entra mais)
    // em andamento: passou da auditoria (T31 em diante)
    if (it.ativo) return it.stage === 'pos' && !/finalizacao da compra/.test(nomeTarefa(it.atividade));
    // Conclu\u00edda: n\u00e3o h\u00e1 tarefa atual para olhar. Por decis\u00e3o do usu\u00e1rio (22/12/2026), s\u00f3 entra em
    // Fechados (PAGO) a encerrada com SINAL EXPL\u00cdCITO de pagamento, testado acima: campo
    // \"Situa\u00e7\u00e3o do Pagamento\" = Confirmado, comprovante anexado, chegada na T31 no log ou
    // data do financeiro. Sem nenhum deles n\u00e3o d\u00e1 para afirmar que foi paga: fica de fora.
    return false;
  }
  function ehPago(it) {
    if (it.tipo !== 'filho') return false;
    // PORT\u00c3O ABSOLUTO: a T31 confirmou o pagamento no formul\u00e1rio \u2192 \u00e9 pago, e nenhuma regra,
    // etapa, tarefa nova ou exce\u00e7\u00e3o abaixo pode tir\u00e1-la de Fechados (PAGO).
    if (parecerPagamento(it.num) === 'sim') return true;
    if (it.ativo) return chegouAuditoria(it);
    // conclu\u00edda: exige sinal expl\u00edcito de pagamento, com ou sem o log carregado.
    return !perdida(it) && chegouAuditoria(it);
  }
  // Triagem: lead rejeitado = desqualificado (motivo no resumo), viabilidade "desqualificado" ou encerrado como rejeitado/cancelado
  function rejeitadoTriagem(it) {
    var inf = it.info || {};
    return !!(inf.desq || /desqualific/i.test(inf.viab || '') || perdida(it));
  }
  function motivoRejeicao(it) {
    var inf = it.info || {};
    return clean(inf.desq) || (/desqualific/i.test(inf.viab || '') ? 'Desqualificado (motivo n\u00e3o informado)' : 'Motivo n\u00e3o informado');
  }
  function slug(t) { return 'm_' + lower(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 60); }
  var REJ = { cols: [] };
  // \u2500\u2500 Pipeline Relacionamento RD: colunas = Motivo da PPF (ou Fase processual, ou Etapa no RD Station)
  var RELRD = { cols: [] };
  var ORDEM_RD = ['processos problem', 'sem senten', 'sem tr', 'sem c', 'sem manifest', 'tentativa contato', 'tentativa'];
  function classeRel(it) {
    var f = FORM.porSol[it.num] || {}, inf = it.info || {};
    return clean(f.motPPF || f.fase || inf.etapaRD || '') || 'Sem classifica\u00e7\u00e3o';
  }
  function statusRel(it) {
    var t = lower(it.status || (it.ativo ? 'Em andamento' : ''));
    return /andamento/.test(t) ? 'andamento' : /conclu/.test(t) ? 'concluido' : /rejeit/.test(t) ? 'rejeitado' : /cancel/.test(t) ? 'cancelado' : t ? 'outros' : 'andamento';
  }
  var RELRD_FORM = { chave: '', carregando: false };
  function carregarFormRel() {
    var fl = CFG.producao.fluxos.filter(function (f) { return f[2] === 'relacionamento'; })[0];
    if (!fl || RELRD_FORM.carregando || !LC.base || RELRD_FORM.chave === LC.base) return;
    RELRD_FORM.carregando = true; RELRD_FORM.chave = LC.base;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    lerFormPai(fl, { limpo: true }, lerData(CFG.producao.inicioBase) || new Date(2020, 0, 1), hoje, {})
      .catch(function () { RELRD_FORM.chave = ''; })
      .then(function () { RELRD_FORM.carregando = false; setTimeout(salvarCache, 0); renderInst(); });
  }
  // \u2500\u2500 Triagem do m\u00eas \u00d7 Inatividade (PPP antigos) \u00d7 Relacionamento Novos (PPF antigos)
  var MESES_NOME = ['Janeiro', 'Fevereiro', 'Mar\u00e7o', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  function inicioDoMes() { var h = new Date(); return new Date(h.getFullYear(), h.getMonth(), 1); }
  function doMes(it) { return !it.inicioEm || it.inicioEm >= inicioDoMes(); }      // sem data: n\u00e3o esconde
  function mesChave(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function nomeMesChave(k) {
    var p = k.split('-'), nome = MESES_NOME[+p[1] - 1];
    return +p[0] === new Date().getFullYear() ? nome : nome + '/' + p[0];
  }
  function antigoNa(it, etapa) {                             // em andamento, na etapa, aberto antes deste m\u00eas
    return it.ativo && it.tipo !== 'filho' && it.inicioEm && it.inicioEm < inicioDoMes() && colunaDe('triagem', it) === etapa;
  }
  var MESES = { cols: [] };
  // \u2550\u2550\u2550 VIS\u00c3O DO DIRETOR COMERCIAL (status comercial por vendedor) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Se a negocia\u00e7\u00e3o tiver o campo "Status Comercial" no Zeev, ele manda. Sem o campo, o status
  // \u00e9 deduzido da etapa (regras abaixo), at\u00e9 o campo ser criado no fluxo.
  var ST_COM = [
    ['ppf', 'PPF (proposta futura)', 'lead com proposta futura, aberto neste m\u00eas'],
    ['ppp', 'PPP (negociar compra)', 'lead com o vendedor, aberto neste m\u00eas'],
    ['novo', 'Novo', 'contato distribu\u00eddo, ainda n\u00e3o trabalhado'],
    ['tentativa', 'Tentativa de contato', 'cliente ainda n\u00e3o respondeu (m\u00edn. 5 tentativas)'],
    ['semsucesso', 'Contato sem sucesso', 'tentativas sem retorno (PPP de meses anteriores)'],
    ['negociacao', 'Em negocia\u00e7\u00e3o', 'em contato com o cliente para negociar'],
    ['pendencias', 'Pend\u00eancias', 'aguardando corre\u00e7\u00e3o de pend\u00eancias (mesma coluna da esteira comercial)'],
    ['aceita', 'Proposta aceita', 'aceitou e enviou os documentos'],
    ['pago', 'Fechado (PAGO)', 'chegou na Finaliza\u00e7\u00e3o da Compra (T30), na Auditoria (T31) ou depois, ou conclu\u00edda'],
    ['recusada', 'Proposta recusada', 'sem interesse pelo pre\u00e7o'],
    ['recusou', 'Recusou negociar', 'sem interesse em receber proposta'],
    ['fora', 'Fora do par\u00e2metro', 'processo fora dos par\u00e2metros de aquisi\u00e7\u00e3o']
  ];
  function statusPorTexto(t) {
    t = lower(t || '');
    if (!t) return '';
    if (/fora do par/.test(t)) return 'fora';
    if (/recusou/.test(t)) return 'recusou';
    if (/proposta recusada|recusad/.test(t)) return 'recusada';
    if (/aceit/.test(t)) return 'aceita';
    if (/sem sucesso/.test(t)) return 'semsucesso';
    if (/tentativa/.test(t)) return 'tentativa';
    if (/negocia/.test(t)) return 'negociacao';
    if (/novo/.test(t)) return 'novo';
    if (/pag|cess/.test(t)) return 'pago';
    return '';
  }
  // Tentativas de contato (campo preenchido pelo vendedor): Novo / Tentativa / Sem sucesso
  var TEM_TENTATIVAS = false;
  function semAcentoMin(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  var ADM_PARTES = (CFG.producao.administrativo || []).map(function (e) { return semAcentoMin(String(e).split('@')[0]).split(/[._-]+/).filter(Boolean); });
  function comAdministrativo(it) {
    if (!it || !it.ativo || !it.quem) return false;
    var palavras = semAcentoMin(it.quem).split(/[^a-z]+/);
    return ADM_PARTES.some(function (ps) { return ps.every(function (p) { return palavras.indexOf(p) !== -1; }); });
  }
  function statusPorTentativas(inf) {
    if (inf.tentTxt == null || inf.tentTxt === '') return '';
    var t = lower(inf.tentTxt);
    if (/sem sucesso/.test(t)) return 'semsucesso';
    var n = parseInt(digits(inf.tentTxt) || '0', 10);
    if (n >= CFG.producao.tentativasSemSucesso) return 'semsucesso';
    return n > 0 ? 'tentativa' : 'novo';
  }
  function statusComercial(it) {
    if (semCompraFin(it)) return '';                                 // paga no Zeev, sem compra no financeiro
    var inf = it.info || {}, cod = codigoDe(it.atividade);
    if (ehPago(it)) return 'pago';                                   // mesma regra do comercial e do jur\u00eddico
    var doCampo = statusPorTexto(inf.statusCom);
    if (doCampo) return doCampo;
    if (it.tipo !== 'filho') {                                 // lead (Pai) no PPF ou no PPP, com o vendedor
      if (!it.ativo) return '';
      if (colunaDe('triagem', it) === 'ppf') return doMes(it) ? 'ppf' : '';   // PPF antigos: Relacionamento Novos
      if (colunaDe('triagem', it) !== 'ppp') return '';
      var pt = statusPorTentativas(inf);
      if (pt) return pt;                                        // campo preenchido pelo vendedor manda
      if (!doMes(it)) return 'semsucesso';                      // PPP de meses anteriores
      return 'ppp';                                             // PPP do m\u00eas (mesma coluna da triagem)
    }
    if (!it.ativo) {                                            // negocia\u00e7\u00e3o perdida
      if (!PERDA.porSol && !PERDA.carregando && !PERDA.erro && listaPronta()) setTimeout(carregarMotivosPerda, 0);
      if (PERDA.porSol && PERDA.porSol[it.num] === 'juridico') return 'fora';
      return inf.propN ? 'recusada' : 'recusou';
    }
    if (it.stage !== 'cessao' && colunaDe('comercial', it) === 'pendencias') return 'pendencias';   // igual \u00e0 esteira comercial
    if (posAceite(it)) return 'aceita';
    var nmT = nomeTarefa(it.atividade);
    var ehT0101 = /proximo contato/.test(nmT) || (!nmT && cod === 'T01.01'), ehT01 = !ehT0101 && (/negociar compra/.test(nmT) || cod === 'T01');
    if ((ehT01 || ehT0101) && !inf.propN && statusPorTentativas(inf)) return statusPorTentativas(inf);
    if (ehT0101) return 'tentativa';
    if (ehT01 && !inf.propN) return it.late ? 'tentativa' : 'novo';
    return 'negociacao';
  }
  // Quem sou eu, deduzido das tarefas que est\u00e3o comigo: o respons\u00e1vel delas sou eu.
  var EU_NOME = '';
  function descobrirMeuNome(lidos) {
    if (!MEU.nums) return EU_NOME;
    var cont = {}, melhor = '', n = 0;
    lidos.forEach(function (it) {
      if (!MEU.nums[it.num] || !it.quem || it.fila) return;
      var q = it.quem.split(',')[0].trim();
      if (!q) return;
      cont[q] = (cont[q] || 0) + 1;
      if (cont[q] > n) { n = cont[q]; melhor = q; }
    });
    if (melhor) EU_NOME = melhor;
    return EU_NOME;
  }
  // Compara nomes com toler\u00e2ncia: acentos, caixa, nome do meio e ordem de sobrenome mudam entre
  // o respons\u00e1vel da tarefa e o dono gravado no resumo.
  function mesmaPessoa(a, b) {
    var x = semAcentoMin(a).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
    var y = semAcentoMin(b).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!x.length || !y.length) return false;
    if (x[0] !== y[0]) return false;                       // primeiro nome tem que bater
    if (x.length === 1 || y.length === 1) return true;
    var sx = x[x.length - 1], sy = y[y.length - 1];
    if (sx === sy) return true;
    return x.indexOf(sy) !== -1 || y.indexOf(sx) !== -1;   // sobrenome em qualquer posi\u00e7\u00e3o
  }
  function meuLead(it) {                                   // negocia\u00e7\u00e3o em que eu sou o dono (vendedor do card)
    if (!EU_NOME || it.tipo !== 'filho') return false;
    var d = (it.info || {}).dono || donoDe(it) || '';
    return !!d && mesmaPessoa(d, EU_NOME);
  }
  function pagoNoMes(it) { var d = dataPagamento(it); return !!d && d >= inicioDoMes(); }
  // Em que fase do jur\u00eddico o lead est\u00e1 (mesmos nomes da esteira jur\u00eddica)
  function faseJuridica(it) {
    if (it.stage === 'gestora' || it.stage === 'solgestora' || /^gestora/.test(it.stage)) {
      if (it.stage === 'solgestora') return 'Solicitar aprova\u00e7\u00e3o da gestora';
      return 'Aprova\u00e7\u00e3o da gestora \u00b7 Fundo ' + (fundoDe(it) === 'II' ? 'II' : 'I');
    }
    var cj = colunaDe('juridico', it), cols = CFG.esteiras.juridico.cols;
    for (var i = 0; i < cols.length; i++) if (cols[i][0] === cj) return cols[i][1];
    return 'Com o jur\u00eddico';
  }
  function donoDe(it) {
    var inf = it.info || {};
    if (it.tipo === 'filho' && inf.dono) return inf.dono;
    return it.fila ? 'Na fila (sem dono)' : (it.quem || 'Sem dono');
  }
  function irParaQuadro() {
    setTimeout(function () {
      if (!uiI.board) return;
      var alvo = uiI.matriz && uiI.matriz.style.display !== 'none' ? uiI.matriz : uiI.board;
      try { alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { alvo.scrollIntoView(); }
      setTimeout(function () { ajustarAltura(uiI.board); }, 450);     // recalcula com o quadro j\u00e1 vis\u00edvel
    }, 60);
  }
  function botaoMatriz(oculta) {
    var b = el('button', 'lcbk-btn lcbk-mtz-tg', oculta ? 'Mostrar status por vendedor' : 'Ocultar tabela');
    b.type = 'button';
    b.title = oculta ? 'Mostrar a tabela de status comercial por vendedor' : 'Esconder a tabela e ver o Kanban completo';
    b.setAttribute('aria-expanded', oculta ? 'false' : 'true');
    b.addEventListener('click', function () { stInst.mtzAuto = false; ls('lcbKanbanMatriz', oculta ? 'on' : 'off'); renderInst(); });
    return b;
  }
  function nomeStatusCom(id) { if (id === 'st_admin') return 'Com o administrativo'; return (ST_COM.filter(function (x) { return 'st_' + x[0] === id; })[0] || [0, ''])[1]; }
  function desenharMatriz(lista) {
    if (!uiI.matriz) return;
    if (ls('lcbKanbanMatriz') === 'off' || stInst.mtzAuto) {      // tabela recolhida: s\u00f3 uma faixa fina
      var mini = el('div', 'lcbk-mtz-box is-min');
      var hm = el('div', 'lcbk-mtz-h');
      hm.appendChild(el('strong', null, 'Status comercial por vendedor'));
      if (stInst.vend) {
        hm.appendChild(el('span', null, 'Mostrando: ' + stInst.vend + (stInst.etapa ? ' \u00b7 ' + nomeStatusCom(stInst.etapa) : '')));
        var tudo = el('button', 'lcbk-btn', 'Todos os vendedores');
        tudo.type = 'button';
        tudo.addEventListener('click', function () { stInst.vend = ''; stInst.etapa = ''; stInst.mtzAuto = false; renderInst(); });
        hm.appendChild(tudo);
      }
      hm.appendChild(botaoMatriz(true));
      mini.appendChild(hm);
      uiI.matriz.replaceChildren(mini);
      uiI.matriz.style.display = '';
      return;
    }
    var por = {}, tot = {};
    lista.forEach(function (it) {
      var st = statusComercial(it);
      if (!st) return;
      var d = donoDe(it), r = por[d] || (por[d] = { nome: d, n: 0 });
      r[st] = (r[st] || 0) + 1; r.n++; tot[st] = (tot[st] || 0) + 1;
      if (comAdministrativo(it)) { r.adm = (r.adm || 0) + 1; tot.adm = (tot.adm || 0) + 1; }
    });
    var semDono = function (n) { return /^(na fila|sem dono)/i.test(n); };
    var linhas = Object.keys(por).map(function (k) { return por[k]; })
      .sort(function (a, b) { return (semDono(a.nome) - semDono(b.nome)) || (b.n - a.n); });
    var t = el('table', 'lcbk-mtz'), th = el('tr');
    th.appendChild(el('th', null, 'Vendedor'));
    ST_COM.forEach(function (s) { var c = el('th', 'st-' + s[0], s[1]); c.title = s[2]; th.appendChild(c); });
    th.appendChild(el('th', null, 'Total'));
    var thA = el('th', 'st-admin', 'Com o administrativo'); thA.title = 'Quantas negocia\u00e7\u00f5es do vendedor est\u00e3o com Jo\u00e3o Sousa ou Iara Santos agora (j\u00e1 contadas no status)'; th.appendChild(thA);
    var thead = el('thead'); thead.appendChild(th); t.appendChild(thead);
    var tb = el('tbody');
    var linha = function (r, ehTotal) {
      var tr = el('tr', (ehTotal ? 'is-tot' : '') + (!ehTotal && stInst.vend === r.nome ? ' is-on' : ''));
      var n = el(ehTotal ? 'th' : 'td', 'mtz-nome', ehTotal ? 'Todos os vendedores' : r.nome);
      n.title = ehTotal ? 'Mostrar todos' : 'Ver s\u00f3 ' + r.nome;
      n.addEventListener('click', function () { stInst.vend = ehTotal || stInst.vend === r.nome ? '' : r.nome; stInst.etapa = ''; stInst.mtzAuto = !!stInst.vend; renderInst(); irParaQuadro(); });
      tr.appendChild(n);
      ST_COM.forEach(function (s) {
        var v = r[s[0]] || 0, td = el('td', 'num st-' + s[0] + (v ? '' : ' is-zero'), v ? fmtN(v) : '\u00b7');
        if (v) {
          td.title = (ehTotal ? 'Todos' : r.nome) + ' \u00b7 ' + s[1];
          td.addEventListener('click', function () { stInst.vend = ehTotal ? '' : r.nome; stInst.etapa = 'st_' + s[0]; stInst.mtzAuto = true; renderInst(); irParaQuadro(); });
        }
        tr.appendChild(td);
      });
      tr.appendChild(el('td', 'num mtz-t', fmtN(r.n)));
      var vA = r.adm || 0, tdA = el('td', 'num st-admin' + (vA ? '' : ' is-zero'), vA ? fmtN(vA) : '\u00b7');
      if (vA) {
        tdA.title = (ehTotal ? 'Todos' : r.nome) + ' \u00b7 com o administrativo';
        tdA.addEventListener('click', function () { stInst.vend = ehTotal ? '' : r.nome; stInst.etapa = 'st_admin'; stInst.mtzAuto = true; renderInst(); irParaQuadro(); });
      }
      tr.appendChild(tdA);
      return tr;
    };
    linhas.forEach(function (r) { tb.appendChild(linha(r, false)); });
    var T = { nome: '', n: 0, adm: tot.adm || 0 }; ST_COM.forEach(function (s) { T[s[0]] = tot[s[0]] || 0; T.n += T[s[0]]; });
    tb.appendChild(linha(T, true));
    t.appendChild(tb);
    var box = el('div', 'lcbk-mtz-box');
    var h = el('div', 'lcbk-mtz-h');
    h.appendChild(el('strong', null, 'Status comercial por vendedor'));
    h.appendChild(el('span', null, stInst.vend ? 'Mostrando: ' + stInst.vend + (stInst.etapa ? ' \u00b7 ' + nomeStatusCom(stInst.etapa) : '') + ' (clique em "Todos os vendedores" para voltar)'
      : 'Clique num vendedor ou num n\u00famero para abrir as negocia\u00e7\u00f5es no quadro'));
    h.appendChild(botaoMatriz(false));
    box.appendChild(h);
    var sc = el('div', 'lcbk-mtz-sc'); sc.appendChild(t); box.appendChild(sc);
    uiI.matriz.replaceChildren(box);
    uiI.matriz.style.display = '';
  }
  function layoutPorMes(nome, etapa) {
    return {
      nome: nome,
      esteira: 'triagem',
      cols: function () { return MESES.cols.concat([{ id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]); },
      place: function (it) { return antigoNa(it, etapa) ? 'mes_' + mesChave(it.inicioEm) : 'outros'; },
      etapa: etapa
    };
  }          // colunas do pipeline Rejeitados (montadas a partir dos motivos da lista)
  function layoutEsteiraInst(id) {
    if (id === 'comercial') return {
      nome: CFG.esteiras[id].nome,
      esteira: id,
      cols: function () {
        var nomes = { ppp: 'PPP (cliente n\u00e3o responde)', negociacao: 'PPP Negocia\u00e7\u00e3o', proposta: 'Proposta enviada ao cliente' };
        var dicas = { ppp: 'abertos neste m\u00eas', negociacao: 'ainda sem proposta ao cliente' };
        var base = colunasEsteira(id).filter(function (c) { return ['ppp', 'negociacao', 'proposta', 'pendencias'].indexOf(c.id) !== -1; })
          .map(function (c) { c.precisaB = false; if (nomes[c.id]) c.name = nomes[c.id]; if (dicas[c.id]) c.dica = dicas[c.id]; return c; });
        var pend = base.filter(function (c) { return c.id === 'pendencias'; });   // Pend\u00eancias vai para depois de Proposta Aceita
        var meu = !!stInst.comigo;                                   // vis\u00e3o individual: s\u00f3 o que \u00e9 seu
        return [{ id: 'ppf', name: 'PPF (proposta futura)', dica: 'abertos neste m\u00eas' }]
          .concat(base.filter(function (c) { return c.id !== 'pendencias'; }))
          .concat([{ id: 'fecCom', name: 'Proposta Aceita', ok: true, dica: 'em formaliza\u00e7\u00e3o (fora as pend\u00eancias)' }])
          .concat(pend)
          .concat(meu ? [{ id: 'juridicoCol', name: 'Jur\u00eddico',
                           dica: 'espelho: seus leads com o jur\u00eddico \u00b7 o card mostra em que fase est\u00e3o' }] : [])
          .concat([
                   { id: 'cessao', name: 'Cess\u00e3o & AGU', dica: 'T23 em andamento e T30-Acompanhar Finaliza\u00e7\u00e3o da Compra' },
                   { id: 'compPag', name: 'Comprovante de Pagamento', dica: 'espelho: T32-Nova Negocia\u00e7\u00e3o \u00b7 continuam contando em Fechados (PAGO)' },
                   { id: 'fechados', name: 'Fechados (PAGO)', ok: true, encerrada: true,
                     dica: meu ? 'os seus, pagos neste m\u00eas'
                       : periodoPorPagamento() ? 'por data do pagamento \u00b7 ' + nomePagos() + statusPagos()
                       : 'chegou na T31-Auditar Pagamento ou depois (mesmo crit\u00e9rio da Controladoria)' }]
          .concat(meu ? [{ id: 'fechadosGeral', name: 'Fechados Geral', ok: true, encerrada: true,
                           dica: 'os seus, pagos nos meses anteriores' }] : [])
          .concat([
                   { id: 'perdJur', name: 'Perdidas \u00b7 rejeitada pelo jur\u00eddico', alert: true, dica: 'encerrada com motivo de reprova\u00e7\u00e3o no parecer (T11, T15 ou T16)', encerrada: true },
                   { id: 'perdCli', name: 'Perdidas \u00b7 rejeitada pelo cliente', alert: true, dica: 'cancelada ou recusada pelo cliente', encerrada: true },
                   { id: 'perdNI', name: 'Perdidas \u00b7 motivo n\u00e3o identificado', alert: true, opcional: true, encerrada: true,
                     dica: PERDA.carregando || (!PERDA.porSol && !PERDA.erro) ? 'lendo o hist\u00f3rico das negocia\u00e7\u00f5es\u2026' : 'hist\u00f3rico n\u00e3o dispon\u00edvel' },
                   { id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]));
      },
      // espelho: com "Comigo", o lead que est\u00e1 com o jur\u00eddico tamb\u00e9m aparece na coluna Jur\u00eddico,
      // sem sair da coluna comercial dele \u2014 com a fase do jur\u00eddico escrita no card.
      espelho: function (it) {
        return stInst.comigo && it.ativo && it.tipo === 'filho' &&
          (it.area === 'juridico' || it.area === 'conselho') ? 'juridicoCol' : '';
      },
      place: function (it) {
        if (semCompraFin(it)) return 'outros';                      // paga no Zeev, sem compra no financeiro
        if (it.tipo !== 'filho') {
          if (!it.ativo) return 'outros';
          var cT = colunaDe('triagem', it);                    // PPF e PPP: mesma regra da esteira de triagem
          if (cT === 'ppf' || cT === 'ppp') return doMes(it) ? cT : 'outros';
          var c1 = colunaDe(id, it);
          return ['ppp', 'negociacao', 'proposta', 'pendencias'].indexOf(c1) !== -1 ? c1 : 'outros';
        }
        if (!it.ativo) {
          if (!perdida(it)) return stInst.comigo && !pagoNoMes(it) ? 'fechadosGeral' : 'fechados';
          if (recusadoJur(it)) return 'perdJur';                    // parecer manda sobre o log
          if (!PERDA.porSol && !PERDA.carregando && !PERDA.erro && listaPronta()) setTimeout(carregarMotivosPerda, 0);
          var mot = PERDA.porSol && PERDA.porSol[it.num];
          var idade = PERDA.em ? Date.now() - PERDA.em.getTime() : 0;
          if (!PERDA.carregando && PERDA.em && (idade > 30 * 60000 || (!mot && idade > 5 * 60000))) setTimeout(carregarMotivosPerda, 0);
          return mot === 'juridico' ? 'perdJur' : mot === 'cliente' ? 'perdCli' : 'perdNI';
        }
        if (ehPago(it)) return stInst.comigo && !pagoNoMes(it) ? 'fechadosGeral' : 'fechados';
        if (/finalizacao da compra/.test(nomeTarefa(it.atividade))) return 'cessao';   // T30: comprada, pagamento ainda n\u00e3o auditado
        if (it.stage === 'cessao' || it.stage === 'solgestora' || /^gestora/.test(it.stage)) return 'cessao';
        var c2 = colunaDe(id, it);
        if (c2 === 'pendencias') return 'pendencias';
        if (posAceite(it)) return 'fecCom';
        return ['ppp', 'negociacao', 'proposta'].indexOf(c2) !== -1 ? c2 : 'outros';
      }
    };
    if (id === 'juridico') return {
      nome: CFG.esteiras[id].nome,
      esteira: id,
      cols: function () {
        return colunasEsteira(id).map(function (c) {
          c.precisaB = false;
          if (c.id === 'solgestora') c.dica = 'o jur\u00eddico ainda vai enviar \u00e0 gestora';
          if (c.id === 'datajuri') c.dica = 'T10 \u00b7 aguardando o campo \"DataJuri analisado\" ser preenchido';
          if (c.id === 'analise') c.dica = 'T10 com \"DataJuri analisado\" j\u00e1 preenchido';
          if (c.id === 'agu') c.dica = 'T30 \u00b7 aguardando a resposta da AGU (se for Sim, tamb\u00e9m n\u00famero, chave e comprovante)';
          if (c.id === 'compPag') c.dica = 'espelho: T32-Nova Negocia\u00e7\u00e3o \u00b7 continuam contando em Pagos';
          if (c.id === 'cessao') { c.dica = 'N\u00e3o/Desnecess\u00e1rio, ou Sim com n\u00famero, chave e comprovante \u00b7 T30 e T31 sem confirma\u00e7\u00e3o'; }
          if (c.id === 'gestora1') c.dica = 'T28-Aprova\u00e7\u00e3o da Gestora do Fundo I';
          if (c.id === 'gestora2') c.dica = 'T29-Aprova\u00e7\u00e3o da Gestora do Fundo II';
          if (c.id === 'pos') {
            c.name = 'Pagos'; c.ok = true; c.encerrada = true;
            c.dica = periodoPorPagamento() ? 'por data do pagamento \u00b7 ' + nomePagos() + statusPagos()
              : 'chegou na T31-Auditar Pagamento ou depois (mesmo crit\u00e9rio da Controladoria)';
          }
          return c;
        })
          .concat([{ id: 'rejJur', name: 'Rejeitadas pelo Jur\u00eddico', alert: true, encerrada: true,
                     dica: PERDA.carregando ? 'lendo o hist\u00f3rico das negocia\u00e7\u00f5es\u2026' : 'passou pela reprova\u00e7\u00e3o (T11, T15 ou T16)' },
                   { id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]);
      },
      espelho: function (it) { return naT32(it) ? 'compPag' : ''; },
      place: function (it) {
        // mesma regra do comercial: Pagos = passou da T24 (p\u00f3s-cess\u00e3o) ou negocia\u00e7\u00e3o conclu\u00edda sem perda
        if (semCompraFin(it)) return 'outros';                      // paga no Zeev, sem compra no financeiro
        if (ehPago(it)) return 'pos';                               // regra \u00fanica de pago (T31 em diante)
        // T30: fica em Protocolo AGU at\u00e9 \"Protocolo realizado na AGU?\" ser respondido (qualquer op\u00e7\u00e3o)
        if (it.ativo && /finalizacao da compra/.test(nomeTarefa(it.atividade))) return protocoloAGUFeito(it.num) ? 'cessao' : 'agu';
        if (it.ativo && /auditar pagamento/.test(nomeTarefa(it.atividade))) return 'cessao';   // T31 sem confirma\u00e7\u00e3o
        if (it.ativo && it.stage === 'gestora') return fundoDe(it) === 'II' ? 'gestora2' : 'gestora1';
        if (!it.ativo) {
          if (it.tipo !== 'filho' || !perdida(it)) return 'outros';
          if (!PERDA.porSol && !PERDA.carregando && !PERDA.erro && listaPronta()) setTimeout(carregarMotivosPerda, 0);
          return PERDA.porSol && PERDA.porSol[it.num] === 'juridico' ? 'rejJur' : 'outros';
        }
        var cJ = colunaDe(id, it);
        if (cJ === 'documentacao') return 'outros';                 // T08-Anexar Documenta\u00e7\u00e3o n\u00e3o conta no jur\u00eddico
        // T10: fica em DataJuri at\u00e9 o campo \"DataJuri analisado\" ser preenchido (qualquer resposta)
        if (cJ === 'analise' && !dataJuriPreenchido(it.num)) return 'datajuri';
        return cJ;
      }
    };
    if (id === 'triagem') return {
      nome: CFG.esteiras[id].nome,
      esteira: id,
      cols: function () {
        return colunasEsteira(id).filter(function (c) { return c.id !== 'negociacao'; })
          .map(function (c) { c.precisaB = false; c.dica = 'abertos neste m\u00eas'; return c; })
          .concat([{ id: 'rejeitadas', name: 'Rejeitadas', alert: true, encerrada: true, dica: 'todos os meses' },
                   { id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]);
      },
      place: function (it) {
        if (!it.ativo) return it.tipo !== 'filho' && rejeitadoTriagem(it) ? 'rejeitadas' : 'outros';   // rejeitadas: todos os meses
        var c = colunaDe(id, it);
        if (c === 'negociacao') return 'outros';
        return doMes(it) ? c : 'outros';                     // em andamento: s\u00f3 os abertos neste m\u00eas
      }
    };
    return {
      nome: CFG.esteiras[id].nome,
      esteira: id,
      cols: function () {
        return colunasEsteira(id).map(function (c) { c.precisaB = false; return c; })
          .concat([{ id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true },
                   { id: 'encerradas', name: 'Encerradas', ok: true, encerrada: true }]);
      },
      place: function (it) {
        // encerradas do Pai n\u00e3o interessam \u00e0s esteiras comercial e jur\u00eddica
        if (!it.ativo) return id === 'triagem' || it.tipo === 'filho' ? 'encerradas' : 'outros';
        return colunaDe(id, it);
      }
    };
  }
  // \u2500\u2500 Vis\u00f5es dos fundos: s\u00f3 as negocia\u00e7\u00f5es do fundo, em 3 colunas
  function fundoDe(it) {
    var nm = nomeTarefa(it.atividade);                         // T28/T29: "Aprova\u00e7\u00e3o da Gestora do Fundo I/II" manda
    if (/fundo\s*(ii|2)\b/.test(nm)) return 'II';
    if (/fundo\s*(i|1)\b/.test(nm)) return 'I';
    var f = FORM.porSol[it.num] || {}, v = lower(f.fundo || (it.info && it.info.fundoR) || '');    // sen\u00e3o, o "Fundo Respons\u00e1vel" (formul\u00e1rio ou resumo)
    if (/\b(2|ii)\b/.test(v)) return 'II';
    if (/\b(1|i)\b/.test(v)) return 'I';
    return '';
  }
  function layoutFundo(F) {
    return {
      nome: 'Fundo ' + F,
      esteira: 'fundo',
      fundo: F,
      cols: function () {
        return [
          { id: 'f_contrato', name: 'Contrato & Assinatura', dica: 'contrato, assinatura e v\u00eddeo de aceite' },
          { id: 'f_gestora', name: 'Aguardando Aprova\u00e7\u00e3o da Gestora', dica: 'com a gestora do Fundo ' + F + ' (' + (F === 'I' ? 'T28' : 'T29') + ')' },
          { id: 'f_pago', name: 'Cess\u00e3o & Protocolo', ok: true, encerrada: true, dica: 'opera\u00e7\u00f5es pagas (finaliza\u00e7\u00e3o da compra em diante)' },
          { id: 'outros', name: 'Outras', opcional: true, outras: true }
        ];
      },
      place: function (it) {
        if (it.tipo !== 'filho' || fundoDe(it) !== F) return 'outros';
        if (!it.ativo) return perdida(it) ? 'outros' : 'f_pago';
        if (it.stage === 'pos') return 'f_pago';
        if (/^gestora/.test(it.stage)) return 'f_gestora';
        if (['contrato', 'assinatura', 'video'].indexOf(it.stage) !== -1) return 'f_contrato';
        return 'outros';
      }
    };
  }
  // \u2550\u2550\u2550 DIRETORIA EXECUTIVA \u00b7 VIS\u00c3O EXECUTIVA \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Uma tela s\u00f3 com a opera\u00e7\u00e3o inteira: espelha as colunas do comercial, do jur\u00eddico e da
  // Controladoria, SEM mudar nenhuma regra \u2014 as mesmas fun\u00e7\u00f5es de sempre decidem onde o card cai.
  // Fechados (PAGO) usa a regra \u00fanica (ehPago), ent\u00e3o d\u00e1 o MESMO n\u00famero das outras telas.
  // Cess\u00e3o e Auditoria s\u00e3o espelhos: o card aparece l\u00e1 e continua contando em Fechados (PAGO).
  // Proposta Aceita da Vis\u00e3o Executiva: a MESMA conta do Pipeline Comercial, passo a passo,
  // para os dois n\u00fameros nunca divergirem (em formaliza\u00e7\u00e3o, fora pago, cess\u00e3o, gestora e pend\u00eancias
  // do comercial). Em que etapa do jur\u00eddico o card est\u00e1, as outras colunas mostram.
  function ehPropostaAceita(it) {
    if (!it.ativo || it.tipo !== 'filho' || semCompraFin(it) || ehPago(it)) return false;
    if (it.stage === 'cessao' || it.stage === 'solgestora' || /^gestora/.test(it.stage)) return false;
    if (colunaDe('comercial', it) === 'pendencias') return false;
    return posAceite(it);
  }
  function layoutExecutivo() {
    function montarColunas() {
      return [
        { id: 'ppp', name: 'PPP (cliente n\u00e3o responde)', dica: 'abertos neste m\u00eas' },
        { id: 'ppf', name: 'PPF (proposta futura)', dica: 'abertos neste m\u00eas' },
        { id: 'negociacao', name: 'PPP Negocia\u00e7\u00e3o', dica: 'ainda sem proposta ao cliente' },
        { id: 'proposta', name: 'Proposta enviada ao cliente' },
        { id: 'prop_hoje', name: 'Propostas feitas hoje',
          dica: PHOJE.carregando && !PHOJE.em ? 'lendo as tarefas de hoje\u2026' : 'espelho: proposta feita hoje \u00b7 o card mostra onde est\u00e1 agora' },
        { id: 'fecCom', name: 'Proposta Aceita', ok: true, dica: 'espelho do Pipeline Comercial: em formaliza\u00e7\u00e3o (fora as pend\u00eancias)' },
        { id: 'analise', name: 'An\u00e1lise Jur\u00eddica', dica: 'documenta\u00e7\u00e3o e an\u00e1lise jur\u00eddica (T10)' },
        { id: 'pendCom', name: 'Pend\u00eancias do Comercial', dica: 'pend\u00eancias da esteira comercial' },
        { id: 'pendJurid', name: 'Pend\u00eancias do Jur\u00eddico', dica: 'pend\u00eancias do jur\u00eddico (T16-Analisar Reprova\u00e7\u00e3o)' },
        { id: 'contrato', name: 'Contrato & Assinatura', dica: 'contrato, assinatura (T22) e v\u00eddeo de aceite' },
        { id: 'gestora1', name: 'Aguardando Aprova\u00e7\u00e3o - Fundo 1', dica: 'T27 e T28 \u00b7 Fundo I' },
        { id: 'gestora2', name: 'Aguardando Aprova\u00e7\u00e3o - Fundo 2', dica: 'T27 e T29 \u00b7 Fundo II' },
        { id: 'cessaoComp', name: 'Cess\u00e3o & AGU', dica: 'cess\u00e3o, protocolo e T30-Acompanhar Finaliza\u00e7\u00e3o da Compra (antes da auditoria)' },
        { id: 'auditoria', name: 'Auditoria de Pagamento', dica: 'na T31-Auditar Pagamento, aguardando a confirma\u00e7\u00e3o \u00b7 as confirmadas saem daqui e v\u00e3o para Fechados (PAGO)' },
        { id: 'compPag', name: 'Comprovante de Pagamento', dica: 'espelho: T32-Nova Negocia\u00e7\u00e3o \u00b7 continuam contando em Fechados (PAGO)' },
        { id: 'fechados', name: 'Fechados (PAGO)', ok: true, encerrada: true,
          dica: periodoPorPagamento() ? 'por data do pagamento \u00b7 ' + nomePagos() + statusPagos()
            : 'chegou na T31-Auditar Pagamento ou depois (mesmo crit\u00e9rio da Controladoria)' },
        { id: 'perdJur', name: 'Perdidas \u00b7 rejeitada pelo jur\u00eddico', alert: true, encerrada: true, dica: 'encerrada com motivo de reprova\u00e7\u00e3o no parecer (T11, T15 ou T16)' },
        { id: 'perdCli', name: 'Perdidas \u00b7 rejeitada pelo cliente', alert: true, encerrada: true, dica: 'cancelada ou recusada pelo cliente' },
        { id: 'perdNI', name: 'Perdidas \u00b7 motivo n\u00e3o identificado', alert: true, opcional: true, encerrada: true,
          dica: PERDA.carregando || (!PERDA.porSol && !PERDA.erro) ? 'lendo o hist\u00f3rico das negocia\u00e7\u00f5es\u2026' : 'hist\u00f3rico n\u00e3o dispon\u00edvel' },
        // na busca esta coluna deixa de ser opcional: o que for encontrado em qualquer etapa aparece aqui
        { id: 'outros', name: stInst.busca ? 'Encontradas na busca (outras etapas)' : 'Outras \u00e1reas',
          opcional: !stInst.busca, outras: !stInst.busca }
      ];
    }
    // onde o card cai (coluna principal) \u2014 mesmas fun\u00e7\u00f5es do comercial e do jur\u00eddico
    function colocar(it) {
      if (semCompraFin(it)) return 'outros';
      if (it.tipo !== 'filho') {                                // leads (Pai): PPF e PPP, mesma regra da triagem
        if (!it.ativo) return 'outros';
        var cT = colunaDe('triagem', it);
        if (cT === 'ppf' || cT === 'ppp') return doMes(it) ? cT : 'outros';
        var c1 = colunaDe('comercial', it);
        if (c1 === 'pendencias') return 'pendCom';
        return ['ppp', 'negociacao', 'proposta'].indexOf(c1) !== -1 ? c1 : 'outros';
      }
      if (!it.ativo) {                                          // encerradas: pago ou perdida
        if (!perdida(it)) return 'fechados';
        if (recusadoJur(it)) return 'perdJur';                    // parecer manda sobre o log
        if (!PERDA.porSol && !PERDA.carregando && !PERDA.erro && listaPronta()) setTimeout(carregarMotivosPerda, 0);
        var mot = PERDA.porSol && PERDA.porSol[it.num];
        return mot === 'juridico' ? 'perdJur' : mot === 'cliente' ? 'perdCli' : 'perdNI';
      }
      if (ehPago(it)) return 'fechados';                        // regra \u00fanica de pago (T31 em diante)
      if (/finalizacao da compra/.test(nomeTarefa(it.atividade))) return 'cessaoComp';   // T30
      if (it.stage === 'gestora' || it.stage === 'solgestora' || /^gestora/.test(it.stage)) {
        return fundoDe(it) === 'II' ? 'gestora2' : 'gestora1';
      }
      if (/auditar pagamento/.test(nomeTarefa(it.atividade))) return 'auditoria';   // T31 sem confirma\u00e7\u00e3o
      var cj = colunaDe('juridico', it);                        // jur\u00eddico
      if (cj === 'pos') return 'auditoria';                     // p\u00f3s-cess\u00e3o, pagamento ainda n\u00e3o confirmado
      if (cj === 'documentacao') return 'outros';               // T08-Anexar Documenta\u00e7\u00e3o n\u00e3o conta no jur\u00eddico
      if (cj === 'analise') return 'analise';
      if (cj === 'reprovacao') return 'pendJurid';
      if (cj === 'contrato' || cj === 'video') return 'contrato';
      if (cj === 'cessao') return 'cessaoComp';
      var c2 = colunaDe('comercial', it);                       // comercial
      if (c2 === 'pendencias') return 'pendCom';
      if (c2 === 'assinatura') return 'contrato';
      return ['ppp', 'negociacao', 'proposta'].indexOf(c2) !== -1 ? c2 : 'outros';
    }
    return {
      nome: 'Vis\u00e3o Executiva (opera\u00e7\u00e3o completa)',
      esteira: 'comercial',
      propHoje: true,
      cols: montarColunas,
      place: colocar,
      // espelhos: o card continua na coluna principal e aparece TAMB\u00c9M nestas
      espelho: function (it) {
        if (!it.ativo || it.tipo !== 'filho') return '';
        var esp = [];
        if (naT32(it)) esp.push('compPag');
        if (ehPropostaAceita(it)) esp.push('fecCom');
        // Auditoria de Pagamento N\u00c3O \u00e9 espelho: quem j\u00e1 teve o pagamento confirmado sai de l\u00e1
        // e fica s\u00f3 em Fechados (PAGO). Quem est\u00e1 na T31 sem confirma\u00e7\u00e3o j\u00e1 cai l\u00e1 pelo place.
        return esp;
      }
    };
  }
  function comColunaAdministrativo(L) {
    var cols0 = L.cols;
    L.cols = function () {
      var c = typeof cols0 === 'function' ? cols0() : cols0.slice(), col = { id: 'administrativo', name: 'Administrativo', dica: 'espelho: tarefas com Jo\u00e3o Sousa ou Iara Santos (continuam tamb\u00e9m na coluna da etapa)' };
      var i = -1; c.forEach(function (x, k) { if (x.id === 'fecCom') i = k; });
      if (i >= 0 && c[i + 1] && c[i + 1].id === 'pendencias') i++;                // depois de Pend\u00eancias
      if (i === -1) c.forEach(function (x, k) { if (i === -1 && x.id === 'cessao') i = k - 1; });
      c.splice(i >= 0 ? i + 1 : c.length - 1, 0, col);
      return c;
    };
    var esp0 = L.espelho;                                           // mant\u00e9m os espelhos que j\u00e1 existiam
    L.espelho = function (it) {
      var out = [];
      if (esp0) { var e0 = esp0(it); (e0 && e0.push ? e0 : [e0]).forEach(function (x) { if (x) out.push(x); }); }
      if (naT32(it)) out.push('compPag');
      if (comAdministrativo(it)) out.push('administrativo');
      return out;
    };
    return L;
  }
  // Diretoria Executiva \u2192 Comercial: mesma esteira + coluna "Propostas enviadas hoje" (todas as do dia)
  function comPropostasHoje(L) {
    var cols1 = L.cols;
    L.nome = 'Comercial (Diretoria Executiva)';
    L.propHoje = true;
    L.cols = function () {
      var c = cols1(), i = -1;
      c.forEach(function (x, k) { if (x.id === 'proposta') i = k; });
      c.splice(i >= 0 ? i + 1 : 0, 0, { id: 'prop_hoje', name: 'Propostas feitas hoje',
        dica: PHOJE.carregando && !PHOJE.em ? 'lendo as tarefas de hoje\u2026' : 'espelho: negocia\u00e7\u00f5es em que a proposta foi feita hoje (Negociar Compra ou nova proposta finalizada) \u00b7 o card mostra onde est\u00e1 agora' });
      return c;
    };
    return L;
  }
  var LAYOUTS_INST = {
    // Acompanhamento de Opera\u00e7\u00f5es (177): tem render proprio (renderOperacoes), entra aqui so para
    // o seletor e as checagens de layout nao verem um layout desconhecido.
    operacoes: { nome: 'Acompanhamento de Opera\u00e7\u00f5es', proprio: true, cols: function () { return []; }, place: function () { return 'outros'; } },
    executivo: layoutExecutivo(),
    comercial: comColunaAdministrativo(layoutEsteiraInst('comercial')),
    comercialExec: comPropostasHoje(comColunaAdministrativo(layoutEsteiraInst('comercial'))),
    juridico: layoutEsteiraInst('juridico'),
    triagem: layoutEsteiraInst('triagem'),
    diretor: {
      nome: 'Vis\u00e3o do diretor comercial (status por vendedor)',
      esteira: 'comercial',
      cols: function () {
        return ST_COM.map(function (s) {
          return { id: 'st_' + s[0], name: s[1], dica: s[2], ok: s[0] === 'pago' || s[0] === 'aceita',
                   alert: ['recusada', 'recusou', 'fora'].indexOf(s[0]) !== -1, encerrada: ['pago', 'recusada', 'recusou', 'fora'].indexOf(s[0]) !== -1 };
        }).reduce(function (a, c) {
          a.push(c);
          if (c.id === 'st_aceita') a.push({ id: 'st_admin', name: 'Administrativo', dica: 'espelho: tarefas com Jo\u00e3o Sousa ou Iara Santos (continuam tamb\u00e9m no status)' });
          return a;
        }, []).concat([{ id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]);
      },
      place: function (it) { var st = statusComercial(it); return st ? 'st_' + st : 'outros'; },
      espelho: function (it) { return comAdministrativo(it) && statusComercial(it) ? 'st_admin' : ''; }
    },
    financeiro: {
      nome: 'Controladoria \u00b7 fechados e pagos no dia',
      esteira: 'juridico',
      cols: function () {
        return [
          { id: 'fin_auditar', name: 'Auditar pagamento (T31)', dica: 'compra finalizada, aguardando a auditoria do financeiro' },
          { id: 'fin_problema', name: 'Problema no pagamento', dica: 'voltou da auditoria (T31) com problema', alert: true },
          { id: 'fin_ok', name: 'Pagamento confirmado', dica: 'passou da auditoria (T31, confirmado), compra finalizada no per\u00edodo', ok: true, encerrada: true },
          { id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }
        ];
      },
      place: function (it) {
        if (it.tipo !== 'filho') return 'outros';
        var nmF = nomeTarefa(it.atividade);
        if (semCompraFin(it)) return 'fin_problema';                 // paga no Zeev, sem compra no financeiro
        if (it.ativo && /auditar pagamento/.test(nmF)) return 'fin_auditar';
        var t = FIN.t28 && FIN.t28[it.num];
        if (!t) return 'outros';
        var antes = it.ativo && it.stage !== 'pos' || (it.ativo && /finalizacao da compra/.test(nmF));   // voltou para antes da auditoria
        if (antes) return 'fin_problema';
        if (!t.aberta && (!it.ativo ? !perdida(it) : it.stage === 'pos')) {
          var P = finPeriodo(), d = t.chegada;
          return d && d >= P.de && d < new Date(P.ate.getTime() + DIA) ? 'fin_ok' : 'outros';
        }
        return 'outros';
      }
    },
    inatividade: layoutPorMes('Inatividade (PPP de meses anteriores)', 'ppp'),
    relnovos: layoutPorMes('Relacionamento Novos (PPF de meses anteriores)', 'ppf'),
    fundo1: layoutFundo('I'),
    fundo2: layoutFundo('II'),
    relrd: {
      nome: 'Pipeline Relacionamento RD',
      esteira: 'relrd',
      cols: function () { return RELRD.cols.concat([{ id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]); },
      place: function (it) { return it.tipo === 'relacionamento' ? 'rel_' + slug(classeRel(it)) : 'outros'; }
    },
    rejeitados: {
      nome: 'Rejeitados (por motivo)',
      esteira: 'rejeitados',
      cols: function () {
        return REJ.cols.concat([{ id: 'outros', name: 'Outras \u00e1reas', opcional: true, outras: true }]);
      },
      place: function (it) {
        if (it.ativo || it.tipo === 'filho' || !rejeitadoTriagem(it)) return 'outros';
        return slug(motivoRejeicao(it));
      }
    },
    status: {
      nome: 'Por status',
      cols: function () {
        return [
          { id: 'fila', name: 'Na fila', dica: 'Ningu\u00e9m assumiu ainda' },
          { id: 'andamento', name: 'Em andamento' },
          { id: 'atrasadas', name: 'Atrasadas', alert: true },
          { id: 'encerradas', name: 'Encerradas', ok: true }
        ];
      },
      place: function (it) {
        if (!it.ativo) return 'encerradas';
        if (it.late) return 'atrasadas';
        return it.fila ? 'fila' : 'andamento';
      }
    }
  };

  function abrirInstancia(it) {
    if (it.tr && document.contains(it.tr)) {
      var alvo = it.tr.querySelector('a[href]') || it.tr.querySelector(CFG.inst.acao) || it.tr;
      alvo.click();
    } else if (it.href) {
      location.assign(it.href);
    }
  }

  // \u2550\u2550\u2550 LISTA COMPLETA (todas as p\u00e1ginas da consulta atual) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var LC = { url: '', base: '', completo: null, carregando: false, cancelar: false, prog: '', erro: '' };
  // URLs das consultas feitas pelo PR\u00d3PRIO Kanban: n\u00e3o podem ser lidas como "o Zeev trocou o filtro"
  var NOSSAS = {}, nNossas = 0;
  function nossa(href) { if (++nNossas > 4000) { NOSSAS = {}; nNossas = 1; } NOSSAS[href] = 1; return href; }
  function ehNossa(href) { return !!NOSSAS[href]; }
  function baseDe(u) {
    try { var x = new URL(u, location.origin); x.searchParams.delete('pagenumber'); x.searchParams.delete('recordsperpage'); return x.href; }
    catch (e) { return ''; }
  }
  // \u2500\u2500 Busca no pr\u00f3prio Zeev: usa a Palavra-chave da lista (mesma permiss\u00e3o da pessoa),
  //    para achar leads que ainda n\u00e3o foram carregados ou que est\u00e3o fora do recorte.
  var LB = { q: '', itens: [], carregando: false, erro: '', urls: {} }, tBusca;
  function buscarNoZeev(q) {
    clearTimeout(tBusca);
    if (!q || q.length < 3 || !LC.url) { LB.q = ''; LB.itens = []; LB.carregando = false; return; }
    tBusca = setTimeout(function () {
      var u = new URL(LC.url);
      u.searchParams.set('pagenumber', '1');
      u.searchParams.set('recordsperpage', '100');
      u.searchParams.set('keyword', q);
      LB.urls[u.href] = 1;
      LB.q = q; LB.carregando = true; LB.erro = '';
      renderInst();
      getJson(nossa(u.href)).then(function (j) {
        if (LB.q !== q) return;
        LB.itens = (((j && j.success) || {}).itens || []).map(function (x) { var it = daApi(x); it._busca = true; return it; });
      }).catch(function (e) {
        if (LB.q === q) { LB.itens = []; LB.erro = (e && e.message) || 'erro'; }
      }).then(function () {
        if (LB.q === q) { LB.carregando = false; renderInst(); }
      });
    }, 500);
  }
  // \u2500\u2500 "Comigo": solicita\u00e7\u00f5es em que a pessoa tem tarefa aberta agora (lista de tarefas dela)
  var MEU = { nums: null, em: null, carregando: false, erro: '' };
  function carregarMinhas() {
    if (MEU.carregando) return;
    MEU.carregando = true; MEU.erro = '';
    var nums = {}, p = 1;
    function prox() {
      return getJson('/api/internal/bpms/1.0/assignments?sortfield=dt&sortdirection=ASC&pageNumber=' + p + '&recordsPerPage=500')
        .then(function (j) {
          var sx = j && j.success, lote = (sx && sx.itens) || [];
          lote.forEach(function (x) { var n = digits(x.cfe); if (n) nums[n] = 1; });
          if (sx && sx.hasmoreitens && lote.length && p < 20) { p++; return prox(); }
        });
    }
    prox().then(function () { MEU.nums = nums; MEU.em = new Date(); })
      .catch(function (e) { MEU.erro = (e && e.message) || 'erro'; })
      .then(function () { MEU.carregando = false; renderInst(); });
  }

  // \u2550\u2550\u2550 FILTRO FIXO (por navegador) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // O Zeev volta para a lista padr\u00e3o a cada login. "Fixar filtro" guarda os filtros da lista atual neste
  // navegador: quando o Zeev abrir a lista padr\u00e3o, o Kanban usa o filtro fixo. Se a pessoa aplicar outro
  // filtro no Zeev, o Kanban segue esse outro (e oferece fix\u00e1-lo).
  var CHAVE_FIXO = 'lcbkFiltroFixo:' + location.pathname;
  var PARAMS_PAGINA = ['pagenumber', 'recordsperpage'];
  function filtroFixo() { try { return JSON.parse(localStorage.getItem(CHAVE_FIXO) || 'null'); } catch (e) { return null; } }
  function ehListaPadrao(x) {
    var tem = false;
    x.searchParams.forEach(function (v, k) { if (['pagenumber', 'recordsperpage', 'reporttype', 'taskstatus'].indexOf(lower(k)) === -1) tem = true; });
    return !tem;
  }
  function aplicarFixo(x) {
    var fx = filtroFixo();
    if (!fx || !fx.q || !ehListaPadrao(x)) return x;
    var y = new URL(x.pathname + '?' + fx.q, location.origin);
    y.searchParams.set('pagenumber', x.searchParams.get('pagenumber') || '1');
    y.searchParams.set('recordsperpage', x.searchParams.get('recordsperpage') || '60');
    return y;
  }
  function fixarFiltroAtual() {
    if (!LC.url) return;
    var u = new URL(LC.url);
    PARAMS_PAGINA.forEach(function (k) { u.searchParams.delete(k); });
    u.searchParams.delete('keyword');
    localStorage.setItem(CHAVE_FIXO, JSON.stringify({ q: u.searchParams.toString(), em: new Date().toISOString() }));
  }
  function usandoFixo() {
    var fx = filtroFixo();
    if (!fx || !LC.base) return false;
    var a = new URL(LC.base), b = new URL(location.origin + new URL(LC.base).pathname + '?' + fx.q);
    return baseDe(a.href) === baseDe(b.href);
  }
  // fluxos da lista (codFlowsOrServices): permite ler valores/motivos de qualquer vers\u00e3o de fluxo (v1, v2\u2026)
  function fluxosDaBase() {
    if (!LC.base) return [];
    var out = [], vistos = {};
    new URL(LC.base).searchParams.getAll('codFlowsOrServices').forEach(function (v) {
      String(v).split(/[,|]/).forEach(function (p) {
        var m = p.match(/^(\d+);([0-9a-f-]+)/i);
        if (m && !vistos[m[1]]) { vistos[m[1]] = 1; out.push([m[1], m[2], 'lista']); }
      });
    });
    return out;
  }
  function fluxosNegociacao() {
    var naoNeg = CFG.producao.fluxos.filter(function (f) { return f[2] !== 'filho'; }).map(function (f) { return f[0]; });
    var daLista = fluxosDaBase().filter(function (f) { return naoNeg.indexOf(f[0]) === -1; });
    if (daLista.length) { try { ls('lcbkFluxosNeg', JSON.stringify(daLista)); } catch (e) { /* ignora */ } }
    return daLista.length ? daLista : CFG.producao.fluxos.filter(function (f) { return f[2] === 'filho'; });
  }

  function registrarUrl(u) {
    try {
      var x = new URL(u, location.origin);
      if (x.origin !== location.origin || !CFG.lista.padrao.test(x.pathname + x.search)) return;
      if (LB.urls[x.href] || ehNossa(x.href)) return;        // consultas do pr\u00f3prio Kanban
      x = aplicarFixo(x);                                    // lista padr\u00e3o do Zeev + filtro fixo = filtro fixo
      var b = baseDe(x.href);
      if (LC.carregando && b === LC.base) return;            // s\u00e3o as nossas pr\u00f3prias consultas
      if (LC.carregando) LC.cancelar = true;                  // filtro mudou no meio da carga: para a antiga
      LC.url = x.href;
      if (b !== LC.base) { LC.reinicios = 0; LC.erro = ''; }    // lista nova: zera erros da anterior
      if (LC.completo && LC.completo.base !== b) { LC.completo = null; LC.erro = ''; }  // filtro mudou
      if (!LC.completo && !LC.carregando) setTimeout(function () { restaurarCache(b); }, 0);
      else if (LC.completo && !LC.carregando && velho(LC.completo)) setTimeout(carregarTudo, 300);
      LC.base = b;
      try { var rtB = new URL(b).searchParams.get('reportType'); if (rtB) ls('lcbkReportType', rtB); } catch (e) { /* ignora */ }
      agendarAuto();
      if (uiI.board) { clearTimeout(timerI); timerI = setTimeout(renderInst, 150); }
    } catch (e) { /* ignora */ }
  }
  function textoDeHtml(h) {
    if (h == null) return '';
    if (!/[<&]/.test(String(h))) return clean(h);
    return clean(new DOMParser().parseFromString(String(h), 'text/html').body.textContent);
  }
  // Converte um item da API no mesmo formato dos cards. Do resumo, s\u00f3 o NOME \u00e9 aproveitado.
  function daApi(x) {
    var now = new Date();
    var processo = semDoc(textoDeHtml(x.serviceorflowname));
    var nome = '';
    var raizRes = htmlParaRaiz(x.resume);
    if (raizRes) nome = nomeDaCelula(raizRes);
    var infoApi = infoResumo(raizRes);
    var atividade = semDoc(textoDeHtml(x.tasktitle));
    var status = textoDeHtml(x.status);
    var ativo = !status || /andamento/i.test(status);
    var prazoTxt = clean([textoDeHtml(x.taskexpires), textoDeHtml(x.taskhrexpires)].filter(Boolean).join(' '));
    var due = parsePrazoTexto(prazoTxt);
    var rawCnt = String(x.taskcountresponsible || '');
    var cnt = parseInt(rawCnt.replace(/\D/g, ''), 10) || 0;
    var respTxt = textoDeHtml(x.taskresponsible);
    var fila = ativo && (/\+/.test(rawCnt) ? cnt > 0 : cnt > 1 || /,\s*\+\d+\s*$/.test(respTxt));
    var maisTxt = (respTxt.match(/,\s*\+(\d+)\s*$/) || [0, 0])[1] * 1;
    var mais = fila ? (maisTxt || (/\+/.test(rawCnt) ? cnt : Math.max(cnt - 1, 0))) : 0;
    var late = ativo && (/danger/i.test(String(x.taskslaclass || '')) || !!(due && due.date && due.date < now));
    var tipo = tipoDe(processo);
    var cl = classificar(tipo, atividade);
    return {
      kind: 'inst', tr: null, href: x.link ? sameOrigin(x.link) : null,
      num: digits(x.c), numero: '#' + digits(x.c),
      titulo: semDoc(nome || processo) || 'Solicita\u00e7\u00e3o',
      processo: nome ? processo : '',
      atividade: ativo ? atividade : '',
      quem: ativo ? semDoc(respTxt.replace(/,\s*\+\d+\s*$/, '')) : '',
      fila: fila, mais: mais, prazoTxt: ativo ? prazoTxt : '', due: due, late: late, info: infoApi,
      today: !late && !!(due && due.date && due.date.toDateString() === now.toDateString()),
      ativo: ativo, status: status, resultado: textoDeHtml(x.flowresult),
      fimEm: toDate(textoDeHtml(x.enddate)), inicioEm: toDate(textoDeHtml(x.startdate)),
      tipo: tipo, stage: cl.etapa, area: cl.area
    };
  }
  // \u2550\u2550\u2550 FILTRO DE PER\u00cdODO \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Aplicado na CONSULTA ao Zeev (n\u00e3o na tela): carrega s\u00f3 o per\u00edodo escolhido, por isso \u00e9 r\u00e1pido.
  //  "Abertas em" = data da solicita\u00e7\u00e3o; "Encerradas em" = data de conclus\u00e3o (s\u00f3 encerradas).
  var PERIODOS = [
    ['', 'Per\u00edodo: tudo'],
    ['a-hoje', 'Abertas hoje'], ['a-ontem', 'Abertas ontem'], ['a-7', 'Abertas nos \u00faltimos 7 dias'],
    ['a-mes', 'Abertas neste m\u00eas'], ['a-mesant', 'Abertas no m\u00eas anterior'], ['a-90', 'Abertas nos \u00faltimos 90 dias'],
    ['e-hoje', 'Encerradas hoje'], ['e-ontem', 'Encerradas ontem'], ['e-7', 'Encerradas nos \u00faltimos 7 dias'],
    ['e-mes', 'Encerradas neste m\u00eas'], ['e-mesant', 'Encerradas no m\u00eas anterior']
  ];
  // Inatividade e Relacionamento Novos olham todos os meses: ignoram o filtro de per\u00edodo
  function periodoEfetivo() {
    var lay = layoutInstAtivo();
    return lay === 'inatividade' || lay === 'relnovos' || lay === 'financeiro' || /^fundo/.test(lay) ? '' : (stInst.periodo || '');   // fundos: todos os per\u00edodos   // financeiro: o per\u00edodo \u00e9 o da pr\u00f3pria vis\u00e3o
  }
  function nomePeriodo(k) { for (var i = 0; i < PERIODOS.length; i++) if (PERIODOS[i][0] === k) return PERIODOS[i][1]; return ''; }
  function intervaloPeriodo(k) {
    if (!k) return null;
    var h = new Date(); h.setHours(0, 0, 0, 0);
    var dia = function (n) { return new Date(h.getTime() + n * DIA); };
    var p = k.split('-'), ini = h, fim = h;
    if (p[1] === 'ontem') { ini = fim = dia(-1); }
    else if (p[1] === '7') { ini = dia(-6); }
    else if (p[1] === '90') { ini = dia(-89); }
    else if (p[1] === 'mes') { ini = new Date(h.getFullYear(), h.getMonth(), 1); }
    else if (p[1] === 'mesant') { ini = new Date(h.getFullYear(), h.getMonth() - 1, 1); fim = new Date(h.getFullYear(), h.getMonth(), 0); }
    return { tipo: p[0], ini: ini, fim: fim };
  }
  function aplicarPeriodo(u, k) {
    var r = intervaloPeriodo(k);
    if (!r) return true;
    if (r.tipo === 'a') {
      u.searchParams.set('startBegin', ddmmaaaa(r.ini)); u.searchParams.set('startEnd', ddmmaaaa(r.fim));
    } else {
      if (u.searchParams.get('flowStatus') === 'S') return false;          // fonte "em andamento" n\u00e3o tem encerradas
      u.searchParams.set('flowStatus', 'N');
      u.searchParams.set('endBegin', ddmmaaaa(r.ini)); u.searchParams.set('endEnd', ddmmaaaa(r.fim));
    }
    return true;
  }

  // \u2550\u2550\u2550 MODO FUNIL \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Esteira comercial ou jur\u00eddica numa lista grande SEM filtro de fluxo: em vez da lista inteira,
  // o Kanban busca no Zeev s\u00f3 o que a esteira usa (mesma permiss\u00e3o e mesmos filtros da p\u00e1gina):
  //  jur\u00eddica = negocia\u00e7\u00f5es (Filhos), todas as situa\u00e7\u00f5es;
  //  comercial = Filhos + Pai, Carteira e Relacionamento EM ANDAMENTO (para o PPP).
  function modoNecessario() {
    if (LC.completo && LC.completo.daCopia && !totalZeev()) return LC.completo.funil || '';   // p\u00e1gina ainda sem total
    var lay = layoutInstAtivo();
    if (lay === 'financeiro' && LC.url) return finModo() === 'kanban' ? 'fin' : 'nada';   // financeiro: lista m\u00ednima
    if (lay === 'operacoes') return 'nada';                                                // opera\u00e7\u00f5es: carga pr\u00f3pria do 177
    if (lay === 'relrd' && LC.url) return 'rel';
    if (/^fundo/.test(lay) && LC.url) return 'juridico';                                   // fundos: s\u00f3 as negocia\u00e7\u00f5es                                           // s\u00f3 o fluxo Relacionamento
    if (lay === 'diretor' || lay === 'comercialExec') lay = 'comercial';   // usa o mesmo funil da esteira comercial
    if ((lay !== 'comercial' && lay !== 'juridico' && lay !== 'inatividade' && lay !== 'relnovos') || !LC.url) return '';
    if (new URL(LC.url).searchParams.get('codFlowsOrServices')) return '';
    if (lay === 'inatividade' || lay === 'relnovos') {                 // s\u00f3 o Pai em andamento
      var t0 = totalZeev();
      return t0 && t0 > CFG.lista.funilAcima ? 'pai' : '';
    }
    if (periodoEfetivo()) return lay;
    var t = totalZeev();
    return t && t > CFG.lista.funilAcima ? lay : '';
  }
  function serve(tem, precisa) {                               // a carga 'tem' atende a esteira 'precisa'?
    if (precisa === 'nada') return true;                        // planilha/relat\u00f3rio do financeiro: n\u00e3o usa a lista
    if (precisa === 'fin') return !tem || tem === 'fin' || tem === 'juridico' || tem === 'comercial';
    if (!precisa) return !tem;
    return !tem || tem === precisa || ((precisa === 'juridico' || precisa === 'pai') && tem === 'comercial');
  }
  // valores e motivos s\u00f3 depois da lista: o Zeev atende uma consulta por vez por sess\u00e3o
  function listaPronta() { return !LC.carregando && (completoServe() || !!LC.erro); }
  function completoServe() {
    return !!(LC.completo && LC.completo.base === LC.base && (LC.completo.periodo || '') === periodoEfetivo() &&
      serve(LC.completo.funil || '', modoNecessario()));
  }
  function fontesFunil(modo, u0) {
    var F = CFG.producao.fluxos, fontes = [];
    if (modo === 'nada') return [];
    if (modo === 'rel') {
      return F.filter(function (f) { return f[2] === 'relacionamento'; }).map(function (f) {
        var u = new URL(u0.href);
        u.searchParams.set('codFlowsOrServices', f[0] + ';' + f[1] + ';0;0');
        return u.href;
      });
    }
    if (modo === 'fin') {                                       // negocia\u00e7\u00f5es em andamento (para o Kanban da T28)
      return fluxosNegociacao().map(function (f) {
        var u = new URL(u0.href);
        u.searchParams.set('codFlowsOrServices', f[0] + ';' + f[1] + ';0;0');
        u.searchParams.set('flowStatus', 'S');
        return u.href;
      });
    }
    F.forEach(function (f) {
      var papel = f[2], status = null;
      if (modo === 'pai') {                                   // Inatividade / Relacionamento Novos
        if (papel !== 'pai' && papel !== 'carteira') return;
        status = 'S';
      } else if (papel !== 'filho') {
        if (modo !== 'comercial') return;
        status = 'S';                                         // Pai/Carteira/Relacionamento: s\u00f3 em andamento
      }
      var u = new URL(u0.href);
      u.searchParams.set('codFlowsOrServices', f[0] + ';' + f[1] + ';0;0');
      if (status && !u.searchParams.get('flowStatus')) u.searchParams.set('flowStatus', status);
      fontes.push(u.href);
    });
    return fontes;
  }
  function contar(href) {
    var u = new URL(href);
    u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/count');
    u.searchParams.delete('pagenumber'); u.searchParams.delete('recordsperpage');
    return getJson(nossa(u.href)).then(function (j) { return (j && j.success && +j.success.count) || 0; })
      .catch(function () { return 0; });
  }

  function carregarTudo(tent) {
    if (LC.carregando || !LC.url) return;
    if (!totalZeev() && (tent || 0) < 20) { setTimeout(function () { carregarTudo((tent || 0) + 1); }, 500); return; }
    var modo = modoNecessario();
    if (modo || periodoEfetivo() || usandoFixo()) return carregarFunil(modo);
    var u0 = new URL(LC.url);
    var base = baseDe(u0.href);
    var total = totalZeev();
    var rpp = CFG.lista.tamanhoPagina, itens = [], vistos = {};
    LC.carregando = true; LC.cancelar = false; LC.erro = ''; LC.base = base; LC.parcial = itens;
    var acabou = false;
    function fim(msg) {
      if (acabou) return;
      acabou = true;
      LC.carregando = false; LC.prog = ''; LC.parcial = null;
      if (LC.cancelar) setTimeout(agendarAuto, 50);          // come\u00e7a a carga da lista nova
      if (msg) { LC.erro = msg; LC.completo = null; }
      else if (!LC.cancelar) {
        LC.reinicios = 0;
        LC.completo = { base: base, itens: itens, em: new Date(), total: total,
                        limitado: !!(total && total > itens.length && itens.length >= CFG.lista.maxItens) };
        setTimeout(salvarCache, 0);
      }
      renderInst();
    }
    function pagina(p) {
      var u = new URL(u0.href);
      u.searchParams.set('pagenumber', String(p));
      u.searchParams.set('recordsperpage', String(rpp));
      return getJson(nossa(u.href)).then(function (j) {
        var sx = j && j.success, lote = (sx && sx.itens) || [];
        lote.forEach(function (x) {
          var it = daApi(x);
          if (it.num && !vistos[it.num]) { vistos[it.num] = 1; itens.push(it); }
        });
        return { mais: !!(sx && sx.hasmoreitens), n: lote.length };
      });
    }
    var tRender = 0;
    function progresso() {
      LC.prog = 'Carregando ' + fmtN(itens.length) + (total ? ' de ' + fmtN(total) : '') + '\u2026';
      var agora = Date.now();
      if (agora - tRender > 400) { tRender = agora; renderInst(); }
    }
    function mudou() { return LC.cancelar || base !== LC.base || !!modoNecessario(); }
    progresso();
    // 1\u00aa p\u00e1gina: descobre o tamanho real da p\u00e1gina; depois as outras v\u00e3o em paralelo
    pagina(1).then(function (r1) {
      if (mudou()) { LC.cancelar = true; return fim(''); }
      if (!r1.mais || !r1.n) return fim('');
      if (r1.n < rpp) rpp = r1.n;                           // o Zeev limitou o tamanho da p\u00e1gina
      var limite = Math.min(total || CFG.lista.maxItens, CFG.lista.maxItens);
      var ultima = Math.max(2, Math.ceil(limite / rpp));
      var prox = 2, ativos = 0, parar = false;
      function disparar() {
        if (mudou()) { LC.cancelar = true; return fim(''); }
        if (parar && !ativos) return fim('');
        while (!parar && ativos < CFG.lista.paralelo && prox <= ultima) {
          (function (p) {
            ativos++;
            pagina(p).then(function (r) {
              ativos--;
              if (acabou) return;                                   // carga j\u00e1 encerrada: descarta
              if (mudou()) { LC.cancelar = true; return fim(''); }   // filtro mudou: troca em sil\u00eancio
              if (!r.n || !r.mais) { if (p >= ultima || !r.n) parar = true; }
              var tAgora = totalZeev();
              if (tAgora && itens.length > tAgora + rpp) {          // est\u00e1 lendo outra lista
                LC.reinicios = (LC.reinicios || 0) + 1;
                if (LC.reinicios > 2) return fim('a lista mudou durante a carga; clique em Atualizar');
                LC.cancelar = true; return fim('');
              }
              if (itens.length >= CFG.lista.maxItens) parar = true;
              progresso();
              disparar();
            }).catch(function (e) { ativos--; if (acabou) return; parar = true; fim('n\u00e3o foi poss\u00edvel carregar a lista completa (' + (e && e.message) + ')'); });
          })(prox++);
        }
        if (prox > ultima && !ativos) {
          // o total da p\u00e1gina pode estar desatualizado: se a \u00faltima ainda tinha mais, continua uma a uma
          parar = true;
          return fim('');
        }
      }
      disparar();
    }).catch(function (e) { fim('n\u00e3o foi poss\u00edvel carregar a lista completa (' + (e && e.message) + ')'); });
  }
  function carregarFunil(modo) {
    var u0 = new URL(LC.url), base = baseDe(u0.href), per = periodoEfetivo();
    var fontes = (modo ? fontesFunil(modo, u0) : [u0.href]).map(function (h) {
      var u = new URL(h); return aplicarPeriodo(u, per) ? u.href : null;
    }).filter(Boolean);
    var itens = [], vistos = {}, acabou = false, total = 0;
    LC.carregando = true; LC.cancelar = false; LC.erro = ''; LC.base = base; LC.parcial = itens;
    var tRender = 0;
    function progresso() {
      LC.prog = 'Carregando ' + (modo ? (modo === 'pai' ? 'os leads em andamento' : modo === 'rel' ? 'o Relacionamento' : modo === 'fin' ? 'as negocia\u00e7\u00f5es em andamento' : 'o funil ' + (modo === 'comercial' ? 'comercial' : 'jur\u00eddico')) : '') +
        (per ? ' (' + nomePeriodo(per).toLowerCase() + ')' : '') + ': ' + fmtN(itens.length) + (total ? ' de ' + fmtN(total) : '') + '\u2026';
      if (Date.now() - tRender > 400) { tRender = Date.now(); renderInst(); }
    }
    function mudou() { return LC.cancelar || base !== LC.base || per !== periodoEfetivo() || !serve(modo, modoNecessario()); }
    function fim(msg) {
      if (acabou) return;
      acabou = true;
      LC.carregando = false; LC.prog = ''; LC.parcial = null;
      var trocou = LC.cancelar || base !== LC.base || per !== periodoEfetivo() || !serve(modo, modoNecessario());
      if (msg) { LC.erro = msg; LC.completo = null; }
      else if (!trocou) {
        LC.completo = { base: base, itens: itens, em: new Date(), total: itens.length, funil: modo, periodo: per };
        if (modo !== 'nada') setTimeout(salvarCache, 0);           // a lista vazia do financeiro n\u00e3o substitui a c\u00f3pia salva
      }
      if (trocou) setTimeout(agendarAuto, 50);
      renderInst();
    }
    function pagina(href, p, rpp) {
      var u = new URL(href);
      u.searchParams.set('pagenumber', String(p));
      u.searchParams.set('recordsperpage', String(rpp));
      return getJson(nossa(u.href)).then(function (j) {
        var sx = j && j.success, lote = (sx && sx.itens) || [];
        lote.forEach(function (x) {
          var it = daApi(x);
          if (it.num && !vistos[it.num]) { vistos[it.num] = 1; itens.push(it); }
        });
        return lote.length;
      });
    }
    function lerFonte(href) {
      return contar(href).then(function (n) {
        total += n;
        var rpp = CFG.lista.tamanhoPagina;
        if (!n) return pagina(href, 1, rpp);                  // sem contagem: s\u00f3 a 1\u00aa p\u00e1gina
        var paginas = Math.ceil(n / rpp), prox = 1, ativos = 0;
        return new Promise(function (ok, erro) {
          function disparar() {
            if (acabou || mudou()) return ok();
            if (prox > paginas && !ativos) return ok();
            while (ativos < CFG.lista.paralelo && prox <= paginas) {
              ativos++;
              pagina(href, prox++, rpp).then(function () { ativos--; progresso(); disparar(); }, function (e) { ativos--; erro(e); });
            }
          }
          disparar();
        });
      });
    }
    progresso();
    // as fontes do funil v\u00e3o em paralelo (antes era uma depois da outra: era o que mais demorava)
    Promise.all(fontes.map(function (h) { return lerFonte(h); }))
      .then(function () { if (!acabou) { if (mudou()) LC.cancelar = true; fim(''); } },
            function (e) { fim('n\u00e3o foi poss\u00edvel carregar o funil (' + (e && e.message) + ')'); });
  }

  var tAuto;
  function agendarAuto() {
    clearTimeout(tAuto);
    tAuto = setTimeout(function () {
      var total = totalZeev();
      if (!completoServe() && !LC.carregando && !LC.erro && LC.url && total && total <= CFG.lista.autoAte) carregarTudo();
    }, 1200);                                                // espera o Zeev aplicar o filtro salvo
  }
  // \u2500\u2500 atualiza\u00e7\u00e3o autom\u00e1tica: rel\u00ea a lista completa em segundo plano quando ela fica velha.
  // Os cards antigos continuam na tela at\u00e9 a nova leitura terminar (troca sem piscar).
  function velho(completo) {
    if (!completo) return false;
    var min = completo.itens.length > CFG.lista.grande ? CFG.lista.atualizarMinGrande : CFG.lista.atualizarMin;
    return Date.now() - completo.em.getTime() > min * 60000;
  }
  function vigiarAtualizacao() {
    var checar = function () {
      if (document.visibilityState !== 'visible') return;
      if (MODO === 'tarefas') {
        if (!LT.carregando && LT.completo && LT.completo.base === LT.base && velho(LT.completo)) { buscarContagem(); carregarTarefas(); }
      } else if (!LC.carregando && completoServe() && velho(LC.completo)) {
        carregarTudo();
      }
    };
    setInterval(checar, 30000);
    document.addEventListener('visibilitychange', checar);
    return checar;
  }

  // \u2550\u2550\u2550 C\u00d3PIA LOCAL DA LISTA (abre na hora ao voltar para a tela) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // A lista carregada \u00e9 guardada no IndexedDB do navegador CRIPTOGRAFADA (AES-GCM 256). A chave
  // fica no localStorage deste navegador: a c\u00f3pia abre na hora em qualquer aba e ao reabrir o Zeev,
  // e expira em CFG.lista.cacheHoras (registros vencidos s\u00e3o ignorados e substitu\u00eddos). Sem WebCrypto/IndexedDB, simplesmente n\u00e3o usa c\u00f3pia.
  var CACHE = { db: null, chave: null, ok: !!(window.crypto && crypto.subtle && window.indexedDB) };
  function b64(buf) { var s2 = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s2 += String.fromCharCode(a[i]); return btoa(s2); }
  function deB64(t) { return Uint8Array.from(atob(t), function (c) { return c.charCodeAt(0); }); }
  function abrirCache() {
    if (!CACHE.ok) return Promise.reject(new Error('sem suporte'));
    if (CACHE.pronto) return CACHE.pronto;
    // chave no localStorage: a c\u00f3pia vale entre abas e ao reabrir o Zeev (at\u00e9 CFG.lista.cacheHoras)
    try { if (!localStorage.getItem('lcbkCk') && sessionStorage.getItem('lcbkCk')) localStorage.setItem('lcbkCk', sessionStorage.getItem('lcbkCk')); } catch (e) { /* ignora */ }
    var novaAba = !localStorage.getItem('lcbkCk');
    CACHE.pronto = new Promise(function (ok, erro) {
      var req = indexedDB.open('lcbkCache', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('listas', { keyPath: 'k' }); };
      req.onerror = function () { erro(req.error); };
      req.onsuccess = function () { ok(req.result); };
    }).then(function (db) {
      CACHE.db = db;
      if (novaAba) {                                          // chave nova: o que havia n\u00e3o serve mais
        return new Promise(function (ok) {
          var tx = db.transaction('listas', 'readwrite'); tx.objectStore('listas').clear();
          tx.oncomplete = ok; tx.onerror = ok;
        }).then(function () {
          return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        }).then(function (k) {
          CACHE.chave = k;
          return crypto.subtle.exportKey('raw', k).then(function (raw) { localStorage.setItem('lcbkCk', b64(raw)); return db; });
        });
      }
      return crypto.subtle.importKey('raw', deB64(localStorage.getItem('lcbkCk')), 'AES-GCM', false, ['encrypt', 'decrypt'])
        .then(function (k) { CACHE.chave = k; return db; });
    });
    return CACHE.pronto;
  }
  function idCache(base) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(base)).then(function (h) { return b64(h); });
  }
  function salvarCache() {
    if (!CACHE.ok || !LC.completo) return;
    var base = LC.completo.base, chaveC = base + '|' + (LC.completo.funil || '') + (LC.completo.periodo ? '|' + LC.completo.periodo : '');
    try { localStorage.setItem('lcbkUlt:' + location.pathname, JSON.stringify({ base: base, funil: LC.completo.funil || '' })); } catch (e) { /* ignora */ }
    var pacote = {
      itens: LC.completo.itens.map(function (it) { var c = {}; for (var k in it) if (k !== 'tr') c[k] = it[k]; return c; }),
      funil: LC.completo.funil || '',
      em: LC.completo.em, total: LC.completo.total,
      form: FORM.base === base ? { porSol: FORM.porSol, em: FORM.em, v: FORM_VERSAO, tent: TEM_TENTATIVAS } : null,
      perda: PERDA.porSol ? { porSol: PERDA.porSol, em: PERDA.em } : null
    };
    abrirCache().then(function (db) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return Promise.all([idCache(chaveC), crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, CACHE.chave,
        new TextEncoder().encode(JSON.stringify(pacote)))]).then(function (r) {
        var tx = db.transaction('listas', 'readwrite');
        tx.objectStore('listas').put({ k: r[0], iv: iv, dados: r[1], em: Date.now() });
      });
    }).catch(function () { /* sem c\u00f3pia local: segue normal */ });
  }
  var RE_DATA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
  function restaurarCache(base, funilSalvo) {
    if (!CACHE.ok || CACHE.restaurando === base) return;
    CACHE.restaurando = base;
    var precisa = funilSalvo != null ? funilSalvo : modoNecessario();
    var chaves = precisa === 'juridico' ? ['juridico', 'comercial'] : precisa === 'pai' ? ['pai', 'comercial'] : [precisa];
    abrirCache().then(function (db) {
      var tentar = function (ix) {
        if (ix >= chaves.length) return Promise.resolve(null);
        return lerReg(db, base + '|' + chaves[ix] + (periodoEfetivo() ? '|' + periodoEfetivo() : '')).then(function (r) { return r || tentar(ix + 1); });
      };
      return tentar(0);
    }).then(function (p2) {
      if (!p2 || LC.completo || LC.base !== base) return;
      var agora = new Date();
      p2.itens.forEach(function (it) { if (it.ativo && it.due && it.due.date) it.late = it.due.date < agora; });
      LC.completo = { base: base, itens: p2.itens, em: new Date(p2.em), total: p2.total, daCopia: true, funil: p2.funil || '', periodo: periodoEfetivo() };
      if (p2.form && !FORM.em && p2.form.v === FORM_VERSAO) { FORM.porSol = p2.form.porSol; FORM.em = new Date(p2.form.em); FORM.base = base; if (p2.form.tent) TEM_TENTATIVAS = true; }
      if (p2.perda && !PERDA.porSol) { PERDA.porSol = p2.perda.porSol; PERDA.em = new Date(p2.perda.em); }
      renderInst();
      setTimeout(function () { if (!LC.carregando) carregarTudo(); }, 300);   // atualiza em segundo plano
    }).catch(function () { /* c\u00f3pia ileg\u00edvel ou ausente: carga normal */ })
      .then(function () { if (CACHE.restaurando === base) CACHE.restaurando = null; });
  }
  function lerReg(db, chave) {
    return idCache(chave).then(function (id) {
      return new Promise(function (ok) {
        var req = db.transaction('listas').objectStore('listas').get(id);
        req.onsuccess = function () { ok(req.result); }; req.onerror = function () { ok(null); };
      });
    }).then(function (reg) {
      if (!reg || Date.now() - reg.em > CFG.lista.cacheHoras * 3600000) return null;
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: reg.iv }, CACHE.chave, reg.dados).then(function (buf) {
        return JSON.parse(new TextDecoder().decode(buf), function (k, v) { return typeof v === 'string' && RE_DATA_ISO.test(v) ? new Date(v) : v; });
      });
    });
  }
  function restaurarCacheAntigo(base) {
    abrirCache().then(function (db) {
      return idCache(base).then(function (id) {
        return new Promise(function (ok) {
          var req = db.transaction('listas').objectStore('listas').get(id);
          req.onsuccess = function () { ok(req.result); }; req.onerror = function () { ok(null); };
        });
      }).then(function (reg) {
        if (!reg || Date.now() - reg.em > CFG.lista.cacheHoras * 3600000) return null;
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: reg.iv }, CACHE.chave, reg.dados).then(function (buf) {
          return JSON.parse(new TextDecoder().decode(buf), function (k, v) { return typeof v === 'string' && RE_DATA_ISO.test(v) ? new Date(v) : v; });
        });
      });
    }).then(function (p2) {
      if (!p2 || LC.completo || LC.base !== base) return;
      var agora = new Date();
      p2.itens.forEach(function (it) {                        // atraso recalculado para agora
        if (it.ativo && it.due && it.due.date) it.late = it.due.date < agora;
      });
      LC.completo = { base: base, itens: p2.itens, em: new Date(p2.em), total: p2.total, daCopia: true };
      if (p2.form && !FORM.em && p2.form.v === FORM_VERSAO) { FORM.porSol = p2.form.porSol; FORM.em = new Date(p2.form.em); FORM.base = base; if (p2.form.tent) TEM_TENTATIVAS = true; }
      if (p2.perda && !PERDA.porSol) { PERDA.porSol = p2.perda.porSol; PERDA.em = new Date(p2.perda.em); }
      renderInst();
      setTimeout(function () { if (!LC.carregando) carregarTudo(); }, 300);   // atualiza em segundo plano
    }).catch(function () { /* c\u00f3pia ileg\u00edvel ou ausente: carga normal */ })
      .then(function () { if (CACHE.restaurando === base) CACHE.restaurando = null; });
  }

  function itensDaLista() {
    if (completoServe()) return LC.completo.itens.slice();
    if (LC.carregando && LC.parcial && LC.parcial.length) return LC.parcial.slice();   // vai preenchendo
    return lerInstancias();
  }

  // "Fila da triagem: Ingrid, Wagner, R\u00e9gis, Gabriel" para filas conhecidas;
  // sen\u00e3o "Fila: <1\u00ba nome> e mais N" (o Zeev n\u00e3o informa os outros nomes).
  // Time de cada processo, pela \u00e1rea da atividade atual. Encerrados n\u00e3o t\u00eam atividade:
  // os do Pai/Relacionamento contam na Triagem; os do Filho, em Comercial e Jur\u00eddico.
  var NOMES_TIME = { triagem: 'Triagem', comercial: 'Comercial', juridico: 'Jur\u00eddico' };
  var AREA_TIME = { triagem: 'triagem', comercial: 'comercial', financeiro: 'comercial',
                    juridico: 'juridico', conselho: 'juridico' };
  function timeDe(it) {
    if (it.ativo) return AREA_TIME[it.area] || (it.tipo !== 'filho' ? 'triagem' : '');
    return it.tipo === 'filho' ? 'filho' : 'triagem';
  }

  // Fila = ningu\u00e9m assumiu. Nunca \u00e9 atribu\u00edda a uma pessoa.
  function rotuloFila(it) {
    var cod = codigoDe(it.atividade);
    for (var i = 0; i < CFG.filas.length; i++) {
      var f = CFG.filas[i];
      if (f[0] === it.tipo && f[1] === cod) return 'Na fila: ' + f[2] + ' (' + f[3].split(',').length + ' pessoas)';
    }
    return 'Na fila: ' + (cod || 'grupo') + (it.mais ? ' (' + (it.mais + 1) + ' pessoas)' : '');
  }
  function membrosFila(it) {
    var cod = codigoDe(it.atividade);
    for (var i = 0; i < CFG.filas.length; i++) {
      var f = CFG.filas[i];
      if (f[0] === it.tipo && f[1] === cod) return f[3];
    }
    return it.quem + (it.mais ? ' e mais ' + it.mais : '');
  }

  // Cabe\u00e7alho do card na Diretoria Jur\u00eddico Anal\u00edtico: tipo do ativo, fundo e prioridade (cores quentes)
  function cabecalhoJur(c, it) {
    var cab = el('div', 'lcbk-jur-cab'), infJ = it.info || {}, fJ = FORM.porSol[it.num] || {};
    var tipoA = infJ.tipo || fJ.tipo || '';
    if (tipoA) cab.appendChild(el('span', 'lcbk-jur-tag is-tipo', /rpv/i.test(tipoA) ? 'RPV' : 'Precat\u00f3rio'));
    var fdJ = it.tipo === 'filho' ? fundoDe(it) : '';
    // "n\u00e3o lido" = o Kanban n\u00e3o conseguiu ler o formul\u00e1rio desta negocia\u00e7\u00e3o (permiss\u00e3o); "n\u00e3o informado" = leu e est\u00e1 vazio
    var semForm = !FORM.porSol[it.num] && !infJ.fundoR;
    var tagF = el('span', 'lcbk-jur-tag is-fundo' + (semForm && !fdJ ? ' is-semform' : ''), fdJ ? 'Fundo ' + fdJ : semForm ? 'Fundo n\u00e3o lido' : 'Fundo n\u00e3o informado');
    if (semForm && !fdJ) tagF.title = 'O formul\u00e1rio desta negocia\u00e7\u00e3o n\u00e3o p\u00f4de ser lido com o seu usu\u00e1rio (permiss\u00e3o do fluxo). Inclua o "Fundo Respons\u00e1vel" no resumo da solicita\u00e7\u00e3o ou ajuste a permiss\u00e3o.';
    cab.appendChild(tagF);
    var prioJ = fJ.prioridade || infJ.prio;
    if (prioJ) {
      var pr = semAcentoMin(prioJ), clsP = /maxim/.test(pr) ? 'is-max' : /complic/.test(pr) ? 'is-compl' : /urgent/.test(pr) ? 'is-urg' : 'is-normal';
      cab.appendChild(el('span', 'lcbk-jur-tag is-prio ' + clsP, prioJ));
      if (clsP !== 'is-normal') c.classList.add('lcbk-prio-' + clsP.slice(3));
    }
    c.appendChild(cab);
  }
  // T22-Validar assinatura: n\u00ba da proposta e tipo de cliente (autor ou advogado), al\u00e9m do fundo
  function extrasT22(c, it) {
    if (it.tipo !== 'filho' || !/validar assinatura/.test(nomeTarefa(it.atividade || it.titulo))) return;
    var f = FORM.porSol[it.num] || {}, inf = it.info || {};
    var nP = f.nProp || (f.props && f.props[0]) || inf.nProp || inf.nPropR || '';
    var t = semAcentoMin(it.processo || ''), cli = /contratual/.test(t) ? 'Advogado (contratual)' : /sucumb/.test(t) ? 'Advogado (sucumbencial)' : /autor/.test(t) ? 'Autor' : '';
    var g = el('dl', 'lcbk-info lcbk-t22');
    g.appendChild(el('dt', null, 'N\u00ba da proposta')); g.appendChild(el('dd', nP ? 'is-valor' : 'is-vazio', nP || (FORM.porSol[it.num] ? 'n\u00e3o informado' : 'n\u00e3o lido')));
    g.appendChild(el('dt', null, 'Tipo de cliente')); g.appendChild(el('dd', cli ? 'is-face' : 'is-vazio', cli || 'n\u00e3o identificado'));
    c.appendChild(g);
  }
  // Tipo de ativo (RPV, Precat\u00f3rio 2027, Pr\u00e9 Precat\u00f3rio\u2026): do formul\u00e1rio ou do resumo
  function categoriaAtivo(it) {
    var f = FORM.porSol[it.num] || {}, t = (it.info && it.info.tipo) || f.tipo || '';
    var n = semAcentoMin(t);
    if (!n) return 'Sem tipo informado';
    if (/rpv/.test(n)) return 'RPV';
    if (/pre[\s-]*precat/.test(n)) return 'Pr\u00e9 Precat\u00f3rio';
    if (/estrat/.test(n)) return 'Estrat\u00e9gico';
    var m = n.match(/20\d{2}/);
    if (/precat/.test(n)) return m ? 'Precat\u00f3rio ' + m[0] : 'Precat\u00f3rio';
    return clean(t);
  }
  function combinaAtivo(it, v) {
    var c = categoriaAtivo(it);
    return v === 'PRC*' ? /^Precat\u00f3rio/.test(c) : c === v;
  }
  function montarFiltroAtivo(lista) {
    if (!uiI.fAtivo) return;
    var cont = {};
    lista.forEach(function (it) { var c = categoriaAtivo(it); cont[c] = (cont[c] || 0) + 1; });
    var ordem = function (c) { return c === 'RPV' ? 0 : c === 'Pr\u00e9 Precat\u00f3rio' ? 1 : /^Precat\u00f3rio/.test(c) ? 2 : c === 'Estrat\u00e9gico' ? 3 : c === 'Sem tipo informado' ? 9 : 5; };
    var cats = Object.keys(cont).sort(function (a, b) { return ordem(a) - ordem(b) || a.localeCompare(b); });
    var nPrc = cats.filter(function (c) { return /^Precat\u00f3rio/.test(c); }).reduce(function (a, c) { return a + cont[c]; }, 0);
    var ops = [['', 'Ativo: todos']];
    cats.forEach(function (c) {
      if (/^Precat\u00f3rio/.test(c) && !ops.some(function (o) { return o[0] === 'PRC*'; })) ops.push(['PRC*', 'Precat\u00f3rio (todos) (' + fmtN(nPrc) + ')']);
      ops.push([c, c + ' (' + fmtN(cont[c]) + ')']);
    });
    if (stInst.ativo && !ops.some(function (o) { return o[0] === stInst.ativo; })) ops.push([stInst.ativo, stInst.ativo + ' (0)']);
    var chave = ops.map(function (o) { return o.join('='); }).join('|');
    if (uiI.fAtivo._chave !== chave) {
      uiI.fAtivo._chave = chave; uiI.fAtivo.replaceChildren();
      ops.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; uiI.fAtivo.appendChild(op); });
    }
    uiI.fAtivo.value = stInst.ativo;
    uiI.fAtivo.classList.toggle('is-on', !!stInst.ativo);
  }
  function nomeAplicativoJur(p) {
    var t = semAcentoMin(p);
    if (/contratual/.test(t)) return 'Honor\u00e1rios Contratuais';
    if (/sucumb/.test(t)) return 'Honor\u00e1rios Sucumbenciais';
    if (/autor/.test(t)) return 'Cr\u00e9dito Autor';
    return p;
  }
  function cardInst(it, layoutId) {
    var c = el('article', 'lcbk-card' + (it.late ? ' is-late' : it.today ? ' is-today' : '') +
      (!it.ativo ? ' is-done' : ''));
    c.tabIndex = 0;
    c.setAttribute('role', 'button');
    c.setAttribute('aria-label', 'Abrir ' + it.numero + ' ' + it.titulo);
    c.addEventListener('click', function (e) {
      var a = it.tr && it.tr.querySelector('a[href]');
      var url = it.href || (a && a.getAttribute('href'));
      abrirComTecla(e, url, it.numero + ' \u00b7 ' + it.titulo, function () { abrirInstancia(it); });
    });
    c.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); }
    });
    var top = el('div', 'lcbk-top');
    top.appendChild(el('span', 'lcbk-num', it.numero));
    var flag = !it.ativo ? [(it.resultado && it.resultado !== it.status ? it.resultado : it.status) || 'Encerrada', perdida(it) ? 'is-lost' : 'is-done'] :
      it.late ? ['Atrasada', 'is-late'] : it.today ? ['Vence hoje', 'is-today'] :
      it.fila ? ['Na fila', 'is-stuck'] : it.due && it.due.date ? ['A vencer', 'is-avencer'] : ['Sem prazo', 'is-semprazo'];
    if (flag) top.appendChild(el('span', 'lcbk-flag ' + flag[1], flag[0]));
    c.appendChild(top);
    var jur = layoutId === 'juridico';                      // Diretoria Jur\u00eddico Anal\u00edtico: card pr\u00f3prio
    if (jur) cabecalhoJur(c, it);
    c.appendChild(el('div', 'lcbk-title', jur ? ((it.info && it.info.nome) || it.titulo) : it.titulo));   // nome do cliente
    if (it.processo) c.appendChild(el('div', 'lcbk-app', jur ? nomeAplicativoJur(it.processo) : it.processo));
    else if (jur && it.titulo && /negocia/i.test(it.titulo)) { /* sem nome no resumo: o t\u00edtulo j\u00e1 \u00e9 o aplicativo */ }
    if (it.atividade) c.appendChild(el('div', 'lcbk-app lcbk-atv', it.atividade));
    if (jur) extrasT22(c, it);
    blocoInfo(c, it.info, false, it._col && it._col.id, jur);
    var tags = el('div', 'lcbk-tags');
    tags.appendChild(el('span', 'lcbk-tipo is-' + it.tipo, NOME_TIPO[it.tipo] || NOME_TIPO.pai));
    chipTipo(tags, it.info, jur);
    if (TEM_TENTATIVAS && it.tipo === 'filho' && it.ativo && !(it.info && it.info.tentTxt) && !(it.info && it.info.propN) &&
        (/negociar compra|proximo contato/.test(nomeTarefa(it.atividade)) || /^T01(\.01)?$/.test(codigoDe(it.atividade)))) {
      var z = el('span', 'lcbk-chip is-tent is-zero', 'Tentativas: 0 de ' + CFG.producao.tentativasSemSucesso);
      z.title = 'Nenhuma tentativa de contato registrada nesta negocia\u00e7\u00e3o';
      tags.appendChild(z);
    }
    if (it.ativo && it.stage && it.stage !== 'outros' && !(it._col && it._col.unica) &&
        !(it.tipo !== 'filho' && it.stage === 'triagem')) {
      tags.appendChild(el('span', 'lcbk-chip', NOME_ETAPA[it.stage] || it.stage));
    }
    if (it.tipo === 'filho' && /^gestora/.test(it.stage)) {
      var fdC = fundoDe(it);
      tags.appendChild(el('span', 'lcbk-chip is-ativo', fdC ? 'Fundo ' + fdC : 'Fundo n\u00e3o informado'));
    }
    if (it._col && ['fechados', 'pos', 'st_pago'].indexOf(it._col.id) !== -1 && periodoPorPagamento() && dataPagamento(it)) {
      var dpg = PAGOPER.datas[it.num], dFin = (CFG.producao.datasPagas || {})[it.num];
      tags.appendChild(el('span', 'lcbk-chip is-pago', 'Pago em ' + fmtData(dataPagamento(it)) +
        (dFin ? ' (financeiro)' : dpg ? ' (' + dpg.via + ')' : ' (conclus\u00e3o)')));
    }
    if (it._col && it._col.id === 'juridicoCol') {
      var chJ = el('span', 'lcbk-chip is-pago', 'Jur\u00eddico: ' + faseJuridica(it));
      chJ.title = 'Fase do jur\u00eddico em que esta negocia\u00e7\u00e3o est\u00e1 agora';
      tags.appendChild(chJ);
    }
    if (semCompraFin(it)) {
      var chSC = el('span', 'lcbk-chip is-ativo', 'Sem compra no financeiro');
      chSC.title = 'Marcada como paga no Zeev, mas o financeiro n\u00e3o registrou a compra. Fora de Fechados (PAGO) at\u00e9 ser confirmada.';
      tags.appendChild(chSC);
    }
    if (it._col && it._col.id === 'prop_hoje' && PHOJE.sols[it.num]) {
      var ph = PHOJE.sols[it.num];
      var chP = el('span', 'lcbk-chip is-tent', 'Proposta feita hoje ' + ph.hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + (ph.n > 1 ? ' (' + ph.n + 'x)' : ''));
      chP.title = 'Tarefa finalizada: ' + ph.tarefa;
      tags.appendChild(chP);
    }
    if (it.ativo && it.area && it._col && it._col.outras) {
      tags.appendChild(el('span', 'lcbk-chip is-area', CFG.nomesArea[it.area] || it.area));
    }
    c.appendChild(tags);
    var foot = el('div', 'lcbk-foot');
    if (it.ativo) {
      if (it.prazoTxt) foot.appendChild(el('span', 'lcbk-due', 'Prazo: ' + it.prazoTxt));
      if (it.quem) {
        var w = el('span', 'lcbk-who', it.fila ? 'Na fila \u00b7 ningu\u00e9m assumiu' : 'Com ' + it.quem);
        if (it.fila) w.title = 'Pode ser assumida por: ' + membrosFila(it);
        foot.appendChild(w);
      }
    } else if (it.fimEm) {
      foot.appendChild(el('span', 'lcbk-due', 'Encerrada em ' + fmtData(it.fimEm)));
    }
    c.appendChild(foot);
    return c;
  }

  var stInst = {
    view: ls(CFG.keys.viewInst) || 'kanban',
    layout: LAYOUTS_INST[ls(CFG.keys.layoutInst)] ? ls(CFG.keys.layoutInst) : '',   // vazio = autom\u00e1tico
    outras: ls('lcbKanbanOutras') === '1',
    ator: '',
    etapa: '',
    vend: '',
    relStatus: ls('lcbKanbanRelStatus') || '',
    ativo: ls('lcbKanbanAtivo') || '',
    pagoPer: ls('lcbKanbanPagoPer') || '',          // filtro "Pagos" da coluna Fechados (PAGO): '' = segue o per\u00edodo
    periodo: ls('lcbKanbanPeriodo') || '',
    comigo: false,
    lim: {},
    painel: ls('lcbKanbanPainel') !== '0',
    time: ['triagem', 'comercial', 'juridico'].indexOf(ls('lcbKanbanTime')) !== -1 ? ls('lcbKanbanTime') : '',
    totalConfirmado: '',
    busca: ''
  };
  var uiI = {};

  var ESTEIRA_INST_PADRAO = { comercial: 'comercial', juridico: 'juridico', triagem: 'triagem' };
  function financeiroLiberado() { return ls(CFG.keys.financeiro) === 'on'; }
  // Organiza\u00e7\u00e3o do seletor: diretoria \u2192 pipelines. Um pipeline pode aparecer em mais de uma diretoria.
  var AREAS_PIPE = [
    { id: 'executiva', nome: 'Diretoria Executiva', itens: [['executivo', 'Vis\u00e3o Executiva'], ['comercialExec', 'Comercial'], ['juridico', 'Jur\u00eddico Anal\u00edtico'], ['triagem', 'Triagem']] },
    { id: 'comercial', nome: 'Diretoria Comercial', itens: [['comercial', 'Pipeline Comercial'], ['diretor', 'Pipeline Diretor Comercial'],
      ['triagem', 'Pipeline da Triagem'], ['inatividade', 'Pipeline Inatividade'], ['relnovos', 'Pipeline Relacionamento'],
      ['rejeitados', 'Pipeline Rejeitados'], ['status', 'Pipeline Status'], ['relrd', 'Pipeline Relacionamento RD']] },
    { id: 'juridico', nome: 'Diretoria Jur\u00eddico', itens: [['juridico', 'Diretoria Jur\u00eddico Anal\u00edtico']] },
    { id: 'financeiro', nome: 'Controladoria', itens: [['financeiro', 'Pipeline Controladoria']], so: function () { return financeiroLiberado(); } },
    { id: 'operacoes', nome: 'Jur\u00eddico \u00b7 Opera\u00e7\u00f5es', itens: [['operacoes', 'Acompanhamento de Opera\u00e7\u00f5es']], so: function () { return operacoesLiberado(); } },
    { id: 'fundo1', nome: 'Fundo I', itens: [['fundo1', 'Pipeline Fundo I']], fundo: true, so: function () { return ls('lcbFundo1') === 'on'; } },
    { id: 'fundo2', nome: 'Fundo II', itens: [['fundo2', 'Pipeline Fundo II']], fundo: true, so: function () { return ls('lcbFundo2') === 'on'; } }
  ];
  function computadorDeFundo() { return ls('lcbFundo1') === 'on' || ls('lcbFundo2') === 'on'; }
  function areasVisiveis() {
    var vis = AREAS_PIPE.filter(function (a) { return !a.so || a.so(); });
    return computadorDeFundo() ? vis.filter(function (a) { return a.fundo; }) : vis;   // externos: s\u00f3 o pr\u00f3prio fundo
  }
  function areaDoLayout(lay) {
    var salva = ls('lcbKanbanAreaSel'), vis = areasVisiveis();
    var tem = function (a) { return a.itens.some(function (x) { return x[0] === lay; }); };
    var s0 = vis.filter(function (a) { return a.id === salva && tem(a); })[0];
    if (s0) return s0.id;
    var a1 = vis.filter(tem)[0];
    return a1 ? a1.id : vis[0].id;
  }
  function montarPipelines(area) {
    if (!uiI.layout) return;
    var A = AREAS_PIPE.filter(function (a) { return a.id === area; })[0] || AREAS_PIPE[0];
    uiI.layout.replaceChildren();
    A.itens.forEach(function (x) { if (!LAYOUTS_INST[x[0]]) return; var o = el('option', null, x[1]); o.value = x[0]; uiI.layout.appendChild(o); });
    uiI.layout.__area = A.id;
  }
  function layoutInstAtivo() {
    if (computadorDeFundo()) {                                  // computador de fundo: s\u00f3 as vis\u00f5es liberadas
      var liberadas = ['fundo1', 'fundo2'].filter(function (k) { return ls('lcbFundo' + k.slice(-1)) === 'on'; });
      return liberadas.indexOf(stInst.layout) !== -1 ? stInst.layout : liberadas[0];
    }
    if (/^fundo/.test(stInst.layout)) return ESTEIRA_INST_PADRAO[ls('lcbKanbanArea')] || 'comercial';
    if (stInst.layout === 'financeiro' && !financeiroLiberado()) return ESTEIRA_INST_PADRAO[ls('lcbKanbanArea')] || 'comercial';
    if (stInst.layout === 'operacoes' && !operacoesLiberado()) return ESTEIRA_INST_PADRAO[ls('lcbKanbanArea')] || 'comercial';
    return LAYOUTS_INST[stInst.layout] ? stInst.layout :
      (ESTEIRA_INST_PADRAO[ls('lcbKanbanArea')] || 'comercial');
  }

  // \u2550\u2550\u2550 PRODU\u00c7\u00c3O (LOG DE TAREFAS) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Uma tarefa finalizada hoje (ou no m\u00eas) pertence a uma solicita\u00e7\u00e3o EM ANDAMENTO ou ENCERRADA
  // no per\u00edodo. Por isso o log \u00e9 pedido nesses dois recortes, fluxo a fluxo. Se um export vier com
  // 1.000 linhas (corte silencioso do Zeev), o per\u00edodo da solicita\u00e7\u00e3o \u00e9 dividido at\u00e9 caber.
  // Do CSV s\u00f3 ficam: n\u00ba, tarefa, ator, time, solicitante, datas e status. O resto \u00e9 descartado.
  var PROD = { carregando: false, erro: '', em: null, dados: null, consultas: 0, incompleto: 0, prog: '' };
  function ddmmaaaa(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function lerData(txt) {
    var m = clean(txt).match(/(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
    return m ? new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[4] ? +m[5] : 0) : null;
  }
  function lerCsv(txt) {
    var rows = [], row = [], f = '', q = false, c;
    if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
    for (var i = 0; i < txt.length; i++) {
      c = txt[i];
      if (q) {
        if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
      } else if (c === '"') q = true;
      else if (c === ';') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || clean(r[0]); });
  }
  function decodificar(conteudo) {
    var t = String(conteudo || '');
    if (/^[A-Za-z0-9+\/=\s]+$/.test(t.slice(0, 400))) {
      try { t = new TextDecoder('utf-8').decode(Uint8Array.from(atob(t.replace(/\s/g, '')), function (ch) { return ch.charCodeAt(0); })); }
      catch (e) { /* n\u00e3o era base64 */ }
    }
    return t;
  }
  // baixa o log de um recorte; devolve s\u00f3 os campos necess\u00e1rios
  function baixarLog(fluxo, flowStatus, ini, fim, extra, est) {
    // Painel do gestor: vis\u00e3o de Monitorar. Motivos das perdas: o mesmo recorte da p\u00e1gina
    // (um vendedor em Acompanhar l\u00ea s\u00f3 o hist\u00f3rico das solicita\u00e7\u00f5es dele).
    var rt = 'ihavepermission';
    if (est !== PROD && LC.base) { try { rt = new URL(LC.base).searchParams.get('reportType') || rt; } catch (e) { /* ignora */ } }
    var q = 'reportType=' + encodeURIComponent(rt) + '&taskStatus=' + ((est && est.taskStatus) || 'S') + '&flowStatus=' + flowStatus +
      '&codFlowsOrServices=' + encodeURIComponent(fluxo[0] + ';' + fluxo[1] + ';0;0') +
      '&startBegin=' + encodeURIComponent(ddmmaaaa(ini)) + '&startEnd=' + encodeURIComponent(ddmmaaaa(fim)) + (extra || '');
    (est || PROD).consultas++;
    return getJson('/api/internal/bpms/1.0/instances/export/tasks/csvsemicolon?' + q).then(function (j) {
      var linhas = lerCsv(decodificar(j && j.success && j.success.fileContent));
      if (!linhas.length) return { n: 0, itens: [] };
      var h = linhas[0].map(clean), ix = function (nome) { return h.indexOf(nome); };
      var I = { sol: ix('N\u00famero da solicita\u00e7\u00e3o'), tipo: ix('Tipo de solicita\u00e7\u00e3o'), solic: ix('Solicitante / Nome'),
        tarefa: ix('Tarefa'), ator: ix('Ator / Nome'), time: ix('Ator / Time'), rec: ix('Data de recebimento'),
        hrec: ix('Hor\u00e1rio de recebimento'), fin: ix('Data de finaliza\u00e7\u00e3o'), hfin: ix('Hor\u00e1rio de finaliza\u00e7\u00e3o'),
        st: ix('Status da tarefa'), inst: ix('N\u00famero da inst\u00e2ncia da tarefa') };
      var itens = linhas.slice(1).map(function (r) {
        var g = function (k) { return I[k] >= 0 ? clean(r[I[k]]) : ''; };
        return { sol: digits(g('sol')), papel: fluxo[2], solic: semDoc(g('solic')), cod: codigoDe(g('tarefa')), nome: g('tarefa'),
          ator: semDoc(g('ator')), time: g('time'), rec: lerData(g('rec') + ' ' + g('hrec')),
          fin: lerData(g('fin') + ' ' + g('hfin')), st: g('st'), inst: g('inst') || (g('sol') + '|' + g('tarefa') + '|' + g('rec')) };
      });
      return { n: linhas.length - 1, itens: itens };
    });
  }
  // divide o per\u00edodo da solicita\u00e7\u00e3o at\u00e9 cada parte vir abaixo do corte de 1.000 linhas
  // O Zeev atende uma consulta por vez: exports pesados esperam a carga da lista terminar.
  function esperarLista() {
    return new Promise(function (ok) {
      (function v() { if (!LC.carregando) ok(); else setTimeout(v, 300); })();
    });
  }
  function baixarRecorte(fluxo, flowStatus, ini, fim, extra, acc, est) {
    return (est === PROD ? Promise.resolve() : esperarLista()).then(function () {
      return baixarLog(fluxo, flowStatus, ini, fim, extra, est);
    }).then(function (res) {
      if (res.n >= CFG.producao.limiteLinhas) {
        var dias = Math.round((fim - ini) / DIA);
        if (dias < 1) { (est || PROD).incompleto++; res.itens.forEach(function (x) { acc.push(x); }); return; }
        var meio = new Date(ini.getTime() + Math.floor(dias / 2) * DIA);
        var depois = new Date(meio.getTime() + DIA);
        return baixarRecorte(fluxo, flowStatus, ini, meio, extra, acc, est)
          .then(function () { return baixarRecorte(fluxo, flowStatus, depois, fim, extra, acc, est); });
      }
      res.itens.forEach(function (x) { acc.push(x); });
    });
  }
  // \u2550\u2550\u2550 VALORES E MOTIVOS (formul\u00e1rio das negocia\u00e7\u00f5es) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  function parseValor(v) {
    v = String(v || '').replace(/[^\d,.-]/g, '');
    if (!v) return 0;
    if (/,\d{1,2}$/.test(v)) return parseFloat(v.replace(/\./g, '').replace(',', '.')) || 0;
    if (/\.\d{1,2}$/.test(v) && v.indexOf(',') === -1) return parseFloat(v.replace(/,/g, '')) || 0;
    return parseFloat(v.replace(/[.,]/g, '')) || 0;
  }
  function moedaBR(n) { return 'R$ ' + Math.round(n).toLocaleString('pt-BR'); }
  var FORM = { porSol: {}, carregando: false, erro: '', em: null, base: '', incompleto: 0, feitas: 0 };
  var FORM_VERSAO = 13;                                         // muda quando a leitura do formul\u00e1rio ganha campos novos
  // Rede de prote\u00e7\u00e3o do valor: quando o export por per\u00edodo n\u00e3o traz uma solicita\u00e7\u00e3o (o Zeev corta em
  // 1.000 linhas e a divis\u00e3o por data pode perder um peda\u00e7o), busca o formul\u00e1rio dela pelo N\u00daMERO.
  // S\u00f3 roda para quem est\u00e1 em Fechados (PAGO) sem valor lido \u2014 s\u00e3o poucas. Ex.: #12277 (22/12/2026).
  var FORMX = { feitas: {}, pend: 0, semValor: [] };
  function lerFormPorNumero(sol) {
    if (FORMX.feitas[sol]) return Promise.resolve();
    FORMX.feitas[sol] = 1; FORMX.pend++;
    var fl = fluxosNegociacao(), i = 0, por = {};
    function prox() {
      if (i >= fl.length || por[sol]) return;
      var f = fl[i++], u = new URL(LC.base || baseDe(LC.url));
      u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/export/requests/csvsemicolon');
      ['pagenumber', 'recordsperpage', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
      u.searchParams.set('codFlowsOrServices', f[0] + ';' + f[1] + ';0;0');
      u.searchParams.set('keyword', sol);
      return getJson(nossa(u.href)).then(function (j) {
        lerFormCsv(decodificar(j && j.success && j.success.fileContent), por);
        return prox();
      }, prox);
    }
    return Promise.resolve().then(prox).then(function () {
      if (por[sol] && (por[sol].face || !FORM.porSol[sol])) FORM.porSol[sol] = por[sol];
      FORMX.pend--;
    }, function () { FORMX.pend--; });
  }
  function completarValoresFaltantes(itens) {
    var faltam = [];
    (itens || []).forEach(function (it) {
      if (!it || !it.num || FORMX.feitas[it.num]) return;
      var fRec = FORM.porSol[it.num];
      if (!fRec || !fRec.face) faltam.push(it.num);                 // registro existe, mas veio sem valor
    
    });
    if (!faltam.length) return;
    var alvo = faltam.slice(0, 20);
    emParalelo(alvo.map(function (sol) {
      return function () { return lerFormPorNumero(sol); };
    }), 2).then(function () {
      FORMX.semValor = FORMX.semValor.filter(function (sol) {       // saiu da lista quem ganhou valor depois
        var fR = FORM.porSol[sol]; return !fR || !fR.face;
      });
      alvo.forEach(function (sol) {                                 // continua sem valor mesmo buscando pelo n\u00famero
        var fR = FORM.porSol[sol];
        if ((!fR || !fR.face) && FORMX.semValor.indexOf(sol) === -1) FORMX.semValor.push(sol);
      });
      renderInst();
    });
  }
  function lerFormCsv(txt, por) {
    var linhas = lerCsv(txt);
    if (!linhas.length) return 0;
    var h = linhas[0].map(clean), F = CFG.producao.form;
    var ix = function (nome) { return h.indexOf(nome); };
    var iSol = ix('N\u00famero da solicita\u00e7\u00e3o');
    var candProp = [];
    // pareceres das propostas do sucumbencial: qual proposta cada um avalia (DF, 2\u00aa ou 1\u00aa)
    var parecerSuc = [];
    h.forEach(function (n, i) {
      if (!/parecer/i.test(n) || !/sucumb/i.test(n)) return;
      var qual = /PDF|DF|diretor/i.test(n) ? 'pdf' : /SP|segund/.test(n) || /segund/i.test(n) ? 'sp' : 'pp';
      parecerSuc.push({ i: i, qual: qual });
    });
    // "Valor de Face" de partes que n\u00e3o s\u00e3o o autor nem o advogado contratual (vF..., ex.: sucumbencial)
    var candFace = [];
    h.forEach(function (n, i) {
      if ((/^vF[A-Z]/.test(n) && ['vFA', 'vFHC'].indexOf(n) === -1) || (/sucumb/i.test(n) && /face/i.test(n))) candFace.push(i);
    });
    h.forEach(function (n, i) {
      if (!/propost/i.test(n) && !/^vP[A-Z]|^vSP|^vPDF/.test(n)) return;
      if (/^p[A-Z]|^d[A-Z]|^jR/.test(n)) return;                    // % , des\u00e1gio e juros (pPP, dPP, jRPP)
      if (/numero|n[u\u00fa]mero|parecer|justific|des[a\u00e1]gio|anexo|img|pdf$|txt|canva|evidenc|print|descri|motivo|observ|status|data|prazo|fundo|face|sucumb/i.test(n)) return;
      var rank = /corrig/i.test(n) ? 0 : /novo|nova/i.test(n) ? 1 : /pdf|diretor|\bdf/i.test(n) ? 2 : /segund|^vSP/i.test(n) ? 3 : 4;
      var rot = ['corrigida', 'nova proposta', 'diretor financeiro', '2\u00aa proposta', 'proposta'][rank];
      candProp.push({ i: i, rank: rank, rot: rot });
    });
    var pega = function (r, nomes) {
      for (var i = 0; i < nomes.length; i++) { var k = ix(nomes[i]); if (k >= 0 && clean(r[k])) return clean(r[k]); }
      return '';
    };
    linhas.slice(1).forEach(function (r) {
      var sol = digits(r[iSol]);
      if (!sol) return;
      var o = {};
      for (var fi = 0; fi < F.face.length; fi++) {                  // o primeiro campo de face preenchido manda
        var kf = ix(F.face[fi]), vf0 = kf >= 0 ? parseValor(r[kf]) : 0;
        if (!vf0) continue;
        o.face = vf0;
        if ((F.faceHonorarios || []).indexOf(F.face[fi]) !== -1) o.faceRot = 'honor\u00e1rios';
        break;
      }
      if (!o.face) o.face = 0;
      for (var i = 0; i < F.propostas.length; i++) {
        var k = ix(F.propostas[i][0]);
        if (k >= 0 && parseValor(r[k])) { o.prop = parseValor(r[k]); o.propRot = F.propostas[i][1]; break; }
      }
      // Advogado Sucumbencial (nomes exatos)
      if (!o.prop && F.sucumbencial) {
        var S = F.sucumbencial, faceS = parseValor(pega(r, S.face));
        // 1\u00ba crit\u00e9rio: a proposta cujo PARECER \u00e9 "Proposta Aceita" (mais recente primeiro: DF > 2\u00aa > 1\u00aa)
        var aceitas = {};
        parecerSuc.forEach(function (ps) { if (/aceit/i.test(clean(r[ps.i])) && !/n[a\u00e3]o aceit|recus/i.test(clean(r[ps.i]))) aceitas[ps.qual] = 1; });
        ['pdf', 'sp', 'pp'].some(function (qual, qi) {
          if (!aceitas[qual]) return false;
          var kq = ix(S.propostas[qi][0]), vq = kq >= 0 ? parseValor(r[kq]) : 0;
          if (!vq) return false;
          o.prop = vq; o.propRot = S.propostas[qi][2];
          if (faceS) { o.face = faceS; o.faceRot = 'honor\u00e1rios'; }
          if (!o.nProp) o.nProp = semDoc(pega(r, S.numeroProposta));
          return true;
        });
      }
      // 2\u00ba crit\u00e9rio (sem parecer): a mais recente preenchida, ignorando o preenchimento autom\u00e1tico
      if (!o.prop && F.sucumbencial) {
        var S = F.sucumbencial, faceS = parseValor(pega(r, S.face));
        for (var si = 0; si < S.propostas.length; si++) {
          var kv = ix(S.propostas[si][0]), kd = ix(S.propostas[si][1]);
          var vs = kv >= 0 ? parseValor(r[kv]) : 0;
          if (!vs) continue;
          var ds = kd >= 0 && clean(r[kd]) !== '' ? parseValor(r[kd]) : null;
          if (faceS && ds === 0 && Math.abs(vs - faceS) < 0.01) continue;   // preenchimento autom\u00e1tico
          o.prop = vs; o.propRot = S.propostas[si][2];
          if (faceS) { o.face = faceS; o.faceRot = 'honor\u00e1rios'; }
          if (!o.nProp) o.nProp = semDoc(pega(r, S.numeroProposta));
          break;
        }
      }
      // Fluxos/partes com outros nomes de campo: procura qualquer
      // coluna de VALOR de proposta e fica com a mais recente (corrigida > nova > diretor financeiro > 2\u00aa > demais).
      if (!o.prop) {
        var melhor = null;
        candProp.forEach(function (cp) {
          var bruto = clean(r[cp.i]);
          if (!bruto || !/^[R$\s\d.,-]+$/.test(bruto)) return;
          var v = parseValor(bruto);
          if (!v) return;
          if (!melhor || cp.rank < melhor.rank || (cp.rank === melhor.rank && cp.i > melhor.i)) melhor = { v: v, rank: cp.rank, i: cp.i, rot: cp.rot };
        });
        if (melhor) {
          o.prop = melhor.v; o.propRot = melhor.rot;
          // Advogado Sucumbencial (e outras partes): o valor de face \u00e9 o dos HONOR\u00c1RIOS dessa parte
          // ("Valor de Face" da se\u00e7\u00e3o dela), n\u00e3o o Valor Total do Cr\u00e9dito Principal.
          var faceParte = 0;
          candFace.forEach(function (cf) { if (!faceParte) faceParte = parseValor(r[cf]); });
          if (faceParte) { o.face = faceParte; o.faceRot = 'honor\u00e1rios'; }
        }
      }
      o.tipo = semDoc(pega(r, F.tipo));
      o.nProp = semDoc(pega(r, F.numeroProposta));
      o.props = [];
      h.forEach(function (nome, k) {
        if (/^n[u\u00fa]?mero(da|de)?proposta/i.test(nome) && !/geral/i.test(nome)) { var v = digits(r[k]); if (v && o.props.indexOf(v) === -1) o.props.push(v); }
      });
      if (!o.nProp && o.props.length) o.nProp = o.props[0];       // advogado contratual/sucumbencial usam outro campo
      var kc = ix('comprovantePagamentoFundo'), ks = ix('situacaoDoComprovanteDePagamento');
      o.comprovante = (kc >= 0 && !!clean(r[kc])) || (ks >= 0 && /pag|anexad|receb|confirm/i.test(clean(r[ks])));
      // Confirma\u00e7\u00e3o de Pagamento (T31): \u00e9 o parecer da auditoria, o que de fato diz se o fundo pagou.
      // Identificadores: situacaoPagamentoAutor / situacaoPagamentoAdv\u2026 (varia por fluxo)
      h.forEach(function (nome, k) {
        if (o.sitPag) return;
        if (/^situacao.*pagamento/i.test(nome) && !/comprovante/i.test(nome)) { var v = clean(r[k]); if (v) o.sitPag = v; }
      });
      // Valores como o FUNDO registra (conferido com o relat\u00f3rio di\u00e1rio de 10/11):
      //   Vl. Face = vFA (face adquirida; quando compra s\u00f3 uma fra\u00e7\u00e3o, \u00e9 menor que o vTA) \u2192 vTA
      //   Vl. Pago = proposta aceita (vSP\u2026 se for uma 2\u00aa proposta de verdade, sen\u00e3o vPP\u2026). O vSP \u00e0s vezes
      //   repete o valor corrigido (\u2248 face) e n\u00e3o \u00e9 proposta: nesse caso \u00e9 ignorado.
      var porPadrao = function (re) { for (var k = 0; k < h.length; k++) if (re.test(h[k]) && clean(r[k])) return valorNum(clean(r[k])); return 0; };
      var vEx = function (nomes) { for (var k = 0; k < nomes.length; k++) { var ix2 = ix(nomes[k]); if (ix2 >= 0 && clean(r[ix2])) return valorNum(clean(r[ix2])); } return 0; };
      var vRe = function (re) { for (var k = 0; k < h.length; k++) if (re.test(h[k]) && clean(r[k])) return valorNum(clean(r[k])); return 0; };
      // Valor que o fundo paga (conferido com 47 opera\u00e7\u00f5es do relat\u00f3rio do financeiro, 83% exatas):
      // valor "para hoje" aprovado pelo Diretor Executivo > novo valor para hoje > valor para hoje do Diretor
      // Comercial > proposta corrigida > 1\u00aa proposta. A "2\u00aa proposta" (vSP) quase sempre repete a face: n\u00e3o \u00e9 usada.
      o.partes = {
        autor: { face: vEx(['vFA']) || vEx(['vTA']), pp: vEx(['vPPAutor']), sp: vEx(['vSPAutor']), corr: vEx(['vPAutorCorrigida']),
                 neg: [vEx(['valorPHojeDirEx']), vEx(['novoValorParaHoje']), vEx(['valorParaHojeAutor']), vEx(['vPAutorCorrigida'])],
                 // qual proposta foi APROVADA (parecer do formul\u00e1rio) decide o valor
                 apAutor: /aprov/i.test(clean(pega(r, ['parecerPropostaAutor']))),
                 apDEx: /aprov/i.test(clean(pega(r, ['parecerPropostaDEx']))),
                 apSP: /aprov/i.test(clean(pega(r, ['parecerDaSegundaProposta']))) },
        contratual: { face: vEx(['vFHC']) || vEx(['vTHC']), pp: vEx(['vPPAdvogadoContratual']),
                      neg: [vRe(/^valorPHojeDirEx.*(adv|contrat)/i), vRe(/^valorParaHoje.*(adv|contrat)/i), vEx(['vPAdvogadoContratualCorrigida', 'vPAdvCCorrigida'])] },
        sucumbencial: { face: vEx(['valorDeFaceDosHononariosSucumbenciais', 'vTHS']), pp: vEx(['vPPAdvogadoSucumbencia']),
                        neg: [vRe(/^valorPHojeDirEx.*sucumb/i), vRe(/^valorParaHoje.*sucumb/i), vEx(['vPDFAdvogadoSucumbencia'])] }
      };
      // "Valor pago pelo fundo" (campo preenchido pelo financeiro na T31-Auditar Pagamento): manda sobre tudo
      h.forEach(function (nome, k) {
        if (!o.vPagoFundo && /^valor\s*pago.*fundo|^valorPago(Pelo)?Fundo|^vPagoFundo|valorPagoPeloFundo/i.test(nome) && clean(r[k])) o.vPagoFundo = valorNum(clean(r[k]));
      });
      o.nums = {};                                               // valores do formul\u00e1rio (para o diagn\u00f3stico lcb:fin)
      h.forEach(function (nome, k) {
        var v = clean(r[k]);
        if (v && /^(v[A-Z]|valor|novoValor)/.test(nome) && !/comiss/i.test(nome) && /^[\d.,]+$/.test(v) && Object.keys(o.nums).length < 30) o.nums[nome] = valorNum(v);
      });
      o.fVFA = porPadrao(/^vFA/i); o.fVTA = porPadrao(/^vTA$/i) || porPadrao(/^vTA/i);
      o.fVPP = porPadrao(/^vPP/i); o.fVSP = porPadrao(/^vSP/i);
      o.dtConcl = (function () { var d = lerData(clean(pega(r, ['Data de conclus\u00e3o']))); return d ? d.getTime() : 0; })();
      o.fundo = semDoc(pega(r, F.fundo));
      o.prioridade = clean(pega(r, ['prioridadeDoProcesso']));
      if (!o.prioridade) h.forEach(function (nome, k) { if (!o.prioridade && /^prioridadeDoProcesso/i.test(nome) && clean(r[k])) o.prioridade = clean(r[k]); });
      if (!o.fundo) h.forEach(function (nome, k) { if (!o.fundo && /^fundoResponsavel/i.test(nome) && clean(r[k])) o.fundo = semDoc(clean(r[k])); });
      var corta = function (t) { t = semDoc(t); return t.length > 220 ? t.slice(0, 217) + '\u2026' : t; };
      o.motJur = corta(pega(r, F.motivoJuridico));
      o.motCli = corta(pega(r, F.motivoCliente));
      o.solic = semDoc(pega(r, ['Solicitante / Nome']));
      o.dtAtu = clean(pega(r, ['dataDeAtualizacaoDoCalculo', 'dataDeAtualizacao']));
      o.origem = clean(pega(r, ['origemDoCliente']));
      o.carteira = clean(pega(r, ['qualOTipoDeClienteCarteira']));
      o.assOk = /aprovad/i.test(clean(pega(r, ['parecerDasAssinaturas'])));
      // Protocolo realizado na AGU? e DataJuri analisado \u2014 lidos por prefixo, para pegar
      // o campo de qualquer um dos tr\u00eas fluxos (Autor, Advogado Contratual, Sucumbencial).
      h.forEach(function (nome, k) {
        var vv = clean(r[k]);
        if (!vv) return;
        var nn = semAcentoMin(nome);
        if (!o.aguProt && /protocol/.test(nn) && /realizad/.test(nn)) o.aguProt = vv;
        if (!o.aguNum && nn.indexOf('agu') !== -1 && /numero/.test(nn) && /processo/.test(nn)) o.aguNum = vv;
        if (!o.aguChave && nn.indexOf('agu') !== -1 && /chave/.test(nn)) o.aguChave = vv;
        if (!o.aguComp && /comprovante/.test(nn) && /protocolo/.test(nn)) o.aguComp = vv;
        if (!o.djAnal && /datajuri/.test(nn) && /analis/.test(nn)) o.djAnal = vv;
      });
      h.forEach(function (nome, k) {
        var v = clean(r[k]); if (!v) return;
        if (!o.motPPF && /motivo.*ppf/i.test(nome)) o.motPPF = semDoc(v);
        if (!o.fase && /fase.*processual/i.test(nome)) o.fase = semDoc(v);
      });
      h.forEach(function (nome, k) {
        if (!o.dtPag && /^(dataDoPagamento|dataDePagamento|dataPagamento|dataDaCompraFundo|dataPagamentoFundo)/i.test(nome) && clean(r[k])) o.dtPag = lerData(clean(r[k]));
      });
      if (o.dtPag) o.dtPag = o.dtPag.getTime();
      o.statusCom = semDoc(pega(r, ['statusComercial', 'statusDoComercial', 'situacaoComercial', 'statusDaNegociacao']));
      // Tentativas de contato: tabela do formul\u00e1rio (uma linha por tentativa, at\u00e9 5). O export pode trazer
      // as linhas juntas ("1\u00aa Tentativa; 2\u00aa Tentativa") \u2014 conta as linhas e o maior n\u00famero escolhido.
      var tTxt = '', tQtd = '', tUlt = '';
      h.forEach(function (nome, k) {
        var v = clean(r[k]);
        if (/^qtdTentativasContato/i.test(nome)) { TEM_TENTATIVAS = true; if (v) tQtd = v; return; }
        if (/^dataUltimaTentativaContato/i.test(nome)) { if (v) tUlt = v; return; }
        if (!/^tentativaDeContato/i.test(nome)) return;
        TEM_TENTATIVAS = true;                                  // o formul\u00e1rio tem o campo
        if (v) tTxt += (tTxt ? ';' : '') + v;
      });
      if (tQtd && !tTxt) tTxt = tQtd;
      if (tUlt) {
        var mU = tUlt.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
        if (mU) o.tentUlt = new Date(+mU[3], +mU[2] - 1, +mU[1], +(mU[4] || 0), +(mU[5] || 0)).getTime();
      }
      if (tTxt) {
        var partes = tTxt.split(/[;|\n\r]+|,(?=\s*\d)/).map(clean).filter(Boolean), maxN = 0, semSuc = false;
        partes.forEach(function (x) {
          var m = x.match(/\d+/); if (m) maxN = Math.max(maxN, parseInt(m[0], 10));
          if (/sem sucesso/i.test(x)) semSuc = true;
        });
        o.tent = semSuc ? 'sem sucesso' : String(Math.max(maxN, partes.length));
      }
      var pend = [];
      F.pendencias.forEach(function (nome) { var k = ix(nome); if (k >= 0 && clean(r[k]) && pend.length < 2 && pend.indexOf(clean(r[k])) === -1) pend.push(clean(r[k])); });
      o.pend = corta(pend.join(' \u00b7 '));
      por[sol] = o;
    });
    return linhas.length - 1;
  }
  // Janela de datas a ler: da negocia\u00e7\u00e3o mais antiga carregada at\u00e9 hoje (m\u00e1ximo de 3 anos).
  function janelaFormularios() {
    var min = null, itens = (LC.completo && LC.completo.itens) || [];
    itens.forEach(function (it) { if (it.inicioEm && (!min || it.inicioEm < min)) min = it.inicioEm; });
    var lim = new Date(Date.now() - 3 * 365 * DIA);
    if (!min || min < lim) min = lim;
    return new Date(min.getTime() - DIA);
  }
  // L\u00ea o export de um fluxo num intervalo. O Zeev corta em 1.000 linhas: s\u00f3 quando bate no
  // corte \u00e9 que divide o intervalo ao meio \u2014 nos outros casos \u00e9 uma consulta s\u00f3.
  function lerFormExport(f, ini, fim, por, prof) {
    var u = new URL(LC.base || baseDe(LC.url));
    u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/export/requests/csvsemicolon');
    ['pagenumber', 'recordsperpage', 'keyword', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
    u.searchParams.set('codFlowsOrServices', f[0] + ';' + f[1] + ';0;0');
    if (ini && fim) { u.searchParams.set('startBegin', ddmmaaaa(ini)); u.searchParams.set('startEnd', ddmmaaaa(fim)); }
    return getJson(nossa(u.href)).then(function (j) {
      var n = lerFormCsv(decodificar(j && j.success && j.success.fileContent), por);
      FORM.feitas++;
      if (n < CFG.producao.limiteLinhas) return;
      if (!ini || !fim) {                                           // bateu no corte: a\u00ed sim divide por data
        var jan = janelaFormularios(), hj = new Date(Date.now() + DIA);
        return lerFormExport(f, jan, hj, por, 1);
      }
      var dias = Math.round((fim - ini) / DIA);
      if (dias < 1 || (prof || 0) >= 9) { FORM.incompleto++; return; }   // 9 niveis: pedacos de ~2 dias
      var meio = new Date(ini.getTime() + Math.floor(dias / 2) * DIA), dep = new Date(meio.getTime() + DIA);
      // as duas metades em paralelo: mais r\u00e1pido que uma depois da outra
      return Promise.all([lerFormExport(f, ini, meio, por, (prof || 0) + 1),
                          lerFormExport(f, dep, fim, por, (prof || 0) + 1)]);
    });
  }
  // Roda as consultas em paralelo, com um limite de quantas ao mesmo tempo (n\u00e3o afoga o Zeev).
  function emParalelo(tarefas, quantas, erros) {
    var i = 0;
    function trilha() {
      if (i >= tarefas.length) return Promise.resolve();
      return tarefas[i++]().then(trilha, function (e) { if (erros) erros.push(e); return trilha(); });
    }
    var t = []; for (var k = 0; k < Math.min(quantas, tarefas.length || 1); k++) t.push(trilha());
    return Promise.all(t);
  }
  // Preencheu o campo na tarefa e voltou ao Kanban: rel\u00ea s\u00f3 os formul\u00e1rios (segundos), sem
  // recarregar as negocia\u00e7\u00f5es (minutos). \u00c9 o que faz o card mudar de coluna \"na hora\".
  var VOLTOU = { em: 0 };
  (function () {
    var pedir = function () {
      if (document.hidden) return;
      var agora = Date.now();
      if (agora - VOLTOU.em < 15000) return;                  // nao reler a cada clique na janela
      VOLTOU.em = agora;
      if (FORM.carregando || !LC.url || !listaPronta()) return;
      if (FORM.em && agora - FORM.em.getTime() < 15000) return;
      carregarFormularios();
    };
    document.addEventListener('visibilitychange', pedir);
    window.addEventListener('pageshow', pedir);
    window.addEventListener('focus', pedir);
  })();
  function carregarFormularios() {
    if (FORM.carregando || !LC.url) return;
    FORM.carregando = true; FORM.erro = ''; FORM.incompleto = 0; FORM.feitas = 0;
    var base = LC.base || baseDe(LC.url), por = {}, erros = [];
    var filhos = fluxosNegociacao();
    // um fluxo de cada vez: o export \u00e9 pesado e o Zeev devolve vazio quando recebe v\u00e1rios juntos.
    // S\u00f3 divide por per\u00edodo se vier cortado em 1.000 linhas.
    var tarefas = filhos.map(function (f) { return function () { return lerFormExport(f, null, null, por, 0); }; });
    esperarLista().then(function () { return emParalelo(tarefas, 1, erros); }).then(function () {
      var lidos = Object.keys(por).length;
      if (!lidos) {                                                 // nada voltou: n\u00e3o apaga o que j\u00e1 estava lido
        FORM.erro = erros.length ? ((erros[0] && erros[0].message) || 'erro') : 'o Zeev devolveu vazio';
        return;
      }
      if (erros.length) FORM.erro = 'parte dos fluxos n\u00e3o respondeu';
      if (FORM.base === base) Object.keys(por).forEach(function (k) { FORM.porSol[k] = por[k]; });   // junta: n\u00e3o apaga o que o financeiro leu
      else FORM.porSol = por;
      FORM.em = new Date(); FORM.base = base; setTimeout(salvarCache, 0);
    })
      .catch(function (e) { FORM.erro = (e && e.message) || 'erro'; })
      .then(function () { FORM.carregando = false; if (uiI.board) renderInst(); });
  }
  // \u2550\u2550\u2550 EXPORTAR COLUNA (CSV para Excel) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Os dados de contato (nome, CPF, telefone, e-mail) N\u00c3O ficam no Kanban: s\u00e3o buscados no export de
  // solicita\u00e7\u00f5es do pr\u00f3prio Zeev S\u00d3 no clique, usados para montar o arquivo e descartados.
  var CAMPOS_CONTATO = {
    nome: ['nomeCompletoCliente', 'nomeAutor', 'nomeDoAdvogado', 'nomeAdvContratual'],
    cpf: ['cpfDoCliente', 'cpfAutor', 'cpfDoAdvogado', 'cpfAdvContratual'],
    tel: ['whatsappTelefoneDoCliente', 'whatsappTelefoneAutor', 'whatsappTelefoneDoAdvogado', 'wtAdvContratual'],
    email: ['eMailDoCliente', 'emailAutor', 'eMailDoAdvogado', 'emailAdvContratual'],
    origem: ['siteDeOrigem', 'origemDoCliente']
  };
  function lerContatos(fluxo, q, ini, fim, alvo, out, prof) {
    var u = new URL(LC.base || baseDe(LC.url));
    u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/export/requests/csvsemicolon');
    ['pagenumber', 'recordsperpage', 'keyword', 'flowStatus', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
    u.searchParams.set('codFlowsOrServices', fluxo[0] + ';' + fluxo[1] + ';0;0');
    if (q.flowStatus) u.searchParams.set('flowStatus', q.flowStatus);
    u.searchParams.set('startBegin', ddmmaaaa(ini)); u.searchParams.set('startEnd', ddmmaaaa(fim));
    return getJson(nossa(u.href)).then(function (j) {
      var linhas = lerCsv(decodificar(j && j.success && j.success.fileContent));
      var dias = Math.round((fim - ini) / DIA);
      if (linhas.length - 1 >= CFG.producao.limiteLinhas && dias >= 1 && (prof || 0) < 12) {
        var meio = new Date(ini.getTime() + Math.floor(dias / 2) * DIA), depois = new Date(meio.getTime() + DIA);
        return lerContatos(fluxo, q, ini, meio, alvo, out, (prof || 0) + 1).then(function () { return lerContatos(fluxo, q, depois, fim, alvo, out, (prof || 0) + 1); });
      }
      if (!linhas.length) return;
      var h = linhas[0].map(clean), iSol = h.indexOf('N\u00famero da solicita\u00e7\u00e3o');
      var pega = function (r, nomes) { for (var i = 0; i < nomes.length; i++) { var k = h.indexOf(nomes[i]); if (k >= 0 && clean(r[k])) return clean(r[k]); } return ''; };
      linhas.slice(1).forEach(function (r) {
        var sol = digits(r[iSol]);
        if (!sol || !alvo[sol]) return;                       // s\u00f3 as solicita\u00e7\u00f5es da coluna
        out[sol] = { nome: pega(r, CAMPOS_CONTATO.nome), cpf: pega(r, CAMPOS_CONTATO.cpf), tel: pega(r, CAMPOS_CONTATO.tel),
                     email: pega(r, CAMPOS_CONTATO.email), origem: pega(r, CAMPOS_CONTATO.origem) };
      });
    });
  }
  function csvCampo(v) { v = v == null ? '' : String(v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function exportarColuna(col, itens, botao) {
    if (!itens.length) return;
    if (!confirm('O arquivo vai ter dados pessoais dos clientes (nome, CPF, telefone, e-mail).\n' +
                 'Use s\u00f3 para o trabalho, n\u00e3o encaminhe para fora da LCbank e apague quando n\u00e3o precisar mais.\n\nGerar o arquivo de "' + col.name + '" (' + itens.length + ' itens)?')) return;
    var txt0 = botao.textContent;
    botao.disabled = true; botao.textContent = 'Gerando\u2026';
    var alvo = {}, ini = null, ativos = true, temPai = false, temFilho = false;
    itens.forEach(function (it) {
      alvo[it.num] = 1;
      if (it.inicioEm && (!ini || it.inicioEm < ini)) ini = it.inicioEm;
      if (!it.ativo) ativos = false;
      if (it.tipo === 'filho') temFilho = true; else temPai = true;
    });
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    ini = ini ? new Date(ini.getFullYear(), ini.getMonth(), ini.getDate()) : new Date(2020, 0, 1);
    var fl = [];
    if (temPai) fl = fl.concat(CFG.producao.fluxos.filter(function (f) { return f[2] !== 'filho'; }), fluxosDaBase());
    if (temFilho) fl = fl.concat(fluxosNegociacao());
    var vistosF = {};
    fl = fl.filter(function (f) { if (vistosF[f[0]]) return false; vistosF[f[0]] = 1; return true; });
    var out = {}, i = 0, q = ativos ? { flowStatus: 'S' } : {};
    (function prox() {
      if (i >= fl.length || Object.keys(out).length >= itens.length) return gerar();
      lerContatos(fl[i++], q, ini, hoje, alvo, out).then(prox, function () { prox(); });
    })();
    function gerar() {
      var cab = ['N\u00famero', 'Nome', 'CPF', 'Telefone/WhatsApp', 'E-mail', 'Processo', 'Fluxo', 'Coluna', 'Atividade atual', 'Com quem',
                 'Prazo', 'Situa\u00e7\u00e3o', 'Tipo de ativo', 'Valor de face', 'Proposta', 'Origem', 'Abertura', 'Link'];
      var linhas = [cab.join(';')];
      itens.forEach(function (it) {
        var c = out[it.num] || {}, inf = it.info || {};
        linhas.push([it.numero, c.nome || it.titulo, c.cpf || '', c.tel || '', c.email || '', inf.procNum || '', it.processo || '',
          col.name, it.atividade || '', it.quem || '', it.prazoTxt || (it.due && it.due.date ? fmtData(it.due.date) : ''),
          it.ativo ? (it.late ? 'Atrasada' : 'No prazo') : (it.status || 'Encerrada'), inf.tipo || '',
          inf.faceN ? Math.round(inf.faceN * 100) / 100 : '', inf.propN ? Math.round(inf.propN * 100) / 100 : '', c.origem || '',
          it.inicioEm ? fmtData(it.inicioEm) : '', it.href || ''].map(csvCampo).join(';'));
      });
      var blob = new Blob(['\ufeff' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kanban_' + slug(col.name).replace(/^m_/, '') + '_' + ddmmaaaa(new Date()).replace(/\//g, '-') + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      var semContato = itens.filter(function (it) { var c = out[it.num]; return !(c && (c.tel || c.email)); }).length;
      out = null;                                             // descarta os contatos
      botao.disabled = false; botao.textContent = txt0;
      if (semContato) setTimeout(function () { alert(semContato + ' item(ns) sa\u00edram sem telefone/e-mail: o export do Zeev n\u00e3o trouxe esses dados (permiss\u00e3o ou fluxo).'); }, 300);
    }
  }

  // \u2550\u2550\u2550 FINANCEIRO \u00b7 FECHADOS E PAGOS NO DIA \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // "Pago" = a tarefa de pagamento/comprovante da negocia\u00e7\u00e3o foi FINALIZADA no per\u00edodo (log do Zeev).
  // Data de Assinatura = finaliza\u00e7\u00e3o da \u00faltima tarefa de assinatura. Valores v\u00eam do formul\u00e1rio.
  // A planilha sai no modelo de importa\u00e7\u00e3o do financeiro (aba "Ativos").
  var FIN_CFG = {
    tarefaPago: /auditar\s+pagamento|comprovante|pagamento|pago\b/i,
    tarefaCompra: /acompanhar\s+finaliza[c\u00e7][a\u00e3]o\s+da\s+compra/i,   // T27: chegou aqui = comprado e pago
    tarefaAssinatura: /assinatura/i,
    tarefaValidacao: /validar\s+assinatura/i,
    janelaDias: 150                                   // negocia\u00e7\u00f5es abertas at\u00e9 150 dias antes do per\u00edodo
  };
  var FIN = { carregando: false, erro: '', em: null, chave: '', pagos: null, semData: 0, nomesPago: {}, nomesAss: {}, consultas: 0, incompleto: 0, prog: '' };
  function finModo() { var m = ls('lcbKanbanFinModo'); return m === 'relatorio' || m === 'kanban' ? m : 'planilha'; }
  function finDia() { var hoje = new Date(); hoje.setHours(0, 0, 0, 0); return (stInst.finDia && lerData(stInst.finDia)) || hoje; }
  var FIN_FORCA = null;
  function finPeriodo() {
    if (FIN_FORCA) return FIN_FORCA;                    // coluna espelho das Opera\u00e7\u00f5es: m\u00eas pr\u00f3prio, sem mexer na Controladoria
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    if (finModo() === 'relatorio') {                    // l\u00ea o m\u00eas inteiro uma vez; trocar o dia n\u00e3o rel\u00ea o log
      var d = finDia(), fimMes = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return { de: new Date(d.getFullYear(), d.getMonth(), 1), ate: fimMes > hoje ? hoje : fimMes };
    }
    var de = stInst.finDe ? lerData(stInst.finDe) : hoje, ate = stInst.finAte ? lerData(stInst.finAte) : de;
    if (!de) de = hoje; if (!ate || ate < de) ate = de;
    return { de: de, ate: ate };
  }
  function finJanela() {                                      // meses inteiros que cobrem o per\u00edodo
    var P = finPeriodo(), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var de = new Date(P.de.getFullYear(), P.de.getMonth(), 1), fimMes = new Date(P.ate.getFullYear(), P.ate.getMonth() + 1, 0);
    return { de: de, ate: fimMes > hoje ? hoje : fimMes };
  }
  function finChave() { var J = finJanela(); return (LC.base || '') + '|' + ddmmaaaa(J.de) + '|' + ddmmaaaa(J.ate); }
  var CHAVE_FIN = 'lcbkFinCopia';
  function salvarFin() {
    try {
      var ms = function (m) { var o = {}; Object.keys(m || {}).forEach(function (k) { o[k] = m[k] ? +m[k] : 0; }); return o; };
      var t = {}; Object.keys(FIN.t28 || {}).forEach(function (k) { var x = FIN.t28[k]; t[k] = [x.chegada ? +x.chegada : 0, x.final ? +x.final : 0, x.aberta ? 1 : 0]; });
      var dg = FIN.diagPag ? { n: FIN.diagPag.n, andamento: FIN.diagPag.andamento, semData: FIN.diagPag.semData, min: FIN.diagPag.min ? +FIN.diagPag.min : 0,
                              max: FIN.diagPag.max ? +FIN.diagPag.max : 0, sols: FIN.diagPag.sols } : null;
      localStorage.setItem(CHAVE_FIN, JSON.stringify({ v: 2, chave: FIN.chave, em: +FIN.em, compra: ms(FIN.compra), nomesCompra: FIN.nomesCompra, pag: ms(FIN.pag), ass: ms(FIN.ass), val: ms(FIN.val), t28: t,
        nomesPago: FIN.nomesPago, nomesAss: FIN.nomesAss, diagPag: dg }));
    } catch (e) { /* sem espa\u00e7o: segue sem c\u00f3pia */ }
  }
  function restaurarFin() {
    if (FIN.em) return;
    try {
      var c = JSON.parse(localStorage.getItem(CHAVE_FIN) || 'null');
      if (!c || c.v !== 2 || c.chave !== finChave() || Date.now() - c.em > 12 * 3600000) return;
      var dt = function (m) { var o = {}; Object.keys(m || {}).forEach(function (k) { o[k] = m[k] ? new Date(m[k]) : null; }); return o; };
      FIN.compra = dt(c.compra); FIN.nomesCompra = c.nomesCompra || {};
      FIN.pag = dt(c.pag); FIN.ass = dt(c.ass); FIN.val = dt(c.val); FIN.t28 = {};
      Object.keys(c.t28 || {}).forEach(function (k) { var x = c.t28[k]; FIN.t28[k] = { chegada: x[0] ? new Date(x[0]) : null, final: x[1] ? new Date(x[1]) : null, aberta: !!x[2] }; });
      FIN.nomesPago = c.nomesPago || {}; FIN.nomesAss = c.nomesAss || {};
      FIN.diagPag = c.diagPag ? { n: c.diagPag.n, andamento: c.diagPag.andamento, semData: c.diagPag.semData, min: c.diagPag.min ? new Date(c.diagPag.min) : null,
                                 max: c.diagPag.max ? new Date(c.diagPag.max) : null, sols: c.diagPag.sols || {} } : null;
      FIN.chave = c.chave; FIN.em = new Date(c.em); FIN.pagos = []; FIN.daCopia = true;
    } catch (e) { /* c\u00f3pia inv\u00e1lida: l\u00ea de novo */ }
  }
  // Valores do formul\u00e1rio para o financeiro: o export por fluxo corta em 1.000 linhas, e as negocia\u00e7\u00f5es
  // conclu\u00eddas/antigas ficavam de fora. Aqui l\u00ea por per\u00edodo (dividindo at\u00e9 caber), todas as situa\u00e7\u00f5es.
  var FINFORM = { chave: '', carregando: false, em: null, erro: '' };
  // \u2500\u2500 Fechados (PAGO) por DATA DO PAGAMENTO (filtro "Abertas \u2026" na esteira comercial)
  // Data do pagamento = conclus\u00e3o da T31-Auditar Pagamento; sen\u00e3o conclus\u00e3o da T30-Acompanhar Finaliza\u00e7\u00e3o da Compra;
  // sen\u00e3o conclus\u00e3o da solicita\u00e7\u00e3o; sen\u00e3o chegada na T31/T30 (ainda em andamento).
  var PAGOPER = { chave: '', carregando: false, em: null, datas: {}, extra: {}, pend: 0, naoAchadas: [] };
  var PAGO_OPCOES = [['', 'Pagos: pelo per\u00edodo'], ['hoje', 'Pagos hoje'], ['ontem', 'Pagos ontem'], ['7', 'Pagos nos \u00faltimos 7 dias'],
                     ['mes', 'Pagos neste m\u00eas'], ['mesant', 'Pagos no m\u00eas anterior'], ['tudo', 'Pagos: todos']];
  function periodoPorPagamento() {
    if (stInst.pagoPer === 'tudo') return false;
    if (stInst.pagoPer) return true;
    return /^a-/.test(periodoEfetivo() || '');
  }
  function intervaloPagos() { return intervaloPeriodo(stInst.pagoPer ? 'a-' + stInst.pagoPer : periodoEfetivo()); }
  function nomePagos() {
    if (stInst.pagoPer) { var o = PAGO_OPCOES.filter(function (x) { return x[0] === stInst.pagoPer; })[0]; return o ? o[1].toLowerCase() : ''; }
    return nomePeriodo(periodoEfetivo()).replace(/^Abertas /, 'pagas ');
  }
  // Como est\u00e1 a leitura das pagas: a coluna s\u00f3 fica completa quando terminar a busca das
  // negocia\u00e7\u00f5es pagas no per\u00edodo mas abertas em outro m\u00eas (uma consulta por n\u00famero).
  // A coluna de pago s\u00f3 pode ser lida quando a lista, os valores dos formul\u00e1rios e a busca
  // das pagas de outros meses terminaram. Antes disso, o n\u00famero e as somas s\u00e3o parciais.
  // Rede de prote\u00e7\u00e3o: toda negocia\u00e7\u00e3o com pagamento confirmado na T31 TEM que estar em Fechados
  // (PAGO). Se alguma ficar fora, o n\u00famero aparece na barra de status em vez de sumir calado.
  var PAGOFORA = [];
  function conferirPagasForaDaColuna(lidos, L, buckets, colPago) {
    PAGOFORA = [];
    if (!colPago || !buckets[colPago] || FORM.carregando || !FORM.em) return;
    var dentro = {};
    buckets[colPago].forEach(function (it) { dentro[it.num] = 1; });
    lidos.forEach(function (it) {
      if (it.tipo !== 'filho' || dentro[it.num]) return;
      if (parecerPagamento(it.num) === 'sim') PAGOFORA.push(it.num);
    });
  }
  function pagosParcial() {
    return !listaPronta() || LC.carregando || FORM.carregando || FORMP.carregando || PAGOPER.carregando || PAGOPER.pend > 0;
  }
  function statusPagos() {
    if (!listaPronta() || LC.carregando) return ' \u00b7 N\u00daMERO PARCIAL: ainda carregando as negocia\u00e7\u00f5es\u2026';
    if (FORM.carregando || FORMP.carregando) return ' \u00b7 N\u00daMERO PARCIAL: ainda lendo os valores dos formul\u00e1rios\u2026';
    if (PAGOPER.carregando) return ' \u00b7 N\u00daMERO PARCIAL: lendo as datas de pagamento\u2026';
    if (PAGOPER.pend > 0) return ' \u00b7 N\u00daMERO PARCIAL: buscando ' + PAGOPER.pend + ' paga(s) de outros meses\u2026';
    if (FORMX.semValor.length) return ' \u00b7 ' + FORMX.semValor.length + ' sem valor no formul\u00e1rio (conta como opera\u00e7\u00e3o, soma zero): ' + FORMX.semValor.slice(0, 12).join(', ');
    if (PAGOPER.naoAchadas.length) return ' \u00b7 ' + PAGOPER.naoAchadas.length + ' paga(s) n\u00e3o encontrada(s) no Zeev com a sua permiss\u00e3o: ' + PAGOPER.naoAchadas.slice(0, 12).join(', ');
    return '';
  }
  function dataPagamento(it) {
    var dF = (CFG.producao.datasPagas || {})[it.num];               // data do financeiro: manda sobre a do Zeev
    if (dF) { var dd = lerData(dF); if (dd) return dd; }
    var d = PAGOPER.datas[it.num];
    if (d) return d.d;
    if (!it.ativo && it.fimEm) {
      // Rede de prote\u00e7\u00e3o: conclu\u00edda sem perda e sem entrada no log. Acontece quando a negocia\u00e7\u00e3o
      // terminou o fluxo inteiro e nenhum recorte do log a alcan\u00e7ou. Sem isto ela \u00e9 paga pela regra,
      // mas o filtro por data a descarta e ela some de Fechados (PAGO). Ex.: #32762 (22/12/2026).
      // A data de conclus\u00e3o \u00e9 uma aproxima\u00e7\u00e3o: o card mostra "(conclus\u00e3o)" para quem olhar.
      if (!PAGOPER.em) return it.fimEm;                             // sem o log: data de conclus\u00e3o
      var fx = (FORM.porSol || {})[it.num] || {};                   // s\u00f3 com sinal expl\u00edcito de pagamento
      if (parecerPagamento(it.num) === 'sim' || (fx.comprovante && fx.dtConcl)) return it.fimEm;
    }
    return null;
  }
  function carregarPagosPeriodo() {
    if (PAGOPER.carregando || !LC.base || !periodoPorPagamento()) return;
    var r = intervaloPagos(), chave = LC.base + '|' + ddmmaaaa(r.ini) + '|' + ddmmaaaa(r.fim) + '|' + ddmmaaaa(new Date());
    if (PAGOPER.chave === chave && PAGOPER.em && Date.now() - PAGOPER.em.getTime() < 15 * 60000) return;
    PAGOPER.carregando = true; PAGOPER.chave = chave;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var ini = new Date(r.fim.getTime() - 400 * DIA), acc = [], fila = [];
    var enc = '&endBegin=' + encodeURIComponent(ddmmaaaa(r.ini)) + '&endEnd=' + encodeURIComponent(ddmmaaaa(hoje));
    // 4 recortes por fluxo: instancia aberta/encerrada x tarefa aberta/concluida. O 4o (encerrada +
    // tarefa concluida) e o das negociacoes que terminaram o fluxo inteiro: sem ele a T31 delas nunca
    // entra no log, ficam sem data de pagamento e somem de Fechados (PAGO). Ex.: #32762 (22/12/2026).
    fluxosNegociacao().forEach(function (f) {
      fila.push([f, 'S', '', 'S']); fila.push([f, 'S', '', 'N']);
      fila.push([f, 'N', enc, 'S']); fila.push([f, 'N', enc, 'N']);
    });
    var est = { consultas: 0, incompleto: 0, taskStatus: 'S' }, i = 0;
    (function prox() {
      if (i < fila.length) {
        var t = fila[i++]; est.taskStatus = t[3];
        return baixarRecorte(t[0], t[1], ini, hoje, t[2], acc, est).then(prox, prox);
      }
      var por = {};
      acc.forEach(function (x) {
        if (!x.sol) return;
        var nm = nomeTarefa(x.nome), o = por[x.sol] || (por[x.sol] = {});
        if (/auditar pagamento/.test(nm)) { if (x.fin && (!o.t31 || x.fin > o.t31)) o.t31 = x.fin; if (x.rec && (!o.t31r || x.rec > o.t31r)) o.t31r = x.rec; }
        if (/finalizacao da compra/.test(nm)) { if (x.fin && (!o.t30 || x.fin > o.t30)) o.t30 = x.fin; if (x.rec && (!o.t30r || x.rec > o.t30r)) o.t30r = x.rec; }
      });
      // Mesmo crit\u00e9rio da Controladoria: s\u00f3 entra quem CHEGOU na T31-Auditar Pagamento (ou concluiu
      // com comprovante). A T30 N\u00c3O conta. Data: campo do formul\u00e1rio > comprovante > T31.
      var datas = {};
      Object.keys(por).forEach(function (sol) {
        var o = por[sol], f = (FORM.porSol || {})[sol] || {};
        // IGUAL \u00e0 Controladoria: a negocia\u00e7\u00e3o CHEGA na T31-Auditar Pagamento quando o fundo paga,
        // ent\u00e3o a data \u00e9 a CHEGADA na T31, n\u00e3o a finaliza\u00e7\u00e3o dela.
        // Ordem de confian\u00e7a: campo do formul\u00e1rio > conclu\u00edda com comprovante > chegada na T31.
        var pa = parecerPagamento(sol);
        if (pa === 'nao') return;                                   // auditoria apontou problema
        var chegou = pa === 'sim' || o.t31r || o.t31 || (f.comprovante && f.dtConcl);
        if (!chegou) return;
        var d = f.dtPag ? [new Date(f.dtPag), 'formul\u00e1rio']
          : (f.comprovante && f.dtConcl) ? [new Date(f.dtConcl), 'comprovante']
          : [o.t31r || o.t31, 'T31'];
        if (d[0]) datas[sol] = { d: d[0], via: d[1] };
      });
      // Pagas que o log de tarefas n\u00e3o alcan\u00e7a: conclu\u00edda com comprovante, e tamb\u00e9m qualquer uma com
      // "Situa\u00e7\u00e3o do Pagamento" = Confirmado. Sem isto a negocia\u00e7\u00e3o fica fora de PAGOPER.datas, nunca
      // entra na busca por n\u00famero e some da coluna quando n\u00e3o veio na lista. Ex.: #32762 (22/12/2026).
      Object.keys(FORM.porSol || {}).forEach(function (sol) {
        var f = FORM.porSol[sol];
        if (datas[sol] || !f) return;
        var conf = parecerPagamento(sol) === 'sim';
        if (!conf && !(f.comprovante && f.dtConcl)) return;
        var dd = f.dtPag ? new Date(f.dtPag) : (f.dtConcl ? new Date(f.dtConcl) : null);
        if (dd && !isNaN(dd.getTime())) datas[sol] = { d: dd, via: f.dtPag ? 'formul\u00e1rio' : 'comprovante' };
      });
      PAGOPER.datas = datas; PAGOPER.em = new Date(); PAGOPER.carregando = false; acc = null;
      buscarPagosFora(r);
      renderInst();
    })();
  }
  function buscarPagosFora(r) {                                      // pagas no per\u00edodo, mas abertas em outro m\u00eas (n\u00e3o carregadas)
    var carregados = {}, fim1 = new Date(r.fim.getTime() + DIA);
    (LC.completo ? LC.completo.itens : []).forEach(function (it) { carregados[it.num] = 1; });
    var ign = CFG.producao.pagasIgnoradas || [];
    var faltam = Object.keys(PAGOPER.datas).filter(function (s) {
      var d = PAGOPER.datas[s].d;
      return d >= r.ini && d < fim1 && !carregados[s] && !PAGOPER.extra[s] && ign.indexOf(String(s)) === -1;
    }).slice(0, 300);
    PAGOPER.pend = faltam.length; PAGOPER.naoAchadas = [];
    if (!faltam.length || !LC.base) { renderInst(); return; }
    var feitas = 0;
    var tarefas = faltam.map(function (sol) {
      // Uma consulta por negocia\u00e7\u00e3o. Quando o Zeev recusa (fila cheia), tenta de novo at\u00e9 2 vezes
      // antes de desistir \u2014 sen\u00e3o um erro de rede vira \"paga n\u00e3o encontrada\" e some da coluna.
      return function () {
        var tent = 0;
        function uma() {
          var u = new URL(LC.base);
          ['codFlowsOrServices', 'flowStatus', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
          u.searchParams.set('keyword', sol); u.searchParams.set('pagenumber', '1'); u.searchParams.set('recordsperpage', '25');
          return getJson(nossa(u.href)).then(function (j) {
            ((j && j.success && j.success.itens) || []).forEach(function (x) { var it = daApi(x); if (it.num === sol) PAGOPER.extra[sol] = it; });
            if (!PAGOPER.extra[sol] && PAGOPER.naoAchadas.indexOf(sol) === -1) PAGOPER.naoAchadas.push(sol);
          }).catch(function () {
            if (++tent < 3) return new Promise(function (r) { setTimeout(r, 400 * tent); }).then(uma);
            if (PAGOPER.naoAchadas.indexOf(sol) === -1) PAGOPER.naoAchadas.push(sol);
          });
        }
        return uma().then(function () {
          PAGOPER.pend = faltam.length - (++feitas);
          if (feitas % 3 === 0) renderInst();                     // a coluna vai enchendo \u00e0 vista
        });
      };
    });
    emParalelo(tarefas, 3).then(function () { PAGOPER.pend = 0; renderInst(); });
  }
  // Propostas enviadas hoje: negocia\u00e7\u00f5es com a tarefa "Apresentar Proposta\u2026" recebida ou finalizada hoje (log do Zeev)
  var PHOJE = { chave: '', carregando: false, em: null, sols: {} };
  // tarefas em que o vendedor/diretoria FAZ a proposta (ao finalizar, a proposta foi feita)
  var RE_FAZ_PROPOSTA = /negociar compra|gerar .*proposta|nova proposta|segunda proposta|proposta corrigida|proposta diretor financeiro/;
  function carregarPropostasHoje() {
    if (PHOJE.carregando || !LC.base) return;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var chave = LC.base + '|' + ddmmaaaa(hoje);
    if (PHOJE.chave === chave && PHOJE.em && Date.now() - PHOJE.em.getTime() < 10 * 60000) return;
    PHOJE.carregando = true; PHOJE.chave = chave;
    var ini = new Date(hoje.getTime() - 180 * DIA), amanha = new Date(hoje.getTime() + DIA), acc = [];
    var hj = '&endBegin=' + encodeURIComponent(ddmmaaaa(hoje)) + '&endEnd=' + encodeURIComponent(ddmmaaaa(hoje));
    var fila = [];
    fluxosNegociacao().forEach(function (f) { fila.push([f, 'S', '', 'N']); fila.push([f, 'S', '', 'S']); fila.push([f, 'N', hj, 'S']); });
    var est = { consultas: 0, incompleto: 0, taskStatus: 'S' }, i = 0;
    (function prox() {
      if (i >= fila.length) {
        var sols = {}, vistoInst = {};
        acc.forEach(function (x) {
          var nm = nomeTarefa(x.nome);
          if (!x.sol || !RE_FAZ_PROPOSTA.test(nm)) return;
          if (!(x.fin && x.fin >= hoje && x.fin < amanha)) return;       // finalizada hoje = proposta feita
          if (vistoInst[x.inst]) return; vistoInst[x.inst] = 1;
          var r = sols[x.sol] || (sols[x.sol] = { hora: x.fin, n: 0, tarefa: x.nome });
          r.n++; if (x.fin > r.hora) { r.hora = x.fin; r.tarefa = x.nome; }
        });
        PHOJE.sols = sols; PHOJE.em = new Date(); PHOJE.carregando = false; acc = null;
        buscarPropostasFora();
        return renderInst();
      }
      var t = fila[i++]; est.taskStatus = t[3];
      baixarRecorte(t[0], t[1], ini, hoje, t[2], acc, est).then(prox, prox);
    })();
  }
  function buscarPropostasFora() {
    var carregados = {};
    (LC.completo ? LC.completo.itens : []).forEach(function (it) { carregados[it.num] = 1; });
    PHOJE.extra = PHOJE.extra || {};
    var faltam = Object.keys(PHOJE.sols).filter(function (s) { return !carregados[s] && !PHOJE.extra[s]; }).slice(0, 80);
    if (!faltam.length || !LC.base) return;
    var i = 0;
    (function prox() {
      if (i >= faltam.length) return renderInst();
      var sol = faltam[i++], u = new URL(LC.base);
      ['codFlowsOrServices', 'flowStatus', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
      u.searchParams.set('keyword', sol); u.searchParams.set('pagenumber', '1'); u.searchParams.set('recordsperpage', '60');   // 10 era pouco: o numero cai em outros campos e a certa ficava fora
      getJson(nossa(u.href)).then(function (j) {
        ((j && j.success && j.success.itens) || []).forEach(function (x) { var it = daApi(x); if (it.num === sol) PHOJE.extra[sol] = it; });
      }).catch(function () { /* segue */ }).then(function () { setTimeout(prox, 150); });
    })();
  }
  function carregarFormFinanceiro() {
    if (FINFORM.carregando || !LC.base) return;
    var J = finJanela(), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var ini = new Date(J.de.getTime() - FIN_CFG.janelaDias * DIA), chave = finChave();
    FINFORM.carregando = true; FINFORM.erro = ''; FINFORM.chave = chave;
    var fl = fluxosNegociacao(), i = 0, por = {};
    (function prox() {
      if (i >= fl.length) {
        FINFORM.carregando = false; FINFORM.em = new Date();
        if (!FORM.em) FORM.em = new Date();
        setTimeout(salvarCache, 0);
        return renderInst();
      }
      lerFormPai(fl[i++], { limpo: true }, ini, hoje, por).then(prox, function (e) { FINFORM.erro = (e && e.message) || 'erro'; prox(); });
    })();
  }
  function carregarFinanceiro() {
    if (FIN.carregando) return;
    var P = finJanela(), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var chave = finChave();
    FIN.carregando = true; FIN.erro = ''; FIN.consultas = 0; FIN.incompleto = 0; FIN.chave = chave;
    var ini = new Date(P.de.getTime() - FIN_CFG.janelaDias * DIA), acc = [];
    var enc = '&endBegin=' + encodeURIComponent(ddmmaaaa(P.de)) + '&endEnd=' + encodeURIComponent(ddmmaaaa(hoje));
    var fila = [];
    // negocia\u00e7\u00f5es em andamento: tarefas finalizadas (S) e tamb\u00e9m as em aberto (N), para pegar quem est\u00e1 parado na etapa de pagamento
    // 4 recortes por fluxo: instancia aberta/encerrada x tarefa aberta/concluida. O 4o (encerrada +
    // tarefa concluida) e o das negociacoes que terminaram o fluxo inteiro: sem ele a T31 delas nunca
    // entra no log, ficam sem data de pagamento e somem de Fechados (PAGO). Ex.: #32762 (22/12/2026).
    fluxosNegociacao().forEach(function (f) {
      fila.push([f, 'S', '', 'S']); fila.push([f, 'S', '', 'N']);
      fila.push([f, 'N', enc, 'S']); fila.push([f, 'N', enc, 'N']);
    });
    var i = 0;
    (function prox() {
      if (i >= fila.length) return fim();
      var t = fila[i++];
      FIN.prog = 'Lendo o log de tarefas (' + i + ' de ' + fila.length + ')\u2026';
      renderInst();
      FIN.taskStatus = t[3];
      baixarRecorte(t[0], t[1], ini, hoje, t[2], acc, FIN).then(prox, function (e) {
        if (t[3] === 'N') return prox();                    // se o Zeev n\u00e3o aceitar "em aberto", segue s\u00f3 com as finalizadas
        FIN.erro = (e && e.message) || 'erro'; fim();
      });
    })();
    function fim() {
      var ate1 = new Date(P.ate.getTime() + DIA), pag = {}, ass = {}, val = {}, t28 = {}, compra = {};
      FIN.diagPag = null; FIN.nomesCompra = {};
      FIN.nomesPago = {}; FIN.nomesAss = {};
      acc.forEach(function (x) {
        if (!x.sol) return;
        if (FIN_CFG.tarefaCompra.test(x.nome || '') && (x.rec || x.fin)) {
          FIN.nomesCompra = FIN.nomesCompra || {};
          FIN.nomesCompra[x.nome] = (FIN.nomesCompra[x.nome] || 0) + 1;
          var dC = x.rec || x.fin;
          if (!compra[x.sol] || dC < compra[x.sol]) compra[x.sol] = dC;     // 1\u00aa chegada na T27 = data da compra
          return;
        }
        // Etapa de pagamento (ex.: "T28-Auditar Pagamento"): a negocia\u00e7\u00e3o CHEGA nela quando o fundo paga.
        // Data = a 1\u00aa chegada (recebimento) da tarefa, finalizada ou n\u00e3o.
        if (FIN_CFG.tarefaPago.test(x.nome || '')) {
          var dg = FIN.diagPag || (FIN.diagPag = { n: 0, andamento: 0, semData: 0, min: null, max: null, sols: {} });
          dg.n++; dg.sols[x.sol] = 1;
          if (!x.fin) dg.andamento++;
          var dd = x.rec || x.fin;
          if (!dd) dg.semData++;
          else { if (!dg.min || dd < dg.min) dg.min = dd; if (!dg.max || dd > dg.max) dg.max = dd; }
        }
        if (FIN_CFG.tarefaPago.test(x.nome || '') && (x.rec || x.fin)) {
          FIN.nomesPago[x.nome] = (FIN.nomesPago[x.nome] || 0) + 1;
          var dP = x.rec || x.fin;
          if (!pag[x.sol] || dP > pag[x.sol]) pag[x.sol] = dP;              // \u00faltima chegada = "Compra Finalizada"
          var t = t28[x.sol] || (t28[x.sol] = { chegada: null, final: null, aberta: false });
          if (!t.chegada || dP > t.chegada) { t.chegada = dP; t.final = x.fin || null; t.aberta = !x.fin; }
        }
        if (!x.fin) return;
        if (FIN_CFG.tarefaAssinatura.test(x.nome || '')) {
          FIN.nomesAss[x.nome] = (FIN.nomesAss[x.nome] || 0) + 1;
          if (!ass[x.sol] || x.fin > ass[x.sol]) ass[x.sol] = x.fin;
          if (FIN_CFG.tarefaValidacao.test(x.nome || '') && (!val[x.sol] || x.fin > val[x.sol])) val[x.sol] = x.fin;
        }
      });
      FIN.pag = pag; FIN.ass = ass; FIN.val = val; FIN.t28 = t28; FIN.compra = compra;
      FIN.pagos = [];                                                     // calculado na tela (finPagos)
      FIN.em = new Date(); FIN.carregando = false; FIN.prog = ''; FIN.daCopia = false;
      acc = null;
      setTimeout(salvarFin, 0);
      renderInst();
    }
  }
  function abrirCalendario(inp) {
    inp.addEventListener('click', function () { try { if (inp.showPicker) inp.showPicker(); } catch (e) { /* navegador antigo */ } });
  }
  // abre a solicita\u00e7\u00e3o no painel (com "Voltar"), como nos cards; Ctrl+clique abre em nova aba
  function hrefDaSolicitacao(sol) {
    var lista = (LC.completo ? LC.completo.itens : []).concat(LB.itens || []), modelo = null;
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].num === sol && lista[i].href) return lista[i].href;
      if (!modelo && lista[i].href && lista[i].href.indexOf(lista[i].num) !== -1) modelo = lista[i];
    }
    return modelo ? modelo.href.split(modelo.num).join(sol) : null;
  }
  var LINKS_SOL = {};
  function buscarLinkSolicitacao(sol) {                       // pergunta ao Zeev pelo n\u00famero (a lista do financeiro \u00e9 m\u00ednima)
    if (LINKS_SOL[sol]) return Promise.resolve(LINKS_SOL[sol]);
    if (!LC.base) return Promise.resolve(null);
    var u = new URL(LC.base);
    ['codFlowsOrServices', 'flowStatus', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
    u.searchParams.set('keyword', sol); u.searchParams.set('pagenumber', '1'); u.searchParams.set('recordsperpage', '60');   // 10 era pouco: o numero cai em outros campos e a certa ficava fora
    return getJson(nossa(u.href)).then(function (j) {
      var lote = (j && j.success && j.success.itens) || [], achou = null;
      lote.forEach(function (x) { var it = daApi(x); if (it.num === sol && it.href) achou = it.href; });
      if (achou) LINKS_SOL[sol] = achou;
      return achou;
    }).catch(function () { return null; });
  }
  function linkSolicitacao(sol, rotulo) {
    var a = el('a', null, rotulo || '#' + sol), u = hrefDaSolicitacao(sol);
    a.href = u || '#';
    a.title = 'Abrir a solicita\u00e7\u00e3o #' + sol + ' (Ctrl+clique: nova aba)';
    a.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var abrir = function (url) { abrirComTecla(e, url, 'Solicita\u00e7\u00e3o #' + sol, function () { location.assign(url); }); };
      var url = hrefDaSolicitacao(sol);
      if (url) return abrir(url);
      buscarLinkSolicitacao(sol).then(function (u) {
        if (u) abrir(u); else alert('N\u00e3o encontrei a solicita\u00e7\u00e3o #' + sol + ' no Zeev. Use a busca do Kanban.');
      });
    });
    return a;
  }
  function brl2(n) { return (Math.round((n || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function finTipo(t) { return /rpv/i.test(t || '') ? 'RPV' : t ? 'PRC' : ''; }
  function finAno(t) {
    t = t || '';
    if (/rpv/i.test(t)) return '-';
    if (/pr[\u00e9e]/i.test(t)) return 'PR\u00c9';
    if (/estrat/i.test(t)) return 'Estrat\u00e9gico';
    var m = t.match(/20\d{2}/); return m ? m[0] : '';
  }
  function finOrigem(inf) {
    var o = lower(inf.origem || ''), c = lower(inf.carteira || '');
    if (/prospec/.test(o)) return 'Prospec\u00e7\u00e3o Ativa';
    if (/trader/.test(o) || /trader/.test(c)) return 'Trader';
    if (/relacion/.test(o)) return 'Relacionamento';
    if (c || /carteira/.test(o)) return 'Carteira';
    if (/lead|ads|an[u\u00fa]ncio|site/.test(o)) return 'ADS';
    return inf.origem || '';
  }
  function finCategoria(t) {
    t = t || '';
    if (/rpv/i.test(t)) return 'RPV';
    if (/pr[\u00e9e]/i.test(t)) return 'Pr\u00e9 Precat\u00f3rio';
    var m = t.match(/20\d{2}/); if (m) return 'Precat\u00f3rio ' + m[0];
    if (/estrat/i.test(t)) return 'Estrat\u00e9gico';
    return t || 'Sem tipo';
  }
  function finFundo(f) { return /2|ii/i.test(f || '') ? 'II' : /1|i/i.test(f || '') ? 'I' : ''; }
  function primeiroNome(n) { return clean(n || '').split(/\s+/)[0] || ''; }
  // Pago no per\u00edodo = tarefa de pagamento/comprovante finalizada no per\u00edodo, OU (regra do fundo)
  // assinaturas aprovadas no formul\u00e1rio, com a \u00faltima tarefa de assinatura finalizada no per\u00edodo.
  // Ordem de confian\u00e7a da data de compra: 1) campo "data do pagamento" no formul\u00e1rio;
  // 2) tarefa de pagamento/comprovante finalizada; 3) assinatura validada + n\u00ba de proposta enviado ao fundo.
  function finPagos() {
    if (!FIN.pag) return [];
    var P = finPeriodo(), de = P.de, ate1 = new Date(P.ate.getTime() + DIA);
    var vistos = {}, out = [], sols = Object.keys(FIN.compra || {}).concat(Object.keys(FIN.pag), Object.keys(FIN.ass || {}));
    FIN.soAssinatura = 0; FIN.semEtapa = 0; FIN.emAuditoria = 0;
    Object.keys(FORM.porSol).forEach(function (k) { var x = FORM.porSol[k]; if (x.dtPag || (x.comprovante && x.dtConcl)) sols.push(k); });
    sols.forEach(function (sol) {
      if (vistos[sol]) return; vistos[sol] = 1;
      var f = FORM.porSol[sol] || {}, d = null, via = '';
      // ordem: campo > conclu\u00edda com comprovante (bateu com o fundo: 1924 em 10/11) > T27 > T28
      if (f.dtPag) { d = new Date(f.dtPag); via = 'campo'; }
      else if (f.comprovante && f.dtConcl) { d = new Date(f.dtConcl); via = 'conclusao'; }
      else if (FIN.pag[sol]) { d = FIN.pag[sol]; via = 'pagamento'; }
      else if (f.assOk && f.nProp && /[1-9]/.test(f.nProp) && (FIN.val[sol] || FIN.ass[sol])) {
        var dA = FIN.val[sol] || FIN.ass[sol];                 // assinatura validada N\u00c3O \u00e9 pagamento: s\u00f3 conta no aviso
        if (dA >= de && dA < ate1) FIN.soAssinatura = (FIN.soAssinatura || 0) + 1;
      }
      // Portão: o parecer da auditoria (campo "Situa\u00e7\u00e3o do Pagamento" da T31) manda. Sem o campo
      // preenchido, vale o crit\u00e9rio antigo: chegou na T31 ou concluiu com comprovante. A T30 n\u00e3o conta.
      var pa = parecerPagamento(sol), t31ab = FIN.t28 && FIN.t28[sol] && FIN.t28[sol].aberta;
      if (pa === 'nao' || (t31ab && pa !== 'sim')) { FIN.emAuditoria = (FIN.emAuditoria || 0) + 1; d = null; }
      var chegou = pa === 'sim' || FIN.pag[sol] || (f.comprovante && f.dtConcl);
      if (d && !chegou) { FIN.semEtapa = (FIN.semEtapa || 0) + 1; d = null; }
      if (d && d >= de && d < ate1) out.push({ sol: sol, pago: d, assin: FIN.ass[sol] || null, via: via });
    });
    return out;
  }
  function valoresFundo(sol, inf) {
    var f = FORM.porSol[sol] || {};
    var inf0 = inf || {}, fixo = f.vPagoFundo || (CFG.producao.valoresPagos || {})[sol];
    if (fixo) {                                                  // campo "Valor pago pelo fundo" (T31) ou lista do financeiro
      var r0 = valoresFundoRegra(sol, inf0, f);
      return { face: r0.face, pago: fixo, fixo: true, calculado: r0.pago };
    }
    return valoresFundoRegra(sol, inf0, f);
  }
  function valoresFundoRegra(sol, inf, f) {
    // a parte negociada (autor, advogado contratual ou sucumbencial) \u00e9 a que tem proposta preenchida
    var P2 = f.partes, parte = P2 && ['autor', 'contratual', 'sucumbencial'].map(function (k) { return P2[k]; })
      .filter(function (x) { return x && x.pp && x.face; })[0];
    if (parte) {
      var ok = function (v) { return v > 0 && v < parte.face * 0.95; };       // proposta tem des\u00e1gio: \u2265 95% da face \u00e9 valor corrigido
      var pago = 0;
      if (parte === P2.autor && (parte.apAutor || parte.apDEx || parte.apSP)) {
        // conferido com 47 opera\u00e7\u00f5es do relat\u00f3rio do financeiro: 41 exatas (87%)
        if (parte.apDEx) pago = parte.neg.slice(0, 3).filter(ok)[0] || parte.pp;               // negociado com o Diretor Executivo
        else if (parte.apSP) pago = ok(parte.sp) ? parte.sp : parte.pp;                       // 2\u00aa proposta aprovada
        else pago = ok(parte.corr) && parte.pp && Math.abs(parte.corr - parte.pp) / parte.pp < 0.05 ? parte.corr : parte.pp;   // 1\u00aa proposta aprovada
      }
      if (!pago) pago = (parte.neg || []).filter(ok)[0] || (ok(parte.pp) ? parte.pp : 0) || inf.propN || 0;
      return { face: parte.face, pago: pago };
    }
    var face = f.fVFA || f.fVTA || inf.faceN || 0;
    var valido = function (v) { return v > 0 && (!face || v < face - 1.5); };   // proposta \u00e9 menor que a face
    var pago = valido(f.fVSP) ? f.fVSP : valido(f.fVPP) ? f.fVPP : (inf.propN || 0);
    return { face: face, pago: pago };
  }
  function linhasFinanceiro() {
    return finPagos().map(function (p) {
      var it = { num: p.sol, info: {} }; enriquecer(it);
      var inf = it.info, vf = valoresFundo(p.sol, inf);
      inf = Object.assign({}, inf, { propN: vf.pago, faceN: vf.face });
      return {
        sol: p.sol, pagoEm: p.pago,
        cols: [ddmmaaaa(p.pago), inf.nProp || '', inf.propN ? brl2(inf.propN) : '', inf.faceN ? brl2(inf.faceN) : '', inf.dtAtu || '',
               finTipo(inf.tipo), finAno(inf.tipo), finOrigem(inf), primeiroNome(inf.dono), finFundo(inf.fundo), p.assin ? ddmmaaaa(p.assin) : ''],
        pagoN: inf.propN || 0, faceN: inf.faceN || 0, temForm: !!FORM.porSol[p.sol], via: p.via,
        cat: finCategoria(inf.tipo), tipo: finTipo(inf.tipo), ano: finAno(inf.tipo), nProp: inf.nProp || '',
        vend: primeiroNome(inf.dono), fundo: finFundo(inf.fundo)
      };
    }).sort(function (a, b) { return a.pagoEm - b.pagoEm || (+a.cols[1] || 0) - (+b.cols[1] || 0); });
  }
  var FIN_CAB = ['Data de Compra', 'Proposta', 'Valor Pago', 'Valor de Face', 'Data de atualiza\u00e7\u00e3o', 'Tipo', 'Ano', 'Origem', 'Vendedor', 'Fundo', 'Data de Assinatura'];
  function baixarArquivo(nome, blob) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  // \u2500\u2500 XLSX m\u00ednimo (zip sem compress\u00e3o), sem bibliotecas externas
  var CRC_T = null;
  function crc32(b) {
    if (!CRC_T) { CRC_T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = CRC_T[(x ^ b[i]) & 0xFF] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0;
  }
  function zipar(arqs) {
    var enc = new TextEncoder(), partes = [], central = [], ofs = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    arqs.forEach(function (a) {
      var nome = enc.encode(a[0]), dados = enc.encode(a[1]), crc = crc32(dados);
      var loc = [].concat([0x50, 0x4B, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(dados.length), u32(dados.length), u16(nome.length), u16(0));
      partes.push(new Uint8Array(loc), nome, dados);
      central.push([].concat([0x50, 0x4B, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(dados.length), u32(dados.length),
        u16(nome.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(ofs)), nome);
      ofs += loc.length + nome.length + dados.length;
    });
    var tamC = 0, cen = [];
    for (var i = 0; i < central.length; i += 2) { cen.push(new Uint8Array(central[i]), central[i + 1]); tamC += central[i].length + central[i + 1].length; }
    var fimC = new Uint8Array([].concat([0x50, 0x4B, 5, 6], u16(0), u16(0), u16(arqs.length), u16(arqs.length), u32(tamC), u32(ofs), u16(0)));
    return new Blob(partes.concat(cen, [fimC]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function gerarXlsx(linhas) {
    var col = function (i) { return String.fromCharCode(65 + i); };
    var rows = [FIN_CAB].concat(linhas).map(function (r, ri) {
      return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
        return '<c r="' + col(ci) + (ri + 1) + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t>' + xmlEsc(v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    return zipar([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Ativos" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'],
      ['xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="11" width="18" customWidth="1"/></cols><sheetData>' + rows + '</sheetData></worksheet>']
    ]);
  }
  function notaFinanceiro(linhas) {
    var notas = [];
    var nP = Object.keys(FIN.nomesPago || {}), nA = Object.keys(FIN.nomesAss || {}), nC = Object.keys(FIN.nomesCompra || {});
    notas.push('Tarefa de compra no log: ' + (nC.length ? nC.join(' \u00b7 ') : 'nenhuma'));
    var conta = function (v) { return linhas.filter(function (l) { return l.via === v; }).length; };
    notas.push('Crit\u00e9rio (s\u00f3 a partir da T31): ' + conta('campo') + ' pela data do pagamento no formul\u00e1rio \u00b7 ' +
      conta('pagamento') + ' pela chegada na Auditoria (T31) \u00b7 ' +
      conta('conclusao') + ' conclu\u00eddas com comprovante');
    var nCampoV = linhas.filter(function (l) { return (FORM.porSol[l.sol] || {}).vPagoFundo; }).length;
    notas.push('Valor pago: ' + nCampoV + ' de ' + linhas.length + ' pelo campo "Valor pago pelo fundo" (T31); os demais estimados pelo formul\u00e1rio');
    if (FIN.semEtapa) notas.push(FIN.semEtapa + ' com data de pagamento no formul\u00e1rio, mas que ainda n\u00e3o chegaram na T31-Auditar Pagamento (n\u00e3o inclu\u00eddas)');
    if (FIN.emAuditoria) notas.push(FIN.emAuditoria + ' com pagamento n\u00e3o confirmado na auditoria (T31) \u2014 n\u00e3o inclu\u00eddas');
    if (FIN.soAssinatura) notas.push(FIN.soAssinatura + ' negocia\u00e7\u00e3o(\u00f5es) com assinatura validada no per\u00edodo, sem confirma\u00e7\u00e3o de pagamento no Zeev (n\u00e3o inclu\u00eddas)');
    notas.push('Tarefas de pagamento no log: ' + (nP.length ? nP.join(' \u00b7 ') : 'nenhuma'));
    var dg = FIN.diagPag;
    if (dg) notas.push('Etapa de pagamento: ' + dg.n + ' registro(s) em ' + Object.keys(dg.sols).length + ' negocia\u00e7\u00e3o(\u00f5es), ' + dg.andamento + ' em andamento, ' +
      dg.semData + ' sem data' + (dg.min ? ', chegadas de ' + ddmmaaaa(dg.min) + ' a ' + ddmmaaaa(dg.max) : ''));
    notas.push('Tarefas de assinatura no log: ' + (nA.length ? nA.join(' \u00b7 ') : 'nenhuma'));
    if (FINFORM.carregando) notas.push('Lendo os formul\u00e1rios das negocia\u00e7\u00f5es do per\u00edodo (valores e datas)\u2026');
    else if (FINFORM.em) {
      var nCc = 0, nF = 0; Object.keys(FORM.porSol).forEach(function (k) { var x = FORM.porSol[k]; nF++; if (x.comprovante && x.dtConcl) nCc++; });
      notas.push('Formul\u00e1rios lidos: ' + fmtN(nF) + ' (' + nCc + ' conclu\u00eddas com comprovante)' + (FINFORM.erro ? ' \u00b7 erro: ' + FINFORM.erro : ''));
    }
    if (!FORM.em) notas.push('Aguarde "lendo valores das negocia\u00e7\u00f5es\u2026": o crit\u00e9rio das assinaturas depende do formul\u00e1rio.');
    if (linhas.some(function (l) { return !l.temForm; })) notas.push('Linhas em cinza: valores do formul\u00e1rio ainda n\u00e3o lidos.');
    if (FIN.incompleto) notas.push('Aten\u00e7\u00e3o: parte do log veio cortada pelo Zeev (' + FIN.incompleto + ' dia(s) com mais de 1.000 tarefas).');
    return el('p', 'lcbk-fin-nota', notas.join('  |  '));
  }
  function renderRelatorioDiario(box, linhas) {
    var dia = finDia(), dDia = ddmmaaaa(dia), mesTxt = ('0' + (dia.getMonth() + 1)).slice(-2) + '/' + dia.getFullYear();
    var ateDia = new Date(dia.getTime() + DIA);
    linhas = linhas.filter(function (l) { return l.pagoEm < ateDia; });          // m\u00eas at\u00e9 o dia escolhido
    var doDia = linhas.filter(function (l) { return ddmmaaaa(l.pagoEm) === dDia; });
    var ordem = ['Precat\u00f3rio 2026', 'Precat\u00f3rio 2027', 'Precat\u00f3rio 2028', 'Precat\u00f3rio 2029', 'Pr\u00e9 Precat\u00f3rio', 'Estrat\u00e9gico', 'RPV'];
    var cartao = function (titulo, lista) {
      var c = el('div', 'lcbk-rd-card');
      c.appendChild(el('h4', null, titulo));
      c.appendChild(el('small', null, 'N\u00famero de compras'));
      c.appendChild(el('div', 'lcbk-rd-n', fmtN(lista.length)));
      var cats = {};
      lista.forEach(function (l) { var k = l.cat; (cats[k] = cats[k] || { n: 0, v: 0 }).n++; cats[k].v += l.pagoN; });
      var ks = Object.keys(cats).sort(function (a, b) { var ia = ordem.indexOf(a), ib = ordem.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      var tb = el('div', 'lcbk-rd-cats');
      ks.forEach(function (k) {
        var l1 = el('div'); var e = el('span'); e.appendChild(el('b', null, String(cats[k].n))); e.appendChild(document.createTextNode(' ' + k));
        l1.appendChild(e); l1.appendChild(el('span', 'v', 'R$ ' + brl2(cats[k].v))); tb.appendChild(l1);
      });
      c.appendChild(tb);
      var tot = el('div', 'lcbk-rd-tot');
      var t1 = el('div'); t1.appendChild(el('small', null, 'Capital pago')); t1.appendChild(el('strong', null, 'R$ ' + brl2(lista.reduce(function (a, l) { return a + l.pagoN; }, 0))));
      var t2 = el('div'); t2.appendChild(el('small', null, 'Valor de face')); t2.appendChild(el('strong', null, 'R$ ' + brl2(lista.reduce(function (a, l) { return a + l.faceN; }, 0))));
      tot.appendChild(t1); tot.appendChild(t2); c.appendChild(tot);
      return c;
    };
    var cards = el('div', 'lcbk-rd-cards');
    cards.appendChild(cartao('Compras do m\u00eas \u00b7 ' + mesTxt, linhas));
    cards.appendChild(cartao('Compras do dia \u00b7 ' + dDia, doDia));
    var info = el('div', 'lcbk-rd-card is-info');
    info.appendChild(el('h4', null, 'Compet\u00eancia'));
    info.appendChild(el('div', 'lcbk-rd-comp', '01/' + mesTxt + ' a ' + dDia));
    info.appendChild(el('h4', null, 'Fonte'));
    info.appendChild(el('p', null, 'Zeev \u00b7 negocia\u00e7\u00f5es com a tarefa de pagamento finalizada. Compare com o relat\u00f3rio do fundo.'));
    cards.appendChild(info);
    box.appendChild(cards);
    box.appendChild(el('h3', 'lcbk-rd-h', 'Compras de ' + dDia + ' \u2014 ' + doDia.length + ' ativo(s) \u00b7 FIDC LCB I & II'));
    var sc = el('div', 'lcbk-fin-sc'), t = el('table', 'lcbk-rd-t'), th = el('tr');
    ['N\u00ba Prop.', 'Tipo', 'Ano', 'Dt. Compra', 'Vl. Pago', 'Vl. Face', 'Des\u00e1gio Pago/Face', 'Vendedor', 'Fundo', 'Dt. Assinatura', 'Solicita\u00e7\u00e3o']
      .forEach(function (c, i) { th.appendChild(el('th', i >= 4 && i <= 6 ? 'num' : '', c)); });
    var thead = el('thead'); thead.appendChild(th); t.appendChild(thead);
    var tb = el('tbody');
    if (!doDia.length) { var tr0 = el('tr'), td0 = el('td', 'lcbk-fin-vazio', 'Nenhuma compra paga em ' + dDia + '.'); td0.colSpan = 11; tr0.appendChild(td0); tb.appendChild(tr0); }
    doDia.forEach(function (l) {
      var tr = el('tr', l.temForm ? '' : 'is-falta');
      tr.appendChild(el('td', 'mono', l.nProp || '\u2014'));
      var tdT = el('td'); tdT.appendChild(el('span', 'lcbk-rd-chip is-' + (l.tipo || 'x').toLowerCase(), l.tipo || '\u2014')); tr.appendChild(tdT);
      tr.appendChild(el('td', 'mono', l.ano === '-' ? '\u2014' : (l.ano || '\u2014')));
      tr.appendChild(el('td', 'mono', ddmmaaaa(l.pagoEm)));
      tr.appendChild(el('td', 'num mono', l.pagoN ? 'R$ ' + brl2(l.pagoN) : '\u2014'));
      tr.appendChild(el('td', 'num mono', l.faceN ? 'R$ ' + brl2(l.faceN) : '\u2014'));
      tr.appendChild(el('td', 'num mono', l.pagoN && l.faceN ? brl2((1 - l.pagoN / l.faceN) * 100) + '%' : '\u2014'));
      tr.appendChild(el('td', null, l.vend || '\u2014'));
      tr.appendChild(el('td', 'mono', l.fundo || '\u2014'));
      tr.appendChild(el('td', 'mono', l.cols[10] || '\u2014'));
      var td = el('td'); td.appendChild(linkSolicitacao(l.sol)); tr.appendChild(td);
      tr.classList.add('is-clic'); tr.addEventListener('click', function (e) { var a = tr.querySelector('a'); if (a && e.target !== a) a.click(); });
      tb.appendChild(tr);
    });
    if (doDia.length) {
      var trT = el('tr', 'is-total'), tdL = el('td', null, 'Total (' + doDia.length + ' ativos)'); tdL.colSpan = 4; trT.appendChild(tdL);
      trT.appendChild(el('td', 'num mono', 'R$ ' + brl2(doDia.reduce(function (a, l) { return a + l.pagoN; }, 0))));
      trT.appendChild(el('td', 'num mono', 'R$ ' + brl2(doDia.reduce(function (a, l) { return a + l.faceN; }, 0))));
      var td5 = el('td'); td5.colSpan = 5; trT.appendChild(td5);
      tb.appendChild(trT);
    }
    t.appendChild(tb); sc.appendChild(t); box.appendChild(sc);
    return doDia;
  }
  function renderFinanceiro() {
    if (!uiI.fin) return;
    var ativo = layoutInstAtivo() === 'financeiro';
    uiI.fin.style.display = ativo ? '' : 'none';
    if (!ativo) return;
    restaurarFin();
    var P = finPeriodo(), chave = finChave();
    if (!FINFORM.carregando && LC.base && FINFORM.chave !== chave) setTimeout(carregarFormFinanceiro, 0);
    if (!FIN.carregando && LC.base && (FIN.chave !== chave || !FIN.em || Date.now() - FIN.em.getTime() > 10 * 60000) && !(FIN.erro && FIN.chave === chave)) setTimeout(carregarFinanceiro, 0);
    var box = el('div', 'lcbk-fin');
    var topo = el('div', 'lcbk-fin-top');
    topo.appendChild(el('h2', null, finModo() === 'relatorio' ? 'Relat\u00f3rio Di\u00e1rio \u00b7 FIDC LCB I & II' : finModo() === 'kanban' ? 'Controladoria \u00b7 auditoria de pagamento' : 'Controladoria \u00b7 fechados e pagos'));
    var modos = el('div', 'lcbk-seg-wrap');
    [['kanban', 'Kanban (auditoria)'], ['planilha', 'Planilha de importa\u00e7\u00e3o'], ['relatorio', 'Relat\u00f3rio di\u00e1rio']].forEach(function (m) {
      var b = el('button', 'lcbk-seg' + (finModo() === m[0] ? ' is-on' : ''), m[1]); b.type = 'button';
      b.addEventListener('click', function () { ls('lcbKanbanFinModo', m[0]); renderInst(); });
      modos.appendChild(b);
    });
    topo.appendChild(modos);
    var per = el('div', 'lcbk-fin-per');
    if (finModo() === 'relatorio') {
      var hj = new Date(); hj.setHours(0, 0, 0, 0);
      var isoD = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
      [['Hoje', hj], ['Ontem', new Date(hj.getTime() - DIA)]].forEach(function (x) {
        var b = el('button', 'lcbk-btn' + (ddmmaaaa(x[1]) === ddmmaaaa(finDia()) ? ' is-on' : ''), x[0]); b.type = 'button';
        b.addEventListener('click', function () { stInst.finDia = ddmmaaaa(x[1]); renderInst(); }); per.appendChild(b);
      });
      per.appendChild(el('span', null, 'Dia:'));
      var dD = el('input', 'lcbk-select'); dD.type = 'date'; dD.value = isoD(finDia()); abrirCalendario(dD);
      dD.addEventListener('change', function () { if (dD.value) { stInst.finDia = dD.value.split('-').reverse().join('/'); renderInst(); } });
      per.appendChild(dD);
    } else {
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var atalho = function (rot, de, ate) {
      var b = el('button', 'lcbk-btn' + (ddmmaaaa(de) === ddmmaaaa(P.de) && ddmmaaaa(ate) === ddmmaaaa(P.ate) ? ' is-on' : ''), rot);
      b.type = 'button'; b.addEventListener('click', function () { stInst.finDe = ddmmaaaa(de); stInst.finAte = ddmmaaaa(ate); renderInst(); });
      per.appendChild(b);
    };
    atalho('Hoje', hoje, hoje);
    atalho('Ontem', new Date(hoje.getTime() - DIA), new Date(hoje.getTime() - DIA));
    atalho('M\u00eas', new Date(hoje.getFullYear(), hoje.getMonth(), 1), hoje);
    var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    var dDe = el('input', 'lcbk-select'); dDe.type = 'date'; dDe.value = iso(P.de); dDe.title = 'de'; abrirCalendario(dDe);
    var dAte = el('input', 'lcbk-select'); dAte.type = 'date'; dAte.value = iso(P.ate); dAte.title = 'at\u00e9'; abrirCalendario(dAte);
    var mudar = function () {
      var a = dDe.value ? dDe.value.split('-').reverse().join('/') : '', b = dAte.value ? dAte.value.split('-').reverse().join('/') : a;
      if (a) { stInst.finDe = a; stInst.finAte = b; renderInst(); }
    };
    dDe.addEventListener('change', mudar); dAte.addEventListener('change', mudar);
    per.appendChild(dDe); per.appendChild(el('span', null, 'at\u00e9')); per.appendChild(dAte);
    }
    topo.appendChild(per);
    box.appendChild(topo);
    var linhas = FIN.pagos ? linhasFinanceiro() : [];
    if (finModo() === 'kanban') {
      if (FIN.carregando) box.appendChild(el('p', 'lcbk-fin-msg', FIN.prog || 'Lendo o log de tarefas\u2026'));
      else box.appendChild(el('p', 'lcbk-fin-nota', '"Pagamento confirmado" mostra as compras finalizadas (chegada na auditoria, T31) no per\u00edodo escolhido. Clique no card para abrir a negocia\u00e7\u00e3o.'));
      var assinK = ['kanban', stInst.finDe, stInst.finAte, FIN.carregando, FIN.prog, FIN.em && FIN.em.getTime()].join('|');
      if (uiI.fin.__assin === assinK && uiI.fin.firstChild) return;
      uiI.fin.__assin = assinK; uiI.fin.replaceChildren(box);
      return;
    }
    var sub = ddmmaaaa(P.de) === ddmmaaaa(P.ate) ? ddmmaaaa(P.de) : ddmmaaaa(P.de) + ' a ' + ddmmaaaa(P.ate);
    var temDados = FIN.pag && FIN.chave === chave;
    if (FINFORM.carregando && !FIN.carregando) box.appendChild(el('p', 'lcbk-fin-msg', 'Lendo os formul\u00e1rios das negocia\u00e7\u00f5es do per\u00edodo (valores, comprovante e conclus\u00e3o)\u2026 a lista vai se completar sozinha.'));
    if (FIN.carregando) box.appendChild(el('p', 'lcbk-fin-msg', temDados ? 'Atualizando\u2026 (mostrando a \u00faltima leitura, de ' + FIN.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ')' : (FIN.prog || 'Lendo o log de tarefas\u2026')));
    else if (FIN.erro) box.appendChild(el('p', 'lcbk-fin-msg is-erro', 'N\u00e3o foi poss\u00edvel ler o log de tarefas (' + FIN.erro + ').'));
    if (FIN.pagos && (temDados || !FIN.carregando) && finModo() === 'relatorio') {
      box.classList.add('is-relatorio');
      var doDiaR = renderRelatorioDiario(box, linhas);
      var acR = el('div', 'lcbk-fin-acoes');
      var nomeR = 'LCB_Relatorio-Diario_' + ddmmaaaa(finDia()).replace(/\//g, '-') + '_FIN';
      var bXR = el('button', 'lcbk-btn is-on', 'Excel do dia (.xlsx)'); bXR.type = 'button';
      bXR.addEventListener('click', function () { baixarArquivo(nomeR + '.xlsx', gerarXlsx(doDiaR.map(function (l) { return l.cols; }))); });
      var bCR = el('button', 'lcbk-btn', 'CSV do dia'); bCR.type = 'button';
      bCR.addEventListener('click', function () {
        var txt = [FIN_CAB].concat(doDiaR.map(function (l) { return l.cols; })).map(function (r) { return r.map(csvCampo).join(';'); }).join('\r\n');
        baixarArquivo(nomeR + '.csv', new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' }));
      });
      var bIR = el('button', 'lcbk-btn', 'Imprimir'); bIR.type = 'button';
      bIR.addEventListener('click', function () { window.print(); });
      [bXR, bCR].forEach(function (b) { b.disabled = !doDiaR.length; acR.appendChild(b); }); acR.appendChild(bIR);
      box.insertBefore(acR, box.children[1]);
      box.appendChild(notaFinanceiro(linhas));
    } else if (FIN.pagos && (temDados || !FIN.carregando)) {
      var soma = function (k) { return linhas.reduce(function (a, l) { return a + l[k]; }, 0); };
      var kpis = el('div', 'lcbk-fin-kpis');
      [['Compras \u00b7 ' + sub, fmtN(linhas.length)], ['Capital pago', 'R$ ' + brl2(soma('pagoN'))], ['Valor de face', 'R$ ' + brl2(soma('faceN'))]].forEach(function (k) {
        var c = el('div', 'lcbk-fin-kpi'); c.appendChild(el('small', null, k[0])); c.appendChild(el('strong', null, k[1])); kpis.appendChild(c);
      });
      box.appendChild(kpis);
      var acoes = el('div', 'lcbk-fin-acoes');
      var nomeArq = 'LCB_Ativos-Pagos_' + sub.replace(/\//g, '-').replace(/ a /, '_a_') + '_FIN';
      var bX = el('button', 'lcbk-btn is-on', 'Excel (.xlsx)'); bX.type = 'button';
      bX.addEventListener('click', function () { baixarArquivo(nomeArq + '.xlsx', gerarXlsx(linhas.map(function (l) { return l.cols; }))); });
      var bC = el('button', 'lcbk-btn', 'CSV'); bC.type = 'button';
      bC.addEventListener('click', function () {
        var txt = [FIN_CAB].concat(linhas.map(function (l) { return l.cols; })).map(function (r) { return r.map(csvCampo).join(';'); }).join('\r\n');
        baixarArquivo(nomeArq + '.csv', new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' }));
      });
      var bP = el('button', 'lcbk-btn', 'Copiar (colar na planilha)'); bP.type = 'button';
      bP.addEventListener('click', function () {
        var txt = [FIN_CAB].concat(linhas.map(function (l) { return l.cols; })).map(function (r) { return r.join('\t'); }).join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { bP.textContent = 'Copiado \u2713'; setTimeout(function () { bP.textContent = 'Copiar (colar na planilha)'; }, 2000); },
          function () { alert('N\u00e3o foi poss\u00edvel copiar. Use o bot\u00e3o Excel ou CSV.'); });
      });
      [bX, bC, bP].forEach(function (b) { b.disabled = !linhas.length; acoes.appendChild(b); });
      box.appendChild(acoes);
      var sc = el('div', 'lcbk-fin-sc'), t = el('table', 'lcbk-mtz lcbk-fin-t'), th = el('tr');
      FIN_CAB.concat(['Solicita\u00e7\u00e3o']).forEach(function (c) { th.appendChild(el('th', null, c)); });
      var thead = el('thead'); thead.appendChild(th); t.appendChild(thead);
      var tb = el('tbody');
      if (!linhas.length) { var tr0 = el('tr'), td0 = el('td', 'lcbk-fin-vazio', 'Nenhuma opera\u00e7\u00e3o paga em ' + sub + '.'); td0.colSpan = 12; tr0.appendChild(td0); tb.appendChild(tr0); }
      linhas.forEach(function (l) {
        var tr = el('tr', l.temForm ? '' : 'is-falta');
        l.cols.forEach(function (v, i) { tr.appendChild(el('td', i === 2 || i === 3 ? 'num' : '', v || '\u2014')); });
        var td = el('td'); td.appendChild(linkSolicitacao(l.sol)); tr.appendChild(td);
        tr.classList.add('is-clic'); tr.addEventListener('click', function (e) { var a = tr.querySelector('a'); if (a && e.target !== a) a.click(); });
        tb.appendChild(tr);
      });
      t.appendChild(tb); sc.appendChild(t); box.appendChild(sc);
      box.appendChild(notaFinanceiro(linhas));
    }
    var assin = [finModo(), stInst.finDe, stInst.finAte, stInst.finDia, FIN.carregando, FIN.prog, FIN.erro, FIN.em && FIN.em.getTime(), FINFORM.carregando, FINFORM.em && FINFORM.em.getTime(),
      FORM.em && FORM.em.getTime(), linhas.length].join('|');
    var foco = document.activeElement;
    if (uiI.fin.__assin === assin && uiI.fin.firstChild) return;            // nada mudou: mant\u00e9m (e o calend\u00e1rio aberto)
    if (foco && uiI.fin.contains(foco) && foco.type === 'date' && uiI.fin.__assin && uiI.fin.__assin.split('|').slice(0, 4).join('|') === assin.split('|').slice(0, 4).join('|')) return;
    uiI.fin.__assin = assin;
    uiI.fin.replaceChildren(box);
  }
  var FORMP = { em: null, chave: '', carregando: false, erro: '' };
  // Executar tarefas (esteira jur\u00eddica): formul\u00e1rios das negocia\u00e7\u00f5es para fundo, valor de face e prioridade.
  // Os fluxos de negocia\u00e7\u00e3o v\u00eam do que o Kanban viu em Acompanhar/Monitorar (salvo no navegador).
  var FORMT = { carregando: false, em: 0 };
  function carregarFormTarefas() {
    if (FORMT.carregando || (FORMT.em && Date.now() - FORMT.em < 30 * 60000)) return;
    FORMT.carregando = true;
    var fl = [];
    try { fl = JSON.parse(ls('lcbkFluxosNeg') || '[]'); } catch (e) { fl = []; }
    // a lista salva pode ter guardado fluxos que N\u00c3O s\u00e3o negocia\u00e7\u00e3o (ex.: 177, salvo em 28/12/2026
    // antes de ser cadastrado). Tira todo fluxo que o CFG conhece com outro papel.
    var naoNeg = CFG.producao.fluxos.filter(function (f) { return f[2] !== 'filho'; }).map(function (f) { return f[0]; });
    fl = fl.filter(function (f) { return naoNeg.indexOf(f[0]) === -1; });
    if (!fl.length) fl = CFG.producao.fluxos.filter(function (f) { return f[2] === 'filho'; });
    var cfgNeg = CFG.producao.fluxos.filter(function (f) { return f[2] === 'filho'; });
    cfgNeg.forEach(function (f) { if (!fl.some(function (x) { return x[0] === f[0]; })) fl.push(f); });   // sempre os 3 fluxos v2
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var ini = new Date(hoje.getTime() - 3 * 365 * DIA);              // 3 anos: pega negocia\u00e7\u00f5es antigas ainda em andamento
    var tipos = ['ihavepermission'], salvo = ls('lcbkReportType');
    if (salvo && tipos.indexOf(salvo) === -1) tipos.push(salvo);
    ['iparticipate', 'my'].forEach(function (t) { if (tipos.indexOf(t) === -1) tipos.push(t); });
    // Cada fluxo \u00e9 lido separadamente: se um vier vazio com uma permiss\u00e3o, tenta as outras s\u00f3 para ele.
    FORMT.porFluxo = {}; FORMT.erros = {}; FORMT.lidos = 0;
    var i = 0;
    (function proxFluxo() {
      if (i >= fl.length) {
        FORMT.carregando = false; FORMT.em = Date.now(); if (!FORM.em) FORM.em = new Date();
        return schedule();
      }
      var fAt = fl[i++], ti = 0;
      (function tentar() {
        if (ti >= tipos.length) { FORMT.porFluxo[fAt[0]] = 0; return proxFluxo(); }
        var rt = tipos[ti++], por = {};
        lerFormPai(fAt, { limpo: true, reportType: rt }, ini, hoje, por).then(function () {
          var n = Object.keys(por).length;
          if (!n) return tentar();                                   // vazio: tenta a pr\u00f3xima permiss\u00e3o
          FORMT.porFluxo[fAt[0]] = n; FORMT.lidos += n; delete FORMT.erros[fAt[0]];
          schedule(); proxFluxo();
        }, function (e) { FORMT.erros[fAt[0]] = (e && e.message) || 'erro'; tentar(); });
      })();
    })();
  }
  var BASE_PADRAO = '/api/internal/bpms/1.0/instances?reportType=ihavepermission';
  function lerFormPai(fluxo, q, ini, fim, por, prof) {
    var u = new URL(LC.base || (LC.url ? baseDe(LC.url) : '') || (location.origin + BASE_PADRAO));
    u.pathname = u.pathname.replace(/\/instances\/?$/, '/instances/export/requests/csvsemicolon');
    ['pagenumber', 'recordsperpage', 'keyword', 'flowStatus', 'startBegin', 'startEnd', 'endBegin', 'endEnd'].forEach(function (k) { u.searchParams.delete(k); });
    if (q.limpo) {                                             // s\u00f3 permiss\u00e3o + fluxo + per\u00edodo: sem os filtros da lista
      var rt = q.reportType || u.searchParams.get('reportType') || 'ihavepermission';
      u = new URL(u.origin + u.pathname);
      u.searchParams.set('reportType', rt);
    }
    u.searchParams.set('codFlowsOrServices', fluxo[0] + ';' + fluxo[1] + ';0;0');
    if (q.flowStatus) u.searchParams.set('flowStatus', q.flowStatus);
    u.searchParams.set('startBegin', ddmmaaaa(ini)); u.searchParams.set('startEnd', ddmmaaaa(fim));
    return esperarLista().then(function () { return getJson(nossa(u.href)); }).then(function (j) {
      var tmp = {}, n = lerFormCsv(decodificar(j && j.success && j.success.fileContent), tmp);
      var dias = Math.round((fim - ini) / DIA);
      if (n >= CFG.producao.limiteLinhas && dias >= 1 && (prof || 0) < 12) {   // corte do Zeev: divide o per\u00edodo
        var meio = new Date(ini.getTime() + Math.floor(dias / 2) * DIA), depois = new Date(meio.getTime() + DIA);
        return lerFormPai(fluxo, q, ini, meio, por, (prof || 0) + 1).then(function () { return lerFormPai(fluxo, q, depois, fim, por, (prof || 0) + 1); });
      }
      Object.keys(tmp).forEach(function (k) { por[k] = tmp[k]; FORM.porSol[k] = tmp[k]; });
      if (uiI.board) renderInst();                            // mostra os valores desta parte j\u00e1
    });
  }
  function carregarFormPai(lay, lidos) {
    if (FORMP.carregando) return;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var q = {}, ini;
    var fim = hoje;
    if (lay === 'triagem') ini = inicioDoMes();                                 // triagem: abertos no m\u00eas
    else {                                                                       // Inatividade / Relacionamento Novos
      q.flowStatus = 'S';
      var etapa = lay === 'inatividade' ? 'ppp' : 'ppf';                        // s\u00f3 o per\u00edodo dos cards desta esteira
      lidos.forEach(function (it) { if (antigoNa(it, etapa) && (!ini || it.inicioEm < ini)) ini = it.inicioEm; });
      if (!ini) return;
      ini = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
      fim = new Date(inicioDoMes().getTime() - DIA);                            // at\u00e9 o fim do m\u00eas passado
    }
    var chave = LC.base + '|' + lay + '|' + ddmmaaaa(ini);
    FORMP.carregando = true; FORMP.erro = '';
    var por = {}, fl = CFG.producao.fluxos.filter(function (f) { return f[2] === 'pai' || f[2] === 'carteira'; }), i = 0;
    (function prox() {
      if (i >= fl.length) {
        Object.keys(por).forEach(function (k) { FORM.porSol[k] = por[k]; });
        FORMP.em = new Date(); FORMP.chave = chave; FORMP.carregando = false;
        setTimeout(salvarCache, 0);
        return renderInst();
      }
      lerFormPai(fl[i++], q, ini, fim, por).then(prox, function (e) {
        FORMP.erro = (e && e.message) || 'erro'; FORMP.carregando = false; FORMP.chave = chave; renderInst();
      });
    })();
  }
  function enriquecer(it) {
    var f = FORM.porSol[it.num];
    if (!f) {
      var vPL = (CFG.producao.valoresPagos || {})[it.num];         // pago informado pelo financeiro, mesmo sem formul\u00e1rio lido
      if (vPL) { var inf0 = it.info || (it.info = {}); inf0.propN = vPL; inf0.proposta = moedaBR(vPL); inf0.propostaRot = 'valor pago pelo fundo'; inf0.valorPagoFundo = true; }
      return;
    }
    var inf = it.info || (it.info = {});
    if (f.face) { inf.faceN = f.face; inf.face = moedaBR(f.face); inf.faceRot = f.faceRot || ''; }
    if (f.prop) { inf.propN = f.prop; inf.proposta = moedaBR(f.prop); inf.propostaRot = f.propRot; }
    else if (f.face) { inf.semProposta = true; }
    var vPago = f.vPagoFundo || (CFG.producao.valoresPagos || {})[it.num];
    if (vPago) {                                                  // valor efetivamente pago pelo fundo
      inf.propN = vPago; inf.proposta = moedaBR(vPago); inf.propostaRot = 'valor pago pelo fundo'; inf.semProposta = false; inf.valorPagoFundo = true;
    } else if (f.partes) {                                        // proposta aprovada, sem a "2\u00aa proposta" autom\u00e1tica (\u2248 face)
      var vr = valoresFundoRegra(it.num, {}, f);
      if (vr.pago && (!inf.propN || inf.propN >= (vr.face || inf.faceN || 0) * 0.95)) { inf.propN = vr.pago; inf.proposta = moedaBR(vr.pago); }
    }
    if (f.face && f.prop) inf.desagio = Math.max(0, 1 - f.prop / f.face);
    if (f.tipo && !inf.tipo) inf.tipo = f.tipo;
    inf.nProp = f.nProp; inf.fundo = f.fundo;
    var pagas = CFG.producao.propostasPagas || [];
    inf.pagoFin = (f.props || []).some(function (n) { return pagas.indexOf(n) !== -1; });
    inf.pagoZeev = !!f.comprovante;
    inf.motJur = f.motJur; inf.motCli = f.motCli; inf.pend = f.pend;
    if (f.solic) inf.dono = f.solic;
    inf.dtAtu = f.dtAtu; inf.origem = f.origem; inf.carteira = f.carteira;
    if (f.tent && !inf.tentTxt) inf.tentTxt = f.tent;
    if (f.tentUlt) inf.tentUlt = f.tentUlt;
    if (f.statusCom && !inf.statusCom) inf.statusCom = f.statusCom;
  }

  var PERDA = { porSol: null, carregando: false, erro: '', em: null, consultas: 0, incompleto: 0 };
  function carregarMotivosPerda() {
    if (PERDA.carregando) return;
    PERDA.carregando = true; PERDA.erro = ''; PERDA.consultas = 0; PERDA.incompleto = 0;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var base = lerData(CFG.producao.inicioBase) || new Date(2020, 0, 1);
    var acc = [];
    var filhos = fluxosNegociacao();
    var maisAntiga = null;
    (LC.completo ? LC.completo.itens : []).forEach(function (it) {
      if (it.tipo === 'filho' && !it.ativo && perdida(it) && it.fimEm && (!maisAntiga || it.fimEm < maisAntiga)) maisAntiga = it.fimEm;
    });
    var extraP = '';
    if (maisAntiga) {
      var d0 = new Date(maisAntiga.getFullYear(), maisAntiga.getMonth(), maisAntiga.getDate());
      extraP = '&endBegin=' + encodeURIComponent(ddmmaaaa(d0)) + '&endEnd=' + encodeURIComponent(ddmmaaaa(hoje));
    }
    var i = 0;
    function prox() {
      if (i >= filhos.length) return Promise.resolve();
      return baixarRecorte(filhos[i++], 'N', base, hoje, extraP, acc, PERDA).then(prox);
    }
    prox().then(function () {
      var cods = {};
      acc.forEach(function (x) {
        if (!x.sol) return;
        var m = cods[x.sol] = cods[x.sol] || {};
        var nm = String(x.nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (/reprova|recusa|conselho/.test(nm)) m._jur = 1;
        else if (!/[a-z]{4}/.test(nm)) m[x.cod] = 1;          // sem nome: usa o c\u00f3digo (v1)
      });
      var por = {};
      Object.keys(cods).forEach(function (sol) {
        por[sol] = cods[sol]._jur || CFG.producao.perdaJuridico.some(function (c) { return cods[sol][c]; }) ? 'juridico' : 'cliente';
      });
      PERDA.porSol = por; PERDA.em = new Date();
      setTimeout(salvarCache, 0);
    }).catch(function (e) {
      PERDA.erro = (e && e.message) || 'erro';
    }).then(function () {
      PERDA.carregando = false; acc = null;
      if (uiI.board) renderInst();
    });
  }

  function carregarProducao() {
    if (PROD.carregando) return;
    PROD.carregando = true; PROD.erro = ''; PROD.consultas = 0; PROD.incompleto = 0;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var mes1 = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    var base = lerData(CFG.producao.inicioBase) || new Date(2020, 0, 1);
    var acc = [];
    var encMes = '&endBegin=' + encodeURIComponent(ddmmaaaa(mes1)) + '&endEnd=' + encodeURIComponent(ddmmaaaa(hoje));
    var fila = [];
    CFG.producao.fluxos.forEach(function (f) {
      fila.push([f, 'S', '']);        // em andamento
      fila.push([f, 'N', encMes]);    // encerradas no m\u00eas
    });
    var i = 0;
    function proximo() {
      if (i >= fila.length) return Promise.resolve();
      var t = fila[i++];
      PROD.prog = 'Lendo o log de tarefas (' + i + ' de ' + fila.length + ')\u2026';
      if (typeof renderInst === 'function' && uiI.painel) renderInst();
      return baixarRecorte(t[0], t[1], base, hoje, t[2], acc).then(proximo);
    }
    proximo().then(function () {
      PROD.dados = calcularProducao(acc, hoje, mes1);
      PROD.em = new Date();
    }).catch(function (e) {
      PROD.erro = 'n\u00e3o foi poss\u00edvel ler o log de tarefas (' + (e && e.message) + ')';
    }).then(function () {
      PROD.carregando = false; PROD.prog = '';
      acc = null;                                             // descarta o log bruto
      if (uiI.painel) renderInst();
    });
  }
  function calcularProducao(acc, hoje, mes1) {
    var amanha = new Date(hoje.getTime() + DIA);
    var noDia = function (d) { return d && d >= hoje && d < amanha; };
    var noMes = function (d) { return d && d >= mes1 && d < amanha; };
    var P = CFG.producao;
    // deduplica por inst\u00e2ncia da tarefa, preferindo a linha finalizada (regra da Torre)
    var porInst = {};
    acc.forEach(function (x) {
      var k = x.inst, a = porInst[k];
      if (!a || (!a.fin && x.fin)) porInst[k] = x;
    });
    var linhas = Object.keys(porInst).map(function (k) { return porInst[k]; });
    var timeDoAtor = {};
    linhas.forEach(function (x) { if (x.ator && x.time && !timeDoAtor[x.ator]) timeDoAtor[x.ator] = x.time; });
    var pessoas = {};
    var pessoa = function (nome, time) {
      var p = pessoas[nome] || (pessoas[nome] = { nome: nome, time: '', hoje: 0, triHoje: 0, triMes: 0, comHoje: 0, comMes: 0, forHoje: 0, forMes: 0 });
      if (!p.time) p.time = time || timeDoAtor[nome] || '';
      return p;
    };
    var tot = { tarefasHoje: 0, triHoje: 0, triMes: 0, comHoje: 0, comMes: 0, forHoje: 0, forMes: 0 };
    // produ\u00e7\u00e3o e triagem
    linhas.forEach(function (x) {
      if (!x.ator || !x.fin) return;
      if (noDia(x.fin)) { pessoa(x.ator, x.time).hoje++; tot.tarefasHoje++; }
      if (x.papel === 'pai' && (x.cod === P.triagem || /analisar viabilidade/.test(nomeTarefa(x.nome)))) {
        if (noDia(x.fin)) { pessoa(x.ator, x.time).triHoje++; tot.triHoje++; }
        if (noMes(x.fin)) { pessoa(x.ator, x.time).triMes++; tot.triMes++; }
      }
    });
    // fechamentos: por negocia\u00e7\u00e3o (Filho), atribu\u00eddos ao dono
    var negs = {};
    linhas.forEach(function (x) {
      if (x.papel !== 'filho') return;
      var n = negs[x.sol] || (negs[x.sol] = { solic: x.solic, t01: '', aceite: null, formal: null });
      var nmX = nomeTarefa(x.nome);
      if ((/negociar compra/.test(nmX) || (!nmX && x.cod === 'T01')) && x.ator && !n.t01) n.t01 = x.ator;
      if ((/anexar documenta/.test(nmX) || (!nmX && x.cod === P.aceite)) && x.rec && (!n.aceite || x.rec < n.aceite)) n.aceite = x.rec;
      if ((/protocolar|finalizacao da compra/.test(nmX) || (!nmX && x.cod === P.formal)) && x.rec && (!n.formal || x.rec < n.formal)) n.formal = x.rec;
    });
    var ehSdr = function (nome) {
      return P.sdr.some(function (s) { return lower(nome).indexOf(lower(s)) === 0; });
    };
    Object.keys(negs).forEach(function (k) {
      var n = negs[k];
      var dono = (!n.solic || ehSdr(n.solic)) && n.t01 ? n.t01 : n.solic;
      if (!dono) dono = 'Sem dono identificado';
      if (noDia(n.aceite)) { pessoa(dono).comHoje++; tot.comHoje++; }
      if (noMes(n.aceite)) { pessoa(dono).comMes++; tot.comMes++; }
      if (noDia(n.formal)) { pessoa(dono).forHoje++; tot.forHoje++; }
      if (noMes(n.formal)) { pessoa(dono).forMes++; tot.forMes++; }
    });
    // s\u00e9ries do m\u00eas, dia a dia (triagens e aceites)
    var dias = [];
    for (var d = new Date(mes1); d < amanha; d = new Date(d.getTime() + DIA)) dias.push({ d: new Date(d), tri: 0, com: 0 });
    var idx = function (dt) { return dt ? Math.floor((new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()) - mes1) / DIA) : -1; };
    linhas.forEach(function (x) {
      if (x.papel === 'pai' && (x.cod === P.triagem || /analisar viabilidade/.test(nomeTarefa(x.nome))) && noMes(x.fin)) { var i = idx(x.fin); if (dias[i]) dias[i].tri++; }
    });
    Object.keys(negs).forEach(function (k) {
      var n = negs[k]; if (noMes(n.aceite)) { var i = idx(n.aceite); if (dias[i]) dias[i].com++; }
    });
    return { tot: tot, dias: dias, pessoas: Object.keys(pessoas).map(function (k) { return pessoas[k]; }) };
  }

  function timeDoNome(t) {
    t = lower(t);
    return /tria/.test(t) ? 'triagem' : /jur/.test(t) ? 'juridico' : /comerc|vend/.test(t) ? 'comercial' : '';
  }

  // \u2550\u2550\u2550 VIS\u00c3O DO GESTOR \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  // Painel do gestor: s\u00f3 em Monitorar > Solicita\u00e7\u00f5es E s\u00f3 para quem ativou a chave no navegador
  // (link ?lcbGestor=on). Quem protege os DADOS \u00e9 a permiss\u00e3o de Monitorar do Zeev; a chave
  // decide apenas quem v\u00ea o painel entre as pessoas que j\u00e1 t\u00eam essa permiss\u00e3o.
  var EH_GESTOR = CFG.pathGestor.test(location.pathname) && ls(CFG.keys.gestor) === 'on';
  function mesmoDia(d) { return !!(d && d.toDateString() === new Date().toDateString()); }
  function kpi(rotulo, valor, sub, tom, onClick) {
    var c = el(onClick ? 'button' : 'div', 'lcbk-kpi' + (tom ? ' is-' + tom : ''));
    if (onClick) { c.type = 'button'; c.addEventListener('click', onClick); }
    c.appendChild(el('div', 'l', rotulo));
    c.appendChild(el('div', 'v', fmtN(valor)));
    if (sub) c.appendChild(el('div', 's', sub));
    return c;
  }
  var COR_TIME = { triagem: '#6a3fb5', comercial: '#1d5fbf', juridico: '#0f7a6c', '': '#7a8394' };
  function vizBox(titulo, sub) {
    var box = el('section', 'lcbk-viz');
    var h = el('header', 'lcbk-viz-head');
    h.appendChild(el('h3', null, titulo));
    if (sub) h.appendChild(el('p', null, sub));
    box.appendChild(h);
    return box;
  }
  // barras horizontais: [{nome, a, b, cor, rotulo, nota, ativo, onClick}] (a = parte forte, b = parte clara)
  function barras(box, linhas, vazio, maxLinhas) {
    if (!linhas.length) { box.appendChild(el('p', 'lcbk-viz-vazio', vazio)); return box; }
    var max = Math.max.apply(null, linhas.map(function (l) { return (l.a || 0) + (l.b || 0); })) || 1;
    var ol = el('ol', 'lcbk-bars');
    linhas.slice(0, maxLinhas || 10).forEach(function (l) {
      var li = el('li', 'lcbk-bar' + (l.ativo ? ' is-on' : ''));
      li.appendChild(el('span', 'lcbk-bar-nome', l.nome));
      var tr = el('span', 'lcbk-bar-trilho');
      var f1 = el('span', 'lcbk-bar-f'); f1.style.width = ((l.a || 0) * 100 / max) + '%'; f1.style.background = l.cor;
      tr.appendChild(f1);
      if (l.b) { var f2 = el('span', 'lcbk-bar-f is-claro'); f2.style.width = (l.b * 100 / max) + '%'; f2.style.background = l.cor; tr.appendChild(f2); }
      li.appendChild(tr);
      li.appendChild(el('span', 'lcbk-bar-num', l.rotulo != null ? l.rotulo : fmtN(l.a || 0)));
      if (l.nota) li.appendChild(el('span', 'lcbk-bar-nota', l.nota));
      if (l.onClick) {
        li.tabIndex = 0; li.setAttribute('role', 'button');
        li.addEventListener('click', l.onClick);
        li.addEventListener('keydown', function (e) { if (e.key === 'Enter') l.onClick(); });
      }
      ol.appendChild(li);
    });
    box.appendChild(ol);
    if (linhas.length > (maxLinhas || 10)) box.appendChild(el('p', 'lcbk-viz-mais', 'e mais ' + (linhas.length - (maxLinhas || 10)) + ' pessoas'));
    return box;
  }
  // colunas por dia do m\u00eas, com o dia de hoje em destaque
  function colunasDia(box, dias, campo, cor) {
    var max = Math.max.apply(null, dias.map(function (x) { return x[campo]; })) || 1;
    var g = el('div', 'lcbk-dias');
    g.setAttribute('role', 'img');
    g.setAttribute('aria-label', dias.map(function (x) { return x.d.getDate() + ': ' + x[campo]; }).join(', '));
    dias.forEach(function (x, i) {
      var hoje = i === dias.length - 1;
      var c = el('div', 'lcbk-dia' + (hoje ? ' is-hoje' : ''));
      c.title = fmtData(x.d) + ': ' + x[campo];
      var bar = el('span', 'lcbk-dia-bar'); bar.style.height = Math.max(2, x[campo] * 100 / max) + '%'; bar.style.background = cor;
      if (hoje || x[campo] === max) c.appendChild(el('span', 'lcbk-dia-v', fmtN(x[campo])));
      c.appendChild(bar);
      c.appendChild(el('span', 'lcbk-dia-d', String(x.d.getDate())));
      g.appendChild(c);
    });
    box.appendChild(g);
    return box;
  }

  function renderPainel(lidos, completo, total) {
    var p = uiI.painel;
    if (!EH_GESTOR || !stInst.painel || stInst.view !== 'kanban') { p.style.display = 'none'; return; }
    p.style.display = '';
    var ativos = lidos.filter(function (it) { return it.ativo; });
    var de = function (t) { return ativos.filter(function (it) { return timeDe(it) === t; }); };
    var tri = de('triagem'), com = de('comercial'), jur = de('juridico');
    var d = PROD.dados;
    var filtrar = function (time, layout) {
      return function () {
        stInst.time = time; stInst.ator = ''; ls('lcbKanbanTime', time);
        if (layout) { stInst.layout = layout; ls(CFG.keys.layoutInst, layout); }
        renderInst();
        if (uiI.board.scrollIntoView) uiI.board.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    };
    var frag = document.createDocumentFragment();

    // cabe\u00e7alho
    var head = el('div', 'lcbk-g-head');
    var tt = el('div');
    tt.appendChild(el('h2', null, 'Opera\u00e7\u00e3o agora'));
    var base = completo ? 'Todas as ' + fmtN(lidos.length) + ' solicita\u00e7\u00f5es da lista'
      : 'Carregando: ' + fmtN(lidos.length) + (total ? ' de ' + fmtN(total) : '') + ' solicita\u00e7\u00f5es';
    var prodTxt = PROD.carregando ? PROD.prog : PROD.erro ? PROD.erro
      : PROD.em ? 'produ\u00e7\u00e3o lida \u00e0s ' + PROD.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    tt.appendChild(el('p', null, base + (prodTxt ? '. ' + prodTxt.charAt(0).toUpperCase() + prodTxt.slice(1) : '')));
    head.appendChild(tt);
    var bt = el('button', 'lcbk-btn', PROD.carregando ? 'Atualizando produ\u00e7\u00e3o\u2026' : 'Atualizar produ\u00e7\u00e3o');
    bt.type = 'button'; bt.disabled = PROD.carregando;
    bt.addEventListener('click', carregarProducao);
    head.appendChild(bt);
    frag.appendChild(head);
    if (PROD.incompleto) frag.appendChild(el('p', 'lcbk-aviso', 'Parte do log veio cortada em 1.000 linhas mesmo num \u00fanico dia: produ\u00e7\u00e3o e fechamentos podem estar menores que o real.'));

    // funil
    var etapas = [
      { n: tri.filter(function (it) { return it.fila; }).length, t: 'na fila da triagem', s: 'ningu\u00e9m assumiu', cor: '#8a6bd1', f: filtrar('triagem', 'status') },
      { n: tri.filter(function (it) { return !it.fila; }).length, t: 'em an\u00e1lise na triagem', s: d ? fmtN(d.tot.triHoje) + ' analisadas hoje' : '', cor: COR_TIME.triagem, f: filtrar('triagem', 'status') },
      { n: com.length, t: 'no comercial', s: com.filter(function (it) { return it.late; }).length + ' atrasadas', cor: COR_TIME.comercial, f: filtrar('comercial', 'comercial') },
      { n: jur.length, t: 'no jur\u00eddico', s: jur.filter(function (it) { return it.late; }).length + ' atrasadas', cor: COR_TIME.juridico, f: filtrar('juridico', 'juridico') },
      { n: d ? d.tot.comHoje : null, t: 'propostas aceitas hoje', s: d ? fmtN(d.tot.comMes) + ' no m\u00eas' : 'lendo o log\u2026', cor: '#2e7d4f' },
      { n: d ? d.tot.forHoje : null, t: 'fechados formais hoje (T24)', s: d ? fmtN(d.tot.forMes) + ' no m\u00eas' : 'lendo o log\u2026', cor: '#1f5e3b' }
    ];
    var fun = el('div', 'lcbk-funil');
    fun.setAttribute('role', 'list');
    etapas.forEach(function (e, i) {
      var b = el(e.f ? 'button' : 'div', 'lcbk-etapa' + (i === 0 ? ' is-primeira' : ''));
      b.setAttribute('role', 'listitem');
      b.style.setProperty('--c', e.cor);
      if (e.f) { b.type = 'button'; b.addEventListener('click', e.f); b.title = 'Ver no quadro'; }
      b.appendChild(el('span', 'n', e.n == null ? '\u2026' : fmtN(e.n)));
      b.appendChild(el('span', 't', e.t));
      if (e.s) b.appendChild(el('span', 's', e.s));
      fun.appendChild(b);
    });
    frag.appendChild(fun);
    var late = ativos.filter(function (it) { return it.late; }).length;
    if (late) {
      var al = el('button', 'lcbk-alerta');
      al.type = 'button';
      al.addEventListener('click', filtrar('', 'status'));
      al.appendChild(el('strong', null, fmtN(late) + ' atrasadas'));
      al.appendChild(document.createTextNode(' de ' + fmtN(ativos.length) + ' em andamento (' + Math.round(late * 100 / Math.max(ativos.length, 1)) + '%)'));
      frag.appendChild(al);
    }

    // \u2500\u2500 cards por pessoa, agrupados por time \u2500\u2500
    var verPessoa = function (nome) {
      return function () {
        stInst.ator = stInst.ator === nome ? '' : nome; renderInst();
        if (stInst.ator && uiI.board.scrollIntoView) uiI.board.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    };
    var gente = {};
    var g = function (nome) {
      return gente[nome] || (gente[nome] = { nome: nome, time: '', maos: 0, late: 0, antigo: null,
        hoje: 0, triHoje: 0, triMes: 0, comHoje: 0, comMes: 0, forMes: 0 });
    };
    ativos.forEach(function (it) {
      if (!it.quem || it.fila) return;
      var r = g(it.quem);
      r.maos++;
      if (!r.time) r.time = timeDe(it);
      if (it.late) {
        r.late++;
        if (it.due && it.due.date && (!r.antigo || it.due.date < r.antigo)) r.antigo = it.due.date;
      }
    });
    if (d) d.pessoas.forEach(function (x) {
      var r = g(x.nome);
      ['hoje', 'triHoje', 'triMes', 'comHoje', 'comMes', 'forMes'].forEach(function (k) { r[k] = x[k]; });
      var t = timeDoNome(x.time);
      if (t) r.time = t;
    });
    var iniciais = function (n) {
      var p2 = n.split(' ').filter(Boolean);
      return ((p2[0] || '')[0] || '') + ((p2.length > 1 ? p2[p2.length - 1] : '')[0] || '');
    };
    var cartao = function (r, principal, rotulo, sub, extras) {
      var c = el('button', 'lcbk-pc' + (stInst.ator === r.nome ? ' is-on' : '') + (r.late ? ' tem-atraso' : ''));
      c.type = 'button';
      c.style.setProperty('--c', COR_TIME[r.time] || COR_TIME['']);
      c.title = 'Ver no quadro o que est\u00e1 com ' + r.nome;
      c.addEventListener('click', verPessoa(r.nome));
      var topo = el('div', 'lcbk-pc-topo');
      topo.appendChild(el('span', 'lcbk-av', iniciais(r.nome).toUpperCase()));
      topo.appendChild(el('span', 'lcbk-pc-nome', r.nome));
      c.appendChild(topo);
      var big = el('div', 'lcbk-pc-big');
      big.appendChild(el('span', 'n', principal == null ? '\u2026' : fmtN(principal)));
      big.appendChild(el('span', 'l', rotulo));
      c.appendChild(big);
      if (sub) c.appendChild(el('div', 'lcbk-pc-sub', sub));
      var lin = el('div', 'lcbk-pc-lin');
      extras.filter(function (e) { return e.n || e.sempre; }).forEach(function (e) {
        var x = el('span', 'lcbk-pc-x' + (e.alerta ? ' is-alerta' : ''));
        x.appendChild(el('strong', null, fmtN(e.n)));
        x.appendChild(document.createTextNode(' ' + e.t));
        lin.appendChild(x);
      });
      c.appendChild(lin);
      if (r.antigo) {
        var dd = Math.floor((Date.now() - r.antigo.getTime()) / DIA);
        c.appendChild(el('div', 'lcbk-pc-alerta', 'Atraso mais antigo: ' + dd + (dd === 1 ? ' dia' : ' dias')));
      }
      return c;
    };
    var todosG = Object.keys(gente).map(function (k) { return gente[k]; });
    var secao = function (time, titulo, chips, ordem, montar) {
      if (stInst.time && stInst.time !== time) return;
      var lista = todosG.filter(function (r) { return r.time === time; }).sort(ordem);
      var sec = el('section', 'lcbk-time-sec');
      sec.style.setProperty('--c', COR_TIME[time]);
      var h = el('header', 'lcbk-time-head');
      h.appendChild(el('h3', null, titulo));
      chips.forEach(function (ch) { h.appendChild(el('span', 'lcbk-chip-t' + (ch.alerta ? ' is-alerta' : ''), ch.t)); });
      sec.appendChild(h);
      var grade = el('div', 'lcbk-pc-grade');
      if (!lista.length) grade.appendChild(el('p', 'lcbk-viz-vazio', d ? 'Ningu\u00e9m com atividade neste time agora.' : 'Lendo o log de tarefas\u2026'));
      lista.forEach(function (r) { grade.appendChild(montar(r)); });
      sec.appendChild(grade);
      frag.appendChild(sec);
    };
    var somaG = function (time, k) { return todosG.filter(function (r) { return r.time === time; }).reduce(function (a, r) { return a + r[k]; }, 0); };
    var plural = function (n, um, varios) { return fmtN(n) + ' ' + (n === 1 ? um : varios); };

    secao('comercial', 'Comercial', [
      { t: d ? plural(d.tot.comMes, 'proposta aceita no m\u00eas', 'propostas aceitas no m\u00eas') : 'lendo o log\u2026' },
      { t: d ? plural(d.tot.forMes, 'cess\u00e3o protocolada', 'cess\u00f5es protocoladas') : '' },
      { t: plural(somaG('comercial', 'late'), 'atrasada', 'atrasadas'), alerta: somaG('comercial', 'late') > 0 }
    ].filter(function (x) { return x.t; }), function (a, b) { return b.comMes - a.comMes || b.maos - a.maos; }, function (r) {
      return cartao(r, d ? r.comMes : null, 'propostas aceitas no m\u00eas', d ? plural(r.comHoje, 'hoje', 'hoje') : '', [
        { n: r.forMes, t: r.forMes === 1 ? 'cess\u00e3o' : 'cess\u00f5es' },
        { n: r.maos, t: 'em m\u00e3os', sempre: true },
        { n: r.late, t: r.late === 1 ? 'atrasada' : 'atrasadas', alerta: r.late > 0 }
      ]);
    });
    secao('triagem', 'Triagem', [
      { t: d ? plural(d.tot.triHoje, 'triagem hoje', 'triagens hoje') : 'lendo o log\u2026' },
      { t: d ? plural(d.tot.triMes, 'no m\u00eas', 'no m\u00eas') : '' },
      { t: plural(tri.filter(function (it) { return it.fila; }).length, 'na fila', 'na fila') }
    ].filter(function (x) { return x.t; }), function (a, b) { return b.triHoje - a.triHoje || b.triMes - a.triMes; }, function (r) {
      return cartao(r, d ? r.triHoje : null, 'triagens hoje', d ? plural(r.triMes, 'no m\u00eas', 'no m\u00eas') : '', [
        { n: r.maos, t: 'em m\u00e3os', sempre: true },
        { n: r.late, t: r.late === 1 ? 'atrasada' : 'atrasadas', alerta: r.late > 0 }
      ]);
    });
    secao('juridico', 'Jur\u00eddico', [
      { t: d ? plural(somaG('juridico', 'hoje'), 'tarefa conclu\u00edda hoje', 'tarefas conclu\u00eddas hoje') : 'lendo o log\u2026' },
      { t: plural(somaG('juridico', 'late'), 'atrasada', 'atrasadas'), alerta: somaG('juridico', 'late') > 0 }
    ].filter(function (x) { return x.t; }), function (a, b) { return b.late - a.late || b.hoje - a.hoje; }, function (r) {
      return cartao(r, d ? r.hoje : null, 'tarefas conclu\u00eddas hoje', '', [
        { n: r.maos, t: 'em m\u00e3os', sempre: true },
        { n: r.late, t: r.late === 1 ? 'atrasada' : 'atrasadas', alerta: r.late > 0 }
      ]);
    });

    // triagens por dia (cart\u00e3o largo)
    if (d && (!stInst.time || stInst.time === 'triagem')) {
      var b4 = vizBox('Triagens por dia', fmtN(d.tot.triMes) + ' no m\u00eas; hoje em destaque');
      b4.className = 'lcbk-viz lcbk-viz-larga';
      colunasDia(b4, d.dias, 'tri', COR_TIME.triagem);
      frag.appendChild(b4);
    }
    frag.appendChild(el('p', 'lcbk-nota', 'Mesmas regras da Torre: triagem = T01 do Pai finalizada; proposta aceita = negocia\u00e7\u00e3o entrou na T07; fechado formal = chegou na T24. O vendedor \u00e9 o solicitante da negocia\u00e7\u00e3o (quando \u00e9 a SDR, quem fez a T01-Negociar Compra).'));
    p.replaceChildren(frag);
  }

  var tRenderAdiado = 0;
  function renderInst() {
    if (rolando()) {                                   // a pessoa est\u00e1 rolando: redesenha logo depois
      clearTimeout(tRenderAdiado);
      tRenderAdiado = setTimeout(renderInst, 750);
      return;
    }
    clearTimeout(tRenderAdiado);
    var rolagemAntes = guardarRolagem(uiI.board);
    var scM = uiI.matriz && uiI.matriz.querySelector('.lcbk-mtz-sc'), mtzTop = scM ? scM.scrollTop : 0, mtzLeft = scM ? scM.scrollLeft : 0;
    renderInstAgora();
    restaurarRolagem(uiI.board, rolagemAntes);
    var scM2 = uiI.matriz && uiI.matriz.querySelector('.lcbk-mtz-sc');
    if (scM2 && (mtzTop || mtzLeft)) { scM2.scrollTop = mtzTop; scM2.scrollLeft = mtzLeft; }
  }
  // ===== Acompanhamento de Operacoes (aplicativo 177, jurídico pos-compra) =====
  // Visao propria, isolada: carga separada da lista principal, colunas pela TAREFA atual (R00..R07),
  // e nenhuma interferencia nas visoes que ja existem. Acesso por "lcb:operacoes <codigo>".
  var F177 = ['177', '554b7caa-19d7-42f0-8c31-31b2fc76f3b7'];
  var OPS = { em: null, carregando: false, cancelar: false, erro: '', itens: [], total: 0, prog: '', parcial: false };
  function operacoesLiberado() { return ls(CFG.keys.operacoes) === 'on'; }

  // Colunas: a coluna vem do CODIGO DA TAREFA atual, nao do campo "Etapa Atual".
  // As recebidas sao as encerradas com Etapa Atual "8 - Recebida".
  var OPS_COLS = [
    ['R00', 'Novas compras'],
    ['R01', 'Definir etapa'],
    ['R02', 'Homologa\u00e7\u00e3o'],
    ['R03', 'Aguardando expedi\u00e7\u00e3o'],
    ['R04', 'Aguardando migra\u00e7\u00e3o'],
    ['R05', 'Aguardando pagamento'],
    ['R06', 'Levantamento e transfer\u00eancia'],
    ['R07', 'Incidente'],
    ['receb', 'Opera\u00e7\u00f5es recebidas']
  ];

  // O resumo do 177 vem como "Cedente:...|Etapa:...|Fundo:...". Cada rotulo vira um campo.
  var OPS_MAPA = {
    cedente: 'cedente', etapa: 'etapa', fundo: 'fundo', tipo: 'tipo', ident: 'ident',
    prop: 'prop', proc: 'proc', trib: 'trib', face: 'face', pago: 'pago',
    dtpag: 'dtPag', prev: 'prev', liq: 'liq', receb: 'dtReceb', vlliq: 'vlLiq', carga: 'carga'
  };
  function opsDoResumo(html) {
    var t = clean(textoDeHtml(html || '')), o = {};
    if (!t) return o;
    t.split('|').forEach(function (par) {
      var i = par.indexOf(':');
      if (i < 1) return;
      var k = semAcentoMin(par.slice(0, i)).replace(/[^a-z]/g, ''), v = clean(par.slice(i + 1));
      if (OPS_MAPA[k] && v) o[OPS_MAPA[k]] = v;
    });
    return o;
  }
  function opsData(s) {                                   // dd/mm/aaaa -> Date
    var m = clean(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return null;
    var d = new Date(+m[3], +m[2] - 1, +m[1]);
    return isNaN(d.getTime()) ? null : d;
  }
  function opsCodigoTarefa(atividade) {                   // "R03-Aguardando expedicao" -> "R03"
    var m = clean(atividade || '').match(/^R\s*0*(\d+)/i);
    return m ? 'R' + ('0' + m[1]).slice(-2) : '';
  }
  function opsColunaDe(it) {
    if (!it.ativo) return /recebida/i.test(it.ops.etapa || '') ? 'receb' : 'encerrada';
    var c = opsCodigoTarefa(it.atividade);
    return OPS_COLS.some(function (x) { return x[0] === c; }) ? c : 'semcol';
  }
  function opsItem(x) {
    var ops = opsDoResumo(x.resume);
    var status = textoDeHtml(x.status);
    var it = {
      kind: 'ops', num: digits(x.c), numero: '#' + digits(x.c),
      href: x.link ? sameOrigin(x.link) : null,
      atividade: semDoc(textoDeHtml(x.tasktitle)),
      quem: semDoc(textoDeHtml(x.taskresponsible).replace(/,\s*\+\d+\s*$/, '')),
      ativo: !status || /andamento/i.test(status),
      status: status, ops: ops,
      face: parseValor(ops.face), pago: parseValor(ops.pago), vlLiq: parseValor(ops.vlLiq),
      dPrev: opsData(ops.prev), dReceb: opsData(ops.dtReceb), dPag: opsData(ops.dtPag)
    };
    it.col = opsColunaDe(it);
    return it;
  }
  function carregarOperacoes() {
    if (OPS.carregando) return;
    var base = LC.base || (LC.url ? baseDe(LC.url) : '');
    if (!base) return;                       // a pagina ainda nao expos a URL da API: espera o proximo render
    var u = new URL(base);
    u.pathname = u.pathname.replace(/\/instances\/export\/.*$/, '/instances').replace(/\/instances\/?$/, '/instances');
    ['keyword', 'startBegin', 'startEnd', 'endBegin', 'endEnd', 'flowStatus', 'taskStatus'].forEach(function (k) { u.searchParams.delete(k); });
    u.searchParams.set('codFlowsOrServices', F177[0] + ';' + F177[1] + ';0;0');
    u.searchParams.set('recordsperpage', String(CFG.lista.tamanhoPagina));
    OPS.carregando = true; OPS.cancelar = false; OPS.erro = ''; OPS.prog = '';
    var itens = [], vistos = {}, p = 1, total = 0, falhas = 0, falhasPag = 0;
    function passo() {
      if (OPS.cancelar) { OPS.carregando = false; OPS.prog = ''; renderInst(); return; }
      u.searchParams.set('pagenumber', String(p));
      getJson(nossa(u.href)).then(function (j) {
        var s = (j && j.success) || {};
        total = total || (s.pagination && (s.pagination.totalItens || s.pagination.totalitens)) || 0;
        var lote = s.itens || [];
        lote.forEach(function (x) {
          var n = digits(x.c);
          if (n && !vistos[n]) { vistos[n] = 1; itens.push(opsItem(x)); }
        });
        OPS.prog = itens.length + (total ? ' de ' + total : '');
        OPS.itens = itens.slice();                                   // mostra o que ja veio, em vez de colunas zeradas
        falhas = 0;                                                  // a pagina veio: zera o contador
        if (lote.length >= CFG.lista.tamanhoPagina && itens.length < CFG.lista.maxItens) { p++; renderInst(); return passo(); }
        // pagina curta mas ainda falta gente: a consulta voltou incompleta (acontece quando outra
        // carga pesada esta disputando a conexao). Tenta a mesma pagina de novo em vez de aceitar.
        if (total && itens.length < total && falhasPag < 4) { falhasPag++; renderInst(); return setTimeout(passo, 1500); }
        OPS.carregando = false; OPS.itens = itens; OPS.total = total || itens.length;
        OPS.parcial = !!(total && itens.length < total);
        OPS.em = new Date(); OPS.prog = '';
        renderInst();
      }).catch(function (e) {
        // uma pagina que falha NAO pode matar a carga inteira: tenta de novo ate 4 vezes, com
        // espera crescente. So desiste depois disso, e ai mostra o que conseguiu ler.
        if (++falhas <= 4 && !OPS.cancelar) {
          OPS.prog = itens.length + (total ? ' de ' + total : '') + ' (tentando de novo)';
          renderInst();
          return setTimeout(passo, falhas * 2000);
        }
        OPS.carregando = false; OPS.prog = '';
        OPS.itens = itens; OPS.total = total || itens.length;
        OPS.parcial = !!(total && itens.length < total);
        OPS.em = itens.length ? new Date() : null;
        OPS.erro = (e && e.message) || 'falha ao carregar';
        renderInst();
      });
    }
    passo();
  }
  function opsCard(it) {
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var vencida = it.ativo && it.dPrev && it.dPrev < hoje;
    var c = el('article', 'lcbk-card' + (it.col === 'R07' ? ' is-alert' : ''));
    c.setAttribute('aria-label', it.numero + ' ' + (it.ops.cedente || ''));

    var top = el('div', 'lcbk-top');
    top.appendChild(el('span', 'lcbk-num', it.numero));
    if (vencida) top.appendChild(el('span', 'lcbk-flag', 'Prevista vencida'));
    else if (it.col === 'receb') top.appendChild(el('span', 'lcbk-flag is-done', 'Recebida'));
    c.appendChild(top);

    c.appendChild(el('div', 'lcbk-title', it.ops.cedente || 'Sem nome'));
    if (it.ops.ident) c.appendChild(el('div', 'lcbk-app', it.ops.ident));
    if (it.ops.proc) c.appendChild(el('div', 'lcbk-proc', 'Processo ' + it.ops.proc));

    var linhas = [];
    if (it.face) linhas.push(['Valor de face', moedaBR(it.face)]);
    if (it.pago) linhas.push(['Valor pago', moedaBR(it.pago)]);
    if (it.col === 'receb') {
      if (it.ops.dtReceb) linhas.push(['Recebimento', it.ops.dtReceb]);
      linhas.push(['Valor l\u00edquido', it.vlLiq ? moedaBR(it.vlLiq) : 'n\u00e3o informado']);
    } else if (it.ops.prev) linhas.push(['Data prevista', it.ops.prev]);
    if (it.ops.prop) linhas.push(['Proposta', it.ops.prop]);
    if (linhas.length) {
      var g = el('dl', 'lcbk-info');
      linhas.forEach(function (l) { g.appendChild(el('dt', null, l[0])); g.appendChild(el('dd', null, l[1])); });
      c.appendChild(g);
    }

    var tags = el('div', 'lcbk-tags');
    if (it.ops.fundo) tags.appendChild(el('span', 'lcbk-chip', it.ops.fundo));
    if (it.ops.tipo) tags.appendChild(el('span', 'lcbk-chip', it.ops.tipo));
    if (it.ops.trib) tags.appendChild(el('span', 'lcbk-chip', it.ops.trib));
    if (it.ops.liq) tags.appendChild(el('span', 'lcbk-chip' + (/parcial/i.test(it.ops.liq) ? ' is-today' : ''), it.ops.liq));
    if (tags.children.length) c.appendChild(tags);

    var foot = el('div', 'lcbk-foot');
    foot.appendChild(el('span', 'lcbk-due', it.ops.carga || ''));
    if (it.quem) foot.appendChild(el('span', 'lcbk-who', 'Com ' + it.quem));
    c.appendChild(foot);

    if (it.href) {
      c.style.cursor = 'pointer';
      c.setAttribute('tabindex', '0');
      c.addEventListener('click', function (e) { if (!abrirNoPainel(it.href, it.ops.cedente)) location.href = it.href; e.preventDefault(); });
      c.addEventListener('keydown', function (e) { abrirComTecla(e, it.href, it.ops.cedente); });
    }
    return c;
  }
  // ---- Coluna espelho "Compradas no mes": as mesmas compras pagas da Controladoria ----
  // So leitura. NUNCA entra nos totais do acompanhamento: e a mesma compra vista de outro angulo.
  var ESP = { mes: null, aberta: false, soFalta: false };
  function espMes() {
    if (!ESP.mes) { var h = new Date(); ESP.mes = new Date(h.getFullYear(), h.getMonth(), 1); }
    return ESP.mes;
  }
  function espPeriodo() {
    var d = espMes(), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var fim = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { de: new Date(d.getFullYear(), d.getMonth(), 1), ate: fim > hoje ? hoje : fim };
  }
  function espNomeMes() {
    var d = espMes();
    return ['janeiro', 'fevereiro', 'mar\u00e7o', 'abril', 'maio', 'junho', 'julho', 'agosto',
            'setembro', 'outubro', 'novembro', 'dezembro'][d.getMonth()] + '/' + d.getFullYear();
  }
  // Casa a compra com o card do 177: 1) ID da solicitacao, 2) fundo + numero da proposta, 3) processo.
  // O numero da proposta vem com formatos diferentes dos dois lados: "0443" e "443", e no 177
  // um card pode trazer mais de uma ("358 e 359"). Normaliza e compara por conjunto.
  function espProps(v) {
    return clean(v || '').split(/[^0-9]+/).filter(Boolean).map(function (n) { return String(parseInt(n, 10)); });
  }
  function espCasar(sol, f) {
    var achados = [], fundoC = lower(f.fundo || ''), propsC = espProps(f.nProp);
    OPS.itens.forEach(function (it) {
      var o = it.ops;
      if (o.idSol && clean(o.idSol) === sol) { achados = [{ it: it, por: 'id' }]; return; }
      if (!propsC.length || !o.prop) return;
      var propsO = espProps(o.prop);
      if (!propsO.some(function (x) { return propsC.indexOf(x) !== -1; })) return;
      var fundoO = lower(o.fundo || '');
      var mesmo = !fundoC || !fundoO ||
        (/\b(1|i)\b/.test(fundoC) && /\b(1|i)\b/.test(fundoO)) ||
        (/\b(2|ii)\b/.test(fundoC) && /\b(2|ii)\b/.test(fundoO)) ||
        fundoC === fundoO;
      if (mesmo) achados.push({ it: it, por: 'prop' });
    });
    if (achados.length === 1 && achados[0].por === 'id') return { it: achados[0].it, certo: true };
    if (achados.length === 1) return { it: achados[0].it, certo: true };
    if (achados.length > 1) return { it: achados[0].it, certo: false, conferir: achados.length };
    return null;
  }
  function espLista() {
    if (!FIN.pag) return null;                                   // financeiro ainda nao carregado
    var salvo = FIN_FORCA;
    FIN_FORCA = espPeriodo();
    var pagas;
    try { pagas = finPagos(); } finally { FIN_FORCA = salvo; }
    return pagas.map(function (p) {
      var f = FORM.porSol[p.sol] || {}, vf = valoresFundo(p.sol) || {};
      var casa = espCasar(p.sol, f);
      return {
        sol: p.sol, pago: p.pago, f: f,
        face: vf.face || parseValor(f.face), valor: vf.pago || parseValor(f.prop),
        origem: f.tipo === 'contratual' ? 'Advogado Contratual' : f.tipo === 'sucumbencial' ? 'Advogado Sucumbencial' : 'Autor',
        casa: casa
      };
    });
  }
  function espCard(c) {
    var art = el('article', 'lcbk-card');
    var top = el('div', 'lcbk-top');
    top.appendChild(el('span', 'lcbk-num', '#' + c.sol));
    if (!c.casa) top.appendChild(el('span', 'lcbk-flag is-today', 'Falta entrar'));
    else if (!c.casa.certo) top.appendChild(el('span', 'lcbk-flag is-stuck', 'Conferir'));
    art.appendChild(top);
    art.appendChild(el('div', 'lcbk-title', (c.f.nome || c.casa && c.casa.it.ops.cedente || 'Compra #' + c.sol)));
    art.appendChild(el('div', 'lcbk-app', c.origem + (c.f.fundo ? ' \u00b7 ' + c.f.fundo : '')));
    var g = el('dl', 'lcbk-info');
    [['Valor de face', c.face ? moedaBR(c.face) : '\u2014'],
     ['Valor pago', c.valor ? moedaBR(c.valor) : '\u2014'],
     ['Pago em', fmtData(c.pago)],
     ['Proposta', c.f.nProp || '\u2014']].forEach(function (l) {
      g.appendChild(el('dt', null, l[0])); g.appendChild(el('dd', null, l[1]));
    });
    art.appendChild(g);
    var tags = el('div', 'lcbk-tags');
    if (c.casa) {
      var ch = el('span', 'lcbk-chip is-pago', 'No acompanhamento: ' + (c.casa.it.ops.etapa || '\u2014'));
      if (c.casa.it.href) { ch.style.cursor = 'pointer'; ch.title = 'Abrir o card do acompanhamento'; }
      tags.appendChild(ch);
    } else tags.appendChild(el('span', 'lcbk-chip is-ativo', 'N\u00e3o localizei no acompanhamento'));
    art.appendChild(tags);
    if (c.casa && c.casa.it.href) {
      art.style.cursor = 'pointer';
      art.setAttribute('tabindex', '0');
      art.addEventListener('click', function (e) { if (!abrirNoPainel(c.casa.it.href, c.casa.it.ops.cedente)) location.href = c.casa.it.href; e.preventDefault(); });
      art.addEventListener('keydown', function (e) { abrirComTecla(e, c.casa.it.href, c.casa.it.ops.cedente); });
    }
    return art;
  }
  function espSecao() {
    var sec = el('section', 'lcbk-col');
    sec.style.background = '#FBFCFE';
    var head = el('header', 'lcbk-head');
    head.style.cursor = 'pointer';
    var h = el('div');
    var t = el('h3', null, 'Compradas em ' + espNomeMes());
    h.appendChild(t);
    var lista = OPS.carregando ? null : espLista();
    if (!lista) {
      h.appendChild(el('small', null, OPS.carregando ? 'espelho \u00b7 aguardando as opera\u00e7\u00f5es'
        : FIN.carregando ? 'espelho \u00b7 lendo as compras...'
        : !ESP.aberta ? 'espelho \u00b7 clique para carregar as compras do m\u00eas'
        : 'espelho \u00b7 sem permiss\u00e3o para ler as compras'));
      head.appendChild(h);
      head.addEventListener('click', function () { ESP.aberta = !ESP.aberta; renderInst(); });
      sec.appendChild(head); return sec;
    }
    var soma = 0, falta = 0, conferir = 0;
    lista.forEach(function (c) { soma += c.valor || 0; if (!c.casa) falta++; else if (!c.casa.certo) conferir++; });
    h.appendChild(el('small', null, 'espelho \u00b7 n\u00e3o soma no acompanhamento \u00b7 ' + moedaBR(soma) +
      (falta ? '  \u00b7  ' + falta + ' falta entrar' : '') + (conferir ? '  \u00b7  ' + conferir + ' conferir' : '')));
    head.appendChild(h);
    head.appendChild(el('span', 'lcbk-count', fmtN(lista.length)));
    head.addEventListener('click', function () { ESP.aberta = !ESP.aberta; renderInst(); });
    sec.appendChild(head);
    if (!ESP.aberta) return sec;
    var body = el('div', 'lcbk-list');
    var barra = el('div', 'lcbk-tags');
    var bt = el('span', 'lcbk-chip' + (ESP.soFalta ? ' is-ativo' : ''), ESP.soFalta ? 'Mostrando s\u00f3 as que faltam' : 'Ver s\u00f3 as que faltam entrar');
    bt.style.cursor = 'pointer';
    bt.addEventListener('click', function (e) { e.stopPropagation(); ESP.soFalta = !ESP.soFalta; renderInst(); });
    barra.appendChild(bt);
    body.appendChild(barra);
    var mostra = ESP.soFalta ? lista.filter(function (c) { return !c.casa; }) : lista;
    mostra.sort(function (a, b) { return b.pago - a.pago; });
    if (!mostra.length) body.appendChild(el('p', 'lcbk-empty', 'Nada aqui'));
    mostra.slice(0, 50).forEach(function (c) { body.appendChild(espCard(c)); });
    if (mostra.length > 50) body.appendChild(el('p', 'lcbk-empty', 'mostrando 50 de ' + mostra.length));
    sec.appendChild(body);
    return sec;
  }

  function renderOperacoes() {
    if (!operacoesLiberado()) { uiI.board.replaceChildren(el('p', 'lcbk-empty', 'Vis\u00e3o restrita.')); return; }
    // o chrome da barra (mostrar o quadro, esconder a lista do Zeev, marcar Lista/Kanban) fica depois
    // do desvio no render geral, entao precisa ser feito aqui tambem.
    document.documentElement.classList.toggle('lcbk-on', stInst.view === 'kanban');
    $$('.lcbk-seg', uiI.bar).forEach(function (b) {
      var on = stInst.view === b.dataset.value;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    uiI.tools.style.display = stInst.view === 'kanban' ? '' : 'none';
    if (uiI.area) uiI.area.value = 'operacoes';
    if (uiI.layout) uiI.layout.value = 'operacoes';
    if (stInst.view !== 'kanban') return;                      // em Lista, quem manda e a tela do Zeev
    if (!OPS.em && !OPS.carregando && !OPS.erro) setTimeout(carregarOperacoes, 0);
    if (!OPS.em && !OPS.carregando && !(LC.base || LC.url)) setTimeout(renderInst, 600);   // ainda sem a URL da API
    // o financeiro (coluna espelho) so carrega quando a coluna e aberta E as operacoes ja terminaram:
    // puxar durante a carga das 4.760 atropelava a paginacao.
    if (ESP.aberta && OPS.em && !OPS.carregando && !FIN.carregando &&
        (!FIN.em || Date.now() - FIN.em.getTime() > 10 * 60000)) setTimeout(carregarFinanceiro, 0);
    var q = semAcentoMin(stInst.busca || '');
    var baldes = {};
    OPS_COLS.forEach(function (c) { baldes[c[0]] = []; });
    baldes.semcol = []; baldes.encerrada = [];
    OPS.itens.forEach(function (it) {
      if (q) {
        var alvo = semAcentoMin([it.numero, it.ops.cedente, it.ops.proc, it.ops.prop, it.ops.carga,
          it.ops.trib, it.ops.ident, it.ops.fundo, it.ops.tipo, it.ops.liq, it.atividade].join(' '));
        if (alvo.indexOf(q) === -1) return;
      }
      (baldes[it.col] || baldes.semcol).push(it);
    });
    var frag = document.createDocumentFragment();
    frag.appendChild(espSecao());                                   // 1a coluna: espelho das compras do mes
    var cols = OPS_COLS.slice();
    if (baldes.semcol.length) cols.push(['semcol', 'Sem coluna (tarefa fora de R00-R07)']);
    if (baldes.encerrada.length) cols.push(['encerrada', 'Encerradas sem "8 - Recebida"']);
    cols.forEach(function (c) {
      var lista = baldes[c[0]] || [];
      var sec = el('section', 'lcbk-col' + (c[0] === 'R07' || c[0] === 'semcol' || c[0] === 'encerrada' ? ' is-alert' : ''));
      var head = el('header', 'lcbk-head');
      var h = el('div');
      h.appendChild(el('h3', null, c[1]));
      var somaF = 0, somaP = 0, somaL = 0;
      lista.forEach(function (it) { somaF += it.face || 0; somaP += it.pago || 0; somaL += it.vlLiq || 0; });
      if (c[0] === 'receb') {
        var semL = lista.filter(function (it) { return !it.vlLiq; }).length;
        h.appendChild(el('small', null, 'L\u00edquido liberado ' + moedaBR(somaL) + (semL ? ' \u00b7 ' + semL + ' sem valor' : '')));
      } else if (somaF || somaP) {
        h.appendChild(el('small', null, 'Face ' + moedaBR(somaF) + ' \u00b7 Pago ' + moedaBR(somaP)));
      }
      head.appendChild(h);
      head.appendChild(el('span', 'lcbk-count', fmtN(lista.length)));
      sec.appendChild(head);
      var body = el('div', 'lcbk-list');
      if (!lista.length) body.appendChild(el('p', 'lcbk-empty', q ? 'Nada com esse filtro' : 'Nada aqui'));
      lista.sort(function (a, b) {                              // data prevista mais proxima primeiro, sem data no fim
        if (!a.dPrev && !b.dPrev) return 0;
        if (!a.dPrev) return 1;
        if (!b.dPrev) return -1;
        return a.dPrev - b.dPrev;
      });
      var lim = stInst.lim['ops_' + c[0]] || 50;
      lista.slice(0, lim).forEach(function (it) { body.appendChild(opsCard(it)); });
      if (lista.length > lim) body.appendChild(botaoMais(lista.length - lim, function () {
        stInst.lim['ops_' + c[0]] = lim + 50; renderInst();
      }));
      sec.appendChild(body);
      frag.appendChild(sec);
    });
    var rol = guardarRolagem(uiI.board);
    uiI.board.replaceChildren(frag);
    restaurarRolagem(uiI.board, rol);
    uiI.board.style.setProperty('--lcbk-cols', String(uiI.board.children.length));
    requestAnimationFrame(function () { ajustarAltura(uiI.board); });
    var st = OPS.carregando ? 'Carregando opera\u00e7\u00f5es: ' + (OPS.prog || '...')
      : OPS.erro ? 'Falha ao carregar as opera\u00e7\u00f5es: ' + OPS.erro
      : OPS.em ? OPS.itens.length + ' opera\u00e7\u00f5es carregadas \u00e0s ' + OPS.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
        (OPS.parcial ? '  \u00b7  \u26a0 LISTA INCOMPLETA: ' + OPS.itens.length + ' de ' + OPS.total : '')
      : '';
    if (uiI.status) uiI.status.textContent = st + '  |  Kanban ' + VERSAO;
  }

  function renderInstAgora() {
    if (!uiI.board) return;
    if (layoutInstAtivo() === 'operacoes') return renderOperacoes();     // visao propria do 177
    var lidos = itensDaLista();
    var completo = completoServe();
    if (!completo && LC.completo && LC.completo.base === LC.base && !LC.carregando) setTimeout(agendarAuto, 0);   // esteira pede outra carga
    var layoutReal = layoutInstAtivo();
    var L = LAYOUTS_INST[layoutReal];
    var layoutId = layoutReal === 'comercialExec' ? 'comercial' : layoutReal;     // mesmas regras da esteira comercial
    // O resumo por pessoa e o filtro "Com quem" seguem a esteira escolhida: na Esteira jur\u00eddica,
    // s\u00f3 entram processos em etapas do jur\u00eddico (a menos que "Mostrar outras \u00e1reas" esteja marcado).
    var foraDaArea = 0, foraDoTime = 0;
    var buscando = !!stInst.busca;
    if (/^fundo/.test(layoutId) && !FINFORM.carregando && LC.base && FINFORM.chave !== 'fundos|' + LC.base && listaPronta()) {
      FINFORM.carregando = true; FINFORM.chave = 'fundos|' + LC.base;
      var hojeF = new Date(), flF = fluxosNegociacao(), iF = 0; hojeF.setHours(0, 0, 0, 0);
      (function proxF() {
        if (iF >= flF.length) { FINFORM.carregando = false; FINFORM.em = new Date(); if (!FORM.em) FORM.em = new Date(); setTimeout(salvarCache, 0); return renderInst(); }
        lerFormPai(flF[iF++], { limpo: true }, new Date(hojeF.getTime() - 240 * DIA), hojeF, {}).then(proxF, proxF);
      })();
    }
    var COM_VALORES = ['comercial', 'comercialExec', 'executivo', 'juridico', 'diretor'];   // telas que mostram valor de face e valor pago
    if (layoutId === 'financeiro' || (COM_VALORES.indexOf(layoutId) !== -1 && lidos.some(function (it) { return it.tipo === 'filho'; }))) {
      var idadeF = FORM.em ? Date.now() - FORM.em.getTime() : Infinity;
      var velhoF = !FORM.em || FORM.base !== LC.base || idadeF > 3 * 60000 || (VOLTOU.em && idadeF > 15000);
      if (velhoF && !FORM.carregando && listaPronta() && !(FORM.erro && FORM.base === LC.base)) setTimeout(carregarFormularios, 0);
    }
    if ((layoutId === 'triagem' || layoutId === 'inatividade' || layoutId === 'relnovos' || layoutId === 'comercial' ||
         layoutId === 'comercialExec' || layoutId === 'executivo' || layoutId === 'diretor') &&
        listaPronta() && !FORMP.carregando && lidos.some(function (it) { return it.tipo !== 'filho'; })) {
      var modoP = layoutId === 'inatividade' || layoutId === 'relnovos' ? layoutId : 'triagem';
      var chaveP = LC.base + '|' + modoP;
      var velhoP = !FORMP.em || FORMP.chave.indexOf(chaveP + '|') !== 0 || Date.now() - FORMP.em.getTime() > 10 * 60000;
      if (velhoP && !(FORMP.erro && FORMP.chave.indexOf(chaveP + '|') === 0)) setTimeout(function () { carregarFormPai(modoP, lidos); }, 0);
    }
    lidos.forEach(function (it) { if (it.atividade) { var cl = classificar(it.tipo, it.atividade); it.stage = cl.etapa; it.area = cl.area; } });
    lidos.forEach(enriquecer);
    if (buscando && LB.q === stInst.busca && LB.itens.length) {       // junta o que o Zeev achou
      var ja = {};
      lidos.forEach(function (it) { ja[it.num] = 1; });
      LB.itens.forEach(function (it) { if (!ja[it.num]) lidos.push(it); });
    }
    if (stInst.comigo && MEU.nums) {
      descobrirMeuNome(lidos);                                       // sem isso, s\u00f3 as tarefas que est\u00e3o comigo
      lidos = lidos.filter(function (it) { return MEU.nums[it.num] || meuLead(it); });
    }
    var ehFundo = /^fundo/.test(layoutId);
    montarFiltroAtivo(lidos.filter(function (it) { return !L.esteira || L.place(it) !== 'outros'; }));
    var semRecorte = !ehFundo && (buscando || stInst.comigo);         // busca e "Comigo" ignoram esteira/time/pessoa (exceto nos fundos)
    var todos = lidos.filter(function (it) {
      if (semRecorte) return true;
      if (stInst.ativo && !combinaAtivo(it, stInst.ativo)) return false;   // filtro de tipo de ativo
      if (layoutId === 'relrd' && stInst.relStatus && it.tipo === 'relacionamento' && statusRel(it) !== stInst.relStatus) return false;
      if (L.esteira && (!stInst.outras || ehFundo) && L.place(it) === 'outros') { foraDaArea++; return false; }
      if (stInst.time && timeDe(it) !== stInst.time && !(timeDe(it) === 'filho' && stInst.time !== 'triagem')) {
        foraDoTime++;
        return false;
      }
      return true;
    });
    var chaveAtor = function (it) { return it.ativo && it.quem ? (it.fila ? rotuloFila(it) : it.quem) : ''; };
    var atores = {};
    todos.forEach(function (it) {
      var k = chaveAtor(it);
      if (!k) return;
      var a = atores[k] || (atores[k] = { k: k, total: 0, atrasados: 0, times: {}, fila: !!it.fila,
                                          membros: it.fila ? membrosFila(it) : '' });
      a.total++;
      if (it.late) a.atrasados++;
      var tm = timeDe(it);
      a.times[tm] = (a.times[tm] || 0) + 1;
    });
    if (stInst.ator && !atores[stInst.ator]) stInst.ator = '';
    var itens = stInst.ator && !semRecorte ? todos.filter(function (it) { return chaveAtor(it) === stInst.ator; }) : todos;
    if (layoutId === 'diretor') {
      desenharMatriz(todos);
      if (stInst.vend) itens = itens.filter(function (it) { return donoDe(it) === stInst.vend; });
    } else if (uiI.matriz) uiI.matriz.style.display = 'none';
    if (layoutId === 'inatividade' || layoutId === 'relnovos') {        // colunas = meses de entrada, do mais antigo ao atual
      var etapaM = L.etapa, contM = {};
      lidos.forEach(function (it) { if (antigoNa(it, etapaM)) contM[mesChave(it.inicioEm)] = 1; });
      MESES.cols = Object.keys(contM).sort().map(function (k) {
        return { id: 'mes_' + k, name: nomeMesChave(k), dica: etapaM === 'ppp' ? 'PPP abertos neste m\u00eas e ainda parados' : 'PPF abertos neste m\u00eas e ainda em PPF' };
      });
    }
    if (L.propHoje && listaPronta()) carregarPropostasHoje();
    var COL_PAGO = stInst.comigo ? '' :                              // vis\u00e3o individual: pago = m\u00eas corrente
      ({ comercial: 'fechados', comercialExec: 'fechados', executivo: 'fechados', juridico: 'pos', diretor: 'st_pago' }[layoutId] || '');
    if (COL_PAGO && listaPronta() && periodoPorPagamento()) carregarPagosPeriodo();
    if (layoutId === 'relrd') {                                       // colunas = motivos (ordem do funil do RD)
      carregarFormRel();
      var contR = {}, nomeR = {};
      lidos.forEach(function (it) {
        if (it.tipo !== 'relacionamento') return;
        if (stInst.relStatus && statusRel(it) !== stInst.relStatus) return;
        var m = classeRel(it), k = 'rel_' + slug(m);
        contR[k] = (contR[k] || 0) + 1; nomeR[k] = nomeR[k] || m;
      });
      var ordemRd = function (nome) {
        var t = lower(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (/^sem classifica/.test(t)) return 999;
        for (var i = 0; i < ORDEM_RD.length; i++) if (t.indexOf(ORDEM_RD[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '')) === 0) return i;
        return 100;
      };
      RELRD.cols = Object.keys(contR).sort(function (a, b) { return ordemRd(nomeR[a]) - ordemRd(nomeR[b]) || contR[b] - contR[a]; })
        .map(function (k) { return { id: k, name: nomeR[k], dica: RELRD_FORM.carregando ? 'lendo os formul\u00e1rios\u2026' : '' }; });
    }
    if (uiI.fRelStatus) uiI.fRelStatus.style.display = layoutId === 'relrd' ? '' : 'none';
    if (uiI.fPago) { uiI.fPago.style.display = COL_PAGO ? '' : 'none'; uiI.fPago.classList.toggle('is-on', !!stInst.pagoPer); }
    if (layoutId === 'rejeitados') {                                  // colunas = motivos presentes na lista
      var cont = {}, nomeM = {};
      lidos.forEach(function (it) {
        if (it.ativo || it.tipo === 'filho' || !rejeitadoTriagem(it)) return;
        var m = motivoRejeicao(it), k = slug(m);
        cont[k] = (cont[k] || 0) + 1; nomeM[k] = nomeM[k] || m;
      });
      REJ.cols = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; })
        .map(function (k) { return { id: k, name: nomeM[k], alert: true, encerrada: true }; });
    }
    var cols = L.cols(), buckets = {}, q = stInst.busca.toLowerCase(), ocultos = 0, achados = 0, iColCor = 0;
    // filtro de etapa: op\u00e7\u00f5es = colunas da esteira atual
    if (uiI.fEtapa) {
      var opE = [['', 'Etapa: todas']].concat(cols.filter(function (c) { return c.id !== 'outros'; }).map(function (c) { return [c.id, c.name]; }));
      var chaveE = opE.map(function (o) { return o[0]; }).join('|');
      if (uiI.fEtapa._chave !== chaveE) {
        uiI.fEtapa._chave = chaveE;
        uiI.fEtapa.replaceChildren();
        opE.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; uiI.fEtapa.appendChild(op); });
      }
      if (stInst.etapa && chaveE.split('|').indexOf(stInst.etapa) === -1) stInst.etapa = '';
      uiI.fEtapa.value = stInst.etapa;
    }
    cols.forEach(function (c) { buckets[c.id] = []; });
    itens.forEach(function (it) {
      var col = L.place(it);
      if (!buckets[col]) return;
      var cpfI = (it.info || {}).cpf ? it.info.cpf + ' ' + it.info.cpf.replace(/\D/g, '') : '';
      var texto = [it.numero, it.titulo, it.processo, it.atividade, it.quem, (it.info || {}).procNum, cpfI].join(' ').toLowerCase();
      var qd = q.replace(/\D/g, '');
      if (q && !it._busca && texto.indexOf(q) === -1 && !(qd.length >= 4 && texto.replace(/\D/g, ' ').indexOf(qd) !== -1)) {
        ocultos++;
        return;
      }
      if (q) achados++;
      buckets[col].push(it);
      if (L.espelho) {                                                 // c\u00f3pia, n\u00e3o move (pode ser mais de uma coluna)
        var esp = L.espelho(it);
        (esp && esp.push ? esp : [esp]).forEach(function (e) { if (e && e !== col && buckets[e]) buckets[e].push(it); });
      }
    });
    if (COL_PAGO && buckets[COL_PAGO] && periodoPorPagamento() && PAGOPER.em) {
      var rP = intervaloPagos(), fimP = new Date(rP.fim.getTime() + DIA), jaPG = {};
      var noPer = function (it) { var d = dataPagamento(it); return d && d >= rP.ini && d < fimP; };
      buckets[COL_PAGO] = buckets[COL_PAGO].filter(function (it) { if (!noPer(it)) return false; jaPG[it.num] = 1; return true; });
      Object.keys(PAGOPER.extra).forEach(function (k) {                // pagas no per\u00edodo, abertas em outros meses
        var it = PAGOPER.extra[k];
        if (!it || jaPG[it.num] || it.tipo !== 'filho') return;
        if (!it._enr) { it._enr = 1; if (it.atividade) { var clX = classificar(it.tipo, it.atividade); it.stage = clX.etapa; it.area = clX.area; } enriquecer(it); }
        if (stInst.ativo && !combinaAtivo(it, stInst.ativo)) return;
        if (q && [it.numero, it.titulo, it.processo, it.atividade, it.quem].join(' ').toLowerCase().indexOf(q) === -1) return;
        if (L.place(it) !== COL_PAGO || !noPer(it)) return;
        jaPG[it.num] = 1; buckets[COL_PAGO].push(it);
      });
    }
    conferirPagasForaDaColuna(lidos, L, buckets, COL_PAGO);           // rede de prote\u00e7\u00e3o
    // s\u00f3 depois dos formul\u00e1rios lidos ao menos uma vez: antes disso TODAS parecem sem valor
    if (COL_PAGO && buckets[COL_PAGO] && FORM.em && !FORM.carregando) completarValoresFaltantes(buckets[COL_PAGO]);
    if (L.propHoje && buckets.prop_hoje) {                            // todas as propostas do dia, de qualquer per\u00edodo ou filtro
      var jaPH = {};
      lidos.concat(PHOJE.extra ? Object.keys(PHOJE.extra).map(function (k) { return PHOJE.extra[k]; }) : []).forEach(function (it) {
        if (!it || it.tipo !== 'filho' || !PHOJE.sols[it.num] || jaPH[it.num]) return;
        var fPH = FORM.porSol[it.num];
        if (fPH && !fPH.prop && !(fPH.partes && ['autor', 'contratual', 'sucumbencial'].some(function (k) { return fPH.partes[k] && fPH.partes[k].pp; }))) return;   // sem proposta preenchida
        jaPH[it.num] = 1;
        if (!it._enr) { it._enr = 1; if (it.atividade) { var clP = classificar(it.tipo, it.atividade); it.stage = clP.etapa; it.area = clP.area; } enriquecer(it); }
        buckets.prop_hoje.push(it);
      });
    }
    // Se TODOS os carregados ca\u00edram numa \u00fanica coluna, o total do Zeev PODE ser o total dela,
    // mas s\u00f3 se a lista estiver filtrada por essa etapa. O script n\u00e3o tem como saber isso:
    // a pessoa confirma com um clique, e a confirma\u00e7\u00e3o vale s\u00f3 para esse total e essa coluna.
    var totalLista = totalZeev();
    var comItens = cols.filter(function (c) { return buckets[c.id].length; });
    var candidata = (!completo && totalLista && totalLista > todos.length && !q && !stInst.ator && !foraDaArea &&
                     comItens.length === 1 && buckets[comItens[0].id].length === lidos.length) ? comItens[0].id : '';
    var chaveTotal = candidata + '|' + totalLista + '|' + location.pathname;
    var colTotal = candidata && stInst.totalConfirmado === chaveTotal ? candidata : '';

    var frag = document.createDocumentFragment();
    cols.forEach(function (c) {
      var list = buckets[c.id];
      if (stInst.etapa && c.id !== stInst.etapa) return;               // filtro de etapa
      if (c.opcional && !list.length) return;
      if (semRecorte && !list.length) return;                          // na busca e no "Comigo", s\u00f3 colunas com cards
      var sec = el('section', 'lcbk-col' + (c.alert ? ' is-alert' : '') + (c.ok ? ' is-ok' : ''));
      sec.style.setProperty('--lcbk-cor', corDaColuna(c, iColCor++));
      sec.setAttribute('data-col', c.id);
      var head = el('header', 'lcbk-head');
      var h = el('div');
      h.appendChild(el('h3', null, c.name));
      var n = list.length;
      var somaFace = list.reduce(function (a, it) { var f = it.info || {}; return a + (f.faceN || valorNum(f.face)); }, 0);
      var somaProp = list.reduce(function (a, it) { return a + ((it.info || {}).propN || 0); }, 0);
      if ((somaFace || somaProp) && !c.dica) c.dica = '';
      if (c.id === colTotal) {
        n = totalLista;
        var sm = el('small', null, 'Total da lista do Zeev, confirmado por voc\u00ea (' + list.length + ' nesta p\u00e1gina) ');
        var desf = el('button', 'lcbk-linkbtn', 'desfazer');
        desf.type = 'button';
        desf.addEventListener('click', function () { stInst.totalConfirmado = ''; renderInst(); });
        sm.appendChild(desf);
        h.appendChild(sm);
      } else if (c.id === candidata) {
        var sm2 = el('small', null, list.length + ' nesta p\u00e1gina. Lista filtrada s\u00f3 por esta etapa? ');
        var usar = el('button', 'lcbk-linkbtn', 'Usar total do Zeev (' + fmtN(totalLista) + ')');
        usar.type = 'button';
        usar.addEventListener('click', function () { stInst.totalConfirmado = chaveTotal; renderInst(); });
        sm2.appendChild(usar);
        h.appendChild(sm2);
      } else if (c.dica != null) {
        if (c.dica) { var dc = el('small', 'lcbk-dica', c.dica); dc.title = c.dica; h.appendChild(dc); }
        var somaEl = function (cls, rot, v) {
          var e = el('small', 'lcbk-soma' + cls); e.title = rot + ': ' + v;
          e.appendChild(el('span', 'l', rot)); e.appendChild(el('span', 'v', v)); return e;
        };
        if (somaFace) h.appendChild(somaEl('', 'Valor de Face', moedaBR(somaFace)));
        if (somaProp || somaFace) h.appendChild(somaEl(' is-prop', 'Valor de Desembolso', moedaBR(somaProp)));
      }
      head.appendChild(h);
      var parcPG = periodoPorPagamento() && ['fechados', 'pos', 'st_pago'].indexOf(c.id) !== -1 && pagosParcial();
      var cEl = el('span', 'lcbk-count', fmtN(n) + (parcPG ? '\u2026' : ''));
      if (parcPG) { cEl.style.opacity = '.45'; cEl.title = 'N\u00famero parcial: o Kanban ainda est\u00e1 carregando. Espere o aviso sumir antes de usar este valor.'; }
      head.appendChild(cEl);
      if (parcPG) { h.style.opacity = '.6'; }
      var nAtr = 0, nHoje = 0, nFila = 0;
      list.forEach(function (it) { if (it.ativo) { if (it.late) nAtr++; else if (it.today) nHoje++; if (it.fila) nFila++; } });
      if (nAtr || nHoje || nFila) {
        var ind = el('div', 'lcbk-ind');
        if (nAtr) ind.appendChild(el('span', 'lcbk-ind-x is-atr', fmtN(nAtr) + (nAtr === 1 ? ' atrasado' : ' atrasados')));
        if (nHoje) ind.appendChild(el('span', 'lcbk-ind-x is-hoje', fmtN(nHoje) + (nHoje === 1 ? ' vence hoje' : ' vencem hoje')));
        if (nFila) ind.appendChild(el('span', 'lcbk-ind-x is-fila', fmtN(nFila) + ' sem respons\u00e1vel'));
        h.appendChild(ind);
      }
      if (list.length && !/^fundo/.test(layoutId)) {
        var bx = el('button', 'lcbk-exp', 'Exportar');
        bx.type = 'button';
        bx.title = 'Baixar esta coluna em planilha (CSV), com nome, CPF, telefone e e-mail';
        (function (col, itensCol, b) { b.addEventListener('click', function (e) { e.stopPropagation(); exportarColuna(col, itensCol, b); }); })(c, list.slice(), bx);
        head.appendChild(bx);
      }
      // t\u00edtulo, contador e Exportar na 1\u00aa linha; descri\u00e7\u00e3o, valores e indicadores com a largura toda
      (function () {
        var h3 = head.querySelector('h3');
        if (!h3) return;
        var topo = el('div', 'lcbk-htop');
        topo.appendChild(h3);
        [].slice.call(head.children).forEach(function (x) { if (x.classList && (x.classList.contains('lcbk-count') || x.classList.contains('lcbk-exp'))) topo.appendChild(x); });
        head.insertBefore(topo, head.firstChild);
        head.classList.add('is-empilhado');
      })();
      sec.appendChild(head);
      var body = el('div', 'lcbk-list');
      if (!list.length) body.appendChild(el('p', 'lcbk-empty', q ? 'Nada com esse filtro' : 'Nada aqui'));
      list.sort(function (a, b) {
        if (c.encerrada) return (b.fimEm ? b.fimEm.getTime() : 0) - (a.fimEm ? a.fimEm.getTime() : 0);
        if (a.late !== b.late) return a.late ? -1 : 1;
        var da = a.due && a.due.date ? a.due.date.getTime() : 8.64e15;
        var db = b.due && b.due.date ? b.due.date.getTime() : 8.64e15;
        return da - db;
      });
      var limI = (stInst.lim[c.id] || CFG.lista.cardsPorColuna);
      list.slice(0, limI).forEach(function (it) { it._col = c; body.appendChild(cardInst(it, layoutId)); });
      if (list.length > limI) body.appendChild(botaoMais(list.length - limI, function () {
        stInst.lim[c.id] = limI + CFG.lista.cardsPorColuna; renderInst();
      }));
      sec.appendChild(body);
      frag.appendChild(sec);
    });
    uiI.board.replaceChildren(frag);
    uiI.board.classList.toggle('is-loading', !!LC.carregando);
    if (buscando && !achados) {
      uiI.board.appendChild(el('p', 'lcbk-busca-vazia', LB.carregando && LB.q === stInst.busca
        ? 'Procurando "' + stInst.busca + '" em todas as solicita\u00e7\u00f5es que voc\u00ea pode ver no Zeev\u2026'
        : 'Nada encontrado para "' + stInst.busca + '". Confira a grafia, ou procure pelo n\u00famero da solicita\u00e7\u00e3o, CPF ou n\u00famero do processo.'));
    } else if (stInst.comigo && MEU.carregando && !MEU.nums) {
      uiI.board.appendChild(el('p', 'lcbk-busca-vazia', 'Buscando as suas tarefas abertas\u2026'));
    } else if (stInst.comigo && !uiI.board.children.length) {
      uiI.board.appendChild(el('p', 'lcbk-busca-vazia', MEU.erro ? 'N\u00e3o foi poss\u00edvel ler as suas tarefas abertas.'
        : 'Nenhuma solicita\u00e7\u00e3o desta lista est\u00e1 com voc\u00ea agora.'));
    }
    uiI.board.style.setProperty('--lcbk-cols', String(uiI.board.children.length || 1));
    uiI.board.classList.add('lcbk-largo');
    uiI.btnComigo.classList.toggle('is-on', stInst.comigo);
    uiI.btnComigo.setAttribute('aria-pressed', stInst.comigo ? 'true' : 'false');
    uiI.btnComigo.textContent = stInst.comigo && !MEU.nums ? 'Comigo\u2026' : 'Comigo';

    // Filtro e resumo por ator (quem est\u00e1 com a atividade atual)
    var lista = Object.keys(atores).map(function (k) { return atores[k]; })
      .sort(function (a, b) { return b.total - a.total || a.k.localeCompare(b.k); });
    var ORDEM_TIME = { triagem: 0, comercial: 1, juridico: 2, '': 3 };
    lista.forEach(function (a) {                 // time principal de cada pessoa
      var melhor = '', max = 0;
      Object.keys(a.times).forEach(function (t) { if (a.times[t] > max) { max = a.times[t]; melhor = t; } });
      a.time = NOMES_TIME[melhor] ? melhor : '';
    });
    uiI.fAtor.replaceChildren(el('option', null, 'Com quem: todos'));
    uiI.fAtor.options[0].value = '';
    ['triagem', 'comercial', 'juridico', '', 'fila'].forEach(function (t) {
      var doTime = lista.filter(function (a) { return t === 'fila' ? a.fila : (!a.fila && a.time === t); });
      if (!doTime.length) return;
      var g = el('optgroup');
      g.label = t === 'fila' ? 'Na fila (ningu\u00e9m assumiu)' : (NOMES_TIME[t] || 'Outros');
      doTime.forEach(function (a) {
        var o = el('option', null, a.k + ' (' + a.total + ')');
        o.value = a.k;
        g.appendChild(o);
      });
      uiI.fAtor.appendChild(g);
    });
    uiI.fAtor.value = stInst.ator;
    uiI.fTime.value = stInst.time;
    var box = el('div', 'lcbk-resumo');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Quantos est\u00e3o com cada pessoa');
    lista.slice().sort(function (a, b) {
      return (a.fila - b.fila) || ORDEM_TIME[a.time] - ORDEM_TIME[b.time] || b.total - a.total;
    }).slice(0, 60).forEach(function (a) {
      var b = el('button', 'lcbk-pessoa' + (a.fila ? ' is-fila' : '') + (stInst.ator === a.k ? ' is-on' : ''));
      if (a.fila) b.title = 'Ningu\u00e9m assumiu. Pode ser assumida por: ' + a.membros;
      b.type = 'button';
      b.setAttribute('aria-pressed', stInst.ator === a.k ? 'true' : 'false');
      b.appendChild(el('span', 'lcbk-time', a.fila ? 'Sem dono' : (NOMES_TIME[a.time] || 'Outros')));
      b.appendChild(el('strong', null, a.k));
      b.appendChild(el('span', null, a.total + (a.total === 1 ? ' processo' : ' processos')));
      if (a.atrasados) b.appendChild(el('span', 'is-stuck', a.atrasados + (a.atrasados === 1 ? ' atrasado' : ' atrasados')));
      b.addEventListener('click', function () { stInst.ator = stInst.ator === a.k ? '' : a.k; renderInst(); });
      box.appendChild(b);
    });
    uiI.resumo.replaceChildren(box);
    var verResumo = ls('lcbKanbanResumo') !== 'off';
    uiI.resumo.style.display = verResumo && stInst.view === 'kanban' && lista.length && !(EH_GESTOR && stInst.painel) && layoutInstAtivo() !== 'diretor' ? '' : 'none';
    if (uiI.btnResumo) {
      uiI.btnResumo.style.display = stInst.view === 'kanban' && lista.length && !(EH_GESTOR && stInst.painel) ? '' : 'none';
      uiI.btnResumo.textContent = verResumo ? 'Ocultar pessoas' : 'Mostrar pessoas';
      uiI.btnResumo.setAttribute('aria-pressed', verResumo ? 'true' : 'false');
    }
    requestAnimationFrame(function () { ajustarAltura(uiI.board); });
    if (uiI.btnFixo) {
      var fixo = usandoFixo(), temFiltro = LC.url && !ehListaPadrao(new URL(LC.url));
      uiI.btnFixo.textContent = fixo ? 'Filtro fixo \u2713 (soltar)' : 'Fixar filtro';
      uiI.btnFixo.style.display = fixo || temFiltro ? '' : 'none';
      uiI.btnFixo.classList.toggle('is-on', fixo);
    }
    renderPainel(lidos, completo, totalZeev());
    renderFinanceiro();
    var ehFin = layoutId === 'financeiro' && finModo() !== 'kanban';
    uiI.board.style.display = ehFin ? 'none' : '';
    if (ehFin) { uiI.resumo.style.display = 'none'; uiI.aviso.style.display = 'none'; if (uiI.matriz) uiI.matriz.style.display = 'none'; }
    if (uiI.btnPainel) {
      uiI.btnPainel.style.display = EH_GESTOR && stInst.view === 'kanban' ? '' : 'none';
      uiI.btnPainel.textContent = stInst.painel ? 'Ocultar painel do gestor' : 'Mostrar painel do gestor';
    }

    var total = totalZeev();
    var parcial = total && total > lidos.length && !(completo && !LC.completo.limitado);
    var vazia = L.esteira && !todos.length && foraDaArea && !foraDoTime;
    var soTime = !todos.length && foraDoTime && stInst.time;
    // esteira comercial numa lista sem nenhuma negocia\u00e7\u00e3o (Filho): explica onde est\u00e1 o funil
    var semNeg = layoutId === 'comercial' && !buscando && lidos.length >= 30 &&
      !lidos.some(function (it) { return it.tipo === 'filho'; });
    uiI.aviso.textContent = soTime
      ? 'O filtro "Time: ' + (NOMES_TIME[stInst.time] || stInst.time) + '" est\u00e1 escondendo os ' + fmtN(foraDoTime) +
        ' processos desta esteira. Troque para "Time: todos".'
      : semNeg
      ? 'Esta lista n\u00e3o tem nenhuma negocia\u00e7\u00e3o (fluxos Filho): por isso Fechado comercialmente, Fechados e Perdidas aparecem zerados. ' +
        (EH_GESTOR || CFG.pathGestor.test(location.pathname)
          ? 'Confira o filtro do Zeev: ele pode estar limitando a lista a um fluxo s\u00f3.'
          : 'Acompanhar solicita\u00e7\u00f5es mostra s\u00f3 as solicita\u00e7\u00f5es ligadas a voc\u00ea. Para ver o funil comercial de todos, use Monitorar > Solicita\u00e7\u00f5es.')
      : vazia
      ? 'Nenhum dos ' + lidos.length + ' processos desta p\u00e1gina est\u00e1 numa etapa da ' + L.nome + '. ' +
        (parcial ? 'A lista tem ' + fmtN(total) + ' processos e o Zeev s\u00f3 carregou esta p\u00e1gina: use o Filtrar do Zeev (por exemplo, fluxo Filho e status Em andamento) para trazer os processos desta esteira.' : 'Marque "Mostrar outras \u00e1reas" para ver onde eles est\u00e3o.')
      : parcial ? 'Mostrando ' + lidos.length + ' de ' + fmtN(total) +
        '. As colunas e a contagem por pessoa consideram s\u00f3 os carregados. Para o n\u00famero exato de uma pessoa, use Filtrar do Zeev pelo respons\u00e1vel: o total "inst\u00e2ncia(s) encontrada(s)" passa a ser o dela.' : '';
    if (completo && LC.completo.limitado && !vazia) {
      uiI.aviso.textContent = 'Carregados os primeiros ' + fmtN(lidos.length) + ' de ' + fmtN(total) +
        ' (limite de ' + fmtN(CFG.lista.maxItens) + ' para n\u00e3o pesar no Zeev). Filtre a lista para ter os n\u00fameros completos.';
    }
    if (LC.erro) uiI.aviso.textContent = 'Lista completa: ' + LC.erro + '. Mostrando s\u00f3 a p\u00e1gina atual.';
    uiI.aviso.style.display = !ehFin && (soTime || semNeg || vazia || (parcial && !colTotal) || LC.erro || (completo && LC.completo.limitado)) &&
      stInst.view === 'kanban' ? '' : 'none';
    // bot\u00e3o de carregar tudo
    var falta = !completo && total && total > lidos.length && LC.url;
    uiI.btnTudo.style.display = (falta || LC.carregando) && stInst.view === 'kanban' ? '' : 'none';
    uiI.btnTudo.textContent = LC.carregando ? LC.prog + ' (cancelar)' :
      'Carregar todas (' + fmtN(Math.min(total || 0, CFG.lista.maxItens)) + ')';
    if (LC.carregando) uiI.btnTudo.textContent = LC.prog + ' Cancelar';
    uiI.btnAtual.style.display = completo && !LC.carregando && stInst.view === 'kanban' ? '' : 'none';
    var origem = completo
      ? (LC.completo.periodo ? nomePeriodo(LC.completo.periodo) + ': ' + fmtN(lidos.length) + ' carregadas' +
           (LC.completo.funil ? ' (funil ' + (LC.completo.funil === 'comercial' ? 'comercial' : 'jur\u00eddico') + ')' : '')
         : LC.completo.funil ? (LC.completo.funil === 'pai' ? 'Leads em andamento' : LC.completo.funil === 'rel' ? 'Relacionamento' : LC.completo.funil === 'fin' ? 'Negocia\u00e7\u00f5es em andamento' : LC.completo.funil === 'nada' ? 'Financeiro' : 'Funil ' + (LC.completo.funil === 'comercial' ? 'comercial' : 'jur\u00eddico')) + ': ' + fmtN(lidos.length) + ' carregadas (s\u00f3 o que a esteira usa)'
         : LC.completo.limitado ? fmtN(lidos.length) + ' de ' + fmtN(total) + ' carregados'
                              : 'Todas as ' + fmtN(lidos.length) + ' carregadas') +
        ' \u00e0s ' + LC.completo.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : (total ? lidos.length + ' de ' + fmtN(total) : lidos.length + ' nesta p\u00e1gina');
    uiI.status.textContent = origem +
      (stInst.ator ? ' | filtrando: ' + stInst.ator + ' (' + itens.length + ')' : '') +
      (foraDaArea ? ' | ' + foraDaArea + ' em outras \u00e1reas' : '') +
      (foraDoTime ? ' | ' + foraDoTime + ' de outros times' : '') +
      (buscando ? ' | busca: ' + achados + ' encontrado(s)' + (LB.carregando ? ', procurando no Zeev\u2026' : '') : '') +
      (FORMP.carregando ? ' | lendo valores dos leads\u2026' : FORMP.erro && layoutId !== 'comercial' && layoutId !== 'juridico' ? ' | valores dos leads indispon\u00edveis (' + FORMP.erro + ')' : '') +
      (layoutId === 'comercial' || layoutId === 'juridico' ? (FORM.carregando ? ' | lendo valores das negocia\u00e7\u00f5es\u2026' :
        !FORM.em && LC.carregando ? ' | valores e motivos entram quando a lista terminar' : FORM.erro ? ' | valores indispon\u00edveis (' + FORM.erro + ')' :
        FORM.incompleto ? ' | valores: export cortado em 1.000 linhas' :
        ' | valores: ' + fmtN(Object.keys(FORM.porSol || {}).length) + ' negocia\u00e7\u00f5es lidas') : '') +
      (FORM.erro ? ' | \u26a0 VALORES N\u00c3O LIDOS (' + FORM.erro + '): valor de face e valor pago podem estar errados' : '') +
      (PAGOFORA.length ? ' | \u26a0 ' + PAGOFORA.length + ' paga(s) confirmada(s) na T31 FORA de Fechados (PAGO): ' +
        PAGOFORA.slice(0, 12).map(function (n) { return '#' + n; }).join(', ') + ' \u2014 me avise' : '') +
      (layoutId === 'juridico' && FORM.em ? (function () {
        var nDJ = 0, nAG = 0;
        Object.keys(FORM.porSol || {}).forEach(function (k) {
          var f = FORM.porSol[k]; if (f && f.djAnal) nDJ++; if (f && f.aguProt) nAG++;
        });
        return ' | campos lidos \u2192 \"DataJuri analisado\": ' + fmtN(nDJ) + ' \u00b7 \"Protocolo AGU\": ' + fmtN(nAG);
      })() : '') +
      (stInst.comigo ? ' | vis\u00e3o individual: ' + (EU_NOME || '\u26a0 n\u00e3o consegui identificar voc\u00ea (abra uma tarefa sua)') : '') +
      (LC.completo && LC.completo.daCopia && LC.carregando ? ' | c\u00f3pia salva, atualizando\u2026' : '') +
      (layoutId === 'comercial' && FORM.em ? (function () {
        var achadas = {}, pagas = CFG.producao.propostasPagas || [];
        Object.keys(FORM.porSol).forEach(function (k) { (FORM.porSol[k].props || []).forEach(function (n) { if (pagas.indexOf(n) !== -1) achadas[n] = 1; }); });
        var n = Object.keys(achadas).length;
        return pagas.length ? ' | pagos do financeiro: ' + n + ' de ' + pagas.length + ' achados no Zeev' +
          (n < pagas.length ? ' (faltam: ' + pagas.filter(function (x) { return !achadas[x]; }).join(', ') + ')' : '') : '';
      })() : '') +
      (stInst.ativo ? ' | ativo: ' + (stInst.ativo === 'PRC*' ? 'Precat\u00f3rio (todos)' : stInst.ativo) : '') +
      (usandoFixo() ? ' | filtro fixo ativo' : '') +
      (stInst.comigo ? ' | s\u00f3 comigo' + (MEU.erro ? ' (n\u00e3o foi poss\u00edvel ler suas tarefas)' : '') : '') + ' | Kanban ' + VERSAO +
      (ocultos ? ' | ' + ocultos + ' oculto(s) pela busca' : '');
    document.documentElement.classList.toggle('lcbk-on', stInst.view === 'kanban');
    $$('.lcbk-seg', uiI.bar).forEach(function (b) {
      var on = stInst.view === b.dataset.value;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    uiI.tools.style.display = stInst.view === 'kanban' ? '' : 'none';
    if (uiI.area) {
      var temNaArea = [].some.call(uiI.layout.options, function (o) { return o.value === layoutReal; });
      if (!temNaArea) { uiI.area.value = areaDoLayout(layoutReal); montarPipelines(uiI.area.value); }
    }
    uiI.layout.value = layoutReal;
    uiI.outras.parentNode.style.display = L.esteira && !/^fundo/.test(layoutId) ? '' : 'none';
    if (/^fundo/.test(layoutId)) {                                       // externos: s\u00f3 o essencial na barra
      [uiI.btnComigo, uiI.btnFixo, uiI.btnResumo, uiI.fTime, uiI.fAtor, uiI.fPeriodo].forEach(function (b) { if (b) b.style.display = 'none'; });
      uiI.resumo.style.display = 'none';
    }
    uiI.outras.checked = stInst.outras;
  }

  function shellInst(container) {
    css();
    container.classList.add('lcbk-oculto');
    uiI.bar = el('div', 'lcbk-bar');
    var views = el('div', 'lcbk-group');
    views.setAttribute('role', 'group');
    views.setAttribute('aria-label', 'Visualiza\u00e7\u00e3o');
    [['Lista', 'lista'], ['Kanban', 'kanban']].forEach(function (v) {
      var b = el('button', 'lcbk-seg', v[0]);
      b.type = 'button';
      b.dataset.value = v[1];
      b.addEventListener('click', function () {
        stInst.view = v[1];
        ls(CFG.keys.viewInst, v[1]);
        renderInst();
      });
      views.appendChild(b);
    });
    uiI.bar.appendChild(views);
    uiI.tools = el('div', 'lcbk-tools');
    // \u00c1rea \u2192 Pipeline (os pipelines ficam organizados por diretoria)
    uiI.area = el('select', 'lcbk-select lcbk-area');
    uiI.area.setAttribute('aria-label', '\u00c1rea');
    areasVisiveis().forEach(function (a) { var o = el('option', null, a.nome); o.value = a.id; uiI.area.appendChild(o); });
    uiI.area.value = areaDoLayout(layoutInstAtivo());
    uiI.area.addEventListener('change', function () {
      ls('lcbKanbanAreaSel', uiI.area.value);
      montarPipelines(uiI.area.value);
      var primeiro = AREAS_PIPE.filter(function (a) { return a.id === uiI.area.value; })[0].itens[0][0];
      uiI.layout.value = primeiro;
      uiI.layout.dispatchEvent(new Event('change'));
    });
    var rotulado = function (txt, sel) {
      var w = el('label', 'lcbk-campo'); w.appendChild(el('span', 'lcbk-rot', txt)); w.appendChild(sel); return w;
    };
    uiI.tools.appendChild(rotulado('\u00c1reas', uiI.area));
    uiI.layout = el('select', 'lcbk-select');
    uiI.layout.setAttribute('aria-label', 'Disposi\u00e7\u00e3o do Kanban');
    montarPipelines(uiI.area.value);
    uiI.layout.addEventListener('change', function () {
      stInst.layout = uiI.layout.value;
      stInst.etapa = '';
      stInst.time = ''; ls('lcbKanbanTime', '');
      ls(CFG.keys.layoutInst, stInst.layout);
      renderInst();
    });
    uiI.tools.appendChild(rotulado('Pipeline', uiI.layout));
    uiI.fEtapa = el('select', 'lcbk-select');
    uiI.fEtapa.setAttribute('aria-label', 'Mostrar s\u00f3 uma etapa');
    uiI.fEtapa.addEventListener('change', function () { stInst.etapa = uiI.fEtapa.value; renderInst(); });
    uiI.tools.appendChild(uiI.fEtapa);
    uiI.fRelStatus = el('select', 'lcbk-select');
    uiI.fRelStatus.setAttribute('aria-label', 'Status da solicita\u00e7\u00e3o');
    [['', 'Status: todos'], ['andamento', 'Em andamento'], ['concluido', 'Conclu\u00eddo'], ['rejeitado', 'Rejeitado'], ['cancelado', 'Cancelado'], ['outros', 'Outros']]
      .forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; uiI.fRelStatus.appendChild(op); });
    uiI.fRelStatus.value = stInst.relStatus;
    uiI.fRelStatus.addEventListener('change', function () { stInst.relStatus = uiI.fRelStatus.value; ls('lcbKanbanRelStatus', stInst.relStatus); renderInst(); });
    uiI.fRelStatus.style.display = 'none';
    uiI.tools.appendChild(uiI.fRelStatus);
    uiI.fPeriodo = el('select', 'lcbk-select');
    uiI.fPeriodo.setAttribute('aria-label', 'Per\u00edodo');
    PERIODOS.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; uiI.fPeriodo.appendChild(op); });
    uiI.fPeriodo.value = stInst.periodo;
    uiI.fPeriodo.addEventListener('change', function () {
      stInst.periodo = uiI.fPeriodo.value;
      ls('lcbKanbanPeriodo', stInst.periodo);
      if (LC.carregando) LC.cancelar = true;                    // a carga atual para e recome\u00e7a com o per\u00edodo
      else setTimeout(function () { carregarTudo(); }, 0);
      renderInst();
    });
    uiI.tools.appendChild(uiI.fPeriodo);
    uiI.fAtivo = el('select', 'lcbk-select');
    uiI.fAtivo.setAttribute('aria-label', 'Tipo de ativo');
    uiI.fAtivo.addEventListener('change', function () { stInst.ativo = uiI.fAtivo.value; ls('lcbKanbanAtivo', stInst.ativo); renderInst(); });
    uiI.tools.appendChild(uiI.fAtivo);
    uiI.fPago = el('select', 'lcbk-select');
    uiI.fPago.setAttribute('aria-label', 'Pagos (data do pagamento)');
    uiI.fPago.title = 'Filtra a coluna Fechados (PAGO) pela data do pagamento (conclus\u00e3o da T31)';
    PAGO_OPCOES.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; uiI.fPago.appendChild(op); });
    uiI.fPago.value = stInst.pagoPer;
    uiI.fPago.addEventListener('change', function () {
      stInst.pagoPer = uiI.fPago.value; ls('lcbKanbanPagoPer', stInst.pagoPer);
      PAGOPER.chave = ''; renderInst();
    });
    uiI.fPago.style.display = 'none';
    uiI.tools.appendChild(uiI.fPago);
    uiI.fAtor = el('select', 'lcbk-select');
    uiI.fAtor.setAttribute('aria-label', 'Filtrar por quem est\u00e1 com a atividade');
    uiI.fAtor.addEventListener('change', function () { stInst.ator = uiI.fAtor.value; renderInst(); });
    uiI.fTime = el('select', 'lcbk-select');
    uiI.fTime.setAttribute('aria-label', 'Filtrar por time');
    [['', 'Time: todos'], ['triagem', 'Triagem'], ['comercial', 'Comercial'], ['juridico', 'Jur\u00eddico']].forEach(function (t) {
      var o = el('option', null, t[1]); o.value = t[0]; uiI.fTime.appendChild(o);
    });
    uiI.fTime.addEventListener('change', function () {
      stInst.time = uiI.fTime.value;
      stInst.ator = '';
      ls('lcbKanbanTime', stInst.time);
      renderInst();
    });
    uiI.tools.appendChild(uiI.fTime);
    uiI.tools.appendChild(uiI.fAtor);
    uiI.btnComigo = el('button', 'lcbk-btn lcbk-comigo', 'Comigo');
    uiI.btnComigo.type = 'button';
    uiI.btnComigo.title = 'S\u00f3 as solicita\u00e7\u00f5es em que voc\u00ea tem tarefa aberta agora';
    uiI.btnComigo.addEventListener('click', function () {
      stInst.comigo = !stInst.comigo;
      if (stInst.comigo && (!MEU.nums || Date.now() - MEU.em.getTime() > 120000)) carregarMinhas();
      renderInst();
    });
    uiI.tools.appendChild(uiI.btnComigo);
    uiI.btnResumo = el('button', 'lcbk-btn', 'Ocultar pessoas');
    uiI.btnResumo.type = 'button';
    uiI.btnResumo.title = 'Mostrar ou ocultar a faixa com o resumo por pessoa';
    uiI.btnResumo.addEventListener('click', function () {
      ls('lcbKanbanResumo', ls('lcbKanbanResumo') === 'off' ? 'on' : 'off');
      renderInst();
    });
    uiI.tools.appendChild(uiI.btnResumo);
    uiI.btnFixo = el('button', 'lcbk-btn', 'Fixar filtro');
    uiI.btnFixo.type = 'button';
    uiI.btnFixo.addEventListener('click', function () {
      if (usandoFixo()) {
        if (!confirm('Soltar o filtro fixo? O Kanban volta a seguir a lista padr\u00e3o do Zeev.')) return;
        localStorage.removeItem(CHAVE_FIXO);
      } else {
        fixarFiltroAtual();
        alert('Filtro fixado neste computador. Sempre que o Zeev abrir a lista padr\u00e3o, o Kanban usa este filtro.');
      }
      renderInst();
    });
    uiI.tools.appendChild(uiI.btnFixo);
    var lbl = el('label', 'lcbk-check');
    uiI.outras = el('input');
    uiI.outras.type = 'checkbox';
    uiI.outras.addEventListener('change', function () {
      stInst.outras = uiI.outras.checked;
      ls('lcbKanbanOutras', stInst.outras ? '1' : '0');
      renderInst();
    });
    lbl.appendChild(uiI.outras);
    lbl.appendChild(document.createTextNode(' Mostrar outras \u00e1reas'));
    uiI.tools.appendChild(lbl);
    var busca = el('input', 'lcbk-search');
    busca.type = 'search';
    busca.placeholder = 'Buscar n\u00ba, nome, CPF, processo ou atividade';
    busca.setAttribute('aria-label', 'Buscar no Kanban');
    var tb;
    busca.addEventListener('input', function () {
      clearTimeout(tb);
      tb = setTimeout(function () {
        if (comandoAtivacao(busca.value)) return;
        stInst.busca = clean(busca.value); buscarNoZeev(stInst.busca); renderInst();
      }, 150);
    });
    uiI.tools.appendChild(busca);
    uiI.btnTudo = el('button', 'lcbk-btn');
    uiI.btnTudo.type = 'button';
    uiI.btnTudo.addEventListener('click', function () {
      if (LC.carregando) { LC.cancelar = true; return; }
      LC.erro = '';
      carregarTudo();
    });
    uiI.tools.appendChild(uiI.btnTudo);
    uiI.btnPainel = el('button', 'lcbk-btn');
    uiI.btnPainel.type = 'button';
    uiI.btnPainel.addEventListener('click', function () {
      stInst.painel = !stInst.painel; ls('lcbKanbanPainel', stInst.painel ? '1' : '0'); renderInst();
    });
    uiI.tools.appendChild(uiI.btnPainel);
    uiI.btnAtual = el('button', 'lcbk-btn', 'Atualizar');
    uiI.btnAtual.type = 'button';
    uiI.btnAtual.title = 'Buscar de novo todas as p\u00e1ginas e reler os formul\u00e1rios (campos preenchidos agora h\u00e1 pouco)';
    uiI.btnAtual.addEventListener('click', function () {
      LC.completo = null; LC.erro = '';
      FORM.em = null; FORM.erro = '';            // for\u00e7a reler os formul\u00e1rios: a c\u00f3pia salva vale 10 min
      carregarTudo();
    });
    uiI.tools.appendChild(uiI.btnAtual);
    uiI.status = el('span', 'lcbk-status');
    uiI.status.setAttribute('aria-live', 'polite');
    uiI.tools.appendChild(uiI.status);
    uiI.bar.appendChild(uiI.tools);
    uiI.aviso = el('p', 'lcbk-aviso');
    uiI.aviso.setAttribute('role', 'status');
    uiI.resumo = el('div');
    uiI.matriz = el('div');
    uiI.matriz.style.display = 'none';
    uiI.fin = el('section', 'lcbk-fin-box');
    uiI.fin.style.display = 'none';
    uiI.painel = el('section', 'lcbk-painel');
    uiI.painel.setAttribute('aria-label', 'Vis\u00e3o do gestor');
    uiI.board = el('div', 'lcbk-board');
    container.parentNode.insertBefore(uiI.bar, container);
    container.parentNode.insertBefore(uiI.painel, container);
    container.parentNode.insertBefore(uiI.aviso, container);
    container.parentNode.insertBefore(uiI.resumo, container);
    container.parentNode.insertBefore(uiI.matriz, container);
    container.parentNode.insertBefore(uiI.fin, container);
    container.parentNode.insertBefore(uiI.board, container.nextSibling);
  }

  var timerI;
  function vigiarConsultas() {
    var ver = function (u) { if (MODO === 'tarefas') registrarUrlTarefas(u); else registrarUrl(u); };
    try {
      performance.getEntriesByType('resource').forEach(function (e) { ver(e.name); });
      new PerformanceObserver(function (l) {
        l.getEntries().forEach(function (e) { ver(e.name); });
      }).observe({ type: 'resource', buffered: true });
    } catch (e) { /* navegador sem PerformanceObserver: fica s\u00f3 com a p\u00e1gina atual */ }
  }

  // Cabe\u00e7alhos das consultas \u00e0 API interna: o Zeev exige o token antifalsifica\u00e7\u00e3o da pr\u00f3pria
  // p\u00e1gina (campo __RequestVerificationToken). O valor nunca \u00e9 exibido nem guardado.
  function cabecalhosApi() {
    var h = { Accept: 'application/json' };
    var tk = document.querySelector('input[name="__RequestVerificationToken"]');
    if (tk && tk.value) h['x-sml-antiforgerytoken'] = tk.value;
    return h;
  }
  function getJson(url) {
    return fetch(url, { method: 'GET', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
                        headers: cabecalhosApi() })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        if (!/json/i.test(r.headers.get('content-type') || '')) throw new Error('resposta n\u00e3o veio em JSON');
        return r.json();
      });
  }

  // \u2550\u2550\u2550 LISTA COMPLETA DE TAREFAS (Executar tarefas) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
  var PADRAO_TAREFAS = /\/api\/internal\/bpms\/[\d.]+\/assignments\?/i;
  var LT = { url: '', base: '', completo: null, carregando: false, cancelar: false, prog: '', erro: '', cont: null };
  function baseTarefas(u) {
    try {
      var x = new URL(u, location.origin);
      x.searchParams.delete('pageNumber'); x.searchParams.delete('recordsPerPage');
      return x.href;
    } catch (e) { return ''; }
  }
  var tCont, tAutoT;
  function registrarUrlTarefas(u) {
    try {
      var x = new URL(u, location.origin);
      if (x.origin !== location.origin || !PADRAO_TAREFAS.test(x.pathname + x.search)) return;
      if (ehNossa(x.href)) return;                              // consultas do pr\u00f3prio Kanban
      var b = baseTarefas(x.href);
      if (LT.carregando && b === LT.base) return;              // nossas pr\u00f3prias consultas
      if (LT.carregando) LT.cancelar = true;
      LT.url = x.href;
      if (LT.base !== b) { LT.completo = null; LT.erro = ''; LT.cont = null; }
      else if (LT.completo && !LT.carregando && velho(LT.completo)) setTimeout(carregarTarefas, 300);
      LT.base = b;
      clearTimeout(tCont); tCont = setTimeout(buscarContagem, 300);
      clearTimeout(tAutoT); tAutoT = setTimeout(autoTarefas, 900);
    } catch (e) { /* ignora */ }
  }
  function buscarContagem() {
    try {
      var x = new URL(LT.base);
      x.pathname = x.pathname.replace(/\/assignments\/?$/, '/assignments/count-filtered');
      var base = LT.base;
      getJson(x.href).then(function (j) {
        var sx = j && j.success;
        if (!sx || typeof sx.filtered !== 'number') return;
        LT.cont = { base: base, filtered: sx.filtered, ontime: Math.min(sx.ontime || 0, sx.filtered), em: new Date() };
        schedule();
      }).catch(function () { /* sem contagem: fica com o texto da p\u00e1gina */ });
    } catch (e) { /* ignora */ }
  }
  function autoTarefas() {
    var tot = LT.cont ? LT.cont.filtered : totalZeev();
    if (!LT.completo && !LT.carregando && !LT.erro && LT.url && tot && tot <= CFG.lista.autoAte) carregarTarefas();
  }
  function nomeDoUsuario(h) {
    if (!h) return '';
    var d = new DOMParser().parseFromString(String(h), 'text/html').body;
    var w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var t = clean(n.nodeValue); if (t.length > 3) return semDoc(t); }
    return '';
  }
  // Item da API de tarefas -> card. O campo "r" (resumo, com CPF) N\u00c3O \u00e9 lido.
  function daApiTarefa(x) {
    var now = new Date();
    var titulo = semDoc(textoDeHtml(x.t));
    var processo = semDoc(textoDeHtml(x.fn));
    var due = parseDue({ textContent: textoDeHtml(x.dte), querySelector: function () { return null; } });
    var late = /danger/i.test(String(x.es || '')) || !!(due && due.date && due.date < now);
    var tipo = tipoDe(processo), cl = classificar(tipo, titulo);
    return {
      kind: 'tarefa', tr: null, taskCell: null, link: null, href: x.lk ? sameOrigin(x.lk) : null,
      num: digits(x.cfe), numero: '#' + digits(x.cfe), titulo: titulo, processo: processo, atividade: titulo,
      quem: nomeDoUsuario(x.u), due: due, late: late, info: infoResumo(htmlParaRaiz(x.r)),
      today: !late && !!(due && due.date && due.date.toDateString() === now.toDateString()),
      stage: cl.etapa, area: cl.area, tipo: tipo
    };
  }
  function carregarTarefas() {
    if (LT.carregando || !LT.url) return;
    var u = new URL(LT.url);
    var base = baseTarefas(u.href);
    var total = LT.cont ? LT.cont.filtered : totalZeev();
    var rpp = CFG.lista.tamanhoPagina, p = 1, itens = [], vistos = {};
    LT.carregando = true; LT.cancelar = false; LT.erro = ''; LT.base = base; LT.parcial = itens;
    function fim(msg) {
      LT.carregando = false; LT.prog = ''; LT.parcial = null;
      if (LT.cancelar) setTimeout(autoTarefas, 50);
      if (msg) { LT.erro = msg; LT.completo = null; }
      else if (!LT.cancelar) {
        LT.completo = { base: base, itens: itens, em: new Date(),
                        limitado: !!(total && total > itens.length && itens.length >= CFG.lista.maxItens) };
      }
      render();
    }
    function proxima() {
      if (LT.cancelar) return fim('');
      LT.prog = 'Carregando ' + fmtN(itens.length) + (total ? ' de ' + fmtN(total) : '') + '\u2026';
      render();
      u.searchParams.set('pageNumber', String(p));
      u.searchParams.set('recordsPerPage', String(rpp));
      getJson(nossa(u.href)).then(function (j) {
        var sx = j && j.success, lote = (sx && sx.itens) || [];
        if (p === 1 && sx && sx.hasmoreitens && lote.length && lote.length < rpp) rpp = lote.length;
        lote.forEach(function (x) {
          var it = daApiTarefa(x);
          var k = it.num + '|' + it.titulo;
          if (it.num && !vistos[k]) { vistos[k] = 1; itens.push(it); }
        });
        if (!sx || !sx.hasmoreitens || !lote.length || itens.length >= CFG.lista.maxItens) return fim('');
        p++;
        setTimeout(proxima, 120);
      }).catch(function (e) { fim('n\u00e3o foi poss\u00edvel carregar a lista completa (' + (e && e.message) + ')'); });
    }
    proxima();
  }

  var prodIniciada = false;
  function iniciarProducao() {
    if (prodIniciada || !EH_GESTOR) return;
    prodIniciada = true;
    setTimeout(carregarProducao, 1500);
    setInterval(function () {
      if (document.visibilityState === 'visible' && stInst.painel) carregarProducao();
    }, CFG.producao.atualizarMin * 60000);
  }

  function abrirUltimaCopia() {
    var ult = null;
    try { ult = JSON.parse(localStorage.getItem('lcbkUlt:' + location.pathname) || 'null'); } catch (e) { /* ignora */ }
    if (!ult || !ult.base || LC.url) return;
    LC.url = ult.base; LC.base = ult.base;
    restaurarCache(ult.base, ult.funil);
  }
  function bootInst(tries) {
    if (tries === 0) abrirUltimaCopia();
    if (tries === 0) vigiarAtualizacao();
    if (tries === 0) iniciarProducao();
    if (tries === 0) vigiarConsultas();
    var t = tabelaInst();
    if (!t) {
      if (tries < 40) setTimeout(function () { bootInst(tries + 1); }, 250);
      return;
    }
    var container = t.closest('.crud-list-table') || t;
    var root = document.querySelector(CFG.sel.root) || container.parentNode;
    shellInst(container);
    new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var x = recs[i].target;
        if (!uiI.board.contains(x) && !uiI.bar.contains(x) && !uiI.resumo.contains(x) && !uiI.aviso.contains(x) &&
            !uiI.painel.contains(x)) {
          clearTimeout(timerI);
          timerI = setTimeout(renderInst, 150);
          return;
        }
      }
    }).observe(root, { childList: true, subtree: true, characterData: true });
    renderInst();
  }

  var iniciar = function () { if (MODO === 'tarefas') boot(0); else bootInst(0); };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
