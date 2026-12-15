// GERADO por v3/gerar-regras.mjs a partir de vybe-mundo-criacao.js, vybe-status.js e vybe-perfis.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
const STATUS_EM_FRASE = Object.freeze({
  'a fazer': 'a fazer',
  'pode fazer': 'pode fazer',
  'em andamento': 'em andamento',
  'em produção': 'em produção',
  'para aprovação': 'para aprovação',
  'em aprovação': 'em aprovação',
  'aguardando aprovação': 'esperando aprovação',
  'ag. aprovação cliente': 'esperando aprovação do cliente',
  'ag. info cliente': 'esperando info do cliente',
  'aguardando info.': 'esperando informação',
  'ag. interno': 'esperando a equipe',
  'alteração': 'alteração',
  'agendado': 'agendado',
  'finalizado': 'finalizado',
  'pausado': 'pausado',
  'cancelado': 'cancelado',
  'publicado': 'publicado',
});
// No meio da frase: "22 em pode fazer". No começo (inicio=true): "Pode fazer".
function statusEmFrase(status, inicio = false) {
  const original = String(status ?? '').trim();
  if (!original) return '';
  const frase = STATUS_EM_FRASE[original.toLowerCase()];
  if (!frase) return original;
  return inicio ? frase.charAt(0).toUpperCase() + frase.slice(1) : frase;
}
function daTacticalFormat(item) { const raw=item?.formato || item?.tipo || item?.formato_conteudo || ''; if(raw && String(raw).trim() !== '—') return raw; const name=String(item?.nome || '').toLowerCase(); if(name.includes('reels')||name.includes('vídeo')||name.includes('video')) return 'Reels'; if(name.includes('carrossel')) return 'Carrossel'; if(name.includes('fotografia')||name.includes('foto')) return 'Fotografia'; if(name.includes('card')) return 'Card'; return 'Conteúdo'; }
export { daTacticalFormat, statusEmFrase };
export function criarCriacao() {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const somar = (iso, n) => { const x = new Date(`${iso}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
  const soDia = (v) => { const s = String(v || ''); if (ISO.test(s)) return s; const d = new Date(s); return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bahia' }).format(d) : ''; };
  const dm = (iso) => (ISO.test(String(iso || '')) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
  const mediana = (l) => { const v = l.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const primeiro = (nome) => String(nome || '').split(' ')[0];

  // ---------- regras (funções puras; os testes chamam direto) ----------
  const idsDe = (d) => [...new Set([...(Array.isArray(d?.responsavel_ids) ? d.responsavel_ids : []), d?.responsavel_id].filter((x) => x != null && x !== '').map(String))];
  const clientesDe = (d) => [...new Set((Array.isArray(d?.clientes) && d.clientes.length ? d.clientes : [d?.cliente]).map((c) => String(c || '').trim()).filter((c) => c && c !== 'Sem cliente'))];
  const formatoDe = (d) => String(d?.formato || '').trim() || 'Sem formato';
  const ehVideo = (d) => /reels|v[ií]deo|motion|anima/i.test(`${d?.formato || ''} ${d?.nome || ''}`);
  const disciplinaDaPeca = (d) => (ehVideo(d) ? 'audiovisual' : 'design');
  const veic = (d) => String(d?.veiculacao_iso || '');
  const tipoDoStatus = (st) => {
    const s = norm(st);
    if (/altera|ajuste|corre/.test(s)) return 'ajuste'; if (/aprova/.test(s)) return 'aprovar';
    if (/info|briefing|aguard|cliente|material/.test(s)) return 'esperando'; if (/andamento|produ/.test(s)) return 'fazendo';
    if (/pode fazer|a fazer|fazer|novo|backlog/.test(s)) return 'naoComecou'; return 'outro';
  };

  // Perfil de cada pessoa: { id, nome, disciplina, carga, limite, abertas, entregues, porFormato, porCliente, dias }.
  function perfis({ todas = [], time = [], hoje, peso, limite, finalizada, janela = 90 }) {
    const corte = somar(hoje, -(janela - 1));
    return time.map((u) => {
      const id = String(u.id), minhas = todas.filter((d) => idsDe(d).includes(id));
      const abertas = minhas.filter((d) => !finalizada(d)), feitas = minhas.filter((d) => finalizada(d) && soDia(d.status_updated_at) >= corte && soDia(d.status_updated_at) <= hoje);
      const porFormato = {}, porCliente = {};
      for (const d of feitas) { porFormato[formatoDe(d)] = (porFormato[formatoDe(d)] || 0) + 1; for (const c of clientesDe(d)) porCliente[c] = (porCliente[c] || 0) + 1; }
      const tempos = feitas.map((d) => { const a = soDia(d.criado_em), b = soDia(d.status_updated_at); return a && b && a <= b ? diasEntre(a, b) : NaN; });
      return { id, nome: u.name || u.nome || '', disciplina: u.disciplina || 'design', carga: abertas.reduce((s, d) => s + Number(peso(d, u) || 1), 0), limite: Number(limite(u)) || 14,
        abertas: abertas.length, entregues: feitas.length, porFormato, porCliente, dias: mediana(tempos) };
    });
  }

  // Quem melhor recebe a peça: mesma disciplina, não está nela, cabe na folga; mais experiência no formato e no cliente.
  function melhorPara(d, lista, { peso, excluir = [] }) {
    const disc = disciplinaDaPeca(d), fmt = formatoDe(d), clis = clientesDe(d), ja = idsDe(d);
    const cands = lista.filter((p) => p.disciplina === disc && !ja.includes(p.id) && !excluir.includes(p.id))
      .map((p) => { const w = Number(peso(d, { id: p.id }) || 1); return { p, w, xp: (p.porFormato[fmt] || 0) + 2 * clis.reduce((s, c) => s + (p.porCliente[c] || 0), 0) }; })
      .filter((c) => c.p.carga + c.w <= c.p.limite);
    cands.sort((a, b) => (b.xp - b.p.carga / b.p.limite * 6) - (a.xp - a.p.carga / a.p.limite * 6) || (a.p.dias ?? 99) - (b.p.dias ?? 99));
    return cands[0] || null;
  }

  // [{ chave, id, nome, cliente, de: {id,nome}, para: {id,nome}, porque, prazo }], no máximo `max`, sem lotar ninguém.
  function sugerirDelegacoes({ itens = [], perfis: lista = [], hoje, peso, deivid = '', max = 4 }) {
    const sim = lista.map((p) => ({ ...p })), porId = Object.fromEntries(sim.map((p) => [p.id, p])), out = [];
    const fontes = sim.filter((p) => p.carga > p.limite || p.id === String(deivid)).sort((a, b) => (b.id === String(deivid)) - (a.id === String(deivid)) || b.carga / b.limite - a.carga / a.limite);
    for (const de of fontes) {
      const delas = itens.filter((x) => x.ids.includes(de.id) && new Set(x.ids.map(String).filter((i) => porId[i])).size === 1 && tipoDoStatus(x.d.status) === 'naoComecou')
        .sort((a, b) => Number(peso(a.d, { id: de.id })) - Number(peso(b.d, { id: de.id })) || (veic(a.d) || '9').localeCompare(veic(b.d) || '9'));
      for (const x of delas) {
        if (out.length >= max) return out;
        if (de.id !== String(deivid) && de.carga <= de.limite) break;
        const m = melhorPara(x.d, sim, { peso, excluir: [String(deivid)] }); if (!m) continue;
        const fmt = formatoDe(x.d), cli = clientesDe(x.d)[0] || '', expF = m.p.porFormato[fmt] || 0, expC = cli ? m.p.porCliente[cli] || 0 : 0;
        const motivoDe = de.id === String(deivid) ? `${primeiro(de.nome)} fica livre para a direção de arte` : `${primeiro(de.nome)} está com ${de.carga} de ${de.limite} pontos de carga`;
        const exp = [expF ? `já fez ${plural(expF, fmt === 'Sem formato' ? 'peça' : fmt, fmt === 'Sem formato' ? 'peças' : fmt)}` : '', expC ? `${plural(expC, 'peça', 'peças')} de ${cli}` : ''].filter(Boolean).join(' e ');
        out.push({ chave: `delegar:${x.d.id}:${m.p.id}`, id: String(x.d.id), nome: String(x.d.nome || 'Peça'), cliente: cli, formato: fmt, de: { id: de.id, nome: de.nome }, para: { id: m.p.id, nome: m.p.nome },
          porque: `${motivoDe}; ${primeiro(m.p.nome)} tem folga (${m.p.carga} de ${m.p.limite})${exp ? ' e ' + exp + ' em 90 dias' : ''}${m.p.dias != null ? ` · entrega em ${String(m.p.dias).replace('.', ',')} dias (mediana)` : ''}.`,
          vaiAoAr: veic(x.d) });
        de.carga -= m.w; m.p.carga += m.w;
      }
    }
    return out;
  }

  // [{ chave, id, nome, cliente, quem: [nomes], oque, quando, destravar, parado, mensagem }]
  function sugerirCobrancas({ itens = [], hoje, agora = new Date(), max = 5, diasParado = 2 }) {
    const out = [];
    for (const x of itens) {
      const d = x.d, tipo = tipoDoStatus(d.status), v = veic(d);
      if (tipo === 'aprovar' || !x.quem?.length) continue;
      const parado = soDia(d.status_updated_at) ? diasEntre(soDia(d.status_updated_at), hoje) : null;
      const prazoVencido = ISO.test(String(d.prazo_iso || '')) && d.prazo_iso < hoje;
      const chegando = v && v <= somar(hoje, 5);
      if (!((parado != null && parado >= diasParado && chegando) || (prazoVencido && (!v || v >= hoje || x.sit === 'atrasada')))) continue;
      const oque = { ajuste: 'devolver o ajuste', fazendo: 'mandar a prévia', naoComecou: 'começar a peça', esperando: 'dizer o que falta para começar' }[tipo] || 'dizer em que pé está';
      const quando = !v || v <= somar(hoje, 1) ? 'agora' : v <= somar(hoje, 3) ? (agora.getHours() < 14 ? 'hoje até as 14h' : 'até o fim do dia') : 'amanhã cedo';
      const destravar = tipo === 'esperando' ? 'Falta informação: puxe com o head do cliente antes de cobrar o time.'
        : tipo === 'ajuste' ? 'Confira se o pedido de ajuste está claro na peça.'
          : parado >= 4 ? 'Parada há muito tempo: pergunte se está travada em algo (briefing, material, outra peça na frente).' : 'Combine a hora da prévia.';
      const por = [parado != null && parado >= diasParado ? `parada há ${plural(parado, 'dia', 'dias')} em ${d.status ? (typeof statusEmFrase === 'function' ? statusEmFrase(d.status) : d.status) : 'sem status'}` : '', prazoVencido ? `prazo venceu em ${dm(d.prazo_iso)}` : '', v ? `vai ao ar ${v === hoje ? 'hoje' : v < hoje ? 'em ' + dm(v) + ' (já passou)' : dm(v)}` : ''].filter(Boolean).join(' · ');
      out.push({ chave: `cobrar:${d.id}:${hoje}`, id: String(d.id), nome: String(d.nome || 'Peça'), cliente: clientesDe(d)[0] || '', quem: x.quem, para: (Array.isArray(x.para) ? x.para : x.ids || []).map(String), oque, quando, destravar, parado, por, vaiAoAr: v,
        mensagem: `${x.quem.join(' e ')}, sobre "${String(d.nome || 'a peça').trim()}"${clientesDe(d)[0] ? ' (' + clientesDe(d)[0] + ')' : ''}: ${por}. Consegue ${oque} ${quando}?` });
    }
    return out.sort((a, b) => (a.vaiAoAr || '9').localeCompare(b.vaiAoAr || '9')).slice(0, max);
  }

  // Por cliente: { cliente, confirmadas: [{id,nome,status}], sugestoes: [{texto, origem: 'regra'|'danilo', ref}] }.
  function clientesConfirmadoSugestao({ itens = [], todas = [], achados = [], hoje, finalizada }) {
    const m = new Map(), pegar = (c) => { if (!m.has(c)) m.set(c, { cliente: c, confirmadas: [], sugestoes: [] }); return m.get(c); };
    for (const x of itens) for (const c of clientesDe(x.d)) pegar(c).confirmadas.push({ id: String(x.d.id), nome: String(x.d.nome || 'Peça'), status: String(x.d.status || '') });
    const ate7 = somar(hoje, 6), de30 = somar(hoje, -30), de90 = somar(hoje, -90);
    for (const c of m.keys()) {
      const doCli = todas.filter((d) => clientesDe(d).includes(c)), r = pegar(c);
      const noAr = doCli.filter((d) => veic(d) >= hoje && veic(d) <= ate7).length, antes = doCli.filter((d) => veic(d) >= de30 && veic(d) < hoje).length;
      if (!noAr && antes >= 4) r.sugestoes.push({ origem: 'regra', texto: `Nada marcado para ir ao ar até ${dm(ate7)} (foram ${antes} peças nos últimos 30 dias): vale antecipar uma peça.` });
      const ajustes = r.confirmadas.filter((p) => tipoDoStatus(p.status) === 'ajuste').length;
      if (ajustes >= 2) r.sugestoes.push({ origem: 'regra', texto: `${ajustes} peças voltaram para ajuste: vale um template ou um guia visual do cliente para errar menos.` });
      const reelsAbertos = itens.filter((x) => clientesDe(x.d).includes(c) && ehVideo(x.d)).length;
      if (reelsAbertos >= 3) r.sugestoes.push({ origem: 'regra', texto: `${reelsAbertos} vídeos em aberto: padronizar as capas de Reels numa série só.` });
      const videoRecente = doCli.some((d) => ehVideo(d) && (veic(d) >= de30 || !finalizada(d))), videoAntes = doCli.filter((d) => ehVideo(d) && veic(d) >= de90 && veic(d) < de30).length;
      if (!videoRecente && videoAntes >= 2) r.sugestoes.push({ origem: 'regra', texto: `Sem Reels há 30 dias (teve ${videoAntes} antes disso): sugerir um ao head.` });
    }
    for (const a of achados) {
      const c = String(a?.cliente || '').trim(); if (!c) continue;
      pegar(c).sugestoes.push({ origem: 'danilo', texto: [a.fato, a.sugestao].filter(Boolean).join(' · '), ref: /^vybe:\d+$/.test(String(a.ref || '')) ? String(a.ref) : '', chave: a.chave || '' });
    }
    return [...m.values()].sort((a, b) => b.sugestoes.length - a.sugestoes.length || b.confirmadas.length - a.confirmadas.length || a.cliente.localeCompare(b.cliente));
  }

  // O que mudou desde a foto que ele marcou como vista: { novasAtrasadas, novosAjustes, novaPrimeira }.
  const foto = (ordem) => ({ primeira: ordem[0] ? String(ordem[0].d.id) : '', pecas: Object.fromEntries(ordem.map((x) => [String(x.d.id), [x.sit === 'atrasada' ? 1 : 0, tipoDoStatus(x.d.status) === 'ajuste' ? 1 : 0, String(x.d.nome || 'Peça')]])) });
  function mudancas(antes, agora) {
    if (!antes?.pecas) return { novasAtrasadas: [], novosAjustes: [], novaPrimeira: '' };
    const novas = (i) => Object.entries(agora.pecas).filter(([id, v]) => v[i] && !(antes.pecas[id] || [])[i]).map(([id, v]) => ({ id, nome: v[2] }));
    return { novasAtrasadas: novas(0), novosAjustes: novas(1), novaPrimeira: agora.primeira && agora.primeira !== antes.primeira ? agora.primeira : '' };
  }

  // A conversa: frases de guia em ordem ("primeiro..., depois..., enquanto isso...").
  function frasesDoDia({ ordem = [], motivo = () => '', aprovar = [], delegacoes = [], cobrancas = [], minhas = [], antecipar = null, deHoje = 0, atrasadas = 0, souDeivid = true, hoje }) {
    const tit = (x) => `<b>${esc(String(x.d?.nome || x.nome || 'Peça').trim())}</b>${(clientesDe(x.d || {})[0] || x.cliente) ? ' (' + esc(clientesDe(x.d || {})[0] || x.cliente) + ')' : ''}`;
    const f = [];
    if (!ordem.length) return ['O time está sem peças em aberto. Bom momento para olhar as sugestões dos clientes abaixo.'];
    f.push(`Hoje ${deHoje ? `${plural(deHoje, 'peça do time vai', 'peças do time vão')} ao ar` : 'nada do time vai ao ar'}${atrasadas ? `, e ${plural(atrasadas, 'está atrasada', 'estão atrasadas')}` : ''}${aprovar.length ? `; ${plural(aprovar.length, 'espera', 'esperam')} aprovação` : ''}.`);
    // Peça do topo que também está para delegar: o primeiro passo é passar adiante, não fazer.
    const delTopo = delegacoes.find((s) => String(s.id) === String(ordem[0].d?.id));
    f.push(`Primeiro, ${tit(ordem[0])}: ${esc(motivo(ordem[0]).toLowerCase())}${delTopo ? `; passe para <b>${esc(primeiro(delTopo.para.nome))}</b> (aprove abaixo)` : ordem[0].quem?.length ? ', com ' + esc(ordem[0].quem.join(' e ')) : ''}.`);
    const prox = aprovar[0] && aprovar[0] !== ordem[0] ? aprovar[0] : ordem[1];
    if (prox) f.push(`Depois, ${aprovar[0] === prox ? 'confira e aprove' : 'siga para'} ${tit(prox)}${aprovar[0] === prox ? '' : ': ' + esc(motivo(prox).toLowerCase())}.`);
    const outras = delegacoes.filter((s) => s !== delTopo);
    if (outras[0]) f.push(`Enquanto isso, passe ${tit(outras[0])} de ${esc(primeiro(outras[0].de.nome))} para <b>${esc(primeiro(outras[0].para.nome))}</b>${outras.length > 1 ? ` (e mais ${outras.length - 1} abaixo)` : ''}.`);
    if (cobrancas[0]) f.push(`Cobre ${esc(cobrancas[0].quem.join(' e '))} ${esc(cobrancas[0].quando)} sobre ${tit(cobrancas[0])}: ${esc(cobrancas[0].oque)}.`);
    if (minhas.length) f.push(`${souDeivid ? 'Na sua mesa' : 'Na mesa do Deivid'}: ${plural(minhas.length, 'peça', 'peças')}; a próxima é ${tit(minhas[0])}.`);
    if (antecipar) f.push(`Se sobrar tempo, adiante ${tit(antecipar)} (vai ao ar ${esc(dm(veic(antecipar.d)))}).`);
    return f;
  }
  const util = { idsDe, clientesDe, disciplinaDaPeca, tipoDoStatus, perfis, melhorPara, sugerirDelegacoes, sugerirCobrancas, clientesConfirmadoSugestao, mudancas, foto, frasesDoDia };
  return util;
}
