// O CADASTRO EM ETAPAS (inventário clientes-ficha.md §5.3): cliente novo ou a edição de um que já existe, em cinco etapas
// (Empresa, Responsável, Contrato, Canais e marca, Observações). Os campos vêm do servidor (cadastro_def); a pasta do
// Drive vai para os acessos. Nenhum campo é exigido para salvar: o que falta para fechar a ficha fica marcado.
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { Janela } from '../../pecas/Janela';
import type * as C from '../../regras/clientes.ts';
import * as F from '../../regras/fichaCliente.ts';

type Resposta = { ok: boolean; cliente?: { id: string | number; nome: string }; ja_existia?: boolean; reativado?: boolean };
const postar = (area: string, corpo: Record<string, unknown>) => pedir<Resposta>(`/api/painel?area=${area}`, { method: 'POST', body: JSON.stringify(corpo) });

export function Cadastro({ l, d, secaoInicial, aoFechar, aoGravar }: { l: C.Linha | null; d: C.Dados; secaoInicial?: string; aoFechar: () => void; aoGravar: (nome: string, id?: string) => void }) {
  const campos = useMemo(() => (d.cadastro_def?.campos || []) as F.CampoCheio[], [d]), secoes = ((d.cadastro_def as { secoes?: F.Secao[] } | null)?.secoes || []), novo = !l?.ficha;
  const pastaAntes = String(l?.acesso?.drive || '');
  const [v, setV] = useState<F.Valores>(() => F.valoresDe(l?.ficha || null, campos)), [nome, setNome] = useState(l?.nome || ''), [pasta, setPasta] = useState(pastaAntes);
  const [etapa, setEtapa] = useState(secaoInicial && secoes.some((s) => s.id === secaoInicial) ? secaoInicial : secoes[0]?.id || 'empresa'), [vistas, setVistas] = useState<Set<string>>(() => new Set(novo ? [] : secoes.map((s) => s.id))), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const k = secoes.findIndex((s) => s.id === etapa), ir = (id: string) => { setVistas((s) => new Set(s).add(etapa)); setEtapa(id); };
  const segmentos = useMemo(() => [...new Set((d.clientes || []).map((c) => String(c.segmento || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [d]);
  const salvar = async (e: FormEvent) => {
    e.preventDefault(); setVistas(new Set(secoes.map((s) => s.id)));
    const r = F.recusa(novo, nome, pasta, campos, v); if (r) { setErro(r.erro); if (r.secao) setEtapa(r.secao); return; }
    setErro(''); setIndo(true);
    try {
      const resp = await postar('clientes', F.corpoDoCadastro(l?.id || '', nome, campos, v)), id = String(resp.cliente?.id || l?.id || '');
      if (pasta.trim() !== pastaAntes && id) { try { await postar('acessos', l?.acesso ? { id: l.acesso.id, pasta_drive: pasta.trim() } : { cliente: id, pasta_drive: pasta.trim() }); } catch { avisar('Cadastro salvo, mas a pasta do Drive não gravou. Tente de novo em Dados e acessos.', { tipo: 'info', ms: 7000 }); } }
      avisar(F.avisoDoCadastro(novo, nome.trim(), resp), { ms: 4500 }); aoGravar(resp.cliente?.nome || nome.trim(), id); aoFechar();
    } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); } finally { setIndo(false); }
  };
  const Campo = ({ c }: { c: F.CampoCheio }) => {
    const valor = v[c.chave] || '', falta = Boolean(c.obrigatorio) && !valor.trim() && vistas.has(etapa), p = { id: `cad-${c.chave}`, value: valor, 'aria-invalid': falta || undefined, onChange: (e: { target: { value: string } }) => setV((x) => ({ ...x, [c.chave]: e.target.value })) };
    return (<label key={c.chave} data-largo={c.largo || undefined}><b>{c.rotulo}{!c.obrigatorio && <small> · opcional</small>}</b>
      {c.tipo === 'longo' ? <textarea rows={4} maxLength={c.max} placeholder={c.dica} {...p} /> : c.tipo === 'uf' ? <select {...p}><option value="">—</option>{F.UFS.map((u) => <option key={u}>{u}</option>)}</select>
        : c.tipo === 'opcao' ? <select {...p}><option value="">Escolher…</option>{(c.opcoes || []).map((o) => <option key={o}>{o}</option>)}</select>
        : <input type={c.tipo === 'data' ? 'date' : c.tipo === 'email' ? 'email' : c.tipo === 'telefone' ? 'tel' : c.tipo === 'dia' ? 'number' : 'text'} min={c.tipo === 'dia' ? 1 : undefined} max={c.tipo === 'dia' ? 31 : undefined} maxLength={c.max} inputMode={c.tipo === 'dinheiro' ? 'decimal' : undefined} list={c.chave === 'segmento' ? 'cad-segmentos' : undefined}
          placeholder={c.tipo === 'documento' ? '00.000.000/0000-00' : c.tipo === 'email' ? 'nome@empresa.com' : c.tipo === 'telefone' ? '(74) 99999-9999' : c.tipo === 'dinheiro' ? '0,00' : c.tipo === 'url' ? 'https://…' : c.dica} {...p} />}
      {falta && <small data-tom="alerta">Falta para fechar a ficha</small>}</label>);
  };
  if (!campos.length) return <Janela titulo={l?.nome || 'Novo cliente'} sub="cadastro do cliente" aoFechar={aoFechar}><p className="v3-cq-estado" role="status">O cadastro não carregou. Recarregue a página.</p></Janela>;
  return (
    <Janela titulo={novo && !l ? 'Novo cliente' : l!.nome} sub={F.subtituloDoCadastro(novo, F.faltamNoTodo(campos, v))} largura={720} aoFechar={aoFechar}>
      <form className="v3-cl-cad" onSubmit={salvar} noValidate>
        <nav aria-label="Etapas do cadastro">{secoes.map((s, n) => { const f = F.faltamNa(campos, s.id, v); return <button key={s.id} type="button" aria-current={s.id === etapa ? 'step' : undefined} onClick={() => ir(s.id)}><b>{n + 1} · {s.titulo}</b><small data-tom={f ? undefined : 'pronto'}>{F.estadoDaEtapa(f)}</small></button>; })}</nav>
        <div className="v3-cl-cad-campos">
          {etapa === 'empresa' && <label data-largo=""><b>Nome do cliente no painel</b><input data-foco={novo ? '' : undefined} maxLength={200} disabled={!novo} placeholder="Como o time chama o cliente. Ex.: Academia Lions" value={nome} onChange={(e) => setNome(e.target.value)} />
            <small>{novo ? 'Aparece no calendário, na produção, no Hub e para o VYBES.' : 'O nome do painel não muda por aqui: ele troca em Conta e equipe, para valer no painel inteiro.'}</small></label>}
          {F.camposDa(campos, etapa).map((c) => Campo({ c }))}
          {etapa === 'canais' && <label data-largo=""><b>Pasta do cliente no Drive<small> · opcional</small></b><input type="url" placeholder="https://drive.google.com/…" value={pasta} onChange={(e) => setPasta(e.target.value)} /><small>Peças, planejamentos e o VYBES usam esta pasta.</small></label>}
          <datalist id="cad-segmentos">{segmentos.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe">{k > 0 && <button type="button" className="v3-botao" onClick={() => ir(secoes[k - 1].id)}>Voltar</button>}<button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button>
          {k < secoes.length - 1 && <button type="button" className="v3-botao" onClick={() => ir(secoes[k + 1].id)}>Continuar</button>}<button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : novo ? 'Cadastrar cliente' : 'Salvar cadastro'}</button></p>
      </form>
    </Janela>);
}
