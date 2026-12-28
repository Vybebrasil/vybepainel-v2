import { registrarFalhaDeEncaminhamento } from '../server/falhas-automacoes.js';
import { substituirClientes } from '../server/clientes-conteudo.js';
import { substituirResponsaveis } from '../server/responsaveis.js';
import { trocarObjetivo } from '../server/conteudo-objetivo.js';
import { garantirMigracoesIrecity } from '../server/migracoes-irecity.js';
import { falhaDeRegra } from '../server/falha-interna.js';
// api/conteudo.js — escrita dupla: banco da Vybe primeiro, Monday depois.
//
// Hoje o painel grava só no Monday e o banco copia por webhook. Isso mantém o
// Monday como fonte da verdade: se ele sai do ar, ninguém trabalha.
//
// Aqui a ordem se inverte. A gravação vai para o banco, que passa a mandar, e
// em seguida para o Monday, que vira réplica. Enquanto os dois recebem, desligar
// o Monday é decisão sem risco — e é justamente para durar algumas semanas assim.
//
// O Monday falhar NÃO desfaz a gravação no banco: a réplica pode ficar para trás
// e ser reconciliada depois. O contrário — perder a escrita local porque o Monday
// recusou — seria voltar a depender dele.
//
// Cada operação registra quem fez em vybe_conteudo_eventos. Até existir sessão,
// a operação de vocês não tinha rastro de autoria nenhum.

import { bancoComTransacoes } from '../server/transacao-automacoes.js';
import { quemChama } from '../vybe_acesso.js';
import { aplicar } from '../vybe_automacoes.js';

import { garantirMaterialBruto } from '../vybe_dominio_store.js';
import { listarGrupos, gruposDoQuadro, gruposProntos, moverAtividadeParaGrupo } from '../server/grupos.js';

const BOARD_PRODUCAO = 7829537690;
const BOARD_DEMANDAS_ID = 8385559107;

function database() {
  if (!process.env.DATABASE_URL) throw Object.assign(new Error('DATABASE_URL não configurada.'), { code: 'SEM_BANCO' });
  return bancoComTransacoes(process.env.DATABASE_URL);
}

function referenciaLocal(item) {
  const texto = String(item || '');
  return texto.startsWith('vybe:') ? Number(texto.slice(5)) : null;
}
function referenciaSubitemLocal(item) {
  const texto = String(item || '');
  return texto.startsWith('vybe-subitem:') ? Number(texto.slice(13)) : null;
}
function referenciaReplica(conteudo, recebida) {
  return String(conteudo?.monday_item_id || recebida || `vybe:${conteudo?.id}`);
}
async function replicar() { return 'desativada'; }

async function registrarEvento(sql, conteudoId, { tipo, de, para, autorId, texto }) {
  await sql`INSERT INTO vybe_conteudo_eventos (conteudo_id, tipo, de, para, autor_id, texto)
    VALUES (${conteudoId}, ${tipo}, ${de || null}, ${para || null}, ${autorId || null}, ${texto || null})`;
}

async function pessoaDaSessao(sql, quem) {
  if (quem?.tipo !== 'sessao' || !quem.pessoa?.email) return null;
  const linhas = await sql`SELECT id FROM vybe_pessoas WHERE LOWER(email)=LOWER(${quem.pessoa.email})`;
  return linhas[0] ? Number(linhas[0].id) : null;
}

async function lerEstadoDoEncaminhamento(sql, conteudoId) {
  const [estado] = await sql`SELECT c.grupo_id, c.etapa AS grupo, s.rotulo AS status, s.cor, s.borda, s.monday_index,
          COALESCE(ARRAY(SELECT p.monday_user_id FROM vybe_conteudo_responsaveis r
            JOIN vybe_pessoas p ON p.id = r.pessoa_id
            WHERE r.conteudo_id = c.id ORDER BY r.ordem, p.nome), '{}') AS responsavel_ids
        FROM vybe_conteudos c LEFT JOIN vybe_status s ON s.board_id=c.board_id AND s.chave=c.status_chave
        WHERE c.id = ${conteudoId}`;
  return estado ? { status: estado.status, status_color: estado.cor, status_border: estado.borda, status_index: estado.monday_index, grupo_id: estado.grupo_id || '', grupo: estado.grupo || '',
                             responsavel_ids: (estado.responsavel_ids || []).map(String) } : null;
}

// ── status ────────────────────────────────────────────────────────────────────
export async function trocarStatus(sql, quem, { item, para }) {
  const linhas = await sql`SELECT c.id, c.board_id, c.monday_item_id, c.status_chave, c.titulo, s.rotulo AS de
    FROM vybe_conteudos c
    LEFT JOIN vybe_status s ON s.chave = c.status_chave AND s.board_id = c.board_id
    WHERE (c.monday_item_id = ${String(item)} OR c.id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const conteudo = linhas[0];

  // O painel so conhece o NOME do status; a chave ele deduz do nome. Quando as
  // duas se separaram no banco — a juncao renomeava o rotulo e deixava a chave
  // velha —, a busca por chave nao achava nada e a etiqueta parava de funcionar
  // sem explicacao. A lista de um quadro tem vinte linhas: vale trazer inteira e
  // aceitar tambem quem responde pelo nome.
  const doQuadro = await sql`SELECT chave, rotulo, monday_index FROM vybe_status
    WHERE board_id=${conteudo.board_id}`;
  const comoChave = (r) => String(r || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const alvo = doQuadro.find((st) => st.chave === String(para))
    || doQuadro.find((st) => comoChave(st.rotulo) === String(para));
  if (!alvo) throw new Error(`Status desconhecido neste board: ${para}`);

  const autorId = await pessoaDaSessao(sql, quem);
  const [, eventos] = await sql.transaction([
    sql`UPDATE vybe_conteudos SET status_chave=${alvo.chave}, status_em=NOW(), atualizado_em=NOW()
      WHERE id=${conteudo.id}`,
    sql`INSERT INTO vybe_conteudo_eventos (conteudo_id, tipo, de, para, autor_id, texto)
      VALUES (${conteudo.id}, 'status', ${conteudo.de || null}, ${alvo.rotulo}, ${autorId}, ${null}) RETURNING id`
  ]);

  // ETIQUETA QUE NASCEU AQUI NAO TEM O QUE ESPELHAR.
  //
  // A copia de contingencia existe para as etiquetas que vieram do Monday: elas
  // tem um numero de la, e o numero e o que a copia manda. Uma etiqueta criada
  // no painel nao tem numero e nao existe do outro lado — tentar copia-la e
  // pedir um erro. Pior: Number(null) e 0, e 0 e o numero de outra etiqueta;
  // a copia gravaria o status errado no Monday, em silencio.
  //
  // Entao ela simplesmente nao vai. O banco da Vybe e a autoridade, e a
  // resposta diz isso com todas as letras em vez de enfileirar uma tentativa
  // que nunca vai dar certo.
  const semEspelho = alvo.monday_index === null || alvo.monday_index === undefined;
  const replica = semEspelho ? 'só no Vybe' : await replicar(sql, 'status', `conteudo:${conteudo.id}`,
    `mutation ($board: ID!, $item: ID!, $value: JSON!) {
       change_column_value(board_id: $board, item_id: $item, column_id: "status", value: $value) { id } }`,
    { board: String(conteudo.board_id), item: referenciaReplica(conteudo, item),
      value: JSON.stringify({ index: Number(alvo.monday_index) }) });
  // O status já foi confirmado. Falhas posteriores de roteamento precisam
  // ser visíveis, sem apresentar a troca salva como uma falha de gravação.
  let automacoes = [];
  // O que a automação mudou precisa voltar para a tela. A regra "Para agendar"
  // troca o dono da peça e o grupo; sem devolver isso, a pessoa que mudou o
  // status continuava vendo o próprio rosto na linha e concluía que a regra não
  // rodou — foi exatamente a queixa que chegou da mesa de planejamento.
  let depois = null;
  let automacao_pendente = false;
  let automacao_falha_registrada = null;
  try {
    if (![BOARD_PRODUCAO, BOARD_DEMANDAS_ID].includes(Number(conteudo.board_id))) throw { pular: true };
    const r = await aplicar(sql, conteudo.id, {
      tipo: 'status', de: conteudo.status_chave, para: alvo.chave,
      ocorrencia: String(eventos[0].id),
    });
    automacoes = r.aplicadas;
    await replicarNoMonday(sql, referenciaReplica(conteudo, item), r.paraOMonday, conteudo.board_id, conteudo.id);
  } catch (erro) {
    if (!erro?.pular) {
      automacao_pendente = true;
      automacao_falha_registrada = await registrarFalhaDeEncaminhamento(sql,conteudo.id,eventos[0].id,erro);
      console.error('Automações falharam após troca de status.');
    }
  }
  // Após rollback, devolva o estado confirmado; a troca de status original
  // permanece salva, enquanto os efeitos da automação foram revertidos.
  try {
    if (automacoes.length || automacao_pendente) {
      depois = await lerEstadoDoEncaminhamento(sql, conteudo.id);
    }
  } catch (erro) {
    automacao_pendente = true;
    console.error('Não foi possível reler o roteamento:', erro.message);
  }

  return { conteudo_id: conteudo.id, titulo: conteudo.titulo, de: conteudo.de,
           para: alvo.rotulo, replica_monday: replica, automacoes, depois, automacao_pendente, automacao_falha_registrada };
}


// Retoma o evento existente: não cria outra mudança de status.
export async function retomarEncaminhamento(sql, { item, ocorrencia }) {
  if (!/^\d+$/.test(String(ocorrencia || ''))) throw new Error('Informe o evento a retomar.');
  let falhaDoMotor = null;
  try { return await sql.comTransacao(async tx => {
    const [c] = await tx`SELECT id, board_id, status_chave FROM vybe_conteudos
      WHERE (monday_item_id=${String(item)} OR id=${referenciaLocal(item)}) AND removido_em IS NULL FOR UPDATE`;
    if (!c || ![BOARD_PRODUCAO, BOARD_DEMANDAS_ID].includes(Number(c.board_id))) throw new Error('Encaminhamento disponível apenas para Produção e Demandas.');
    const [evento] = await tx`SELECT id, de, para FROM vybe_conteudo_eventos
      WHERE conteudo_id=${c.id} AND tipo='status' ORDER BY id DESC LIMIT 1`;
    if (!evento || String(evento.id) !== String(ocorrencia)) throw new Error('A atividade mudou de etapa. Reabra o diagnóstico antes de tentar novamente.');
    const catalogo = await tx`SELECT chave,rotulo FROM vybe_status WHERE board_id=${c.board_id}`;
    const chave = valor => catalogo.find(s => s.chave===valor || s.rotulo===valor)?.chave;
    const para = chave(evento.para);
    const [feita] = await tx`SELECT 1 FROM vybe_automacao_execucoes WHERE conteudo_id=${c.id}
      AND (resultado->>'evento')::jsonb->>'ocorrencia'=${String(evento.id)} LIMIT 1`;
    if (!feita && (!para || c.status_chave !== para)) throw new Error('O estado da atividade mudou. Confira a etapa antes de retomar.');
    falhaDoMotor = {id:c.id,evento:evento.id};
    const resultado = feita ? {aplicadas:[]} : await aplicar(tx,c.id,{tipo:'status',de:chave(evento.de),para,ocorrencia:String(evento.id)});
    return { automacoes:resultado.aplicadas, depois:await lerEstadoDoEncaminhamento(tx,c.id), ja_aplicada:!!feita };
  }); } catch (erro) {
    // Fora da transação que acabou de reverter: a falha precisa sobreviver.
    if (falhaDoMotor) await registrarFalhaDeEncaminhamento(sql,falhaDoMotor.id,falhaDoMotor.evento,erro);
    throw erro;
  }
}

// O que a automação mudou aqui precisa aparecer lá. Falha na réplica não desfaz
// nada: a gravação local é a verdade, a cópia reconcilia depois.
async function replicarNoMonday(sql, item, para, boardId = BOARD_PRODUCAO, conteudoId = null) {
  if (!para) return [];
  const referencia = conteudoId ? `conteudo:${conteudoId}` : String(item);
  const resultados = [];
  if (Object.keys(para.colunas || {}).length) {
    resultados.push(await replicar(sql, 'automacao_colunas', referencia,
      `mutation($board: ID!, $item: ID!, $values: JSON!) {
         change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id } }`,
      { board: String(boardId), item: String(item), values: JSON.stringify(para.colunas) }));
  }
  if (para.grupo) {
    resultados.push(await replicar(sql, 'automacao_grupo', referencia,
      `mutation($item: ID!, $grupo: String!) { move_item_to_group(item_id: $item, group_id: $grupo) { id } }`,
      { item: String(item), grupo: String(para.grupo) }));
  }
  return resultados;
}

// ── datas ─────────────────────────────────────────────────────────────────────
// As colunas não têm os mesmos ids nos dois boards: a data de veiculação em
// Produção é 'data__1' e em Demandas é 'data_mkky6jx'. Escrever com o id do
// board errado grava em coluna nenhuma e o Monday aceita calado.
const COLUNAS_POR_BOARD = {
  [BOARD_PRODUCAO]: { prazo: 'data', veiculacao: 'data__1', status: 'status', pessoas: 'person' },
  [BOARD_DEMANDAS_ID]: { prazo: 'data', veiculacao: 'data_mkky6jx', status: 'status', pessoas: 'person' },
};
const colunasDe = (boardId) => COLUNAS_POR_BOARD[Number(boardId)] || COLUNAS_POR_BOARD[BOARD_PRODUCAO];
const COLUNA_DATA = { prazo: 'data', veiculacao: 'data__1' };

// Cada board escreve nas suas colunas. Antes o cadastro só sabia as de Produção
// e mandava tudo para lá, então Solicitações só recebia item criado no Monday.
const CRIACAO_POR_BOARD = {
  [BOARD_PRODUCAO]: {
    grupoPadrao: 'group_title',
    cliente: 'lista_suspensa_mkmqnjbv',
    status: 'status', prazo: 'data', segundaData: 'data__1',
    formato: 'lista_suspensa0__1', tipo: 'lista_suspensa__1',
    captacao: 'status_1__1', pessoas: 'person',
  },
  [BOARD_DEMANDAS_ID]: {
    grupoPadrao: 'group_mm187437',
    cliente: 'lista_suspensa_mkmet5gs',
    status: 'status', prazo: 'data', segundaData: 'data_mkky6jx',
    formato: 'dropdown_mkv8d52z', prioridade: 'color_mkwtgakv',
    pessoas: 'person',
  },
};

async function trocarDatas(sql, quem, { item, prazo, veiculacao }) {
  const normalizar = (valor, campo) => {
    const iso = String(valor || '').slice(0, 10);
    if (valor && !/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(`${campo} inválido; use AAAA-MM-DD.`);
    return iso;
  };
  const novoPrazo = normalizar(prazo, 'Prazo');
  const novaVeiculacao = normalizar(veiculacao, 'Veiculação');
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo,
      TO_CHAR(prazo,'YYYY-MM-DD') AS prazo, TO_CHAR(veiculacao,'YYYY-MM-DD') AS veiculacao
    FROM vybe_conteudos WHERE (monday_item_id=${String(item)} OR id=${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  // Prazo depois da veiculacao DEIXA de barrar. Quem arrasta uma peca no
  // calendario esta replanejando, e recusar no meio devolve o cartao para o
  // lugar de onde saiu sem ter resolvido nada — foi o que aconteceu com o
  // Paulo. A mesma decisao ja tinha sido tomada para o Prazo de Ouro: avisar,
  // nao travar. Quem manda na agenda e quem opera, nao a regra.
  const prazoDepoisDaVeiculacao = Number(c.board_id) === BOARD_PRODUCAO
    && novoPrazo && novaVeiculacao && novoPrazo > novaVeiculacao;
  const mudouPrazo = String(c.prazo || '') !== novoPrazo;
  const mudouVeiculacao = String(c.veiculacao || '') !== novaVeiculacao;
  if (!mudouPrazo && !mudouVeiculacao) {
    return { conteudo_id: c.id, titulo: c.titulo, replica_monday: 'sem mudança' };
  }
  await sql`UPDATE vybe_conteudos SET prazo=${novoPrazo || null}, veiculacao=${novaVeiculacao || null}, atualizado_em=NOW()
    WHERE id=${c.id}`;
  const autorId = await pessoaDaSessao(sql, quem);
  if (mudouPrazo) await registrarEvento(sql, c.id, { tipo: 'prazo', de: c.prazo, para: novoPrazo, autorId });
  if (mudouVeiculacao) await registrarEvento(sql, c.id, { tipo: 'veiculacao', de: c.veiculacao, para: novaVeiculacao, autorId });
  const colunas = colunasDe(c.board_id);
  const values = {};
  if (mudouPrazo) values[colunas.prazo] = { date: novoPrazo || null };
  if (mudouVeiculacao) values[colunas.veiculacao] = { date: novaVeiculacao || null };
  const replica = await replicar(sql, 'datas', `conteudo:${c.id}`,
    `mutation($board:ID!,$item:ID!,$values:JSON!){ change_multiple_column_values(board_id:$board,item_id:$item,column_values:$values){ id } }`,
    { board: String(c.board_id), item: referenciaReplica(c, item), values: JSON.stringify(values) });
  return { conteudo_id: c.id, titulo: c.titulo, prazo: novoPrazo, veiculacao: novaVeiculacao,
           replica_monday: replica,
           aviso: prazoDepoisDaVeiculacao ? 'O prazo ficou depois da veiculação.' : null };
}

export async function trocarData(sql, quem, { item, campo, data }) {
  if (!COLUNA_DATA[campo]) throw new Error(`Campo de data desconhecido: ${campo}`);
  const iso = String(data || '').slice(0, 10);
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Data inválida; use AAAA-MM-DD.');

  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo,
      TO_CHAR(prazo,'YYYY-MM-DD') AS prazo, TO_CHAR(veiculacao,'YYYY-MM-DD') AS veiculacao
    FROM vybe_conteudos WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  const de = campo === 'prazo' ? c.prazo : c.veiculacao;

  // A mesma regra que o painel aplica: prazo não passa da veiculação. Vale só em
  // Produção — em Demandas a segunda data é "Data de Conclusão", que por
  // definição vem depois e não é um prazo a proteger.
  // Avisa em vez de barrar — ver o comentario em trocarDatas. O painel recebe
  // `aviso` e mostra; a gravacao acontece de qualquer jeito.
  let aviso = null;
  if (Number(c.board_id) === BOARD_PRODUCAO) {
    const prazo = campo === 'prazo' ? iso : c.prazo;
    const veic = campo === 'veiculacao' ? iso : c.veiculacao;
    if (prazo && veic && prazo > veic) aviso = 'O prazo ficou depois da veiculação.';
  }

  const autorId = await pessoaDaSessao(sql, quem);
  // A alteração e seu histórico são uma única gravação: falha no evento deve
  // devolver também a data anterior, sem sucesso parcial invisível à interface.
  await sql.transaction([
    campo === 'prazo'
      ? sql`UPDATE vybe_conteudos SET prazo=${iso || null}, atualizado_em=NOW() WHERE id=${c.id}`
      : sql`UPDATE vybe_conteudos SET veiculacao=${iso || null}, atualizado_em=NOW() WHERE id=${c.id}`,
    sql`INSERT INTO vybe_conteudo_eventos (conteudo_id, tipo, de, para, autor_id, texto)
      VALUES (${c.id}, ${campo}, ${de || null}, ${iso || null}, ${autorId || null}, ${null})`
  ]);

  const replica = await replicar(sql, campo, `conteudo:${c.id}`,
    `mutation($board:ID!,$item:ID!,$values:JSON!){ change_multiple_column_values(board_id:$board,item_id:$item,column_values:$values){ id } }`,
    { board: String(c.board_id), item: referenciaReplica(c, item),
      values: JSON.stringify({ [colunasDe(c.board_id)[campo]]: { date: iso || null } }) });
  return { conteudo_id: c.id, titulo: c.titulo, campo, de, para: iso, replica_monday: replica, aviso };
}

// ── responsáveis ──────────────────────────────────────────────────────────────
export async function trocarResponsaveis(sql, quem, { item, pessoas }) {
  if (!Array.isArray(pessoas)) throw new Error('Informe a lista de responsáveis.');
  const ids = [...new Set(pessoas.map(String))];
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];

  const { antes, depois } = await substituirResponsaveis(sql, {
    conteudoId: c.id, pessoas: ids, autorId: await pessoaDaSessao(sql, quem),
  });

  const replica = await replicar(sql, 'responsaveis', `conteudo:${c.id}`,
    `mutation($board:ID!,$item:ID!,$values:JSON!){ change_multiple_column_values(board_id:$board,item_id:$item,column_values:$values){ id } }`,
    { board: String(c.board_id), item: referenciaReplica(c, item),
      values: JSON.stringify({ [colunasDe(c.board_id).pessoas]: {
        personsAndTeams: ids.map((id) => ({ id: Number(id), kind: 'person' })) } }) });
  return { conteudo_id: c.id, titulo: c.titulo, de: antes, para: depois, replica_monday: replica };
}

// ── comentário ────────────────────────────────────────────────────────────────

// Editar e apagar precisam saber QUEM escreveu. A coluna `autor` guarda o nome,
// e nome nao autoriza nada: dois "Paulo" seriam a mesma pessoa. autor_id resolve.
// A garantia mora aqui, na hora do uso: uma coluna nova lida onde ela ainda nao
// existe ja derrubou este painel inteiro uma vez.
let colunasDeUpdatePronta = false;
async function garantirColunasDeUpdate(sql) {
  if (colunasDeUpdatePronta) return;
  await sql`ALTER TABLE vybe_conteudo_updates ADD COLUMN IF NOT EXISTS autor_id BIGINT`;
  await sql`ALTER TABLE vybe_conteudo_updates ADD COLUMN IF NOT EXISTS editado_em TIMESTAMPTZ`;
  colunasDeUpdatePronta = true;
}

// O que a pessoa escreveu ela pode corrigir e apagar. O que o sistema registrou
// — troca de status, checklist, automacao — nao e recado: e a prova do que
// aconteceu, e reescrever isso apagaria a unica resposta que o historico existe
// para dar.
//
// A diferenca esta no separador, e ela e sutil de proposito porque foi assim que
// o painel sempre escreveu: a nota que a PESSOA digita sai como "[Vybe OS] o
// texto dela", e o registro do SISTEMA sai como "[Vybe OS · Checklist de
// qualidade]". Casar so com "[Vybe OS" travaria justamente o que se quer editar.
function eRegistroDoSistema(corpo, autor) {
  const t = String(corpo || '');
  if (/^\s*(<p>)?\s*\[Vybe OS\s*[\u00b7\u2022\u30fb-]/i.test(t)) return true;
  // Sem prefixo, quem entrega o recado e o autor: automacao nao e gente.
  return /^(automa|vybe os$|sistema$)/i.test(String(autor || '').trim());
}

// Dono do texto, ou quem administra o painel. Linhas antigas nao tem autor_id —
// para elas sobra o nome, que e o que o banco tem.
function podeMexerNoUpdate(linha, quem, pessoaId) {
  if (quem?.pessoa?.admin) return true;
  if (linha.autor_id != null) return Number(linha.autor_id) === Number(pessoaId);
  const meu = String(quem?.pessoa?.nome || '').trim().toLowerCase();
  return !!meu && meu === String(linha.autor || '').trim().toLowerCase();
}

async function acharUpdate(sql, { item, update }) {
  // Sem o número da atualização o banco recebia NaN e a pessoa via um erro genérico (24/12/2026).
  if (!/^[1-9]\d{0,15}$/.test(String(update ?? ''))) throw new Error('Não encontrei esta atualização. Reabra a atividade e tente de novo.');
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  const us = await sql`SELECT id, corpo, autor, autor_id FROM vybe_conteudo_updates
    WHERE id = ${Number(update)} AND conteudo_id = ${c.id}`;
  if (!us.length) throw new Error('Esta atualização não existe mais.');
  return { c, u: us[0] };
}

async function editarComentario(sql, quem, { item, update, texto }) {
  if (!String(texto || '').trim()) throw new Error('Escreva algo antes de salvar.');
  await garantirColunasDeUpdate(sql);
  const { c, u } = await acharUpdate(sql, { item, update });
  if (eRegistroDoSistema(u.corpo, u.autor)) {
    throw new Error('Este é um registro automático do sistema e não pode ser editado.');
  }
  const pessoaId = await pessoaDaSessao(sql, quem);
  if (!podeMexerNoUpdate(u, quem, pessoaId)) {
    throw new Error('Só quem escreveu esta atualização pode editá-la.');
  }
  await sql`UPDATE vybe_conteudo_updates SET corpo = ${String(texto)}, editado_em = NOW()
    WHERE id = ${Number(update)}`;
  await registrarEvento(sql, c.id, { tipo: 'comentario_editado',
    texto: String(texto).slice(0, 400), autorId: pessoaId });
  return { conteudo_id: c.id, update: Number(update), titulo: c.titulo };
}

// Apagar apaga o texto, e deixa no histórico de eventos o registro de que ele
// existiu e foi apagado. Some da leitura sem sumir da trilha.
async function apagarComentario(sql, quem, { item, update }) {
  await garantirColunasDeUpdate(sql);
  const { c, u } = await acharUpdate(sql, { item, update });
  if (eRegistroDoSistema(u.corpo, u.autor)) {
    throw new Error('Este é um registro automático do sistema e não pode ser apagado.');
  }
  const pessoaId = await pessoaDaSessao(sql, quem);
  if (!podeMexerNoUpdate(u, quem, pessoaId)) {
    throw new Error('Só quem escreveu esta atualização pode apagá-la.');
  }
  await sql`DELETE FROM vybe_conteudo_updates WHERE id = ${Number(update)}`;
  await registrarEvento(sql, c.id, { tipo: 'comentario_apagado',
    texto: String(u.corpo || '').slice(0, 400), autorId: pessoaId });
  return { conteudo_id: c.id, update: Number(update), titulo: c.titulo };
}

export async function comentar(sql, quem, { item, texto }) {
  if (!String(texto || '').trim()) throw new Error('Escreva algo antes de enviar.');
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  const autorId = await pessoaDaSessao(sql, quem);
  const autor = quem?.pessoa?.nome || 'Vybe OS';

  await garantirColunasDeUpdate(sql);
  await sql.transaction([
    sql`INSERT INTO vybe_conteudo_updates (conteudo_id, corpo, autor, autor_id, criado_em)
      VALUES (${c.id}, ${String(texto)}, ${autor}, ${autorId}, NOW())`,
    sql`INSERT INTO vybe_conteudo_eventos (conteudo_id,tipo,texto,autor_id)
      VALUES (${c.id},'comentario',${String(texto).slice(0,400)},${autorId})`,
  ]);

  const replica = await replicar(sql, 'comentario', `conteudo:${c.id}`,
    `mutation($item: ID!, $body: String!) { create_update(item_id: $item, body: $body) { id } }`,
    { item: referenciaReplica(c, item), body: `<p><b>${autor}</b> · via Vybe OS</p><p>${String(texto)}</p>` });
  return { conteudo_id: c.id, titulo: c.titulo, autor, replica_monday: replica };
}

// ── criar conteúdo ────────────────────────────────────────────────────────────
// O id do Monday só existe depois de criar lá. Para o banco continuar mandando,
// gravamos primeiro sem o id e ligamos os dois em seguida.

// Remover a peça. Sai das telas, não sai do banco: o histórico dela — comentários,
// mudanças de status, quem fez o quê — some junto se a linha for apagada, e quem
// remove por engano fica sem volta. No Monday o item vai para a lixeira, que
// também guarda por 30 dias.
async function removerConteudo(sql, quem, { item, motivo }) {
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo, removido_em FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  if (c.removido_em) return { conteudo_id: c.id, titulo: c.titulo, ja_removido: true };

  const autor = await pessoaDaSessao(sql, quem);
  await sql`UPDATE vybe_conteudos SET removido_em=NOW(), removido_por=${autor}, atualizado_em=NOW()
    WHERE id=${c.id}`;
  await registrarEvento(sql, c.id, {
    tipo: 'remocao', de: c.titulo, para: String(motivo || '').trim() || null, autorId: autor,
  });

  const replica = await replicar(sql, 'remover', `conteudo:${c.id}`,
    `mutation($item: ID!) { delete_item(item_id: $item) { id } }`,
    { item: referenciaReplica(c, item) });

  return { conteudo_id: c.id, titulo: c.titulo, replica_monday: replica };
}

// Quantos dias uma peca arquivada continua voltando com um clique. Depois disso
// ela some da lista — a linha nao e apagada, mas o painel para de oferecer o
// caminho de volta, e no Monday a lixeira dele tem prazo proprio.
const DIAS_NO_ARQUIVO = 15;

// A lista do arquivo. Sem ela, 'restaurar' existia no servidor e nao tinha por
// onde ser chamado: a peca sumia e a unica forma de trazer de volta era pedir
// para alguem mexer no banco.
async function listarArquivadas(sql) {
  const linhas = await sql`SELECT c.id, c.monday_item_id, c.titulo, c.board_id, c.removido_em,
      c.prazo, c.veiculacao, p.nome AS removido_por,
      (SELECT e.para FROM vybe_conteudo_eventos e
        WHERE e.conteudo_id = c.id AND e.tipo = 'remocao'
        ORDER BY e.em DESC LIMIT 1) AS motivo,
      (SELECT STRING_AGG(cl.nome, ', ') FROM vybe_conteudo_clientes cc
         JOIN vybe_clientes cl ON cl.id = cc.cliente_id WHERE cc.conteudo_id = c.id) AS cliente
    FROM vybe_conteudos c
    LEFT JOIN vybe_pessoas p ON p.id = c.removido_por
   WHERE c.removido_em IS NOT NULL
     AND c.removido_em > NOW() - (${DIAS_NO_ARQUIVO} || ' days')::interval
   ORDER BY c.removido_em DESC LIMIT 200`;
  return { dias: DIAS_NO_ARQUIVO, itens: linhas.map((l) => ({
    id: String(l.monday_item_id || `vybe:${l.id}`),
    conteudo_id: l.id, titulo: l.titulo, cliente: l.cliente || '', board_id: String(l.board_id || ''),
    removido_em: l.removido_em, removido_por: l.removido_por || 'Alguém do time',
    motivo: l.motivo || '', prazo: l.prazo, veiculacao: l.veiculacao,
  })) };
}

// Devolve uma peça removida. Existe porque remover por engano é o motivo de a
// remoção ser reversível — sem o caminho de volta, a rede não serve para nada.
async function restaurarConteudo(sql, quem, { item }) {
  const linhas = await sql`UPDATE vybe_conteudos SET removido_em=NULL, removido_por=NULL,
      atualizado_em=NOW()
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)}) AND removido_em IS NOT NULL
    RETURNING id, titulo`;
  if (!linhas.length) throw new Error('Esta peça não está removida.');
  await registrarEvento(sql, linhas[0].id, {
    tipo: 'restauracao', para: linhas[0].titulo, autorId: await pessoaDaSessao(sql, quem),
  });
  // O item no Monday está na lixeira dele e precisa ser restaurado por lá: a API
  // não desfaz delete_item. Dito aqui para ninguém achar que voltou nos dois.
  return { conteudo_id: linhas[0].id, titulo: linhas[0].titulo,
           aviso: 'No Monday o item continua na lixeira e precisa ser restaurado por lá.' };
}

// Mover entre Produção e Solicitações. O domínio muda primeiro; a movimentação
// no Monday é apenas uma réplica enfileirada enquanto ele existir como contingência.
async function moverBoard(sql, quem, { item, destino }) {
  const alvo = String(destino) === String(BOARD_DEMANDAS_ID) ? BOARD_DEMANDAS_ID : BOARD_PRODUCAO;
  const grupo = alvo === BOARD_DEMANDAS_ID ? 'group_mm187437' : 'group_title';
  const statusPadrao = alvo === BOARD_DEMANDAS_ID ? 'nova_demanda' : 'a_fazer';
  const c = (await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`)[0];
  if (!c) throw new Error(`Conteúdo ${item} não existe no banco.`);
  if (Number(c.board_id) === alvo) return { conteudo_id: c.id, board_id: alvo, sem_mudanca: true };

  const statusExiste = (await sql`SELECT chave FROM vybe_status WHERE board_id=${alvo} AND chave=${statusPadrao}`)[0];
  if (!statusExiste) throw new Error(`Status inicial ${statusPadrao} não está configurado no destino.`);

  const etapa = await grupoDoQuadro(sql, grupo, alvo);
  await sql`UPDATE vybe_conteudos SET board_id=${alvo}, grupo_id=${grupo},
      etapa=${etapa}, status_chave=${statusPadrao}, status_em=NOW(),
      removido_em=NULL, atualizado_em=NOW() WHERE id=${c.id}`;
  await registrarEvento(sql, c.id, {
    tipo: 'board', de: Number(c.board_id) === BOARD_DEMANDAS_ID ? 'Demandas' : 'Produção',
    para: alvo === BOARD_DEMANDAS_ID ? 'Demandas' : 'Produção',
    autorId: await pessoaDaSessao(sql, quem),
  });

  const replica = await replicar(sql, 'mover_board', `conteudo:${c.id}`,
    `mutation($item: ID!, $board: ID!, $grupo: ID!) {
       move_item_to_board(item_id: $item, board_id: $board, group_id: $grupo) { id board { id name } } }`,
    { item: referenciaReplica(c, item), board: String(alvo), grupo });

  return {
    conteudo_id: c.id,
    para: alvo === BOARD_DEMANDAS_ID ? 'Demandas' : 'Produção',
    board_id: alvo,
    grupo: etapa,
    replica_monday: replica,
  };
}

// Renomear a peça. Não existia no painel: dava para criar, nunca para corrigir um
// título. Com o time fora do Monday, um erro de digitação viraria permanente.
// ── O MATERIAL BRUTO ─────────────────────────────────────────────────────────
//
// O caminho oposto ao da entrega. A entrega e o que sai da peca pronta para
// postar; o material bruto e o que ENTRA nela — os videos captados que o editor
// precisa baixar antes de comecar.
//
// Nao vai para o Monday: la nao existe coluna para isto, e inventar uma no
// quadro deles agora, com o corte em andamento, seria criar dependencia nova
// justamente onde se esta tirando. Fica no banco da Vybe, que e a autoridade.
//
// Link vazio limpa o campo de proposito: material trocado de pasta sem ninguem
// poder apagar o endereco velho e pior do que campo em branco.
export async function guardarMaterialBruto(sql, quem, { item, link }) {
  const novo = String(link || '').trim();
  if (novo && !/^https?:\/\//i.test(novo)) {
    throw new Error('O link precisa começar com http:// ou https://');
  }
  if (novo.length > 2000) throw new Error('Link muito longo.');

  await garantirMaterialBruto(sql);
  const linhas = await sql`SELECT id, titulo, material_bruto FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  const de = String(c.material_bruto || '');
  if (de === novo) return { conteudo_id: c.id, titulo: c.titulo, de, para: novo, mudou: false };

  // O CASE evita montar SQL em dois caminhos: fragmento de sql dentro de
  // interpolacao nao existe neste driver, e um IF em JavaScript daria duas
  // consultas quase iguais para manter.
  const autorId = await pessoaDaSessao(sql, quem);
  await sql.transaction([
    sql`UPDATE vybe_conteudos SET material_bruto=${novo || null},
      material_bruto_em=CASE WHEN ${novo || null}::text IS NULL THEN NULL ELSE NOW() END,
      atualizado_em=NOW() WHERE id=${c.id}`,
    sql`INSERT INTO vybe_conteudo_eventos (conteudo_id,tipo,de,para,autor_id)
      VALUES (${c.id},'material_bruto',${de || null},${novo || null},${autorId})`,
  ]);
  return { conteudo_id: c.id, titulo: c.titulo, de, para: novo, mudou: true };
}

// O BRIEFING DEPOIS DO CADASTRO. Ele só era gravado ao cadastrar; peça que
// nascia sem briefing ficava sem jeito de ganhar um, e o texto acabava num
// comentário — que a tela só reconhece como briefing se tiver os títulos do
// modelo da casa. Quem produz ficava sem briefing com o briefing escrito ali.
//
// É de todo mundo do time, como comentar: fica no log quem pôs e quando.
export const BRIEFING_MAX = 20000;
// Apagar só de propósito (Paulo, 10/11/2026: um chat do Claude, procurando peças, mandou "briefing" sem o texto e o
// briefing do "Reels - FAQ 01" da Antonov sumiu). Sem o campo texto é erro; texto vazio só apaga com apagar: true.
export async function guardarBriefing(sql, quem, { item, texto, apagar = false }) {
  if (typeof texto !== 'string') throw new Error('Falta o texto do briefing (campo "texto"). Nada foi alterado.');
  const novo = String(texto ?? '').replace(/\r\n/g, '\n').trim();
  if (novo.length > BRIEFING_MAX) throw new Error(`Briefing muito longo (máximo ${BRIEFING_MAX} caracteres).`);
  const linhas = await sql`SELECT id, titulo, briefing FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  const antes = String(c.briefing || '').trim();
  if (!novo && antes && apagar !== true) throw new Error('O briefing veio vazio. Para apagar de propósito, mande apagar: true. Nada foi alterado.');
  if (antes === novo) return { conteudo_id: c.id, titulo: c.titulo, briefing: novo, mudou: false };
  await sql`UPDATE vybe_conteudos SET briefing = ${novo || null}, atualizado_em = NOW() WHERE id = ${c.id}`;
  await registrarEvento(sql, c.id, {
    tipo: 'briefing', de: antes ? 'tinha' : null, para: novo ? 'tem' : null,
    texto: novo.slice(0, 200) || null, autorId: await pessoaDaSessao(sql, quem),
  });
  return { conteudo_id: c.id, titulo: c.titulo, briefing: novo, mudou: true };
}

async function trocarTitulo(sql, quem, { item, titulo }) {
  const novo = String(titulo || '').trim();
  if (!novo) throw new Error('O título não pode ficar vazio.');
  if (novo.length > 255) throw new Error('Título muito longo.');

  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  if (c.titulo === novo) return { conteudo_id: c.id, de: c.titulo, para: novo, replica_monday: 'sem mudança' };

  await sql`UPDATE vybe_conteudos SET titulo=${novo}, atualizado_em=NOW() WHERE id=${c.id}`;
  await registrarEvento(sql, c.id, {
    tipo: 'titulo', de: c.titulo, para: novo, autorId: await pessoaDaSessao(sql, quem),
  });

  const replica = await replicar(sql, 'titulo', `conteudo:${c.id}`,
    `mutation($board: ID!, $item: ID!, $values: JSON!) {
       change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id } }`,
    { board: String(c.board_id), item: referenciaReplica(c, item), values: JSON.stringify({ name: novo }) });

  return { conteudo_id: c.id, de: c.titulo, para: novo, replica_monday: replica };
}

// Grupo de outro quadro deixava a atividade num grupo que a tela do quadro dela
// não conhece — cinco solicitações foram parar no "Design & Edição" de Produção
// assim, pelo cadastro. A lista vem de server/grupos.js, a mesma que as telas
// desenham; devolve o nome, que é o que a coluna 'etapa' guarda.
export async function grupoDoQuadro(sql, grupoId, boardId) {
  const doQuadro = (await gruposDoQuadro(sql, boardId)).find((g) => g.grupo_id === String(grupoId));
  if (doQuadro) return doQuadro.titulo;
  const deOutro = (await listarGrupos(sql)).find((g) => g.grupo_id === String(grupoId));
  throw new Error(`O grupo "${deOutro?.titulo || grupoId}" não pertence a este quadro.`);
}

// Mover de grupo só existia dentro das automações. Nenhuma tela oferecia, então
// um conteúdo no grupo errado não tinha conserto pelo painel.
export async function moverGrupo(sql, quem, { item, grupo_id }) {
  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo, etapa AS de FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const conteudo = linhas[0];
  await grupoDoQuadro(sql, grupo_id, conteudo.board_id);

  const [movido] = await moverAtividadeParaGrupo(sql, {
    id: conteudo.id, board: conteudo.board_id, grupo: grupo_id,
    autorId: await pessoaDaSessao(sql, quem),
  });
  const tituloAtual = movido.etapa;

  const replica = await replicar(sql, 'grupo', `conteudo:${conteudo.id}`,
    `mutation ($item: ID!, $grupo: String!) {
       move_item_to_group(item_id: $item, group_id: $grupo) { id } }`,
    { item: referenciaReplica(conteudo, item), grupo: String(grupo_id) });
  return { conteudo_id: conteudo.id, titulo: conteudo.titulo, de: movido.de, para: tituloAtual, replica_monday: replica };
}

// Troca de campo de escolha: captação, tipo de conteúdo, prioridade, OFF e
// formato. Guarda a chave, manda o índice ou o id para o Monday, e registra quem
// mudou — o Monday não sabia dizer isso, porque tudo ia com o mesmo token.
//
// As cinco consultas estão escritas uma a uma, e não montadas por concatenação:
// o driver não injeta nome de coluna, e SQL montado com texto para poupar linhas
// não vale o risco.
// A coluna nao e a mesma nos dois quadros. Formato em Producao e
// lista_suspensa0__1 e em Demandas e dropdown_mkv8d52z; prioridade e
// color_mm164yv8 num e color_mkwtgakv no outro. Isto aqui tinha um id so por
// campo: mudar a prioridade de uma Solicitacao procurava a opcao na coluna de
// Producao e mandava para la. O banco daqui aceitava — e o Monday recusava a
// replica em silencio, entao os dois iam se afastando a cada edicao.
//
// Captacao, tipo de conteudo e OFF nao existem em Demandas: ali o campo nao e
// oferecido, e se chegar mesmo assim, recusa dizendo qual e o motivo.
const ESCOLHAS = {
  captacao:      { catalogo: 'vybe_captacao', gatilho: 'captacao',
                   colunas: { [BOARD_PRODUCAO]: 'status_1__1' } },
  tipo_conteudo: { catalogo: 'vybe_opcoes', multi: true,
                   colunas: { [BOARD_PRODUCAO]: 'lista_suspensa__1' } },
  off_audio:     { catalogo: 'vybe_opcoes',
                   colunas: { [BOARD_PRODUCAO]: 'color_mkynd7j8' } },
  prioridade:    { catalogo: 'vybe_opcoes',
                   colunas: { [BOARD_PRODUCAO]: 'color_mm164yv8',
                              [BOARD_DEMANDAS_ID]: 'color_mkwtgakv' } },
  formato:       { catalogo: 'vybe_opcoes', multi: true,
                   colunas: { [BOARD_PRODUCAO]: 'lista_suspensa0__1',
                              [BOARD_DEMANDAS_ID]: 'dropdown_mkv8d52z' } },
};

function colunaDaEscolha(cfg, campo, boardId) {
  const coluna = cfg.colunas[String(boardId)] || cfg.colunas[Number(boardId)];
  if (!coluna) throw new Error(`O campo ${campo} não existe no quadro ${boardId}.`);
  return coluna;
}

export async function trocarEscolha(sql, quem, { item, campo, para }) {
  const cfg = ESCOLHAS[campo];
  if (!cfg) throw new Error(`Campo desconhecido: ${campo}`);

  const linhas = await sql`SELECT id, board_id, monday_item_id, titulo, captacao_chave, prioridade_chave,
      off_audio_chave, formato_chaves, tipo_conteudo_chaves
    FROM vybe_conteudos WHERE (monday_item_id = ${String(item)} OR id = ${referenciaLocal(item)})`;
  if (!linhas.length) throw new Error(`Conteúdo ${item} não existe no banco.`);
  const c = linhas[0];
  // Só agora se sabe o quadro do item — e é o quadro que decide a coluna.
  const colunaDoCampo = colunaDaEscolha(cfg, campo, c.board_id);

  const chaves = (Array.isArray(para) ? para : [para]).map(String).filter(Boolean);
  const opcoes = cfg.catalogo === 'vybe_captacao'
    ? await sql`SELECT chave, rotulo, monday_index AS indice FROM vybe_captacao WHERE chave = ANY(${chaves})`
    : await sql`SELECT chave, rotulo, indice, so_vybe FROM vybe_opcoes
        WHERE coluna_id = ${colunaDoCampo} AND chave = ANY(${chaves})`;
  if (chaves.length && opcoes.length !== chaves.length) {
    throw new Error(`Opção desconhecida para ${campo}: ${chaves.join(', ')}`);
  }

  let de = null;
  if (campo === 'captacao') {
    de = c.captacao_chave;
    await sql`UPDATE vybe_conteudos SET captacao_chave=${chaves[0] || null},
        captacao=${opcoes[0]?.rotulo || null}, atualizado_em=NOW() WHERE id=${c.id}`;
  } else if (campo === 'prioridade') {
    de = c.prioridade_chave;
    await sql`UPDATE vybe_conteudos SET prioridade_chave=${chaves[0] || null},
        prioridade=${opcoes[0]?.rotulo || null}, atualizado_em=NOW() WHERE id=${c.id}`;
  } else if (campo === 'off_audio') {
    de = c.off_audio_chave;
    await sql`UPDATE vybe_conteudos SET off_audio_chave=${chaves[0] || null},
        off_audio=${opcoes[0]?.rotulo || null}, atualizado_em=NOW() WHERE id=${c.id}`;
  } else if (campo === 'formato') {
    de = (c.formato_chaves || []).join(', ');
    await sql`UPDATE vybe_conteudos SET formato_chaves=${chaves},
        formato=${opcoes.map((o) => o.rotulo).join(', ') || null}, atualizado_em=NOW() WHERE id=${c.id}`;
  } else {
    de = (c.tipo_conteudo_chaves || []).join(', ');
    await sql`UPDATE vybe_conteudos SET tipo_conteudo_chaves=${chaves},
        tipo_conteudo=${opcoes.map((o) => o.rotulo).join(', ') || null}, atualizado_em=NOW() WHERE id=${c.id}`;
  }

  await registrarEvento(sql, c.id, {
    tipo: campo, de, para: opcoes.map((o) => o.rotulo).join(', ') || null,
    autorId: await pessoaDaSessao(sql, quem),
  });

  // Opção criada só aqui não existe no Monday: mandar faria ele recusar com
  // "label doesn't exist". Pular e dizer é melhor que tentar e falhar.
  const soVybe = opcoes.some((o) => o.so_vybe);
  let replica = 'pulada: opção só existe na Vybe';
  if (!soVybe) {
    // Coluna de status vai por índice; dropdown vai por id da opção.
    const valor = cfg.multi
      ? { ids: opcoes.map((o) => Number(o.indice)) }
      : (opcoes[0] ? { index: Number(opcoes[0].indice) } : { index: null });
    replica = await replicar(sql, `escolha_${campo}`, `conteudo:${c.id}`,
      `mutation($board: ID!, $item: ID!, $values: JSON!) {
         change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id } }`,
      { board: String(c.board_id), item: referenciaReplica(c, item),
        values: JSON.stringify({ [colunaDoCampo]: valor }) });
  }

  // Captação é gatilho de automação, como o status.
  let automacoes = [];
  if (cfg.gatilho) {
    try {
      const r = await aplicar(sql, c.id, { tipo: cfg.gatilho, de, para: chaves[0] || null });
      automacoes = r.aplicadas;
      await replicarNoMonday(sql, referenciaReplica(c, item), r.paraOMonday, c.board_id, c.id);
    } catch (erro) { console.error('Automações falharam após troca de escolha:', erro.message); }
  }

  return { conteudo_id: c.id, titulo: c.titulo, campo, de,
           para: opcoes.map((o) => o.rotulo).join(', ') || null, replica_monday: replica, automacoes };
}

export async function criarConteudo(sql, quem, dados) {
  return sql.comTransacao(tx => criarConteudoNaTransacao(tx, quem, dados));
}
// Exportada para o cadastro das peças de um planejamento aprovado, que cria
// várias numa transação só (server/planejamentos.js).
export async function criarConteudoNaTransacao(sql, quem, dados) {
  const { titulo, cliente, formato, prazo, veiculacao, status = 'a_fazer', grupo_id, briefing,
          tipo_conteudo = null, captacao = null, prioridade = null, responsaveis = [] } = dados;
  // O destino passa a ser escolhido por quem cadastra. Sem isto, tudo caía em
  // Produção — e Solicitações só recebia item criado dentro do Monday, o que
  // vira um beco sem saída no dia em que o Monday sair.
  const board = Number(dados.board) === BOARD_DEMANDAS_ID ? BOARD_DEMANDAS_ID : BOARD_PRODUCAO;
  const C = CRIACAO_POR_BOARD[board];
  const demanda = board === BOARD_DEMANDAS_ID;

  // Nossa coluna 'etapa' guarda o TÍTULO do grupo — é dela que a listagem tira o
  // campo 'grupo'. Não é a coluna "Tipo de conteúdo" do Monday, que é outra
  // coisa e é dropdown.
  const grupo = grupo_id || C.grupoPadrao;
  const etapa = await grupoDoQuadro(sql, grupo, board);
  const nomesPedidos = dados.clientes === undefined ? [cliente] : dados.clientes;
  if (!titulo || !Array.isArray(nomesPedidos) || !nomesPedidos.length || nomesPedidos.length > 100
      || nomesPedidos.some(n => typeof n !== 'string' || !n.trim())) throw new Error('Informe título e ao menos um cliente válido.');
  const nomes = [...new Set(nomesPedidos.map(n => n.trim().toLowerCase()))];
  const clientes = await sql`SELECT id, nome FROM vybe_clientes WHERE LOWER(nome)=ANY(${nomes}::text[]) AND ativo FOR SHARE`;
  if (clientes.length !== nomes.length) throw new Error('Há clientes inexistentes, inativos ou ambíguos. Atualize a lista.');
  const clientesTexto = nomes.map(n => clientes.find(c => c.nome.toLowerCase() === n).nome).join(', ');
  // O status é procurado DENTRO do board: a chave é única por board, e 'feito'
  // existe nos dois com índices diferentes no Monday.
  const st = (await sql`SELECT chave, rotulo, monday_index FROM vybe_status
    WHERE chave=${String(status)} AND board_id=${board}`)[0];
  if (!st) throw new Error(`Status "${status}" não existe no board escolhido.`);

  const catalogo = await gruposProntos(sql);
  const inserir = catalogo ? sql`WITH destino AS (SELECT titulo FROM vybe_grupos
      WHERE board_id=${board} AND grupo_id=${grupo} FOR SHARE)
    INSERT INTO vybe_conteudos
      (board_id,titulo,formato,clientes_texto,status_chave,etapa,grupo_id,prazo,veiculacao,briefing,prioridade,status_em)
    SELECT ${board},${titulo},${formato || null},${clientesTexto},${st.chave},destino.titulo,${grupo},
      ${prazo || null},${veiculacao || null},${briefing || null},${prioridade || null},NOW() FROM destino RETURNING id`
    : sql`INSERT INTO vybe_conteudos
      (board_id,titulo,formato,clientes_texto,status_chave,etapa,grupo_id,prazo,veiculacao,briefing,prioridade,status_em)
    VALUES (${board},${titulo},${formato || null},${clientesTexto},${st.chave},${etapa},${grupo},
      ${prazo || null},${veiculacao || null},${briefing || null},${prioridade || null},NOW()) RETURNING id`;
  const [novo] = await inserir;
  if (!novo) throw new Error('O grupo foi removido durante o cadastro. Escolha outro grupo.');
  await sql`INSERT INTO vybe_conteudo_clientes (conteudo_id, cliente_id) SELECT ${novo.id}, id FROM UNNEST(${clientes.map(c => String(c.id))}::bigint[]) AS id`;

  // O link do material bruto entra no cadastro porque e ali que ele existe: quem
  // registra a peca acabou de sair da captacao e tem a pasta aberta. Cobrar isso
  // depois e cobrar de quem nao tem o endereco.
  const bruto = String(dados.material_bruto || '').trim();
  if (bruto && /^https?:\/\//i.test(bruto)) {
    await garantirMaterialBruto(sql);
    await sql`UPDATE vybe_conteudos SET material_bruto=${bruto}, material_bruto_em=NOW()
      WHERE id=${novo.id}`;
  }

  // Formato e tipo passam a viver como chave do catálogo; o rótulo sai dele.
  if (formato) {
    await sql`UPDATE vybe_conteudos c SET formato_chaves = (
        SELECT ARRAY_AGG(o.chave ORDER BY t.ord)
          FROM UNNEST(STRING_TO_ARRAY(${String(formato)}, ',')) WITH ORDINALITY AS t(parte, ord)
          JOIN vybe_opcoes o ON o.coluna_id=${C.formato} AND LOWER(o.rotulo)=LOWER(TRIM(t.parte)))
      WHERE c.id = ${novo.id}`;
  }
  if (prioridade && C.prioridade) {
    await sql`UPDATE vybe_conteudos c SET prioridade_chave = (
        SELECT o.chave FROM vybe_opcoes o
         WHERE o.coluna_id=${C.prioridade} AND LOWER(o.rotulo)=LOWER(${String(prioridade)}) LIMIT 1)
      WHERE c.id = ${novo.id}`;
  }
  if (tipo_conteudo && C.tipo) {
    await sql`UPDATE vybe_conteudos c SET tipo_conteudo_chaves = (
        SELECT ARRAY_AGG(o.chave) FROM vybe_opcoes o
         WHERE o.coluna_id=${C.tipo}
           AND (o.indice::text = ${String(tipo_conteudo)} OR LOWER(o.rotulo)=LOWER(${String(tipo_conteudo)})))
      WHERE c.id = ${novo.id}`;
  }
  if (captacao && C.captacao) await sql`UPDATE vybe_conteudos SET captacao=${String(captacao)} WHERE id=${novo.id}`;
  // Conteúdo que nasce sem dono some da fila de todo mundo.
  if (responsaveis.length) {
    await sql`INSERT INTO vybe_conteudo_responsaveis (conteudo_id, pessoa_id, ordem)
      SELECT ${novo.id}, p.id, o.ord - 1
        FROM UNNEST(${responsaveis.map(String)}::text[]) WITH ORDINALITY AS o(uid, ord)
        JOIN vybe_pessoas p ON p.monday_user_id = o.uid
      ON CONFLICT DO NOTHING`;
  }
  // QUEM CADASTROU. Toda peça nasce com esse registro: a pessoa da sessão, ou —
  // se a conta não estiver ligada a ninguém da equipe, ou se quem cria é uma
  // integração — um nome em texto, para a coluna "Cadastrado por" nunca ficar
  // sem resposta. A data é o criado_em da própria peça.
  const autorId = await pessoaDaSessao(sql, quem);
  const autorTexto = autorId ? null
    : (quem?.pessoa?.nome || quem?.pessoa?.email || (quem?.tipo === 'servico' ? 'Integração' : 'Sem identificação'));
  await registrarEvento(sql, novo.id, {
    tipo: 'criacao', para: titulo, autorId, texto: autorTexto,
  });
  // IMPRESSO SEM DONO ESPERA O NESTOR (Paulo, 19/11/2026: "impresso: quem vai ditar as regras é o Nestor"). A regra geral de
  // Design & Edição não vale para Impresso (vybe-perfis.js cadastrosDestiny); a peça fica "aguardando o Nestor", que propõe
  // responsável, prazo e gráfica pelas regras dele (server/impressoes.js). O estado sai da própria peça (Impresso sem
  // responsável); esta linha só deixa isso escrito no histórico. aguarda_nestor: false quando quem cria já põe alguém depois.
  if (!responsaveis.length && /impresso/i.test(String(formato || '')) && dados.aguarda_nestor !== false) {
    await registrarEvento(sql, novo.id, {
      tipo: 'automacao', texto: 'Impresso aguarda o Nestor', para: 'responsável, prazo e gráfica pelas regras do Nestor (Compras)',
    });
  }

  const replica = 'desativada';
  const mondayId = null;
  return {
    conteudo_id: novo.id, titulo, cliente: clientesTexto, clientes: clientes.map(c => c.nome), board,
    destino: demanda ? 'Solicitações de Demandas' : 'Produção de Conteúdo',
    item_id: mondayId || `vybe:${novo.id}`, monday_item_id: mondayId, replica_monday: replica,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'null');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

  const quem = await quemChama(req);
  if (!quem) return res.status(401).json({ error: 'Entre no painel para alterar dados.' });

  const corpo = req.body || {};
  const { acao, item } = corpo;
  if (!acao) return res.status(400).json({ error: 'Informe a ação.' });
  // Ações que não miram uma peça: criar, subitem (a mãe vem em outro campo) e
  // ler o arquivo. Sem 'arquivadas' aqui, a lista do Arquivo voltava 400 e a
  // peça removida não tinha por onde voltar pela tela.
  const SEM_ITEM = new Set(['criar', 'subitem', 'arquivadas']);
  if (!SEM_ITEM.has(acao) && !item) return res.status(400).json({ error: 'Informe o item.' });

  try {
    const sql = database();
    if (acao === 'clientes_opcoes' || acao === 'clientes') {
      const c = (await sql`SELECT id FROM vybe_conteudos
        WHERE monday_item_id=${String(item)} OR id=${referenciaLocal(item)}`)[0];
      if (!c) return res.status(404).json({ error: 'Atividade não encontrada.' });
      if (acao === 'clientes_opcoes') {
        const clientes = await sql`SELECT cl.id::text AS id, cl.nome, cl.ativo,
          EXISTS(SELECT 1 FROM vybe_conteudo_clientes cc
            WHERE cc.conteudo_id=${c.id} AND cc.cliente_id=cl.id) AS selecionado
          FROM vybe_clientes cl WHERE cl.ativo OR EXISTS(SELECT 1 FROM vybe_conteudo_clientes cc
            WHERE cc.conteudo_id=${c.id} AND cc.cliente_id=cl.id) ORDER BY cl.nome`;
        return res.status(200).json({ ok: true, clientes });
      }
      try {
        const resultado = await substituirClientes(sql, { conteudoId: c.id,
          clientes: corpo.clientes, autorId: await pessoaDaSessao(sql, quem) });
        return res.status(200).json({ ok: true, ...resultado });
      } catch (erro) {
        if (/Selecione|inexistentes ou inativos/.test(erro.message)) return res.status(400).json({ error: erro.message });
        throw erro;
      }
    }
    if (acao === 'retomar_encaminhamento') return res.status(200).json({ok:true,acao,...(await retomarEncaminhamento(sql,corpo))});
    if (acao === 'status') {
      if (!corpo.para) return res.status(400).json({ error: 'Informe o status de destino.' });
      return res.status(200).json({ ok: true, acao, ...(await trocarStatus(sql, quem, { item, para: corpo.para })) });
    }
    if (acao === 'datas') {
      return res.status(200).json({ ok: true, acao,
        ...(await trocarDatas(sql, quem, { item, prazo: corpo.prazo, veiculacao: corpo.veiculacao })) });
    }
    if (acao === 'prazo' || acao === 'veiculacao') {
      return res.status(200).json({ ok: true, acao,
        ...(await trocarData(sql, quem, { item, campo: acao, data: corpo.data })) });
    }
    if (acao === 'responsaveis') {
      return res.status(200).json({ ok: true, acao,
        ...(await trocarResponsaveis(sql, quem, { item, pessoas: corpo.pessoas })) });
    }
    if (acao === 'comentario') {
      return res.status(200).json({ ok: true, acao, ...(await comentar(sql, quem, { item, texto: corpo.texto })) });
    }
    if (acao === 'comentario_editar') {
      return res.status(200).json({ ok: true, acao,
        ...(await editarComentario(sql, quem, { item, update: corpo.update, texto: corpo.texto })) });
    }
    if (acao === 'comentario_apagar') {
      return res.status(200).json({ ok: true, acao,
        ...(await apagarComentario(sql, quem, { item, update: corpo.update })) });
    }
    // Ler o arquivo e de todo mundo: quem arquivou por engano precisa achar a
    // peca sem depender de outra pessoa estar por perto.
    if (acao === 'arquivadas') {
      return res.status(200).json({ ok: true, acao, ...(await listarArquivadas(sql)) });
    }
    // Apagar e trazer de volta sao de todo mundo do time.
    //
    // Eram de quem administra por medo de estrago, mas a conta nao fechava: quem
    // cria a peca e quem descobre que ela nasceu errada, e ficar esperando um
    // administrador para limpar a propria bagunca e pior que o risco. Alem
    // disso, apagar aqui NAO destroi nada — marca removido_em e manda o item
    // para a lixeira do Monday, e 'restaurar' desfaz. Justamente por isso o
    // desfazer tambem abriu: deixar a acao destrutiva aberta e o conserto
    // trancado seria o pior dos dois mundos.
    //
    // Mover entre quadros continua de quem administra: nao e limpeza, e mudar
    // em que operacao a peca vive, e mexe na fila de outras pessoas.
    if (acao === 'remover' || acao === 'restaurar' || acao === 'mover_board') {
      if (acao === 'mover_board' && !(quem.tipo === 'servico' || quem.pessoa?.admin)) {
        return res.status(403).json({ error: 'Só quem administra move peças entre boards.' });
      }
      if (acao === 'remover') {
        return res.status(200).json({ ok: true, acao,
          ...(await removerConteudo(sql, quem, { item, motivo: corpo.motivo })) });
      }
      if (acao === 'restaurar') {
        return res.status(200).json({ ok: true, acao, ...(await restaurarConteudo(sql, quem, { item })) });
      }
      return res.status(200).json({ ok: true, acao,
        ...(await moverBoard(sql, quem, { item, destino: corpo.destino })) });
    }
    if (acao === 'material_bruto') {
      return res.status(200).json({ ok: true, acao,
        ...(await guardarMaterialBruto(sql, quem, { item, link: corpo.link })) });
    }
    if (acao === 'briefing') {
      return res.status(200).json({ ok: true, acao,
        ...(await guardarBriefing(sql, quem, { item, texto: corpo.texto, apagar: corpo.apagar === true })) });
    }
    if (acao === 'titulo') {
      return res.status(200).json({ ok: true, acao,
        ...(await trocarTitulo(sql, quem, { item, titulo: corpo.titulo })) });
    }
    // Objetivo da peça (Atração, Educação ou Conversão): server/conteudo-objetivo.js.
    if (acao === 'objetivo') {
      try {
        await garantirMigracoesIrecity(sql);
        return res.status(200).json({ ok: true, acao, ...(await trocarObjetivo(sql, quem, { item, objetivo: corpo.objetivo })) });
      } catch (erro) { return falhaDeRegra(res, 'conteudo.objetivo', erro); }
    }
    if (ESCOLHAS[acao]) {
      return res.status(200).json({ ok: true, acao,
        ...(await trocarEscolha(sql, quem, { item, campo: acao, para: corpo.para })) });
    }
    if (acao === 'grupo') {
      if (!corpo.grupo_id) return res.status(400).json({ error: 'Informe o grupo de destino.' });
      return res.status(200).json({ ok: true, acao,
        ...(await moverGrupo(sql, quem, { item, grupo_id: corpo.grupo_id })) });
    }
    if (acao === 'subitem') {
      return res.status(200).json({ ok: true, acao, ...(await mexerNoSubitem(sql, quem, corpo)) });
    }
    if (acao === 'criar') {
      const criado = await criarConteudo(sql, quem, corpo);
      // O objetivo escolhido no cadastro vai depois de criar: sem a migração, a peça nasce do mesmo
      // jeito e a resposta avisa que o objetivo ficou de fora.
      let aviso_objetivo;
      if (corpo.objetivo && criado?.conteudo_id) {
        try { await garantirMigracoesIrecity(sql); await trocarObjetivo(sql, quem, { item: `vybe:${criado.conteudo_id}`, objetivo: corpo.objetivo }); }
        catch (erro) {
          // Regra (objetivo inválido, parte ainda sendo ligada) vem com status e frase própria; erro do banco fica no log.
          if (erro?.status) aviso_objetivo = erro.message;
          else { console.error('[api/conteudo] criar: objetivo', erro?.stack || erro?.message || erro); aviso_objetivo = 'O objetivo não foi gravado agora. Escolha de novo na peça.'; }
        }
      }
      return res.status(200).json({ ok: true, acao, ...criado, ...(aviso_objetivo ? { aviso_objetivo } : {}) });
    }
    return res.status(400).json({ error: `Ação desconhecida: ${acao}` });
  } catch (erro) {
    // A regra deste arquivo (new Error('...') sem status) volta 400 com a frase; erro do banco vira 500 genérico com o log.
    return falhaDeRegra(res, `conteudo.${acao || 'post'}`, erro);
  }
}

// ── subitens da solicitação ──────────────────────────────────────────────────
//
// Tarefas de dentro de uma demanda. Eram só de leitura: dava para ver a lista e
// não para mexer nela, então marcar uma como feita ainda obrigava a abrir o
// Monday — que é justamente o que estamos deixando de fazer.
//
// Grava no nosso banco primeiro e replica no board de subitens. O id do Monday
// só existe depois de criar lá, então a criação liga os dois em seguida.

const BOARD_SUBITENS_ID = 8385841526;
const COL_SUBITEM_STATUS = 'color_mm2ww3xs';

export async function mexerNoSubitem(sql, quem, corpo) {
  const { operacao } = corpo;
  if (operacao === 'criar') return criarSubitem(sql, quem, corpo);

  const linhas = await sql`SELECT s.id, s.monday_item_id, s.titulo, s.status_chave, s.pai_id,
      c.monday_item_id AS pai_monday
    FROM vybe_subitens s JOIN vybe_conteudos c ON c.id = s.pai_id
   WHERE s.monday_item_id = ${String(corpo.subitem || '')}
      OR s.id = ${referenciaSubitemLocal(corpo.subitem)}
      OR s.id::text = ${String(corpo.subitem || '')}`;
  if (!linhas.length) throw new Error('Tarefa não encontrada.');
  const s = linhas[0];

  if (operacao === 'status') {
    const st = (await sql`SELECT chave, rotulo, monday_index FROM vybe_status
      WHERE chave=${String(corpo.para || '')} AND board_id=${BOARD_DEMANDAS_ID}`)[0];
    if (!st) throw new Error(`Status "${corpo.para}" não existe nas solicitações.`);
    if (s.status_chave === st.chave) return { subitem_id: s.id, replica_monday: 'sem mudança' };
    await sql`UPDATE vybe_subitens SET status_chave=${st.chave}, atualizado_em=NOW() WHERE id=${s.id}`;
    await registrarEvento(sql, s.pai_id, {
      tipo: 'subitem_status', de: s.status_chave, para: st.chave,
      autorId: await pessoaDaSessao(sql, quem), texto: s.titulo,
    });
    return { subitem_id: s.id, de: s.status_chave, para: st.chave, rotulo: st.rotulo,
      replica_monday: await replicarSubitem(sql, s.id, s.monday_item_id,
        { [COL_SUBITEM_STATUS]: { index: Number(st.monday_index) } }) };
  }

  if (operacao === 'titulo') {
    const novo = String(corpo.titulo || '').trim();
    if (!novo) throw new Error('O nome da tarefa não pode ficar vazio.');
    if (novo.length > 255) throw new Error('Nome muito longo.');
    if (novo === s.titulo) return { subitem_id: s.id, replica_monday: 'sem mudança' };
    await sql`UPDATE vybe_subitens SET titulo=${novo}, atualizado_em=NOW() WHERE id=${s.id}`;
    return { subitem_id: s.id, de: s.titulo, para: novo,
      replica_monday: await replicarSubitem(sql, s.id, s.monday_item_id, { name: novo }) };
  }

  if (operacao === 'remover') {
    await registrarEvento(sql, s.pai_id, {
      tipo: 'subitem_removido', de: s.titulo, autorId: await pessoaDaSessao(sql, quem),
    });
    const replica = 'desativada';
    await sql`DELETE FROM vybe_subitens WHERE id=${s.id}`;
    return { subitem_id: s.id, removida: s.titulo, replica_monday: replica };
  }

  // Prazo e responsáveis próprios: a subdemanda é trabalho de alguém, num dia.
  // Sem os dois ela só servia de lembrete dentro da demanda-mãe.
  if (operacao === 'prazo') {
    const iso = String(corpo.data || '').slice(0, 10);
    if (iso && !/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Prazo inválido; use AAAA-MM-DD.');
    await sql`UPDATE vybe_subitens SET prazo=${iso || null}, atualizado_em=NOW() WHERE id=${s.id}`;
    await registrarEvento(sql, s.pai_id, {
      tipo: 'subitem_prazo', para: iso || null, autorId: await pessoaDaSessao(sql, quem), texto: s.titulo,
    });
    return { subitem_id: s.id, prazo: iso || null, replica_monday: 'desativada' };
  }

  if (operacao === 'responsaveis') {
    const pedidos = Array.isArray(corpo.pessoas) ? corpo.pessoas.map(String) : [];
    const pessoas = pedidos.length
      ? await sql`SELECT id, monday_user_id, nome FROM vybe_pessoas
           WHERE monday_user_id = ANY(${pedidos}) OR id::text = ANY(${pedidos})`
      : [];
    if (pedidos.length && pessoas.length !== new Set(pedidos).size) {
      throw new Error('Alguém da lista não está no cadastro de pessoas.');
    }
    // A ordem é a do clique, não a do banco: é ela que decide quem aparece
    // primeiro na bolinha da linha.
    const naOrdem = [...new Set(pedidos)].map((pedido) => pessoas.find(
      (p) => String(p.monday_user_id) === pedido || String(p.id) === pedido)).filter(Boolean);
    // Troca inteira numa transação: meia lista gravada é pior que nenhuma.
    await sql.transaction([
      sql`DELETE FROM vybe_subitem_responsaveis WHERE subitem_id=${s.id}`,
      ...naOrdem.map((p, ordem) => sql`INSERT INTO vybe_subitem_responsaveis (subitem_id, pessoa_id, ordem)
        VALUES (${s.id}, ${p.id}, ${ordem})`),
      sql`UPDATE vybe_subitens SET atualizado_em=NOW() WHERE id=${s.id}`,
    ]);
    await registrarEvento(sql, s.pai_id, {
      tipo: 'subitem_responsaveis', para: naOrdem.map((p) => p.nome).join(', ') || null,
      autorId: await pessoaDaSessao(sql, quem), texto: s.titulo,
    });
    return { subitem_id: s.id, responsaveis: naOrdem.map((p) => p.nome).join(', '), replica_monday: 'desativada' };
  }

  throw new Error(`Operação desconhecida na tarefa: ${operacao}`);
}

async function criarSubitem(sql, quem, { item, titulo, status = 'nova_demanda' }) {
  const nome = String(titulo || '').trim();
  if (!nome) throw new Error('Informe o nome da tarefa.');

  const pai = (await sql`SELECT id, board_id, monday_item_id, titulo FROM vybe_conteudos
    WHERE (monday_item_id = ${String(item || '')} OR id = ${referenciaLocal(item)})`)[0];
  if (!pai) throw new Error('Solicitação não encontrada.');
  // Subitem é coisa do board de Demandas. Em Produção não existe onde pendurar.
  if (Number(pai.board_id) !== BOARD_DEMANDAS_ID) {
    throw new Error('Tarefas só existem dentro de uma solicitação de demanda.');
  }
  const st = (await sql`SELECT chave, monday_index FROM vybe_status
    WHERE chave=${String(status)} AND board_id=${BOARD_DEMANDAS_ID}`)[0];

  const ordem = Number((await sql`SELECT COALESCE(MAX(ordem), -1) + 1 AS n
    FROM vybe_subitens WHERE pai_id=${pai.id}`)[0].n);
  const novo = (await sql`INSERT INTO vybe_subitens (pai_id, titulo, status_chave, ordem)
    VALUES (${pai.id}, ${nome}, ${st?.chave || null}, ${ordem}) RETURNING id`)[0];
  await registrarEvento(sql, pai.id, {
    tipo: 'subitem_criado', para: nome, autorId: await pessoaDaSessao(sql, quem),
  });

  const replica = 'desativada';
  const mondayId = null;
  return { subitem_id: novo.id, item_id: mondayId || `vybe-subitem:${novo.id}`, titulo: nome,
    monday_item_id: mondayId, replica_monday: replica };
}

async function replicarSubitem(sql, subitemId, mondayId, valores) {
  return replicar(sql, 'alterar_subitem', `subitem:${subitemId}`,
    `mutation($board: ID!, $item: ID!, $values: JSON!) {
       change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id } }`,
    { board: String(BOARD_SUBITENS_ID), item: mondayId ? String(mondayId) : `vybe-subitem:${subitemId}`,
      values: JSON.stringify(valores) });
}
