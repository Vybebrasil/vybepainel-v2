// GERADO por v3/gerar-regras.mjs a partir de vybe-gestor.js e vybe-risco.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarRisco() {
  const window = { ACTIVITY_LOGS: { statusEvents: {} } };
  let HOJE_ISO = '';
  const operationalFlowStatus = (d) => d.status;
function getReferenceDate(d) { return d.prazo_iso || d.veiculacao_iso || ''; }
function getTomorrowIso() { const dt = new Date((HOJE_ISO || new Date().toISOString().slice(0,10)) + 'T12:00:00'); dt.setDate(dt.getDate()+1); return dt.toISOString().slice(0,10); }

// ─── Radar de Risco e SLA operacional ────────────────────────────────────────
// Pronta é só Finalizado (Paulo, 13/11/2026). Para agendar e Agendado esperam a postagem: seguem sem risco até a
// data e, se ela passar sem o Finalizado, o prazo venceu.
const RISK_READY_STATUSES = new Set(['Finalizado','Feito']);
const RISK_AGUARDA_POSTAR = new Set(['Para agendar','Agendado']);
const SLA_STATUS_HOURS = Object.freeze({
  'Para aprovação': 24,
  'Ag. Aprovação Cliente': 24,
  'Ag. Interno': 24,
  'Falta Info': 24,
  'Ag. Info Cliente': 24,
  'Aguardo': 24,
  'Alteração': 24,
  'Falta D.A': 24,
  'Agendando Cap': 24,
  'Cap. Agendada': 48,
  'Falta OFF': 24,
  'Aguardo Redação': 24,
  'Segurar Post': 72
});
function riskStatusEvent(d) {
  const events = window.ACTIVITY_LOGS?.statusEvents?.[String(d.id)] || [];
  for (let i = events.length - 1; i >= 0; i--) if (events[i].status === d.status) return events[i];
  return null;
}
function formatRiskDuration(hours) {
  if (!Number.isFinite(hours) || hours < 0) return '';
  if (hours < 24) return `${Math.max(1,Math.floor(hours))}h na etapa`;
  const days = Math.floor(hours / 24), rest = Math.floor(hours % 24);
  return `${days}d${rest ? ` ${rest}h` : ''} na etapa`;
}
function getOperationalRisk(d) {
  const today = HOJE_ISO || new Date().toISOString().slice(0,10);
  const tomorrow = getTomorrowIso();
  const due = getReferenceDate(d);
  const flowStatus = operationalFlowStatus(d);
  if (RISK_READY_STATUSES.has(flowStatus)) return { level:'safe', label:'Pronto', score:99, reason:'Etapa concluída para a operação', sla_label:'' };
  if (RISK_AGUARDA_POSTAR.has(flowStatus)) {
    const veic = String(d?.veiculacao_iso || '').slice(0,10) || due;
    if (veic && veic < today) return { level:'critical', label:'Prazo vencido', score:0, reason:'A data passou e não foi marcada Finalizado', sla_label:'' };
    return { level:'safe', label:'Aguardando postar', score:98, reason:'Produção concluída; falta postar e marcar Finalizado', sla_label:'' };
  }
  const event = riskStatusEvent(d);
  const hoursInStatus = event ? Math.max(0, (Date.now() - Number(event.tsMs || 0)) / 3600000) : null;
  const slaHours = SLA_STATUS_HOURS[flowStatus] || 0;
  const isBlocked = Boolean(slaHours);
  const slaLabel = isBlocked && hoursInStatus !== null ? formatRiskDuration(hoursInStatus) : '';
  const slaBreached = isBlocked && hoursInStatus !== null && hoursInStatus >= slaHours;
  const slaCritical = isBlocked && hoursInStatus !== null && hoursInStatus >= slaHours * 2;
  if (due && due < today) return { level:'critical', label:'Prazo vencido', score:0, reason:isBlocked ? 'Prazo vencido e dependência sem resolução' : 'Prazo de entrega vencido', sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  if (slaCritical) return { level:'critical', label:'SLA estourado', score:1, reason:`${flowStatus} excedeu ${Math.round(hoursInStatus)}h`, sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  if (due === today && !RISK_READY_STATUSES.has(flowStatus)) return { level:'high', label:'Prazo hoje', score:2, reason:isBlocked ? 'Depende de resolução ainda hoje' : 'Precisa avançar hoje', sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  if (slaBreached) return { level:'high', label:'SLA vencido', score:3, reason:`${flowStatus} ultrapassou o SLA de ${slaHours}h`, sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  if (due === tomorrow && ['A Fazer','Pode Fazer','Falta D.A','Falta Info','Aguardo','Alteração'].includes(flowStatus)) return { level:'attention', label:'Prazo amanhã', score:4, reason:'Ainda precisa avançar antes do próximo prazo', sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  if (isBlocked && hoursInStatus !== null && hoursInStatus >= slaHours * .5) return { level:'attention', label:'SLA em curso', score:5, reason:`${flowStatus} já consumiu metade do SLA`, sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
  return { level:'safe', label:'No prazo', score:99, reason:'Sem sinal crítico nas regras atuais', sla_label:slaLabel, hours_in_status:hoursInStatus, sla_hours:slaHours };
}
function applyOperationalRisk(items) {
  (items || []).forEach(d => { d.operational_risk = getOperationalRisk(d); });
  return items;
}
  return { calcular: getOperationalRisk, preparar(hoje, eventos) { HOJE_ISO = hoje; window.ACTIVITY_LOGS = { statusEvents: eventos }; } };
}
