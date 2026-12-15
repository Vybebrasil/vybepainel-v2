// O que a Coordenação lê e grava além das peças: o limite de peças por dia (a série do setor) e as duas gravações da
// tela — o pedido de "Mover" (responsável e/ou data, com Desfazer) e as confirmações do Heitor (atribuir e trocar).
import { avisar } from '../casca/avisos';
import { fraseDoDesfazer, partesDaChave, responsaveisDepois, type Pedido, type SerieDoSetor } from '../regras/coordenacao.ts';
import type { Peca } from '../regras/fila.ts';
import { mudarData } from './acoes';
import { useConsulta } from './api';
import { gravarResponsaveisComNota } from './criacao';
import type { Pessoa } from './pecas';

export const useSerieDoSetor = () => useConsulta<SerieDoSetor>('/api/painel?area=series&para=setor', { validade: 5 * 60_000 }).dados;
const texto = (e: unknown) => String((e as Error)?.message || e);

// Grava o pedido e oferece "Desfazer" por 6 s. Devolve '' quando tudo gravou, ou a frase do que não gravou.
export async function executarPedido(P: Pedido, d: Peca, pessoas: Pessoa[], aoFalharDesfazer: (m: string) => void): Promise<string> {
  const nome = (id: string) => pessoas.find((p) => p.id === id)?.nome || '';
  const trocaPessoa = P.para !== P.de, trocaData = P.dataPara !== P.dataDe, antes = d.responsavel_ids.map(String), feito = { pessoa: false, data: false };
  let falha = '';
  try {
    if (trocaPessoa) { await gravarResponsaveisComNota(d, responsaveisDepois(d, P.de, P.para), pessoas); feito.pessoa = true; }
    if (trocaData) { const m = await mudarData(d, P.campo, P.dataPara, { desfazer: false }); if (m) throw new Error(m); feito.data = true; }
  } catch (e) { falha = `${feito.pessoa ? 'O responsável mudou, mas a data não gravou' : 'Não gravou'}: ${texto(e)}`; }
  if (feito.pessoa || feito.data) {
    avisar(fraseDoDesfazer(P, feito, nome), { ms: 6000, desfazer: () => { void (async () => {
      // A peça como ficou: a cópia de antes ainda tem a data velha.
      const atual: Peca = { ...d, ...(feito.data ? { [`${P.campo}_iso`]: P.dataPara } : {}), ...(feito.pessoa ? { responsavel_ids: responsaveisDepois(d, P.de, P.para) } : {}) } as Peca;
      try {
        if (feito.data) { const m = await mudarData(atual, P.campo, P.dataDe, { desfazer: false }); if (m) throw new Error(m); }
        if (feito.pessoa) await gravarResponsaveisComNota(atual, antes, pessoas);
      } catch (e) { aoFalharDesfazer(`Não desfez: ${texto(e)}`); }
    })(); } });
  }
  return falha;
}

// Uma confirmação do Heitor: "atribuir:<peça>:<para>" ou "trocar:<peça>:<de>:<para>". O erro sobe.
export async function gravarDoHeitor(chave: string, pecas: Peca[], pessoas: Pessoa[]): Promise<void> {
  const { id, de, para } = partesDaChave(chave), d = pecas.find((p) => p.id === id);
  if (!d) throw new Error('A peça não está carregada agora. Abra as demandas e tente de novo.');
  await gravarResponsaveisComNota(d, responsaveisDepois(d, de, para), pessoas);
  avisar(`${d.nome || 'Peça'} ficou com ${(pessoas.find((p) => p.id === para)?.nome || 'a pessoa').split(' ')[0]}.`);
}
