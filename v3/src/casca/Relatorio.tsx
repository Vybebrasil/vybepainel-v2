// O RELATÓRIO DA TELA (inventário v3/inventario/relatorios.md): escolher o quê e o período, VER o documento e só então
// imprimir ou salvar em PDF. O documento é montado pelo motor do sistema atual com os dados que o v3 já tem na memória
// (peças, solicitações, equipe, clientes); as rotas que cada relatório lê continuam as do servidor, só leitura.
import { useMemo, useRef, useState } from 'react';
import { useClientes } from '../dados/clientes';
import { useConsulta } from '../dados/api';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import { carregarMotor, ouvirAndamento } from '../dados/relatorios';
import { Janela } from '../pecas/Janela';
import * as R from '../regras/relatorios.ts';

export function Relatorio({ modulo, rota, pessoa, nome, aoFechar }: { modulo: R.Modulo; rota: string; pessoa: R.Pessoa; nome: string; aoFechar: () => void }) {
  const hoje = useHoje(), P = usePecas(), clientes = useClientes(), Q = useMemo(() => R.oQue(modulo, rota, pessoa), [modulo, rota, pessoa]), ini = R.personalizadoInicial(hoje);
  const [aba, setAba] = useState(Q.inicial), [periodo, setPeriodo] = useState('mes'), [de, setDe] = useState(ini.de), [ate, setAte] = useState(ini.ate), [fase, setFase] = useState<'escolha' | 'montando' | 'pronto'>('escolha'), [erro, setErro] = useState(''), [alvo, setAlvo] = useState(''), [lendo, setLendo] = useState(''), [html, setHtml] = useState(''), folha = useRef<HTMLIFrameElement>(null);
  const querAlvo = R.pedeAlvo(modulo, aba), contas = useConsulta<{ clientes?: { id: string | number; nome: string }[] }>(querAlvo && modulo.id === 'midia' ? '/api/painel?area=midia&acao=carteira&leitura=1' : null, { validade: 300_000 }), alvos = useMemo(() => (querAlvo ? R.alvosDe(modulo, clientes as never, contas.dados?.clientes) : []), [querAlvo, modulo, clientes, contas.dados]), escolhido = alvos.find((x) => x.id === alvo) || null;
  const montar = async () => { const p = R.problemaDoPeriodo(periodo, de, ate) || (querAlvo && !escolhido ? R.SEM_ALVO : ''); setErro(p); if (p || fase === 'montando') return; setFase('montando');
    setLendo(''); ouvirAndamento((feitos, total) => setLendo(total > 8 && feitos < total ? `Lendo o Meta: ${feitos} de ${total}` : ''));
    try { const m = await carregarMotor(); const doc = await m.documento(modulo.id, { ...R.opcoesDoMotor(periodo, de, ate, aba, querAlvo ? escolhido : null), hoje, acesso: { dono: pessoa.amplo, dinheiro: pessoa.dono, nome },
        dados: { pecas: () => P.pecas.filter((x) => x.origem === 'conteudo'), demandas: () => P.pecas.filter((x) => x.origem === 'solicitacao'), equipe: () => P.pessoas, clientes: () => clientes } }); setHtml(doc); setFase('pronto'); }
    catch (x) { console.error('[relatorio]', x); setErro(R.erroDoRelatorio(x instanceof Error ? x.message : '')); setFase('escolha'); } finally { ouvirAndamento(null); setLendo(''); } };
  const imprimir = () => { const w = folha.current?.contentWindow; if (w) { w.focus(); w.print(); } };
  return (<Janela titulo={`Relatório de ${modulo.nome}`} sub={R.subtituloDaJanela(modulo)} largura={fase === 'pronto' ? 980 : 520} aoFechar={aoFechar}
    pe={fase === 'pronto' ? <><button type="button" className="v3-botao" onClick={() => { setFase('escolha'); setHtml(''); }}>Mudar a escolha</button><button type="button" className="v3-botao" data-tipo="claro" data-foco onClick={imprimir}>Imprimir ou salvar PDF</button></> : <><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="button" className="v3-botao" data-tipo="claro" data-foco disabled={fase === 'montando' || !P.pronto} onClick={() => void montar()}>{fase === 'montando' ? lendo || 'Montando…' : !P.pronto ? 'Lendo as peças…' : 'Montar o relatório'}</button></>}>
    {fase === 'pronto' ? <iframe ref={folha} className="v3-rel-folha" title={`Relatório de ${modulo.nome}: o documento`} srcDoc={html} sandbox="allow-same-origin allow-modals" />
      : <div className="v3-fo-form">{Q.temEscolha && <label><b>O quê</b><select value={aba} onChange={(e) => setAba(e.target.value)}>{Q.opcoes.map((o) => <option key={o.valor || 'tudo'} value={o.valor}>{o.nome}</option>)}</select></label>}
        {querAlvo && <label><b>Cliente</b><select value={alvo} onChange={(e) => { setAlvo(e.target.value); setErro(''); }} disabled={!alvos.length}><option value="">{alvos.length ? 'Escolha o cliente…' : contas.carregando ? 'Carregando…' : 'Nada para escolher agora'}</option>{alvos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
        <label><b>Período</b><select value={periodo} onChange={(e) => { setPeriodo(e.target.value); setErro(''); }}>{R.PERIODOS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        {periodo === 'personalizado' && <div className="v3-rel-datas"><label><b>De</b><input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} /></label><label><b>Até</b><input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} /></label></div>}
        <p className="v3-cl-apoio">O relatório é só leitura: nada é gravado nem enviado. O texto é montado por regras sobre os números do sistema, sem modelo de IA. Rota que não responder aparece em "Metodologia e fontes" como não lida.</p>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}</div>}
  </Janela>);
}
