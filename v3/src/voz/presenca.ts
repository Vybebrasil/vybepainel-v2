// A PRESENÇA do Escritório por WebSocket (inventário escritorio-voz-e-barra.md §2). Um cliente só, sem tela:
//  - pede o crachá em acao=entrada, abre o socket e manda presence:join com o crachá (nunca na URL);
//  - 15 s para o servidor responder session:ready; ping a cada 30 s; aos 270 s troca de crachá e de socket sem piscar
//    (abre o novo, e só fecha o antigo quando o novo está pronto);
//  - se o socket cai estando dentro, volta sozinho com recuo (0,6 s a 10 s) e desiste na 9ª tentativa;
//  - a queda do socket não derruba a voz: quem decide a chamada é v3/src/voz/chamada.ts.
// O que o cliente precisa do mundo vem por `deps` (WebSocket, relógio, o pedido da entrada), para ser testado sem rede.
import { PING_MS, PRAZO_DA_SESSAO_MS, RENOVAR_MS, TENTATIVAS_DO_SOCKET, lerMensagem, msg, recuoDoSocket, urlDoSocket, type Mensagem } from '../regras/voz.ts';

export type Entrada = { ok?: boolean; worker?: string | null; token?: string | null; demo?: boolean; aviso?: string; eu?: string | number; admin?: boolean; convidado?: unknown; equipe?: { id: string | number; nome: string; titulo?: string }[]; salas?: { id: string; pessoa_id?: string | number }[] };
export type SocketComoONavegador = { readyState: number; send: (texto: string) => void; close: (codigo?: number) => void; onopen: (() => void) | null; onmessage: ((e: { data: unknown }) => void) | null; onclose: (() => void) | null; onerror: (() => void) | null };
export type Deps = {
  pedirEntrada: () => Promise<Entrada>;
  novoSocket: (url: string) => SocketComoONavegador;
  agendar: (f: () => void, ms: number) => unknown; cancelar: (t: unknown) => void;
  repetir: (f: () => void, ms: number) => unknown; pararDeRepetir: (t: unknown) => void;
};
export type EstadoDaPresenca = { conectado: boolean; conectando: boolean; erroConexao: string; socketCaiu: boolean; base: Entrada | null };
export type Ouvintes = {
  aoMudar: (e: EstadoDaPresenca) => void;           // conectou, caiu, voltou
  aoReceber: (m: Mensagem) => void;                 // presence:update, zone:locks, conversation:invite…
  aoEntrar: (reconexao: boolean) => void;           // session:ready (a tela manda a posição e segue para a voz)
  aoAvisar: (texto: string) => void;                // "Conexão instável. Reconectando…"
  aoDesistir: () => void;                           // a 9ª tentativa: sai da chamada também
};
const ABERTO = 1;

export function criarPresenca(deps: Deps, o: Ouvintes) {
  let estado: EstadoDaPresenca = { conectado: false, conectando: false, erroConexao: '', socketCaiu: false, base: null };
  let socket: SocketComoONavegador | null = null, antigo: SocketComoONavegador | null = null;
  let ping: unknown = null, renovar: unknown = null, prazo: unknown = null, timerRecuo: unknown = null;
  let tentativas = 0, geracao = 0, querConectado = false;
  const mudar = (p: Partial<EstadoDaPresenca>) => { estado = { ...estado, ...p }; o.aoMudar(estado); };
  const limpar = () => { deps.pararDeRepetir(ping); deps.cancelar(renovar); deps.cancelar(prazo); ping = renovar = prazo = null; };

  // Reconectar com recuo; na 9ª tentativa desiste e avisa.
  function reconectar(motivo = '') {
    deps.cancelar(timerRecuo);
    tentativas += 1;
    if (tentativas > TENTATIVAS_DO_SOCKET) {
      tentativas = 0; querConectado = false; limpar(); socket = null;
      mudar({ conectado: false, conectando: false, socketCaiu: false, erroConexao: 'a conexão caiu' });
      o.aoDesistir(); o.aoAvisar('A conexão caiu. Use Entrar no escritório para voltar.');
      return;
    }
    if (motivo) o.aoAvisar('Conexão instável. Reconectando…');
    timerRecuo = deps.agendar(() => { void conectar({ reconexao: true }); }, recuoDoSocket(tentativas));
  }

  async function conectar({ reconexao = false } = {}): Promise<void> {
    const minha = ++geracao;
    if (!reconexao) mudar({ conectando: true, erroConexao: '' });
    let base: Entrada;
    try { base = await deps.pedirEntrada(); }
    catch (e) {
      if (minha !== geracao) return;
      if (reconexao && estado.conectado) { reconectar(); return; }
      mudar({ conectando: false, erroConexao: (e as Error)?.message || 'o escritório não respondeu' }); return;
    }
    if (minha !== geracao) return;
    // Sem servidor de tempo real (demonstração ou não configurado): fica a base, sem socket.
    if (!base.worker || !base.token || base.demo) { mudar({ base, conectando: false, erroConexao: base.demo ? '' : base.aviso || 'A conexão em tempo real ainda não foi configurada.' }); return; }
    const novo = deps.novoSocket(urlDoSocket(base.worker));
    // 15 s entre abrir o socket e o servidor dizer que a sessão está pronta.
    deps.cancelar(prazo);
    prazo = deps.agendar(() => {
      if (minha !== geracao) return;
      try { novo.close(); } catch { /* já fechado */ }
      if (reconexao && estado.conectado) reconectar(); else mudar({ conectando: false, erroConexao: 'o escritório não respondeu' });
    }, PRAZO_DA_SESSAO_MS);
    novo.onopen = () => { novo.send(JSON.stringify(msg.entrar(base.token!))); };
    novo.onmessage = (ev) => {
      const m = lerMensagem(String(ev.data)); if (!m) return;
      if (m.type === 'session:ready') {
        if (minha !== geracao) { try { novo.close(); } catch { /* aposentado */ } return; }
        deps.cancelar(prazo); prazo = null;
        // Só agora o socket novo vale; o antigo (da renovação) fecha sem mexer na tela.
        const velho = socket; socket = novo; antigo = null;
        if (velho && velho !== novo) { velho.onclose = null; try { velho.close(); } catch { /* já fechado */ } }
        tentativas = 0; querConectado = true;
        deps.pararDeRepetir(ping); ping = deps.repetir(() => enviar(msg.ping()), PING_MS);
        deps.cancelar(renovar); renovar = deps.agendar(() => { antigo = socket; void conectar({ reconexao: true }); }, RENOVAR_MS);
        mudar({ base, conectado: true, conectando: false, socketCaiu: false, erroConexao: '' });
        o.aoEntrar(reconexao);
        return;
      }
      if (novo === socket) o.aoReceber(m);
    };
    novo.onclose = () => {
      if (novo !== socket) return; // um socket aposentado ou que nunca valeu não mexe no estado
      limpar();
      if (estado.conectado && querConectado) { mudar({ socketCaiu: true }); reconectar('caiu'); }
      else mudar({ conectado: false, conectando: false, erroConexao: 'a conexão caiu' });
    };
    novo.onerror = () => { /* o navegador chama onclose em seguida */ };
  }

  function enviar(m: Mensagem): boolean {
    if (!socket || socket.readyState !== ABERTO) return false;
    try { socket.send(JSON.stringify(m)); return true; } catch { return false; }
  }
  // Sair por vontade própria: fecha tudo e não volta sozinho.
  function sair() {
    geracao += 1; querConectado = false; tentativas = 0; limpar(); deps.cancelar(timerRecuo);
    for (const s of [socket, antigo]) if (s) { s.onclose = null; try { s.close(); } catch { /* já fechado */ } }
    socket = antigo = null;
    mudar({ conectado: false, conectando: false, socketCaiu: false, erroConexao: '' });
  }
  // "Tentar de novo" com o socket caído: reconecta já, zerando o recuo.
  function tentarJa() { deps.cancelar(timerRecuo); tentativas = 0; void conectar({ reconexao: estado.conectado }); }
  return { conectar: () => conectar(), sair, enviar, tentarJa, estado: () => estado, querEstarDentro: () => querConectado };
}
export type Presenca = ReturnType<typeof criarPresenca>;
