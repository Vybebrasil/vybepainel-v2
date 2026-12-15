// Qual "Relatório do mês" de cliente está aberto (cliente e, se pedido, o mês 'AAAA-MM'). Abre de qualquer tela.
import { useSyncExternalStore } from 'react';

type Estado = { cliente: string; mes: string } | null;
let estado: Estado = null;
const ouvintes = new Set<() => void>();
const publicar = (e: Estado) => { estado = e; ouvintes.forEach((f) => f()); };
export const abrirRelatorioDoMes = (cliente: string, mes = '') => { if (cliente.trim()) publicar({ cliente: cliente.trim(), mes }); };
export const fecharRelatorioDoMes = () => publicar(null);
export const useRelatorioDoMes = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);
