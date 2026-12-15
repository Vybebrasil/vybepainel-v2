// Outra tela (o Prédio) pede para a página Agentes abrir já no perfil de um agente.
let pedido = '';
export const abrirAgente = (setor: string) => { pedido = setor; };
export const tomarPedido = () => { const p = pedido; pedido = ''; return p; };
