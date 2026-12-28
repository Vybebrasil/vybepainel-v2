// O DESENHO ORIGINAL DAS SALAS (arte do Habbo, 2D): o mesmo motor do Escritório (vybe-escritorio-planta.js e
// vybe-escritorio-mapa.js), que são scripts globais, empacotado como um módulo só. Nada vaza para o navegador inteiro:
// tudo o que eles declaram fica dentro do módulo. `estado` é o pouco do Escritório antigo que a planta consulta (o
// catálogo de plantas e a edição em curso). Usado pelo Vite (vite.config.ts) e pelos testes.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../', import.meta.url), ler = (f) => readFileSync(new URL(f, RAIZ), 'utf8');
export const FONTES = ['vybe-escritorio-planta.js', 'vybe-escritorio-mapa.js'].map((f) => fileURLToPath(new URL(f, RAIZ)));
const NOMES = ['criarMapaEscritorio', 'mapaCarregarMovel', 'mapaDesenharMovel', 'mapaDirecaoValida', 'mapaEhDeParede', 'mapaFisica', 'mapaCarregarFisica', 'mapaAlturaMovel', 'mapaTopoMovel', 'mapaDirecaoDoPasso', 'mapaMontarGrade', 'mapaCaminho',
  'escritorioPlantaDoQuarto', 'escritorioMoveisDaSala', 'escritorioDimQuarto', 'escritorioParedesDoQuarto', 'escritorioPisosDoPerfil', 'escritorioCeldasDoPerfil', 'escritorioParedesDoPerfil', 'escritorioTexturasDoPerfil', 'ESCRITORIO_PLANTA', 'ESCRITORIO_PLANTA_DESDE', 'ESCRITORIO_QUARTO_MAX', 'ESCRITORIO_LUZES_SALA'];
// A versão da pasta de arte vai no endereço de cada desenho (a mesma conta de scripts/build.mjs): o navegador guarda e só busca de novo quando a arte muda.
export function versaoDaArte() { const pasta = new URL('assets/escritorio/habbo/', RAIZ), h = createHash('sha256'); for (const f of readdirSync(pasta).filter((f) => /\.(png|json)$/.test(f)).sort()) h.update(f).update(readFileSync(new URL(f, pasta))); return h.digest('hex').slice(0, 12); }
export const codigoDoMotor = (versao = versaoDaArte()) => `const escritorio = { base: null, edicao: null };\nconst ESCRITORIO_ARTE_VERSAO = ${JSON.stringify(versao)};\n${FONTES.map((f) => readFileSync(f, 'utf8')).join('\n')}\nexport { escritorio as estado, ${NOMES.join(', ')} };\n`;
