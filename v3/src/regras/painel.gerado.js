// GERADO por v3/gerar-regras.mjs a partir de vybe-gestor.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarPainel(finalizado) {
  let HOJE_ISO = '', dateMode = 'veiculacao', pv2Horas = null;
  const DEMANDA_CONCLUIDA = ['Feito', 'Aprovado', 'Concluído', 'Concluido', 'Finalizado'];
  const isRequestItem = (d) => d?.origem === 'solicitacao';
  const isFinishedItem = (d) => finalizado(d.status);
  const clientesDoItem = (d) => d.clientes || [];
  const getDateIso = (d) => (dateMode === 'prazo' ? (d.prazo_iso || '') : d.veiculacao_iso);
function ownerFormatKind(item={}) { const format=String(item.formato||item.tipo||item.formato_conteudo||'').toLowerCase(); const title=String(item.nome||'').toLowerCase(); const signal=`${format} ${title}`; if(/motion/.test(signal)) return 'motion'; if(/reels|vídeo|video/.test(signal)) return 'audiovisual'; if(/card|carrossel|feed|story|fotografia/.test(signal)) return 'design'; return ''; }
function atividadeDoDiaConcluida(item) {
  return isRequestItem(item) ? DEMANDA_CONCLUIDA.includes(item.status)
    : item.status === 'Finalizado';
}
function dataDoCartaoDia(item) {
  return isRequestItem(item) && dateMode !== 'prazo' ? (item.conclusao_iso || item.prazo_iso || '') : getDateIso(item);
}
function grupoDoDiaPorStatus(status) {
  const s=String(status||'').toLocaleLowerCase('pt-BR');
  if(s==='agendado') return 3;
  if(s==='para agendar') return 2;
  if(/aprova/.test(s)) return 1;
  return 0;
}
function pv2Tom(status) {
  const s = String(status || '').toLocaleLowerCase('pt-BR');
  if (/atras|vencid/.test(s)) return 'r';
  if (/altera|ajuste|corre|refaz/.test(s)) return 'a';
  if (/finaliz|feito|conclu|publicad|postad/.test(s)) return 'g';
  return 'n';
}
function pv2Etapas(d) {
  const st = String(d?.status || '').toLocaleLowerCase('pt-BR'), fim = typeof isFinishedItem === 'function' && isFinishedItem(d);
  const n = fim ? 5 : /agend|aprovad|pronta/.test(st) ? 4 : /aprova|revis/.test(st) ? 3 : /andamento|execu|produ|altera|ajuste|corre|edi/.test(st) ? 2 : d?.tem_briefing === false || /briefing|info|nova/.test(st) ? 0 : 1;
  const video = typeof ownerFormatKind === 'function' && ['audiovisual', 'motion'].includes(ownerFormatKind(d));
  const nomes = video ? ['Briefing', 'Roteiro', 'Edição', 'Aprovação', 'Publicar'] : ['Briefing', 'Texto', 'Arte', 'Aprovação', 'Publicar'];
  return nomes.map((nome, k) => ({ nome, feita: k < n, daVez: k === n }));
}
function pv2Titulo(d) {
  const nome = String(d?.nome || '').trim(), formato = String(d?.formato || '').trim();
  const temFormato = !formato || formato === '—' || nome.toLocaleLowerCase('pt-BR').startsWith(formato.toLocaleLowerCase('pt-BR'));
  return temFormato ? nome : `${formato} · ${nome}`;
}
const pv2DiaMes = (iso) => (iso ? `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}` : '');
function d3pQuando(d, data) {
  if (atividadeDoDiaConcluida(d)) return { texto: '', tom: '' };
  const hoje = (typeof HOJE_ISO !== 'undefined' && HOJE_ISO) || new Date().toISOString().slice(0, 10);
  const dias = (iso) => Math.round((Date.parse(hoje + 'T12:00:00Z') - Date.parse(iso + 'T12:00:00Z')) / 864e5);
  if (data && data < hoje) { const n = dias(data); return { texto: `${data === d.prazo_iso && data !== d.veiculacao_iso ? 'prazo' : 'veic.'} ${pv2DiaMes(data)}`, dica: n === 1 ? 'venceu ontem' : `venceu há ${n} dias`, tom: 'r' }; }
  if (d.prazo_iso && d.prazo_iso !== data) return { texto: `prazo ${pv2DiaMes(d.prazo_iso)}`, tom: d.prazo_iso < hoje ? 'r' : d.prazo_iso === hoje ? 'a' : '' };
  return { texto: '', tom: '' };
}
const pv2HoraCurta = (h) => (/^\d{2}:00$/.test(h) ? `${Number(h.slice(0, 2))}h` : h.replace(':', 'h'));
const PV2_FASES = [['fazer', 'Precisa fazer'], ['feito', 'Sendo feito'], ['agendar', 'Para agendar'], ['fim', 'Finalizado']];
function pv2FaseDaPeca(d) {
  if (atividadeDoDiaConcluida(d)) return 3;
  const vez = pv2Etapas(d).findIndex((e) => e.daVez);
  return vez < 0 ? 2 : vez <= 1 ? 0 : vez <= 3 ? 1 : 2;
}
function pv2OrdenarPorFase(lista, hoje) {
  const vencido = (d) => (d.prazo_iso && d.prazo_iso < hoje && !atividadeDoDiaConcluida(d) ? d.prazo_iso : '9999-12-31');
  const hora = (d) => (typeof pv2Horas !== 'undefined' && pv2Horas?.[String(d.id)]) || '99:99';
  return lista.map((d) => [pv2FaseDaPeca(d), d]).sort(([fa, a], [fb, b]) => fa - fb || vencido(a).localeCompare(vencido(b)) || String(hora(a)).localeCompare(String(hora(b))) || grupoDoDiaPorStatus(a.status) - grupoDoDiaPorStatus(b.status)
    || String(clientesDoItem(a)[0] || '').localeCompare(String(clientesDoItem(b)[0] || ''), 'pt-BR')).map(([, d]) => d);
}
  // A vista Grupos: os recortes de data e a janela de cada um.
  const pv2GruposData = { campo: 'veiculacao_iso', recorte: '', de: '', ate: '' }, pv2HojeIso = () => HOJE_ISO;
const PV2_GRUPOS_RECORTES = [['', 'Qualquer data'], ['atrasadas', 'Atrasadas'], ['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7dias', 'Próximos 7 dias'], ['mes', 'Este mês'], ['intervalo', 'De… até…']];
const PV2_GRUPOS_CAMPOS_DATA = { veiculacao_iso: 'Veiculação', prazo_iso: 'Prazo' };
const pv2Preenchido = (v) => { const s = String(v ?? '').trim(); return s && s !== '—' ? s : ''; };
const pv2IsoOk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
function pv2DiaMais(iso, n) { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
// A janela [de, até] de cada recorte, em dia ISO. A semana vai de segunda a domingo; os próximos 7 dias contam hoje.
function pv2GruposJanela(recorte, hoje, de = '', ate = '') {
  if (recorte === 'hoje') return [hoje, hoje];
  if (recorte === 'semana') { const dia = (new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7; return [pv2DiaMais(hoje, -dia), pv2DiaMais(hoje, 6 - dia)]; }
  if (recorte === '7dias') return [hoje, pv2DiaMais(hoje, 6)];
  if (recorte === 'mes') { const ini = `${hoje.slice(0, 7)}-01`, fim = new Date(`${ini}T12:00:00Z`); fim.setUTCMonth(fim.getUTCMonth() + 1, 0); return [ini, fim.toISOString().slice(0, 10)]; }
  if (recorte === 'intervalo') return [pv2IsoOk(de), pv2IsoOk(ate)];
  return null;
}
// O intervalo sem nenhuma das duas datas ainda não filtra nada.
const pv2GruposDataLigada = (f = pv2GruposData) => Boolean(f?.recorte) && (f.recorte !== 'intervalo' || Boolean(pv2IsoOk(f.de) || pv2IsoOk(f.ate)));
function pv2GruposNaData(item, filtro = pv2GruposData, hoje = pv2HojeIso()) {
  if (!pv2GruposDataLigada(filtro)) return true;
  const iso = String(item?.[filtro.campo] || '').slice(0, 10);
  if (!pv2IsoOk(iso)) return false;
  if (filtro.recorte === 'atrasadas') return iso < hoje && !atividadeDoDiaConcluida(item);
  const [ini, fim] = pv2GruposJanela(filtro.recorte, hoje, filtro.de, filtro.ate) || ['', ''];
  return (!ini || iso >= ini) && (!fim || iso <= fim);
}
function pv2GruposRotuloData(f = pv2GruposData) {
  if (f.recorte !== 'intervalo') return (PV2_GRUPOS_RECORTES.find(([k]) => k === f.recorte)?.[1] || '').toLocaleLowerCase('pt-BR');
  const de = pv2IsoOk(f.de), ate = pv2IsoOk(f.ate);
  return de && ate ? `${pv2DiaMes(de)} a ${pv2DiaMes(ate)}` : de ? `a partir de ${pv2DiaMes(de)}` : ate ? `até ${pv2DiaMes(ate)}` : '';
}
  return { atividadeDoDiaConcluida, dataDoCartaoDia, grupoDoDiaPorStatus, pv2Tom, pv2Etapas, pv2Titulo, d3pQuando, pv2HoraCurta, PV2_FASES, pv2FaseDaPeca, pv2OrdenarPorFase,
    PV2_GRUPOS_RECORTES, pv2GruposJanela, pv2GruposNaData, pv2GruposRotuloData,
    preparar(hoje, modo, horas) { HOJE_ISO = hoje; dateMode = modo || 'veiculacao'; pv2Horas = horas || null; } };
}
