// Banco descartável para o servidor de teste (scripts/servidor-de-teste.mjs): o lugar do @neondatabase/serverless,
// com um Postgres em memória (PGlite). O código do servidor não muda; quem troca o pacote é o gancho de importação.
// Nada aqui abre rede: cada vez que sobe nasce vazio, e some quando o processo acaba.
import { PGlite } from '@electric-sql/pglite';

// Como o driver de verdade: bigint e lista de bigint chegam como texto.
const lista = (v) => (v === '{}' ? [] : v.slice(1, -1).split(',').map((x) => (x === 'NULL' ? null : x)));
const opcoes = { parsers: { 20: (v) => v, 1016: lista } };
export const banco = new PGlite();

// Uma conexão só: a transação do motor segura a vez e as outras consultas esperam (com prazo, para acusar travamento).
let vez = Promise.resolve();
async function pegarAVez() {
  let soltar; const minha = new Promise((ok) => { soltar = ok; });
  const antes = vez; vez = antes.then(() => minha);
  let relogio;
  const prazo = new Promise((_ok, nao) => {
    relogio = setTimeout(() => nao(new Error('Banco de teste: 15 s esperando a transação (consulta fora da conexão do motor?)')), 15000);
  });
  try { await Promise.race([antes, prazo]); return soltar; }
  catch (e) { soltar(); throw e; }
  finally { clearTimeout(relogio); }
}
const rodar = (texto, valores) => banco.query(texto, valores.map((v) => (v === undefined ? null : v)), opcoes);
async function sozinho(f) { const soltar = await pegarAVez(); try { return await f(); } finally { soltar(); } }

export function neon() {
  const pedido = (texto, valores = []) => {
    let p; const ja = () => (p ||= sozinho(async () => (await rodar(texto, valores)).rows));
    return { texto, valores, then: (a, b) => ja().then(a, b), catch: (b) => ja().catch(b), finally: (f) => ja().finally(f) };
  };
  const sql = (partes, ...valores) => {
    if (!partes?.raw) throw new Error('sql precisa ser usado como template (como no driver do Neon).');
    return pedido(partes.reduce((t, p, i) => t + (i ? `$${i}` : '') + p, ''), valores);
  };
  sql.query = pedido;
  sql.transaction = (pedidos) => sozinho(async () => {
    const fila = typeof pedidos === 'function' ? pedidos(sql) : pedidos, saida = [];
    await banco.exec('BEGIN');
    try {
      for (const q of fila) saida.push((await rodar(q.texto, q.valores)).rows);
      await banco.exec('COMMIT'); return saida;
    } catch (e) { await banco.exec('ROLLBACK'); throw e; }
  });
  return sql;
}

export class Pool {
  async connect() {
    const soltar = await pegarAVez();
    return { query: (texto, valores = []) => rodar(texto, valores), release: soltar };
  }
  async end() {}
}
export const neonConfig = {};
