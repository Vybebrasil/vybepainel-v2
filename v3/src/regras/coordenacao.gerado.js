// GERADO por v3/gerar-regras.mjs a partir de vybe-mundo-coordenacao.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export function criarCoordenacao() {
  const FATOR = { dia: 1 / 5, semana: 1, mes: 4.3 };
  const NAO_COMECOU = /^(a fazer|pode fazer|nova demanda)$/i;
  const AUDIOVISUAL = /reels|v[íi]deo|motion|capta|anima/i;

  const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const somarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return isoLocal(d); };

  function janelaDe(periodo, hoje) {
    if (periodo === 'dia') return { inicio: hoje, fim: hoje };
    if (periodo === 'mes') { const d = new Date(`${hoje}T12:00:00`); return { inicio: hoje.slice(0, 8) + '01', fim: isoLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) }; }
    const dow = new Date(`${hoje}T12:00:00`).getDay(), seg = somarDias(hoje, dow === 0 ? -6 : 1 - dow);
    return { inicio: seg, fim: somarDias(seg, 6) };
  }
  const idsDe = (d) => [...new Set([...(Array.isArray(d.responsavel_ids) ? d.responsavel_ids : []), d.responsavel_id].filter((x) => x != null && x !== '').map(String))];
  const dataDe = (d) => String(d.veiculacao_iso || d.prazo_iso || '').slice(0, 10);
  const formatoDe = (d) => String((Array.isArray(d.formatos) ? d.formatos.join(' ') : '') || d.formato || d.tipo || '');
  const disciplinaDe = (d) => (AUDIOVISUAL.test(formatoDe(d)) ? 'audiovisual' : 'design');
  const nivelDe = (pct) => (pct > 100 ? 'sobrecarregada' : pct >= 80 ? 'cheia' : pct >= 30 ? 'ok' : 'leve');

  // time: [{ id, nome, papel, disciplina, limiteSemana }]; itens: peças abertas (já sem as finalizadas).
  function calcular({ itens = [], time = [], hoje, periodo = 'semana', peso = () => 1, maxTrocas = 5 } = {}) {
    const { inicio, fim } = janelaDe(periodo, hoje);
    const fator = FATOR[periodo] || 1;
    const naJanela = (d) => { const x = dataDe(d); return Boolean(x) && ((x >= inicio && x <= fim) || x < hoje); };
    const doTime = new Set(time.map((p) => String(p.id)));
    const pessoas = time.map((p) => ({ ...p, id: String(p.id), limite: Math.max(1, Math.round(p.limiteSemana * fator)), pontos: 0, pecas: [], atrasadas: 0, hoje: 0 }));
    const porId = Object.fromEntries(pessoas.map((p) => [p.id, p]));
    const semDono = [], semData = [];
    for (const d of itens) {
      const ids = idsDe(d);
      if (!dataDe(d)) { if (!ids.length) semData.push(d); continue; }
      if (!naJanela(d)) continue;
      if (!ids.length) { semDono.push(d); continue; }
      for (const id of ids) {
        const p = porId[id]; if (!p) continue;
        p.pecas.push(d); p.pontos += Number(peso(d, { id }) || 1);
        if (dataDe(d) < hoje) p.atrasadas++; else if (dataDe(d) === hoje) p.hoje++;
      }
    }
    for (const p of pessoas) { p.pct = Math.round(p.pontos / p.limite * 100); p.nivel = nivelDe(p.pct); p.pecas.sort((a, b) => dataDe(a).localeCompare(dataDe(b))); }
    // Carga simulada: cada sugestão já conta a anterior, para não mandar tudo para a mesma pessoa.
    const sim = Object.fromEntries(pessoas.map((p) => [p.id, p.pontos]));
    const ordemPara = (d, excluir = []) => pessoas.filter((p) => p.disciplina === disciplinaDe(d) && !excluir.includes(p.id))
      .map((p) => ({ p, depois: (sim[p.id] + Number(peso(d, { id: p.id }) || 1)) / p.limite })).sort((a, b) => a.depois - b.depois);
    semDono.sort((a, b) => dataDe(a).localeCompare(dataDe(b)));
    const atribuir = semDono.map((d) => {
      const ordem = ordemPara(d), melhor = ordem[0]?.p || null;
      if (melhor) sim[melhor.id] += Number(peso(d, { id: melhor.id }) || 1);
      return { d, disciplina: disciplinaDe(d), sugerido: melhor ? melhor.id : '', ordem: ordem.map((x) => x.p.id) };
    });
    const trocas = [];
    const fontes = pessoas.filter((p) => sim[p.id] > p.limite).sort((a, b) => sim[b.id] / b.limite - sim[a.id] / a.limite);
    for (const de of fontes) {
      const candidatas = de.pecas.filter((d) => NAO_COMECOU.test(String(d.status || '').trim()) && idsDe(d).filter((i) => doTime.has(i)).length === 1)
        .sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
      for (const d of candidatas) {
        if (trocas.length >= maxTrocas || sim[de.id] <= de.limite) break;
        const alvo = ordemPara(d, [de.id]).find((x) => x.depois < 0.8);
        if (!alvo) continue;
        const w = Number(peso(d, { id: alvo.p.id }) || 1);
        sim[de.id] -= Number(peso(d, { id: de.id }) || 1); sim[alvo.p.id] += w;
        trocas.push({ d, de: de.id, para: alvo.p.id });
      }
    }
    return { periodo, inicio, fim, pessoas, semDono: atribuir, trocas, semData: semData.length };
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n0 = (v) => Number(v || 0).toLocaleString('pt-BR');
  const plural = (n, um, varios) => `${n0(n)} ${Number(n) === 1 ? um : varios}`;
  const primeiro = (s) => String(s || '').split(' ')[0];
  const diaBr = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
  const ROT = { dia: 'Hoje', semana: 'Semana', mes: 'Mês' };
  const ROT_ABA = { dia: 'Dia', semana: 'Semana', mes: 'Mês' };
  const COR = { sobrecarregada: '#B42318', cheia: '#C2490C', ok: '#11613A', leve: '#6B665E' };
  const NIVEL = { sobrecarregada: 'acima do limite', cheia: 'cheia', ok: 'no ritmo', leve: 'com folga' };
  function frasesDoHeitor(r, nome) {
    const quando = r.periodo === 'dia' ? 'Hoje' : r.periodo === 'mes' ? 'No mês' : 'Na semana';
    const acima = r.pessoas.filter((p) => p.pct > 100).sort((a, b) => b.pct - a.pct);
    const folga = r.pessoas.filter((p) => p.pct < 60).sort((a, b) => a.pct - b.pct);
    const partes = [];
    if (acima.length) partes.push(`${quando}, <b>${esc(primeiro(nome(acima[0].id)))}</b> está com ${n0(acima[0].pontos)} de ${n0(acima[0].limite)} pontos (${n0(acima[0].pct)}%)${acima.length > 1 ? ` e mais ${plural(acima.length - 1, 'pessoa passou', 'pessoas passaram')} do limite` : ''}.`);
    else partes.push(`${quando}, ninguém passou do limite.`);
    const lista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
    if (folga.length) partes.push(`${lista(folga.map((p) => `<b>${esc(primeiro(nome(p.id)))}</b>`))} ${folga.length === 1 ? 'tem' : 'têm'} folga.`);
    if (r.semDono.length) partes.push(`<b>${plural(r.semDono.length, 'demanda está', 'demandas estão')} sem ninguém</b>.`);
    if (r.trocas.length) partes.push(`Sugiro ${plural(r.trocas.length, 'troca', 'trocas')} para equilibrar.`);
    return partes.join(' ');
  }
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const faixaDe = (r) => { const a = `${r.inicio.slice(8, 10)}`, b = `${r.fim.slice(8, 10)} ${MESES[Number(r.fim.slice(5, 7)) - 1]}`;
    return r.inicio === r.fim ? b : r.inicio.slice(5, 7) === r.fim.slice(5, 7) ? `${a} a ${b}` : `${a} ${MESES[Number(r.inicio.slice(5, 7)) - 1]} a ${b}`; };
  function linhaCarga(r, itens, peso, hoje) {
    if (r.periodo === 'dia') return '';
    const dias = []; for (let d = r.inicio; d <= r.fim; d = somarDias(d, 1)) dias.push(d);
    const limite = r.pessoas.reduce((s, p) => s + p.limite, 0), doTime = new Set(r.pessoas.map((p) => p.id));
    const pts = (d) => idsDe(d).filter((i) => doTime.has(i)).reduce((s, id) => s + Number(peso(d, { id }) || 1), 0);
    const pecas = r.pessoas.flatMap((p) => p.pecas); const unicas = [...new Map(pecas.map((d) => [String(d.id), d])).values()];
    let ac = 0; const serie = dias.map((dia) => { ac += unicas.filter((d) => (dataDe(d) < r.inicio ? r.inicio : dataDe(d)) === dia).reduce((s, d) => s + pts(d), 0); return ac; });
    const ateHoje = serie.slice(0, Math.max(1, dias.filter((d) => d <= hoje).length));
    const W = 400, H = 150, P = 8, max = Math.max(1, limite * 1.1, ...serie), X = (i) => P + (i * (W - 2 * P)) / Math.max(1, dias.length - 1), Y = (v) => H - P - (v / max) * (H - 2 * P);
    const pl = (l) => l.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    let comp = 0; for (let i = 1; i < ateHoje.length; i++) comp += Math.hypot(X(i) - X(i - 1), Y(ateHoje[i]) - Y(ateHoje[i - 1]));
    const u = ateHoje.length - 1;
    const rot = dias.length <= 7 ? dias.map((d) => `<span class="${d === hoje ? 'hoje' : ''}">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(`${d}T12:00:00`).getDay()]}</span>`).join('')
      : [dias[0], dias[Math.floor(dias.length / 2)], dias[dias.length - 1]].map((d) => `<span>${diaBr(d)}</span>`).join('');
    return `<svg class="d3-graf d3h-co-graf" viewBox="0 0 ${W} ${H}" style="--d3-comp:${Math.ceil(comp) || 1}" role="img" aria-label="Carga do time: ${n0(serie[serie.length - 1])} de ${n0(limite)} pontos"><polyline class="meta" points="${P},${Y(limite).toFixed(1)} ${W - P},${Y(limite).toFixed(1)}"/>${u > 0 ? `<polyline class="previsto" points="${pl(serie.slice(u))}" transform="translate(${(X(u) - X(0)).toFixed(1)} 0)"/>` : ''}<polyline points="${pl(ateHoje)}"/><circle cx="${X(u).toFixed(1)}" cy="${Y(ateHoje[u]).toFixed(1)}" r="4.5"/></svg><div class="d3h-sem-dias">${rot}</div>`;
  }
  const LIMITE_DIA = 5, REPETE_PESSOA = 2, REPETE_AGENCIA = 3, FORMATO_DIA = 3;
  const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const NO_DIA = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const formatoChave = (d) => { const f = Array.isArray(d.formatos) && d.formatos.length ? d.formatos[0] : (d.formato || d.tipo || ''); return String(f || '').trim(); };
  const PLURAL_FMT = { carrossel: 'carrosséis', card: 'cards', story: 'stories', stories: 'stories', reels: 'reels', video: 'vídeos', feed: 'feeds', motion: 'motions', fotografia: 'fotografias', foto: 'fotos' };
  const fmtPlural = (f, n) => (n === 1 ? f.toLowerCase() : PLURAL_FMT[norm(f)] || `× ${f.toLowerCase()}`);
  const dm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
  const dowDe = (iso) => new Date(`${iso}T12:00:00`).getDay();
  // Aprovação interna: Para, Em ou Aguardando aprovação, pelo começo do status sem acento. "Aprovado" e
  // "Ag. Aprovação Cliente" não entram.
  const paraAprovar = (d) => /^(para|em|aguardando) aprova/.test(norm(d.status));

  function colunasDe(periodo, hoje, desloca = 0) {
    if (periodo === 'dia') { const d = somarDias(hoje, desloca); return [{ inicio: d, fim: d, dia: true }]; }
    if (periodo === 'mes') {
      const b = new Date(`${hoje.slice(0, 7)}-01T12:00:00`); b.setMonth(b.getMonth() + desloca);
      const mes = isoLocal(b).slice(0, 7), ultimo = isoLocal(new Date(b.getFullYear(), b.getMonth() + 1, 0, 12));
      const cols = []; for (let d = janelaDe('semana', `${mes}-01`).inicio, fim = janelaDe('semana', ultimo).fim; d <= fim; d = somarDias(d, 1)) cols.push({ inicio: d, fim: d, dia: true, fora: d.slice(0, 7) !== mes });
      return cols;
    }
    const seg = janelaDe('semana', somarDias(hoje, 7 * desloca)).inicio;
    return Array.from({ length: 7 }, (_, i) => { const d = somarDias(seg, i); return { inicio: d, fim: d, dia: true }; });
  }

  // time: [{ id, disciplina }]; pessoa: '<id>' | 'todos' | 'ninguem'; filtro: { cliente, formato, setor ('design'|'audiovisual'|'g:<grupo>') }.
  function gradeCalcular({ itens = [], time = [], hoje, periodo = 'semana', desloca = 0, ref = 'prazo', pessoa = 'todos', limiteDia = () => LIMITE_DIA, cliente = (d) => d.cliente || '', filtro = {}, busca = '' } = {}) {
    const dataRef = (d) => String((ref === 'veiculacao' ? d.veiculacao_iso : d.prazo_iso) || '').slice(0, 10);
    const doTime = new Set(time.map((p) => String(p.id)));
    const usadas = new Set(itens.filter((d) => { const t = idsDe(d); return !t.length || t.some((i) => doTime.has(i)); }).map(dataRef));
    const cols = colunasDe(periodo, hoje, desloca).filter((c) => periodo !== 'semana' || ![0, 6].includes(dowDe(c.inicio)) || usadas.has(c.inicio) || c.inicio === hoje);
    const colDe = (iso) => cols.findIndex((c) => iso >= c.inicio && iso <= c.fim);
    const f = { cliente: '', formato: '', setor: '', ...filtro }, q = norm(busca);
    const visivel = (d) => (!f.cliente || norm(cliente(d)) === norm(f.cliente)) && (!f.formato || norm(formatoChave(d)) === norm(f.formato))
      && (!f.setor || (f.setor.startsWith('g:') ? String(d.grupo || '') === f.setor.slice(2) : disciplinaDe(d) === f.setor))
      && (!q || norm(`${d.nome || ''} ${cliente(d)} ${formatoChave(d)} ${d.status || ''}`).includes(q));
    const celula = (limite) => ({ pecas: [], limite });
    const linhas = time.map((p) => { const lim = Math.max(1, Number(limiteDia(String(p.id))) || LIMITE_DIA); return { id: String(p.id), disciplina: p.disciplina, limite: lim, antes: celula(0), celulas: cols.map(() => celula(lim)) }; });
    const porId = Object.fromEntries(linhas.map((l) => [l.id, l]));
    const ninguem = { id: '', antes: celula(0), celulas: cols.map(() => celula(0)) };
    const agencia = cols.map(() => ({ pecas: [] }));
    let semData = 0, antesN = 0;
    for (const d of itens) {
      const iso = dataRef(d), todos = idsDe(d), ids = todos.filter((i) => doTime.has(i));
      if (todos.length && !ids.length) continue;
      if (!iso) { semData++; continue; }
      const ci = colDe(iso), antes = ci < 0 && iso < cols[0].inicio && iso < hoje;
      if (ci < 0 && !antes) continue;
      if (antes) antesN++; else agencia[ci].pecas.push(d);
      for (const l of ids.length ? ids.map((i) => porId[i]) : [ninguem]) (antes ? l.antes : l.celulas[ci]).pecas.push(d);
    }
    const repetidos = (pecas, min) => { const m = new Map(); for (const d of pecas) { const c = cliente(d); if (!c) continue; const k = norm(c); const x = m.get(k) || { cliente: c, n: 0 }; x.n++; m.set(k, x); } return [...m.values()].filter((x) => x.n >= min).sort((a, b) => b.n - a.n); };
    const formatos = (pecas) => { const m = new Map(); for (const d of pecas) { const fm = formatoChave(d); if (!fm) continue; const k = norm(fm); const x = m.get(k) || { formato: fm, n: 0 }; x.n++; m.set(k, x); } return [...m.values()].filter((x) => x.n >= FORMATO_DIA).sort((a, b) => b.n - a.n); };
    const ordem = (a, b) => dataRef(a).localeCompare(dataRef(b)) || String(cliente(a)).localeCompare(String(cliente(b)));
    for (const l of [...linhas, ninguem]) for (const cel of [l.antes, ...l.celulas]) {
      cel.pecas.sort(ordem); cel.visiveis = cel.pecas.filter(visivel); cel.n = cel.pecas.length;
      cel.passou = Boolean(l.id) && cel.limite > 0 && cel.n > cel.limite; cel.cheia = Boolean(l.id) && cel.limite > 0 && cel.n === cel.limite;
      cel.repetidos = l.id ? repetidos(cel.pecas, REPETE_PESSOA) : [];
    }
    for (const a of agencia) { a.pecas.sort(ordem); a.visiveis = a.pecas.filter(visivel); a.repetidos = repetidos(a.pecas, REPETE_AGENCIA); a.formatos = formatos(a.pecas); }
    const mostra = pessoa === 'todos' ? linhas : linhas.filter((l) => l.id === pessoa);
    const mostraNinguem = pessoa === 'todos' || pessoa === 'ninguem';
    const diasAcima = mostra.reduce((s, l) => s + l.celulas.filter((c) => c.passou).length, 0);
    const pares = new Set();
    mostra.forEach((l) => l.celulas.forEach((c, i) => c.repetidos.forEach((x) => pares.add(`${i}|${norm(x.cliente)}`))));
    agencia.forEach((a, i) => a.repetidos.forEach((x) => pares.add(`${i}|${norm(x.cliente)}`)));
    const fmts = agencia.flatMap((a, i) => a.formatos.map((x) => ({ ...x, col: i }))).sort((a, b) => b.n - a.n);
    const opcoes = (fn) => [...new Map(itens.map((d) => [norm(fn(d)), fn(d)]).filter(([k]) => k)).values()].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
    return { periodo, desloca, ref, pessoa, cols, linhas: mostra, todas: linhas, ninguem: mostraNinguem ? ninguem : null, ninguemSempre: ninguem, agencia, semData, antes: antesN,
      resumo: { diasAcima, clientesRepetidos: pares.size, formatos: fmts },
      opcoes: { clientes: opcoes((d) => cliente(d)), formatos: opcoes(formatoChave), grupos: opcoes((d) => String(d.grupo || '')) } };
  }

  // Os indicadores do topo, sobre as peças abertas do time e as sem ninguém (a semana é a de hoje).
  function indicadores({ itens = [], time = [], hoje }) {
    const doTime = new Set(time.map((p) => String(p.id)));
    const nossas = itens.filter((d) => { const t = idsDe(d); return !t.length || t.some((i) => doTime.has(i)); });
    const { inicio, fim } = janelaDe('semana', hoje), naSemana = (x) => x && x >= inicio && x <= fim;
    const v = (d) => String(d.veiculacao_iso || '').slice(0, 10), p = (d) => String(d.prazo_iso || '').slice(0, 10);
    const porData = (a, b) => (p(a) || v(a) || '9').localeCompare(p(b) || v(b) || '9');
    const porPessoa = Object.fromEntries(time.map((t) => [String(t.id), nossas.filter((d) => idsDe(d).includes(String(t.id))).length]));
    return {
      porPessoa, ninguem: nossas.filter((d) => !idsDe(d).length).length, total: nossas.length,
      listas: {
        hoje: nossas.filter((d) => v(d) === hoje).sort(porData),
        ar: nossas.filter((d) => naSemana(v(d))).sort((a, b) => v(a).localeCompare(v(b))),
        semana: nossas.filter((d) => naSemana(p(d))).sort(porData),
        aguardando: nossas.filter((d) => !idsDe(d).length).sort(porData),
        aprovar: nossas.filter(paraAprovar).sort(porData),
        atrasadas: nossas.filter((d) => (p(d) && p(d) < hoje) || (v(d) && v(d) < hoje)).sort(porData),
      },
    };
  }
  const IND = [['hoje', 'No ar hoje'], ['ar', 'Vão ao ar'], ['semana', 'Da semana'], ['aguardando', 'Aguardando você'], ['aprovar', 'Para aprovação'], ['atrasadas', 'Atrasadas']];
  // Os números do cabeçalho do quadro: o que pede ação primeiro. O rótulo vem no singular quando é 1.
  const ORDEM_CONTAS = ['atrasadas', 'aprovar', 'aguardando', 'hoje', 'ar', 'semana'];
  const CONTA = { atrasadas: ['atrasada', 'atrasadas'], aprovar: ['para aprovação', 'para aprovação'], aguardando: ['aguardando você', 'aguardando você'],
    hoje: ['no ar hoje', 'no ar hoje'], ar: ['vai ao ar', 'vão ao ar'], semana: ['da semana', 'da semana'] };

  // "3 dias passam do limite · 2 clientes repetidos · 4 carrosséis na quinta"
  function resumoTexto(g) {
    const R = g.resumo, partes = [];
    if (R.diasAcima) partes.push(`${plural(R.diasAcima, 'dia passa', 'dias passam')} do limite`);
    if (R.clientesRepetidos) partes.push(plural(R.clientesRepetidos, 'cliente repetido', 'clientes repetidos'));
    const f = R.formatos[0];
    if (f) { const c = g.cols[f.col], quando = g.periodo === 'mes' ? `em ${dm(c.inicio)}` : g.periodo === 'dia' ? 'no dia' : NO_DIA[dowDe(c.inicio)];
      partes.push(`${n0(f.n)} ${fmtPlural(f.formato, f.n)} ${quando}${R.formatos.length > 1 ? ` · +${n0(R.formatos.length - 1)}` : ''}`); }
    return partes;
  }
  return { janelaDe, calcular, disciplinaDe, nivelDe, idsDe, frasesDoHeitor, faixaDe, linhaCarga, colunasDe, gradeCalcular, indicadores, resumoTexto, formatoChave, paraAprovar, norm, IND, ORDEM_CONTAS, CONTA, NIVEL, ROT, ROT_ABA, LIMITE_DIA, DOW };
}
