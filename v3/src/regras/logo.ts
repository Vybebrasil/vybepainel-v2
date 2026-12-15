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
