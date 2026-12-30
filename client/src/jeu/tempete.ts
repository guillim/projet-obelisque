// Le campement de la Playa dans le jeu (shared/tempete.ts, decor/camp.ts, decor/poussiere.ts) :
// - promeneurs, voitures partagées et joueur qui se trouvent dans son emprise quand la nuit arrive en sont sortis par le bord le plus
//   proche, à l'arrêt, avant que les solides n'arrivent (modèle : jeu/cube.ts) ;
// - à chaque image, la tempête : vent et poussière pour le décor, le vent qu'on entend (vent.ts), la musique qui se tait, la voix une
//   fois par visite et son sous-titre. Propre à chaque téléphone : rien n'est envoyé.
import { hypot } from '@shared/maths';
import { CAMP, campPose, campX, campY, horsCamp, nouvelleTempete, amplitudeToiles, rafale, sourdineTempete, stepTempete } from '@shared/tempete';
import { WALKER_R } from '@shared/walker';
import { quandLeCampArrive } from '../decor/camp';
import { POUSSIERE, cameraTempete } from '../decor/poussiere';
import { sonCommun } from '../audio';
import { majVent } from '../vent';
import { VOIX_TEMPETE } from '../voix-tempete-data';
import { camera, cars, peds, walker } from './monde';

const o = { x: 0, y: 0 };
quandLeCampArrive(() => {
  for (const p of peds) if (horsCamp(p.st.x, p.st.y, WALKER_R + 0.05, o)) { p.st.x = o.x; p.st.y = o.y; p.st.vx = p.st.vy = 0; }
  for (const c of cars) if (horsCamp(c.s.x, c.s.y, 2.8, o)) { c.s.x = c.px = o.x; c.s.y = c.py = o.y; c.s.vx = c.s.vy = 0; }
  if (horsCamp(walker.x, walker.y, WALKER_R + 0.05, o)) { walker.x = o.x; walker.y = o.y; walker.vx = walker.vy = 0; }
  preparerVoix();
});
cameraTempete(camera);

// --- La voix : décodée à l'arrivée de la nuit (derrière l'écran noir du passage) ; si ça échoue, le sous-titre suffit ---
let voix: AudioBuffer | null = null, decodage = false;
function preparerVoix(): void {
  const son = sonCommun(); if (voix || decodage || !son) return;
  decodage = true;
  const bin = atob(VOIX_TEMPETE), octets = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
  son.ctx.decodeAudioData(octets.buffer).then(b => { voix = b; }, () => { /* pas de voix : le sous-titre suffit */ });
}
/** Où crie la voix : hors champ, derrière le fourgon. */
const VOIX_X = campX(-1, 19), VOIX_Y = campY(-1, 19);
/** La voix, traitée : passe-haut 250 Hz, +5 dB à 1,8 kHz, saturation douce, passe-bas 4,2 kHz, écho à 0,17 s (25 %), placée à gauche
 *  ou à droite selon la caméra. Une fois par visite : ses nœuds sont débranchés à la fin. */
function crier(pan: number): void {
  const son = sonCommun(); if (!son || !voix) return;
  const c = son.ctx, now = c.currentTime, s = c.createBufferSource(); s.buffer = voix;
  const hp = c.createBiquadFilter(), pk = c.createBiquadFilter(), sat = c.createWaveShaper(), lp = c.createBiquadFilter(), p = c.createStereoPanner(), g = c.createGain(), d = c.createDelay(0.5), dg = c.createGain();
  hp.type = 'highpass'; hp.frequency.value = 250; pk.type = 'peaking'; pk.frequency.value = 1800; pk.gain.value = 5; pk.Q.value = 1;
  const courbe = new Float32Array(257); for (let i = 0; i < 257; i++) courbe[i] = Math.tanh(1.6 * (i / 128 - 1)) / Math.tanh(1.6); sat.curve = courbe;
  lp.type = 'lowpass'; lp.frequency.value = 4200; p.pan.value = pan; g.gain.value = 1.1; d.delayTime.value = 0.17; dg.gain.value = 0.25;
  s.connect(hp).connect(pk).connect(sat).connect(lp).connect(p).connect(g).connect(c.destination); lp.connect(d).connect(dg).connect(p);
  s.onended = () => setTimeout(() => { for (const n of [s, hp, pk, sat, lp, p, g, d, dg]) n.disconnect(); }, 400);
  s.start(now);
}

// --- Le sous-titre : en anglais dans toutes les langues, comme WELCOME TO THE PLAYA (ce sont les mots du personnage) ---
export const SOUS_TITRE = 'DUST STORM INCOMING!!', SOUS_TITRE_S = 2.6;
let bandeau: HTMLDivElement | null = null, bandeauT = 0;
function montrerSousTitre(): void {
  if (!bandeau) {
    bandeau = document.createElement('div'); bandeau.id = 'sous-titre-tempete'; bandeau.textContent = SOUS_TITRE;
    Object.assign(bandeau.style, { position: 'fixed', top: 'calc(env(safe-area-inset-top) + 14px)', left: '50%', transform: 'translateX(-50%)', padding: '4px 12px',
      font: '700 18px/1.2 system-ui, sans-serif', letterSpacing: '0.08em', color: '#f3e6c8', background: 'rgba(20, 14, 6, 0.55)', borderRadius: '6px', pointerEvents: 'none', zIndex: '30' });
    document.body.appendChild(bandeau);
  }
  bandeau.style.display = ''; bandeauT = SOUS_TITRE_S;
}

// --- Chaque image ---
const etat = nouvelleTempete(), reduit = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let horloge = 0;
export const tempete = () => etat;
let tPrec = -1;
/** Une fois par image, depuis `imageCube` (jeu/cube.ts) : (x, y), le joueur ; t, l'horloge du concert (s), d'où le pas (0 à 0,1 s). */
export function imageTempeteA(x: number, y: number, t: number): number {
  const dt = tPrec < 0 ? 0 : Math.min(0.1, Math.max(0, t - tPrec)); tPrec = t;
  return imageTempete(x, y, dt);
}
/** Une fois par image : (x, y), le joueur (à pied ou en voiture), dt (s). Rend le niveau gardé de la musique (techno, concert). */
export function imageTempete(x: number, y: number, dt: number): number {
  if (bandeauT > 0 && (bandeauT -= dt) <= 0 && bandeau) bandeau.style.display = 'none';
  if (!campPose()) {
    // la voix garde sa règle (réarmée après 20 s au loin) : changer de monde n'est pas s'éloigner
    if (etat.t >= 0 || etat.k > 0 || etat.w > 0) { const v = etat.voixPrete; Object.assign(etat, nouvelleTempete()); etat.voixPrete = v; POUSSIERE.k = POUSSIERE.w = 0; majVent(0, 0, Infinity); }
    return 1;
  }
  const d = hypot(x - CAMP.cx, y - CAMP.cy);
  stepTempete(etat, d, dt); horloge += dt;
  const r = etat.t >= 0 ? rafale(etat.t) : 0.5;
  POUSSIERE.k = etat.k; POUSSIERE.w = etat.w; POUSSIERE.t = horloge; POUSSIERE.r = r; POUSSIERE.amp = amplitudeToiles(etat);
  POUSSIERE.jx = x; POUSSIERE.jy = walker.z ?? 0; POUSSIERE.jz = -y; POUSSIERE.reduit = reduit?.matches ?? false;
  majVent(etat.w, r, d);
  if (etat.crie) {
    montrerSousTitre();
    // à gauche ou à droite selon la caméra : la colonne x de sa matrice est sa droite
    const e = camera.matrixWorld.elements, dx = VOIX_X - camera.position.x, dz = -VOIX_Y - camera.position.z, l = Math.hypot(dx, dz) || 1;
    crier(Math.max(-0.8, Math.min(0.8, (dx * e[0] + dz * e[2]) / l)));
  }
  return sourdineTempete(etat);
}
