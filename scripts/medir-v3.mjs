// Mede a versão atual (/) contra a nova (/v3/) no mesmo banco de teste e na mesma máquina.
//   node scripts/servidor-de-teste.mjs   (depois de npm run build)   e   node scripts/medir-v3.mjs
// Abre um Chrome sem janela, com perfil descartável; só fala com o servidor de teste local.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:4600', VOLTAS = Number(process.env.VOLTAS || 5), PORTA = 9377;
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(existsSync);
if (!exe) throw new Error('Nenhum Chrome ou Edge encontrado.');
const perfil = mkdtempSync(join(tmpdir(), 'medir-v3-')), chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
const espera = (ms) => new Promise((k) => setTimeout(k, ms)), mediana = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
let alvo; for (let i = 0; i < 50 && !alvo; i++) { await espera(200); alvo = await fetch(`http://127.0.0.1:${PORTA}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
const ws = new WebSocket(alvo.webSocketDebuggerUrl), pend = new Map(); let n = 0, rede = { pedidos: 0, api: 0, bytes: 0 }, url = new Map();
await new Promise((k) => { ws.onopen = k; });
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); }
  if (d.method === 'Network.requestWillBeSent') { url.set(d.params.requestId, d.params.request.url); if (d.params.request.url.startsWith('http')) { rede.pedidos++; if (d.params.request.url.includes('/api/')) rede.api++; } }
  if (d.method === 'Network.loadingFinished') rede.bytes += d.params.encodedDataLength; };
const cdp = (method, params = {}) => new Promise((k, x) => { const id = ++n; pend.set(id, (d) => (d.error ? x(new Error(method + ': ' + d.error.message)) : k(d.result))); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'erro na página'); return r.result.value; };
const metricas = async () => Object.fromEntries((await cdp('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
for (const d of ['Page', 'Network', 'Performance', 'Runtime']) await cdp(`${d}.enable`);
await cdp('Network.setCacheDisabled', { cacheDisabled: true });
// Uma máquina comum: processador 4 vezes mais lento que esta.
const LENTA = Number(process.env.LENTA || 1); if (LENTA > 1) await cdp('Emulation.setCPUThrottlingRate', { rate: LENTA });
await cdp('Page.navigate', { url: `${BASE}/v3/` }); await espera(2500);
await js(`fetch('/api/sessao',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'operador@example.test',senha:'demo-local'})}).then(r=>r.status)`);
// Como no dia a dia: tema escolhido e tutoriais já vistos (na primeira vez as duas abrem uma janela por cima).
await js(`fetch('/api/sessao').then(r=>r.json()).then(({pessoa})=>{localStorage.setItem('irecity.tema',${JSON.stringify(process.env.TEMA || 'fume')});localStorage.setItem('irecity.tema.escolheu','1');
  const em=new Date().toISOString(),nomes=['boas-vindas'].concat(['hoje','agencia','tarefas','gestor','mundo','cidade'].map(x=>'tela:'+x));localStorage.setItem('vybe.tour.'+pessoa.id,JSON.stringify({v:1,passeios:Object.fromEntries(nomes.map(n=>[n,em])),dicas:{},semDicas:true}))})`);
// O navegador inteiro (página, desenho e placa de vídeo): é o que esquenta o computador.
const wsN = new WebSocket((await fetch(`http://127.0.0.1:${PORTA}/json/version`).then((r) => r.json())).webSocketDebuggerUrl); await new Promise((k) => { wsN.onopen = k; });
const cpuTotal = () => new Promise((k) => { wsN.onmessage = (m) => k(JSON.parse(m.data).result.processInfo.reduce((t, x) => t + x.cpuTime, 0)); wsN.send(JSON.stringify({ id: 1, method: 'SystemInfo.getProcessInfo' })); });
const saida = {};
// CSS=... liga um estilo extra no v3, para isolar o peso de uma animação.
if (process.env.CSS) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.pathname.startsWith('/v3/'))addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(process.env.CSS)};document.head.append(s)})` });
for (const [nome, caminho] of [['atual', '/'], ['v3', '/v3/']]) {
  if (process.env.SO && process.env.SO !== nome) { saida[nome] = {}; continue; }
  const l = [];
  for (let v = 0; v <= VOLTAS; v++) {
    await cdp('Page.navigate', { url: 'about:blank' }); await espera(300); rede = { pedidos: 0, api: 0, bytes: 0 };
    const a = await metricas(); await cdp('Page.navigate', { url: BASE + caminho });
    // Pronto: a primeira tarefa da fila aparece escrita e visível na tela.
    let pronto = null; const t0 = Date.now();
    while (Date.now() - t0 < 30000) { const p = await js(`(()=>{const t=document.body?.innerText||'';return /(Bom dia|Boa tarde|Boa noite)/.test(t)&&/DiaLab|Academia|Antonov|Alpha|Mangabe/.test(t)?performance.now():0})()`).catch(() => 0); if (p) { pronto = p; break; } await espera(40); }
    await espera(Number(process.env.ASSENTA || 6000)); const b = await metricas(), dom = await js('document.querySelectorAll("*").length'), r = { ...rede };
    const g = await cpuTotal(); await espera(5000); const c = await metricas(), g2 = await cpuTotal();
    const x = { pronto, pedidos: r.pedidos, api: r.api, kb: r.bytes / 1024, trabalho: (b.TaskDuration - a.TaskDuration) * 1000, estilo: (b.RecalcStyleDuration + b.LayoutDuration - a.RecalcStyleDuration - a.LayoutDuration) * 1000, memoria: b.JSHeapUsedSize / 1048576, dom, parada: (c.TaskDuration - b.TaskDuration) / 5 * 100, inteiro: (g2 - g) / 5 * 100 };
    if (v) l.push(x); // a primeira volta só aquece
  }
  saida[nome] = Object.fromEntries(Object.keys(l[0]).map((k) => [k, Math.round(mediana(l.map((x) => x[k] ?? NaN)) * 10) / 10]));
  if (process.env.FOTO) { const f = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); (await import('node:fs')).writeFileSync(`${process.env.FOTO}-${nome}.jpg`, Buffer.from(f.data, 'base64')); }
}
const R = { pronto: 'Primeira tela com as tarefas (ms)', pedidos: 'Pedidos ao abrir', api: 'Destes, ao servidor (API)', kb: 'Baixado ao abrir (KB)', trabalho: 'Trabalho do processador ao abrir (ms)', estilo: 'Destes, estilo e posição (ms)', memoria: 'Memória do JavaScript (MB)', dom: 'Elementos na página', parada: 'Página parada, processador (%)', inteiro: 'Navegador inteiro parado, processador (%)' };
console.log(`Mediana de ${VOLTAS} aberturas sem cache, processador ${LENTA}x mais lento`); console.table(Object.fromEntries(Object.keys(R).map((k) => [R[k], { atual: saida.atual[k], v3: saida.v3[k] }])));
ws.close(); wsN.close(); chrome.kill(); await espera(800); try { rmSync(perfil, { recursive: true, force: true }); } catch { /* o Chrome ainda solta os arquivos */ }
