// Lancement commun de Chrome pour les scripts Playwright (T71, B142) : chemin de Chrome selon le système et choix du rendu.
// CHROME_PATH : autre Chrome. GPU=1 : puce graphique de la machine ; GPU=0 : rendu logiciel (SwiftShader).
// Sans GPU : puce graphique (ANGLE Metal, sans fenêtre) sur Mac, rendu logiciel ailleurs (Linux inchangé). Un script qui ne passe pas
// encore sur la puce graphique, ou qui chronomètre, demande `lancer({ logiciel: true })` (T79 : liste dans docs/domaines/tests.md) ; GPU=1 la force quand même.
// Le moteur de rendu est lu depuis une page et affiché ; le lancement échoue s'il ne correspond pas au mode demandé (pas de repli muet).
import { chromium } from 'playwright';

const mac = process.platform === 'darwin';
export const CHROME = process.env.CHROME_PATH || (mac ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/google-chrome');

// Chargement de page (T85, B165) : en rendu logiciel sur une machine chargée, les 30 s par défaut de Playwright tombaient avant tout contrôle.
// Posé ici sur tous les contextes ; une page qui ne se charge jamais échoue toujours, au bout de ce délai.
export const DELAI_PAGE = 180000;

export async function lancer({ logiciel = false } = {}) {
  const gpu = process.env.GPU ? process.env.GPU !== '0' : mac && !logiciel;
  const args = gpu ? [...(mac ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = await chromium.launch({ executablePath: CHROME, args });
  const contexte = b.newContext.bind(b), page = b.newPage.bind(b);
  // T751 : le jeu suit la langue du navigateur ; les essais lisent le français
  b.newContext = async o => { const c = await contexte({ locale: 'fr-FR', ...o }); c.setDefaultNavigationTimeout(DELAI_PAGE); return c; };
  b.newPage = async o => { const q = await page({ locale: 'fr-FR', ...o }); q.context().setDefaultNavigationTimeout(DELAI_PAGE); return q; };
  const p = await b.newPage();
  const rendu = await p.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2');
    return gl ? String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : 'aucun contexte WebGL2'; });
  await p.close();
  console.log(`rendu ${gpu ? 'puce graphique' : 'logiciel'} : ${rendu}`);
  if (/SwiftShader|llvmpipe|aucun/i.test(rendu) === gpu) { await b.close(); throw new Error(`rendu inattendu pour le mode demandé : ${rendu}`); }
  return b;
}
