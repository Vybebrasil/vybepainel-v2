import { QUARTOS } from '../server/escritorio-quartos.js';
import { demoWhatsapp } from './fixtures-whatsapp.mjs';
import { financeiroDemo } from './fixtures-financeiro.mjs';
import { midiaDemo } from './fixtures-midia.mjs';
// Exclusivo do servidor local. Nenhuma consulta ou gravação externa.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const calculosDePessoas = createRequire(import.meta.url)('../shared/pessoas-calculos.js');
import { salasDoEscritorio } from '../server/escritorio-mapa.js';
import { vitrineDaSemana } from '../server/escritorio-economia.js';
import { MARCOS, criterioDoMarco, tituloDe } from '../server/escritorio-marcos.js';
import { ATIVIDADES_DO_RANKING, periodoTrabalho, somarDias, diaBahia, inicioDaSemana } from '../server/escritorio-pontos.js';
import { raridadesDoCatalogo } from './escritorio-raridades.mjs';
import { documentoHtml } from '../server/planejamento-documento.js';
// Loja de demonstração: as mesmas faixas da migração da fase 2, estoque cheio,
// vitrine sorteada pela semana corrente; os marcos só ilustram a ficha.
const RARIDADES_DEMO=[{chave:'comum',nome:'Comum',ordem:1,preco:40,estoque:null,vitrine:0},{chave:'incomum',nome:'Incomum',ordem:2,preco:120,estoque:null,vitrine:0},
  {chave:'raro',nome:'Raro',ordem:3,preco:300,estoque:10,vitrine:0},{chave:'epico',nome:'Épico',ordem:4,preco:900,estoque:3,vitrine:6},{chave:'lendario',nome:'Lendário',ordem:5,preco:2500,estoque:1,vitrine:2}];
const MOVEIS_DE_MARCO_DEMO={duzentas:'trophy_ltd23_goldmonsterplant',quinhentas:'se_trophyS',maratona:'legotrophy',semfuro:'trophy_ltd23_silvermonsterplant',nivel20:'se_trophyG',meta4:'school_consolegold'};
function lojaDemo(){
  const semana=inicioDaSemana(diaBahia());
  const itens=Object.entries(raridadesDoCatalogo()).map(([classe,raridade])=>{const f=RARIDADES_DEMO.find(r=>r.chave===raridade);
    return {classe,raridade,preco:f.preco,restante:f.estoque,marco:Object.keys(MOVEIS_DE_MARCO_DEMO).find(k=>MOVEIS_DE_MARCO_DEMO[k]===classe)||null};});
  return {semana,raridades:RARIDADES_DEMO,itens,vitrine:vitrineDaSemana({semana,raridades:RARIDADES_DEMO,itens})};
}
// Conquistas no formato do servidor (níveis Bronze a Diamante, conferirMarcos):
// a ficha e a janela de Conquistas só abrem com os degraus.
const NIVEIS_DEMO=['','Bronze','Prata','Ouro','Diamante'],TROFEUS_DEMO=Object.values(MOVEIS_DE_MARCO_DEMO);
const marcosDemo=()=>MARCOS.map((m,k)=>{const especial=['implementacoes','motions'].includes(m.id),metas=m.id==='implementacoes'?[5,20,60,150]:m.id==='motions'?[10,40,120,300]:[10,50,200,1000].map(x=>x*(k%3+1)),valor=[35,120,8,460,0,64][k%6],em=new Date(Date.now()-3*864e5).toISOString();
  const degraus=metas.map((meta,i)=>({nivel:i+1,meta,classe:TROFEUS_DEMO[(k+i)%TROFEUS_DEMO.length],nome:NIVEIS_DEMO[i+1],ok:valor>=meta,em:valor>=meta?em:null,titulo:tituloDe(m.id,i+1),moedas:especial?[10,20,40,100][i]:20*(i+1),pontos:especial?[25,50,100,200][i]:40*(i+1)}));
  const nivel=degraus.filter(d=>d.ok).length,proximo=degraus[nivel]||null;
  return {id:m.id,nome:m.nome,criterio:criterioDoMarco(m.id),nivel,nomeNivel:NIVEIS_DEMO[nivel]||'',social:false,valor,unidade:m.unidade,proximo:proximo?{nivel:proximo.nivel,nome:proximo.nome,meta:proximo.meta,classe:proximo.classe}:null,degraus,ok:nivel>0,em:nivel?em:null,dica:proximo?`${proximo.meta} ${m.unidade}`:'Nível máximo',moveis:[(proximo||degraus.at(-1)).classe]};});
import { GRUPOS_PADRAO, CORES_DE_GRUPO } from '../server/grupos.js';
import { SECOES_CADASTRO, CAMPOS_CADASTRO, separarCampos, estadoNoEcossistema, limparRegraDoFeed } from '../server/clientes-cadastro.js';
// Cadastro de clientes fictício, em estados diferentes (completo, pela metade, só o nome), para a ficha e o
// Ecossistema aparecerem como na operação. Fica em memória: reiniciar a prévia volta ao começo.
const CLIENTES_DEMO=['Academia Lions','Alpha1','Antonov','Brussolo Ristorante','ConectaSim','Copirecê','DiaCenter','DiaLab','Gonzalez','Hebravet','Hellen','Mangaba AI','Serra Grande Bebidas','VOA','Experimente Papelaria']
  .map((nome,i)=>({id:i+1,nome,ativo:true,status:'Ativo',responsavel:i%2?'Ewerton':'Vinícius',heads:'Operador de teste',heads_ids:[1],
    segmento:['Academia','Solução empresarial','Academia','Restaurante','Provedor de internet'][i%5],plano:i%3?'Plus':'',
    cnpj:i%4===0?'12.345.678/0001-'+String(10+i).padStart(2,'0'):'',endereco:i%2?'':'Rua São Francisco, '+(100+i)+', Centro',email:'',telefone:'',valor:null,
    cadastro:i===0?{razao_social:'Lions Top Academia LTDA',cidade:'Irecê',uf:'BA',contato_nome:'Carla (fictícia)',contato_cargo:'Sócia',contato_whatsapp:'(74) 99999-0001',
      tipo_contrato:'Mensal recorrente',contrato_inicio:'2026-02-01',instagram:'@academialions',bio_instagram:'🏋️ A academia mais completa de Irecê\nMusculação · Funcional · Lutas\n📍 Rua São Francisco, 100',site:'academialions.com.br',grupo_whatsapp:'Lions x Vybe',escopo:'12 posts e 8 stories por mês, 2 reels, tráfego no Instagram.'}
      :i%3===0?{cidade:'Irecê',uf:'BA',instagram:'@cliente'+i}:{}}));
// O que a lista de Clientes lê além do cadastro: reuniões, NPS e o estado do painel, um caso de cada (sem data, há mais
// de 30 dias, detrator, "Dasatualizado" com A como no cadastro real).
{const dd=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
  CLIENTES_DEMO.forEach((c,i)=>Object.assign(c,{proxima_reuniao:i%4===1?null:dd(2+i),ultima_reuniao:i%5===2?null:dd(-(i%3===0?45:8)-i),nps:i%4===0?9:i%4===2?5:null,dashboard:i%3===0?'Atualizado':i%3===1?'Dasatualizado':'',tem_logo:false,nao_e_cliente:false,atas:i%5===2?0:2}));}
const ACESSOS_DEMO=[{id:'a1',nome:'Dados & Acessos - Academia Lions',cliente_id:1,cliente:'Academia Lions',grupo:'',drive:'https://drive.google.com/drive/folders/demo-lions',link:'',manus:false,documento:true,atualizado_em:new Date().toISOString()}];
function clientesDemo(req,res,url,body,reply){
  const regs=url.searchParams.get('registros');
  if(regs)return reply(200,{ok:true,registros:regs==='1'?[{id:1,tipo:'regra_de_marca',titulo:'Sem fundo preto nas peças',status:'aprovado',resumo:'A cliente pediu fundos claros em todas as artes de novembro.',
    decisoes:'Nunca usar fundo preto. Laranja só em destaque.',proximos:'Danilo ajusta os modelos até sexta.',conteudo:null,origem:'Claude.ai · gestao',drive_id:'demo',drive_erro:null,criado_em:new Date().toISOString()},
    {id:2,tipo:'conteudo',titulo:'Legenda do post de promoção',status:'enviado_ao_cliente',resumo:'Legenda aprovada pelo chat e enviada para aprovação.',decisoes:null,proximos:null,
    conteudo:'Bora treinar? 💪 Matrícula com 20% em novembro.',origem:'Claude.ai · segunda',drive_id:null,drive_erro:'Drive 503',criado_em:new Date(Date.now()-864e5).toISOString()}]:[]});
  const eco=url.searchParams.get('ecossistema');
  if(eco){const c=CLIENTES_DEMO.find(x=>String(x.id)===eco);if(!c)return reply(404,{error:'Cliente não encontrado.'});
    const a=ACESSOS_DEMO.find(x=>x.cliente_id===c.id)||null;
    const financas=c.cnpj?{estado:'lido',ligacao:{financas_id:'f'+c.id,financas_nome:c.nome+' (Finanças)',vybe_id:String(c.id),vybe_nome:c.nome,por:'cnpj'}}:{estado:'lido',ligacao:null};
    return reply(200,{ok:true,cliente:{id:String(c.id),nome:c.nome},sistemas:estadoNoEcossistema({cliente:c,acesso:a,financas,hubUrl:'https://hub.example.test'})});}
  if(req.method==='POST'){let d={};try{d=JSON.parse(String(body||'{}'));}catch{return reply(400,{error:'JSON inválido.'});}
    try{
      if(d.acao==='criar'){const nome=String(d.nome||'').trim();if(!nome)return reply(400,{error:'Informe o nome do cliente.'});
        const ja=CLIENTES_DEMO.find(x=>x.nome.toLowerCase()===nome.toLowerCase());
        const c=ja||{id:CLIENTES_DEMO.length+1,nome,ativo:true,status:'Ativo',heads:'',heads_ids:[],cadastro:{}};if(!ja)CLIENTES_DEMO.push(c);
        if(d.campos)aplicarDemo(c,d.campos);return reply(200,{ok:true,cliente:{id:c.id,nome:c.nome,ativo:true},...(ja?{ja_existia:true}:{})});}
      if(d.acao==='cadastro'){const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.id));if(!c)return reply(404,{error:'Cliente não encontrado.'});
        aplicarDemo(c,d.campos);return reply(200,{ok:true,cliente:{id:c.id,nome:c.nome}});}
      // A regra do feed (Produção › Feed): grava só na memória do demo, pela mesma validação do servidor.
      if(d.acao==='feed_regra'){const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.id));if(!c)return reply(404,{error:'Cliente não encontrado.'});
        const feed=d.regra==null?null:limparRegraDoFeed(d.regra);c.cadastro={...(c.cadastro||{})};if(feed)c.cadastro.feed=feed;else delete c.cadastro.feed;
        return reply(200,{ok:true,cliente:{id:c.id,nome:c.nome},feed});}
      // O ciclo ativo/inativo só na memória do demo; 'ignorar' é desativar e 'reconhecer' é reativar, como no servidor (23/11/2026).
      if(['ignorar','reconhecer','desativar','reativar','ativar'].includes(d.acao)){const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.id));if(!c)return reply(404,{error:'Cliente não encontrado.'});
        const volta=!['desativar','ignorar'].includes(d.acao);c.ativo=volta;c.status=volta?'Ativo':'Inativo';if(d.acao==='reconhecer')c.nao_e_cliente=false;
        return reply(200,{ok:true,cliente:{id:c.id,nome:c.nome,ativo:c.ativo}});}
    }catch(e){return reply(e.status||400,{error:e.message});}
    // A edição na linha, o segmento e as etiquetas: só na memória do demo, com o COALESCE do servidor (vazio grava vazio).
    if(d.acao==='ficha'){const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.id));if(!c||!d.campos)return reply(c?400:404,{error:c?'Informe o cliente e os campos.':'Cliente não encontrado.'});
      for(const k of ['plano','segmento','dashboard','proxima_reuniao','ultima_reuniao','nps'])if(d.campos[k]!=null)c[k]=d.campos[k];return reply(200,{ok:true,cliente:{id:c.id,nome:c.nome}});}
    if(d.acao==='segmento-renomear'||d.acao==='segmento-apagar'){const de=String(d.de||'').toLowerCase(),alvo=CLIENTES_DEMO.filter(x=>String(x.segmento||'').toLowerCase()===de);
      for(const c of alvo)c.segmento=d.acao==='segmento-apagar'?null:String(d.para||'').trim();return reply(200,{ok:true,clientes:alvo.length});}
    if(d.acao==='atas')return reply(200,{ok:true,atas:[],eventos:[]});
    return reply(200,{ok:true});}
  return reply(200,{ok:true,clientes:CLIENTES_DEMO,pessoas:[pessoa],acessos:ACESSOS_DEMO,cadastro_def:{secoes:SECOES_CADASTRO,campos:CAMPOS_CADASTRO}});
}
function aplicarDemo(c,campos){const {colunas,extras}=separarCampos(campos);Object.assign(c,colunas);
  for(const [k,v] of Object.entries(extras)){if(v)c.cadastro[k]=v;else delete c.cadastro[k];}}
const pessoa={id:1,nome:'Operador de teste',email:'operador@example.test',admin:true,...(process.env.DEMO_DONO==='1'?{dono:true}:{})}; // DEMO_DONO=1: ver as áreas só dos donos (Finanças)
// As Notas gravam na demonstração: são um caderno em memória, sem banco nem
// Monday atrás, e é a única forma de exercitar a tela local de ponta a ponta.
let NOTAS_DEMO=[{id:1,titulo:'17/09 · notas do dia',
  corpo:'# Prioridades\n[] Falar com o cliente do carrossel\n[x] Mandar o card para aprovação\n- lembrar do **prazo de ouro**\n\nTexto solto de exemplo.',
  item_ref:'',caderno:'Notas do dia',criado_em:new Date().toISOString(),atualizado_em:new Date().toISOString()},
  {id:2,titulo:'Copirecê · pendências',corpo:'[] cobrar impressos\n[x] mandar card do cardápio',item_ref:'',
   caderno:'Clientes',criado_em:new Date().toISOString(),atualizado_em:new Date(Date.now()-3600000).toISOString()}];
const cadernosDemo=()=>{const mapa=new Map();NOTAS_DEMO.forEach(n=>{const c=n.caderno||'Notas do dia';
  const atual=mapa.get(c)||{nome:c,notas:0,mexido_em:n.atualizado_em};atual.notas+=1;mapa.set(c,atual);});
  return [...mapa.values()];};
function notasDemo(req,url,body,reply){
  if(req.method==='GET'){
    const termo=String(url.searchParams.get('busca')||'').toLowerCase();
    return reply(200,{ok:true,cadernos:cadernosDemo(),
      notas:NOTAS_DEMO.filter(n=>!termo||`${n.titulo} ${n.corpo}`.toLowerCase().includes(termo))});
  }
  if(req.method==='POST'){
    let d;try{d=JSON.parse(body.toString());}catch{return reply(400,{error:'JSON inválido.'});}
    const agora=new Date().toISOString();
    if(d.acao==='caderno_renomear'){
      NOTAS_DEMO=NOTAS_DEMO.map(n=>(n.caderno||'Notas do dia')===d.de?{...n,caderno:String(d.para)}:n);
      return reply(200,{ok:true,de:d.de,para:d.para});
    }
    if(d.acao==='caderno_apagar'){
      NOTAS_DEMO=d.apagar_notas
        ? NOTAS_DEMO.filter(n=>(n.caderno||'Notas do dia')!==d.caderno)
        : NOTAS_DEMO.map(n=>(n.caderno||'Notas do dia')===d.caderno?{...n,caderno:String(d.mover||'Notas do dia')}:n);
      return reply(200,{ok:true,caderno:d.caderno});
    }
    const nota={id:Number(d.id)||Math.floor(Date.now()%100000),titulo:String(d.titulo||''),corpo:String(d.corpo||''),
      item_ref:d.item_ref||'',caderno:String(d.caderno||'Notas do dia'),criado_em:agora,atualizado_em:agora};
    NOTAS_DEMO=[nota,...NOTAS_DEMO.filter(n=>Number(n.id)!==Number(nota.id))];
    return reply(200,{ok:true,nota});
  }
  if(req.method==='DELETE'){
    const id=Number(url.searchParams.get('id')||0);
    NOTAS_DEMO=NOTAS_DEMO.filter(n=>Number(n.id)!==id);
    return reply(200,{ok:true,apagada:id});
  }
  return reply(405,{error:'Método não permitido.'});
}
export async function demoApi(req,res,url,body) {
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  const sessao=String(req.headers.cookie||'').includes('vybe_demo=1');
  if(url.pathname==='/api/sessao') {
    if(req.method==='GET' && url.searchParams.has('rostos')) return reply(200,{ok:true,rostos:[{id:1,nome:'Operador',iniciais:'OT',foto:null}]});
    if(req.method==='DELETE'){res.setHeader('Set-Cookie','vybe_demo=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');return reply(200,{ok:true});}
    if(req.method==='POST'){
      let data;try{data=JSON.parse(body.toString());}catch{return reply(400,{error:'JSON inválido.'});}
      if(data.senha!=='demo-local')return reply(401,{error:'Use a senha demo-local neste ambiente fictício.'});
      res.setHeader('Set-Cookie','vybe_demo=1; Path=/; HttpOnly; SameSite=Lax');return reply(200,{ok:true,pessoa});
    }
    return reply(sessao?200:401,sessao?{ok:true,pessoa}:{error:'Sem sessão.'});
  }
  // Convidado de demonstração: qualquer link abre e a entrada é fictícia (sem Worker).
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='convite'){
    const acao=url.searchParams.get('acao');
    const {BONECOS_CONVIDADO,ZONAS_DO_CONVIDADO}=await import('../server/escritorio-convite.js');
    if(acao==='abrir')return reply(200,{ok:true,anfitriao:{nome:'Operador de teste'},bonecos:BONECOS_CONVIDADO,expira:new Date(Date.now()+12*3600e3).toISOString()});
    if(acao==='sair'){res.setHeader('Set-Cookie','vybe_convidado=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');return reply(200,{ok:true});}
    if(acao!=='entrar' && acao!=='entrada')return reply(403,{error:'A demonstração não abre voz para convidados.'});
    if(acao==='entrada' && !/vybe_convidado=demo/.test(req.headers.cookie||''))return reply(401,{error:'Sem convite.'});
    const equipeDemo=['Operador de teste','Design demonstração'].map((nome,i)=>({id:String(i+1),nome,perfil:{roupa:['laranja','azul'][i],pele:'media',cabelo:'curto',sala:'convivencia',x:50,y:70,abertura:'2026-10-17',quarto_configurado:true}}));
    const salas=salasDoEscritorio(equipeDemo).map((s,i)=>i===0?{...s,pessoa_id:'1'}:s);
    let corpo={};try{corpo=JSON.parse(body?.toString()||'{}');}catch{}
    const nome=String(corpo.nome||'Convidado de teste').slice(0,40), b=Number(corpo.boneco)||0;
    const eu={id:'c-000000000000',nome,perfil:{figura:BONECOS_CONVIDADO[b]?.figura||BONECOS_CONVIDADO[0].figura,sala:'convivencia',x:50,y:70,abertura:'2026-10-17',quarto_configurado:true}};
    if(acao==='entrar')res.setHeader('Set-Cookie','vybe_convidado=demo; Path=/; HttpOnly; SameSite=Lax');
    return reply(200,{ok:true,demo:true,convidado:{id:eu.id,nome,anfitriao:{id:'1',nome:'Operador de teste'},salaAnfitriao:'sala-0',zonas:['sala-0','sala-0-andar-1',...ZONAS_DO_CONVIDADO],vozes:['sala-0','sala-0-andar-1'],expira:new Date(Date.now()+12*3600e3).toISOString()},
      quartos:QUARTOS,economia:{disponivel:false},eu:eu.id,admin:false,worker:null,token:null,equipe:[...equipeDemo,eu],salas,mapa:{editavel:false,camadas:{}}});
  }
  // O convidado de demonstração vê a arte do mapa, como no servidor de verdade.
  const artesDoConvidado=/vybe_convidado=demo/.test(req.headers.cookie||'') && url.pathname==='/api/painel' && url.searchParams.get('area')==='escritorio' && ['arte','boneco','imagem'].includes(url.searchParams.get('acao'));
  // A página do cliente abre sem sessão, como o link de verdade.
  const paginaDoCliente=url.pathname==='/api/painel'&&url.searchParams.get('area')==='planejamentos'&&url.searchParams.get('acao')==='previa-cliente';
  if(!sessao && !artesDoConvidado && !paginaDoCliente)return reply(401,{error:'Entre no ambiente de demonstração.'});
  if(url.pathname==='/api/conteudo' && req.method==='POST') {
    let data;try {data=JSON.parse(body.toString());}catch{return reply(400,{error:'JSON inválido.'});}
    if(data.acao==='clientes_opcoes')return reply(200,{ok:true,clientes:[
      {id:'1',nome:'Cliente demonstração',ativo:true,selecionado:true},
      {id:'2',nome:'Segundo cliente demonstração',ativo:true,selecionado:false}]});
  }
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='notas') return notasDemo(req,url,body,reply);
  // Arquivos das peças em lote (area=arquivos): metade das peças com arte (imagem ou frame de vídeo) desenhada aqui,
  // para o Feed e a mesa mostrarem a arte de verdade ao lado das que ainda não têm.
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='arquivos' && req.method==='GET' && sessao){
    const itens={};
    for(const id of String(url.searchParams.get('itens')||'').split(',').map((s)=>s.trim()).filter(Boolean).slice(0,300)){
      const n=[...id].reduce((s,c)=>s+c.charCodeAt(0),0); if(n%2) continue;
      const video=n%3===0, cor=['#1E4A9A','#11613A','#7A4A00','#6E56CF','#C2490C'][n%5];
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="${cor}"/><circle cx="200" cy="230" r="90" fill="#ffffff" opacity=".25"/><text x="200" y="420" font-family="Arial" font-size="26" fill="#fff" text-anchor="middle">${video?'frame do vídeo':'arte pronta'}</text></svg>`;
      itens[id]={total:1+(n%3),nome:video?'peca.mp4':'arte.png',extensao:video?'mp4':'png',thumb:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'#sz=160',abrir:null};
    }
    return reply(200,{ok:true,itens});
  }
  // Feed do Instagram fictício (server/instagram-feed.js na operação): 6 posts por perfil, com imagem desenhada aqui,
  // e um perfil "privado" para a tela mostrar o caso sem posts.
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='feed_instagram' && sessao){
    const cores=['#C2490C','#1E4A9A','#11613A','#6E56CF','#7A4A00','#1F1D1A'];
    // Só a foto do perfil (a logo do cliente nas telas, vybe-logo-cliente.js): a mesma bolinha desenhada do perfil.
    const avatar=String(url.searchParams.get('avatar')||'').trim().toLowerCase();
    if(avatar){
      if(!/^[a-z0-9._]{1,30}$/.test(avatar)||avatar==='cliente9')return reply(404,{error:'Sem foto do perfil.'});
      res.writeHead(200,{'Content-Type':'image/svg+xml'});
      return res.end(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='${cores[avatar.length%cores.length]}'/><text x='60' y='74' font-family='Arial' font-size='44' fill='#fff' text-anchor='middle'>${avatar.slice(0,2).toUpperCase()}</text></svg>`);
    }
    const perfis={};
    for(const u of String(url.searchParams.get('usuarios')||'').split(',').map((s)=>s.trim().toLowerCase()).filter(Boolean).slice(0,40)){
      if(u==='cliente9'){perfis[u]={usuario:u,erro:'Perfil privado ou sem posts públicos.'};continue;}
      const av=`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='${cores[u.length%cores.length]}'/><text x='60' y='74' font-family='Arial' font-size='44' fill='#fff' text-anchor='middle'>${u.slice(0,2).toUpperCase()}</text></svg>`;
      perfis[u]={usuario:u,nome:u.replace(/[._]/g,' '),foto:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(av),verificado:u.length%2===0,total_posts:40+u.length*9,seguidores:1200+u.length*137,
        // Como a API da Meta responde (docs/instagram-meta.md): bio, site e seguindo do próprio perfil.
        fonte:'meta',seguindo:180+u.length*7,bio:`Perfil oficial de ${u}\nAtendimento de seg a sáb · Irecê, BA\nPeça pelo link 👇`,site:`${u.replace(/[^a-z0-9]/g,'')}.com.br`,posts:Array.from({length:6},(_,i)=>{
        const d=new Date(Date.now()-(i*2+1)*86400000), cor=cores[(i+u.length)%cores.length];
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="${cor}"/><text x="200" y="260" font-family="Arial" font-size="34" fill="#fff" text-anchor="middle">@${u}</text><text x="200" y="310" font-family="Arial" font-size="22" fill="#fff" text-anchor="middle">post ${i+1}</text></svg>`;
        return {codigo:`demo${i}`,tipo:['foto','carrossel','video'][i%3],data:d.toISOString(),imagem:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),link:`https://www.instagram.com/${u}/`,fixado:false};
      })};
    }
    return reply(200,{ok:true,perfis});
  }
  // Os grupos de partida, os mesmos que a conferência do banco semeia.
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='grupos' && req.method==='GET')
    return reply(200,{ok:true,pronto:true,grupos:GRUPOS_PADRAO,cores:CORES_DE_GRUPO});
  // Conferência é leitura mesmo por POST; não libera as gravações da demo.
  if(req.method==='POST' && url.pathname==='/api/painel' && url.searchParams.get('area')==='escritorio' && url.searchParams.get('acao')==='construcao-conferir') {
    try {
      const { conferirEditorEscritorio } = await import('../server/escritorio-construcao.js');
      const entrada=JSON.parse(body.toString());
      const sql=()=>Promise.resolve([{preferencias:{sala_planta:'amplo'}}]);
      return reply(200,{ok:true,...await conferirEditorEscritorio(sql,{id:1,admin:true},salasDoEscritorio([{id:1,nome:'Paulo'}]),entrada)});
    } catch(e) { return reply(e.status || 400,{error:e.message}); }
  }
  // Cadastro de clientes fictício em memória (clientesDemo): grava só aqui, para o fluxo de cadastro dar para ser conferido.
  // Automações (v3, 11/12/2026): regras, registro, falhas e manutenção em memória, no contrato de areaAutomacoes.
  { const r=sessao&&automacoesDemo(req,url,body,reply); if(r)return r.fim; }
  // RH › Produtividade (v3, 11/12/2026): o motor de verdade (shared/pessoas-calculos.js) sobre fatos fictícios.
  { const r=sessao&&produtividadeDemo(req,url,body,reply); if(r)return r.fim; }
  // RH › Pedidos e calendário (v3, 11/12/2026): pedidos, prazos, aniversário e pesquisa em memória, com as contas do motor.
  { const r=sessao&&rhDemo(req,url,body,reply); if(r)return r.fim; }
  // RH › Recrutamento (v3, 11/12/2026): vagas, candidatos e etapas em memória, com as contas do motor.
  { const r=sessao&&recrutamentoDemo(req,url,body,reply); if(r)return r.fim; }
  // RH › Documentos (v3, 11/12/2026): documentos do time em memória, com a situação pelo motor.
  { const r=sessao&&documentosDemo(req,url,body,reply); if(r)return r.fim; }
  // Equipe online (v3, 11/12/2026): recados guardados em memória (resumo, conversa, enviar, marcar como lido).
  { const r=sessao&&recadosDemo(req,url,body,reply); if(r)return r.fim; }
  // Academy (v3, 11/12/2026): trilhas, aulas, atribuições e progresso em memória, com o progresso pelo motor.
  { const r=sessao&&academyDemo(req,url,body,reply); if(r)return r.fim; }
  // Loja (v3, 11/12/2026): a economia em memória, para comprar e vender de verdade na demo.
  { const r=sessao&&lojaDemoV3(req,url,body,reply); if(r)return r.fim; }
  // Minha sala (v3, 11/12/2026): a cor e o foco da sala, em memória. DEMO_SALA_FORA=1 simula a parte ainda não ligada (503).
  { const r=sessao&&minhaSalaDemo(req,url,body,reply); if(r)return r.fim; }
  // Agentes (v3, 11/12/2026): a central do VYBES de mentira (atividade, perfis em lote, pedidos e as decisões), em memória.
  { const r=sessao&&agentesDemo(req,url,body,reply); if(r)return r.fim; }
  // IA e custos (v3, 11/12/2026): extrato em memória, no contrato de /api/ia-custos (números como texto).
  if(sessao&&url.pathname==='/api/ia-custos')return iaDemo(req,url,body,reply);
  // Operação da Conta (v3, 11/12/2026): renomear cliente, opções das fichas, credenciais e manutenção, em memória.
  { const r=sessao&&operacaoDemo(req,url,body,reply); if(r)return r.fim; }
  if(req.method==='POST' && url.pathname==='/api/painel' && sessao && ['clientes','acessos'].includes(url.searchParams.get('area'))) {
    if(url.searchParams.get('area')==='clientes')return clientesDemo(req,res,url,body,reply);
    let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
    let a=ACESSOS_DEMO.find(x=>x.id===d.id)||ACESSOS_DEMO.find(x=>String(x.cliente_id)===String(d.cliente));
    const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.cliente||a?.cliente_id));
    if(!a&&c){a={id:'a'+c.id,nome:'Dados & Acessos - '+c.nome,cliente_id:c.id,cliente:c.nome,grupo:'',drive:'',link:'',manus:false,documento:false,atualizado_em:new Date().toISOString()};ACESSOS_DEMO.push(a);}
    if(a&&d.pasta_drive!==undefined)a.drive=d.pasta_drive;return reply(200,{ok:true});
  }
  // Financeiro (13/11/2026): o servidor de verdade num PGlite em memória, com extrato fictício (scripts/fixtures-financeiro.mjs).
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='financeiro') return financeiroDemo(req,url,body,reply);
  // Mídia (scripts/fixtures-midia.mjs): o servidor de verdade com um Hub de mentira; o site e o ID do Google Ads gravam só em memória.
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='midia') return midiaDemo(req,url,body,reply,CLIENTES_DEMO);
  // Conta e equipe (v3, 11/12/2026): a equipe em memória e as gravações da conta, com as recusas do servidor.
  if(url.pathname==='/api/painel' && sessao && (url.searchParams.get('area')==='pessoas' || (req.method==='POST' && ['conta','assistente'].includes(url.searchParams.get('area'))) || (url.searchParams.get('area')==='assistente'&&url.searchParams.get('consulta')==='vinculacao_status'))) return contaDemo(req,url,body,reply);
  // Diário (v3, 11/12/2026): registros em memória, um por dia como no servidor (registrar de novo substitui o do dia).
  if(url.pathname==='/api/painel' && url.searchParams.get('area')==='diario') return diarioDemo(req,url,reply);
  if(req.method!=='GET')return reply(403,{error:'Demonstração de interface somente leitura. As gravações são testadas no PostgreSQL em memória.'});
  if(url.pathname==='/api/conteudos') {
    const demanda=url.searchParams.get('board')==='demandas';
    const hoje=new Date().toISOString().slice(0,10);
    const itens=demanda?[{id:'vybe:2',nome:'Reunião de alinhamento fictícia',cliente:'Cliente demonstração',formato:'Reunião',prazo_iso:hoje,veiculacao_iso:hoje,status_chave:'a_fazer',grupo:'Solicitações',responsavel_ids:['68035537']}]:[{id:'vybe:1',nome:'Peça fictícia para verificar o painel',cliente:'Cliente demonstração',clientes:['Cliente demonstração'],
      formato:'Card',prazo_iso:hoje,veiculacao_iso:hoje,status_chave:'a_fazer',grupo:'Redação',grupo_id:'group_title',
      responsavel_ids:['68035537'],updated_at:new Date().toISOString()}];
    // DEMO_VOLUME=1: o mês cheio, para conferir as telas com volume de verdade
    // (Paulo, 28/10/2026: o calendário com 478 peças "parece que nem passou
    // perto"). Determinístico; desligado por padrão.
    if(process.env.DEMO_VOLUME&&!demanda) itens.push(...volumeDemonstracao(),...criacaoDemonstracao());
    // v3 (03/12/2026): o quadro de solicitações também enche, com tipos, prioridades, grupos e tarefas.
    if(process.env.DEMO_VOLUME&&demanda) return reply(200,demandasDemonstracao(url));
    // A demonstração responde como o servidor de verdade também na leitura
    // incremental: sem isto, o ambiente local só exercitaria o plano B — a
    // releitura inteira — e o caminho que roda quatro vezes por minuto em
    // produção nunca seria visto antes de chegar lá.
    const assinatura='demonstracao-conjunto-fixo';
    if(url.searchParams.get('desde')) {
      const mesmo=url.searchParams.get('assinatura')===assinatura;
      return reply(200,{ok:true,incremental:true,board_id:demanda?8385559107:7829537690,
        gerado_em:new Date().toISOString(),assinatura,total_no_recorte:itens.length,
        mudou:!mesmo,itens:mesmo?[]:itens,...(mesmo?{}:{ids:itens.map(i=>i.id)})});
    }
    return reply(200,{ok:true,board_id:demanda?8385559107:7829537690,
      total:itens.length,gerado_em:new Date().toISOString(),assinatura,total_no_recorte:itens.length,
      status:[{chave:'a_fazer',rotulo:'A Fazer',cor:'#c4c4c4',borda:'#c4c4c4',monday_index:0},...(process.env.DEMO_VOLUME?[['pode_fazer','Pode Fazer','#ffcb00'],['em_andamento','Em Andamento','#fdab3d'],['para_aprovacao','Para aprovação','#579bfc'],['agendado','Agendado','#a1e3f6'],['finalizado','Finalizado','#9cd326'],['alteracao','Alteração','#df2f4a'],['ag_info_cliente','Ag. Info Cliente','#bca58a']].map(([chave,rotulo,cor],i)=>({chave,rotulo,cor,borda:cor,monday_index:i+1})):[])],
      captacao:[],opcoes:[],pessoas:[{id:'68035537',nome:'Operador de teste'},...(process.env.DEMO_VOLUME?TIME_CRIACAO_DEMO:[])],itens});
  }
  if(url.pathname==='/api/painel'){
    if(url.searchParams.get('area')==='historico')return reply(200,{ok:true,logs:{moveEvents:{},prazoEvents:{},statusEvents:process.env.DEMO_VOLUME?historicoDemonstracao():{},veiculacaoEvents:{},ownerEvents:{}}});
    const area=url.searchParams.get('area');
    if(area==='conta')return reply(200,{ok:true,pessoa});
    // Módulo Conteúdo (vybe-mundo-conteudo.js): objetivos determinísticos nas peças do DEMO_VOLUME
    // (de vez em quando nenhum, para a tela mostrar "sem objetivo") e um cliente para o link de aprovação.
    if(area==='conteudo_modulo'&&url.searchParams.get('acao')==='objetivos'){
      const objetivos={'vybe:1':'atracao'},respostas={};
      if(process.env.DEMO_VOLUME)for(let i=0;i<300;i++){const o=['atracao','atracao','educacao','conversao',null][(i*7)%5];if(o)objetivos[`vybe:${1000+i}`]=o;if(i%9===0)respostas[`vybe:${1000+i}`]={acao:i%2?'ajuste':'aprovar',nome:'Cliente fictício',em:new Date().toISOString()};}
      return reply(200,{ok:true,pronto:true,objetivos,respostas});
    }
    if(area==='conteudo_modulo'&&url.searchParams.get('acao')==='aprovacao')return reply(200,{ok:true,pronto:true,clientes:[{id:'1',nome:'Cliente demonstração',pendentes:2,links:[{id:'1',cliente_id:'1',criado_em:new Date().toISOString(),expira_em:new Date(Date.now()+14*864e5).toISOString(),ultimo_acesso_em:null,criado_por:'Operador de teste',respostas:0}]}]});
    if(area==='escritorio') {
      // Convite de demonstração (a demo não grava): o link fictício só mostra a tela.
      if(url.searchParams.get('acao')==='convite')return reply(200,{ok:true,link:url.origin+'/#convite=demonstracao-do-convite-local',expira:new Date(Date.now()+12*3600e3).toISOString()});
      if(url.searchParams.get('acao')==='convite-cancelar')return reply(200,{ok:true});
      if(url.searchParams.get('acao')==='mensagens')return reply(200,{ok:true,mensagens:[]});
      // Perfil de demonstração (números fictícios, só para a tela).
      if(url.searchParams.get('acao')==='perfil-publico'){const id=url.searchParams.get('pessoa')||'1';const n=Number(id)||1;return reply(200,{ok:true,perfil:{...(url.searchParams.get('trabalho')==='1'?{trabalho:trabalhoDemonstracao(n,Object.fromEntries(url.searchParams))}:{}),disponivel:true,saldo:700-n*90,nivel:4-n%3,xp:20*n,xpProximo:140,xpTotal:300-n*40,conquistas:5-n,inventario:[{classe:'hygge_c25_carpet',quantidade:1},{classe:'plant_small_cactus',quantidade:2},{classe:'exe_table',quantidade:1}].slice(0,4-n%3)}});}
      // Missões de demonstração (fictícias): mesma forma da rota de verdade.
      if(url.searchParams.get('acao')==='missoes'){const d=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
        return reply(200,{ok:true,disponivel:true,funcao:'criacao',missoes:[
          {ref:'vybe:1',quadro:'producao',titulo:'Cardápio impresso fictício',cliente:'Cliente demonstração',formato:'Impresso',peso:3,status:'Pode Fazer',grupo:'Criação',prazo:d(-2),atrasada:true,hoje:false,recompensa:{moedas:12,pontos:30},bonus:{moedas:6,pontos:15,descricao:'Peça aprovada sem alteração'}},
          {ref:'vybe:1',quadro:'producao',titulo:'Carrossel de três dúvidas',cliente:'Cliente B (fictício)',formato:'Carrossel',peso:2,status:'Em andamento',grupo:'Redação',prazo:d(0),atrasada:false,hoje:true,recompensa:{moedas:8,pontos:20},bonus:null},
          {ref:'vybe:1',quadro:'producao',titulo:'Card de domingo',cliente:'Cliente C (fictício)',formato:'Card',peso:1,status:'Pode Fazer',grupo:'Criação',prazo:d(3),atrasada:false,hoje:false,recompensa:{moedas:4,pontos:10},bonus:null},
          {ref:'vybe:2',quadro:'demandas',titulo:'Reels de bastidores',cliente:'Cliente D (fictício)',formato:'Reels',peso:2.5,status:'Pode Fazer',prazo:d(5),atrasada:false,hoje:false,recompensa:{moedas:13,pontos:25},bonus:null}]});}
      // Dia de cada pessoa (fictício): hoje, ontem, adiada e atrasada.
      if(url.searchParams.get('acao')==='dia'){const d=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
        // Cores fictícias de status, só para ver a etiqueta colorida na demonstração.
        const cores={'Para aprovação':'#579bfc','Em andamento':'#fdab3d','Pode Fazer':'#c4c4c4','Finalizado':'#00c875','Para agendar':'#9d50dd','Agendado':'#037f4c','Alteração':'#e2445c'};
        const p=(titulo,estado,status,prazo,extra={})=>({ref:'vybe:1',quadro:'producao',titulo,clientes:['Cliente demonstração'],status,status_cor:cores[status]||'',prazo,veiculacao:null,estado,pronta_em:estado==='pronta'?prazo:null,adiada:null,...extra});
        return reply(200,{ok:true,hoje:d(0),ontem:d(-1),pessoas:{
          '1':{hoje:[p('Card de promoção','fazendo','Em andamento',d(0),{clientes:['VOA']}),p('Reels do dia','falta','Pode Fazer',d(0)),p('Story da promoção','pronta','Finalizado',d(0)),p('Carrossel de serviços','falta','Pode Fazer',d(2),{adiada:{campo:'prazo',para:d(2)}})],ontem:[p('Cardápio novo','pronta','Para agendar',d(-1)),p('Post institucional','falta','Alteração',d(-1))],atrasadas:[p('Post institucional','falta','Alteração',d(-1))]},
          '2':{hoje:[p('Arte do evento','pronta','Finalizado',d(0),{clientes:['Gonzalez']}),p('Banner do site','pronta','Agendado',d(0))],ontem:[p('Post do feriado','depois','Finalizado',d(-1),{pronta_em:d(0)})],atrasadas:[]},
          '3':{hoje:[p('Vídeo depoimento','fazendo','Em andamento',d(0))],ontem:[],atrasadas:[p('Corte dos reels','falta','Para aprovação',d(-3))]}}});}
      // Cobranças de demonstração (fictícias) para o quarto de qualquer pessoa.
      if(url.searchParams.get('acao')==='cobrancas')return reply(200,{ok:true,cobrancas:[
        {ref:'vybe:1',quadro:'producao',titulo:'Card de promoção',status:'Em andamento',cliente_id:'1',cliente:'Cliente demonstração',segmento:'Cooperativa',tipo:'atrasada',data:'2026-10-14',dias:5},
        {ref:'vybe:1',quadro:'producao',titulo:'Cardápio novo',status:'Para aprovação',cliente_id:'2',cliente:'Cliente B (fictício)',segmento:'Restaurante',tipo:'atrasada',data:'2026-10-18',dias:1},
        {ref:'vybe:1',quadro:'producao',titulo:'Story da promoção',status:'Pode Fazer',cliente_id:'1',cliente:'Cliente demonstração',segmento:'Cooperativa',tipo:'vence',data:'2026-10-21',dias:-1},
        {ref:'vybe:1',quadro:'producao',titulo:'Look da semana',status:'Em andamento',cliente_id:'5',cliente:'VOA',segmento:'Moda',tipo:'atrasada',data:'2026-10-17',dias:2},
        {ref:'vybe:1',quadro:'producao',titulo:'Reels do dia',status:'Pode Fazer',cliente_id:'3',cliente:'Cliente C (fictício)',segmento:'Clinica',tipo:'hoje',data:'2026-10-19',dias:0},
        {ref:'vybe:2',quadro:'demandas',titulo:'Fotos da fachada',status:'Ag. Info Cliente',cliente_id:'4',cliente:'Cliente D (fictício)',segmento:'PetShop',tipo:'lembrar_cliente',data:'2026-10-19',dias:0}]});
      if(url.searchParams.get('acao')==='trocas')return reply(200,{ok:true,trocas:{disponivel:true,recebidas:[{id:'7',de_pessoa:'2',para_pessoa:'1',oferece:[['bling_sofa_mu',1]],pede:[['shelves_norja',1]],estado:'aberta',criado_em:new Date().toISOString()}],enviadas:[]}});
      // Ranking de demonstração (fictício), com a mesma forma da rota de verdade.
      if(url.searchParams.get('acao')==='ranking'){
        const per=url.searchParams.get('periodo')||'semana', hoje=new Date().toISOString().slice(0,10);
        const soma=(iso,n)=>{const t=new Date(iso+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
        const seg=soma(hoje,-((new Date(hoje+'T12:00:00Z').getUTCDay()+6)%7));
        const ini=per==='dia'?hoje:per==='mes'?hoje.slice(0,8)+'01':per==='total'?null:seg, fim=per==='dia'?hoje:per==='mes'?soma(soma(hoje.slice(0,8)+'01',32).slice(0,8)+'01',-1):per==='total'?hoje:soma(seg,6);
        const f={dia:.2,semana:1,mes:4.3,total:30}[per]||1;
        const base=[['1','Operador de teste','gestao',38,160,52,'peca_gestao'],['2','Design demonstração','criacao',31,22,140,'peca_criacao'],['3','Edição demonstração','criacao',9,8,120,'peca_criacao'],['4','Atendimento demonstração','atendimento',44,40,88,'peca_atendimento'],['5','Produção demonstração','producao',27,30,70,'peca_producao'],['6','Agendamento demonstração','agendamento',35,45,64,'peca_agendamento']];
        const dias=[];for(let x=ini||soma(hoje,-77);x<=(fim<hoje?fim:hoje)&&dias.length<40;x=soma(x,per==='total'?7:1))dias.push(x);
        const pessoas=base.map(([id,nome,funcao,ent,meta,xp,regra],k)=>{const e=Math.round(ent*f),m=Math.max(1,Math.round(meta*f));return{id,nome,funcao,meta:m,entregas:e,pct:Math.round(e/m*100),xp:Math.round(xp*f*3),moedas:Math.round(xp*f*1.2),
          atividades:{[regra]:e,entrega_prazo:Math.round(e*.7),acao_painel:Math.round(30*f),briefing:funcao==='gestao'?Math.round(20*f):0},xpPor:{[regra]:Math.round(xp*f*3)},porRegra:{[regra]:e},demandasDistintas:e,formatos:{[regra]:k===2?{reels:e}:{card:Math.floor(e/2),fotografia:e-Math.floor(e/2)}},pecas:[],
          ritmo:dias.map((d,i)=>[d,Math.round(xp*(.4+((i*7+k*3)%5)/5))]),sequencia:[6,4,1,9,3,2][k],xpTotal:[4200,9800,8700,5100,6900,4800][k],nivel:[17,26,25,19,23,18][k]};});
        pessoas.sort((a,b)=>b.pct-a.pct);pessoas.forEach((p,i)=>{p.posicao=i+1;p.antes=per==='total'?null:[2,1,5,4,3,6][i];});
        if(per==='total'){pessoas.sort((a,b)=>b.xpTotal-a.xpTotal);pessoas.forEach((p,i)=>p.posicao=i+1);}
        return reply(200,{ok:true,disponivel:true,periodo:per,inicio:ini,fim,hoje,pessoas,regras:{peca_criacao:'Peça feita por você',peca_gestao:'Peça da agência (geral)',peca_atendimento:'Peça de cliente da sua carteira (head)',peca_producao:'Foto ou vídeo captado por você',peca_agendamento:'Peça agendada ou finalizada por você (quem postou)'},
          atividades:[],premios:[{chave:'ranking_1',moedas:50,pontos:100,classe:null},{chave:'ranking_2',moedas:30,pontos:60,classe:null},{chave:'ranking_3',moedas:20,pontos:40,classe:null},{chave:'meta_agencia',moedas:20,pontos:40,classe:null}],
          agencia:{pecas:Math.round(118*f),meta:Math.round(145*f),pct:81,bateu:false},patrimonio:base.map(([id,nome,funcao],k)=>({id,nome,funcao,saldo:[420,1900,1500,650,1090,110][k],moveis:[13,22,17,20,10,29][k],distintos:[10,18,14,15,8,22][k],lendarios:[0,1,1,0,0,2][k],epicos:[1,2,0,1,0,1][k],trofeus:[1,2,1,1,1,0][k]})),
          anterior:{inicio:soma(seg,-7),fim:soma(seg,-1),podio:[{id:'2',nome:'Design demonstração',posicao:1},{id:'4',nome:'Atendimento demonstração',posicao:2},{id:'5',nome:'Produção demonstração',posicao:3}],agenciaBateu:true}});
      }
      // Recados de demonstração (a demo não grava).
      if(url.searchParams.get('acao')==='recados-resumo')return reply(200,{ok:true,resumo:[{de:'2',nao_lidos:1,ultimo:new Date().toISOString()}]});
      if(url.searchParams.get('acao')==='recados')return reply(200,{ok:true,recados:url.searchParams.get('com')==='2'?[{id:'1',de:'2',para:'1',texto:'Oi! Deixei o briefing do post na sua fila.',criado_em:new Date(Date.now()-3600e3).toISOString(),lido_em:null}]:[]});
      if(url.searchParams.get('acao')==='boneco'){const r=await fetch('https://www.habboassets.com/imaging/avatar.png?'+new URLSearchParams({figure:url.searchParams.get('figura')||'',direction:url.searchParams.get('dir')||'2',size:'n'})).catch(()=>null);if(!r?.ok)return reply(404,{error:'Boneco indisponível.'});res.writeHead(200,{'Content-Type':'image/png'});return res.end(Buffer.from(await r.arrayBuffer()));}
      if(url.searchParams.get('acao')==='arte'){const arquivo=url.searchParams.get('arquivo')||'';if(!/^[A-Za-z0-9_]+\.(png|json)$/.test(arquivo))return reply(400,{error:'Arquivo inválido.'});try{const dados=readFileSync(new URL('../assets/escritorio/habbo/'+arquivo,import.meta.url));res.writeHead(200,{'Content-Type':arquivo.endsWith('.png')?'image/png':'application/json; charset=utf-8'});return res.end(dados);}catch{/* Fora do painel: igual à produção, busca no catálogo do Habbo. */return import('../server/escritorio-mapa.js').then(({arteRemotaEscritorio})=>arteRemotaEscritorio(arquivo.replace(/\.(png|json)$/,''),arquivo.endsWith('.png')?'png':'json')).then((dados)=>{res.writeHead(200,{'Content-Type':arquivo.endsWith('.png')?'image/png':'application/json; charset=utf-8'});res.end(dados);}).catch(()=>reply(404,{error:'Arte não encontrada.'}));}}
      const equipeDemo=['Operador de teste','Design demonstração','Edição demonstração','Atendimento demonstração'].map((nome,i)=>({id:String(i+1),nome,perfil:{roupa:['laranja','azul','verde','roxo'][i],pele:'media',cabelo:['curto','longo','cacheado','curto'][i],mesa:['grafite','azul','verde','roxo'][i],objeto:['planta','livros','luminaria','planta'][i],sala:'convivencia',x:50,y:70,abertura:'2026-10-17',quarto_configurado:true}}));
      return reply(200,{ok:true,demo:true,quartos:QUARTOS,economia:{disponivel:true,saldo:700,inventario:[{classe:'shelves_norja',quantidade:2},{classe:'bling_sofa_mu',quantidade:1}],essenciais:QUARTOS.essenciais,vendiveis:{shelves_norja:[[2,25]]},historico:[{tipo:'compra',classes:['hc3_stereo'],unidades:1,valor:-120,em:new Date(Date.now()-36e5).toISOString()},{tipo:'compra',classes:['shelves_norja'],unidades:2,valor:-50,em:new Date(Date.now()-864e5).toISOString()},{tipo:'venda',classes:['bling_chair_a'],unidades:1,valor:40,em:new Date(Date.now()-2*864e5).toISOString()},{tipo:'devolucao',classes:['floor_tile'],unidades:1,valor:30,em:new Date(Date.now()-3*864e5).toISOString()}],preco:25,conquistas:[],loja:lojaDemo(),marcos:marcosDemo(),
        // Pontos de demonstração, só para a ficha: nada disso vem de banco.
        pontos:{nivel:3,xp:40,xpProximo:140,xpTotal:200,funcao:'gestao',carteira:null,trabalho:{total:120,hoje:2,semana:7,mes:30,sequencia:4,funcao:'criacao'},meta:{inicio:new Date().toISOString().slice(0,10),fim:new Date().toISOString().slice(0,10),funcao:'gestao',entregas:3,meta:4,semanas:6,media:3.8},
         extrato:[{origem:'dia:hoje:sem-furo',regra:'dia_sem_furo',descricao:'Dia fechado sem furo de veiculação',moedas:10,pontos:10,criado_em:new Date().toISOString()},
          {origem:'briefing:1',regra:'briefing',descricao:'Demanda criada com briefing',moedas:2,pontos:2,criado_em:new Date().toISOString()},
          {origem:'compra:demo:shelves_norja',regra:null,descricao:'Compra na loja',moedas:-25,pontos:0,criado_em:new Date(Date.now()-864e5).toISOString()}]}},eu:'1',admin:true,worker:null,token:null,equipe:equipeDemo,salas:salasDoEscritorio(equipeDemo).map((s,i)=>i===0?{...s,pessoa_id:'1'}:s),mapa:{editavel:false,camadas:{}}});
    }
    // O subsolo do Escritório e a Equipe com alguém lá embaixo, para ver as lápides sem banco.
    if(area==='subsolo')return reply(200,{ok:true,clientes:[{id:'7',nome:'Padaria demonstração',segmento:'Alimentos',personagem:null,saiu_em:new Date(Date.now()-40*864e5).toISOString(),motivo:'Encerrou o contrato',pecas:38},{id:'8',nome:'Clínica demonstração',segmento:'Saúde',personagem:null,saiu_em:null,motivo:null,pecas:12}],
      pessoas:[{id:'9',nome:'Ex-colaborador demonstração',papel:'Design',foto_url:null,saiu_em:new Date(Date.now()-90*864e5).toISOString(),motivo:'Saiu da agência'}]});
    // Cartão VYBES: a central de verdade só existe no PC do Paulo; aqui ela aparece no ar para ver o cartão.
    if(area==='vybes'&&req.method==='GET'&&url.searchParams.get('etapa')==='whatsapp')return reply(...demoWhatsapp(url));
    // Perfil do agente, mapa do cérebro, pendências do WhatsApp e estudo: forma igual à da central, conteúdo fictício.
    if(area==='vybes'&&req.method==='GET'&&['perfil','mapa','pendencias','estudo'].includes(url.searchParams.get('etapa')))return reply(200,demoAgentesVybes(url));
    if(area==='vybes'&&req.method==='GET')return reply(200,{ok:true,noAr:true,agir:true});
    if(area==='pessoas'&&req.method==='GET')return reply(200,{ok:true,pessoas:[{id:'1',nome:'Operador de teste',email:'operador@vybe.invalid',admin:true,pode_entrar:true,ativo:true,tem_senha:true,ultimo_acesso:new Date().toISOString()},
      {id:'9',nome:'Ex-colaborador demonstração',email:'ex@vybe.invalid',admin:false,pode_entrar:false,ativo:false,tem_senha:true,ultimo_acesso:null}]});
    if(area==='clientes')return clientesDemo(req,res,url,body,reply);
    // Reuniões e onboarding fictícios (server/reunioes.js).
    if(area==='reunioes'&&req.method==='GET'){const {QUESTOES,TIPOS_REUNIAO,ACESSOS_PEDIDOS}=await import('../server/reunioes.js');
      // A tela Reuniões lê todos os clientes de uma vez: uma marcada para esta semana, uma feita sem ata (com o resumo do
      // bot pronto), uma com demandas sugeridas esperando e uma de onboarding; os outros clientes, sem reunião.
      if(url.searchParams.get('clientes')){const dd=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
        const rr=(id,cliente,n,o={})=>({id:String(id),cliente_id:String(cliente),data:dd(n),tipo:'rotina',titulo:'Rotina do mês',participantes:'Operador de teste, Carla',pauta:'- Resultados do mês\n- Próximas datas',ata:n<=0?'Combinamos manter três posts por semana.':'',autor:'Operador de teste',gravacao:null,transcricao:'',sugestoes:null,estado:n<=0?'com_ata':'registrada',...o});
        const por={1:[rr(11,1,2),rr(1,1,-37,{titulo:'Rotina de novembro',gravacao:{id:'demo',bytes:4200000},estado:'gravada'})],3:[rr(12,3,-3,{ata:'',gravacao:{id:'demo2',bytes:3100000},transcricao:'Trecho da conversa transcrita pelo bot.',estado:'transcrita',sugestoes:{resumo:'O cliente pediu campanha de matrícula para janeiro.',decisoes:['Campanha começa dia 5'],demandas:[],em:new Date().toISOString()}})],
          4:[rr(13,4,-6,{sugestoes:{resumo:'Novo cardápio de verão.',decisoes:[],em:new Date().toISOString(),demandas:[{titulo:'Reels do cardápio de verão',formato:'Reels',responsavel:'Rui',briefing:'Mostrar três pratos.',prazo:dd(8),veiculacao:null,conteudo_id:null},{titulo:'Card de inauguração do deck',formato:'Card',responsavel:'Bia',briefing:'',prazo:dd(5),veiculacao:null,conteudo_id:null}],cadastradas:[]},estado:'transcrita'}),rr(14,4,9)],
          12:[rr(15,12,5,{tipo:'onboarding',titulo:'Kickoff - Mangaba AI',pauta:''})]};
        return reply(200,{ok:true,tipos:TIPOS_REUNIAO,questoes:QUESTOES,acessos_pedidos:ACESSOS_PEDIDOS,clientes:Object.fromEntries(url.searchParams.get('clientes').split(',').filter(Boolean).map((id)=>[id,{ok:true,pode:true,em_onboarding:id==='12',onboarding:null,pauta:['Retomar o que ficou da última reunião','Próximos passos, responsáveis e datas'],reunioes:por[id]||[]}]))});}
      return reply(200,{ok:true,pode:true,tipos:TIPOS_REUNIAO,questoes:QUESTOES,acessos_pedidos:ACESSOS_PEDIDOS,
        pauta:['Retomar o que ficou da reunião de 03/11: novo cardápio de dezembro','Aprovação do planejamento de 12/2026 (está com o cliente)','Próximos passos, responsáveis e datas'],
        onboarding:{link_ativo:true,respostas:{publico:'Mulheres de 25 a 40 anos em Irecê',diferenciais:'Atendimento próximo e produto exclusivo',forcas:'Marca conhecida',ameacas:'Concorrência de lojas online',_atualizado_em:new Date().toISOString(),_por:'reuniao'}},
        reunioes:[{id:'1',cliente_id:'1',data:'2026-11-03',tipo:'rotina',titulo:'Rotina de novembro',participantes:'Paulo, Carla',pauta:'- Cardápio novo\n- Datas de dezembro',ata:'Combinamos 3 posts por semana e o reels do cardápio novo até sexta.',gravacao:{id:'demo',bytes:4200000},transcricao:'',estado:'gravada'}]});}
    // Aprovações fictícias (server/aprovacoes.js): o operador de teste é sócio e head da Academia Lions.
    if(area==='aprovacoes'){const h=(n)=>new Date(Date.now()-n*36e5).toISOString();const V={id:'10',nome:'Vinícius'},E={id:'11',nome:'Ewerton'};
      return reply(200,{ok:true,eu:{id:'1',dono:true,diretor_arte:true,clientes:['1']},
        planejamentos:[{tipo:'planejamento',id:'1',cliente_id:'1',cliente:'Academia Lions',mes:'2026-12',titulo:'Dezembro',estado:'revisar',etapa:'interna',pecas:14,horas:30,desde:h(30),heads:[V],meu:true},
          {tipo:'planejamento',id:'2',cliente_id:'14',cliente:'VOA',mes:'2026-12',titulo:'Dezembro',estado:'enviado',etapa:'cliente',pecas:9,horas:60,desde:h(60),heads:[E],meu:false},
          {tipo:'planejamento',id:'3',cliente_id:'5',cliente:'Brussolo Ristorante',mes:'2026-12',titulo:'Dezembro',estado:'aprovado',etapa:'cadastrar',pecas:12,horas:6,desde:h(6),heads:[V],meu:false}],
        pecas:[{tipo:'peca',id:'101',ref:'vybe:101',quadro:'producao',titulo:'Card - Promo de novembro',formato:'Card',status:'Para aprovação',etapa:'interna',cliente:'Gonzalez',horas:5,heads:[E],meu:false},
          {tipo:'peca',id:'102',ref:'vybe:102',quadro:'producao',titulo:'Reels - Treino de pernas',formato:'Reels',status:'Para aprovação',etapa:'interna',cliente:'Academia Lions',horas:28,heads:[V],meu:true},
          {tipo:'peca',id:'103',ref:'vybe:103',quadro:'producao',titulo:'Fotografia - Prato do dia',formato:'Fotografia',status:'Ag. Aprovação Cliente',etapa:'cliente',cliente:'Brussolo Ristorante',horas:20,heads:[V],meu:false},
          // DEMO_VOLUME=1: uma aprovação que aponta para uma peça que existe no quadro da demo (vybe:1018), para conferir
          // Aprovar e Pedir alteração de ponta a ponta na tela (as de cima ficam fora do quadro, de propósito).
          ...(process.env.DEMO_VOLUME?[{tipo:'peca',id:'1018',ref:'vybe:1018',quadro:'producao',titulo:'Feed - Dica rápida',formato:'Feed',status:'Para aprovação',etapa:'interna',cliente:'Brussolo Ristorante',horas:9,heads:[V],meu:true}]:[])]});}
    // DEMO_VOLUME=1: o detalhe fictício de uma peça (a gaveta do v3 e a do painel leem daqui): briefing, bruto, ficha,
    // um subitem, um arquivo, três atualizações (uma de contexto de status) e as trocas de status.
    if(area==='peca' && !url.searchParams.get('log') && process.env.DEMO_VOLUME){
      const id=String(url.searchParams.get('item')||''), n=[...id].reduce((t,c)=>t+c.charCodeAt(0),0), dias=(k)=>new Date(Date.now()-k*864e5).toISOString(), carimbo=(k)=>String((Date.now()-k*864e5)*10000);
      const svg='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#6E56CF"/><text x="200" y="260" font-family="Arial" font-size="26" fill="#fff" text-anchor="middle">arte v1</text></svg>');
      const mudou=(de,para)=>JSON.stringify({previous_value:{label:{text:de}},value:{label:{text:para}}});
      return reply(200,{ok:true,id,name:'Peça fictícia '+id,created_at:dias(9),planejamento:null,
        briefing:n%3?'Objetivo: mostrar o produto novo em uso.\nTom: leve e direto.\nCTA: peça pelo WhatsApp.\nReferência: campanha de novembro.':'',briefing_origem:'painel',briefing_autor:'Operador de teste',briefing_em:dias(8),tem_briefing:Boolean(n%3),
        material_bruto:n%2?'https://drive.google.com/drive/folders/ficticio-'+n:'',material_bruto_em:n%2?dias(6):null,material_bruto_origem:n%2?'painel':'',catalogos:{captacao:[{chave:'cap_agendada',rotulo:'Cap. agendada',ativa:true},{chave:'cap_feita',rotulo:'Captação feita',ativa:true}],opcoes:[{coluna_id:'color_mm164yv8',chave:'alta',rotulo:'Alta',ativa:true},{coluna_id:'color_mm164yv8',chave:'media',rotulo:'Média',ativa:true},{coluna_id:'lista_suspensa0__1',chave:'card',rotulo:'Card',ativa:true},{coluna_id:'lista_suspensa0__1',chave:'story',rotulo:'Story',ativa:true},{coluna_id:'lista_suspensa__1',chave:'educacao',rotulo:'Educação',ativa:true},{coluna_id:'lista_suspensa__1',chave:'atracao',rotulo:'Atração',ativa:true},{coluna_id:'color_mkynd7j8',chave:'com_off',rotulo:'Com OFF',ativa:true}]},
        ficha:{cliente:['Cliente demonstração'],grupo:'Redação',grupo_id:'group_title',status:'Em Andamento',captacao:'Cap. agendada',captacao_chave:'cap_agendada',prioridade_chave:'media',formato_chaves:['card'],tipo_conteudo_chaves:['educacao'],off_audio_chave:'',off_audio:'',tipo_conteudo:'Educação',formato:'Card',prioridade:'Média',prazo:null,veiculacao:null,responsaveis:'Operador de teste',editores:'',criado_em:dias(9),cadastrado_por:'Operador de teste',importada:false},
        subitens:[{id:'1',monday_item_id:null,ref:'vybe-subitem:1',titulo:'Conferir a legenda',status:'Feito',status_cor:'#00c875',prazo:null,conclusao:null,tipo:null,prioridade:null,responsavel_ids:['68035537'],responsaveis:'Operador de teste'},
          {id:'2',monday_item_id:null,ref:'vybe-subitem:2',titulo:'Exportar em 1080 × 1350',status:'A Fazer',status_cor:'#c4c4c4',prazo:null,conclusao:null,tipo:null,prioridade:null,responsavel_ids:[],responsaveis:null}],
        assets:n%2?[]:[{id:'arq-'+n,local_id:n,name:'arte-v1.png',url:svg,url_thumbnail:svg,public_url:svg,file_extension:'png',file_size:182000,removable:true}],column_values:[],
        updates:[{id:null,body:'[Vybe OS] Cliente pediu para destacar o preço na primeira tela.',update_id:'31',autor_ref:'68035537',editado_em:null,created_at:dias(1),creator:{name:'Operador de teste'},assets:[]},
          {id:null,body:'[Vybe OS · Contexto de status]\nEtapa: Para aprovação → Alteração\nMotivo: Trocar a imagem\nSolicitante/Dependência: Operador de teste\nOrigem: WhatsApp\nResponsável pela próxima ação: Operador de teste',update_id:'30',autor_ref:'68035537',editado_em:null,created_at:dias(2),creator:{name:'Operador de teste'},assets:[]},
          {id:null,body:'Primeira versão enviada para o head olhar antes de seguir para o cliente.',update_id:'29',autor_ref:'68035538',editado_em:dias(3),created_at:dias(4),creator:{name:'Pessoa fictícia'},assets:[]}],
        activity_logs:[{id:null,event:'update_column_value',created_at:carimbo(2),data:mudou('Para aprovação','Alteração'),autor:'Operador de teste',autor_id:'68035537'},
          {id:null,event:'update_column_value',created_at:carimbo(4),data:mudou('Em andamento','Para aprovação'),autor:'Pessoa fictícia',autor_id:'68035538'},
          {id:null,event:'update_column_value',created_at:carimbo(7),data:mudou('A Fazer','Em andamento'),autor:'Pessoa fictícia',autor_id:'68035538'}]});
    }
    // Log de atividade fictício: um exemplo de cada tipo de evento, em dias diferentes.
    if(area==='peca' && url.searchParams.get('log')==='1'){
      const h=(dias,hora)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-dias);d.setUTCHours(hora+3,15,0,0);return d.toISOString();};
      return reply(200,{ok:true,id:url.searchParams.get('item'),importada:false,criado_em:h(6,9),itens:[
        {tipo:'comentario',texto:'Card aprovado pelo cliente, pode agendar.',em:h(0,15),autor:'Operador de teste'},
        {tipo:'status',de:'Em aprovação',para:'Aprovado',em:h(0,14),autor:'Operador de teste',autor_ref:'68035537'},
        {tipo:'automacao',texto:'Aprovado vai para Agendamento',para:'grupo → Agendamento, notificação',em:h(0,14),autor:''},
        {tipo:'anexo',para:'card-final.png',em:h(1,17),autor:'Pessoa fictícia'},
        {tipo:'prazo',de:'2026-09-11',para:'2026-09-15',em:h(1,10),autor:'Operador de teste'},
        {tipo:'responsavel',de:'sem responsável',para:'Pessoa fictícia',em:h(2,11),autor:'Operador de teste'},
        {tipo:'prioridade',de:'Média',para:'Alta',em:h(2,11),autor:'Operador de teste'},
        {tipo:'status',de:'Pode Fazer',para:'Em andamento',em:h(3,9),autor:'Pessoa fictícia',autor_foto:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22%3E%3Ccircle cx=%225%22 cy=%225%22 r=%225%22 fill=%22%2300a3a3%22/%3E%3C/svg%3E'},
        {tipo:'material_bruto',para:'https://drive.example.test/pasta',em:h(4,16),autor:'Pessoa fictícia'},
        {tipo:'status',de:null,para:'Pode Fazer',em:h(5,8),autor:'',do_monday:true},
        {tipo:'criacao',para:'Card fictício',em:h(6,9),autor:'Operador de teste'},
      ]});
    }
    // Planejamento fictício, só leitura: a demonstração não grava.
    // Projetos pontuais (area=setor_pessoas&aba=projetos), só com DEMO_VOLUME=1: os casos que a tela precisa mostrar
    // (etapa vencida, feita, em curso e a fazer; projeto interno sem etapas; concluído; cancelado, que some; etapa
    // ligada a demanda; cliente em texto antigo), com a linha do tempo e a carga calculadas pelas contas do servidor.
    if(process.env.DEMO_VOLUME&&area==='setor_pessoas'&&url.searchParams.get('aba')==='projetos'&&req.method==='GET'){
      const hoje=diaBahia(),seg=inicioDaSemana(hoje),dd=(n)=>somarDias(hoje,n);
      const pessoas=[{id:'1',nome:'Operador de teste'},{id:'2',nome:'Dara Direção'},{id:'3',nome:'Bia Design'},{id:'4',nome:'Jota Júnior'},{id:'5',nome:'Rui Motion'}];
      const nome=(id)=>pessoas.find((x)=>x.id===id)?.nome||null;
      let ne=0;const et=(projeto_id,n,responsavel,ini,fim,esforco,feita,extra={})=>({id:String(++ne),projeto_id,nome:n,responsavel,responsavel_nome:nome(responsavel),inicio:dd(ini),fim:dd(fim),esforco,feita,ordem:ne,demanda_id:null,demanda_status:null,demanda_prazo:null,demanda_final:false,...extra});
      const projetos=[
        {id:'1',nome:'Festa de 10 anos',tipo:'evento',cliente:'Academia Lions',cliente_id:'1',descricao:'Evento de aniversário com cobertura de foto e vídeo.',inicio:dd(-18),fim:dd(12),status:'andamento',etapas:[
          et('1','Conceito e identidade','2',-18,-12,2,true),et('1','Convites e peças de divulgação','3',-11,-3,3,false,{demanda_id:'3024',demanda_status:'Em execução',demanda_prazo:dd(-3),demanda_final:false}),
          et('1','Roteiro da cobertura','5',-2,4,2,false),et('1','Cobertura no dia','5',10,12,3,false),et('1','Vídeo de melhores momentos',null,12,12,1,false)]},
        {id:'2',nome:'Site novo',tipo:'site',cliente:'Brussolo Ristorante',cliente_id:'2',descricao:'',inicio:dd(-6),fim:dd(30),status:'andamento',etapas:[
          et('2','Mapa do site','1',-6,-1,1,true,{demanda_id:'3039',demanda_status:'Feito',demanda_prazo:dd(-1),demanda_final:true}),et('2','Layout das páginas','3',0,9,3,false),et('2','Textos','4',3,12,2,false),et('2','Programação','1',10,26,3,false),et('2','Publicação',null,28,30,1,false)]},
        {id:'3',nome:'Lançamento do cardápio de verão',tipo:'lancamento',cliente:'Gonzalez',cliente_id:null,descricao:'Cliente ainda em texto, sem cadastro.',inicio:dd(5),fim:dd(20),status:'planejado',etapas:[et('3','Fotos dos pratos','2',5,8,2,false),et('3','Campanha de lançamento','3',9,20,3,false)]},
        {id:'4',nome:'Manual da marca Vybe',tipo:'outro',cliente:'',cliente_id:null,descricao:'',inicio:dd(-2),fim:dd(40),status:'planejado',etapas:[]},
        {id:'5',nome:'Campanha de Black Friday',tipo:'campanha',cliente:'Copirecê',cliente_id:'3',descricao:'',inicio:dd(-40),fim:dd(-12),status:'concluido',etapas:[et('5','Planejamento','2',-40,-34,2,true),et('5','Peças','3',-33,-20,3,true),et('5','Relatório','1',-18,-12,1,true)]},
        {id:'6',nome:'Evento cancelado',tipo:'evento',cliente:'Alpha1',cliente_id:'4',descricao:'',inicio:dd(-10),fim:dd(3),status:'cancelado',etapas:[et('6','Convites','3',-10,-5,2,false)]}];
      const K=calculosDePessoas;
      const ativos=projetos.filter((x)=>x.status!=='cancelado');
      const carga=K.cargaDaSemana({pessoas,inicio:seg,capacidade:12,
        pecas:[...Array.from({length:11},()=>({pessoa_id:'3',data:somarDias(seg,2)})),...Array.from({length:7},()=>({pessoa_id:'5',data:somarDias(seg,3)})),{pessoa_id:'2',data:somarDias(seg,1)},{pessoa_id:'2',data:somarDias(seg,-3)}],
        etapas:projetos.filter((x)=>!['concluido','cancelado'].includes(x.status)).flatMap((x)=>x.etapas)});
      return reply(200,{ok:true,aba:'projetos',eu:{id:'1',nome:'Operador de teste'},gestao:true,provisionado:true,hoje,semana:seg,fim:somarDias(seg,6),capacidade:12,
        clientes:[{id:'1',nome:'Academia Lions'},{id:'2',nome:'Brussolo Ristorante'},{id:'3',nome:'Copirecê'},{id:'4',nome:'Alpha1'}],pessoas,projetos,linha:K.linhaDoTempo(ativos,hoje),carga});
    }
    if(area==='planejamentos'){
      const proximo=new Date();proximo.setUTCDate(1);proximo.setUTCMonth(proximo.getUTCMonth()+1);
      const mes=proximo.toISOString().slice(0,8)+'01';const dia=(d)=>mes.slice(0,8)+String(d).padStart(2,'0');
      const plano={id:'1',cliente_id:'1',cliente:'Cliente demonstração',cliente_email:'cliente@example.test',mes,titulo:'Planejamento de conteúdo',estado:'ajustes',versao:2,origem:'agente',pode_editar:true,
        resposta_nome:'Cliente fictício',resposta_texto:'Podemos trocar o tema do dia 12 por um Reels?',identidade:{cor:'#2f7d5b',cor_apoio:'#1d2227',fonte:'Montserrat'},
        conteudo:{resumo:'Mês de reforçar a presença da marca com bastidores e prova social.',numeros:[],linhas:[{titulo:'Bastidores',texto:'Mostrar quem faz o trabalho.'},{titulo:'Prova social',texto:'Depoimentos reais de clientes.'}],
          datas:[{data:'02/'+mes.slice(5,7),nome:'Data fictícia',texto:'Só para ilustrar a tela.'}],
          pecas:[{data:dia(5),formato:'Card',tema:'Apresentação da equipe',legenda:'Legenda de exemplo.',referencia:'',observacao:''},{data:dia(12),formato:'Carrossel',tema:'Três dúvidas comuns',legenda:'Legenda de exemplo.',referencia:'',observacao:'',ajuste_cliente:'Trocar por um Reels com as mesmas três dúvidas.'},{data:dia(19),formato:'Reels',tema:'Bastidores',legenda:'Roteiro de exemplo.',referencia:'',observacao:''}],
          observacoes:'Confirmar as fotos com o cliente.'},
        eventos:[{tipo:'ajustes',texto:'Podemos trocar o tema do dia 12 por um Reels?',autor_externo:'Cliente fictício',em:new Date().toISOString(),versao:2},{tipo:'publicado',em:new Date(Date.now()-864e5).toISOString(),versao:1}]};
      const acao=url.searchParams.get('acao');
      if(acao==='previa'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(documentoHtml(plano,{revisor:'head'}));}
      // Página do cliente para responder (link direto ou dentro do VybeHub), só na demonstração.
      if(acao==='previa-cliente'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(documentoHtml({...plano,estado:'enviado'},{paraCliente:true,token:'demonstracao',modo:url.searchParams.get('modo')==='portal'?'portal':'link'}));}
      if(acao==='detalhe')return reply(200,{ok:true,planejamento:plano});
      const alertasDemo={sem_info:[{ref:'vybe:1',quadro:'producao',titulo:'Card sem briefing',status:'Pode Fazer',prazo:dia(22),motivo:'sem briefing'}],atrasadas:[{ref:'vybe:1',quadro:'producao',titulo:'Reels atrasado',status:'Em andamento',prazo:dia(2)}],aprovar:[{ref:'vybe:2',quadro:'demandas',titulo:'Cardápio para aprovar',status:'Para aprovação',prazo:dia(25)}],sem_info_total:1,atrasadas_total:1,aprovar_total:1,total:3};
      if(acao==='pendentes')return reply(200,{ok:true,pendentes:[plano],alertas:[{cliente_id:'1',cliente:'Cliente demonstração',...alertasDemo}]});
      // DEMO_VOLUME=1: a lista com revisão, alertas, todos os estados, um mês anterior e os documentos do mês.
      if(process.env.DEMO_VOLUME&&acao==='documentos')return reply(200,{ok:true,mes:url.searchParams.get('mes'),documentos:{'1':[{id:'d1',cliente_id:'1',mes:mes.slice(0,7),nome:'Doc de conteúdos',url:'https://docs.google.com/document/d/ficticio',tipo:'link',criado_em:new Date().toISOString(),autor:'Operador de teste'},{id:'d2',cliente_id:'1',mes:mes.slice(0,7),nome:'briefing-do-cliente.pdf',url:'https://drive.google.com/file/d/ficticio',tipo:'arquivo',criado_em:new Date().toISOString(),autor:null}],'3':[{id:'d3',cliente_id:'3',mes:mes.slice(0,7),nome:'Roteiros',url:'https://www.notion.so/ficticio',tipo:'link',criado_em:new Date().toISOString(),autor:'Operador de teste'}]}});
      if(process.env.DEMO_VOLUME&&acao==='operacao'){const anterior=new Date(proximo);anterior.setUTCMonth(anterior.getUTCMonth()-1);const mesAtual=anterior.toISOString().slice(0,8)+'01';
        return reply(200,{ok:true,postos:[{cliente_id:'1',cliente:'Cliente demonstração',segmento:'Restaurante',meu:true,planejamento:{id:'1',estado:'ajustes',mes,versao:2,revisao:{total:12,head_ok:9,head_ajustar:1,cliente_aprovadas:8,cliente_ajustes:2}},alertas:alertasDemo},
          ...['Cooperativa','Clinica','PetShop','Academia','Provedor de Internet','Sistema','Advocacia','Distribuidora de Bebidas','Varejo','Moda','Soluções empresariais','Gastronomia','Clinica laboratório',null].map((seg,i)=>({cliente_id:String(i+2),cliente:`Cliente ${String.fromCharCode(66+i)} (fictício)`,segmento:seg,meu:i%5===1,
            planejamento:i%4===0?null:{id:String(i+2),estado:['enviado','aprovado','revisar','cadastrado','revisar'][i%5],mes:i===9?mesAtual:mes,versao:1+(i%3),revisao:{total:8+i,head_ok:i%5===1?8+i:Math.min(8+i,i*2),head_ajustar:0,cliente_aprovadas:0,cliente_ajustes:0}},
            alertas:i%4===0?{sem_info:[],atrasadas:[],aprovar:[],total:0}:{sem_info:[],atrasadas:[],aprovar:[],total:i%3,sem_info_total:i%3===1?2:0,atrasadas_total:i%3===2?1:0,aprovar_total:i%2?3:0}}))]});}
      if(acao==='operacao')return reply(200,{ok:true,postos:[{cliente_id:'1',cliente:'Cliente demonstração',segmento:'Restaurante',meu:true,planejamento:{id:'1',estado:'ajustes',mes,versao:2},alertas:alertasDemo},
        ...['Cooperativa','Clinica','PetShop','Academia','Provedor de Internet','Sistema','Advocacia','Distribuidora de Bebidas','Varejo','Moda','Soluções empresariais','Gastronomia','Clinica laboratório',null].map((seg,i)=>({cliente_id:String(i+2),cliente:`Cliente ${String.fromCharCode(66+i)} (fictício)`,segmento:seg,meu:false,planejamento:i%3===0?null:{id:String(i+2),estado:['enviado','aprovado'][i%2],mes,versao:1}}))]});
      if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
      return reply(200,{ok:true,disponivel:true,email:false,planejamentos:[plano]});
    }
    // Captações fictícias da Produção (server/captacoes.js), só leitura.
    if(area==='captacoes'){
      const d=(n)=>{const x=new Date();x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
      if(url.searchParams.get('acao')==='pecas')return reply(200,{ok:true,pecas:[
        {id:'101',titulo:'Reels - Prato do dia',formato:'Reels',prazo:d(-12),veiculacao:d(5),briefing:'Abrir na cozinha com o chef finalizando o prato.\nFechar com o prato na mesa e o logo.',status:'Aguardo',clientes:[{id:'1',nome:'Cliente demonstração'}]},
        {id:'106',titulo:'Fotografia - A escolha do DA',formato:'Fotografia',prazo:d(-1),veiculacao:d(2),briefing:'Foto do produto em destaque.',status:'Falta Info',sem_material:true,tipo:'foto',clientes:[{id:'1',nome:'Cliente demonstração'}]},
        {id:'107',titulo:'Fotografia - A escolha do DA',formato:'Fotografia',prazo:d(3),veiculacao:d(5),briefing:'Foto do produto em destaque.',status:'Falta Info',sem_material:true,tipo:'foto',clientes:[{id:'1',nome:'Cliente demonstração'}]},
        {id:'108',titulo:'Reels - FAQ 2',formato:'Reels',prazo:d(-1),veiculacao:d(6),briefing:'',status:'Aguardo Redação',sem_material:true,tipo:'video',clientes:[{id:'2',nome:'Cliente B (fictício)'}]},
        {id:'102',titulo:'Foto - Sobremesa da casa',formato:'Fotografia',prazo:d(4),veiculacao:d(6),briefing:'',status:'Aguardo',clientes:[{id:'1',nome:'Cliente demonstração'}]},
        {id:'103',titulo:'Reels - Bastidores do atendimento',formato:'Reels',prazo:d(6),veiculacao:d(8),briefing:'Mostrar a recepção e a equipe sorrindo.',status:'Aguardo',clientes:[{id:'2',nome:'Cliente B (fictício)'}],roteiro_doc:{titulo:'Roteiros Cliente B – bastidores',link:'https://docs.google.com/document/d/demonstracao-roteiro-cliente-b/edit'}}]});
      const ag=(id,titulo,n,inicio,fim,tipo,cliente_id,cliente,extra={})=>({id,titulo,dia:d(n),inicio,fim,horario:inicio?`${inicio} às ${fim}`:'Dia inteiro · horário não informado',local:'',tipo,cliente_id,cliente,captacao_id:'',link:'',...extra});
      const proximas=[ag('g7','Captação - Cliente C - fachada',2,'10:00','11:00','captacao','3','Cliente C (fictício)'),ag('g8','Captação aula de dança',3,'07:00','08:00','captacao','','')];
      // Últimos 7 dias: uma gravação de ontem sem fechar e uma já fechada (Fechar gravação).
      const recentes=[ag('g10','Captação - Cliente demonstração - cardápio',-1,'14:00','16:00','captacao','1','Cliente demonstração'),
        ag('g11','Captação - Cliente B - depoimentos',-2,'10:00','11:00','captacao','2','Cliente B (fictício)',{captacao_id:'10'})];
      return reply(200,{ok:true,de:d(0),ate:d(6),aviso_agenda:'',clientes:[{id:'1',nome:'Cliente demonstração'},{id:'2',nome:'Cliente B (fictício)'},{id:'3',nome:'Cliente C (fictício)'}],proximas,recentes,agenda:[...proximas,...recentes,
        ag('g1','Captação - Cliente B - entrevista',0,'09:00','10:00','captacao','2','Cliente B (fictício)',{local:'Clínica'}),
        ag('g2','Reunião de pauta - Cliente B',0,'09:30','10:30','reuniao','2','Cliente B (fictício)'),
        ag('g4','Cliente demonstração - Banco de imagem',0,'15:00','16:30','captacao','1','Cliente demonstração'),
        ag('g9','Captação · Cliente demonstração · 2 peças',1,'09:00','11:00','captacao','1','Cliente demonstração',{local:'No restaurante',captacao_id:'9'}),
        ag('g5','Alinhamento da equipe',2,'08:00','08:45','reuniao','',''),
        ag('g6','Dentista Vinícius',3,'14:00','15:00','outro','',''),
        ag('g3','Banco de imagem - Cliente demonstração',4,'','','captacao','1','Cliente demonstração')],
        captacoes:[{id:'9',cliente_id:'1',cliente:'Cliente demonstração',dia:d(1),inicio:'09:00',fim:'11:00',local:'No restaurante',observacao:'Levar a luz de LED.',estado:'agendada',na_agenda:true,aviso:null,criado_por:'Operador de teste',
        pecas:[{id:'104',titulo:'Reels - Novidade do cardápio',formato:'Reels',briefing:'Close nos ingredientes, depois o prato pronto.',captacao:'captacao_agendada',gravado:true},{id:'105',titulo:'Foto - Ambiente',formato:'Fotografia',briefing:'',captacao:'captacao_agendada',gravado:false}]},
        {id:'10',cliente_id:'2',cliente:'Cliente B (fictício)',dia:d(-2),inicio:'10:00',fim:'11:00',local:'Clínica',observacao:'',estado:'gravada',na_agenda:true,evento_google:'g11',evento_do_painel:false,aviso:null,criado_por:'Operador de teste',
        drive_link:'https://drive.google.com/drive/folders/demonstracao',fechada_em:new Date(Date.now()-864e5*2+4*36e5).toISOString(),fechada_por:'Pessoa fictícia',observacao_final:'Gravamos um depoimento a mais.',
        pecas:[{id:'110',titulo:'Reels - Depoimento da paciente',formato:'Reels',captacao:'captacao_feita',gravado:true,status:'Em edição',status_cor:'#fdab3d'},{id:'111',titulo:'Reels - O que faz um nefrologista?',formato:'Reels',captacao:'captacao_feita',gravado:true,status:'Para aprovação',status_cor:'#579bfc'}]}]});
    }
    // Agenda fictícia da semana (server/agenda-producao.js), a do ícone do Escritório.
    if(area==='agenda_producao'){
      const base=url.searchParams.get('dia')||new Date().toISOString().slice(0,10);
      const d=(n)=>{const x=new Date(`${base}T12:00:00Z`);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
      const ev=(id,titulo,n,inicio,fim,tipo)=>({id,titulo,dia:d(n),inicio,fim,horario:`${inicio} às ${fim}`,local:'',tipo,captacao:tipo==='captacao',ambiguo:tipo!=='captacao',link:''});
      return reply(200,{ok:true,inicio:base,eventos:[ev('a1','Cliente demonstração - Banco de imagem',1,'09:00','10:00','captacao'),ev('a2','Reunião de pauta',1,'09:30','10:30','reuniao'),
        ev('a3','Captação - Cliente B - entrevista',2,'15:00','16:30','captacao'),ev('a4','Dentista Vinícius',3,'14:00','15:00','outro'),ev('a5','Captação - Cliente demonstração',4,'07:00','08:00','captacao')]});
    }
    // Fornecedores fictícios (area=comercial&aba=fornecedores, server/comercial.js lerFornecedores), só leitura, e o que a
    // tela lê das Impressões (ranking de entrega e as impressões do mês).
    if(area==='comercial'&&url.searchParams.get('aba')==='fornecedores'){
      if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
      const f=(id,nome,categoria,bv,contato,imp=[0,0,0],extra={})=>({id:String(id),nome,categoria,bv_percentual:bv,contato,observacoes:'',ativo:true,cidade:'Irecê',uf:'BA',telefone:'',impressoes:{abertas:imp[0],atrasadas:imp[1],entregues:imp[2]},...extra});
      return reply(200,{ok:true,categorias:[['grafica','Gráfica'],['eventos','Eventos'],['brindes','Brindes'],['audiovisual','Audiovisual'],['fotografia','Fotografia'],['midia_ooh','Mídia OOH'],['trafego','Tráfego'],['ti','TI'],['cenografia','Cenografia'],['textil','Têxtil'],['outros','Outros']].map(([id,nome])=>({id,nome})),
        fornecedores:[f(1,'Gráfica Sertão','grafica',10,'Marcos',[3,1,12],{telefone:'(74) 90000-0001',observacoes:'Entrega no sábado até o meio-dia.'}),f(2,'Print Irecê','grafica',null,'Lúcia',[1,0,4]),f(3,'Estúdio Luz','audiovisual',8,'',[0,0,0],{cidade:'',uf:''}),
          f(4,'Brindes da Chapada','brindes',null,'',[0,0,1]),f(5,'Palco & Som','eventos',12.5,'Renato',[0,0,0],{cidade:'Salvador'}),f(6,'Lona Forte','grafica',7,'Dani',[2,0,6]),f(7,'Outdoor Central','midia_ooh',15,'Paula',[0,0,0]),
          f(8,'Malharia Sol','textil',5,'Íris',[0,0,2]),f(9,'Foto Cerrado','fotografia',10,'Beto',[0,0,0]),f(10,'Gráfica Antiga','grafica',null,'',[0,0,0],{ativo:false})]});
    }
    // Creators fictícios (aba=creators, server/comercial.js lerCreators), só leitura: campanhas em andamento, uma que
    // acaba e uma que começa em até 7 dias, gente sem contato e sem nicho.
    if(area==='comercial'&&url.searchParams.get('aba')==='creators'){
      if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
      const d=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
      const k=(id,cliente,ini,fim,status)=>({id:'k'+id,cliente_nome:cliente,inicio:d(ini),fim:fim==null?null:d(fim),status,em_campanha:status==='ativa'});
      const c=(id,nome,arroba,seg,eng,nicho,cidade,contato,campanhas=[])=>({id:String(id),nome,arroba,seguidores:seg,engajamento:eng,nicho,cidade,contato,observacoes:'',campanhas,em_campanha:campanhas.some((x)=>x.em_campanha)});
      const creators=[c(1,'Lia Sabores','liasabores',48200,5.1,'Gastronomia','Irecê','(74) 90000-0101',[k(1,'Brussolo Ristorante',-10,4,'ativa'),k(2,'Hebravet',-60,-40,'encerrada')]),c(2,'Caio Fit','caiofit',31500,6.8,'Fitness','Irecê','caio@exemplo.test',[k(3,'Academia Lions',-3,25,'ativa')]),
        c(3,'Tati Moda','tatimoda',22100,3.4,'Moda','Lapão','',[k(4,'VOA',3,20,'planejada')]),c(4,'Nando do Sertão','nandosertao',125000,2.2,'Humor','Central','(74) 90000-0104'),c(5,'Bia Casa','',9800,null,'','Irecê',''),
        c(6,'Rafa Pets','rafapets',15400,7.9,'Pets','Irecê','(74) 90000-0106'),c(7,'Dona Zefa','donazefa',6200,9.3,'Gastronomia','João Dourado','(74) 90000-0107'),c(8,'Léo Tech','leotech',18900,4,'Tecnologia','Irecê','leo@exemplo.test')];
      return reply(200,{ok:true,aba:'creators',pode:{ver_dinheiro:true,editar_comercial:true,editar_pacotes:true},creators,campanhas_disponivel:true,opcoes:{nichos:['Fitness','Gastronomia','Humor','Moda','Pets','Tecnologia'],cidades:['Central','Irecê','João Dourado','Lapão']}});
    }
    // O que a ficha do cliente lê da Carteira e de Finanças (contrato, custo, margem), um caso de cada: conta que fecha (1),
    // zona crítica e pagamento em atraso (3), sem pacote (2); os outros sem contrato. Só GET; dinheiro só com DEMO_DONO=1.
    // CRM e funil do Comercial: um caso de cada (proposta parada, enviada há pouco, retorno vencido, lead do formulário,
    // proposta do SDR, sem responsável, ganho, perdido com e sem detalhe). Só leitura; valores só com DEMO_DONO=1.
    if(area==='crm'&&req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
    // Produtos e pacotes e Orçamentos do Comercial: um caso de cada (mensal, avulso, sem preço, inativo, zona crítica,
    // margem média e boa; rascunho, enviado, a vencer, vencido, aprovado, recusado, com desconto, item de pacote inativo).
    // As séries do Comercial: abertas por dia (60 dias) e a carga de cada cargo (dia a dia e por mês).
    if(area==='series'&&url.searchParams.get('para')==='comercial'&&req.method==='GET'){
      const dia=(n)=>{const d=new Date(Date.now()-3*3600e3+n*864e5);return d.toISOString().slice(0,10);},pontos=(n,f)=>Array.from({length:n},(_,k)=>({dia:dia(k-n+1),valor:Math.max(0,Math.round(f(k)))}));
      const porMes=(p)=>{const m=new Map();for(const x of p)m.set(x.dia.slice(0,7),{...x,mes:x.dia.slice(0,7)});return[...m.values()];},cg=Object.fromEntries([['criacao',34],['atendimento',9],['agendamento',0],['producao',17],['gestao',80]].map(([c,b],i)=>{const p=pontos(200,(k)=>b+Math.sin((k+i*9)/11)*b*0.25+k*b/900);return[c,{sujeito:c,pontos:p,meses:porMes(p),origens:[]}];}));
      return reply(200,{ok:true,carga:cg,abertas:{sujeito:'funil',pontos:pontos(60,(k)=>6+k/8+Math.sin(k/5)*2),origens:[]},leads:{sujeito:'funil',pontos:[],origens:[]}});
    }
    if(area==='comercial'&&['pacotes','orcamentos'].includes(url.searchParams.get('aba'))&&req.method==='GET'){
      const dono=process.env.DEMO_DONO==='1',dia=(n)=>{const d=new Date(Date.now()-3*3600e3+n*864e5);return d.toISOString().slice(0,10);},pode={ver_dinheiro:dono,editar_comercial:true,editar_pacotes:dono};
      const pk=(id,nome,tipo,preco,horas,custo_hora,captacoes,entregas,carga,ativo=true)=>{const custo=horas*custo_hora+captacoes*250,margem=preco-custo,pct=preco>0?Math.round(margem/preco*1000)/10:null;return{id:String(id),nome,tipo,preco,entregas,carga,ativo,versao:'1',...(dono?{horas,custo_hora,captacoes,custo_captacao:250,custo,margem,margem_percentual:pct,zona_critica:preco>0?margem<preco*0.2:custo>0}:{})};};
      const PK=[pk(1,'Presença completa','recorrente',4200,30,55,2,['16 posts','12 stories','4 reels','Gestão de tráfego','Relatório mensal'],{criacao:16,atendimento:2,agendamento:16,gestao:1}),pk(2,'Redes essenciais','recorrente',1900,24,55,1,['8 posts','8 stories','Relatório mensal'],{criacao:8,atendimento:1,agendamento:8}),pk(3,'Tráfego pago','recorrente',1500,14,60,0,['Gestão de campanhas','Relatório quinzenal'],{gestao:1,atendimento:1}),
        pk(4,'Vídeo institucional','avulso',6000,40,70,4,['Roteiro','1 diária de captação','Edição com 2 rodadas de ajuste'],{producao:3,criacao:1}),pk(5,'Identidade visual','avulso',3800,36,60,0,['Logo','Paleta e tipografia','Manual de marca'],{criacao:6}),pk(6,'Site institucional','avulso',0,50,60,0,[],{}),pk(7,'Plano Start (antigo)','recorrente',900,10,55,0,['4 posts'],{criacao:4},false)];
      const capacidade={capacidades:{criacao:160,atendimento:40,agendamento:160,producao:20,gestao:110},pessoas:[['68035537','gestao'],['68997024','atendimento'],['71130408','criacao'],['100482777','criacao'],['68036697','producao']].map(([id,cargo])=>({id,cargo})),cargos:[['criacao','Criação'],['atendimento','Atendimento'],['agendamento','Agendamento'],['producao','Produção'],['gestao','Gestão']].map(([id,nome])=>({id,nome}))};
      if(url.searchParams.get('aba')==='pacotes')return reply(200,{ok:true,aba:'pacotes',pode,pacotes:PK,capacidade,produtos:{campeao:{pacote_id:'1',nome:'Presença completa',ganhos:3,...(dono?{receita:11900}:{})},ganhos:5,...(dono?{ticket_medio_mensal:2500,ticket_medio_avulso:null}:{})}});
      const it=(id,q=1)=>{const p=PK.find(x=>x.id===String(id));return{pacote_id:p.id,nome:p.nome,tipo:p.tipo,preco:p.preco,entregas:p.entregas,carga:p.carga,quantidade:q};};
      const orc=(id,cliente,status,itens,validade,criado,x={})=>{const pct=x.desconto_percentual||0,c=(t)=>itens.filter(i=>(i.tipo==='recorrente')===t).reduce((s,i)=>s+Math.round(i.preco*100)*i.quantidade,0),r=c(true),a=c(false),dr=Math.round(r*pct/100),da=Math.round(a*pct/100);
        return{id:String(id),cliente_nome:cliente,itens,desconto_percentual:pct,validade:dia(validade),status,criado_em:dia(criado)+'T15:00:00Z',criado_por_nome:'Paulo Martins',aprovado_em:null,aprovado_dia:null,aprovado_fonte:null,...x,totais:{desconto_percentual:pct,subtotal_recorrente:r/100,subtotal_avulso:a/100,desconto:(dr+da)/100,total_recorrente:(r-dr)/100,total_avulso:(a-da)/100,total:(r-dr+a-da)/100}};};
      const OR=[orc(108,'Pet Shop Amigo Fiel','rascunho',[it(2)],15,0),orc(107,'Clínica Sorriso','enviado',[it(1),it(3)],12,-3),orc(106,'Supermercado Bom Preço de Irecê','enviado',[it(1),it(4)],3,-12,{desconto_percentual:10}),orc(105,'Ótica Visão','enviado',[it(2)],0,-15),orc(104,'Auto Peças Central','enviado',[it(4),it(5)],-4,-19),
        orc(103,'Imobiliária Lar Feliz','aceito',[it(1)],5,-18,{aprovado_dia:dia(-3),aprovado_em:dia(-3)+'T14:00:00Z',aprovado_fonte:'registro'}),orc(102,'Padaria Pão Quente','aceito',[it(2),it(3)],-30,-70,{aprovado_dia:dia(-60),aprovado_fonte:'atualizado_em'}),orc(101,'Loja de Móveis Conforto','recusado',[it(1),it(7,2)],-20,-40)];
      const id=url.searchParams.get('id');
      if(id){const o=OR.find(x=>x.id===id);return o?reply(200,{ok:true,aba:'orcamentos',pode,orcamento:{...o,oportunidade_id:null,observacoes:'Início no primeiro dia útil do mês seguinte à assinatura.\nPagamento no dia 10.'}}):reply(404,{error:'Orçamento não encontrado.'});}
      return reply(200,{ok:true,aba:'orcamentos',pode,orcamentos:OR,oportunidades:[{id:'5',nome:'Pizzaria Forno a Lenha',etapa:'reuniao'},{id:'4',nome:'Ótica Visão',etapa:'reuniao'},{id:'13',nome:'Restaurante Sabor da Terra',etapa:'follow_up'}],pacotes:PK.filter(p=>p.ativo&&p.preco>0).map(({id,nome,tipo,preco,entregas,carga,ativo,versao})=>({id,nome,tipo,preco,entregas,carga,ativo,versao})),capacidade});
    }
    if(area==='comercial'&&url.searchParams.get('aba')==='funil'&&req.method==='GET'){
      const dono=process.env.DEMO_DONO==='1',dia=(n)=>{const d=new Date(Date.now()-3*3600e3+n*864e5);return d.toISOString().slice(0,10);},mes=/^\d{4}-\d{2}$/.test(url.searchParams.get('mes')||'')?url.searchParams.get('mes'):dia(0).slice(0,7),tipo=url.searchParams.get('periodo')==='anual'?'anual':'mensal',doMes=mes===dia(0).slice(0,7);
      const mesAntes=(n)=>{const d=new Date(Date.UTC(Number(mes.slice(0,4)),Number(mes.slice(5,7))-1-n,1));return d.toISOString().slice(0,7);},sem=(o)=>{if(dono)return o;const{mrr,avulso,total,...r}=o;return r;};
      const ET=[['empresa','Empresa'],['qualificacao','Qualificação'],['abordagem_proposta','Abordagem proposta'],['aprovada','Aprovada'],['contato_feito','Contato feito'],['reuniao','Reunião'],['proposta_comercial','Proposta comercial'],['follow_up','Follow-up'],['ganho','Ganho'],['perdido','Perdido']].map(([id,nome])=>({id,nome}));
      const FS=[{id:'novo',nome:'Novo',etapas:['empresa','qualificacao','abordagem_proposta','aprovada']},{id:'primeiro_contato',nome:'Primeiro contato',etapas:['contato_feito']},{id:'apresentacao',nome:'Apresentação',etapas:['reuniao']},{id:'proposta',nome:'Proposta',etapas:['proposta_comercial']},{id:'follow_up',nome:'Follow-up',etapas:['follow_up']},{id:'ganho',nome:'Ganho',etapas:['ganho']},{id:'perdido',nome:'Perdido',etapas:['perdido']}];
      const o=(id,nome,etapa,x={})=>({id:String(id),nome,etapa,versao:'1',valor_mensal:0,valor_avulso:0,pacote_id:null,proxima_acao:'',proxima_acao_data:null,responsavel_nome:'Paulo Martins',aprovada_por:null,criado_por_nome:'Paulo Martins',origem:null,origem_tipo:'manual',criado_dia:dia(-20),...x});
      let ops=[o(1,'Supermercado Bom Preço de Irecê','proposta_comercial',{valor_mensal:4200,pacote_id:'1',proxima_acao:'Ligar',proxima_acao_data:dia(-4)}),o(2,'Clínica Sorriso','proposta_comercial',{valor_mensal:2800.5,pacote_id:'2',responsavel_nome:'Vinícius Rocha'}),o(3,'Auto Peças Central','proposta_comercial',{valor_avulso:6000,responsavel_nome:'Ewerton Lima'}),
        o(4,'Ótica Visão','reuniao',{proxima_acao:'Reunião de apresentação da proposta',proxima_acao_data:dia(2),responsavel_nome:'Vinícius Rocha'}),o(5,'Pizzaria Forno a Lenha','reuniao',{proxima_acao:'Ligar',proxima_acao_data:dia(0)}),o(6,'Loja Bella Moda','contato_feito',{responsavel_nome:'Ewerton Lima',criado_dia:dia(-9)}),o(7,'Academia Corpo Ativo','contato_feito',{responsavel_nome:null,criado_dia:dia(-6)}),
        o(8,'Farmácia Popular do Centro','abordagem_proposta',{origem_tipo:'sdr',responsavel_nome:null,criado_dia:dia(-2)}),o(9,'Construtora Horizonte','abordagem_proposta',{origem_tipo:'sdr',responsavel_nome:null,criado_dia:dia(-1)}),o(10,'Pet Shop Amigo Fiel','empresa',{origem:'formulario',origem_tipo:'formulario',responsavel_nome:null,criado_dia:dia(0)}),o(11,'Escola Pequeno Príncipe','qualificacao',{criado_dia:dia(-3)}),o(12,'Hotel Chapada','aprovada',{aprovada_por:'Paulo Martins',origem_tipo:'sdr',criado_dia:dia(-5)}),
        o(13,'Restaurante Sabor da Terra','follow_up',{valor_mensal:1900,pacote_id:'2',proxima_acao:'Retorno do dono',proxima_acao_data:dia(1),responsavel_nome:'Ewerton Lima'}),
        o(14,'Imobiliária Lar Feliz','ganho',{valor_mensal:3500,pacote_id:'1',ganho_dia:dia(-3)}),o(15,'Padaria Pão Quente','ganho',{valor_mensal:1500,pacote_id:'2',ganho_dia:dia(-40),responsavel_nome:'Vinícius Rocha'}),
        o(16,'Loja de Móveis Conforto','perdido',{etapa_antes_perda:'proposta_comercial',motivo_perda:'preco',motivo_texto:'Achou caro para o momento',valor_mensal:2600}),o(17,'Salão Beleza Pura','perdido',{etapa_antes_perda:'reuniao',motivo_perda:'sem_retorno',motivo_texto:''}),o(18,'Posto Estrada Real','perdido',{etapa_antes_perda:'proposta_comercial',motivo_perda:'preco',motivo_texto:''}),o(19,'Sorveteria Gelato','perdido',{etapa_antes_perda:'contato_feito',motivo_perda:'fechou_com_outro',motivo_texto:'Fechou com agência de Salvador'})];
      const ab=ops.filter(x=>x.etapa!=='ganho'&&x.etapa!=='perdido'),soma=(l,c)=>l.reduce((t,x)=>t+(x[c]||0),0),mensal=soma(ab,'valor_mensal'),avulso=soma(ab,'valor_avulso');
      if(!dono)ops=ops.map(({valor_mensal,valor_avulso,...r})=>r);
      const prog=[{id:'mrr',nome:'MRR (recorrente)',tipo:'dinheiro',meta:12000,realizado:3500,percentual:29.2,barra:29.2,falta:8500,batida:false},{id:'avulso',nome:'Avulso',tipo:'dinheiro',meta:0,realizado:0,percentual:null,barra:0,falta:null,batida:false},{id:'negocios',nome:'Negócios fechados',tipo:'numero',meta:4,realizado:1,percentual:25,barra:25,falta:3,batida:false},{id:'leads',nome:'Leads novos',tipo:'numero',meta:20,realizado:7,percentual:35,barra:35,falta:13,batida:false}];
      return reply(200,{ok:true,aba:'funil',pode:{ver_dinheiro:dono,editar_comercial:true,editar_pacotes:dono},etapas:ET,fases:FS,motivos:[['preco','Preço'],['sem_retorno','Sem retorno'],['fechou_com_outro','Fechou com outro'],['sem_verba','Sem verba'],['timing','Timing'],['outro','Outro']].map(([id,nome])=>({id,nome})),oportunidades:ops,
        resumo:{total:ops.length,em_negociacao:dono?{quantidade:ab.length,mensal,avulso}:{quantidade:ab.length},taxa_ganho:33.3,motivos_perda:[{id:'preco',nome:'Preço',quantidade:2,percentual:50},{id:'sem_retorno',nome:'Sem retorno',quantidade:1,percentual:25},{id:'fechou_com_outro',nome:'Fechou com outro',quantidade:1,percentual:25}]},
        pacotes:[{id:'1',nome:'Presença completa',tipo:'recorrente',preco:4200,carga:{criacao:16,atendimento:2,agendamento:16,gestao:1}},{id:'2',nome:'Redes essenciais',tipo:'recorrente',preco:1900,carga:{criacao:8,atendimento:1,agendamento:8}}],valor_disponivel:true,capacidade:{capacidades:{criacao:160,atendimento:40,agendamento:160,producao:20,gestao:110},pessoas:[['68035537','gestao'],['68997024','atendimento'],['71130408','criacao'],['100482777','criacao'],['68036697','producao']].map(([id,cargo])=>({id,cargo})),cargos:[['criacao','Criação'],['atendimento','Atendimento'],['agendamento','Agendamento'],['producao','Produção'],['gestao','Gestão']].map(([id,nome])=>({id,nome}))},
        produtos:{campeao:{pacote_id:'1',nome:'Presença completa',ganhos:3,...(dono?{receita:11900}:{})},ganhos:5,...(dono?{ticket_medio_mensal:2500,ticket_medio_avulso:null}:{})},
        mes:{periodo:{tipo,mes,rotulo:tipo==='anual'?mes.slice(0,4):mes},hoje:dia(0),kpis:{atual:sem({leads:7,propostas:3,negocios:1,mrr:3500,avulso:0}),anterior:sem({leads:5,propostas:4,negocios:2,mrr:5000,avulso:1200})},
          ranking:{linhas:[sem({posicao:1,nome:'Paulo Martins',quantidade:1,mrr:3500,avulso:0,total:3500,pelo_cadastro:0}),sem({posicao:2,nome:'Vinícius Rocha',quantidade:1,mrr:1500,avulso:0,total:1500,pelo_cadastro:1})],sem_atribuicao:sem({quantidade:1,mrr:900,avulso:0})},
          series:[5,4,3,2,1,0].map((n,k)=>sem({mes:mesAntes(n),leads:[3,6,4,8,5,7][k],propostas:[1,2,2,4,4,3][k],negocios:[0,1,1,3,2,1][k],mrr:[0,1900,2600,7400,5000,3500][k],avulso:[0,0,1500,0,1200,0][k]})),config_disponivel:true,aviso_config:'',
          formulario:{ativo:true,gerado_em:dia(-30)+'T12:00:00Z',...(dono?{token:'demoTokenDoFormularioDeLeads00001'}:{})},
          leads_formulario:[{id:'10',nome:'Pet Shop Amigo Fiel',etapa:'empresa',criado_em:dia(0)+'T13:10:00Z',contato:{nome:'Mariana Souza',empresa:'Pet Shop Amigo Fiel',whatsapp:'74999990001',cidade:'Irecê',interesse:'Gestão de redes sociais',mensagem:'Quero começar a postar todo dia e não tenho tempo.'}},{id:'21',nome:'João Pedro',etapa:'perdido',criado_em:dia(-9)+'T18:40:00Z',contato:{nome:'João Pedro',empresa:'',whatsapp:'5574988880002',cidade:'Lapão',interesse:'',mensagem:''}}],
          ...(dono?{metas_por_mes:{[mes]:{mrr:12000,avulso:0,negocios:4,leads:20}}}:{}),
          metas_pessoa:{disponivel:true,aviso:'',linhas:[{pessoa_id:'1',nome:'Paulo Martins',realizado:sem({negocios:1,mrr:3500,avulso:0,leads:3}),progresso:[{id:'negocios',nome:'Negócios fechados',tipo:'numero',meta:2,realizado:1,percentual:50,barra:50,falta:1,batida:false}]},{pessoa_id:'3',nome:'Ewerton Lima',realizado:sem({negocios:0,mrr:0,avulso:0,leads:4}),progresso:[{id:'leads',nome:'Leads novos',tipo:'numero',meta:8,realizado:4,percentual:50,barra:50,falta:4,batida:false}]}],...(dono?{do_mes:{1:{negocios:2},3:{leads:8}},pessoas:[{id:1,nome:'Paulo Martins'},{id:2,nome:'Vinícius Rocha'},{id:3,nome:'Ewerton Lima'},{id:4,nome:'Deivid Santos'},{id:5,nome:'Beatriz Alves'}]}:{})},propostas:[{oportunidade_id:'1',dia:dia(-12)},{oportunidade_id:'2',dia:dia(-2)},{oportunidade_id:'3',dia:dia(-7)}],progresso:dono?prog:prog.filter(x=>x.tipo==='numero'),valores:dono}});
    }
    if(area==='carteira'&&req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
    if(area==='carteira'&&req.method==='GET'){const ETAPAS_OB=[{id:'cadastro',nome:'Cadastro',itens:[{id:'ficha',texto:'Ficha completa'},{id:'drive',texto:'Pasta no Drive'}]},{id:'kickoff',nome:'Questionário e kickoff',itens:[{id:'questionario',texto:'Questionário respondido'},{id:'reuniao',texto:'Reunião de kickoff'}]},{id:'acessos',nome:'Acessos',itens:[{id:'redes',texto:'Acessos das redes'}]},{id:'primeiro',nome:'Primeiro mês',itens:[{id:'planejamento',texto:'Planejamento aprovado'}]}];
      const quando=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString();};
      const obDemo=(id,cliente,atual,dias,o)=>{const k=atual?ETAPAS_OB.findIndex((e)=>e.id===atual):ETAPAS_OB.length;return {cliente_id:id,cliente,iniciado_em:quando(-30),encerrado_em:o.encerrado!=null?quando(o.encerrado):null,
        etapas:Object.fromEntries(ETAPAS_OB.map((e,n)=>[e.id,{responsavel_id:o.semDono&&n===k?null:'1',feitos:Object.fromEntries(e.itens.filter((_,m)=>n<k||(n===k&&m===0&&k>0)).map((i)=>[i.id,{em:quando(-20+n*3),por_id:'1',por:'Operador de teste'}]))}])),
        situacao:{concluido:!atual,pct:Math.round((k/ETAPAS_OB.length)*100),atual:atual?{id:atual,nome:ETAPAS_OB[k].nome,responsavel_id:o.semDono?null:'1',dias_parada:dias}:null,
          etapas:ETAPAS_OB.map((e,n)=>({id:e.id,nome:e.nome,total:e.itens.length,feitos:n<k?e.itens.length:(n===k&&k>0?1:0),concluida:n<k,responsavel_id:o.semDono&&n===k?null:'1',concluida_em:n<k?quando(-26+n*4):null,dias_parada:n===k?dias:null}))}};};
      const dono=process.env.DEMO_DONO==='1',dd=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
      const mesAtras=(n)=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-n);return x.toISOString().slice(0,8)+'01';};
      return reply(200,{ok:true,dia:dd(0),admin:true,pode:{contratos:dono,churn:dono,etapas:true,onboarding_todos:true,ver_dinheiro:dono},pessoas:[pessoa],
        // A base (entrada e valor) e três meses guardados, para a Saúde mostrar tempo de casa, contas por head e a média mês a mês.
        clientes:CLIENTES_DEMO.map((c,i)=>({id:String(c.id),nome:c.nome,ativo:c.ativo!==false,entrada:dd(-(90+i*40)),entrada_fonte:i%3?'cadastro':'contrato',saida:null,saida_fonte:null,valor:dono?(i%4===3?null:1800+i*300):null,motivo_saida:''})).concat([
          {id:'901',nome:'Padaria Central',ativo:false,entrada:dd(-420),entrada_fonte:'cadastro',saida:dd(-6),saida_fonte:'registro',valor:dono?2200:null,motivo_saida:''},
          {id:'902',nome:'Clínica Sorriso',ativo:false,entrada:dd(-200),entrada_fonte:'contrato',saida:dd(-3),saida_fonte:'ultima_peca',valor:dono?1500:null,motivo_saida:'Disse que ia pausar o marketing.'},
          {id:'903',nome:'Auto Peças Irecê',ativo:false,entrada:dd(-500),entrada_fonte:'historico',saida:dd(-95),saida_fonte:'desativacao',valor:dono?1800:null,motivo_saida:''}]),
        churn:{disponivel:true,registros:[{id:'c1',cliente_id:'901',saiu_em:dd(-6),tipo:'cancelamento',motivo:'preco',detalhe:'Cortou a verba de marketing.',receita_mensal:dono?2200:null,registrado_em:new Date().toISOString()},{id:'c2',cliente_id:'903',saiu_em:dd(-95),tipo:'nao_renovou',motivo:'resultado',detalhe:'',receita_mensal:dono?1800:null,registrado_em:new Date().toISOString()}]},
        opcoes:{contrato_status:['ativo','negociando','aviso_previo','encerrado'],churn_tipos:['cancelamento','nao_renovou','pausa'],churn_motivos:['preco','resultado','atendimento','fechou_empresa','internalizou','outro']},
        historico:{disponivel:true,meses:[{mes:mesAtras(3),media:61,clientes:14,alto:3},{mes:mesAtras(2),media:57,clientes:15,alto:4},{mes:mesAtras(1),media:52,clientes:15,alto:5}]},
        etapas:ETAPAS_OB,etapas_padrao:ETAPAS_OB,meus_clientes:['1'],atendimento:false,
        sinais:null,clima:{disponivel:false},onboarding:{disponivel:true,clientes:[obDemo('12','Mangaba AI','kickoff',9,{}),obDemo('14','VOA','cadastro',2,{}),obDemo('5','ConectaSim','cadastro',0,{semDono:true}),obDemo('8','DiaLab',null,0,{}),obDemo('10','Hebravet',null,0,{encerrado:-4})]},contratos:{disponivel:true,lista:[{cliente_id:'1',valor_mensal:dono?4500:null,inicio:dd(-300),renovacao:dd(65),status:'ativo',observacao:''},
        {cliente_id:'3',valor_mensal:dono?2800:null,inicio:dd(-347),renovacao:dd(18),status:'ativo',observacao:'Reajuste combinado para março.'},{cliente_id:'2',valor_mensal:dono?1900:null,inicio:dd(-40),renovacao:null,status:'ativo',observacao:''}]}});}
    // A meta da nota média (server: area=metas) e a série dia a dia: a demo lê; gravar a meta é recusado.
    if(area==='metas'){if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});return reply(200,{ok:true,disponivel:true,carteira_nota:60,agentes_acerto:null,pode_editar:process.env.DEMO_DONO==='1'});}
    if(area==='comercial'&&url.searchParams.get('aba')==='financas'&&req.method==='GET'){if(process.env.DEMO_DONO!=='1')return reply(403,{error:'O financeiro é só dos donos.'});
      return reply(200,{aba:'financas',pode:{ver_dinheiro:true,editar_comercial:true,editar_pacotes:true},fonte:'demo',zona_critica:20,pacotes:[],resumo:{},clientes:[
        {cliente_id:'1',cliente_nome:'Academia Lions',valor_mensal:4500,pacote_id:'1',status_pagamento:'em_dia',observacao:'',pacote_nome:'Plus',pacote_preco:4500,custo:2790,margem:1710,margem_percentual:38,zona_critica:false,sem_pacote:false},
        {cliente_id:'3',cliente_nome:'Antonov',valor_mensal:2800,pacote_id:'2',status_pagamento:'atrasado',observacao:'',pacote_nome:'Essencial',pacote_preco:2800,custo:2460,margem:340,margem_percentual:12,zona_critica:true,sem_pacote:false},
        {cliente_id:'2',cliente_nome:'Alpha1',valor_mensal:1900,pacote_id:null,status_pagamento:'em_dia',observacao:'',pacote_nome:null,pacote_preco:null,custo:null,margem:null,margem_percentual:null,zona_critica:false,sem_pacote:true}]});}
    // Impressões fictícias (server/impressoes.js ler): um caso de cada — atrasada na gráfica, pronta para retirar, sem
    // gráfica com sugestão, com cotações para fechar, entregues no mês (uma fora do prazo), antiga e cancelada; o Nestor
    // com um impresso aguardando e duas regras. Só leitura.
    if(area==='impressoes'){
      if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
      const d=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);}, em=(n,h)=>{const x=new Date();x.setDate(x.getDate()+n);x.setHours(h,0,0,0);return x.toISOString();};
      const etapas=[['arte','Arte'],['orcamento','Orçamento'],['aprovado','Aprovado pelo cliente'],['arquivo_enviado','Arquivo enviado'],['em_impressao','Em impressão'],['pronto','Pronto para retirada'],['entregue','Entregue'],['cancelado','Cancelado']].map(([id,nome])=>({id,nome}));
      const F={1:'Gráfica Sertão',2:'Print Irecê',6:'Lona Forte'}, hoje=d(0);
      const rank=[{fornecedor_id:'1',nome:'Gráfica Sertão',categoria:'grafica',cidade:'Irecê',local:true,entregues:12,pontualidade:0.92,prazo_medio_dias:4,motivo:'Irecê/BA · 12 entregas · 92% no prazo · 4 dias em média'},{fornecedor_id:'6',nome:'Lona Forte',categoria:'grafica',cidade:'Irecê',local:true,entregues:6,pontualidade:1,prazo_medio_dias:3,motivo:'Irecê/BA · 6 entregas · 100% no prazo · 3 dias em média'},{fornecedor_id:'2',nome:'Print Irecê',categoria:'grafica',cidade:'Irecê',local:true,entregues:4,pontualidade:0.5,prazo_medio_dias:6,motivo:'Irecê/BA · 4 entregas · 50% no prazo · 6 dias em média'}];
      const sug=rank.map((r)=>({fornecedor_id:r.fornecedor_id,nome:r.nome,motivo:r.motivo}));
      const imp=(id,titulo,cliente,etapa,forn,prev,o={})=>{const fechada=['entregue','cancelado'].includes(etapa),previsao=prev==null?null:d(prev);return {id:String(id),titulo,cliente_id:cliente?'1':null,cliente_nome:cliente,projeto_id:null,projeto_nome:null,conteudo_id:null,demanda_status:null,fornecedor_id:forn?String(forn):null,fornecedor_nome:forn?F[forn]:null,
        material:'Adesivo vinil',quantidade:500,especificacao:'',arquivo_url:'',etapa,responsavel:null,responsavel_nome:null,pedido_em:forn?d(-6):null,previsao,entregue_em:null,valor:null,observacao:'',atrasada:!fechada&&Boolean(previsao)&&previsao<hoje,
        eventos:[{de:null,para:'arte',nota:'',autor_nome:'Operador de teste',em:em(-9,9)},...(etapa!=='arte'?[{de:'arte',para:etapa==='cancelado'?'cancelado':'orcamento',nota:etapa==='cancelado'?'O cliente desistiu da campanha.':'Arte concluída na esteira',autor_nome:etapa==='cancelado'?'Operador de teste':null,em:em(-7,14)}]:[])],cotacoes:[],sugestao:!forn&&['arte','orcamento','aprovado'].includes(etapa)?sug:[],...o};};
      const impressoes=[imp(1,'Lona da fachada','Academia Lions','em_impressao',1,-3,{valor:1800,quantidade:2,material:'Lona 440g'}),imp(2,'Cartão de visita','Brussolo Ristorante','pronto',2,1,{valor:320,quantidade:1000,material:'Couchê 300g'}),imp(3,'Adesivo da vitrine','VOA','orcamento',null,6,{conteudo_id:'2001',demanda_status:'Em Andamento'}),
        imp(4,'Sacola kraft','Hebravet','orcamento',null,12,{quantidade:300,material:'Kraft',cotacoes:[{id:'c1',impressao_id:'4',fornecedor_id:'2',fornecedor_nome:'Print Irecê',valor:980,prazo_dias:6,observacao:'',escolhida:false},{id:'c2',impressao_id:'4',fornecedor_id:'1',fornecedor_nome:'Gráfica Sertão',valor:860,prazo_dias:8,observacao:'frete incluso',escolhida:false}].sort((a,b)=>a.valor-b.valor)}),
        imp(5,'Folder do evento','Alpha1','arte',null,null,{quantidade:2000,material:'Couchê 150g'}),imp(6,'Banner do balcão','Gonzalez','arquivo_enviado',6,4,{valor:920,quantidade:1,material:'Lona'}),imp(7,'Crachás da equipe',null,'aprovado',1,9,{valor:150,quantidade:30,material:'PVC'}),
        imp(8,'Panfleto da promoção','Copirecê','entregue',1,-8,{valor:650,quantidade:5000,entregue_em:d(-9)}),imp(9,'Tag de roupa','VOA','entregue',2,-6,{valor:210,quantidade:800,entregue_em:d(-4)}),imp(10,'Cardápio de mesa','Brussolo Ristorante','entregue',6,-3,{valor:480,quantidade:40,entregue_em:d(-3)}),
        imp(11,'Faixa de inauguração','Mangaba AI','cancelado',null,-12)];
      const abertas=impressoes.filter((i)=>!['entregue','cancelado'].includes(i.etapa));
      return reply(200,{ok:true,hoje,gestao:true,todas:url.searchParams.get('todas')==='1',etapas,impressoes,clientes:[{id:'1',nome:'Academia Lions'},{id:'2',nome:'Brussolo Ristorante'},{id:'3',nome:'VOA'}],
        fornecedores:[{id:'1',nome:'Gráfica Sertão',categoria:'grafica',cidade:'Irecê',uf:'BA',telefone:''},{id:'6',nome:'Lona Forte',categoria:'grafica',cidade:'Irecê',uf:'BA',telefone:''},{id:'2',nome:'Print Irecê',categoria:'grafica',cidade:'Irecê',uf:'BA',telefone:''}],
        pessoas:[{id:'1',nome:'Operador de teste'},{id:'71130408',nome:'Bia Design'}],projetos:[{id:'1',nome:'Inauguração da loja',cliente_id:'3'}],
        resumo:{abertas:abertas.length,atrasadas:abertas.filter((i)=>i.atrasada).length,semFornecedor:abertas.filter((i)=>!i.fornecedor_id).length,porEtapa:{}},
        porFornecedor:[{fornecedor_id:'1',nome:'Gráfica Sertão',abertas:2,atrasadas:1,entregues:1,prazo_medio_dias:4},{fornecedor_id:'2',nome:'Print Irecê',abertas:1,atrasadas:0,entregues:1,prazo_medio_dias:6},{fornecedor_id:'6',nome:'Lona Forte',abertas:1,atrasadas:0,entregues:1,prazo_medio_dias:3}],ranking:rank,
        regras:[{id:'1',nome:'Impresso de arte simples',palavras:['adesivo','tag','cartão'],responsavel:'71130408',responsavel_nome:'Bia Design',prazo_dias:2,fornecedor_id:'1',fornecedor_nome:'Gráfica Sertão',observacao:'',ordem:10,ativa:true},{id:'2',nome:'Padrão',palavras:[],responsavel:null,responsavel_nome:null,prazo_dias:3,fornecedor_id:null,fornecedor_nome:null,observacao:'',ordem:100,ativa:true}],regras_ligadas:true,
        aguardando:[{conteudo_id:'2001',titulo:'Impresso - Adesivo da vitrine',formato:'Impresso',briefing:'',prazo:d(6),veiculacao:null,status:'Nova Demanda',cliente:'VOA',impressao_id:'3',material:'Adesivo vinil',proposta:{regra_id:'1',regra:'Impresso de arte simples',responsavel:'Bia Design',prazo:null,prazo_dias:2,fornecedor:'Gráfica Sertão',observacao:''}}]});
    }
    // Roteiros fictícios da Produção (server/roteiros.js), só leitura.
    if(area==='roteiros'){
      if(req.method==='POST')return reply(403,{error:'A demonstração não grava.'});
      const d=(n)=>{const x=new Date();x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
      const doc=(n)=>`https://docs.google.com/document/d/demonstracao-roteiro-${n}/edit`;
      if(url.searchParams.get('acao')==='candidatos')return reply(200,{ok:true,candidatos:[
        {id:'201',titulo:'Reels - Bastidores da cozinha',formato:'Reels',veiculacao:d(3),status:'Finalizado',status_cor:'#00c875',ligado:true,sugerido:true},
        {id:'202',titulo:'Reels - O prato do chef',formato:'Reels',veiculacao:d(9),status:'Em produção',status_cor:'#fdab3d',ligado:false,sugerido:true},
        {id:'203',titulo:'Card - Horário de funcionamento',formato:'Card',veiculacao:d(11),status:'Pode fazer',status_cor:'#579bfc',ligado:false,sugerido:false}]});
      return reply(200,{ok:true,clientes:[{id:'1',nome:'Cliente demonstração'},{id:'2',nome:'Cliente B (fictício)'}],roteiros:[
        {id:'1',doc_id:'demo1',titulo:'Roteiro de captação: chef na cozinha',cliente_id:'1',cliente:'Cliente demonstração',criado_em:d(-2),origem:'drive',link:doc(1),
          pecas:['Entrevista com o chef','Montagem dos pratos','Salão durante o serviço'],
          conteudos:[{id:'201',titulo:'Reels - Bastidores da cozinha',formato:'Reels',veiculacao:d(3),status:'Finalizado',status_cor:'#00c875'},{id:'204',titulo:'Fotografia - Prato principal',formato:'Fotografia',veiculacao:d(5),status:'Aprovação',status_cor:'#a25ddc'}]},
        {id:'2',doc_id:'demo2',titulo:'Roteiros Cliente B – bastidores',cliente_id:'2',cliente:'Cliente B (fictício)',criado_em:d(-6),origem:'importado',link:doc(2),pecas:['Reels 1: A recepção','Reels 2: A equipe'],conteudos:[]},
        {id:'3',doc_id:'demo3',titulo:'Roteiro de stories: reta final',cliente_id:null,cliente:null,criado_em:d(-40),origem:'importado',link:doc(3),pecas:[],conteudos:[]}]});
    }
    if(area==='notificacoes')return reply(200,{ok:true,notificacoes:[],nao_lidas:0});
    return reply(200,{ok:true,pessoas:[],clientes:[],acessos:[],automacoes:[],snapshots:[],colunas:[],opcoes:[],captacao:[],catalogos:{status:[],captacao:[],grupos:[],pessoas:[],formatos:[]}});
  }
  return reply(200,{ok:true,itens:[],items:[],eventos:[],snapshots:[],data: { boards: [] }});
}

// Dados explicitamente fictícios, exclusivos da revisão local da aba Trabalho.
// O time de criação na demonstração (visão Criação do Hoje): os ids são os da configuração (vybe-config.js), os nomes são
// fictícios. Peças abertas com carga desigual (uma pessoa acima do limite), paradas com a data chegando, em ajuste, em
// aprovação, e entregas dos últimos 90 dias para a experiência por formato e cliente. Determinístico.
const TIME_CRIACAO_DEMO=[{id:'68997024',nome:'Dara Direção'},{id:'71130408',nome:'Bia Design'},{id:'100482777',nome:'Jota Júnior'},{id:'68036697',nome:'Rui Motion'}];
// Histórico de status do time de criação (com DEMO_VOLUME): o que mudou hoje e ontem, para "Atividade da célula" do
// Radar ter o que mostrar. Os ids são os de criacaoDemonstracao (vybe:2000 em diante).
function historicoDemonstracao() {
  const [DARA,BIA,JOTA,RUI]=TIME_CRIACAO_DEMO, as=(dias,h,m=0)=>{const d=new Date(); d.setDate(d.getDate()-dias); d.setHours(h,m,0,0); return d.getTime();};
  const ev=(tsMs,previousStatus,status,quem)=>({tsMs,previousStatus,status,actorId:quem.id,actorName:quem.nome});
  return {'vybe:2010':[ev(as(0,8,30),'Em Andamento','Para aprovação',BIA),ev(as(0,10,15),'Para aprovação','Alteração',DARA)],'vybe:2017':[ev(as(0,9,5),'Em Andamento','Para aprovação',RUI)],
    'vybe:2002':[ev(as(0,7,50),'Pode Fazer','Em Andamento',DARA)],'vybe:2012':[ev(as(1,14,0),'Pode Fazer','Em Andamento',JOTA)],'vybe:2015':[ev(as(1,16,40),'Pode Fazer','Em Andamento',RUI)]};
}
function criacaoDemonstracao() {
  const [DARA,BIA,JOTA,RUI]=TIME_CRIACAO_DEMO.map(p=>p.id), dia=(n)=>{const d=new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10);}, quando=(n)=>new Date(Date.now()+n*864e5).toISOString();
  const ST={pf:['Pode Fazer','pode_fazer'],ea:['Em Andamento','em_andamento'],pa:['Para aprovação','para_aprovacao'],al:['Alteração','alteracao'],fi:['Finalizado','finalizado'],ic:['Ag. Info Cliente','ag_info_cliente']};
  const out=[]; let n=0;
  const p=(nome,cliente,formato,st,quem,veic,extra={})=>out.push({id:`vybe:${2000+(n++)}`,nome,cliente,clientes:[cliente],formato,prazo_iso:dia(veic-2),veiculacao_iso:dia(veic),status:ST[st][0],status_chave:ST[st][1],
    grupo:'Criação',grupo_id:'group_title',responsavel_ids:quem,criado_em:quando(-12),status_updated_at:quando(-1),updated_at:new Date().toISOString(),...extra});
  // Mesa da direção de arte: peças não começadas (candidatas a delegar) e uma em andamento.
  p('Card - Agenda da semana','VOA','Card','pf',[DARA],4); p('Story - Enquete','Hebravet','Story','pf',[DARA],6); p('Carrossel - Guia de cuidados','Hebravet','Carrossel','ea',[DARA],3);
  // Bia acima do limite (14 pontos): carrosséis e cards não começados.
  for(const [i,c] of ['Alpha1','Antonov','Gonzalez','Hellen','Mangaba AI','VOA'].entries()) p(`Carrossel - Série ${i+1}`,c,'Carrossel','pf',[BIA],5+i);
  p('Card - Promoção relâmpago','Alpha1','Card','ea',[BIA],0,{status_updated_at:quando(-3)}); p('Card - Depoimento','Antonov','Card','al',[BIA],2,{status_updated_at:quando(-2)}); p('Feed - Novidade','Gonzalez','Feed','pf',[BIA],8);
  // Grupo de Captação (Feed e Calendário das peças da Agenda): os próximos sete dias, um atraso e uma sem data.
  { const C={grupo:'Captação',grupo_id:'novo_grupo57911__1'}; p('Reels - Bastidores do treino','Academia Lions','Reels','pf',[RUI],2,C); p('Fotografia - Pratos novos','Brussolo Ristorante','Fotografia','ea',[RUI],2,C); p('Reels - Depoimento do aluno','Academia Lions','Reels','al',[RUI],4,C);
    p('Fotografia - Fachada','VOA','Fotografia','pa',[RUI],5,C); p('Motion - Abertura','Hebravet','Motion','pf',[RUI],7,C); p('Reels - Promoção antiga','Alpha1','Reels','pf',[RUI],-4,C); p('Reels - Sem data','Gonzalez','Reels','pf',[RUI],3,{...C,prazo_iso:'',veiculacao_iso:''}); }
  // Jota com folga: uma parada há dias com a data chegando (cobrar), uma em ajuste e uma que furou a data.
  p('Card - Bastidores','DiaLab','Card','ea',[JOTA],2,{status_updated_at:quando(-5)}); p('Story - Dica rápida','DiaCenter','Story','al',[JOTA],1); p('Card - Feriado','Copirecê','Card','pf',[JOTA],-1);
  // Rui no audiovisual: vídeos abertos (um parado), um em aprovação e um esperando o cliente.
  p('Reels - Treino do mês','Academia Lions','Reels','ea',[RUI],1,{status_updated_at:quando(-4)}); p('Reels - Bastidores da cozinha','Brussolo Ristorante','Reels','pf',[RUI],5); p('Motion - Vinheta','Academia Lions','Motion','pa',[RUI],3);
  p('Reels - Depoimento','Academia Lions','Reels','ic',[RUI],7); p('Reels - Lançamento','Serra Grande Bebidas','Reels','pf',[RUI,DARA],9);
  // Entregas recentes (experiência de 90 dias).
  for(const [i,[quem,fmt,c]] of [[JOTA,'Carrossel','Alpha1'],[JOTA,'Carrossel','Antonov'],[JOTA,'Card','VOA'],[JOTA,'Story','Hebravet'],[BIA,'Carrossel','Alpha1'],[BIA,'Card','Gonzalez'],[RUI,'Reels','Academia Lions'],[RUI,'Reels','VOA'],[DARA,'Card','VOA']].entries())
    p(`${fmt} - Entrega ${i+1}`,c,fmt,'fi',[quem],-10-i*3,{criado_em:quando(-16-i*3),status_updated_at:quando(-11-i*3)});
  return out;
}
function volumeDemonstracao() {
  const clientes=['Academia Lions','Alpha1','Antonov','Brussolo Ristorante','ConectaSim','Copirecê','DiaCenter','DiaLab','Gonzalez','Hebravet','Hellen','Mangaba AI','Serra Grande Bebidas','VOA','Experimente Papelaria'];
  const formatos=['Card','Carrossel','Reels','Fotografia','Story','Feed','Motion'];
  const status=[['Pode Fazer','pode_fazer'],['Em Andamento','em_andamento'],['Para aprovação','para_aprovacao'],['Agendado','agendado'],['Finalizado','finalizado'],['Alteração','alteracao'],['Ag. Info Cliente','ag_info_cliente'],['A Fazer','a_fazer']];
  const temas=['Dia do cliente','Promoção da semana','Bastidores','Depoimento','Lançamento','Feriado','Dica rápida','Antes e depois','Equipe','Novidade do mês','Pergunta do dia','Outubro Rosa'];
  const base=new Date(); base.setDate(1);
  const out=[];
  for(let i=0;i<300;i++){
    const d=new Date(base); d.setDate(1+(i*13)%28); const iso=d.toISOString().slice(0,10);
    const [rot,chave]=status[(i*5)%status.length], fmt=formatos[(i*3)%formatos.length], cli=clientes[(i*11)%clientes.length];
    out.push({id:`vybe:${1000+i}`,nome:`${fmt} - ${temas[(i*7)%temas.length]}`,cliente:cli,clientes:[cli],formato:fmt,prazo_iso:iso,veiculacao_iso:iso,
      status:rot,status_chave:chave,grupo:'Redação',grupo_id:'group_title',responsavel_ids:[['68035537','68035538','68035539'][i%3]],updated_at:new Date().toISOString()});
  }
  return out;
}
// Solicitações fictícias para a tela Demandas (DEMO_VOLUME=1): 46 itens em quatro grupos de verdade, com o catálogo
// de status do quadro, tipos, prioridades, tarefas, atrasadas, sem data, sem responsável e concluídas.
function demandasDemonstracao(url) {
  const dia=(n)=>{const d=new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10);};
  const ST=[['nova_demanda','Nova Demanda','#c4c4c4'],['pode_fazer','Pode Fazer','#ffcb00'],['em_execucao','Em execução','#fdab3d'],['para_aprovacao','Para Aprovação','#579bfc'],['alteracao','Alteração','#df2f4a'],['aguardando_info','Aguardando Info.','#bca58a'],['aprovado','Aprovado','#00c875'],['feito','Feito','#9cd326']];
  const TIPOS=['Impresso','Fotografia','Card','Digital','Texto','Vídeo','Design','Avulso','Reunião','Planejamento'];
  const PRIO=[['critica','Crítica','#df2f4a'],['alta','Alta','#fdab3d'],['media','Média','#579bfc'],['baixa','Baixa','#c4c4c4']];
  const GR=[['group_mm187437','Novas Demandas/Ideias'],['novo_grupo_mkmkjdqd','A Fazer'],['novo_grupo_mkkyfhtw','Em Execução'],['novo_grupo_mkkyx8pv','Concluídas']];
  const clientes=CLIENTES_DEMO.map(c=>c.nome), gente=['68035537',...TIME_CRIACAO_DEMO.map(p=>p.id)];
  const temas=['Cardápio novo','Fachada da loja','Orçamento de banner','Reunião de alinhamento','Fotos do produto','Vídeo institucional','Planejamento do mês','Texto do site','Adesivo de vitrine','Cartão de visita','Folder da campanha','Cobertura do evento'];
  const itens=[];
  for(let i=0;i<46;i++){
    const st=ST[(i*3)%ST.length], final=st[0]==='feito'||st[0]==='aprovado', tipo=i%11===5?'':TIPOS[(i*7)%TIPOS.length], cli=clientes[(i*4)%clientes.length];
    const gr=final?GR[3]:st[0]==='nova_demanda'?GR[0]:st[0]==='em_execucao'||st[0]==='para_aprovacao'?GR[2]:GR[1];
    const desloc=((i*5)%23)-8, semData=i%13===7, tarefas=i%4===0?3:i%6===1?2:0;
    itens.push({id:`vybe:${3000+i}`,nome:`${tipo||'Pedido'} - ${temas[(i*5)%temas.length]}`,cliente:cli,...(i%9===4?{clientes:[cli,clientes[(i*4+1)%clientes.length]]}:{}),
      formato:tipo,formato_chaves:tipo?[tipo.toLowerCase()]:[],grupo:gr[1],grupo_id:gr[0],status_chave:st[0],status_updated_at:new Date(Date.now()-(i%5)*864e5).toISOString(),
      prazo_iso:semData?null:dia(desloc),veiculacao_iso:semData||i%10===3?null:dia(desloc+2),
      ...(i%3?{prioridade_chave:PRIO[(i*2)%PRIO.length][0]}:{}),...(i%7===6?{}:{responsavel_ids:i%8===2?[gente[i%gente.length],gente[(i+1)%gente.length]]:[gente[i%gente.length]]}),
      ...(tarefas?{tarefas,tarefas_feitas:final?tarefas:i%tarefas}:{}),tem_briefing:i%5!==0,material_bruto:'',
      criado_em:new Date(Date.now()-(10+i)*864e5).toISOString().slice(0,16),cadastrado_por:i%2?'Operador de teste':'Dara Direção',updated_at:new Date().toISOString()});
  }
  const assinatura='demonstracao-solicitacoes', base={ok:true,board_id:8385559107,gerado_em:new Date().toISOString(),assinatura,total_no_recorte:itens.length};
  if(url.searchParams.get('desde')){const mesmo=url.searchParams.get('assinatura')===assinatura; return {...base,incremental:true,mudou:!mesmo,itens:mesmo?[]:itens,...(mesmo?{}:{ids:itens.map(i=>i.id)})};}
  return {...base,incremental:false,total:itens.length,itens,
    status:ST.map(([chave,rotulo,cor],indice)=>({chave,rotulo,cor,borda:cor,indice,final:chave==='feito'||chave==='aprovado',ativa:true})),captacao:[],
    opcoes:[...TIPOS.map((t,indice)=>({coluna_id:'dropdown_mkv8d52z',chave:t.toLowerCase(),rotulo:t,cor:'#8f8f8f',borda:'#8f8f8f',indice,ativa:true})),...PRIO.map(([chave,rotulo,cor],indice)=>({coluna_id:'color_mkwtgakv',chave,rotulo,cor,borda:cor,indice,ativa:true}))],
    pessoas:[{id:'68035537',nome:'Operador de teste'},...TIME_CRIACAO_DEMO]};
}
function trabalhoDemonstracao(id,consulta={}) {
 const hoje=diaBahia(), periodo=periodoTrabalho(hoje,consulta), desde=periodo.desde, linhas=[];
 const ndias=Math.round((Date.parse(periodo.fim)-Date.parse(desde))/864e5)+1;
 for(let i=0;i<ndias;i++) { const dia=somarDias(desde,i), dow=new Date(dia+'T12:00:00Z').getUTCDay();
  if(dow===0||dow===6)continue;
  for(const [j,[regra]] of ATIVIDADES_DO_RANKING.entries()) {
   const n=(i+id+j)%9; if(n)linhas.push({dia,regra,formato:j%3===0?'card':j%3===1?'reels':'impresso',n});
  }
 }
 const recordes=[];
 for(const [regra] of ATIVIDADES_DO_RANKING){const por=linhas.filter(l=>l.regra===regra), max=Math.max(...por.map(l=>l.n)), top=por.filter(l=>l.n===max);
  recordes.push({regra,formato:null,n:max,dia:top[0].dia,primeiro:por[0].dia,empates:top.length});
  for(const formato of new Set(por.map(l=>l.formato)))recordes.push({regra,formato,n:max,dia:top[0].dia,primeiro:por[0].dia,empates:top.length});
 }
 const ganhos=linhas.map(l=>({dia:l.dia,regra:l.regra,xp:l.n*5,eventos:l.n}));
 ganhos.push({dia:periodo.fim,regra:'meta_semana',xp:50,eventos:1},{dia:periodo.fim,regra:'criacao_alteracao',xp:-7,eventos:1});
 if(consulta.detalhes==='1'){
  const origem=consulta.fonte==='xp'?ganhos:linhas, lista=origem.filter(l=>(consulta.regra==='*'||l.regra===consulta.regra)&&l.dia>=periodo.inicio&&l.dia<=periodo.fim&&(!consulta.dia||consulta.dia===l.dia)&&(!consulta.formato||consulta.formato===l.formato));
  const itens=lista.flatMap(l=>Array.from({length:consulta.fonte==='xp'?1:l.n},()=>({ref:null,quadro:'producao',titulo:'Contribuição fictícia',dia:l.dia,formato:l.formato||'',cliente:'Cliente demonstração',observacao:'Registro fictício da demonstração local',xp:consulta.fonte==='xp'?l.xp:null})));
  const pagina=Number(consulta.pagina||0);return {disponivel:true,pagina,total:itens.length,itens:itens.slice(pagina*30,(pagina+1)*30)};
 }
 const total=linhas.filter(l=>l.regra==='peca_criacao'&&l.dia>=periodo.inicio&&l.dia<=periodo.fim).reduce((n,l)=>n+l.n,0);
 return {disponivel:true,hoje,desde,periodo,qualidade:{disponivel:true,entregas:total,com_status:Math.floor(total*.8),com_prazo:Math.floor(total*.7),no_prazo:Math.floor(total*.6),com_retorno:Math.floor(total*.1)},regras:{meta_semana:'Meta da semana batida',criacao_alteracao:'Retorno para alteração'},funcao:'criacao',atividades:ATIVIDADES_DO_RANKING.map(([regra,nome])=>({regra,nome})),linhas,recordes,ganhos};
}

// Demonstração da central para o perfil dos agentes, o mapa do cérebro (aba Sinapses), as pendências do WhatsApp e o
// estudo do cliente. Mesma forma das rotas da central (whatsapp-ia/central.js); nomes e textos são fictícios.
function demoAgentesVybes(url) {
  const etapa = url.searchParams.get('etapa'), agora = Date.now(), iso = (h) => new Date(agora - h * 3600e3).toISOString();
  if (etapa === 'pendencias') return { ok: true, fonte: 'central-vybes', lidoEm: agora, geradoEm: iso(0), eu: { nome: 'Operador de teste', pessoa: '1', socio: true },
    atendimento: { setor: 'concierge', agente: 'Mateus',
      clientesEsperando: [{ cliente: 'Cliente demonstração', autor: 'Contato do cliente', texto: 'Consegue mandar a arte da promoção ainda hoje?', para: null, minutos: 95 },
        { cliente: 'Padaria demonstração', autor: 'Dona da padaria', texto: 'Qual horário fica bom para a gravação?', para: 'Operador', minutos: 35 }],
      timeSemResolver: [{ tipo: 'mencao_sem_resposta', grupo: 'Produção', conversa: 'a1b2c3d4e5f6a7b8c9d0', fato: 'Operador chamou Pessoa de teste no Produção há 5 h e não houve resposta.', prova: '“revisa a legenda do carrossel de sexta”', sugestao: 'Lembrar Pessoa no privado', gravidade: 'media', em: iso(5), pessoa: '2' }] },
    paraVoce: [{ tipo: 'mencao_sem_resposta', grupo: 'Correção', conversa: 'b1c2d3e4f5a6b7c8d9e0', fato: 'Pessoa de teste chamou você no Correção há 2 h e não houve resposta.', prova: '“consegue ajustar a cor do card?”', sugestao: 'Responder no grupo', gravidade: 'media', em: iso(2), pessoa: '1' }] };
  if (etapa === 'estudo') return { ok: true, fonte: 'central-vybes', cliente: url.searchParams.get('cliente') || '', anteriores: 1, ultimo: { em: iso(20),
    setor: 'Comércio local com movimento forte no fim do mês.', posicionamento: 'Marca de bairro, próxima e familiar.',
    concorrentes: [], ameacas: [{ texto: 'Feira concorre pelo público do sábado', prova: '[NOTICIA_SETOR] Feira de demonstração' }],
    oportunidades: [{ texto: 'Bastidores da produção', prova: '[FICHA] o público gosta de ver o preparo' }],
    ideias: [{ formato: 'Reels', titulo: 'Bastidor da manhã', porque: 'A ficha pede bastidor.' }], confirmar: ['Concorrente a confirmar: nome citado sem fonte'],
    fontes: { ficha: true, instagram: true, noticiasCliente: 0, noticiasSetor: 2, licoes: 1 } } };
  const rotinas = [
    { id: 'esteira_entrada', setor: 'concierge', quando: '08:00, 11:00, 14:00 e 17:00', texto: 'Pedido do cliente que não virou card, card sem briefing', evita: 'demanda pedida que não vira cadastro', nova: true, fixa: false, motor: 'logica', le: ['whatsapp_clientes', 'vybe_os'], leNomes: ['Grupos de clientes (só leitura)', 'Vybe OS (demandas, status, prazos)'], gera: ['perfil'], geraNomes: ['Perfil do agente (achado em sombra, nada enviado)'], codigo: 'core/detectores-esteira.js pedidoSemCard', ligada: true, ultimaRodada: { em: iso(1) } },
    { id: 'clientes_sem_resposta', setor: 'concierge', quando: 'contínuo (8h–19h)', texto: 'Cliente esperando resposta no grupo', evita: 'cliente sem resposta no grupo', nova: false, fixa: false, motor: 'logica', le: ['whatsapp_clientes'], leNomes: ['Grupos de clientes (só leitura)'], gera: ['whatsapp_time'], geraNomes: ['WhatsApp da equipe'], codigo: 'rotinas.js avisarClientesSemResposta', ligada: false, desligadaPor: 'Operador de teste' },
  ];
  if (etapa === 'perfil') return { ok: true, fonte: 'central-vybes', lidoEm: agora, geradoEm: iso(0), perfil: { setor: url.searchParams.get('setor') || 'concierge', agente: 'Mateus', nome: 'Concierge / CS', estado: 'sombra', nivel: 'sombra: só propõe',
    numeros: { abertos: 2, altas: 1, novosHoje: 1, resolvidos7d: 6, errados7d: 1, acerto: 86, horasAteResolver: 3.5, porDia: {} },
    rotinas, atribuicoes: [],
    achados: { abertos: [{ chave: 'pedido:demo:1', tipo: 'pedido_sem_card', cliente: 'Cliente demonstração', fato: 'Cliente demonstração pediu no grupo há 6 h e não achei card com esse assunto.', prova: 'Contato: “precisamos divulgar a promoção de sábado”', sugestao: 'Organizar o briefing e propor o card', gravidade: 'alta', estado: 'aberto', primeiraVez: iso(6), ultimaVez: iso(1), vezes: 2 },
      { chave: 'briefing:demo:2', tipo: 'card_sem_briefing', cliente: 'Padaria demonstração', fato: 'Peça cadastrada sem briefing.', prova: 'campo de briefing vazio', sugestao: 'Pedir o briefing a quem cadastrou', gravidade: 'media', estado: 'aberto', primeiraVez: iso(26), ultimaVez: iso(1), vezes: 4, ficha: '🎨 Ficha da peça · Card - Pão de sábado\nFalta antes de começar: briefing; legenda.' }],
      resolvidos: [{ chave: 'r1', tipo: 'card_com_erro', cliente: 'Cliente demonstração', fato: 'Card sem responsável.', prova: 'status A Fazer', estado: 'resolvido', primeiraVez: iso(30), fechadoEm: iso(28), comoFechou: 'sumiu na conferência seguinte' }] },
    licoes: [{ id: 'lic-demo', texto: 'Padaria demonstração: card sem briefing se repetiu 3 vezes em 14 dias.', estado: 'em_revisao', prova: 'campo de briefing vazio' }],
    historico: { [iso(48).slice(0, 10)]: { concluidas: 6, falhas: 0, aguardando: 1 }, [iso(24).slice(0, 10)]: { concluidas: 9, falhas: 1, aguardando: 0 }, [iso(0).slice(0, 10)]: { concluidas: 4, falhas: 0, aguardando: 2 } },
    projecao: { proximas: [{ em: iso(-2), tipo: 'rotina', id: 'esteira_entrada', texto: rotinas[0].texto }], tendencia: 'menos problemas aparecendo', carga: '2 em aberto, 1 urgente', subirNivel: null },
    agora: null, ultimos: [] } };
  const n = (id, tipo, nome, extra = {}) => ({ id, tipo, nome, origem: extra.origem || '', ...extra });
  const nos = [n('motor:qwen', 'motor', 'Qwen 3.5 35B (local, Ollama)', { fila: { ocupado: false, esperando: 0, feitos: 12, falhas: 1, descartados: 0 } }), n('motor:logica', 'motor', 'Lógica fixa (regras no código)'), n('motor:vybe_os', 'motor', 'Servidor do Vybe OS'),
    n('fonte:vybe_os', 'fonte', 'Vybe OS (demandas, status, prazos)', { origem: 'Vybe OS · consultas' }), n('fonte:whatsapp_clientes', 'fonte', 'Grupos de clientes (só leitura)', { origem: 'core/caixa-whatsapp.js' }),
    n('fonte:fichas_md', 'memoria', 'Fichas .md dos clientes', { origem: '.vybe-ai-local/clientes/*.md' }), n('fonte:licoes', 'memoria', 'Lições do revisor de erros', { origem: 'achados.json' }),
    n('saida:perfil', 'saida', 'Perfil do agente (achado em sombra, nada enviado)'), n('saida:whatsapp_time', 'saida', 'WhatsApp da equipe'),
    n('agente:concierge', 'agente', 'Mateus · Concierge / CS', { estado: 'sombra', numeros: { abertos: 2, acerto: 86 } }), n('agente:bi', 'agente', 'Alex · Business Intelligence', { estado: 'sombra', numeros: { abertos: 0, acerto: null } }),
    n('rotina:esteira_entrada', 'rotina', rotinas[0].texto, { origem: rotinas[0].codigo, setor: 'concierge', quando: rotinas[0].quando, motor: 'logica', ligada: true, ultimaRodada: { em: iso(1) } }),
    n('rotina:estudo_cliente', 'rotina', 'Estudo ativo de 2 clientes por noite', { origem: 'core/estudo-cliente.js estudar (Qwen) + validar (regra)', setor: 'bi', quando: 'domingo a quinta 22:00', motor: 'qwen', ligada: true }),
    n('rotina:manha', 'rotina', 'Rotina da manhã', { origem: 'rotinas.js executar → consultarRotina', setor: 'bi', quando: '07:30', motor: 'vybe_os', ligada: true }),
    n('modulo:sdr', 'modulo', 'Qualificação de empresas', { origem: 'core/agente-sdr.js', setor: 'bi', motor: 'qwen', ligado: false })];
  const l = (de, para, tipo) => ({ de, para, tipo, texto: '' });
  const ligacoes = [l('agente:concierge', 'rotina:esteira_entrada', 'dono'), l('fonte:whatsapp_clientes', 'rotina:esteira_entrada', 'le'), l('fonte:vybe_os', 'rotina:esteira_entrada', 'le'), l('rotina:esteira_entrada', 'motor:logica', 'pensa'), l('rotina:esteira_entrada', 'saida:perfil', 'escreve'),
    l('agente:bi', 'rotina:estudo_cliente', 'dono'), l('fonte:fichas_md', 'rotina:estudo_cliente', 'le'), l('fonte:licoes', 'rotina:estudo_cliente', 'le'), l('rotina:estudo_cliente', 'motor:qwen', 'pensa'),
    l('agente:bi', 'rotina:manha', 'dono'), l('fonte:vybe_os', 'rotina:manha', 'le'), l('rotina:manha', 'motor:vybe_os', 'pensa'), l('rotina:manha', 'saida:whatsapp_time', 'escreve'),
    l('agente:bi', 'modulo:sdr', 'dono'), l('modulo:sdr', 'motor:qwen', 'pensa')];
  return { ok: true, fonte: 'central-vybes', lidoEm: agora, geradoEm: iso(0), contagem: { qwen: 1, logica: 1, misto: 0, vybe_os: 1, naoMapeadas: 0, modulosParados: 1 }, geradoDe: ['core/mapa-cerebro.js'], nos, ligacoes };
}

// ── Diário da operação (area=diario): o mesmo contrato de api/painel.js (areaDiario), em memória ──
let DIARIO_DEMO=null;
function diarioDemo(req,url,reply){
  const dia=(n)=>{const d=new Date(Date.now()-3*3600e3+n*864e5);return d.toISOString().slice(0,10);};
  const pecas=()=>[...(process.env.DEMO_VOLUME?[...volumeDemonstracao(),...criacaoDemonstracao()]:[])];
  // Cada registro guarda TODAS as peças como estavam; os antigos voltam algumas no tempo para haver o que comparar.
  const itens=(atras)=>pecas().map((p,i)=>{let status=p.status||'A Fazer';
    if(atras>0&&status==='Finalizado'&&i%(5-Math.min(3,atras))===0)status='Em Andamento';
    if(atras>1&&status==='Alteração'&&i%2===0)status='Para aprovação';
    return {id:String(900000+i),atividade_id:p.id,clientes:p.clientes||[p.cliente],board_id:7829537690,nome:p.nome,cliente:p.cliente,formato:p.formato,status,responsavel:'',responsavel_id:(p.responsavel_ids||[])[0]||'',responsavel_ids:p.responsavel_ids||[],prazo_iso:p.prazo_iso||'',veiculacao_iso:p.veiculacao_iso||''};});
  const novo=(id,data,origem,atras,hora)=>{const l=itens(atras),hoje=data;return {id,data_referencia:data,origem,criado_em:`${data}T${hora}:00.000Z`,atualizado_em:`${data}T${hora}:00.000Z`,
    payload:{autoridade:'vybe',gerado_em:`${data}T${hora}:00.000Z`,conteudos:{total:l.length,producao:l.length,solicitacoes:0,ativos:l.filter(x=>x.status!=='Finalizado').length,sem_data:l.filter(x=>!x.veiculacao_iso&&!x.prazo_iso).length,prazo_passado:l.filter(x=>x.prazo_iso&&x.prazo_iso<hoje).length},itens:l}};};
  if(!DIARIO_DEMO)DIARIO_DEMO=process.env.DEMO_DIARIO_VAZIO?[]:[novo(3,dia(-1),'manual_painel',1,'21:05'),novo(2,dia(-2),'resumo_manha',2,'10:30'),novo(1,dia(-3),'cron_integridade',3,'10:00')];
  const semItens=(x)=>({...x,payload:{...x.payload,itens:undefined}}), id=url.searchParams.get('id');
  if(req.method==='GET'&&id){const x=DIARIO_DEMO.find(r=>String(r.id)===id);return x?reply(200,{ok:true,snapshot:x}):reply(404,{error:'Snapshot não encontrado.'});}
  if(req.method==='GET'){const lim=Math.max(1,Math.min(365,Number(url.searchParams.get('limite'))||30));return reply(200,{ok:true,snapshots:DIARIO_DEMO.slice(0,lim).map(semItens)});}
  if(req.method==='POST'){if(!process.env.DEMO_DONO)return reply(403,{error:'Só os donos e quem administra registram o diário.'});
    const hoje=dia(0),agora=new Date().toISOString(),x={...novo(Math.max(0,...DIARIO_DEMO.map(r=>r.id))+1,hoje,'manual_painel',0,'12:00'),criado_em:agora,atualizado_em:agora};
    DIARIO_DEMO=[x,...DIARIO_DEMO.filter(r=>r.data_referencia!==hoje)];return reply(200,{ok:true,snapshot:x});}
  if(req.method==='DELETE'){if(!id)return reply(400,{error:'Informe o snapshot.'});const x=DIARIO_DEMO.find(r=>String(r.id)===id);if(!x)return reply(404,{error:'Snapshot não encontrado.'});
    DIARIO_DEMO=DIARIO_DEMO.filter(r=>r!==x);return reply(200,{ok:true,removido:{id:x.id,data_referencia:x.data_referencia}});}
  return reply(405,{error:'Método não permitido.'});
}

// ── Conta e equipe (area=pessoas, area=conta POST, area=assistente): o contrato de api/painel.js, em memória ──
let EQUIPE_DEMO=null;
function contaDemo(req,url,body,reply){
  const area=url.searchParams.get('area'), dias=(n)=>new Date(Date.now()-n*864e5).toISOString();
  if(!EQUIPE_DEMO)EQUIPE_DEMO=[{id:'1',nome:'Operador de teste',email:'operador@vybe.invalid',pode_entrar:true,ativo:true,tentativas:0,bloqueado_ate:null,tem_senha:true,ultimo_acesso:dias(0),dono:true,coordenacao:false,admin:true},
    {id:'2',nome:'Bia Coordenação',email:'bia@vybe.invalid',pode_entrar:true,ativo:true,tentativas:0,bloqueado_ate:null,tem_senha:true,ultimo_acesso:dias(1),dono:false,coordenacao:true,admin:true},
    {id:'3',nome:"Caio D'Ávila",email:'caio@vybe.invalid',pode_entrar:true,ativo:true,tentativas:8,bloqueado_ate:new Date(Date.now()+10*60e3).toISOString(),tem_senha:true,ultimo_acesso:dias(6),dono:false,coordenacao:false,admin:false},
    {id:'4',nome:'Dara Sem Senha',email:'dara@vybe.invalid',pode_entrar:true,ativo:true,tentativas:0,bloqueado_ate:null,tem_senha:false,ultimo_acesso:null,dono:false,coordenacao:false,admin:false},
    {id:'5',nome:'Edu Sem Acesso',email:'edu@vybe.invalid',pode_entrar:false,ativo:true,tentativas:0,bloqueado_ate:null,tem_senha:true,ultimo_acesso:dias(40),dono:false,coordenacao:false,admin:false},
    {id:'9',nome:'Ex-colaborador demonstração',email:'ex@vybe.invalid',pode_entrar:false,ativo:false,tentativas:0,bloqueado_ate:null,tem_senha:true,ultimo_acesso:null,dono:false,coordenacao:false,admin:false}];
  let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  if(area==='assistente')return req.method==='GET'?reply(200,{ok:true,disponivel:false,vinculado:false,pode_gerar:false}):reply(503,{error:'Vinculação ainda não provisionada neste ambiente.'});
  if(area==='conta'){ // só POST chega aqui
    if(d.foto)return reply(200,{ok:true,foto_url:null});
    if(!d.senha_atual||!d.senha_nova)return reply(400,{error:'Informe a senha atual e a nova.'});
    if(String(d.senha_nova).length<8)return reply(400,{error:'A nova senha precisa de pelo menos 8 caracteres.'});
    if(d.senha_nova===d.senha_atual)return reply(400,{error:'A nova senha é igual à atual.'});
    if(d.senha_atual!=='demo-local')return reply(400,{error:'E-mail ou senha incorretos.'});
    return reply(200,{ok:true,trocada:true}); // a demo aceita e não muda a senha de entrada
  }
  const ordem=()=>[...EQUIPE_DEMO].sort((a,b)=>(b.ativo-a.ativo)||(b.pode_entrar-a.pode_entrar)||a.nome.localeCompare(b.nome,'pt-BR'));
  if(req.method==='GET')return reply(200,{ok:true,pessoas:ordem()});
  if(req.method!=='POST')return reply(405,{error:'Método não permitido.'});
  const eu=EQUIPE_DEMO[0], acao=String(d.acao||'');
  if(acao==='criar'){const nome=String(d.nome||'').trim(),email=String(d.email||'').trim().toLowerCase();
    if(!nome)return reply(400,{error:'Informe o nome do colaborador.'}); if(!email)return reply(400,{error:'Informe o e-mail: é com ele que a pessoa entra no painel.'}); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return reply(400,{error:'E-mail inválido.'});
    const ja=EQUIPE_DEMO.find(x=>x.email===email); if(ja&&ja.ativo)return reply(200,{ok:true,pessoa:{id:ja.id,nome:ja.nome,ativo:true},ja_existia:true}); if(ja){ja.ativo=true;return reply(200,{ok:true,pessoa:{id:ja.id,nome:ja.nome,ativo:true},reativado:true});}
    const x={id:String(100+EQUIPE_DEMO.length),nome,email,pode_entrar:false,ativo:true,tentativas:0,bloqueado_ate:null,tem_senha:false,ultimo_acesso:null,dono:false,coordenacao:false,admin:false};EQUIPE_DEMO.push(x);return reply(200,{ok:true,pessoa:{id:x.id,nome,ativo:true}});}
  if(acao==='desativar'||acao==='reativar'){const x=EQUIPE_DEMO.find(p=>String(p.id)===String(d.id)); if(!x)return reply(404,{error:'Colaborador não encontrado.'}); if(acao==='desativar'&&x===eu)return reply(400,{error:'Peça a outro administrador — você não pode tirar a si mesmo.'});
    if(acao==='desativar'){x.entrava=x.pode_entrar;x.ativo=false;x.pode_entrar=false;}else{x.ativo=true;x.pode_entrar=Boolean(x.entrava);} return reply(200,{ok:true,pessoa:{id:x.id,nome:x.nome,ativo:x.ativo}});}
  if(!d.email||!acao)return reply(400,{error:'Informe o e-mail e a ação.'});
  const x=EQUIPE_DEMO.find(p=>p.email===String(d.email).toLowerCase()); if(!x)return reply(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'});
  if(acao==='senha'){if(!d.senha)return reply(400,{error:'Informe a nova senha.'}); if(String(d.senha).length<8)return reply(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'}); x.tem_senha=true;x.pode_entrar=true;x.tentativas=0;x.bloqueado_ate=null;return reply(200,{ok:true,pessoa:x});}
  if(acao==='bloquear'){if(x===eu)return reply(400,{error:'Peça a outro administrador — você não pode remover o próprio acesso.'});x.pode_entrar=false;return reply(200,{ok:true,pessoa:x});}
  if(acao==='liberar'){x.pode_entrar=true;return reply(200,{ok:true,pessoa:x});}
  if(acao==='destravar'){x.tentativas=0;x.bloqueado_ate=null;return reply(200,{ok:true,pessoa:x});}
  return reply(400,{error:`Ação desconhecida: ${acao}`});
}

// ── Operação da Conta e equipe: opções das fichas, credenciais (texto fictício) e manutenção ──
let OPCOES_DEMO=null, PREVIAS_DEMO=3;
function operacaoDemo(req,url,body,reply){
  const area=url.searchParams.get('area'), fim=(...a)=>({fim:reply(...a)}); let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  if(url.pathname==='/api/dominio'&&url.searchParams.get('action')==='schema'&&req.method==='POST')return fim(200,{ok:true,action:'schema',criadas:0});
  if(url.pathname!=='/api/painel')return null;
  if(area==='clientes'&&req.method==='POST'&&d.acao==='renomear'){const c=CLIENTES_DEMO.find(x=>String(x.id)===String(d.id)),nome=String(d.nome||'').trim(); if(!d.id||!nome)return fim(400,{error:'Informe o cliente e o novo nome.'}); if(!c)return fim(404,{error:'Cliente não encontrado.'}); c.nome=nome; return fim(200,{ok:true,cliente:{id:c.id,nome}});}
  if(area==='peca'&&url.searchParams.get('acao')==='liberar-previas'&&req.method==='POST'){const n=Math.min(2,PREVIAS_DEMO);PREVIAS_DEMO-=n;return fim(200,{ok:true,liberados:n,falharam:PREVIAS_DEMO===1&&n?[{nome:'arte-antiga.psd',erro:'sem permissão no Drive'}]:[],faltam:PREVIAS_DEMO});}
  if(area==='acessos'&&req.method==='GET'){const id=url.searchParams.get('id'), lista=[...ACESSOS_DEMO,...CLIENTES_DEMO.slice(1,4).map((c,i)=>({id:'d'+c.id,nome:'Dados & Acessos - '+c.nome,cliente_id:c.id,cliente:c.nome,drive:i?'':'https://drive.google.com/drive/folders/demo-'+c.id,link:i===1?'https://exemplo.invalid/painel':'',documento:i!==2}))];
    if(id){const a=lista.find(x=>String(x.id)===id); return a?fim(200,{ok:true,acesso:{id:a.id,nome:a.nome,doc_conteudo:a.documento?`Instagram: @${String(a.cliente).toLowerCase().replace(/\s+/g,'')}\nsenha: (fictícia) demo-so-para-ver-a-tela\nMeta Business: gestor@exemplo.invalid`:'',pasta_drive:a.drive||'',link:a.link||'',cliente:a.cliente}}):fim(404,{error:'Acesso não encontrado.'});}
    return fim(200,{ok:true,acessos:lista.map(a=>({id:a.id,nome:a.nome,grupo:'',pasta_drive:a.drive||'',link:a.link||'',manus:false,cliente:a.cliente,tem_documento:Boolean(a.documento),tamanho:a.documento?96:0}))});}
  if(area==='opcoes'){ if(!OPCOES_DEMO)OPCOES_DEMO={colunas:{formato:'Formato do conteúdo',tipo:'Tipo de demanda',prioridade:'Prioridade da demanda',priority:'Priority'},opcoes:[['formato','card','Card'],['formato','reels','Reels'],['formato','carrossel','Carrossel'],['formato','motion','Motion',false],['tipo','reuniao','Reunião'],['tipo','orcamento','Orçamento',true,true],['prioridade','alta','Alta'],['prioridade','baixa','Baixa'],['priority','high','High']].map(([coluna_id,chave,rotulo,ativa=true,so_vybe=false],indice)=>({coluna_id,chave,rotulo,indice,ativa,so_vybe})),captacao:[{chave:'agendar',rotulo:'Agendar captação',indice:0,ativa:true},{chave:'captado',rotulo:'Captado',indice:1,ativa:true}]};
    if(req.method==='GET')return fim(200,{ok:true,...OPCOES_DEMO}); if(req.method!=='POST')return null;
    if(d.acao==='alternar'){const o=d.coluna==='captacao'?OPCOES_DEMO.captacao.find(x=>x.chave===d.chave):OPCOES_DEMO.opcoes.find(x=>x.coluna_id===d.coluna&&x.chave===d.chave); if(!o)return fim(404,{error:'Etiqueta não encontrada.'}); o.ativa=!o.ativa; return fim(200,{ok:true,opcao:o});}
    if(d.acao==='criar'){const rotulo=String(d.rotulo||'').trim(); if(!OPCOES_DEMO.colunas[d.coluna])return fim(400,{error:'Campo de etiquetas desconhecido.'}); if(!rotulo)return fim(400,{error:'Escreva o nome da etiqueta.'}); if(rotulo.length>40)return fim(400,{error:'O nome precisa caber em 40 caracteres.'});
      if(OPCOES_DEMO.opcoes.some(x=>x.coluna_id===d.coluna&&x.rotulo.toLowerCase()===rotulo.toLowerCase()))return fim(409,{error:`"${rotulo}" já está na lista.`}); OPCOES_DEMO.opcoes.push({coluna_id:d.coluna,chave:rotulo.toLowerCase().replace(/\W+/g,'_'),rotulo,indice:OPCOES_DEMO.opcoes.length,ativa:true,so_vybe:true}); return fim(200,{ok:true,acao:'criar',etiqueta:rotulo,aviso:'Opção criada no catálogo da Vybe.'});}
    return fim(400,{error:'Ação desconhecida.'}); }
  return null;
}

// ── Automações (area=automacoes e retomar_encaminhamento): em memória ──
let AUTO_DEMO=null;
function automacoesDemo(req,url,body,reply){
  const fim=(...a)=>({fim:reply(...a)}), q=url.searchParams; let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  const h=(n)=>new Date(Date.now()-n*3600e3).toISOString();
  if(!AUTO_DEMO){const R=(id,nome,ativa,ordem,gatilho,condicao,acoes,origem,total,trinta,ultima)=>({id,nome,ativa,ordem,gatilho,condicao,acoes,origem,alterada_em:h(200),execucoes_total:total,execucoes_30_dias:trinta,ultima_em:ultima});
    AUTO_DEMO={regras:process.env.DEMO_AUTO_VAZIO?[]:[R(1,'Aprovou, vai para agendar',true,10,{tipo:'status',para:'aprovado'},{formato_em:['card','carrossel']},[{tipo:'grupo',para:'agendamento'},{tipo:'responsaveis',modo:'replace',pessoas:['68035538']}],'importada do Monday',212,31,h(3)),
      R(2,'Alteração volta para a criação',true,20,{tipo:'status',para:'alteracao',de:'para_aprovacao'},null,[{tipo:'grupo',para:'criacao'},{tipo:'notificar',texto:'Voltou para alteração: {titulo} ({cliente}).'}],'importada do Monday',88,9,h(26)),
      R(3,'Captado, chama a edição',true,30,{tipo:'captacao',para:'captado'},{grupo_em:['captacao']},[{tipo:'responsaveis',modo:'add',pessoas:['68035539']},{tipo:'update',texto:'Captado: material bruto na pasta.'}],'criada no painel',14,0,h(24*50)),
      R(4,'Véspera do prazo, avisa o responsável',true,40,{tipo:'data',campo:'prazo',dias:-1,hora:'09:00'},{status_nao_em:['finalizado']},[{tipo:'notificar',texto:'Sua entrega vence amanhã: {titulo} ({cliente}).'}],'importada do Monday',0,0,null),
      R(5,'Finalizado, muda a captação',false,50,{tipo:'status',para:'finalizado'},{formato_nao_em:['reels']},[{tipo:'captacao',para:'captado'}],'criada no painel',6,0,h(24*90)),
      R(6,'Agendou, vai ao Danilo',false,60,{tipo:'status',para:'agendado'},null,[{tipo:'responsaveis',modo:'replace',pessoas:['68035537']},{tipo:'status',para:'finalizado'}],'criada no painel',0,0,null)],
     exec:[[1,'Card - Promoção relâmpago','vybe:2010',['grupo:agendamento','responsaveis:replace'],{tipo:'status',de:'para_aprovacao',para:'aprovado'},3],[2,'Carrossel - Série 2','vybe:2004',['grupo:criacao','notificar'],{tipo:'status',de:'para_aprovacao',para:'alteracao'},26],[1,'Feed - Novidade','vybe:2012',['grupo:agendamento','responsaveis:replace'],{tipo:'status',de:'para_aprovacao',para:'aprovado'},30],
       [3,null,'vybe:999',['responsaveis:add','update'],{tipo:'captacao',para:'captado'},24*50],[1,'Story - Enquete','vybe:2001',['grupo:agendamento'],{tipo:'status',para:'aprovado'},60],[2,'Card - Depoimento','vybe:2011',['grupo:criacao'],{tipo:'status',para:'alteracao'},80],[1,'Carrossel - Guia de cuidados','vybe:2002',['grupo:agendamento'],{tipo:'status',para:'aprovado'},100]],
     falhas:[{ocorrencia:'oc-1',motivo:'O grupo de destino da regra não existe mais.',ultima_falha_em:h(5),tentativas:3,item:'vybe:2005',titulo:'Carrossel - Série 3',clientes:'Gonzalez',status_anterior:'Para aprovação',status_destino:'Aprovado',resolvida_em:null,estado:'pendente'},
       {ocorrencia:'oc-2',motivo:'A peça mudou de etapa antes de a regra terminar.',ultima_falha_em:h(30),tentativas:1,item:'vybe:2006',titulo:'Carrossel - Série 4',clientes:'Hellen',status_anterior:'Em Andamento',status_destino:'Para aprovação',resolvida_em:null,estado:'superada'},
       {ocorrencia:'oc-3',motivo:'O servidor demorou a responder.',ultima_falha_em:h(70),tentativas:2,item:'vybe:2007',titulo:'Carrossel - Série 5',clientes:'Sem cliente',status_anterior:'Aprovado',status_destino:'Agendado',resolvida_em:h(60),estado:'resolvida'}]};}
  const A=AUTO_DEMO, nomeDe=(id)=>A.regras.find(r=>r.id===id)?.nome||'(regra excluída)';
  if(url.pathname==='/api/conteudo'&&req.method==='POST'&&d.acao==='retomar_encaminhamento'){const f=A.falhas.find(x=>x.ocorrencia===d.ocorrencia); if(!f)return fim(404,{error:'Ocorrência não encontrada.'}); if(f.estado!=='pendente')return fim(200,{ok:true,ja_aplicado:true}); f.estado='resolvida';f.resolvida_em=new Date().toISOString();return fim(200,{ok:true,aplicadas:1});}
  if(url.pathname!=='/api/painel'||q.get('area')!=='automacoes')return null;
  const catalogos={status:[['a_fazer','A Fazer','#c4c4c4'],['pode_fazer','Pode Fazer','#ffcb00'],['em_andamento','Em Andamento','#fdab3d'],['para_aprovacao','Para aprovação','#579bfc'],['aprovado','Aprovado','#00c875'],['alteracao','Alteração','#e2445c'],['agendado','Agendado','#a1e3f6'],['finalizado','Finalizado','#9cd326']].map(([chave,rotulo,cor])=>({chave,rotulo,cor})),
    captacao:[{chave:'agendar',rotulo:'Agendar captação',cor:'#fdab3d'},{chave:'captado',rotulo:'Captado',cor:'#00c875'}],grupos:[{chave:'criacao',rotulo:'Criação'},{chave:'agendamento',rotulo:'Agendamento'},{chave:'captacao',rotulo:'Captação'}],
    pessoas:[{chave:'68035537',rotulo:'Operador de teste'},{chave:'68035538',rotulo:'Bia Coordenação'},{chave:'68035539',rotulo:'Rui Vídeo'}],formatos:[{chave:'card',rotulo:'Card'},{chave:'carrossel',rotulo:'Carrossel'},{chave:'reels',rotulo:'Reels'}]};
  if(req.method==='GET'&&q.get('historico'))return fim(200,{ok:true,execucoes:[...A.exec].sort((x,y)=>x[5]-y[5]).slice(0,Number(q.get('limite'))||60).map(([rid,titulo,item,feitas,evento,horas],i)=>({id:1000-i,em:h(horas),automacao:nomeDe(rid),titulo,monday_item_id:item,feitas,evento}))});
  if(req.method==='GET'&&q.get('falhas'))return fim(200,{ok:true,falhas:[...A.falhas].sort((a,b)=>(a.estado==='pendente'?0:1)-(b.estado==='pendente'?0:1)).map(f=>({...f,total:A.falhas.length}))});
  if(req.method==='GET')return fim(200,{ok:true,automacoes:[...A.regras].sort((a,b)=>a.ordem-b.ordem||a.id-b.id),catalogos});
  const acao=q.get('acao')||'';
  if(req.method==='POST'&&acao==='simular'){const tipo=d.evento?.tipo||'status', lig=A.regras.filter(r=>r.gatilho.tipo===tipo);
    return fim(200,{ok:true,acao:'simular',item:{id:d.conteudo_id,titulo:'Carrossel - Série 3'},evento:{tipo,de:tipo==='status'?'para_aprovacao':null,para:tipo==='status'?'aprovado':'captado'},dispararia:lig.filter(r=>r.ativa).slice(0,1).map(r=>({id:r.id,nome:r.nome,ordem:r.ordem,acoes:r.acoes})),descartadas:[...lig.filter(r=>!r.ativa).map(r=>({id:r.id,nome:r.nome,ordem:r.ordem,motivo:'desligada'})),...lig.filter(r=>r.ativa).slice(1).map(r=>({id:r.id,nome:r.nome,ordem:r.ordem,motivo:'gatilho'}))]});}
  if(!process.env.DEMO_DONO)return fim(403,{error:'Só quem administra altera automações.'});
  if(req.method==='DELETE'){const id=Number(q.get('id')); if(!id)return fim(400,{error:'Informe o id da automação.'}); const r=A.regras.find(x=>x.id===id); if(!r)return fim(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'}); A.regras=A.regras.filter(x=>x!==r); return fim(200,{ok:true,removida:{nome:r.nome}});}
  if(req.method!=='POST')return fim(405,{error:'Método não permitido.'});
  if(acao==='prioridades'){const seco=q.get('seco')==='1', mud=A.recalculou?0:27; if(!seco)A.recalculou=true; return fim(200,{ok:true,acao,dia:new Date().toISOString().slice(0,10),fuso:'America/Bahia',seco,consideradas:140,ja_certas:140-mud,sem_etiqueta:2,mudancas:mud,distribuicao:{'Crítica':38,'Alta':22,'Média':41,'Baixa':39},aplicadas:seco?0:mud,na_fila_do_monday:0});}
  if(acao==='semear')return fim(200,{ok:true,acao,ja_existiam:3,criadas:0,atualizadas:1,removidas:[]});
  if(acao==='ensaio')return fim(200,{ok:true,acao,formato:d.formato||'card',grupo_inicial:d.grupo||'criacao',evento:d.evento,aplicadas:1,resultado:{status:'Aprovado',grupo:'Agendamento',responsaveis:['Bia Coordenação'],notificacoes:0}});
  if(!d.nome||!d.gatilho||!Array.isArray(d.acoes)||!d.acoes.length)return fim(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'});
  const corpo={nome:String(d.nome).trim(),ativa:d.ativa!==false,ordem:Number(d.ordem)||100,gatilho:d.gatilho,condicao:d.condicao||null,acoes:d.acoes};
  let r=d.id?A.regras.find(x=>x.id===Number(d.id)):null; if(d.id&&!r)return fim(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'});
  if(r)Object.assign(r,corpo,{alterada_em:new Date().toISOString()}); else {r={id:Math.max(0,...A.regras.map(x=>x.id))+1,...corpo,origem:'criada no painel',alterada_em:new Date().toISOString(),execucoes_total:0,execucoes_30_dias:0,ultima_em:null};A.regras.push(r);}
  return fim(200,{ok:true,acao:'salvar',automacao:r});
}

// ── IA e custos (/api/ia-custos): em memória; DEMO_IA_VAZIO=1 para o extrato sem pedidos ──
let IA_DEMO=null;
function iaDemo(req,url,body,reply){
  if(!process.env.DEMO_DONO)return reply(403,{error:'IA e custos é só dos donos.'});
  if(!IA_DEMO){const ev=[]; if(!process.env.DEMO_IA_VAZIO){const gente=['Operador de teste','Bia Coordenação','Rui Vídeo','Lia Redação',''],ag=['Augusto','Heitor','Nestor',null],cli=['Gonzalez','Hellen','Bar do Zé',null],mod=[['gpt','gpt-5-mini',0.0042],['claude','claude-haiku',0.011],['gemini','gemini-2.5-flash',0]];
    for(let d=0;d<=75;d++){const n=(d*7)%5+(d===3?14:0)+(d%6===0?0:2); for(let k=0;k<n;k++){const m=mod[(d+k)%3],usd=m[2]*(1+((d*3+k)%4)); ev.push({d,provider:m[0],model:m[1],p:gente[(d+k*2)%5]||'Não identificado',agente:ag[(d+k)%4],cliente:cli[(d*2+k)%4],it:1800+k*300,ot:400+k*90,usd});}}}
    IA_DEMO={ev,settings:{brl_per_usd:5.5,monthly_budget_brl:0,gemini_billing:'free'}};}
  const S=IA_DEMO.settings, painel=(days)=>{const agora=Date.now(), dia=(d)=>new Date(agora-d*864e5).toISOString().slice(0,10), mesAtual=dia(0).slice(0,7), jan=IA_DEMO.ev.filter(e=>e.d<=days), mes=IA_DEMO.ev.filter(e=>dia(e.d).slice(0,7)===mesAtual), brl=(l)=>l.reduce((t,e)=>t+e.usd*5.5,0), usd=(l)=>l.reduce((t,e)=>t+e.usd,0);
    const por=(l,chave,nome,lim)=>{const m=new Map(); for(const e of l){const k=chave(e); if(k==null)continue; const x=m.get(k)||{...nome(e),calls:0,input_tokens:0,output_tokens:0,usd:0}; x.calls++;x.input_tokens+=e.it;x.output_tokens+=e.ot;x.usd+=e.usd; m.set(k,x);} return [...m.values()].sort((a,b)=>b.usd-a.usd||b.calls-a.calls).slice(0,lim).map(({usd,...x})=>({...x,input_tokens:String(x.input_tokens),output_tokens:String(x.output_tokens),cost_usd:usd.toFixed(6),cost_brl:(usd*5.5).toFixed(4)}));};
    const gm=brl(mes); return {period_days:days,settings:S,overview:{calls:jan.length,input_tokens:String(jan.reduce((t,e)=>t+e.it,0)),output_tokens:String(jan.reduce((t,e)=>t+e.ot,0)),cost_usd:usd(jan).toFixed(6),cost_brl:brl(jan).toFixed(4)},month:{calls:mes.length,cost_usd:usd(mes).toFixed(6),cost_brl:gm.toFixed(4),budget_progress:S.monthly_budget_brl?Math.min(999,gm/S.monthly_budget_brl*100):null},
      providers:por(jan,e=>e.provider+e.model,e=>({provider:e.provider,model:e.model}),99),daily:por(jan,e=>dia(e.d),e=>({day:dia(e.d)}),999).map(x=>({day:x.day,calls:x.calls,cost_brl:x.cost_brl})).sort((a,b)=>a.day<b.day?-1:1),
      people:por(jan,e=>e.p,e=>({profile_name:e.p}),8).map(x=>({profile_name:x.profile_name,calls:x.calls,cost_brl:x.cost_brl})),agents:por(jan,e=>e.agente,e=>({agente:e.agente}),12).map(x=>({agente:x.agente,calls:x.calls,cost_brl:x.cost_brl})),clients:por(jan,e=>e.cliente,e=>({cliente:e.cliente}),12).map(x=>({cliente:x.cliente,calls:x.calls,cost_brl:x.cost_brl})),generated_at:new Date().toISOString()};};
  const dias=(v)=>{const n=Math.round(Number(v)); return n>=1&&n<=365?n:30;};
  if(req.method==='GET')return reply(200,painel(dias(url.searchParams.get('days'))));
  if(req.method!=='POST')return reply(405,{error:'Método não permitido.'});
  let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  if(d.brl_per_usd!=null&&Number.isFinite(Number(d.brl_per_usd)))S.brl_per_usd=Math.max(0.01,Number(d.brl_per_usd)); if(d.monthly_budget_brl!=null&&Number.isFinite(Number(d.monthly_budget_brl)))S.monthly_budget_brl=Math.max(0,Number(d.monthly_budget_brl)); if(d.gemini_billing!=null)S.gemini_billing=d.gemini_billing==='paid'?'paid':'free';
  return reply(200,{settings:S,dashboard:painel(dias(d.days))});
}

// ── RH › Produtividade (area=setor_pessoas&aba=produtividade, acao=pesos|metas|capacidade, area=series&para=pessoas) ──
// DEMO_DONO=1 responde como gestão; sem ela, como a própria pessoa. DEMO_PROD_VAZIO=1 tira as entregas.
let PROD_DEMO=null;
function produtividadeDemo(req,url,body,reply){
  const K=calculosDePessoas, q=url.searchParams, area=q.get('area'), fim=(...a)=>({fim:reply(...a)}), gestao=Boolean(process.env.DEMO_DONO);
  if(url.pathname!=='/api/painel')return null;
  if(!PROD_DEMO)PROD_DEMO={pesos:{...K.PESOS_PADRAO},metas:{...K.METAS_PADRAO},capacidade:K.CAPACIDADE_PADRAO};
  const hoje=new Date(Date.now()-3*3600e3).toISOString().slice(0,10), S=PROD_DEMO;
  const base=[['1','Operador de teste','gestao',9,9,8,0,1],['3','Bia Design','criacao',16,15,14,1,2],['4','Jota Júnior','atendimento',5,5,3,3,1],['5','Rui Motion','producao',0,0,0,0,0],['6','Bia Souza','criacao',22,20,20,0,0],['7','Lia Redação','agendamento',31,31,27,2,6],['8','Téo Vídeo','producao',4,4,2,4,3]];
  if(area==='series'&&q.get('para')==='pessoas'&&req.method==='GET'){const seg=(n)=>{const d=new Date(hoje+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)-7*n);return d.toISOString().slice(0,10);}, linha=(sujeito,nome,vals)=>({sujeito,nome,origens:[],pontos:vals.map((valor,i)=>({dia:seg(vals.length-1-i),valor}))});
    const score=process.env.DEMO_PROD_VAZIO?{}:{equipe:linha('equipe','',[66,71,74,69,null,77,58,63,72]),'1':linha('1','Operador de teste',[80,84,79,88,91,86])};
    return fim(200,{ok:true,para:'pessoas',hoje,gestao,eu:'1',score:gestao?score:Object.fromEntries(Object.entries(score).filter(([k])=>k==='1'))});}
  if(area!=='setor_pessoas')return null;
  if(req.method==='GET'&&q.get('aba')==='produtividade'){const mes=q.get('mes')||hoje.slice(0,7); if(!/^\d{4}-\d{2}$/.test(mes)||mes>hoje.slice(0,7))return fim(400,{error:'Mês inválido.'});
    const passado=mes<hoje.slice(0,7), f=process.env.DEMO_PROD_VAZIO?0:passado?2.4:1, pessoas=base.map(([id,nome,cargo,e,c,n,at,aj])=>{const metaMes=S.metas[cargo]??S.metas.padrao; return {id,nome,cargo,cargoNome:K.CARGOS[cargo],entregues:Math.round(e*f),comData:Math.round(c*f),noPrazo:Math.round(n*f),atrasadas:f?at:0,ajustes:Math.round(aj*f),metaMes,meta:K.metaProporcional(metaMes,mes,hoje)};});
    const rk=K.ranking(pessoas,S.pesos), fd=new Date(Date.UTC(Number(mes.slice(0,4)),Number(mes.slice(5,7)),0)).toISOString().slice(0,10), eu=rk.find(p=>p.id==='1');
    const comum={ok:true,aba:'produtividade',eu:{id:'1',nome:'Operador de teste'},gestao,provisionado:true,mes,hoje,de:mes+'-01',ate:fd,fonte:{ajustes:'Histórico de status (Alteração)'},componentes:K.COMPONENTES.map(([id,nome])=>({id,nome}))};
    return fim(200,gestao?{...comum,detalhe:eu,ranking:rk,pesos:S.pesos,metas:S.metas,capacidade:S.capacidade,cargos:K.CARGOS}:{...comum,detalhe:{...eu,posicao:null}});}
  if(req.method==='POST'){let d={};try{d=JSON.parse(String(body||'{}'));}catch{} if(!['pesos','metas','capacidade'].includes(d.acao))return null;
    if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'});
    try{ if(d.acao==='pesos'){const e=K.validarPesos(d.pesos); if(e)return fim(400,{error:e}); S.pesos=K.normalizarPesos(d.pesos);return fim(200,{ok:true,pesos:S.pesos});} if(d.acao==='metas'){const e=K.validarMetas(d.metas); if(e)return fim(400,{error:e}); S.metas={...d.metas};return fim(200,{ok:true,metas:S.metas});}
      const n=Number(d.semana); if(!Number.isInteger(n)||n<1||n>200)return fim(400,{error:'Capacidade: de 1 a 200 itens por semana.'}); S.capacidade=n; return fim(200,{ok:true,capacidade:n}); }catch(e){return fim(e.status||400,{error:e.message});}}
  return null;
}

// ── RH › Pedidos e calendário (area=setor_pessoas&aba=rh e as gravações dela) ──
// DEMO_DONO=1 responde como gestão (vê os pedidos de todos); sem ela, só os do Operador. DEMO_RH_VAZIO=1 sem pedidos.
let RH_DEMO=null;
function rhDemo(req,url,body,reply){
  const K=calculosDePessoas, q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), gestao=Boolean(process.env.DEMO_DONO);
  if(url.pathname!=='/api/painel'||q.get('area')!=='setor_pessoas')return null;
  const hoje=new Date(Date.now()-3*3600e3).toISOString().slice(0,10), dia=(n)=>{const d=new Date(hoje+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}, mm=hoje.slice(5,7);
  if(!RH_DEMO){const P=(id,pid,nome,tipo,titulo,descricao,status,criado,o={})=>({id:String(id),pessoa_id:pid,pessoa_nome:nome,tipo,titulo,descricao,status,resposta:null,inicio:null,fim:null,data_desejada:null,criado_dia:dia(criado),respondido_dia:null,...o});
    RH_DEMO={prazos:K.normalizarPrazos(null),nascimento:{'1':'1990-'+mm+'-18','3':'1996-'+mm+'-04','4':'2000-'+mm+'-27','5':'1993-02-29'},entrada:{'1':'2021-03-01','3':'2023-08-14','4':'2025-01-06','5':hoje.slice(0,7)+'-01','6':'2022-05-02'},saida:{'8':dia(-20)},pesquisas:process.env.DEMO_RH_VAZIO?[]:[{id:'1',titulo:'Clima 09/2026',abre:dia(-95),fecha:dia(-85),encerrada_em:null,quem:[],respostas:[[9,4,4,3,3,4,''],[7,3,4,3,2,4,'Reunião demais.'],[10,5,4,4,3,5,''],[5,3,2,2,2,3,'Prazo apertado no fim do mês.']]},{id:'2',titulo:'Clima 11/2026',abre:dia(-35),fecha:dia(-25),encerrada_em:null,quem:[],respostas:[[9,4,4,4,3,4,''],[10,5,5,4,4,5,'Melhorou a comunicação.'],[8,4,4,3,3,4,''],[9,4,3,4,3,5,''],[6,3,3,3,2,4,'Carga ainda pesa na criação.']]},{id:'3',titulo:'Clima piloto',abre:dia(-150),fecha:dia(-140),encerrada_em:null,quem:[],respostas:[[8,4,4,4,4,4,''],[9,4,4,4,4,4,'']]}],
      pedidos:process.env.DEMO_RH_VAZIO?[]:[P(1,'3','Bia Design','ferias','Férias de janeiro','Dez dias depois do recesso.','aberto',-9,{inicio:dia(25),fim:dia(34)}),P(2,'4','Jota Júnior','documento','Declaração de vínculo','Para o banco, com data de admissão.','aberto',-1,{data_desejada:dia(3)}),P(3,'1','Operador de teste','reembolso','Reembolso do Uber da captação','R$ 48,00, nota em anexo no grupo.','andamento',-2),
        P(4,'5','Rui Motion','ferias','Folga na sexta','','aberto',0,{inicio:dia(7),fim:dia(7)}),P(5,'1','Operador de teste','equipamento','Monitor novo','O atual está com faixa.','aberto',-1),P(6,'3','Bia Design','ferias','Folga do aniversário','','resolvido',-20,{inicio:dia(-3),fim:dia(-2),respondido_dia:dia(-18),resposta:'Aprovado, bom descanso.'}),
        P(7,'4','Jota Júnior','reembolso','Estacionamento','','recusado',-15,{respondido_dia:dia(-9),resposta:'Sem nota fiscal não dá para reembolsar.'}),P(8,'1','Operador de teste','outro','Trocar de mesa','','cancelado',-12),P(9,'6','Bia Souza','ferias','Férias de dezembro','','resolvido',-30,{inicio:dia(4),fim:dia(12),respondido_dia:dia(-27)})]};
    for(const p of RH_DEMO.pedidos)p.prazo=K.prazoSla(p.tipo,p.criado_dia,RH_DEMO.prazos);}
  const S=RH_DEMO, equipe=[['1','Operador de teste'],['3','Bia Design'],['4','Jota Júnior'],['5','Rui Motion'],['6','Bia Souza'],['7','Lia Redação']];
  if(req.method==='GET'&&q.get('aba')==='rh'){const meus=S.pedidos.filter(p=>gestao||p.pessoa_id==='1').map(p=>{const sla=K.situacaoSla(p,hoje);return {...p,sla,atrasoUteis:sla==='atrasado'?K.diasUteisEntre(p.prazo,hoje):0,idadeDias:Math.round((Date.parse(hoje)-Date.parse(p.criado_dia))/864e5)};}), ab=(p)=>K.ENCERRADOS_RH.includes(p.status)?1:0;
    meus.sort((a,b)=>ab(a)-ab(b)||(ab(a)?Number(b.id)-Number(a.id):String(a.prazo).localeCompare(String(b.prazo))));
    const base={ok:true,aba:'rh',eu:{id:'1',nome:'Operador de teste'},gestao,provisionado:true,hoje,tipos:Object.entries(K.TIPOS_RH).map(([id,[nome]])=>({id,nome,dias:S.prazos[id],formulario:K.TIPOS_PEDIDO.includes(id)})),status:K.STATUS_RH,pedidos:meus,indicadores:K.indicadoresPedidos(meus,hoje),rhPronto:true,migracaoRh:'2026-11-08-rh-pedidos-clima.sql',
      pesquisa:(()=>{const dims=K.DIMENSOES_PESQUISA, obj=(r)=>({enps:r[0],lideranca:r[1],comunicacao:r[2],reconhecimento:r[3],carga:r[4],ambiente:r[5]}), sit=(x)=>K.situacaoPesquisa(x,hoje), at=S.pesquisas.find(x=>sit(x)==='aberta')||S.pesquisas.find(x=>sit(x)==='agendada')||null;
      const hist=K.historicoClima(S.pesquisas.map(x=>{const r=K.agregarClima(x.respostas.map(obj),K.MINIMO_CLIMA,dims); return {id:x.id,titulo:x.titulo,abre:x.abre,fecha:x.fecha,situacao:sit(x),resultado:r.liberado?{...r,comentarios:x.respostas.map(y=>y[6]).filter(Boolean)}:r};}));
      return {atual:at?{id:at.id,titulo:at.titulo,abre:at.abre,fecha:at.fecha,situacao:sit(at),respondeu:at.quem.includes('1')}:null,dimensoes:dims.map(([id,nome])=>({id,nome})),minimo:K.MINIMO_CLIMA,...(gestao?{equipe:equipe.length,historico:hist}:{})};})(),
      aniversarios:equipe.filter(([id])=>S.nascimento[id]).map(([id,nome])=>({pessoa_id:id,nome,dia:S.nascimento[id].slice(5)})).sort((a,b)=>a.dia.localeCompare(b.dia)),ferias:S.pedidos.filter(p=>p.tipo==='ferias'&&p.status==='resolvido'&&p.fim>=dia(-31)).map(p=>({pessoa_id:p.pessoa_id,nome:p.pessoa_nome,inicio:p.inicio,fim:p.fim})),meuPerfil:{nascimento:S.nascimento['1']||null}};
    return fim(200,gestao?{...base,prazos:S.prazos,perfis:equipe.map(([id,nome])=>({pessoa_id:id,nome,nascimento:S.nascimento[id]||null,entrada:S.entrada[id]||null,saida:S.saida[id]||null})),pessoas:equipe.map(([id,nome])=>({id,nome})),visao:(()=>{const tipo=q.get('periodo')==='anual'?'anual':'mensal', ref=/^\d{4}-\d{2}$/.test(q.get('ref')||'')?q.get('ref'):hoje.slice(0,7), per=K.periodoDe(tipo,ref), quadro=[...equipe.map(([id])=>id),'8'].map(id=>({id,entrada:id==='8'?'2024-02-01':S.entrada[id]||null,saida:S.saida[id]||null})); return {periodo:per,...K.indicadoresRh(quadro,per),semEntrada:quadro.filter(x=>!x.entrada&&!x.saida).length};})()}:base);}
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  const data=(v)=>v==null||v===''?null:/^\d{4}-\d{2}-\d{2}$/.test(String(v))&&!Number.isNaN(Date.parse(v))?String(v):undefined;
  if(d.acao==='pedido_criar'){ if(!K.TIPOS_PEDIDO.includes(d.tipo))return fim(400,{error:'Tipo inválido.'}); const titulo=String(d.titulo||'').trim(); if(!titulo)return fim(400,{error:'Informe assunto.'}); if(titulo.length>200)return fim(400,{error:'Assunto: máximo de 200 caracteres.'});
    let inicio=null,f=null,des=null; if(d.tipo==='ferias'){inicio=data(d.inicio);f=data(d.fim); if(!inicio)return fim(400,{error:'Informe primeiro dia.'}); if(!f)return fim(400,{error:'Informe último dia.'}); if(f<inicio)return fim(400,{error:'O último dia vem depois do primeiro.'});} else {des=data(d.data_desejada); if(des===undefined)return fim(400,{error:'Data desejada: data inválida.'});}
    const p={id:String(Math.max(0,...S.pedidos.map(x=>Number(x.id)))+1),pessoa_id:'1',pessoa_nome:'Operador de teste',tipo:d.tipo,titulo,descricao:String(d.descricao||'').slice(0,2000),status:'aberto',resposta:null,inicio,fim:f,data_desejada:des,criado_dia:hoje,respondido_dia:null,prazo:K.prazoSla(d.tipo,hoje,S.prazos)}; S.pedidos.push(p); return fim(200,{ok:true,id:p.id,prazo:p.prazo});}
  if(d.acao==='pedido_status'){const p=S.pedidos.find(x=>x.id===String(d.id)); if(!K.STATUS_RH[d.status])return fim(400,{error:'Status inválido.'}); if(!p)return fim(404,{error:'Pedido não encontrado.'});
    if(!gestao&&!(d.status==='cancelado'&&p.pessoa_id==='1'&&p.status==='aberto'))return fim(403,{error:'Só a gestão responde pedidos ao RH.'}); if(K.ENCERRADOS_RH.includes(p.status))return fim(409,{error:'Este pedido já foi encerrado.'});
    const r=String(d.resposta||'').trim(); if(d.status==='recusado'&&!r)return fim(400,{error:'Escreva o motivo da recusa para quem pediu.'}); p.status=d.status; if(r)p.resposta=r; if(['resolvido','recusado'].includes(d.status))p.respondido_dia=hoje; return fim(200,{ok:true,id:p.id,status:p.status});}
  if(d.acao==='prazos_rh'){ if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'}); const e=K.validarPrazos(d.prazos); if(e)return fim(400,{error:e}); S.prazos=K.normalizarPrazos({...S.prazos,...d.prazos}); return fim(200,{ok:true,prazos:S.prazos});}
  if(d.acao==='pesquisa_abrir'){ if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'}); const px={titulo:d.titulo,abre:d.abre||hoje,fecha:d.fecha}, e=K.validarPesquisa(px,hoje); if(e)return fim(400,{error:e});
    if(S.pesquisas.some(x=>K.situacaoPesquisa(x,hoje)!=='encerrada'))return fim(409,{error:'Já existe uma pesquisa aberta ou agendada. Encerre a atual antes de abrir outra.'}); const id=String(Math.max(0,...S.pesquisas.map(x=>Number(x.id)))+1); S.pesquisas.push({id,titulo:String(px.titulo).trim(),abre:px.abre,fecha:px.fecha,encerrada_em:null,quem:[],respostas:[]}); return fim(200,{ok:true,id});}
  if(d.acao==='pesquisa_encerrar'){ if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'}); const x=S.pesquisas.find(y=>y.id===String(d.id)); if(!x)return fim(404,{error:'Pesquisa não encontrada.'}); x.encerrada_em=new Date().toISOString(); return fim(200,{ok:true,id:x.id});}
  if(d.acao==='pesquisa_responder'){const x=S.pesquisas.find(y=>y.id===String(d.pesquisa_id)), e=K.validarResposta(d,K.DIMENSOES_PESQUISA); if(e)return fim(400,{error:e}); if(!x)return fim(404,{error:'Pesquisa não encontrada.'}); if(K.situacaoPesquisa(x,hoje)!=='aberta')return fim(409,{error:'Esta pesquisa não está aberta para respostas.'}); if(x.quem.includes('1'))return fim(409,{error:'Você já respondeu esta pesquisa. Obrigado!'});
    x.quem.push('1'); x.respostas.push([d.enps,d.lideranca,d.comunicacao,d.reconhecimento,d.carga,d.ambiente,String(d.comentario||'').trim()]); return fim(200,{ok:true,pesquisa_id:x.id});}
  if(d.acao==='perfil'){const pid=d.pessoa_id?String(d.pessoa_id):'1'; if(pid!=='1'&&!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'}); if(!equipe.some(([id])=>id===pid))return fim(400,{error:'Pessoa indisponível.'});
    for(const [campo,nome] of [['nascimento','Nascimento'],['entrada','Entrada'],['saida','Saída']]){ if(!(campo in d)||(campo!=='nascimento'&&!gestao))continue; const v=data(d[campo]); if(v===undefined)return fim(400,{error:nome+': data inválida.'}); if(v)S[campo][pid]=v; else delete S[campo][pid]; }
    if(S.entrada[pid]&&S.saida[pid]&&S.saida[pid]<S.entrada[pid])return fim(400,{error:'A saída vem depois da entrada.'}); return fim(200,{ok:true,pessoa_id:pid});}
  return null;
}

// ── RH › Recrutamento (area=setor_pessoas&aba=recrutamento e as gravações dela) ──
// Só gestão (DEMO_DONO=1); sem ela responde 403. DEMO_REC_VAZIO=1 sem vagas. Os nomes são fictícios.
let REC_DEMO=null;
function recrutamentoDemo(req,url,body,reply){
  const K=calculosDePessoas, q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), gestao=Boolean(process.env.DEMO_DONO);
  if(url.pathname!=='/api/painel'||q.get('area')!=='setor_pessoas')return null;
  const hoje=new Date(Date.now()-3*3600e3).toISOString().slice(0,10), dia=(n)=>{const d=new Date(hoje+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  if(!REC_DEMO){const V=(id,titulo,cargo,descricao,status,ab,fe=null)=>({id:String(id),titulo,cargo,descricao,status,aberta_em:dia(ab),fechada_em:fe==null?null:dia(fe)}), C=(id,vaga,nome,contato,etapa,observacao,cr,ct=null)=>({id:String(id),vaga_id:String(vaga),nome,contato,etapa,observacao,criado_em:dia(cr),contratado_em:ct==null?null:dia(ct)});
    REC_DEMO={etapas:['Novos','Entrevista','Teste prático','Aprovado','Reprovado'],vagas:process.env.DEMO_REC_VAZIO?[]:[V(3,'Designer pleno','Design','Social e campanhas. Portfólio obrigatório.','aberta',-52),V(4,'Editor de vídeo','Audiovisual','','aberta',-4),V(2,'Estágio em atendimento','Atendimento','','pausada',-87),V(1,'Redator júnior','Redação','','fechada',-130,-21)],
      candidatos:process.env.DEMO_REC_VAZIO?[]:[C(11,3,'Lia Monteiro (fictícia)','lia@exemplo.invalid','Entrevista','Portfólio forte em social.',-17),C(12,3,'Caio Prates (fictício)','(00) 90000-0000','Novos','',-2),C(13,3,'Nara Lins (fictícia)','','Aprovado','Começa em janeiro.',-31,-9),C(14,3,'Téo Barros (fictício)','teo@exemplo.invalid','Reprovado','',-29),C(15,3,'Íris Couto (fictícia)','','Triagem','Etapa que não existe mais.',-40),C(16,3,'Beto Sá (fictício)','','Teste prático','',-12),C(9,1,'Davi Rocha (fictício)','','Aprovado','',-52,-23),C(17,2,'Ana Reis (fictícia)','','Novos','',-60)]};}
  const S=REC_DEMO, deContratar=()=>S.etapas.find(e=>/^(aprovad|contratad)/i.test(e))||S.etapas[S.etapas.length-2];
  if(req.method==='GET'&&q.get('aba')==='recrutamento'){ if(!gestao)return fim(403,{error:'Esta aba é só dos donos e de quem administra.'}); const tipo=q.get('periodo')==='anual'?'anual':'mensal', ref=/^\d{4}-\d{2}$/.test(q.get('ref')||'')?q.get('ref'):hoje.slice(0,7), per=K.periodoDe(tipo,ref), t=K.tempoMedioContratacao(S.candidatos,per), ta=K.tempoMedioContratacao(S.candidatos,{de:per.antes.de,ate:per.antes.ate});
    const ord=(a,b)=>(b.status==='aberta')-(a.status==='aberta')||b.aberta_em.localeCompare(a.aberta_em)||Number(b.id)-Number(a.id);
    return fim(200,{ok:true,aba:'recrutamento',eu:{id:'1',nome:'Operador de teste'},gestao:true,provisionado:true,hoje,etapas:S.etapas,vagas:[...S.vagas].sort(ord),candidatos:[...S.candidatos].reverse(),periodo:per,indicadores:{abertas:S.vagas.filter(v=>v.status==='aberta').length,candidatos:S.candidatos.length,tempoMedio:t,tempoMedioAntes:ta,vs:K.versus(t.dias,ta.dias)}});}
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  if(!['vaga_salvar','candidato_salvar','candidato_mover','etapas_recrutamento'].includes(d.acao))return null; if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'});
  const txt=(v,nome,max,obrig)=>{const t=String(v??'').trim(); if(obrig&&!t)throw Object.assign(new Error('Informe '+nome.toLowerCase()+'.'),{status:400}); if(t.length>max)throw Object.assign(new Error(nome+': máximo de '+max+' caracteres.'),{status:400}); return t;}, novoId=(l)=>String(Math.max(0,...S.vagas.map(x=>Number(x.id)),...S.candidatos.map(x=>Number(x.id)))+1);
  try{
    if(d.acao==='etapas_recrutamento'){const e=K.validarEtapas(d.etapas); if(e)return fim(400,{error:e}); S.etapas=d.etapas.map(x=>x.trim()); return fim(200,{ok:true,etapas:S.etapas});}
    if(d.acao==='vaga_salvar'){const titulo=txt(d.titulo,'Título da vaga',200,true), cargo=txt(d.cargo,'Cargo',100), descricao=txt(d.descricao,'Descrição',2000), status=d.status||'aberta'; if(!['aberta','pausada','fechada'].includes(status))return fim(400,{error:'Status inválido.'});
      if(d.id){const v=S.vagas.find(x=>x.id===String(d.id)); if(!v)return fim(404,{error:'Vaga não encontrada.'}); Object.assign(v,{titulo,cargo,descricao,status,fechada_em:status==='fechada'?v.fechada_em||hoje:null}); return fim(200,{ok:true,id:v.id});}
      const v={id:novoId(),titulo,cargo,descricao,status,aberta_em:hoje,fechada_em:status==='fechada'?hoje:null}; S.vagas.push(v); return fim(200,{ok:true,id:v.id});}
    if(!S.etapas.includes(d.etapa))return fim(400,{error:'Etapa inválido.'}); const contratado=(c)=>d.etapa===deContratar()?c?.contratado_em||hoje:null;
    if(d.acao==='candidato_mover'){const c=S.candidatos.find(x=>x.id===String(d.id)); if(!c)return fim(404,{error:'Candidato não encontrado.'}); c.contratado_em=contratado(c); c.etapa=d.etapa; S.candidatos.splice(S.candidatos.indexOf(c),1); S.candidatos.push(c); return fim(200,{ok:true,id:c.id});}
    const nome=txt(d.nome,'Nome',200,true), contato=txt(d.contato,'Contato',200), observacao=txt(d.observacao,'Observação',2000); if(!S.vagas.some(v=>v.id===String(d.vaga_id)))return fim(404,{error:'Vaga não encontrada.'});
    if(d.id){const c=S.candidatos.find(x=>x.id===String(d.id)); if(!c)return fim(404,{error:'Candidato não encontrado.'}); Object.assign(c,{vaga_id:String(d.vaga_id),nome,contato,observacao,contratado_em:contratado(c),etapa:d.etapa}); S.candidatos.splice(S.candidatos.indexOf(c),1); S.candidatos.push(c); return fim(200,{ok:true,id:c.id});}
    const c={id:novoId(),vaga_id:String(d.vaga_id),nome,contato,etapa:d.etapa,observacao,criado_em:hoje,contratado_em:contratado(null)}; S.candidatos.push(c); return fim(200,{ok:true,id:c.id});
  }catch(e){return fim(e.status||500,{error:e.message});}
}

// ── RH › Documentos (area=setor_pessoas&aba=documentos e documento_salvar) ──
// Só gestão (DEMO_DONO=1). DEMO_DOC_VAZIO=1 sem documentos. A pessoa 9 saiu da equipe (não está em `pessoas`).
let DOC_DEMO=null;
function documentosDemo(req,url,body,reply){
  const K=calculosDePessoas, q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), gestao=Boolean(process.env.DEMO_DONO);
  if(url.pathname!=='/api/painel'||q.get('area')!=='setor_pessoas')return null;
  const hoje=new Date(Date.now()-3*3600e3).toISOString().slice(0,10), dia=(n)=>{const d=new Date(hoje+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}, pessoas=[['2','Bia Coordenação'],['3',"Caio D'Ávila"],['4','Dara Sem Senha'],['1','Operador de teste']], nomes={...Object.fromEntries(pessoas),'9':'Ex-colaborador demonstração'};
  if(!DOC_DEMO){const D=(id,pessoa_id,tipo,titulo,inicio,renovacao,status,link,observacao)=>({id:String(id),pessoa_id,tipo,titulo,inicio:inicio==null?null:dia(inicio),renovacao:renovacao==null?null:dia(renovacao),status,link,observacao});
    DOC_DEMO=process.env.DEMO_DOC_VAZIO?[]:[D(21,'9','contrato','Contrato de prestação de serviço',-436,-71,'ativo','https://drive.google.com/file/d/ficticio-21',''),D(22,'3','exame','Exame periódico',-375,-10,'ativo','','Remarcar com a clínica.'),D(23,'3','contrato','Contrato PJ',-365,0,'ativo','https://drive.google.com/file/d/ficticio-23',''),D(24,'2','contrato','Contrato CLT',-340,25,'ativo','https://drive.google.com/file/d/ficticio-24',''),D(25,'2','certificado','Certificado de mídia paga',-276,455,'ativo','',''),D(26,'4','nda','Termo de confidencialidade',-193,null,'ativo','https://drive.google.com/file/d/ficticio-26',''),D(20,'2','aditivo','Aditivo de 2025',-678,-345,'encerrado','',''),D(27,'1','contrato','Contrato social (cópia)',-900,null,'ativo','','')];}
  if(req.method==='GET'&&q.get('aba')==='documentos'){ if(!gestao)return fim(403,{error:'Esta aba é só dos donos e de quem administra.'}); const docs=DOC_DEMO.map(x=>({...x,pessoa_nome:nomes[x.pessoa_id]||'',situacao:K.situacaoDocumento(x,hoje)})).sort((a,b)=>(a.renovacao==null)-(b.renovacao==null)||String(a.renovacao).localeCompare(String(b.renovacao))||Number(a.id)-Number(b.id));
    return fim(200,{ok:true,aba:'documentos',eu:{id:'1',nome:'Operador de teste'},gestao:true,provisionado:true,hoje,tipos:K.TIPOS_DOCUMENTO,avisoDias:K.AVISO_RENOVACAO_DIAS,documentos:docs,avisos:docs.filter(x=>['vencido','renovar'].includes(x.situacao)).length,pessoas:[...pessoas].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')).map(([id,nome])=>({id,nome}))});}
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{} if(d.acao!=='documento_salvar')return null; if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'});
  const data=(v,nome)=>{ if(v==null||v==='')return null; if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v))||Number.isNaN(Date.parse(v)))throw new Error(nome+': data inválida.'); return String(v); };
  try{ if(!K.TIPOS_DOCUMENTO[d.tipo])throw new Error('Tipo inválido.'); const titulo=String(d.titulo||'').trim(); if(!titulo)throw new Error('Informe título.'); if(titulo.length>200)throw new Error('Título: máximo de 200 caracteres.'); const inicio=data(d.inicio,'Início'), renovacao=data(d.renovacao,'Renovação'), status=d.status||'ativo', link=String(d.link||'').trim(), observacao=String(d.observacao||'').trim();
    if(!['ativo','encerrado'].includes(status))throw new Error('Status inválido.'); if(link&&(!/^https:\/\//.test(link)||/\s/.test(link)))throw new Error('Link: use um endereço que comece com https://'); if(inicio&&renovacao&&renovacao<inicio)throw new Error('A renovação vem depois do início.'); if(!pessoas.some(([id])=>id===String(d.pessoa_id)))throw new Error('Pessoa indisponível.');
    const novo={pessoa_id:String(d.pessoa_id),tipo:d.tipo,titulo,inicio,renovacao,status,link,observacao}; if(d.id){const x=DOC_DEMO.find(y=>y.id===String(d.id)); if(!x)return fim(404,{error:'Documento não encontrado.'}); Object.assign(x,novo); return fim(200,{ok:true,id:x.id});}
    const id=String(Math.max(0,...DOC_DEMO.map(x=>Number(x.id)))+1); DOC_DEMO.push({id,...novo}); return fim(200,{ok:true,id}); }catch(e){return fim(400,{error:e.message});}
}

// ── Equipe online › recados (area=escritorio&acao=recados-resumo|recados|recado|recados-lidos) ──
let RECADOS_DEMO=null, CONVERSA_DEMO=null;
function recadosDemo(req,url,body,reply){
  const q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), acao=q.get('acao')||''; if(url.pathname!=='/api/painel'||q.get('area')!=='escritorio'||!['recados-resumo','recados','recado','recados-lidos','mensagens','mensagem'].includes(acao))return null;
  const h=(n)=>new Date(Date.now()-n*3600e3).toISOString(), eu='1';
  if(!RECADOS_DEMO)RECADOS_DEMO=process.env.DEMO_RECADOS_VAZIO?[]:[{id:'1',de:'2',para:eu,texto:'Oi! Deixei o briefing do post na sua fila.',criado_em:h(5),lido_em:null},{id:'2',de:'2',para:eu,texto:'Consegue olhar até o fim do dia?',criado_em:h(4),lido_em:null},{id:'3',de:eu,para:'3',texto:'Subi a versão nova do roteiro.',criado_em:h(30),lido_em:h(28)},{id:'4',de:'3',para:eu,texto:'Vi, ficou ótimo.',criado_em:h(27),lido_em:h(26)},{id:'5',de:'99',para:eu,texto:'Recado de quem já saiu da equipe.',criado_em:h(200),lido_em:null}];
  const R=RECADOS_DEMO; let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  // A conversa de cada ala (acao=mensagens|mensagem), com o mesmo erro genérico do servidor para as validações (EQ-9).
  if(acao==='mensagens'||acao==='mensagem'){ const ALAS=['convivencia','criacao','atendimento','producao','reuniao','foco','subsolo'], generico=()=>fim(500,{error:'Algo falhou do nosso lado. Tente de novo em instantes.'});
    if(!CONVERSA_DEMO)CONVERSA_DEMO=process.env.DEMO_RECADOS_VAZIO?[]:[['convivencia','2','Design demonstração','Bom dia! Alguém viu a pauta de hoje?',26],['convivencia','2','Design demonstração','Achei, está no Hoje.',25.9],['convivencia','3','Edição demonstração','Subo o corte até as 15h.',3],['convivencia','1','Operador de teste','Fechado, obrigado.',2.5],['criacao','2','Design demonstração','Paleta nova na pasta.',5]].map(([sala,pessoa_id,nome,texto,horas],i)=>({id:String(i+1),sala,pessoa_id,nome,texto,criado_em:h(horas)}));
    if(req.method==='GET'&&acao==='mensagens'){const sala=q.get('sala')||'convivencia'; if(!ALAS.includes(sala))return generico(); return fim(200,{ok:true,mensagens:CONVERSA_DEMO.filter(x=>x.sala===sala).slice(-60).map(({sala:_s,...x})=>x)});}
    if(req.method==='POST'&&acao==='mensagem'){const texto=String(d.texto||''); if(!ALAS.includes(d.sala)||!texto.trim()||texto.length>2000||!/^[a-f0-9-]{36}$/.test(String(d.chave||'')))return generico(); const id=String(CONVERSA_DEMO.length+1); CONVERSA_DEMO.push({id,sala:d.sala,pessoa_id:eu,nome:'Operador de teste',texto:texto.trim(),criado_em:new Date().toISOString()}); return fim(200,{ok:true,id});}
    return null; }
  if(req.method==='GET'&&acao==='recados-resumo'){const m=new Map(); for(const x of R)if(x.para===eu&&!x.lido_em){const y=m.get(x.de)||{de:x.de,nao_lidos:0,ultimo:x.criado_em}; y.nao_lidos++; if(x.criado_em>y.ultimo)y.ultimo=x.criado_em; m.set(x.de,y);} return fim(200,{ok:true,resumo:[...m.values()]});}
  if(req.method==='GET'&&acao==='recados'){const com=q.get('com')||''; if(!/^\d{1,18}$/.test(com))return fim(400,{error:'Pessoa inválida.'}); return fim(200,{ok:true,recados:R.filter(x=>(x.de===eu&&x.para===com)||(x.de===com&&x.para===eu)).slice(-60)});}
  if(req.method!=='POST')return null;
  if(acao==='recados-lidos'){const com=String(d.com||''); for(const x of R)if(x.de===com&&x.para===eu&&!x.lido_em)x.lido_em=new Date().toISOString(); return fim(200,{ok:true});}
  const para=String(d.para||''), texto=String(d.texto||''); if(!/^\d{1,18}$/.test(para))return fim(400,{error:'Pessoa inválida.'}); if(para===eu)return fim(400,{error:'Escolha outra pessoa.'}); if(!texto.trim()||texto.length>2000)return fim(400,{error:'Escreva um recado de até 2.000 caracteres.'}); if(!/^[a-f0-9-]{36}$/.test(String(d.chave||'')))return fim(400,{error:'Identificador de recado inválido.'}); if(para==='99')return fim(404,{error:'Pessoa não encontrada.'});
  const id=String(R.length+1); R.push({id,de:eu,para,texto:texto.trim(),criado_em:new Date().toISOString(),lido_em:null}); return fim(200,{ok:true,id});
}

// ── Academy (area=setor_pessoas&aba=academy; trilha_salvar, trilha_atribuir, aula_feita) ──
// DEMO_DONO=1 responde como gestão. DEMO_ACADEMY_VAZIO=1 sem trilhas; DEMO_ACADEMY_MODELO=1 como antes da ativação.
let ACADEMY_DEMO=null;
function academyDemo(req,url,body,reply){
  const K=calculosDePessoas, q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), gestao=Boolean(process.env.DEMO_DONO), eu='1';
  if(url.pathname!=='/api/painel'||q.get('area')!=='setor_pessoas')return null;
  const hoje=new Date(Date.now()-3*3600e3).toISOString().slice(0,10), dia=(n)=>{const d=new Date(hoje+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}, pessoas=[['1','Operador de teste'],['3','Bia Design'],['4','Jota Júnior'],['5','Rui Motion']];
  if(!ACADEMY_DEMO){let n=0; const aula=(titulo,tipo,minutos,link)=>({id:String(++n),titulo,tipo,link,minutos});
    ACADEMY_DEMO=process.env.DEMO_ACADEMY_VAZIO||process.env.DEMO_ACADEMY_MODELO?{trilhas:[],atrib:[],feitas:[],n:0}:{trilhas:[{id:'1',nome:'Primeira semana na Vybe',descricao:'O básico para começar bem: quem somos, como a produção anda e onde fica cada coisa.',aulas:[aula('Boas-vindas: quem é a Vybe','video',10,'https://exemplo.invalid/boas-vindas'),aula('Como funciona o Vybe OS','video',15,'https://exemplo.invalid/vybe-os'),aula('Fluxo de uma peça: do briefing à veiculação','doc',15,'https://exemplo.invalid/fluxo'),aula('Combinados da equipe e o RH','doc',10,'')]},
      {id:'2',nome:'Mídia paga para quem atende',descricao:'',aulas:[aula('O que é resultado no Meta','video',12,'https://exemplo.invalid/meta'),aula('Como ler o relatório do cliente','doc',8,'https://exemplo.invalid/relatorio')]},{id:'3',nome:'Trilha sem aulas ainda',descricao:'Rascunho.',aulas:[]}],
      atrib:[['1','1',dia(6)],['1','3',dia(-4)],['1','4',null],['2','3',dia(10)],['2','5',dia(2)]].map(([trilha_id,pessoa_id,prazo])=>({trilha_id,pessoa_id,prazo})),feitas:[['1','1'],['2','1'],['1','3'],['2','3'],['3','3'],['4','3'],['5','5']].map(([aula_id,pessoa_id])=>({aula_id,pessoa_id})),n};}
  const S=ACADEMY_DEMO, nome=(id)=>pessoas.find(p=>p[0]===id)?.[1]||'', feitasDe=(pid)=>S.feitas.filter(x=>x.pessoa_id===pid).map(x=>x.aula_id);
  if(req.method==='GET'&&q.get('aba')==='academy'){const prov=!process.env.DEMO_ACADEMY_MODELO, at=gestao?S.atrib:S.atrib.filter(a=>a.pessoa_id===eu);
    const trilhas=S.trilhas.map((t,i)=>({id:t.id,nome:t.nome,descricao:t.descricao,ordem:i,aulas:t.aulas.map((a,j)=>({...a,trilha_id:t.id,ordem:j+1})),minha:at.some(a=>a.trilha_id===t.id&&a.pessoa_id===eu),progresso:K.progressoDaTrilha(t.aulas,feitasDe(eu)),...(gestao?{atribuidas:at.filter(a=>a.trilha_id===t.id).map(a=>({...a,nome:nome(a.pessoa_id),progresso:K.progressoDaTrilha(t.aulas,feitasDe(a.pessoa_id))}))}:{})}));
    return fim(200,{ok:true,aba:'academy',eu:{id:eu,nome:'Operador de teste'},hoje,gestao,provisionado:prov,trilhas,feitas:feitasDe(eu),modelo:prov?null:K.TRILHA_PADRAO,...(gestao?{pessoas:pessoas.map(([id,n])=>({id,nome:n}))}:{})});}
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{} if(!['trilha_salvar','trilha_atribuir','aula_feita'].includes(d.acao))return null;
  if(d.acao==='aula_feita'){const id=String(d.aula_id||''); if(!S.trilhas.some(t=>t.aulas.some(a=>a.id===id)))return fim(404,{error:'Aula não encontrada.'}); S.feitas=S.feitas.filter(x=>!(x.aula_id===id&&x.pessoa_id===eu)); if(d.feita!==false)S.feitas.push({aula_id:id,pessoa_id:eu}); return fim(200,{ok:true,aula_id:id,feita:d.feita!==false});}
  if(!gestao)return fim(403,{error:'Só os donos e quem administra fazem isso.'});
  if(d.acao==='trilha_atribuir'){const t=String(d.trilha_id||''), p=String(d.pessoa_id||''); if(d.prazo&&!/^\d{4}-\d{2}-\d{2}$/.test(d.prazo))return fim(400,{error:'Prazo: data inválida.'}); if(!nome(p))return fim(400,{error:'Pessoa indisponível.'}); if(!S.trilhas.some(x=>x.id===t))return fim(404,{error:'Trilha não encontrada.'});
    S.atrib=S.atrib.filter(a=>!(a.trilha_id===t&&a.pessoa_id===p)); if(d.remover!==true)S.atrib.push({trilha_id:t,pessoa_id:p,prazo:d.prazo||null}); return fim(200,{ok:true,trilha_id:t,pessoa_id:p});}
  const nomeT=String(d.nome||'').trim(); if(!nomeT)return fim(400,{error:'Informe nome da trilha.'}); if(!Array.isArray(d.aulas)||d.aulas.length>60)return fim(400,{error:'Até 60 aulas por trilha.'});
  const aulas=[]; for(const [i,a] of d.aulas.entries()){const minutos=a?.minutos==null?10:a.minutos, titulo=String(a?.titulo||'').trim(), link=String(a?.link||'').trim(); if(!Number.isInteger(minutos)||minutos<1||minutos>600)return fim(400,{error:`Aula ${i+1}: minutos de 1 a 600.`}); if(!titulo)return fim(400,{error:`Informe aula ${i+1}: título.`}); if(!['video','doc'].includes(a.tipo||'video'))return fim(400,{error:'Tipo inválido.'}); if(link&&!/^https:\/\/[^\s]+$/.test(link))return fim(400,{error:`Aula ${i+1}: link: use um endereço que comece com https://`}); aulas.push({id:a.id?String(a.id):String(++S.n),titulo,tipo:a.tipo||'video',link,minutos});}
  if(S.trilhas.some(t=>t.nome.toLowerCase()===nomeT.toLowerCase()&&t.id!==String(d.id||'')))return fim(409,{error:'Já existe uma trilha com esse nome.'});
  let t=d.id?S.trilhas.find(x=>x.id===String(d.id)):null; if(d.id&&!t)return fim(404,{error:'Trilha não encontrada.'}); if(!t){t={id:String(Math.max(0,...S.trilhas.map(x=>Number(x.id)))+1)};S.trilhas.push(t);} Object.assign(t,{nome:nomeT,descricao:String(d.descricao||'').trim(),aulas});
  const vivas=new Set(S.trilhas.flatMap(x=>x.aulas.map(a=>a.id))); S.feitas=S.feitas.filter(x=>vivas.has(x.aula_id)); return fim(200,{ok:true,id:t.id});
}

// ── Agentes (area=vybes: etapa=agentes|perfis|estados e os POST aprovacao|achado) ──
// DEMO_DONO=1 decide; sem ela, os estados respondem 403. DEMO_AGENTES_FORA=1 simula a central sem sinal.
let AG_DEMO=null, AG_META=null, AG_GRAVOU=null;
function agentesDemo(req,url,body,reply){
  const q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), dono=Boolean(process.env.DEMO_DONO); if(url.pathname!=='/api/painel')return null;
  if(q.get('area')==='series'){ AG_META=AG_META||{meta:75,configurado:false}; const dia=(n)=>new Date(Date.now()-n*86400e3).toISOString().slice(0,10);
    if(req.method==='GET'){ if(q.get('para')!=='agentes')return null; const serie=(base,passo)=>({sujeito:'',nome:'',pontos:Array.from({length:16},(_,i)=>({dia:dia(15-i),valor:Math.max(0,Math.min(100,base-((15-i)*passo)+((i*7)%5)))})),origens:[]});
      return fim(200,{ok:true,para:'agentes',hoje:dia(0),acerto:{concierge:serie(82,0.5),copy:serie(91,0.2),design:serie(58,-1.2),midia:serie(67,0.8),bi:serie(88,0.3)},meta:AG_META,pode:{meta:dono}});}
    let d={};try{d=JSON.parse(String(body||'{}'));}catch{} if(d.acao==='acerto'){ if(!dono)return fim(403,{error:'Só um dono grava o acerto dos agentes.'}); AG_GRAVOU=d.agentes; return fim(200,{ok:true,gravados:Object.keys(d.agentes||{}).length}); }
    if(d.acao==='meta_acerto'){ if(!dono)return fim(403,{error:'Só um dono muda a meta dos agentes.'}); if(!Number.isInteger(d.meta)||d.meta<1||d.meta>100)return fim(400,{error:'Meta: use um número inteiro de 1 a 100.'}); AG_META={meta:d.meta,configurado:true}; return fim(200,{ok:true,meta:AG_META}); } return null; }
  if(q.get('area')!=='vybes')return null;
  const etapa=q.get('etapa')||'', h=(n)=>new Date(Date.now()-n*3600e3).toISOString(), fora=()=>fim(502,{error:'Não foi possível abrir o VYBES agora.'});
  if(!AG_DEMO){const A=(chave,gravidade,tipo,cliente,fato,prova,sugestao,horas,ref='')=>({chave,tipo,cliente,ref,titulo:fato,fato,prova,sugestao,gravidade,estado:'aberto',primeiraVez:h(horas),ultimaVez:h(1),vezes:3});
    AG_DEMO={pedidos:[{id:'ab12',setor:'concierge',agente:'Mateus',tipo:'mensagem',resumo:'Responder a Hellen sobre o prazo do carrossel',destino:'grupo da Hellen',previa:'Oi, Hellen! O carrossel sai amanhã cedo, como combinado.',status:'pendente',criadoEm:h(2),expiraEm:h(-4)},{id:'cd34',setor:'compras',agente:'Nestor',tipo:'cotacao',resumo:'Pedir cotação de 500 cartões à gráfica',destino:'Gráfica demonstração',previa:'',status:'pendente',criadoEm:h(5),expiraEm:h(-19)}],
      achados:{design:[A('d1','alta','prazo','Gonzalez','Gonzalez: peça vence amanhã sem arte','Card - Promoção relâmpago, prazo 12/12','Avisar o Danilo',20,'vybe:2010'),A('d2','alta','prazo','Hellen','Hellen: peça vence amanhã sem arte','Carrossel - Série 3','Avisar o Danilo',18),A('d3','media','fila','','Três peças paradas em Para aprovação','','',40)],coordenacao:[A('c1','alta','sobrecarga','','Bia Design com 14 peças para esta semana','Capacidade 12','Redistribuir duas peças',9),A('c2','baixa','fila','','Fila do vídeo abaixo da média','','',70),A('c3','media','fila','','Duas peças sem responsável','','',30)],midia:[A('m1','alta','verba','Copirecê','Copirecê: a verba parou ontem','Anteontem R$ 37,28, ontem R$ 0,00','Conferir o pagamento',14)],bi:[A('m1b','alta','verba','Copirecê','Copirecê: a verba parou ontem','Anteontem R$ 37,28, ontem R$ 0,00','Conferir o pagamento',13)]},
      licoes:{concierge:[{id:'l1',texto:'Cliente Bar do Zé só responde depois das 14h',prova:'4 conversas em 3 semanas',estado:'em_revisao',criadaEm:h(50)}],copy:[{id:'l7',texto:'Evitar a palavra "imperdível" nas legendas da Hellen',prova:'3 alterações pedidas',estado:'em_revisao',criadaEm:h(90)},{id:'l8',texto:'Título com até 6 palavras',prova:'',estado:'incorporada',criadaEm:h(400)}]},
      nota:{concierge:82,copy:91,design:58,coordenacao:74,compras:null,midia:67,bi:88,automacao:95,orquestrador:80},fechados:[],modo:{compras:{estado:'pausado',ate:h(-72)}},rotinaOff:{},atribs:[{id:'at1',setor:'design',texto:'Conferir as artes que saem amanhã e apontar o que falta',cliente:'',frequencia:'diaria',frequenciaTexto:'Todo dia',horario:'17:00',estado:'ativa',proxima:h(-3),ultimaVez:h(21),criadaEm:h(200),criadaPor:'Paulo',vezes:8},{id:'at2',setor:'design',texto:'Revisar o manual de marca da Hellen',cliente:'Hellen',frequencia:'uma_vez',frequenciaTexto:'Uma vez',horario:'09:00',estado:'pausada',proxima:null,ultimaVez:null,criadaEm:h(90),criadaPor:'Deivid',vezes:0}],seq:3};}
  const S=AG_DEMO, PL=[['orquestrador','VYBES','ativo'],['concierge','Mateus','sombra'],['copy','Augusto','ativo'],['design','Danilo','sombra'],['coordenacao','Heitor','sombra'],['compras','Nestor','sombra'],['automacao','Cícero','ativo'],['midia','Ícaro','sombra'],['bi','Alex','sombra']];
  const perfil=(setor)=>{const p=PL.find(x=>x[0]===setor); if(!p)return {ok:false,status:404,error:'Agente não encontrado.'}; if(setor==='compras'&&process.env.DEMO_AGENTES_FALTA)return {ok:false,status:502,error:'Sem perfil da central agora.'};
    const abertos=(S.achados[setor]||[]).filter(a=>!S.fechados.includes(a.chave)), resolvidos=(S.achados[setor]||[]).filter(a=>S.fechados.includes(a.chave)).map(a=>({...a,estado:'resolvido',fechadoEm:h(0),comoFechou:'fechado por um dono'}));
    const rot=(id,quando,texto,motor,extra={})=>({id:`${setor}.${id}`,setor,quando,texto,evita:'Problema passar sem ninguém ver',nova:false,fixa:false,motor,le:['vybe_os'],leNomes:['Vybe OS'],gera:['achados'],geraNomes:['Achados'],codigo:`core/rotinas-agentes.js#${id}`,ultimaRodada:{em:h(5)},...extra,ligada:extra.fixa?true:!S.rotinaOff[`${setor}.${id}`],desligadaPor:S.rotinaOff[`${setor}.${id}`]?'Operador':undefined});
    const dia=(n)=>new Date(Date.now()-n*86400e3).toISOString().slice(0,10), historico=setor==='compras'?{}:Object.fromEntries([9,7,6,5,4,3,2,1,0].map((n,i)=>[dia(n),{concluidas:3+(i*7)%5,falhas:i%4===0?1:0,aguardando:0}]));
    return {ok:true,fonte:'central-vybes',perfil:{setor,agente:p[1],estado:p[2],achados:{abertos,resolvidos},licoes:S.licoes[setor]||[],rotinas:[rot('manha','todo dia 07:30','Conferência da manhã','logica',{fixa:setor==='orquestrador'}),rot('tarde','todo dia 13:00','Ronda da tarde','misto',{nova:true}),rot('noite','todo dia 18:00','Fechamento do dia','qwen'),rot('semana','segunda 08:00','Resumo da semana','qwen'),rot('lembretes','quando pedem','Lembretes pedidos','vybe_os',{fixa:true})],historico,
      numeros:{abertos:abertos.length,altas:abertos.filter(a=>a.gravidade==='alta').length,resolvidos7d:6+resolvidos.length,errados7d:1,acerto:S.nota[setor]??null,horasAteResolver:setor==='compras'?null:7.5,decididas14d:setor==='bi'?20:12,aceitas14d:setor==='bi'?17:9,aceitacao:setor==='bi'?85:75},projecao:{proximas:[{em:h(-3),tipo:'rotina',id:'noite',texto:'Fechamento do dia'},{em:h(-17),tipo:'rotina',id:'manha',texto:'Conferência da manhã'},...S.atribs.filter(a=>a.setor===setor&&a.estado==='ativa').map(a=>({em:a.proxima,tipo:'atribuicao',id:a.id,texto:a.texto}))],tendencia:setor==='design'?'mais problemas aparecendo':'estável',subirNivel:setor==='bi'?'20 decisões em 14 dias, 85% aceitas':setor==='copy'?'acerto de 91% em 7 dias':null}}};};
  if(req.method==='GET'){ if(!['agentes','perfis','estados'].includes(etapa))return null; if(process.env.DEMO_AGENTES_FORA)return fora();
    if(etapa==='agentes')return fim(200,{ok:true,geradoEm:new Date().toISOString(),fonte:'central-vybes',lidoEm:Date.now(),agentes:PL.map(([setor,agente,modo])=>({setor,andar:'',nome:setor,agente,estado:setor==='automacao'?'falhou':'disponivel',tarefa:null,desde:null,situacao:'',emCurso:0,modo:S.modo[setor]?.estado||modo,modoAte:S.modo[setor]?.ate||undefined,
      ultimos:setor==='automacao'?[{estado:'falhou',em:h(1),tarefa:'Recalcular prioridades da madrugada',ferramenta:'rotina',ref:'r1',resultado:'',erro:'O Vybe OS não respondeu em 20 s'}]:setor==='concierge'?[{estado:'aguardando_aprovacao',em:h(0.05),tarefa:'Mandar o lembrete que a Bia pediu',ferramenta:'executor_aprovacao',ref:'x9',resultado:'',erro:''},{estado:'concluida',em:h(3),tarefa:'Resumo da manhã',ferramenta:'rotina',ref:'r2',resultado:'ok',erro:''}]:setor==='design'?[{estado:'aguardando_aprovacao',em:h(30),tarefa:'Propor troca de responsável do Card da Hellen',ferramenta:'proposta',ref:'p3',resultado:'',erro:''}]:setor==='copy'?[{estado:'concluida',em:h(4),tarefa:'Revisar as legendas de amanhã',ferramenta:'rotina',ref:'vybe:2010',resultado:'3 legendas com ajuste sugerido',erro:''},{estado:'concluida',em:h(28),tarefa:'Resumo da manhã',ferramenta:'rotina',ref:'r2',resultado:'',erro:''}]:[]})),atribuicoes:S.atribs,rotinas:{}});
    if(etapa==='perfis'){const ids=(q.get('setores')||'').split(',').filter(Boolean); if(!ids.length)return fim(400,{error:'Informe os agentes.'}); return fim(200,{ok:true,fonte:'central-vybes',perfis:Object.fromEntries(ids.map(s=>[s,perfil(s)]))});}
    if(!dono)return fim(403,{error:'Só os donos veem os pedidos de aprovação.'}); return fim(200,{ok:true,fonte:'central-vybes',lidoEm:Date.now(),agentes:[],pedidos:S.pedidos.filter(p=>p.status==='pendente'),recentes:[]});}
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{} if(!['aprovacao','achado','estado','rotina','atribuir'].includes(d.etapa))return null; if(!dono)return fim(403,{error:'Só os donos (Paulo, Vinícius, Ewerton e Deivid) dão atribuições aos agentes.'});
  if(d.etapa==='estado'){ if(!PL.some(x=>x[0]===d.setor))return fim(400,{error:'Agente inválido.'}); if(!['ativo','sombra','pausado','desligado'].includes(d.estado))return fim(400,{error:'Estado inválido.'}); if(d.ate&&d.estado!=='pausado')return fim(400,{error:'A data de volta só vale para pausar.'}); if(d.ate&&!(Date.parse(d.ate)>Date.now()&&Date.parse(d.ate)<Date.now()+90*86400e3))return fim(400,{error:'A data de volta precisa ser no futuro (até 90 dias).'}); S.modo[d.setor]={estado:d.estado,ate:d.ate||null}; return fim(200,{ok:true,agente:{setor:d.setor,estado:d.estado}});}
  if(d.etapa==='rotina'){ if(!['ligar','desligar'].includes(d.acao))return fim(400,{error:'Ação inválida.'}); if(/lembretes$/.test(String(d.id)))return fim(400,{error:'Essa rotina é de lembrete pedido pela pessoa e não desliga por aqui.'}); if(d.acao==='desligar')S.rotinaOff[d.id]=1; else delete S.rotinaOff[d.id]; return fim(200,{ok:true});}
  if(d.etapa==='atribuir'){ if(d.acao==='criar'){ if(!String(d.texto||'').trim())return fim(400,{error:'Escreva o que o agente deve fazer.'}); if(/falha/i.test(d.texto))return fim(400,{error:'Limite de atribuições ativas.'}); if(!/^\d\d:\d\d$/.test(d.horario||''))return fim(400,{error:'Horário inválido.'}); const FT={uma_vez:'Uma vez',diaria:'Todo dia',semanal:'Toda semana',mensal:'Todo mês'}; if(!FT[d.frequencia])return fim(400,{error:'Frequência inválida.'}); const a={id:'at'+(S.seq++),setor:d.setor,texto:String(d.texto).trim(),cliente:d.cliente||'',frequencia:d.frequencia,frequenciaTexto:FT[d.frequencia],horario:d.horario,estado:'ativa',proxima:h(-20),ultimaVez:null,criadaEm:h(0),criadaPor:'Operador',vezes:0}; S.atribs.push(a); return fim(200,{ok:true,atribuicao:a});}
    const a=S.atribs.find(x=>x.id===d.id); if(!a)return fim(400,{error:'Atribuição não encontrada.'}); if(d.acao==='remover')S.atribs=S.atribs.filter(x=>x!==a); else if(d.acao==='pausar'){a.estado='pausada';a.proxima=null;} else if(d.acao==='retomar'){a.estado='ativa';a.proxima=h(-20);} else return fim(400,{error:'Ação inválida.'}); return fim(200,{ok:true,atribuicao:a});}
  if(d.etapa==='aprovacao'){const p=S.pedidos.find(x=>x.id===d.id); if(!['aprovar','recusar'].includes(d.decisao))return fim(400,{error:'Decisão inválida.'}); if(!p||p.status!=='pendente')return fim(400,{error:'Esse pedido já foi decidido.'}); p.status=d.decisao==='aprovar'?'aprovado':'recusado'; p.motivo=d.motivo||'';
    return fim(200,p.id==='cd34'&&d.decisao==='aprovar'?{ok:false,falhou:true,erro:'a gráfica não tem e-mail cadastrado'}:{ok:true,pedido:p});}
  if(d.licao){ if(!['incorporar','contestar'].includes(d.acao))return fim(400,{error:'Ação inválida.'}); for(const l of Object.values(S.licoes).flat())if(l.id===d.licao){l.estado=d.acao==='incorporar'?'incorporada':'contestada';return fim(200,{ok:true});} return fim(400,{error:'Lição não encontrada.'});}
  if(!['resolvido','ignorar','errado'].includes(d.acao))return fim(400,{error:'Ação inválida.'}); if(S.fechados.includes(d.chave))return fim(400,{error:'Esse achado já foi fechado.'}); if(!Object.values(S.achados).flat().some(a=>a.chave===d.chave))return fim(400,{error:'A central recusou a mudança.'}); S.fechados.push(d.chave); return fim(200,{ok:true});
}

// ── Minha sala (area=minha_sala: a cor e o foco) ──
let SALA_DEMO=null, MAPA_DEMO=null;
function minhaSalaDemo(req,url,body,reply){
  const q=url.searchParams, fim=(...a)=>({fim:reply(...a)}); if(url.pathname!=='/api/painel')return null;
  // Salvar a decoração da sala (area=escritorio&acao=mapa), em memória: confere a versão e o inventário como o servidor.
  if(q.get('area')==='escritorio'&&q.get('acao')==='mapa'&&req.method==='POST'){ let d={};try{d=JSON.parse(String(body||'{}'));}catch{} MAPA_DEMO=MAPA_DEMO||{}; const atual=MAPA_DEMO[d.camada]?.versao||0;
    if(!/^sala-\d+$/.test(String(d.camada||'')))return fim(400,{error:'Camada inválida.'}); if(!Array.isArray(d.itens))return fim(400,{error:'Itens inválidos.'}); if(Number(d.versao||0)!==atual)return fim(409,{error:'Alguém salvou esta área antes. Recarregue para ver a versão nova.'});
    const tem=economiaDemoV3().inv, n={}; for(const it of d.itens)n[it[0]]=(n[it[0]]||0)+1; const faltam=Object.keys(n).filter(c=>n[c]>(tem[c]||0)); if(faltam.length)return fim(409,{error:`Faltam no inventário: ${faltam.map(c=>`${c} (no quarto ${n[c]}, você tem ${tem[c]||0})`).join('; ')}. Tire do quarto ou compre no Catálogo para salvar.`,faltam});
    MAPA_DEMO[d.camada]={itens:d.itens,versao:atual+1,decoracao:d.decoracao}; return fim(200,{ok:true,camada:d.camada,versao:atual+1,itens:d.itens}); }
  if(q.get('area')!=='minha_sala')return null;
  if(process.env.DEMO_SALA_FORA)return fim(503,{error:'Esta parte ainda está sendo ligada.',migracao_pendente:true});
  SALA_DEMO=SALA_DEMO||{cor:'#dce6f8',foco:null,focos:2,segundos:3000}; const S=SALA_DEMO, ok=()=>fim(200,{ok:true,pessoa_id:1,cor:S.cor,foco:S.foco,hoje:{focos:S.focos,segundos:S.segundos},minha:true});
  if(req.method==='GET')return ok(); if(req.method!=='POST')return fim(405,{error:'Método não permitido.'}); let d={};try{d=JSON.parse(String(body||'{}'));}catch{}
  if(d.acao==='cor'){ if(d.cor!=null&&d.cor!==''&&!/^#[0-9a-f]{6}$/i.test(d.cor))return fim(400,{error:'Cor no formato #rrggbb.'}); S.cor=d.cor?String(d.cor).toLowerCase():null; return ok(); }
  const fechar=()=>{ if(S.foco){ S.segundos+=Math.round((Date.now()-Date.parse(S.foco.inicio))/1000); S.foco=null; } };
  if(d.acao==='foco_iniciar'){ fechar(); S.focos+=1; S.foco={id:S.focos,inicio:new Date().toISOString(),item:String(d.item||'').slice(0,80),rotulo:String(d.rotulo||'').slice(0,200)}; return ok(); }
  if(d.acao==='foco_parar'){ fechar(); return ok(); } return fim(400,{error:'Ação desconhecida.'});
}

// ── Loja (area=escritorio: acao=economia, comprar, vender) ──
// Preços, estoque e vitrine são os de lojaDemo(); o saldo, o inventário e os lotes de compra ficam em memória.
let LOJA_V3=null;
function economiaDemoV3(){ return LOJA_V3=LOJA_V3||{saldo:700,inv:{shelves_norja:2,bling_sofa_mu:1},lotes:{shelves_norja:[[2,25]]},vendidos:{},historico:[{tipo:'compra',classes:['shelves_norja'],unidades:2,valor:-50,em:new Date(Date.now()-864e5).toISOString()}],chaves:new Set()}; }
function lojaDemoV3(req,url,body,reply){
  const q=url.searchParams, fim=(...a)=>({fim:reply(...a)}), acao=q.get('acao'); if(url.pathname!=='/api/painel'||q.get('area')!=='escritorio'||!['economia','comprar','vender'].includes(acao))return null;
  const S=economiaDemoV3(), L=lojaDemo(), essenciais=QUARTOS.essenciais||[], comum=L.raridades.find(r=>r.chave==='comum')?.preco??25;
  const itens=L.itens.map(i=>({...i,restante:i.restante==null?null:Math.max(0,i.restante-(S.vendidos[i.classe]||0))})), item=(c)=>itens.find(i=>i.classe===c), preco=(c)=>item(c)?.preco??comum;
  const economia=()=>({disponivel:true,saldo:S.saldo,inventario:Object.entries(S.inv).filter(([,n])=>n>0).map(([classe,quantidade])=>({classe,quantidade})),essenciais,preco:25,vendiveis:Object.fromEntries(Object.entries(S.lotes).filter(([,l])=>l.length)),historico:S.historico.slice(0,40),loja:{...L,itens},
    ritmo:{dias:Array.from({length:7},(_,i)=>({dia:new Date(Date.now()-(6-i)*864e5).toISOString().slice(0,10),moedas:[10,0,14,22,0,12,26][i],xp:0})),porDia:12},kits:[],origens:{},pontos:{nivel:3,xp:40,xpProximo:140}});
  if(process.env.DEMO_LOJA_FORA)return fim(200,{ok:true,economia:{disponivel:false,motivo:'A loja ainda está sendo ligada.'}});
  if(acao==='economia'){ if(req.method!=='GET')return null; return fim(200,{ok:true,economia:economia()}); }
  if(req.method!=='POST')return null; let d={};try{d=JSON.parse(String(body||'{}'));}catch{} const c=String(d.classe||''); if(!/^[0-9a-f-]{36}$/i.test(String(d.chave||'')))return fim(400,{error:'Identificador da compra inválido.'}); if(S.chaves.has(d.chave))return fim(200,{ok:true,repetido:true,economia:economia()});
  if(acao==='comprar'){ const i=item(c), f=i&&L.raridades.find(r=>r.chave===i.raridade); if(!/^[a-z0-9_*]{1,64}$/i.test(c))return fim(400,{error:'Este móvel ainda não está disponível na loja.'}); if(essenciais.includes(c))return fim(400,{error:'Os móveis essenciais já são gratuitos.'}); if(i?.marco)return fim(400,{error:'Este móvel não se compra: vem com um marco da ficha.'});
    if(i&&i.restante===0)return fim(409,{error:'Esgotado: todos os exemplares já foram comprados.'}); if(f?.vitrine>0&&!L.vitrine.includes(c))return fim(409,{error:'Este móvel não está na vitrine desta semana.'}); if(Number(d.precoEsperado)!==preco(c))return fim(409,{error:'O preço mudou. Atualize a loja e confirme o valor novamente.'}); if(S.saldo<preco(c))return fim(409,{error:'VybeCoins insuficientes.'});
    S.chaves.add(d.chave); S.saldo-=preco(c); S.inv[c]=(S.inv[c]||0)+1; (S.lotes[c]=S.lotes[c]||[]).push([1,preco(c)]); S.vendidos[c]=(S.vendidos[c]||0)+1; S.historico.unshift({tipo:'compra',classes:[c],unidades:1,valor:-preco(c),em:new Date().toISOString()}); return fim(200,{ok:true,economia:economia()}); }
  const lote=S.lotes[c]?.[0], postos=Object.values(MAPA_DEMO||{}).flatMap(m=>m.itens||[]).filter(i=>i[0]===c).length; if(essenciais.includes(c))return fim(400,{error:'Este móvel não se vende.'}); if(!lote)return fim(409,{error:'Só dá para vender o que foi comprado na loja (prêmios, presentes e trocas ficam).'}); if((S.inv[c]||0)-postos<1)return fim(409,{error:'Guarde a unidade (tire do quarto) antes de vender.'}); if(Number(d.valorEsperado)!==lote[1])return fim(409,{error:'O valor mudou. Abra a ficha de novo e confirme.'});
  S.chaves.add(d.chave); S.saldo+=lote[1]; S.inv[c]-=1; lote[0]-=1; if(lote[0]<1)S.lotes[c].shift(); S.vendidos[c]=Math.max(0,(S.vendidos[c]||0)-1); S.historico.unshift({tipo:'venda',classes:[c],unidades:1,valor:lote[1],em:new Date().toISOString()}); return fim(200,{ok:true,repetido:false,valor:lote[1],economia:economia()});
}
