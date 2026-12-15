import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo/tokens.gerado.css';
import './estilo/base.css';
import { ProvedorSessao } from './dados/sessao';
import { Casca } from './casca/Casca';
import { vigiarVersao } from './casca/versao';

vigiarVersao();
createRoot(document.getElementById('raiz')!).render(
  <StrictMode><ProvedorSessao><Casca /></ProvedorSessao></StrictMode>,
);
