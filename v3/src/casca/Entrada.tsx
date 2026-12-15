// A entrada: escolher o rosto e digitar a senha (a mesma porta do sistema atual: /api/sessao).
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { ErroApi, useConsulta } from '../dados/api';
import { useSessao, type Rosto } from '../dados/sessao';
import { cascata, chega, mola } from '../motor/movimento';
import { Vidro } from '../pecas/Vidro';
import { iniciais } from './Topo';

export function Entrada({ aviso }: { aviso?: string }) {
  const { entrar } = useSessao();
  const rostos = useConsulta<{ rostos: Rosto[] }>('/api/sessao?rostos=1', { validade: 5 * 60_000 });
  const [quem, setQuem] = useState<Rosto | null>(null);
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(aviso || '');
  const [indo, setIndo] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault(); if (!quem || !senha || indo) return;
    setIndo(true); setErro('');
    try { await entrar(quem.id, senha); }
    catch (x) { setErro(x instanceof ErroApi ? x.message : 'Não foi possível entrar agora.'); setIndo(false); }
  };

  return (
    <main className="v3-entrada">
      <Vidro className="v3-entrada-cartao" reflexo initial={{ opacity: 0, y: 26, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={mola.assentar}>
        <motion.form onSubmit={enviar} variants={cascata(0.05, 0.1)} initial="fora" animate="dentro">
          <motion.h1 variants={chega}>Vybe OS</motion.h1>
          <motion.p variants={chega}>{quem ? `Olá, ${quem.nome}. Digite a sua senha.` : 'Quem é você?'}</motion.p>
          {rostos.erro && !rostos.dados && <p className="v3-aviso" role="alert">{rostos.erro.message}</p>}
          <motion.div className="v3-rostos" variants={chega}>
            {(rostos.dados?.rostos ?? []).map((r) => (
              <motion.button key={r.id} type="button" className="v3-rosto" aria-pressed={quem?.id === r.id} whileTap={{ scale: 0.94 }} transition={mola.toque}
                onClick={() => { setQuem(r); setErro(''); }}>
                <i style={r.foto ? { backgroundImage: `url(${r.foto})` } : undefined} aria-hidden="true">{r.foto ? '' : r.iniciais || iniciais(r.nome)}</i>
                {r.nome}
              </motion.button>
            ))}
          </motion.div>
          <AnimatePresence initial={false}>
            {quem && (
              <motion.div key="senha" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}>
                <label className="v3-campo">Senha
                  <input type="password" autoComplete="current-password" autoFocus value={senha} onChange={(e) => setSenha(e.target.value)} />
                </label>
                {erro && <p className="v3-aviso" role="alert">{erro}</p>}
                <button type="submit" className="v3-botao" data-tipo="acao" disabled={!senha || indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.form>
      </Vidro>
    </main>
  );
}
