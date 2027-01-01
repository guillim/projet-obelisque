// T63 : remise à zéro entre deux scènes du banc chaud (test/chaud.mjs), sans recharger la page : window.__game.remise(). Sort de la
// voiture (arrêtée d'abord ; la sortie passe par son fondu, le banc avance jusqu'au retour à pied) ; arrête toute prise au sol et tout
// câlin ; pour moi et chaque promeneur : debout, sans geste en cours ni délai, ballon lâché et vol fini, élan nul ; esprits des
// promeneurs au calme ; ballons revenus aux poteaux, aucun ballon lâché en vol, aucune fumée ni poussière, voitures neuves (T66) ; caméra sans secousse ni
// cadrage de prise ; roue fermée, accueil caché ; marcheur immobile au point de départ du solo.
import { makeFlight } from '@shared/balloon';
import { type Ped } from '@shared/peds';
import { balloonFx, balloons, BOUCLE, fx, cars, el, meBody, minds, peds, sh0, sx0, sy0, TEST, walker, wPrev } from './monde';
import { driving, exitCar, mode } from './voiture';
import { endHug, hugged, hugPair, posing } from './calins';
import { acts, pedAct } from './coups';
import { duoCam, duos } from './plaquage';
import { boomRaz } from './explosions';
import { emoWheel } from './emoticones';
import { balTrack } from './rendu';
import { setFootYaw, setShake } from './etat';
import { fermerMatch } from './match-entree';

const debout = (b: Ped): void => {
  Object.assign(b, { duo: 0, lock: 0, pcd: 0, kcd: 0, tcd: 0, down: 0, stag: 0, tk: 0, safe: 0, lull: 0, tilt: 0, av: 0, spin: b.st.h, z: 0, vz: 0 }); Object.assign(b.fly, makeFlight());
  b.lg.dur = 0; b.st.vx = b.st.vy = 0;
};
function remise(): void {
  fermerMatch();
  if (mode === 'car') { cars[driving].s.vf = 0; exitCar(); }
  for (const id of [...hugPair.keys(), ...posing.keys()]) endHug(id);
  hugged.clear(); duos.length = 0; acts.clear(); pedAct.fill(-1);
  debout(meBody); for (const p of peds) debout(p);
  for (const m of minds) Object.assign(m, { mode: 0, act: 0, cd: 0 });
  balloons.left.fill(0); balTrack.clear(); balloonFx.vider(); fx.vider(); boomRaz();
  Object.assign(duoCam, { on: false, k0: 0, t: -1e9 }); setShake(0);
  emoWheel.close(); el('start').style.display = 'none';
  Object.assign(walker, { x: sx0, y: sy0, h: sh0, vx: 0, vy: 0 }); Object.assign(wPrev, { x: sx0, y: sy0, h: sh0 }); setFootYaw(sh0);
}
if (TEST || BOUCLE) Object.assign((window as unknown as { __game: object }).__game, { remise });
