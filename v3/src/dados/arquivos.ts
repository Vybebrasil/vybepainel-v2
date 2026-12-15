// O envio de arquivos da peça (vybe-arquivos.js). Até 3 MB vai num pedido só; acima disso, em partes de 2 MB, com o
// servidor dizendo quanto já recebeu: abrir → consultar → parte… → registrar. Aqui não há retomada entre sessões
// (o sistema atual guarda a pendência no navegador); se a rede cair no meio, o envio recomeça.
import { TIPOS_DE_ARQUIVO } from '../regras/peca.ts';
import { pedir } from './api';

const SIMPLES = 3 * 1024 * 1024, LIMITE = 200 * 1024 * 1024, PEDACO = 2 * 1024 * 1024; // múltiplo de 256 KB, como o Drive exige
const emBase64 = (b: Blob) => new Promise<string>((ok, falha) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1] || ''); l.onerror = () => falha(new Error('Não foi possível ler o arquivo local.')); l.readAsDataURL(b); });
type Estado = { ok?: boolean; contexto?: string; recebido?: number; concluido?: boolean; id?: string; arquivo_id?: unknown; expirado?: boolean };
const chamar = (corpo: Record<string, unknown>) => pedir<Estado>('/api/painel?area=peca', { method: 'POST', body: JSON.stringify(corpo) });

export function recusaDoEnvio(a: { type: string; size: number }): string {
  if (!TIPOS_DE_ARQUIVO.includes(a.type)) return 'Envie PNG, JPG, WEBP ou PDF.';
  if (a.size > LIMITE) return 'Arquivo acima de 200 MB. Suba no Drive e registre o link aqui.';
  return '';
}

export async function enviarArquivo(item: string, arquivo: File, aoAndar?: (pct: number) => void): Promise<void> {
  const base = { item, nome: arquivo.name, mime: arquivo.type };
  if (arquivo.size <= SIMPLES) { await chamar({ ...base, conteudo: await emBase64(arquivo) }); return; }
  const abertura = await chamar({ ...base, etapa: 'abrir', bytes: arquivo.size });
  if (!abertura.contexto) throw new Error('O servidor não confirmou a sessão de envio. Atualize a página.');
  const sessao = { ...base, contexto: abertura.contexto };
  let estado = await chamar({ ...sessao, etapa: 'consultar' }), enviado = estado.recebido || 0;
  while (!estado.concluido) {
    if (!Number.isSafeInteger(enviado) || enviado < 0 || enviado >= arquivo.size) throw new Error('Progresso não confirmado. Tente de novo.');
    estado = await chamar({ ...sessao, etapa: 'parte', inicio: enviado, total: arquivo.size, conteudo: await emBase64(arquivo.slice(enviado, Math.min(enviado + PEDACO, arquivo.size))) });
    if (estado.expirado) throw new Error('A sessão do Drive expirou. Confira a pasta no Drive antes de enviar de novo.');
    if (!estado.concluido && (!Number.isSafeInteger(estado.recebido) || estado.recebido! <= enviado || estado.recebido! > arquivo.size)) throw new Error('O Drive não confirmou avanço. Tente de novo.');
    enviado = estado.concluido ? arquivo.size : estado.recebido!;
    aoAndar?.(Math.round((enviado / arquivo.size) * 100));
  }
  if (!estado.id) throw new Error('O Drive não confirmou o arquivo. Tente de novo.');
  const registro = await chamar({ ...base, etapa: 'registrar', drive_file_id: estado.id, bytes: arquivo.size });
  if (!registro.arquivo_id) throw new Error('O painel não confirmou o registro.');
}
