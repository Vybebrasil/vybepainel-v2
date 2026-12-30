// A VISITA: quem abre o link de "Convidar amigo". O convite vem depois do # (não vai para os registros do servidor) e,
// depois de entrar, o endereço vira #visita: recarregar volta à sala pelo cookie, sem guardar o convite no histórico.
export const conviteDoEndereco = (hash: string) => /(?:^#|&)convite=([A-Za-z0-9_.-]{20,2000})/.exec(hash)?.[1] || '';
export const ehVisita = (hash: string) => /(^#|&)convite=/.test(hash) || hash === '#visita';
export const primeiroNome = (nome: string | undefined) => String(nome || '').trim().split(/\s+/)[0] || '';
// O que o convidado lê sobre a sala: esperando, trancada, sozinho ou com quem.
export function situacao(o: { conectado: boolean; naSala: boolean; trancada: boolean; anfitriao: string; presente: boolean; outros: number }): string {
  if (!o.conectado) return 'Entrando na sala…';
  if (!o.naSala) return o.trancada ? `A sala está trancada. Peça para ${o.anfitriao} abrir: a entrada é automática assim que ela abrir.` : 'Entrando na sala…';
  if (!o.presente) return `${o.anfitriao} não está na sala agora.${o.outros ? '' : ' Você pode esperar aqui.'}`;
  return o.outros > 1 ? `${o.anfitriao} e mais ${o.outros - 1} na sala com você.` : `${o.anfitriao} está na sala com você.`;
}

// Menos de 24 quadros por segundo (o ritmo da sala): o computador não está acompanhando.
export const semFolego = (quadros: number, ms: number) => ms > 0 && (quadros * 1000) / ms < 24;
