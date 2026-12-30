// Logique client de la rame banlieue voie 2 et du trajet cadencé Saint-Lazare ↔ Pont-Cardinet (PR 2 & PR 3).
// Monte la rame dynamique + le couloir Pont de l'Europe / Batignolles via `completerZone('lazare', ...)`,
// gère les portes coulissantes, l'embarquement automatique sans bouton, les 3 vues caméra, l'audio et le retour à quai.
import * as THREE from 'three';
import {
  CYCLE_TRAIN,
  LAZARE_O,
  PORTES_Y,
  RAME_V2,
  cycleTrain,
  dansRame,
  lazareMonde,
  mondeLazare,
  presRame,
  solidesRame,
  type EtatCycleTrain,
} from '@shared/train';
import { poserRonds, type SolidShape } from '@shared/world';
import { zoneOuverte } from '@shared/zones';
import { ambianceRame, bipPortes, croisementTrain, glissePortes, tractionTrain } from '../audio-train';
import { viserSujet } from '../decor/efface';
import { expoBase } from '../decor/nuit';
import { monterRame, type RameDecors } from '../decor/train';
import { monterCouloir, type CouloirDecors } from '../decor/train-trajet';
import { look, touchesTenues } from '../input';
import type { Pose } from '../people';
import { completerZone } from '../zones/zones';
import { nowMs, setAbri, setVerrou } from './etat';
import { setAilleurs } from './foire';
import { body, camera, renderer, scene, walker } from './monde';

const { fixes: SOLIDES_FIXES, portes: SOLIDES_PORTES, quaiVide: SOLIDES_QUAI_VIDE, aire: AIRE_RAME } = solidesRame();
const TOUS_SOLIDES: SolidShape[] = [...SOLIDES_FIXES, ...SOLIDES_PORTES, ...SOLIDES_QUAI_VIDE];

let decors: RameDecors | null = null;
let couloir: CouloirDecors | null = null;
let montree = false;
let synchro = false;
let portesBloquees = true;
let rameAbsente = false;
let dedans = false;
let presQuai = false;
let enTrajet = false;
/** Position locale `(lx, ly)` du joueur dans la rame au moment du départ. */
let bordLx: number = RAME_V2.xVoie;
let bordLy: number = PORTES_Y[0];
/** Mode caméra pendant le trajet : 0 = passager intérieur, 1 = cabine conducteur, 2 = extérieur. */
let modeVue = 0;
let lacet = 0;
let assiette = 0;
let fov = 64;
let toucheVue = false;
let dernierCycle: EtatCycleTrain = cycleTrain(0);
let dernierBip = -1;
let dernierSonGlisse: 'ouvert' | 'ferme' = 'ouvert';
let croiseJoue = false;

/** Masque la coque statique `rame-v2-*` du paquet `lazare` pour éviter toute superposition avec la rame dynamique. */
function masquerStatique(): void {
  for (const nom of ['zone-lazare-rame-v2-brut', 'zone-lazare-rame-v2-metal']) {
    const o = scene.getObjectByName(nom);
    if (o) {
      o.visible = false;
      o.userData.eteint = true;
      o.userData.tue = true;
    }
  }
}

/** Entre dans le trajet animé (le joueur était dans la rame à la fermeture des portes). */
function demarrerTrajet(): void {
  if (enTrajet) return;
  const loc = mondeLazare(walker.x, walker.y);
  bordLx = Math.max(RAME_V2.xVoie - 0.65, Math.min(RAME_V2.xVoie + 0.65, loc.lx));
  bordLy = Math.max(RAME_V2.y0 + 2.2, Math.min(RAME_V2.y0 + RAME_V2.longueur - 2.2, loc.ly));
  enTrajet = true;
  modeVue = 0;
  lacet = 0;
  assiette = 0;
  fov = camera.fov;
  walker.vx = 0;
  walker.vy = 0;
  setAbri(true);
  setVerrou(true);
  setAilleurs(true);
  body.classList.add('train-trajet');
}

/** Quitte le trajet animé (retour à quai à Saint-Lazare ou fermeture de zone). */
function quitterTrajet(): void {
  if (!enTrajet) return;
  enTrajet = false;
  setAbri(false);
  setVerrou(false);
  setAilleurs(false);
  body.classList.remove('train-trajet');
  renderer.toneMappingExposure = expoBase();
  camera.up.set(0, 1, 0);
  tractionTrain(0, 0, 0);
}

/** Alterne les 3 caméras de trajet (0 : passager, 1 : cabine conducteur, 2 : extérieur). */
export function changerVueTrain(): void {
  if (!enTrajet) return;
  modeVue = (modeVue + 1) % 3;
  lacet = 0;
  assiette = 0;
}

completerZone('lazare', {
  solides: () => TOUS_SOLIDES,
  aires: () => [AIRE_RAME],
  *mailles() {
    decors = yield* monterRame();
    couloir = yield* monterCouloir();
    return {
      mailles: [...decors.mailles, couloir.couloir, couloir.rameCroisee],
      mobiles: [...decors.mobiles, couloir.couloir, couloir.rameCroisee],
    };
  },
  montrer(on) {
    montree = on;
    if (on) {
      masquerStatique();
      // Les solides ne sont inscrits dans STATICS qu'au moment d'ouvrirZone() : synchro les règle au premier pas ouvert
      synchro = false;
      rameAbsente = false;
      portesBloquees = true;
      dernierBip = -1;
      croiseJoue = false;
    } else {
      quitterTrajet();
      if (synchro) {
        poserRonds(SOLIDES_FIXES, true);
        poserRonds(SOLIDES_PORTES, true);
        poserRonds(SOLIDES_QUAI_VIDE, true);
      }
      synchro = false;
      portesBloquees = true;
      rameAbsente = false;
      dedans = false;
      presQuai = false;
      ambianceRame(0);
      tractionTrain(0, 0, 0);
    }
  },
});

export interface EtatTrain {
  montree: boolean;
  dedans: boolean;
  presQuai: boolean;
  enTrajet: boolean;
  modeVue: number;
  cycle: EtatCycleTrain;
  portesBloquees: boolean;
  retourDans: number;
}

export function etatTrain(): EtatTrain {
  const T = CYCLE_TRAIN.total;
  const retourDans = dernierCycle.aQuai ? 0 : Math.max(1, Math.ceil(T - dernierCycle.dansCycle));
  return { montree, dedans, presQuai, enTrajet, modeVue, cycle: dernierCycle, portesBloquees, retourDans };
}

/** Si le joueur se tient pile dans l'encadrement d'une porte qui se ferme, le dégage doucement dedans ou sur le quai. */
function degagerSeuil(): void {
  const { lx, ly } = mondeLazare(walker.x, walker.y);
  const xSeuil = RAME_V2.xVoie - RAME_V2.hw;
  if (Math.abs(lx - xSeuil) > 0.55) return;
  if (!PORTES_Y.some(py => Math.abs(ly - py) < RAME_V2.porteDemi + 0.35)) return;
  const cibleX = lx >= xSeuil ? xSeuil + 0.62 : xSeuil - 0.62;
  const p = lazareMonde(cibleX, ly);
  walker.x = p.x;
  walker.y = p.y;
}

/** Un pas de simulation : cycle horaire, collisions des portes/quai vide, départ/retour trajet et audio. */
export function pasTrain(): void {
  if (!montree || !decors || !zoneOuverte('lazare')) {
    dedans = false;
    presQuai = false;
    return;
  }
  const tSec = Date.now() / 1000;
  const c = cycleTrain(tSec);
  dernierCycle = c;

  // 0) Synchronisation initiale dès qu'ouvrirZone('lazare') a inscrit TOUS_SOLIDES dans STATICS
  const absente = !c.aQuai;
  if (!synchro) {
    synchro = true;
    rameAbsente = absente;
    portesBloquees = c.aQuai && !c.passable;
    poserRonds(SOLIDES_QUAI_VIDE, absente);
    poserRonds(SOLIDES_FIXES, !absente);
    poserRonds(SOLIDES_PORTES, portesBloquees);
  } else if (absente !== rameAbsente) {
    // 1) Transition à quai ↔ en trajet
    if (absente) {
      if (dansRame(walker.x, walker.y, walker.z ?? 0)) demarrerTrajet();
      poserRonds(SOLIDES_FIXES, false);
      poserRonds(SOLIDES_PORTES, false);
      poserRonds(SOLIDES_QUAI_VIDE, true);
      portesBloquees = false;
    } else {
      poserRonds(SOLIDES_QUAI_VIDE, false);
      poserRonds(SOLIDES_FIXES, true);
      poserRonds(SOLIDES_PORTES, !c.passable);
      portesBloquees = !c.passable;
      quitterTrajet();
    }
    rameAbsente = absente;
  }

  // 2) Collisions des 3 doubles portes quand la rame est à quai
  if (c.aQuai) {
    const bloquer = !c.passable;
    if (bloquer !== portesBloquees) {
      if (bloquer) degagerSeuil();
      poserRonds(SOLIDES_PORTES, bloquer);
      portesBloquees = bloquer;
    }
  }

  dedans = enTrajet || (c.aQuai && dansRame(walker.x, walker.y, walker.z ?? 0));
  presQuai = !dedans && presRame(walker.x, walker.y);

  // Touche V pour changer de vue pendant le trajet
  if (enTrajet) {
    const kv = touchesTenues(['KeyV']);
    if (kv && !toucheVue) changerVueTrain();
    toucheVue = kv;
  } else {
    toucheVue = false;
  }

  // 3) Audio : ventilation, bip/glissement portes, traction/rails et croisement Doppler
  ambianceRame(dedans ? 1 : 0);
  if (enTrajet) {
    tractionTrain(c.v, c.tunnel, 1);
    // Détecte le croisement avec la rame en sens inverse sur la voie 3
    if (c.sCroisee !== null && Math.abs(c.sCroisee - c.s) < 28) {
      if (!croiseJoue) {
        croiseJoue = true;
        croisementTrain(0.9);
      }
    } else {
      croiseJoue = false;
    }
  } else {
    // Sur le quai : léger son de traction si le train vient de partir ou arrive (< 90 m)
    const volQuai = presQuai && !c.aQuai && c.s < 90 ? Math.max(0, 1 - c.s / 90) * 0.55 : 0;
    tractionTrain(c.v, 0, volQuai);
    croiseJoue = false;
  }

  if (c.aQuai && (dedans || presQuai)) {
    const vol = dedans ? 1 : 0.45;
    if (c.phase === 'alerte') {
      const slot = Math.floor(c.dansCycle * 1.15);
      if (slot !== dernierBip) {
        dernierBip = slot;
        bipPortes(vol);
      }
      if (c.ouverture < 0.92 && dernierSonGlisse !== 'ferme') {
        dernierSonGlisse = 'ferme';
        glissePortes(true, vol);
      }
    } else if (c.phase === 'embarquement') {
      dernierBip = -1;
      if (c.ouverture > 0.08 && dernierSonGlisse !== 'ouvert') {
        dernierSonGlisse = 'ouvert';
        glissePortes(false, vol);
      }
    }
  }
}

const M_CAISSE = new THREE.Matrix4();
const M_SUD = new THREE.Matrix4();
const M_NORD = new THREE.Matrix4();
const M_CROISEE = new THREE.Matrix4();
const W_POSE = new THREE.Matrix4();
const V_POS = new THREE.Vector3();
const V_VISE = new THREE.Vector3();

// Direction locale +y de `lazare` dans le repère du rendu `(x, z, -y)` : (-sa, 0, -ca)
const DY_X = -LAZARE_O.sa;
const DY_Z = -LAZARE_O.ca;
// Cap monde correspondant à +y local (vers Pont-Cardinet)
const CAP_NORD = Math.atan2(LAZARE_O.ca, -LAZARE_O.sa);

/** Pose du joueur à bord pendant le trajet : debout dans la voiture à `(bordLx, bordLy + s, zPlancher)`. */
export function poseTrain(o: Pose): void {
  if (!enTrajet) return;
  const p = lazareMonde(bordLx, bordLy + dernierCycle.s);
  const h = dernierCycle.phase === 'retour' ? CAP_NORD + Math.PI : CAP_NORD;
  W_POSE.makeRotationY(h).setPosition(p.x, RAME_V2.zPlancher, -p.y);
  o.wagon = W_POSE;
  o.assise = 0;
  o.speed = 0;
  o.tilt = 0;
  o.near = true;
  o.bras = 0;
  o.volant = 0;
  o.x = p.x;
  o.y = p.y;
  o.lift = RAME_V2.zPlancher;
  o.floor = RAME_V2.zPlancher;
}

/** Caméra pendant le trajet (3 vues : 0 = passager, 1 = cabine conducteur, 2 = extérieur). Vrai quand le corps est caché. */
export function vueTrain(dt: number): boolean {
  if (!enTrajet) return false;
  viserSujet(0, 0, 0, 0, 0, false);

  lacet -= look.dx * 0.005;
  assiette = Math.max(-0.55, Math.min(0.65, assiette + look.dy * 0.004));
  look.dx = look.dy = 0;
  if (look.tapes > 0) {
    look.tapes = 0;
    changerVueTrain();
  }

  const c = dernierCycle;
  const sens = c.phase === 'retour' ? -1 : 1;
  const capBase = sens > 0 ? CAP_NORD : CAP_NORD + Math.PI;
  const vib = Math.min(1, Math.abs(c.v) / 22) * 0.014 * Math.sin(nowMs * 0.032);

  let targetFov = 66;
  let cacherCorps = false;

  if (modeVue === 0) {
    // Vue 0 : Passager à l'intérieur de la voiture, léger recul dans l'allée pour voir le personnage et les baies
    const p = lazareMonde(bordLx, bordLy + c.s - sens * 3.4);
    const v = lazareMonde(bordLx, bordLy + c.s + sens * 10.0);
    const h = capBase + lacet;
    const ch = Math.cos(h), sh = Math.sin(h);
    V_POS.set(p.x, RAME_V2.zPlancher + 1.82 + vib, -p.y);
    V_VISE.set(v.x + (ch - Math.cos(capBase)) * 8, RAME_V2.zPlancher + 1.5 - assiette * 3.5, -(v.y + (sh - Math.sin(capBase)) * 8));
    targetFov = 68;
  } else if (modeVue === 1) {
    // Vue 1 : Cabine conducteur (plein pare-brise sur les voies, Pont de l'Europe et tunnel !)
    const yCab = sens > 0 ? RAME_V2.y0 + RAME_V2.longueur - 0.8 + c.s : RAME_V2.y0 + 0.8 + c.s;
    const p = lazareMonde(RAME_V2.xVoie, yCab);
    const h = capBase + lacet * 0.5;
    V_POS.set(p.x, RAME_V2.zPlancher + 1.78 + vib, -p.y);
    V_VISE.set(p.x + Math.cos(h) * 28, RAME_V2.zPlancher + 1.55 - assiette * 6, -(p.y + Math.sin(h) * 28));
    targetFov = 72 + Math.min(6, Math.abs(c.v) * 0.25);
    cacherCorps = true;
  } else {
    // Vue 2 : Extérieur cinématique longeant la rame en mouvement
    const yMid = RAME_V2.y0 + RAME_V2.longueur * 0.5 + c.s;
    const p = lazareMonde(RAME_V2.xVoie - 8.5, yMid - sens * 14);
    const v = lazareMonde(RAME_V2.xVoie, yMid + sens * 6);
    V_POS.set(p.x, RAME_V2.zPlancher + 4.4 + assiette * 3.0, -p.y);
    V_VISE.set(v.x, RAME_V2.zPlancher + 1.6, -v.y);
    targetFov = 62;
  }

  camera.position.copy(V_POS);
  camera.up.set(0, 1, 0);
  camera.lookAt(V_VISE);
  fov += (targetFov - fov) * Math.min(1, dt * 4);
  camera.fov = fov;
  camera.updateProjectionMatrix();

  // Assombrissement réaliste au passage sous le Pont de l'Europe et dans le tunnel des Batignolles
  renderer.toneMappingExposure = expoBase() * (1 - 0.36 * c.tunnel);
  return cacherCorps;
}

/** À chaque image : déplace la rame le long de la voie 2, coulisse les 6 vantaux et place la rame croisée. */
export function imageTrain(_tSec?: number): void {
  const d = decors;
  if (!d) return;
  const visible = montree;
  d.caisse.visible = visible;
  d.vantauxSud.visible = visible;
  d.vantauxNord.visible = visible;
  d.voyants.visible = visible;
  if (couloir) {
    couloir.couloir.visible = visible;
    couloir.rameCroisee.visible = false;
  }
  if (!visible) return;

  const tSec = Date.now() / 1000;
  const c = cycleTrain(tSec);
  const s = c.s;
  const glisse = c.ouverture * RAME_V2.courseVantail;

  // Caisse & voyants translatés de `s` le long de l'axe des voies (+y local)
  M_CAISSE.makeTranslation(DY_X * s, 0, DY_Z * s);
  d.caisse.matrix.copy(M_CAISSE);
  d.caisse.matrixWorldNeedsUpdate = true;
  d.voyants.matrix.copy(M_CAISSE);
  d.voyants.matrixWorldNeedsUpdate = true;

  // Vantaux sud reculent de `glisse`, vantaux nord avancent de `glisse`, le tout translaté de `s`
  M_SUD.makeTranslation(DY_X * (s - glisse), 0, DY_Z * (s - glisse));
  d.vantauxSud.matrix.copy(M_SUD);
  d.vantauxSud.matrixWorldNeedsUpdate = true;

  M_NORD.makeTranslation(DY_X * (s + glisse), 0, DY_Z * (s + glisse));
  d.vantauxNord.matrix.copy(M_NORD);
  d.vantauxNord.matrixWorldNeedsUpdate = true;

  // Voyants lumineux au-dessus des portes : vert fixe (ouvert), ambre clignotant (alerte), rouge fixe (fermé/trajet)
  if (c.phase === 'embarquement') {
    d.matVoyants.color.setHex(0x3ee880);
  } else if (c.phase === 'alerte') {
    const clignote = Math.floor(tSec * 6) % 2 === 0;
    d.matVoyants.color.setHex(clignote ? 0xffa826 : 0xe03430);
  } else {
    d.matVoyants.color.setHex(0xe03430);
  }

  // Rame croisée en sens inverse sur la voie 3
  if (couloir && c.sCroisee !== null) {
    couloir.rameCroisee.visible = true;
    M_CROISEE.makeTranslation(DY_X * c.sCroisee, 0, DY_Z * c.sCroisee);
    couloir.rameCroisee.matrix.copy(M_CROISEE);
    couloir.rameCroisee.matrixWorldNeedsUpdate = true;
  }
}
