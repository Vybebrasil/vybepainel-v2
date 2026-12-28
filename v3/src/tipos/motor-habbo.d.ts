// O motor 2D das salas (vybe-escritorio-planta.js + vybe-escritorio-mapa.js), empacotado por v3/motor-habbo.mjs.
declare module 'virtual:motor-habbo' {
  const motor: import('../regras/salaHabbo.ts').Motor;
  export const estado: typeof motor.estado, criarMapaEscritorio: typeof motor.criarMapaEscritorio, mapaCarregarMovel: typeof motor.mapaCarregarMovel, mapaDesenharMovel: typeof motor.mapaDesenharMovel, mapaDirecaoValida: typeof motor.mapaDirecaoValida;
}
