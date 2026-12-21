// T63 : remise à zéro entre deux scènes du banc chaud (test/chaud.mjs), sans recharger la page : window.__game.remise().
// Sort de la voiture (arrêtée d'abord ; la sortie passe par son fondu, le banc avance jusqu'au retour à pied), finit les câlins,
// ferme la roue des émoticônes, cache l'accueil et repose le marcheur, immobile, au point de départ du solo.
import { BOUCLE, cars, el, sh0, sx0, sy0, TEST, walker, wPrev } from './monde';
import { driving, exitCar, mode } from './voiture';
import { endHug, hugPair } from './calins';
import { emoWheel } from './pnj';
import { setFootYaw } from './rendu';

function remise(): void {
  if (mode === 'car') { cars[driving].s.vf = 0; exitCar(); }
  for (const id of [...hugPair.keys()]) endHug(id);
  emoWheel.close(); el('start').style.display = 'none';
  Object.assign(walker, { x: sx0, y: sy0, h: sh0, vx: 0, vy: 0 }); Object.assign(wPrev, { x: sx0, y: sy0, h: sh0 }); setFootYaw(sh0);
}
if (TEST || BOUCLE) Object.assign((window as unknown as { __game: object }).__game, { remise });
