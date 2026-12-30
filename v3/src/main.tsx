import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo/tokens.gerado.css';
import './estilo/base.css';
import { ehVisita } from './regras/visita.ts';

// Duas portas. O link de "Convidar amigo" (#convite=… e, depois de entrar, #visita) abre só a página da visita: o sistema
// nem é baixado. O resto é o Vybe OS.
const raiz = createRoot(document.getElementById('raiz')!), visita = ehVisita(location.hash);
// Colar o convite numa aba já aberta só muda o que vem depois do #: a página recomeça pela porta certa.
addEventListener('hashchange', () => { if (visita || ehVisita(location.hash)) location.reload(); });
if (visita) void import('./visita/Visita').then(({ Visita }) => raiz.render(<StrictMode><Visita /></StrictMode>));
else void import('./sistema').then(({ Sistema }) => raiz.render(<StrictMode><Sistema /></StrictMode>));
