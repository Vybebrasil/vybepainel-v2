// Quem está logado. A sessão é o mesmo cookie do sistema atual (/api/sessao): entrou lá, está dentro aqui.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ErroApi, esquecerTudo, pedir } from './api';
import { esquecerPecas } from './pecas';

export type Pessoa = { id: number | string; nome: string; email?: string; admin?: boolean; dono?: boolean; coordenacao?: boolean };
export type Rosto = { id: number | string; nome: string; iniciais?: string; foto?: string | null };
type Estado = { fase: 'vendo' } | { fase: 'fora'; aviso?: string } | { fase: 'dentro'; pessoa: Pessoa };
type Valor = { estado: Estado; entrar: (pessoaId: Rosto['id'], senha: string) => Promise<void>; sair: () => Promise<void> };

const Contexto = createContext<Valor | null>(null);
// Quem acabou de entrar pelo login vê a entrada do dia uma vez (VYBE_ACABOU_DE_ENTRAR no sistema atual).
let recemEntrou = false;
export const consumirEntrada = () => { const v = recemEntrou; recemEntrou = false; return v; };

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'vendo' });
  useEffect(() => {
    let vivo = true;
    pedir<{ pessoa: Pessoa }>('/api/sessao')
      .then((r) => { if (vivo) setEstado({ fase: 'dentro', pessoa: r.pessoa }); })
      .catch((e) => { if (vivo) setEstado({ fase: 'fora', aviso: e instanceof ErroApi && e.status !== 401 ? e.message : undefined }); });
    return () => { vivo = false; };
  }, []);
  const entrar = useCallback(async (pessoaId: Rosto['id'], senha: string) => {
    const r = await pedir<{ pessoa: Pessoa }>('/api/sessao', { method: 'POST', body: JSON.stringify({ pessoa_id: pessoaId, senha }) });
    esquecerTudo(); esquecerPecas(); recemEntrou = true; setEstado({ fase: 'dentro', pessoa: r.pessoa });
  }, []);
  const sair = useCallback(async () => {
    await pedir('/api/sessao', { method: 'DELETE' }).catch(() => {});
    esquecerTudo(); esquecerPecas(); setEstado({ fase: 'fora' });
  }, []);
  return <Contexto.Provider value={{ estado, entrar, sair }}>{children}</Contexto.Provider>;
}

export function useSessao(): Valor {
  const v = useContext(Contexto); if (!v) throw new Error('useSessao fora do ProvedorSessao');
  return v;
}
