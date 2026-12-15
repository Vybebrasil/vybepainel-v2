// O briefing lido como seções (briefingEmSecoes, vybe-briefing.js:63): o texto corrido vira títulos, pares
// "Objetivo: …", itens de lista e o TEXTO DA ARTE, que vem entre cercas (```) e sai como foi escrito. Módulo puro.
export type Linha = { tipo: 'par' | 'item' | 'texto' | 'subtitulo' | 'arte'; rotulo?: string; valor?: string };
export type Secao = { titulo: string; linhas: Linha[] };
const semEnfeite = (l: string) => l.replace(/^[\s#>*\-–—]+/, '').replace(/^[\u{1F000}-\u{1FAFF}\u{2190}-\u{27BF}\u{FE0F}\u{200D}]+\s*/u, '');
// Título é a linha curta toda em maiúsculas; o recado entre parênteses no fim não conta.
function ehTitulo(linha: string): boolean {
  const limpa = semEnfeite(linha).replace(/\s*\([^)]*\)\s*$/, '').replace(/[\s:.]+$/, '').trim();
  return limpa.length >= 4 && limpa.length <= 80 && !/[a-zà-ÿ]/.test(limpa.replace(/^\d+\.?\s*/, '')) && /[A-ZÀ-Þ]{3}/.test(limpa);
}
const tituloLimpo = (linha: string) => semEnfeite(linha).replace(/^\d+\.?\s*/, '').replace(/[\s:]+$/, '').trim();

export function briefingEmSecoes(texto: string): Secao[] {
  const secoes: Secao[] = []; let arte: Linha | null = null;
  const abrir = (titulo: string) => { const s: Secao = { titulo, linhas: [] }; secoes.push(s); return s; };
  const atual = () => secoes[secoes.length - 1] || abrir('');
  for (const bruta of String(texto || '').replace(/\r/g, '').split('\n')) {
    const seca = bruta.trim();
    if (/^`{3,}/.test(seca)) { if (arte) arte = null; else { arte = { tipo: 'arte', valor: '' }; atual().linhas.push(arte); } continue; }
    if (arte) { arte.valor += (arte.valor ? '\n' : '') + bruta.trimEnd(); continue; }
    if (!seca) continue;
    const limpa = seca.replace(/^#+\s*/, ''), partes = limpa.split(/\s+\|\s+/);
    for (const cru of partes.length > 1 && partes.every((p) => /^[^:]{2,42}:\s*\S/.test(p)) ? partes : [limpa]) {
      const linha = cru.trim(); if (!linha) continue;
      if (ehTitulo(linha)) { abrir(tituloLimpo(linha)); continue; }
      const marcador = /^[-–—•*]\s+/.test(linha), corpo = linha.replace(/^[-–—•*]\s+/, '');
      const par = /^https?:/i.test(corpo) ? null : corpo.match(/^([^:]{2,42}):(?!\/\/)\s*(.*)$/);
      atual().linhas.push(par && !par[2] ? { tipo: 'subtitulo', rotulo: par[1].trim() } : par ? { tipo: marcador ? 'item' : 'par', rotulo: par[1].trim(), valor: par[2].trim() } : { tipo: marcador ? 'item' : 'texto', valor: corpo });
    }
  }
  for (const s of secoes) s.linhas = s.linhas.filter((l) => l.tipo !== 'arte' || l.valor!.trim()).map((l) => (l.tipo === 'arte' ? { ...l, valor: l.valor!.replace(/^\n+|\n+$/g, '') } : l));
  return secoes.filter((s) => s.titulo || s.linhas.length);
}
// O que vai para a área de transferência: o texto da arte sai com as quebras que tem.
export const textoDaSecao = (s: Secao) => [s.titulo, ...s.linhas.map((l) => (l.tipo === 'arte' ? l.valor || '' : l.tipo === 'subtitulo' ? `${l.rotulo}:` : l.rotulo ? `${l.rotulo}: ${l.valor}` : l.valor || ''))].filter(Boolean).join('\n');
// O texto partido em trechos, com os endereços separados para virarem link.
export const trechos = (t: string): { texto: string; link?: string }[] => String(t || '').split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g).filter(Boolean).map((p) => (/^https?:\/\//.test(p) ? { texto: p, link: p } : { texto: p }));
