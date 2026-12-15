// O que a visão Criação lê e grava além das peças (vybe-mundo-criacao.js): os achados do Danilo, as cobranças pelo
// WhatsApp de hoje, a pergunta livre e as duas confirmações da fila (delegar e cobrar). Nada é otimista: a tela muda
// depois que o servidor responde, e o erro volta com o texto dele.
import { useEffect } from 'react';
import { avisar } from '../casca/avisos';
import { corpoComentario, corpoResponsaveis } from '../regras/corpos.ts';
import { notaDaCobranca, responsaveisDaDelegacao, esperandoEnvio, type Achado, type Cobranca, type Delegacao, type Envio } from '../regras/criacao.ts';
import { disciplinaDe } from '../regras/equipes.ts';
import type { Peca } from '../regras/fila.ts';
import { notaDosResponsaveis } from '../regras/portoes.ts';
import { pedir, useConsulta } from './api';
import { ajustarPeca, atualizarPecas, gravarNaPeca, type Pessoa } from './pecas';

// Achados do Danilo (o perfil do agente na central) e cobranças de hoje: só os donos leem, de 5 em 5 minutos.
export function useAchados(dono: boolean) {
  const c = useConsulta<{ perfil?: { achados?: { abertos?: Achado[] } }; error?: string }>(dono ? '/api/painel?area=vybes&etapa=perfil&setor=design' : null, { validade: 5 * 60_000 });
  return { lista: c.dados?.perfil?.achados?.abertos || [], erro: c.erro ? c.erro.message || 'a central não respondeu' : c.dados && !c.dados.perfil ? c.dados.error || 'a central não respondeu' : '' };
}
// Enquanto alguma cobrança espera o bot, relê de 15 em 15 s (até 40 voltas, 10 minutos), como no sistema atual.
let voltas = 0;
export function useCobrancas(dono: boolean) {
  const c = useConsulta<{ cobrancas?: Envio[] }>(dono ? '/api/painel?area=cobrancas' : null, { validade: 5 * 60_000 });
  const lista = c.dados?.cobrancas || [], pendente = lista.some(esperandoEnvio);
  useEffect(() => {
    if (!pendente) { voltas = 0; return; }
    if (voltas >= 40) return;
    const t = setTimeout(() => { voltas++; c.recarregar(); }, 15_000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendente, c.dados]);
  return { lista, recarregar: () => { voltas = 0; c.recarregar(); } };
}

// A pergunta livre vai para a central do VYBES (etapa=perguntar); só a fala é mostrada.
export async function perguntarAoDanilo(texto: string): Promise<string> {
  const r = await pedir<{ fala?: string }>('/api/painel?area=vybes', { method: 'POST', body: JSON.stringify({ etapa: 'perguntar', texto: `Danilo, direção de arte: ${texto}` }) }).catch((e: Error) => { throw new Error(e.message || 'A central não respondeu agora.'); });
  if (!String(r?.fala || '').trim()) throw new Error('A central respondeu vazio.');
  return String(r.fala);
}

// Trocar os responsáveis com a nota de sempre no histórico (gravarResponsaveisDaPeca). O erro sobe para quem chamou.
export async function gravarResponsaveisComNota(d: Peca, novos: string[], pessoas: Pessoa[]): Promise<void> {
  const nome = (id: string) => pessoas.find((p) => p.id === id)?.nome || '', regra = disciplinaDe(d);
  await gravarNaPeca(corpoResponsaveis(d.id, novos));
  ajustarPeca(d.id, { responsavel_ids: novos });
  const fora = novos.filter((id) => !regra.ids.includes(id)).map((id) => nome(id).split(' ')[0]).filter(Boolean);
  try { await gravarNaPeca(corpoComentario(d.id, notaDosResponsaveis({ antes: d.responsaveis, depois: novos.map(nome).filter(Boolean), disciplina: regra.rotulo, fora, quando: new Date().toLocaleString('pt-BR') }))); }
  catch { avisar('A alteração foi feita. A nota no histórico não pôde ser gravada.', { tipo: 'info', ms: 6000 }); }
  void atualizarPecas();
}
// Delegar: sai quem passa, entra quem recebe. O erro sobe para a linha mostrar.
export async function delegar(d: Peca, s: Delegacao, pessoas: Pessoa[]): Promise<void> {
  await gravarResponsaveisComNota(d, responsaveisDaDelegacao(d, s), pessoas);
  avisar(`${d.nome || 'Peça'} passou para ${s.para.nome.split(' ')[0]}.`);
}

// Cobrar: primeiro o pedido de envio (o VYBES busca e manda no WhatsApp), depois a nota no histórico.
export type ResultadoDaCobranca = { repetida: boolean; envios: Envio[]; semNota: boolean };
export async function cobrar(d: Peca, c: Cobranca): Promise<ResultadoDaCobranca> {
  const r = await pedir<{ cobrancas?: (Envio & { agente?: string })[]; repetida?: boolean }>('/api/painel?area=cobrancas', { method: 'POST', body: JSON.stringify({ acao: 'pedir', item: String(d.id), para: c.para, oque: c.oque, quando: c.quando, por: c.por }) });
  if (!Array.isArray(r.cobrancas)) throw new Error('o painel não registrou o pedido de envio');
  if (r.repetida) return { repetida: true, envios: r.cobrancas, semNota: false };
  const agentes = [...new Set(r.cobrancas.map((x) => x.agente))].join(' e ');
  let semNota = false;
  try { await gravarNaPeca(corpoComentario(d.id, notaDaCobranca(c, agentes))); } catch { semNota = true; }
  if (!semNota) avisar(`Cobrança pedida: ${agentes} manda no WhatsApp.`);
  return { repetida: false, envios: r.cobrancas, semNota };
}
