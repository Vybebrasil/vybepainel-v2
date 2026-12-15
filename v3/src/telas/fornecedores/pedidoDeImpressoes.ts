// O recado de uma tela para as Impressões: "abra só com as peças desta gráfica" (o "Ver impressões" dos Fornecedores).
// Vale para a próxima abertura e é consumido nela.
let fornecedor = '';
export const pedidoDeImpressoes = { pedir(id: string) { fornecedor = String(id || ''); }, tomar() { const f = fornecedor; fornecedor = ''; return f; } };
