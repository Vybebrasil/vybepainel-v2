// Rota pelo hash (#/hoje, #/tarefas): o endereço guarda a tela, o voltar do navegador funciona e nada recarrega.
import { useSyncExternalStore } from 'react';

const ler = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'hoje';
const ouvir = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useRota = () => useSyncExternalStore(ouvir, ler);
export const irPara = (id: string) => { location.hash = `/${encodeURIComponent(id)}`; };
