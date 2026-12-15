// REGRAS DO SISTEMA ATUAL QUE MORAM EM ESCOPO GLOBAL, copiadas por trecho (sem reescrever) para módulos do v3.
// 1) O risco operacional de cada peça (getOperationalRisk, vybe-risco.js) entra nas contas da Agência: "em risco" depende
// dele. O sistema atual calcula no navegador (escopo global) e o servidor reusa o mesmo trecho por texto
// (server/series-historicas.js, motorDasContas). O v3 faz igual: este gerador copia os MESMOS trechos para um módulo,
// sem reescrever regra. tests/v3-agencia.test.mjs e tests/v3-criacao.test.mjs cobram que os gerados estejam em dia.
// 2) As contas do assistente da Criação (vybe-mundo-criacao.js: perfis, delegações, cobranças, clientes, mudanças e a
//    conversa), com a frase do status (vybe-status.js) e o formato tático (vybe-perfis.js).
//   node v3/gerar-regras.mjs   → regrava v3/src/regras/risco.gerado.js e criacao.gerado.js
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
export const DESTINO = resolve(RAIZ, 'v3/src/regras/risco.gerado.js');
export const DESTINO_CRIACAO = resolve(RAIZ, 'v3/src/regras/criacao.gerado.js');
function trecho(arq, ini, fim) {
  const t = readFileSync(resolve(RAIZ, arq), 'utf8').replace(/\r\n/g, '\n'), a = t.indexOf(ini), b = a < 0 ? -1 : fim ? t.indexOf(fim, a) : t.indexOf('\n', a);
  if (a < 0 || b < 0) throw new Error(`trecho de ${arq} não encontrado: ${ini}`);
  return t.slice(a, b).trimEnd();
}
export function gerarRisco() {
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-gestor.js e vybe-risco.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarRisco() {
  const window = { ACTIVITY_LOGS: { statusEvents: {} } };
  let HOJE_ISO = '';
  const operationalFlowStatus = (d) => d.status;
${trecho('vybe-gestor.js', 'function getReferenceDate', null)}
${trecho('vybe-risco.js', 'function getTomorrowIso', '// Toda sinalização crítica')}
  return { calcular: getOperationalRisk, preparar(hoje, eventos) { HOJE_ISO = hoje; window.ACTIVITY_LOGS = { statusEvents: eventos }; } };
}
`;
}
const NL = String.fromCharCode(10);
export function gerarCriacao() {
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-mundo-criacao.js, vybe-status.js e vybe-perfis.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
${trecho('vybe-status.js', 'const STATUS_EM_FRASE', 'function statusEmFrase')}
${trecho('vybe-status.js', 'function statusEmFrase', NL + '}' + NL)}
}
${trecho('vybe-perfis.js', 'function daTacticalFormat', null)}
export { daTacticalFormat, statusEmFrase };
export function criarCriacao() {
${trecho('vybe-mundo-criacao.js', '  const esc = ', '  // ---------- estado')}
  return util;
}
`;
}
// 3) As contas da Coordenação (vybe-mundo-coordenacao.js): a carga e as sugestões do Heitor, a grade manual, os
//    indicadores e o resumo. Só os trechos de conta; o desenho e o estado da tela antiga ficam de fora.
export const DESTINO_COORDENACAO = resolve(RAIZ, 'v3/src/regras/coordenacao.gerado.js');
export function gerarCoordenacao() {
  const F = 'vybe-mundo-coordenacao.js';
  return `// GERADO por v3/gerar-regras.mjs a partir de ${F}. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarCoordenacao() {
${trecho(F, '  const FATOR = ', '  // ---------- tela ----------')}
${trecho(F, '  const esc = (s)', '  const repintar = ')}
${trecho(F, '  function frasesDoHeitor', '  function confirmarHtml')}
${trecho(F, '  const MESES = ', '  const pilulaPct = ')}
${trecho(F, '  function linhaCarga', '  function html(')}
${trecho(F, '  const LIMITE_DIA = 5', '  const sg = {')}
${trecho(F, '  const norm = (s)', '  // A ficha aberta')}
  return { janelaDe, calcular, disciplinaDe, nivelDe, idsDe, frasesDoHeitor, faixaDe, linhaCarga, colunasDe, gradeCalcular, indicadores, resumoTexto, formatoChave, paraAprovar, norm, IND, ORDEM_CONTAS, CONTA, NIVEL, ROT, ROT_ABA, LIMITE_DIA, DOW };
}
`;
}
// 4) A busca global (vybe-spotlight.js): o que entra em cada bloco e em que ordem. Só a conta; a janela é do v3.
export const DESTINO_BUSCA = resolve(RAIZ, 'v3/src/regras/busca.gerado.js');
export function gerarBusca() {
  const F = 'vybe-spotlight.js';
  return `// GERADO por v3/gerar-regras.mjs a partir de ${F}. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
${trecho(F, 'const SPOTLIGHT_DIAS_ANTIGA', 'const SPOTLIGHT_RECENTES_CHAVE')}
${trecho(F, 'function spotlightNormalizar', '// Marca na tela o trecho')}
export { spotlightResultados, spotlightNormalizar, SPOTLIGHT_POR_BLOCO, SPOTLIGHT_POR_ATALHO };
`;
}
// 5) O passeio de boas-vindas (vybe-mundo-tutorial.js): os passos com o título e a fala do VYBES. Os roteiros de cada
//    tela vêm direto de vybe-mundo-tutorial-roteiros.js (regras/passeio.ts); aqui só o passeio, que mora dentro do módulo.
export const DESTINO_PASSEIO = resolve(RAIZ, 'v3/src/regras/passeio.gerado.js');
export function gerarPasseio() {
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-mundo-tutorial.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export const PASSOS_DO_PASSEIO = [
${trecho('vybe-mundo-tutorial.js', "          { id: 'oi', alvo: null", NL + '        ],')}
];
`;
}
// 6) Demandas (vybe-demandas.js): quem pertence a cada visão, a atrasada, a urgência e a carteira de cada cliente
//    (vybe-config.js e vybe-core.js). As regras do v3 ficam em regras/demandas.ts; o teste compara as duas.
export const DESTINO_DEMANDAS = resolve(RAIZ, 'v3/src/regras/demandas.gerado.js');
export function gerarDemandas() {
  const F = 'vybe-demandas.js';
  return `// GERADO por v3/gerar-regras.mjs a partir de ${F}, vybe-config.js e vybe-core.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
${trecho('vybe-config.js', 'const CLIENTES_ALIAS = ', '// QUEM DECIDE SE UM CLIENTE')}
export function criarDemandas() {
  let CADASTRO_CLIENTES = [], EU = null, visaoRapidaDemandas = 'todas';
  const META = { today_iso: '' };
  const pessoaLogada = () => EU, pessoaPeloNome = () => null;
${trecho('vybe-core.js', 'function carteiraDoCliente', NL + '}' + NL)}
}
${trecho(F, 'const VISOES_DEMANDAS', 'function escolherVisaoDemanda')}
${trecho(F, 'const DEMANDA_CONCLUIDA', NL + '}' + NL)}
}
${trecho(F, 'function pv2dSomarDias', null)}
${trecho(F, 'function pv2dUrgencia', NL + '}' + NL)}
}
  return { carteiraDoCliente, pertenceVisaoDemanda, demandaAtrasada, pv2dUrgencia, DEMANDA_CONCLUIDA, VISOES_DEMANDAS,
    preparar(hoje, eu, cadastro) { META.today_iso = hoje; EU = eu || null; CADASTRO_CLIENTES = cadastro || []; } };
}
export { CARTEIRAS_CLIENTES, normalizarCliente };
`;
}
// 7) Painel de trabalho (vybe-gestor.js): o tom do status, o título da peça, as etapas, a fase do dia, a ordem por fase
//    e o "quando" da linha. As regras do v3 ficam em regras/painel.ts; o teste compara as duas.
export const DESTINO_PAINEL = resolve(RAIZ, 'v3/src/regras/painel.gerado.js');
export function gerarPainel() {
  const F = 'vybe-gestor.js';
  return `// GERADO por v3/gerar-regras.mjs a partir de ${F}. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarPainel(finalizado) {
  let HOJE_ISO = '', dateMode = 'veiculacao', pv2Horas = null;
  const DEMANDA_CONCLUIDA = ['Feito', 'Aprovado', 'Concluído', 'Concluido', 'Finalizado'];
  const isRequestItem = (d) => d?.origem === 'solicitacao';
  const isFinishedItem = (d) => finalizado(d.status);
  const clientesDoItem = (d) => d.clientes || [];
  const getDateIso = (d) => (dateMode === 'prazo' ? (d.prazo_iso || '') : d.veiculacao_iso);
${trecho(F, 'function ownerFormatKind', null)}
${trecho(F, 'function atividadeDoDiaConcluida', NL + '}' + NL)}
}
${trecho(F, 'function dataDoCartaoDia', NL + '}' + NL)}
}
${trecho(F, 'function grupoDoDiaPorStatus', NL + '}' + NL)}
}
${trecho(F, 'function pv2Tom', NL + '}' + NL)}
}
${trecho(F, 'function pv2Etapas(d)', NL + '}' + NL)}
}
${trecho(F, 'function pv2Titulo', NL + '}' + NL)}
}
${trecho(F, 'const pv2DiaMes', null)}
${trecho(F, 'function d3pQuando', NL + '}' + NL)}
}
${trecho(F, 'const pv2HoraCurta', null)}
${trecho(F, 'const PV2_FASES', null)}
${trecho(F, 'function pv2FaseDaPeca', NL + '}' + NL)}
}
${trecho(F, 'function pv2OrdenarPorFase', NL + '}' + NL)}
}
  // A vista Grupos: os recortes de data e a janela de cada um.
  const pv2GruposData = { campo: 'veiculacao_iso', recorte: '', de: '', ate: '' }, pv2HojeIso = () => HOJE_ISO;
${trecho(F, 'const PV2_GRUPOS_RECORTES', '// Cliente, formato, captação e data')}
  return { atividadeDoDiaConcluida, dataDoCartaoDia, grupoDoDiaPorStatus, pv2Tom, pv2Etapas, pv2Titulo, d3pQuando, pv2HoraCurta, PV2_FASES, pv2FaseDaPeca, pv2OrdenarPorFase,
    PV2_GRUPOS_RECORTES, pv2GruposJanela, pv2GruposNaData, pv2GruposRotuloData,
    preparar(hoje, modo, horas) { HOJE_ISO = hoje; dateMode = modo || 'veiculacao'; pv2Horas = horas || null; } };
}
`;
}
// 8) Feed: o calendário de datas comemorativas (vybe-sazonal.js, só os dados e a conta do ano; a tela fica de fora) e
//    o @ do Instagram que só existe no "cérebro" do cliente (vybe-clientes-cerebro.js: nome, apelidos e instagram).
export const DESTINO_SAZONAL = resolve(RAIZ, 'v3/src/regras/sazonal.gerado.js');
export function gerarSazonal() {
  const cerebro = readFileSync(resolve(RAIZ, 'vybe-clientes-cerebro.js'), 'utf8').replace(/\r\n/g, '\n');
  const ini = cerebro.indexOf('const VYBES_CEREBRO_BASE = ['), base = ini < 0 ? '' : cerebro.slice(ini);
  if (!base) throw new Error('VYBES_CEREBRO_BASE não encontrado em vybe-clientes-cerebro.js');
  const perfis = [];
  const re = /\n  \{\n    nome: '([^']+)',\n    apelidos: \[([^\]]*)\],\n    instagram: '([^']*)'/g;
  for (let m; (m = re.exec(base));) perfis.push({ nome: m[1], apelidos: [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]), instagram: m[3] });
  if (!perfis.length) throw new Error('nenhum perfil lido de VYBES_CEREBRO_BASE');
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-sazonal.js e vybe-clientes-cerebro.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
${trecho('vybe-sazonal.js', 'const SAZONAL_FIXAS = [', '/* ---------------------------------------------------------------------------' + NL + '   A tela')}
export { datasSazonaisDoAno };
export const INSTAGRAM_DO_CEREBRO = ${JSON.stringify(perfis)};
`;
}
// 9) Aprovação de conteúdo: o equilíbrio de objetivos do mês (vybe-conteudo-equilibrio.js, o arquivo inteiro: é um
//    módulo de contas que só deixa VybeEquilibrio no escopo; aqui ele recebe um objeto próprio no lugar do global).
export const DESTINO_EQUILIBRIO = resolve(RAIZ, 'v3/src/regras/equilibrio.gerado.js');
export function gerarEquilibrio() {
  const fonte = readFileSync(resolve(RAIZ, 'vybe-conteudo-equilibrio.js'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const fim = "})(typeof globalThis !== 'undefined' ? globalThis : this);";
  if (!fonte.endsWith(fim)) throw new Error('vybe-conteudo-equilibrio.js mudou de forma: confira o fim do arquivo');
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-conteudo-equilibrio.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
const raiz = {};
${fonte.slice(0, -fim.length)}})(raiz);
export const VybeEquilibrio = raiz.VybeEquilibrio;
`;
}
// 10) O cérebro do cliente: o estudo de identidade transcrito no painel (VYBES_CEREBRO_BASE, vybe-clientes-cerebro.js:
//     paleta, tom, regras de arte, formatos e datas de 19 contas). O trecho é copiado inteiro, sem reescrever.
export const DESTINO_CEREBRO = resolve(RAIZ, 'v3/src/regras/cerebro.gerado.js');
export function gerarCerebro() {
  return `// GERADO por v3/gerar-regras.mjs a partir de vybe-clientes-cerebro.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
${trecho('vybe-clientes-cerebro.js', 'const VYBES_CEREBRO_BASE = [', NL + '];' + NL)}
];
export { VYBES_CEREBRO_BASE };
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { writeFileSync(DESTINO_CEREBRO, gerarCerebro()); writeFileSync(DESTINO_EQUILIBRIO, gerarEquilibrio()); writeFileSync(DESTINO, gerarRisco()); writeFileSync(DESTINO_CRIACAO, gerarCriacao()); writeFileSync(DESTINO_COORDENACAO, gerarCoordenacao()); writeFileSync(DESTINO_BUSCA, gerarBusca()); writeFileSync(DESTINO_PASSEIO, gerarPasseio()); console.log('gerados', DESTINO, DESTINO_CRIACAO, DESTINO_COORDENACAO);  writeFileSync(DESTINO_DEMANDAS, gerarDemandas());  writeFileSync(DESTINO_PAINEL, gerarPainel());  writeFileSync(DESTINO_SAZONAL, gerarSazonal()); }
