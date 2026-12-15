// O cartão Semana (inventário hoje-agencia-e-casca.md §1.7 e hoje-minhas-tarefas.md §1.2 item 8): a prévia dia a dia,
// de segunda a domingo, pela veiculação. A conta é a oficial (VybeDono.util.previaDaSemana): para cada dia, o total, as
// prontas (Finalizado, Para agendar, Agendado), as finalizadas, as em produção e as atrasadas.
// Linha tracejada = total · linha cheia = prontas · área = finalizadas. O dono alterna Agência | Minha fila.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { mola } from '../../motor/movimento';
import { VybeDono } from '../../regras/dono.ts';
import { diaMes, finalizada, semGrito, somarDias, type Peca } from '../../regras/fila.ts';

const CHAVE = 'vybe.mundo.semanaTarefas';
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], LONGOS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
type Escopo = 'agencia' | 'fila';

export function Semana({ todas, daFila, hoje, dono, variasPessoas, aoAbrir }: { todas: Peca[]; daFila: Peca[]; hoje: string; dono: boolean; variasPessoas: boolean; aoAbrir?: () => void }) {
  const [escopo, setEscopo] = useState<Escopo>(() => { try { return localStorage.getItem(CHAVE) === 'fila' ? 'fila' : 'agencia'; } catch { return 'agencia'; } });
  const [diaEscolhido, setDiaEscolhido] = useState('');
  const [lista, setLista] = useState(false);
  // Quem não é dono vê só a própria fila (abertas e feitas).
  const vale: Escopo = dono ? escopo : 'fila';
  const trocar = (e: Escopo) => { setEscopo(e); setDiaEscolhido(''); setLista(false); try { localStorage.setItem(CHAVE, e); } catch { /* só nesta abertura */ } };

  const previa = useMemo(() => {
    const ini = VybeDono.util.inicioDaSemana(hoje), dias = Array.from({ length: 7 }, (_, i) => somarDias(ini, i));
    return VybeDono.util.previaDaSemana<Peca>({
      itens: vale === 'agencia' ? todas : daFila, dias, hoje, dataDe: (d) => d.veiculacao_iso,
      concluida: finalizada, faseDe: (d) => (d.origem === 'solicitacao' ? '' : VybeDono.util.faseDaPronta(d)),
    });
  }, [todas, daFila, vale, hoje]);

  const max = Math.max(1, ...previa.porDia.map((c) => c.total));
  const L = 700, A = 100, x = (i: number) => (i + 0.5) * (L / 7), y = (v: number) => A - 10 - (v / max) * (A - 22);
  const linha = (campo: 'total' | 'prontas' | 'finalizadas') => previa.porDia.map((c, i) => `${i ? 'L' : 'M'}${x(i)},${y(c[campo])}`).join(' ');
  const foco = diaEscolhido ? previa.porDia.find((c) => c.dia === diaEscolhido) : null;
  const soma = foco || previa, aPostar = soma.paraAgendar + soma.agendadas;
  const rotuloDoFoco = foco ? `${LONGOS[previa.porDia.indexOf(foco)]} ${diaMes(foco.dia)}` : 'Semana toda';

  return (
    <div className="v3-folha v3-sem">
      <div className="v3-sem-cab">
        <h2>Semana<small>{previa.total ? `${plural(previa.total, 'peça', 'peças')} · pela veiculação` : 'pela veiculação'}</small></h2>
        {dono && (
          <div className="v3-seg v3-sem-escopo" role="group" aria-label="De quem é a semana">
            {([['agencia', 'Agência'], ['fila', variasPessoas ? 'Estas filas' : 'Minha fila']] as const).map(([id, nome]) => (
              <button key={id} type="button" aria-pressed={vale === id} onClick={() => trocar(id)}>
                {vale === id && <motion.span layoutId="sem-escopo" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {!previa.total ? <div className="v3-vazio"><span>Sem a semana agora.</span></div> : lista && foco ? (
        <ul className="v3-sem-lista">
          {foco.itens.slice(0, 6).map((d) => <li key={d.id}><i style={{ ['--cor' as string]: d.status_color || undefined }} aria-hidden="true" /><span><b>{d.cliente}</b> · {semGrito(d.nome)}</span><small>{d.status}</small></li>)}
          {foco.itens.length > 6 && <li className="v3-sem-mais">+ {foco.itens.length - 6}</li>}
        </ul>
      ) : (
        <div className="v3-sem-grafico">
          <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden="true">
            <motion.path key={`f${vale}`} d={`${linha('finalizadas')} L${x(6)},${A} L${x(0)},${A} Z`} fill="var(--d3-pronto-veu)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.3 }} />
            <motion.path key={`t${vale}`} d={linha('total')} fill="none" stroke="var(--d3-rotulo)" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} />
            <motion.path key={`p${vale}`} d={linha('prontas')} fill="none" stroke="var(--d3-pronto)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }} />
          </svg>
          <div className="v3-sem-dias">
            {previa.porDia.map((c, i) => (
              <button key={c.dia} type="button" className="v3-sem-dia" data-hoje={c.dia === hoje ? '' : undefined} data-passado={c.dia < hoje ? '' : undefined} aria-pressed={diaEscolhido === c.dia}
                title={`${LONGOS[i]} ${diaMes(c.dia)}${c.dia === hoje ? ' (hoje)' : ''}: ${c.prontas} de ${c.total} prontas · ${c.emProducao} em produção · ${plural(c.atrasadas, 'atrasada', 'atrasadas')}`}
                onClick={() => { setDiaEscolhido(diaEscolhido === c.dia ? '' : c.dia); setLista(false); }}>
                <b className="v3-num">{c.prontas}/{c.total}{c.atrasadas > 0 && <i aria-label="tem atrasada" />}</b>
                <span className="v3-sem-ponto" style={{ top: `${(y(c.total) / A) * 100}%` }} data-tipo="total" />
                <span className="v3-sem-ponto" style={{ top: `${(y(c.prontas) / A) * 100}%` }} data-tipo="prontas" />
                <small>{DIAS[i]} {Number(c.dia.slice(8, 10))}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {previa.total > 0 && (
        <div className="v3-sem-pe">
          <b>{rotuloDoFoco} · {soma.total}</b>
          <span className="v3-ficha" data-tom="pronto">Prontas {soma.prontas} · {plural(soma.finalizadas, 'finalizada', 'finalizadas')}{aPostar ? ` · ${aPostar} a postar` : ''}</span>
          <span className="v3-ficha">Em produção {soma.emProducao}</span>
          {soma.atrasadas > 0 && <span className="v3-ficha" data-tom="perigo">Atrasadas {soma.atrasadas}</span>}
          {foco && <button type="button" className="v3-ficha" aria-pressed={lista} onClick={() => setLista((v) => !v)}>lista</button>}
          {foco && <button type="button" className="v3-ficha" onClick={() => { setDiaEscolhido(''); setLista(false); }}>semana toda</button>}
          {aoAbrir && <button type="button" className="v3-ficha" onClick={aoAbrir}>abrir</button>}
        </div>
      )}
    </div>
  );
}
