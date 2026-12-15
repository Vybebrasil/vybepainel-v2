// GERADO por v3/gerar-regras.mjs a partir de vybe-spotlight.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
const SPOTLIGHT_DIAS_ANTIGA = 30;
const SPOTLIGHT_POR_BLOCO = 5;
const SPOTLIGHT_POR_ATALHO = 5;
function spotlightNormalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

function spotlightClientes(item) {
  const nomes = Array.isArray(item?.clientes) && item.clientes.length ? item.clientes : [item?.cliente];
  return [...new Set(nomes.map((n) => String(n || '').trim()).filter((n) => n && n !== '—'))];
}

// A data que manda na peça: veiculação no conteúdo, conclusão na solicitação.
// normalizeRequestForOperational já coloca a conclusão em veiculacao_iso.
function spotlightDataDoItem(item) {
  return String(item?.veiculacao_iso || item?.conclusao_iso || item?.prazo_iso || '').slice(0, 10);
}

// Datas sem hora ao meio-dia UTC: subtrair dias não pode virar o dia por fuso.
function spotlightDiasAntes(hojeIso, dias) {
  const base = new Date(`${hojeIso}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCDate(base.getUTCDate() - dias);
  return base.toISOString().slice(0, 10);
}

function spotlightDistancia(dataIso, hojeIso) {
  if (!dataIso || !hojeIso) return Number.POSITIVE_INFINITY;
  return Math.abs(Date.parse(`${dataIso}T12:00:00Z`) - Date.parse(`${hojeIso}T12:00:00Z`));
}

// Devolve os blocos da janela. Tudo que decide o que aparece mora aqui.
//
// FINALIZADA OU ANTIGA vai para o bloco de baixo, e não some: concluída pela
// mesma regra do resto do painel, ou com a data há mais de trinta dias. Peça
// atrasada há poucos dias e ainda aberta fica em cima — é trabalho, não arquivo.
function spotlightResultados(consulta, {
  itens = [], pessoas = [], hojeIso = '', escopo = null, aba = 'tudo',
  concluida = () => false, ehDemanda = (i) => i?.origem === 'solicitacao',
} = {}) {
  const frase = spotlightNormalizar(consulta);
  const termos = frase ? frase.split(' ') : [];
  const vazio = { clientes: [], pessoas: [], andamento: [], encerradas: [] };
  if (!escopo && frase.length < 2) return vazio;

  const limiteAntiga = hojeIso ? spotlightDiasAntes(hojeIso, SPOTLIGHT_DIAS_ANTIGA) : '';
  const encerrada = (item) => {
    if (concluida(item)) return true;
    const data = spotlightDataDoItem(item);
    return Boolean(limiteAntiga && data && data < limiteAntiga);
  };
  const temTodos = (texto) => termos.every((t) => texto.includes(t));

  let base = itens;
  if (escopo?.tipo === 'cliente') {
    const alvo = spotlightNormalizar(escopo.valor);
    base = base.filter((i) => spotlightClientes(i).some((c) => spotlightNormalizar(c) === alvo));
  } else if (escopo?.tipo === 'pessoa') {
    base = base.filter((i) => (i.responsavel_ids || []).map(String).includes(String(escopo.valor)));
  }
  if (aba === 'conteudos') base = base.filter((i) => !ehDemanda(i));
  if (aba === 'demandas') base = base.filter((i) => ehDemanda(i));

  const achados = [];
  if (!['clientes', 'pessoas'].includes(aba)) {
    for (const item of base) {
      const clientes = spotlightClientes(item);
      const nome = spotlightNormalizar(item.nome);
      const texto = spotlightNormalizar([item.nome, ...clientes, item.formato, item.tipo, item.tipo_conteudo,
        item.responsavel, item.status, item.grupo, item.id].filter(Boolean).join(' · '));
      if (termos.length && !temTodos(texto)) continue;
      const clientesNorm = clientes.map(spotlightNormalizar);
      let pontos = 0;
      if (frase && clientesNorm.includes(frase)) pontos += 40;
      else if (frase && clientesNorm.some((c) => c.startsWith(frase))) pontos += 25;
      if (frase && nome.includes(frase)) pontos += 15;
      pontos += termos.filter((t) => nome.includes(t)).length * 5;
      achados.push({ item, pontos, data: spotlightDataDoItem(item), encerrada: encerrada(item) });
    }
  }
  const andamento = achados.filter((a) => !a.encerrada).sort((a, b) =>
    b.pontos - a.pontos || spotlightDistancia(a.data, hojeIso) - spotlightDistancia(b.data, hojeIso));
  const encerradas = achados.filter((a) => a.encerrada).sort((a, b) =>
    b.pontos - a.pontos || String(b.data).localeCompare(String(a.data)));

  // Clientes e pessoas são atalhos de filtro, como as pastas no Spotlight.
  // Dentro de um filtro eles não se repetem.
  let clientes = [];
  let equipe = [];
  if (!escopo && termos.length) {
    if (['tudo', 'clientes'].includes(aba)) {
      const porNome = new Map();
      for (const item of itens) {
        for (const nome of spotlightClientes(item)) {
          const chave = spotlightNormalizar(nome);
          if (!temTodos(chave)) continue;
          const c = porNome.get(chave) || { nome, ativas: 0, total: 0 };
          c.total += 1;
          if (!encerrada(item)) c.ativas += 1;
          porNome.set(chave, c);
        }
      }
      clientes = [...porNome.values()].sort((a, b) =>
        Number(spotlightNormalizar(b.nome) === frase) - Number(spotlightNormalizar(a.nome) === frase)
        || b.ativas - a.ativas || a.nome.localeCompare(b.nome, 'pt-BR'));
    }
    if (['tudo', 'pessoas'].includes(aba)) {
      equipe = pessoas.filter((p) => temTodos(spotlightNormalizar(p.name))).map((p) => ({
        id: String(p.id), nome: p.name, cor: p.color, pessoa: p,
        ativas: itens.filter((i) => (i.responsavel_ids || []).map(String).includes(String(p.id)) && !encerrada(i)).length,
      })).sort((a, b) => b.ativas - a.ativas);
    }
  }

  return {
    clientes, pessoas: equipe,
    andamento: andamento.map((a) => a.item),
    encerradas: encerradas.map((a) => a.item),
  };
}
export { spotlightResultados, spotlightNormalizar, SPOTLIGHT_POR_BLOCO, SPOTLIGHT_POR_ATALHO };
