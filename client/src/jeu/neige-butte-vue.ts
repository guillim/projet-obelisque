// T1254 : la neige de la Butte branchée au jeu : les skis contre le mur, le bouton qui les prend et les repose, le voile et son carton, les skis
// sur l'épaule, et tout ce qui rend l'été. L'état est dans neige-butte.ts, l'image dans decor/neige-butte*.ts, les solides dans
// shared/neige-butte.ts. Notice : docs/domaines/jeu/neige-butte.md.
import * as THREE from 'three';
import { airesNeige, dansManteau, horsButte, poserNeigeButte, presDesSkis } from '@shared/neige-butte';
import { flying } from '@shared/balloon';
import { imageHiver, poserHiver, preparerHiver, rendreEte } from '../decor/neige-butte';
import { skisCaches, skisPortes } from '../decor/neige-butte-piste';
import { setNpcMuet } from '../net';
import type { Pose } from '../people';
import { B } from '../personnages/squelette';
import { completerZone, figerMobiles } from '../zones/zones';
import { lulled } from './calins';
import { nowMs } from './etat';
import { t } from './langue';
import { camera, DT, meBody, people, renderer, scene, SLOT_ME, walker } from './monde';
import { arreterNeige, brancherNeige, demarrerNeige, enNeige, neigeButte, pasNeige, surEpaule } from './neige-butte';
import { busy } from './plaquage';
import { policeTient } from './police';
import { cacherPassants } from './vie-zones';
import { enEntree, mode, type UsageMonter } from './voiture';

let mur: THREE.Mesh | null = null, portes: THREE.Mesh | null = null, montree = false;
completerZone('butte', {
  solides: () => [], aires: airesNeige,
  *mailles() { mur = skisCaches(); return { mailles: [mur], mobiles: [] }; },
  montrer(on) { montree = on; if (!on) arreterNeige(true); },
});

const voile = document.createElement('div'), carton = document.createElement('div');
voile.id = 'neige-voile'; carton.id = 'neige-carton'; carton.setAttribute('role', 'status');
{ const st = document.createElement('style');
  st.textContent = '#neige-voile{position:fixed;inset:0;background:#f1f4f8;opacity:0;pointer-events:none;z-index:5;display:none}#neige-carton{position:fixed;inset:0;z-index:6;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#26384f;text-align:center;opacity:0;transition:opacity .5s;text-shadow:0 0 14px #fff,0 0 5px #fff}' +
    '#neige-carton.on{opacity:1}#neige-carton b{font-size:clamp(30px,7vw,60px);letter-spacing:.12em;font-weight:800}#neige-carton span{font-size:clamp(13px,2.6vw,19px);letter-spacing:.3em;font-weight:600}';
  document.head.append(st); document.body.append(voile, carton); }
let opacite = 0, lisible = false;
/** Le voile suit l'état ; la page n'est touchée que s'il a changé. */
function peindre(): void {
  if (neigeButte.voile !== opacite) { opacite = neigeButte.voile; voile.style.display = opacite > 0 ? 'block' : 'none'; voile.style.opacity = String(opacite); }
  const l = neigeButte.phase === 'tombe' && opacite > 0.6 || lisible && neigeButte.phase === 'tombe';
  if (l !== lisible) { lisible = l; if (l) { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t('horsPiste'); s.textContent = t('interditBienSur'); carton.replaceChildren(b, s); } carton.classList.toggle('on', l); }
}

brancherNeige({
  *preparer() { cacherPassants(dansManteau); portes = skisPortes(); portes.visible = false; scene.add(portes); yield* preparerHiver(scene, renderer); },
  debut() { poserHiver(scene); poserNeigeButte(true); figerMobiles(true); setNpcMuet(true); mur?.layers.disable(0); },
  fin() {
    rendreEte(scene); poserNeigeButte(false); figerMobiles(false); setNpcMuet(false); cacherPassants(null); mur?.layers.enable(0);
    if (portes) { portes.removeFromParent(); portes.geometry.dispose(); portes = null; }
  },
});

export const libre = (): boolean => mode === 'foot' && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly);
const pret = (): boolean => montree && (neigeButte.phase === 'ete' || neigeButte.phase === 'hiver' && surEpaule()) && libre() && !policeTient() && presDesSkis(walker.x, walker.y);
/** Le bouton du contexte, au pied du mur : prendre les skis l'été, les reposer l'hiver. */
export const usageSkis: UsageMonter = {
  pret, prend: () => pret() && (neigeButte.phase === 'ete' ? demarrerNeige() : arreterNeige()),
  libelle: () => t(neigeButte.phase === 'ete' ? 'prendreSkis' : 'reposerSkis'), aria: () => t(neigeButte.phase === 'ete' ? 'prendreSkisAria' : 'reposerSkisAria'), icone: 'skis',
};
export function pasNeigeButte(): void {
  if (neigeButte.phase !== 'ete') { if (!montree || horsButte(walker.x, walker.y)) arreterNeige(true); else pasNeige(DT); }
  peindre();
}
let tenus = false;
/** Le bras droit replié, la main devant l'épaule : la pose de la batte au repos. Une vraie batte en main, ou un geste, passe avant. */
export function poseNeige(p: Pose): void { tenus = enNeige() && surEpaule() && mode === 'foot' && !p.batte && libre(); if (tenus) p.batte = true; }
const M = new THREE.Matrix4(), R = new THREE.Vector3(), H = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
/** À chaque image, les corps posés : la neige qui tombe, et les skis de la main à l'épaule. */
export function imageNeige(): void {
  if (!enNeige()) return;
  imageHiver(nowMs / 1000, camera);
  if (!portes) return;
  portes.visible = tenus && people.os(SLOT_ME, B.hand_r, M, R); if (!portes.visible) return;
  H.copy(R).applyMatrix4(M); if (!people.os(SLOT_ME, B.upperarm_r, M, R)) { portes.visible = false; return; }
  // l'axe passe par la main et juste au-dessus de l'épaule ; les spatules dépassent derrière
  X.copy(R).applyMatrix4(M); X.y += 0.1; X.sub(H).normalize(); Z.set(-X.z, 0, X.x).normalize(); Y.crossVectors(Z, X);
  portes.matrix.makeBasis(X, Y, Z).setPosition(H); portes.matrixWorld.copy(portes.matrix);
}
export const etatNeige = () => ({ phase: neigeButte.phase, voile: neigeButte.voile, enNeige: enNeige(), montree, pret: pret() });
