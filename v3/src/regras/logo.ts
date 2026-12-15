// A logo do cliente: de onde ela vem, na ordem (fontesDaLogoDoCliente, vybe-logo-cliente.js). Módulo puro.
export type Cliente = { id: number | string; nome: string; tem_logo?: boolean; instagram?: string; cadastro?: { logo_url?: string; instagram?: string } };
const norma = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const usuarioIg = (bruto: string) => { let s = String(bruto || '').trim(); const url = s.match(/instagram\.com\/([^/?#\s]+)/i); if (url) s = url[1]; s = s.replace(/^@+/, '').replace(/\/+$/, '').toLowerCase(); return /^[a-z0-9._]{1,30}$/.test(s) ? s : ''; };
const versao = (txt: string) => { let h = 5381; for (const ch of String(txt || '')) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0; return h.toString(36); };

// As fontes da logo, na ordem (fontesDaLogoDoCliente, vybe-logo-cliente.js): a do cadastro, a foto do Instagram e a do Drive.
export function fontesDaLogo(nome: string, clientes: Cliente[]): string[] {
  const n = norma(String(nome || '').split(',')[0]); if (!n) return [];
  const linha = clientes.find((c) => norma(c.nome) === n); if (!linha) return [];
  const id = /^\d{1,18}$/.test(String(linha.id ?? '')) ? String(linha.id) : '', link = String(linha.cadastro?.logo_url || '').trim(), fontes: string[] = [];
  if (id && (linha.tem_logo || /^https:\/\//.test(link))) fontes.push(`/api/painel?area=logo&c=${id}&fonte=cadastro&v=${versao(link)}`);
  const ig = usuarioIg(linha.cadastro?.instagram || linha.instagram || '');
  if (ig) fontes.push(`/api/painel?area=feed_instagram&avatar=${encodeURIComponent(ig)}`);
  if (id) fontes.push(`/api/painel?area=logo&c=${id}&fonte=drive`);
  return [...new Set(fontes)];
}

// Como a logo entra no quadradinho, que é sempre branco (Paulo, 15/12/2026). px: os pontos RGBA da logo reduzida.
// cheia: quadrada e sem transparência, ocupa tudo; clara: só tem branco sobre transparente e sumiria, então sai em preto;
// solta: o resto, inteira e com respiro (preenchendo o quadrado, a logo larga aparecia cortada).
// mista: tem cor, mas a maior parte é branca e sumiria: o branco, que é a maior parte, escurece e a cor continua a mesma.
export type JeitoDaLogo = 'cheia' | 'solta' | 'clara' | 'mista';
export function jeitoDaLogo(largura: number, altura: number, px: ArrayLike<number>): JeitoDaLogo {
  let pintados = 0, claros = 0; const total = px.length / 4;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 60) { pintados++; if (Math.min(px[i], px[i + 1], px[i + 2]) > 215) claros++; }
  const transparente = pintados < total * 0.97;
  if (transparente && pintados && claros / pintados > 0.92) return 'clara';
  if (transparente && pintados && claros / pintados > 0.5) return 'mista';
  return !transparente && Math.abs(largura / altura - 1) < 0.06 ? 'cheia' : 'solta';
}
