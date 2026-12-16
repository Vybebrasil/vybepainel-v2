// Colocar, trocar ou tirar o link do material bruto pela linha: a mesma gravação que a peça aberta faz.
import { avisar } from '../casca/avisos';
import { linkValido } from '../regras/arte.ts';
import type { Peca } from '../regras/fila.ts';
import { corpoBruto } from '../regras/peca.ts';
import { mensagemDe } from './acoes';
import { buscar } from './api';
import { ajustarPeca, atualizarPecas, gravarNaPeca } from './pecas';

export async function registrarBruto(d: Peca, link: string, desfazer = true): Promise<boolean> {
  const novo = link.trim(), antes = String(d.material_bruto || '');
  if (novo && !linkValido(novo)) { avisar('Cole um link começando com https://', { tipo: 'info' }); return false; }
  try {
    await gravarNaPeca(corpoBruto(d.id, novo)); ajustarPeca(d.id, { material_bruto: novo });
    avisar(novo ? '✓ Material bruto registrado' : '✓ Link do material bruto removido', { ms: 6000, desfazer: antes && desfazer ? () => { void registrarBruto({ ...d, material_bruto: novo }, antes, false); } : undefined });
    void buscar(`/api/painel?area=peca&item=${encodeURIComponent(d.id)}`); void atualizarPecas(); return true;
  } catch (e) { avisar(`Não foi possível registrar o material bruto: ${mensagemDe(e)}`, { tipo: 'erro' }); return false; }
}
