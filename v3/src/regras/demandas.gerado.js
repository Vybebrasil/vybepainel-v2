// GERADO por v3/gerar-regras.mjs a partir de vybe-demandas.js, vybe-config.js e vybe-core.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
const CLIENTES_ALIAS = {
  // Variações legadas confirmadas por Paulo em 07/10/2026. Correspondências
  // explícitas: não agrupar automaticamente clientes por semelhança de nome.
  'restaurante brussolo':   'Brussolo Ristorante',
  'brussolo':               'Brussolo Ristorante',
  'brussolo ristorante':    'Brussolo Ristorante',
  'blindagem':              'Blindagem Monitoramento',
  'blindagem monitoramento':'Blindagem Monitoramento',
  'facilite':               'Facilite Aprender',
  'facilita assessoria':    'Facilite Aprender',
  'comunidade entre mães facilite': 'Facilite Aprender',
  'facilite aprender':      'Facilite Aprender',
  'ace':                    'Ace - Associação Comercial',
  'academia lions top':     'Academia Lions',
  'corrida dogrun':         'Dogrun',
  'diacenter':              'DiaCenter',
  'eskinão':               'Eskinao',
  'experimente papelaria':  'Experimente Papelaria',
  'experimente':             'Experimente Papelaria',
  // Paulo em 03/09/2026: nao existe "Gonzalez Advocacia". O cliente e Gonzalez
  // Gastronomia, e o time o chama de Gonzalez. O apelido estava ao contrario —
  // renomeava o cliente de verdade para um que nao existe, e as pecas escritas
  // com o nome errado ficavam numa ficha separada, como se fossem outra conta.
  'gonzalez advocacia':     'Gonzalez',
  // A tabela tambem padroniza a grafia: sem esta linha, uma peca escrita
  // "GONZALEZ" viraria uma terceira ficha, do mesmo jeito que a errada virou a
  // segunda.
  'gonzalez':               'Gonzalez',
  // Paulo em 04/09/2026: "Voa Sportswear" e a VOA, escrita de outro jeito. Duas
  // fichas para o mesmo cliente e o mesmo caso do Gonzalez — o trabalho fica
  // dividido em dois nomes e nenhuma das duas contas fecha.
  'voa sportswear':         'VOA',
  'voa':                    'VOA',
  'gonzalez gastronomia':   'Gonzalez',
  'hellen rocha':           'Hellen',
  'igor lopes':             'Igor R. Lopes',
  'menina dos óculos':      'Menina dos Oculos',
  'vöa':                    'VOA',
  'vöa sportswear':          'VOA',
  'debull':                 'De Bull',
  'irecemodas':             'Irece Modas',
  'irece modas':            'Irece Modas',
  'larissa fernanda':       'Larissa Fernanda',
  'daiana miron':           'Daiana Miron',
  'conectásim':             'ConectaSim',
  'conectasim':             'ConectaSim',
  'copirecê':               'Copirecê',
  'serra grande':           'Serra Grande Bebidas',
  'feijão panela de ouro':  'Feijão Panela de Ouro',
};

// Normaliza o nome do cliente para evitar duplicatas entre os boards
// Carteiras informadas por Paulo em 07/10/2026; Alpha1 e Mangaba AI saíram em 16/11/2026 (não são mais clientes). Não substituem executores
// das atividades nem as permissões; VOA tem Ewerton somente no site.
const CARTEIRAS_CLIENTES = Object.freeze({
  vinicius: ['VOA', 'Brussolo Ristorante', 'Academia Lions',
    'ConectaSim', 'Copirecê', 'DiaCenter', 'DiaLab', 'Serra Grande Bebidas'],
  ewerton: ['Gonzalez', 'Antonov', 'Hellen', 'Experimente Papelaria', 'Hebravet', 'Escola Viva']
});
// Como o Paulo chama cada carteira nos filtros da agenda (04/11/2026):
// Viniceta é o Vinícius, Galeguinho é o Ewerton. Só o rótulo do botão muda;
// quem pertence a quem continua sendo carteiraDoCliente quem decide.
const CARTEIRAS_DA_AGENDA = Object.freeze([
  { id: 'vinicius', apelido: 'Viniceta', dono: 'Vinícius' },
  { id: 'ewerton', apelido: 'Galeguinho', dono: 'Ewerton' },
]);

function normalizarCliente(nome) {
  if (!nome) return nome;
  const key = nome.trim().toLowerCase();
  return CLIENTES_ALIAS[key] || nome.trim();
}
export function criarDemandas() {
  let CADASTRO_CLIENTES = [], EU = null, visaoRapidaDemandas = 'todas';
  const META = { today_iso: '' };
  const pessoaLogada = () => EU, pessoaPeloNome = () => null;
function carteiraDoCliente(nome) {
  const chave = valor => normalizarCliente(String(valor || '')).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = chave(nome);
  // Só o nome canônico exato participa: aproximações não podem transferir carteira.
  const cadastro = typeof CADASTRO_CLIENTES === 'undefined' ? null : CADASTRO_CLIENTES.find(c => chave(c.nome) === key);
  const definido = String(cadastro?.responsavel || '').trim();
  if (definido === 'Sem responsável geral') return '';
  if (definido === 'Vinícius') return 'vinicius';
  if (definido === 'Ewerton') return 'ewerton';
  // Valores legados são preservados; a divisão aprovada vale até edição explícita.
  const carteira = Object.keys(CARTEIRAS_CLIENTES).find(id => CARTEIRAS_CLIENTES[id].some(n => chave(n) === key));
  return carteira || '';
}
const VISOES_DEMANDAS = { abertas:'Em aberto', minha:'Minha fila', atrasadas:'Atrasadas', sem:'Sem responsável', semana:'Vencem na semana', concluidas:'Concluídas', todas:'Todas' };
function pertenceVisaoDemanda(d, visao = visaoRapidaDemandas) {
  const concluida = DEMANDA_CONCLUIDA.includes(d.status);
  if (visao === 'concluidas') return concluida;
  if (visao === 'todas') return true;
  if (concluida) return false;
  if (visao === 'atrasadas') return demandaAtrasada(d);
  // Vencem na semana (Direção 3): em aberto, com prazo de hoje até daqui a seis dias.
  if (visao === 'semana') { const hoje = META.today_iso || ''; if (!hoje || !d.prazo_iso) return false; const fim = new Date(hoje + 'T12:00:00Z'); fim.setUTCDate(fim.getUTCDate() + 6); return d.prazo_iso >= hoje && d.prazo_iso <= fim.toISOString().slice(0, 10); }
  const ids = (d.responsavel_ids?.length ? d.responsavel_ids : [d.responsavel_id]).filter(Boolean).map(String);
  if (visao === 'sem') return !ids.length;
  if (visao === 'minha') {
    const eu = typeof pessoaLogada === 'function' ? pessoaLogada() : null;
    const pessoa = typeof pessoaPeloNome === 'function' ? pessoaPeloNome(eu?.nome || '') : null;
    return Boolean(eu && ids.includes(String(pessoa?.id || eu.id)));
  }
  return true;
}
const DEMANDA_CONCLUIDA = ['Feito', 'Aprovado', 'Concluído', 'Concluido', 'Finalizado'];
function demandaAtrasada(d) {
  const hoje = META.today_iso || '';
  return Boolean(d.prazo_iso && hoje && d.prazo_iso < hoje && !DEMANDA_CONCLUIDA.includes(d.status));
}
function pv2dSomarDias(iso, n) { const x = new Date(`${iso}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function pv2dUrgencia(d, hoje) {
  if (DEMANDA_CONCLUIDA.includes(d.status)) return 4;
  if (!d.prazo_iso) return 3;
  if (!hoje || d.prazo_iso <= hoje) return 0;
  return d.prazo_iso <= pv2dSomarDias(hoje, 6) ? 1 : 2;
}
  return { carteiraDoCliente, pertenceVisaoDemanda, demandaAtrasada, pv2dUrgencia, DEMANDA_CONCLUIDA, VISOES_DEMANDAS,
    preparar(hoje, eu, cadastro) { META.today_iso = hoje; EU = eu || null; CADASTRO_CLIENTES = cadastro || []; } };
}
export { CARTEIRAS_CLIENTES, normalizarCliente };
