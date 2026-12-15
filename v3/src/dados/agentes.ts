// OS AGENTES DO PRÉDIO para quem não é a página Agentes: o selo do menu e o bloco "Agentes viram" do Hoje. Lê a mesma
// fila "Depende de você" (regras/agentes.ts) pelas mesmas três leituras da página, no máximo a cada 10 minutos, como
// no sistema atual. Só donos e coordenação chamam (para o resto do time a área é trancada).
import { useMemo } from 'react';
import { PLANTA } from '../../../mundo/planta.mjs';
import * as G from '../regras/agentes.ts';
import { useConsulta } from './api';
import { useMinuto } from './relogio';
import { useSessao } from './sessao';

const ROTA = '/api/painel?area=vybes', DEZ_MIN = 600_000;
export const AGENTES: (G.DaPlanta & { papel?: string; skills?: string[] })[] = PLANTA.flatMap((a) => (a.setores || []).filter((s) => s.agente).map((s) => ({ setor: s.id, agente: s.agente!, nome: s.nome, funcao: s.funcao || '', estado: s.estado || 'planejado', papel: s.papel, skills: s.skills })));
export const COM_PERFIL = AGENTES.filter((a) => a.estado !== 'planejado').map((a) => a.setor);
export function useFilaDosAgentes() { const s = useSessao(), p = s.estado.fase === 'dentro' ? s.estado.pessoa : null, pode = Boolean(p && (p.dono || p.coordenacao)), dono = Boolean(p?.dono); const minuto = useMinuto();
  const viva = useConsulta<{ agentes?: G.Atividade[] }>(pode ? `${ROTA}&etapa=agentes` : null, { validade: DEZ_MIN }), lidos = useConsulta<{ perfis?: Record<string, G.Lido> }>(pode ? `${ROTA}&etapa=perfis&setores=${COM_PERFIL.join(',')}` : null, { validade: DEZ_MIN }), estados = useConsulta<{ pedidos?: G.Pedido[] }>(pode && dono ? `${ROTA}&etapa=estados` : null, { validade: DEZ_MIN });
  const F = useMemo(() => G.fila({ agentes: AGENTES, perfis: lidos.dados?.perfis || {}, atividades: Object.fromEntries((viva.dados?.agentes || []).map((a) => [a.setor, a])), pedidos: estados.dados?.pedidos || [], agora: Date.now() }), [viva.dados, lidos.dados, estados.dados, minuto]); // eslint-disable-line react-hooks/exhaustive-deps
  return { pode, F, lendo: pode && !lidos.dados && !lidos.erro, semLeitura: Boolean(lidos.erro && !lidos.dados) }; }
