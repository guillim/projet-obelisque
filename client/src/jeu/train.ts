// Logique client de la rame banlieue voie 2 et de l'aller-retour complet Saint-Lazare ↔ Pont-Cardinet (PR 2 à PR 5).
// Monte la rame dynamique dans `lazare` (avec le couloir Pont de l'Europe / Batignolles) ET dans `cardinet` (Quai A),
// gère les portes coulissantes, l'embarquement/descente sans bouton aux deux gares, la bascule de zone dans le tunnel et les 3 vues caméra.
import * as THREE from 'three';
import {
  CARDINET_O,
  CYCLE_TRAIN,
  LAZARE_O,
  MARCHE_RAME,
  PORTES_Y,
  PORTES_Y_CARDINET,
  RAME_CARDINET,
  RAME_V2,
  TRAJET_M,
  TUNNEL_CARDINET_M,
  capMondeRame,
  cardinetMonde,
  cycleTrain,
  dansRame,
  dansRameCardinet,
  lazareMonde,
  mondeCardinet,
  mondeLazare,
  pasMarcheRame,
  pointChargementGare,
  presRame,
  presRameCardinet,
  solidesRame,
  solidesRameCardinet,
  type EtatCycleTrain,
  type EtatMarcheRame,
  type GareTrain,
} from '@shared/train';
import { hypot } from '@shared/maths';
import { poserRonds, type SolidShape } from '@shared/world';
import { zoneOuverte } from '@shared/zones';
import { ambianceRame, bipPortes, croisementTrain, glissePortes, tractionTrain } from '../audio-train';
import { viserSujet } from '../decor/efface';
import { expoBase } from '../decor/nuit';
import { monterRame, type RameDecors } from '../decor/train';
import { monterCouloir, type CouloirDecors } from '../decor/train-trajet';
import { look, readStick, touchesTenues } from '../input';
import type { Pose } from '../people';
import { completerZone } from '../zones/zones';
import { nowMs, setAbri, setVerrou } from './etat';
import { setAilleurs } from './foire';
import { body, camera, renderer, scene, wPrev, walker } from './monde';
import { allerZones, lacherCible } from './zones';

export type { GareTrain };

const SOL_LAZ = solidesRame();
const TOUS_SOL_LAZ: SolidShape[] = [...SOL_LAZ.fixes, ...SOL_LAZ.portes, ...SOL_LAZ.quaiVide];

const SOL_CAR = solidesRameCardinet();
const TOUS_SOL_CAR: SolidShape[] = [...SOL_CAR.fixes, ...SOL_CAR.portes, ...SOL_CAR.quaiVide];

interface EtatGare {
  decors: RameDecors | null;
  montree: boolean;
  synchro: boolean;
  portesBloquees: boolean;
  rameAbsente: boolean;
}

const gares: Record<GareTrain, EtatGare> = {
  lazare: { decors: null, montree: false, synchro: false, portesBloquees: true, rameAbsente: false },
  cardinet: { decors: null, montree: false, synchro: false, portesBloquees: true, rameAbsente: false },
};

let couloir: CouloirDecors | null = null;
let gareActive: GareTrain = 'lazare';
let dedans = false;
let presQuai = false;
let enTrajet = false;
export const enTrain = (): boolean => enTrajet;
let gareTrajet: GareTrain = 'lazare';
let basculeEnCours = false;
/** État de marche relatif du joueur dans la rame (dx autour de xVoie, dy depuis y0, vitesse et cap local). */
const marcheBord: EtatMarcheRame = {
  dx: 0,
  dy: PORTES_Y[0] - RAME_V2.y0,
  vx: 0,
  vy: 0,
  capLocal: Math.PI / 2,
};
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
// T1221 : une seule heure par image pour la rame, le joueur à bord et la caméra. Chacun lisait la sienne (le dernier pas de simulation, ou
// Date.now() au moment du tracé) : à 80 km/h, un écart de quelques millisecondes les séparait de dizaines de centimètres, jamais les mêmes
// d'une image à l'autre. L'heure du mur sert au départ (le même train pour tous) ; ensuite celle des images, régulière, l'avance.
let ecartHorloge = NaN;
function heure(): number {
  const e = Date.now() - nowMs; if (!(Math.abs(e - ecartHorloge) < 400)) ecartHorloge = e;
  return (nowMs + ecartHorloge) / 1000;
}
let cycleImage: EtatCycleTrain = dernierCycle;
/** Place à bord au pas d'avant, et celle de l'image, entre les deux. */
const bordAvant = { dx: 0, dy: 0, cap: 0 }, bord = { dx: 0, dy: 0, cap: 0 };
function calerBord(): void { bordAvant.dx = bord.dx = marcheBord.dx; bordAvant.dy = bord.dy = marcheBord.dy; bordAvant.cap = bord.cap = marcheBord.capLocal; }
/** Avant tout le reste de l'image : `alpha`, part écoulée entre les deux derniers pas de simulation. */
export function preparerTrain(alpha: number): void {
  if (!gares.lazare.decors && !gares.cardinet.decors) return;
  cycleImage = cycleTrain(heure());
  bord.dx = bordAvant.dx + (marcheBord.dx - bordAvant.dx) * alpha; bord.dy = bordAvant.dy + (marcheBord.dy - bordAvant.dy) * alpha;
  bord.cap = bordAvant.cap + (marcheBord.capLocal - bordAvant.cap) * alpha;
}

/** Masque la coque statique `rame-v2-*` du paquet d'une gare pour éviter toute superposition avec la rame dynamique. */
function masquerStatique(gare: GareTrain): void {
  for (const nom of [`zone-${gare}-rame-v2-brut`, `zone-${gare}-rame-v2-metal`]) {
    const o = scene.getObjectByName(nom);
    if (o) {
      o.visible = false;
      o.userData.eteint = true;
      o.userData.tue = true;
    }
  }
}

/** Entre dans le trajet animé (le joueur était dans la rame à la fermeture des portes). */
function demarrerTrajet(depuis: GareTrain): void {
  if (enTrajet) return;
  const o = depuis === 'lazare' ? LAZARE_O : CARDINET_O;
  const loc = depuis === 'lazare' ? mondeLazare(walker.x, walker.y) : mondeCardinet(walker.x, walker.y);
  const xVoie = depuis === 'lazare' ? RAME_V2.xVoie : RAME_CARDINET.xVoie;
  const y0 = depuis === 'lazare' ? RAME_V2.y0 : RAME_CARDINET.y0;
  marcheBord.dx = Math.max(-MARCHE_RAME.dxMax, Math.min(MARCHE_RAME.dxMax, loc.lx - xVoie));
  marcheBord.dy = Math.max(MARCHE_RAME.dyMin, Math.min(MARCHE_RAME.dyMax, loc.ly - y0));
  marcheBord.vx = 0;
  marcheBord.vy = 0;
  marcheBord.capLocal = walker.h - Math.atan2(o.sa, o.ca);
  calerBord();
  enTrajet = true;
  gareTrajet = depuis;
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

/** Quitte le trajet animé et rend la main au joueur debout dans la rame à quai. */
function quitterTrajet(): void {
  if (!enTrajet) return;
  enTrajet = false;
  marcheBord.vx = 0;
  marcheBord.vy = 0;
  setAbri(false);
  setVerrou(false);
  setAilleurs(false);
  body.classList.remove('train-trajet');
  renderer.toneMappingExposure = expoBase();
  camera.up.set(0, 1, 0);
  tractionTrain(0, 0, 0);
}

/** Place le joueur debout dans la rame à quai de la gare cible (coordonnées monde + altitude plancher). */
function poserJoueurDansRame(gare: GareTrain): void {
  const o = gare === 'lazare' ? LAZARE_O : CARDINET_O;
  const xVoie = gare === 'lazare' ? RAME_V2.xVoie : RAME_CARDINET.xVoie;
  const y0 = gare === 'lazare' ? RAME_V2.y0 : RAME_CARDINET.y0;
  const z = gare === 'lazare' ? RAME_V2.zPlancher : RAME_CARDINET.zPlancher;
  const p = gare === 'lazare' ? lazareMonde(xVoie + marcheBord.dx, y0 + marcheBord.dy) : cardinetMonde(xVoie + marcheBord.dx, y0 + marcheBord.dy);
  walker.x = p.x;
  walker.y = p.y;
  walker.z = z;
  walker.h = capMondeRame(o, marcheBord.capLocal);
  walker.vx = 0;
  walker.vy = 0;
  wPrev.x = p.x;
  wPrev.y = p.y;
  wPrev.h = walker.h;
}

/** Bascule transparente de zone (`lazare` ↔ `cardinet`) dans le tunnel des Batignolles. */
function basculerGare(cible: GareTrain): void {
  if (basculeEnCours) return;
  basculeEnCours = true;
  const origine = gareTrajet;
  // Point sur le quai (dans l'aire statique du catalogue) : `SOL_*.aire` n'est inscrit qu'une fois la zone ouverte
  const dest = pointChargementGare(cible);
  // Libère `ailleurs` le temps de charger la zone cible
  setAilleurs(false);
  const attendre = () => new Promise<void>(r => requestAnimationFrame(() => r()));
  void allerZones(dest.x, dest.y, { x: walker.x, y: walker.y }, attendre)
    .then(panne => {
      if (!panne && zoneOuverte(cible)) {
        gareTrajet = cible;
        gareActive = cible;
        // Place immédiatement le joueur dans l'aire de la gare ouverte avant `lacherCible()` pour que `stepZones` la garde active
        poserJoueurDansRame(cible);
        lacherCible();
        const cNow = cycleImage = cycleTrain(heure());
        dernierCycle = cNow;
        pasGare(cible, cNow);
        const aQuaiCible = cible === 'cardinet' ? cNow.aQuaiCardinet : cNow.aQuai;
        if (aQuaiCible) {
          quitterTrajet();
        } else if (enTrajet) {
          setAilleurs(true);
        }
      } else {
        lacherCible();
        if (enTrajet) {
          // Si la gare d'origine a été fermée pendant la bascule, quitte le mode trajet pour éviter tout blocage dans le vide
          if (!zoneOuverte(origine)) quitterTrajet();
          else setAilleurs(true);
        }
      }
    })
    .catch(() => {
      lacherCible();
      if (enTrajet) {
        if (!zoneOuverte(origine)) quitterTrajet();
        else setAilleurs(true);
      }
    })
    .finally(() => {
      basculeEnCours = false;
    });
}

/** Alterne les 3 caméras de trajet (0 : passager, 1 : cabine conducteur, 2 : extérieur). */
export function changerVueTrain(): void {
  if (!enTrajet) return;
  modeVue = (modeVue + 1) % 3;
  lacet = 0;
  assiette = 0;
}

function inscrireGare(gare: GareTrain): void {
  const g = gares[gare];
  const sol = gare === 'lazare' ? SOL_LAZ : SOL_CAR;
  const tous = gare === 'lazare' ? TOUS_SOL_LAZ : TOUS_SOL_CAR;
  completerZone(gare, {
    solides: () => tous,
    aires: () => [sol.aire],
    *mailles() {
      g.decors = yield* monterRame(
        gare === 'lazare'
          ? undefined
          : {
              nomZone: 'cardinet',
              o: CARDINET_O,
              xVoie: RAME_CARDINET.xVoie,
              y0: RAME_CARDINET.y0,
              zPlancher: RAME_CARDINET.zPlancher,
              zToit: RAME_CARDINET.zToit,
              zRail: RAME_CARDINET.zRail,
              portesY: PORTES_Y_CARDINET,
            },
      );
      if (gare === 'lazare') {
        couloir = yield* monterCouloir();
        return {
          mailles: [...g.decors.mailles, couloir.couloir, couloir.rameCroisee],
          mobiles: [...g.decors.mobiles, couloir.couloir, couloir.rameCroisee],
        };
      }
      return {
        mailles: [...g.decors.mailles],
        mobiles: [...g.decors.mobiles],
      };
    },
    montrer(on) {
      g.montree = on;
      if (on) {
        masquerStatique(gare);
        g.synchro = false;
        g.rameAbsente = false;
        g.portesBloquees = true;
        dernierBip = -1;
        croiseJoue = false;
      } else {
        if (!basculeEnCours && enTrajet && gareTrajet === gare) quitterTrajet();
        if (g.synchro) {
          poserRonds(sol.fixes, true);
          poserRonds(sol.portes, true);
          poserRonds(sol.quaiVide, true);
        }
        g.synchro = false;
        g.portesBloquees = true;
        g.rameAbsente = false;
        if (!gares.lazare.montree && !gares.cardinet.montree) {
          dedans = false;
          presQuai = false;
          ambianceRame(0);
          tractionTrain(0, 0, 0);
        }
      }
    },
  });
}

inscrireGare('lazare');
inscrireGare('cardinet');

export interface EtatTrain {
  montree: boolean;
  gare: GareTrain;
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
  const g = gares[gareActive];
  const tArriveeCardinet = CYCLE_TRAIN.embarquement + CYCLE_TRAIN.alerte + CYCLE_TRAIN.aller;
  let retourDans = 0;
  if (gareActive === 'lazare') {
    retourDans = dernierCycle.aQuai ? 0 : Math.max(1, Math.ceil(T - dernierCycle.dansCycle));
  } else {
    retourDans = dernierCycle.aQuaiCardinet
      ? 0
      : Math.max(1, Math.ceil(((tArriveeCardinet - dernierCycle.dansCycle) % T + T) % T));
  }
  return {
    montree: gares.lazare.montree || gares.cardinet.montree,
    gare: gareActive,
    dedans,
    presQuai,
    enTrajet,
    modeVue,
    cycle: dernierCycle,
    portesBloquees: g.portesBloquees,
    retourDans,
  };
}

/** Si le joueur se tient pile dans l'encadrement d'une porte qui se ferme, le dégage doucement dedans ou sur le quai. */
function degagerSeuil(gare: GareTrain): void {
  const { lx, ly } = gare === 'lazare' ? mondeLazare(walker.x, walker.y) : mondeCardinet(walker.x, walker.y);
  const xVoie = gare === 'lazare' ? RAME_V2.xVoie : RAME_CARDINET.xVoie;
  const portesY = gare === 'lazare' ? PORTES_Y : PORTES_Y_CARDINET;
  const xSeuil = xVoie - RAME_V2.hw;
  if (Math.abs(lx - xSeuil) > 0.55) return;
  if (!portesY.some(py => Math.abs(ly - py) < RAME_V2.porteDemi + 0.35)) return;
  const cibleX = lx >= xSeuil ? xSeuil + 0.62 : xSeuil - 0.62;
  const p = gare === 'lazare' ? lazareMonde(cibleX, ly) : cardinetMonde(cibleX, ly);
  walker.x = p.x;
  walker.y = p.y;
}

/** Met à jour les collisions d'une gare ouverte (`lazare` ou `cardinet`). */
function pasGare(gare: GareTrain, c: EtatCycleTrain): void {
  const g = gares[gare];
  if (!g.montree || !g.decors || !zoneOuverte(gare)) return;
  const sol = gare === 'lazare' ? SOL_LAZ : SOL_CAR;
  const aQuai = gare === 'lazare' ? c.aQuai : c.aQuaiCardinet;
  const passable = gare === 'lazare' ? c.passable : c.passableCardinet;
  const absente = !aQuai;

  if (!g.synchro) {
    g.synchro = true;
    g.rameAbsente = absente;
    g.portesBloquees = aQuai && !passable;
    poserRonds(sol.quaiVide, absente);
    poserRonds(sol.fixes, !absente);
    poserRonds(sol.portes, g.portesBloquees);
  } else if (absente !== g.rameAbsente) {
    if (absente) {
      const estDedans = gare === 'lazare'
        ? dansRame(walker.x, walker.y, walker.z ?? 0)
        : dansRameCardinet(walker.x, walker.y, walker.z ?? 0);
      if (estDedans && !enTrajet) demarrerTrajet(gare);
      poserRonds(sol.fixes, false);
      poserRonds(sol.portes, false);
      poserRonds(sol.quaiVide, true);
      g.portesBloquees = false;
    } else {
      poserRonds(sol.quaiVide, false);
      poserRonds(sol.fixes, true);
      poserRonds(sol.portes, !passable);
      g.portesBloquees = !passable;
    }
    g.rameAbsente = absente;
  }

  if (aQuai) {
    const bloquer = !passable;
    if (bloquer !== g.portesBloquees) {
      if (bloquer) degagerSeuil(gare);
      poserRonds(sol.portes, bloquer);
      g.portesBloquees = bloquer;
    }
    if (enTrajet && gareTrajet === gare && !basculeEnCours) {
      poserJoueurDansRame(gare);
      quitterTrajet();
    }
  }
}

/** Un pas de simulation : cycle horaire, collisions des deux gares, bascule tunnel, audio et caméra. */
export function pasTrain(): void {
  const lazOuverte = gares.lazare.montree && !!gares.lazare.decors && zoneOuverte('lazare');
  const carOuverte = gares.cardinet.montree && !!gares.cardinet.decors && zoneOuverte('cardinet');
  if (!lazOuverte && !carOuverte) {
    if (enTrajet && !basculeEnCours) quitterTrajet();
    dedans = false;
    presQuai = false;
    return;
  }

  const c = cycleTrain(heure());
  dernierCycle = c;

  if (lazOuverte) pasGare('lazare', c);
  if (carOuverte) pasGare('cardinet', c);

  // Détermine la gare courante du joueur
  if (enTrajet) gareActive = gareTrajet;
  else if (carOuverte && !lazOuverte) gareActive = 'cardinet';
  else if (lazOuverte && !carOuverte) gareActive = 'lazare';
  else gareActive = presRameCardinet(walker.x, walker.y, walker.z ?? 0) ? 'cardinet' : 'lazare';

  // Bascule de zone fluide dans le tunnel des Batignolles
  if (enTrajet && !basculeEnCours) {
    if (gareTrajet === 'lazare' && ((c.phase === 'aller' && c.s >= TRAJET_M - TUNNEL_CARDINET_M + 10) || c.phase === 'terminus')) {
      // Arrivée à Pont-Cardinet : charge `cardinet` dès le tunnel des Batignolles (ou à quai en garde-fou)
      basculerGare('cardinet');
    } else if (gareTrajet === 'cardinet' && ((c.phase === 'retour' && c.sCardinet <= -40) || c.phase === 'embarquement')) {
      // Retour vers Saint-Lazare : au cœur du tunnel des Batignolles (ou à quai en garde-fou)
      basculerGare('lazare');
    }
  }

  const aQuaiActif = gareActive === 'lazare' ? c.aQuai : c.aQuaiCardinet;
  const estDedansQuai = gareActive === 'lazare'
    ? c.aQuai && dansRame(walker.x, walker.y, walker.z ?? 0)
    : c.aQuaiCardinet && dansRameCardinet(walker.x, walker.y, walker.z ?? 0);
  dedans = enTrajet || estDedansQuai;
  presQuai = !dedans && (gareActive === 'lazare' ? presRame(walker.x, walker.y) : presRameCardinet(walker.x, walker.y, walker.z ?? 0));

  // Marche libre dans le couloir de la rame et touche V pour changer de vue pendant le trajet
  if (enTrajet) {
    bordAvant.dx = marcheBord.dx; bordAvant.dy = marcheBord.dy; bordAvant.cap = marcheBord.capLocal;
    if (modeVue !== 1) {
      const st = readStick();
      const o = gareTrajet === 'lazare' ? LAZARE_O : CARDINET_O;
      const capNord = gareTrajet === 'lazare' ? CAP_LAZ : CAP_CAR;
      const capBase = c.phase === 'retour' ? capNord + Math.PI : capNord;
      const hCam = capBase + (modeVue === 0 ? lacet : 0);
      const wx = Math.cos(hCam) * st.y + Math.sin(hCam) * st.x;
      const wy = Math.sin(hCam) * st.y - Math.cos(hCam) * st.x;
      const localMx = wx * o.ca + wy * o.sa;
      const localMy = wy * o.ca - wx * o.sa;
      pasMarcheRame(marcheBord, localMx, localMy, 1 / 60);
    } else {
      pasMarcheRame(marcheBord, 0, 0, 1 / 60);
    }
    const kv = touchesTenues(['KeyV']);
    if (kv && !toucheVue) changerVueTrain();
    toucheVue = kv;
  } else {
    toucheVue = false;
  }

  // Audio : ventilation, bip/glissement portes, traction/rails et croisement Doppler
  ambianceRame(dedans ? 1 : 0);
  if (enTrajet) {
    const tun = gareTrajet === 'cardinet' ? Math.min(0.9, Math.max(0, -c.sCardinet / 45)) : c.tunnel;
    tractionTrain(c.v, tun, 1);
    if (gareTrajet === 'lazare' && c.sCroisee !== null && Math.abs(c.sCroisee - c.s) < 28) {
      if (!croiseJoue) {
        croiseJoue = true;
        croisementTrain(0.9);
      }
    } else {
      croiseJoue = false;
    }
  } else {
    const dist = gareActive === 'lazare' ? c.s : Math.abs(c.sCardinet);
    const volQuai = presQuai && !aQuaiActif && dist < 85 ? Math.max(0, 1 - dist / 85) * 0.55 : 0;
    tractionTrain(c.v, 0, volQuai);
    croiseJoue = false;
  }

  if (aQuaiActif && (dedans || presQuai)) {
    const vol = dedans ? 1 : 0.45;
    const estAlerte = c.phase === 'alerte' || c.phase === 'alerteCardinet';
    const ouv = gareActive === 'lazare' ? c.ouverture : c.ouvertureCardinet;
    if (estAlerte) {
      const slot = Math.floor(c.dansCycle * 1.15);
      if (slot !== dernierBip) {
        dernierBip = slot;
        bipPortes(vol);
      }
      if (ouv < 0.92 && dernierSonGlisse !== 'ferme') {
        dernierSonGlisse = 'ferme';
        glissePortes(true, vol);
      }
    } else {
      dernierBip = -1;
      if (ouv > 0.08 && dernierSonGlisse !== 'ouvert') {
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
const V_POS = new THREE.Vector3();
const V_VISE = new THREE.Vector3();

const DY_LAZ_X = -LAZARE_O.sa;
const DY_LAZ_Z = -LAZARE_O.ca;
const CAP_LAZ = Math.atan2(LAZARE_O.ca, -LAZARE_O.sa);

const DY_CAR_X = -CARDINET_O.sa;
const DY_CAR_Z = -CARDINET_O.ca;
const CAP_CAR = Math.atan2(CARDINET_O.ca, -CARDINET_O.sa);

function ptTrajet(lx: number, ly: number): { x: number; y: number } {
  return gareTrajet === 'lazare' ? lazareMonde(lx, ly) : cardinetMonde(lx, ly);
}

/** Pose du joueur à bord pendant le trajet. */
export function poseTrain(o: Pose): void {
  if (!enTrajet) return;
  const oGare = gareTrajet === 'lazare' ? LAZARE_O : CARDINET_O;
  const xVoie = gareTrajet === 'lazare' ? RAME_V2.xVoie : RAME_CARDINET.xVoie;
  const y0 = gareTrajet === 'lazare' ? RAME_V2.y0 : RAME_CARDINET.y0;
  const zPlancher = gareTrajet === 'lazare' ? RAME_V2.zPlancher : RAME_CARDINET.zPlancher;
  const s = gareTrajet === 'lazare' ? cycleImage.s : cycleImage.sCardinet;
  // la foulée, l'appui des pieds et le cap se calculent à bord, comme sur un sol qui ne bouge pas ; la rame emporte le tout (sans quoi les
  // jambes comptaient les mètres du train et pédalaient, les pieds cherchant à rester sur la voie)
  const p = ptTrajet(xVoie + bord.dx, y0 + bord.dy), q = ptTrajet(xVoie + bord.dx, y0 + bord.dy + s);
  o.porteX = q.x - p.x; o.porteY = q.y - p.y;
  o.h = capMondeRame(oGare, bord.cap);
  o.assise = 0;
  o.speed = hypot(marcheBord.vx, marcheBord.vy);
  o.tilt = 0;
  o.near = true;
  o.bras = 0;
  o.volant = 0;
  o.x = p.x;
  o.y = p.y;
  o.lift = 0;
  o.floor = zPlancher;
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

  const c = cycleImage;
  const oGare = gareTrajet === 'lazare' ? LAZARE_O : CARDINET_O;
  const xVoie = gareTrajet === 'lazare' ? RAME_V2.xVoie : RAME_CARDINET.xVoie;
  const y0 = gareTrajet === 'lazare' ? RAME_V2.y0 : RAME_CARDINET.y0;
  const zPlancher = gareTrajet === 'lazare' ? RAME_V2.zPlancher : RAME_CARDINET.zPlancher;
  const s = gareTrajet === 'lazare' ? c.s : c.sCardinet;
  const sens = c.phase === 'retour' ? -1 : 1;
  const capNord = gareTrajet === 'lazare' ? CAP_LAZ : CAP_CAR;
  const capBase = sens > 0 ? capNord : capNord + Math.PI;
  const vib = Math.min(1, Math.abs(c.v) / 22) * 0.004 * (Math.sin(nowMs * 0.0085) + 0.5 * Math.sin(nowMs * 0.0137));   // le roulement de la rame, à peine : la rame, elle, ne bouge pas autour de nous

  let targetFov = 66;
  let cacherCorps = false;

  if (modeVue === 0) {
    const h = capBase + lacet;
    const ch = Math.cos(h), sh = Math.sin(h);
    const lxDir = ch * oGare.ca + sh * oGare.sa;
    const lyDir = sh * oGare.ca - ch * oGare.sa;
    const camLx = Math.max(xVoie - 0.92, Math.min(xVoie + 0.92, xVoie + bord.dx - lxDir * 2.1));
    const camLy = Math.max(y0 + 1.55, Math.min(y0 + RAME_V2.longueur - 1.55, y0 + bord.dy - lyDir * 2.1));
    const p = ptTrajet(camLx, camLy + s);
    const v = ptTrajet(xVoie + bord.dx + lxDir * 6.0, y0 + bord.dy + lyDir * 6.0 + s);
    V_POS.set(p.x, zPlancher + 1.72 + vib + Math.max(0, assiette) * 0.28, -p.y);
    V_VISE.set(v.x, zPlancher + 1.48 - assiette * 2.4, -v.y);
    targetFov = 68;
  } else if (modeVue === 1) {
    const yCab = sens > 0 ? y0 + RAME_V2.longueur - 0.8 + s : y0 + 0.8 + s;
    const p = ptTrajet(xVoie, yCab);
    const h = capBase + lacet * 0.5;
    V_POS.set(p.x, zPlancher + 1.78 + vib, -p.y);
    V_VISE.set(p.x + Math.cos(h) * 28, zPlancher + 1.55 - assiette * 6, -(p.y + Math.sin(h) * 28));
    targetFov = 72 + Math.min(6, Math.abs(c.v) * 0.25);
    cacherCorps = true;
  } else {
    const yMid = y0 + RAME_V2.longueur * 0.5 + s;
    const p = ptTrajet(xVoie - 8.5, yMid - sens * 14);
    const v = ptTrajet(xVoie, yMid + sens * 6);
    V_POS.set(p.x, zPlancher + 4.4 + assiette * 3.0, -p.y);
    V_VISE.set(v.x, zPlancher + 1.6, -v.y);
    targetFov = 62;
  }

  camera.position.copy(V_POS);
  camera.up.set(0, 1, 0);
  camera.lookAt(V_VISE);
  fov += (targetFov - fov) * Math.min(1, dt * 4);
  camera.fov = fov;
  camera.updateProjectionMatrix();

  // Assombrissement réaliste au passage sous le Pont de l'Europe et dans le tunnel des Batignolles (et pendant la bascule)
  const tun = basculeEnCours
    ? 1
    : gareTrajet === 'cardinet'
      ? Math.min(0.95, Math.max(0, -c.sCardinet / 40))
      : c.tunnel;
  renderer.toneMappingExposure = expoBase() * (1 - 0.42 * tun);
  return cacherCorps;
}

function animerRameGare(
  d: RameDecors,
  visible: boolean,
  dyX: number,
  dyZ: number,
  s: number,
  ouverture: number,
  phaseOuverte: boolean,
  phaseAlerte: boolean,
  tSec: number,
): void {
  d.caisse.visible = visible;
  d.vantauxSud.visible = visible;
  d.vantauxNord.visible = visible;
  d.voyants.visible = visible;
  if (!visible) return;

  const glisse = ouverture * RAME_V2.courseVantail;
  M_CAISSE.makeTranslation(dyX * s, 0, dyZ * s);
  d.caisse.matrix.copy(M_CAISSE);
  d.caisse.matrixWorldNeedsUpdate = true;
  d.voyants.matrix.copy(M_CAISSE);
  d.voyants.matrixWorldNeedsUpdate = true;

  M_SUD.makeTranslation(dyX * (s - glisse), 0, dyZ * (s - glisse));
  d.vantauxSud.matrix.copy(M_SUD);
  d.vantauxSud.matrixWorldNeedsUpdate = true;

  M_NORD.makeTranslation(dyX * (s + glisse), 0, dyZ * (s + glisse));
  d.vantauxNord.matrix.copy(M_NORD);
  d.vantauxNord.matrixWorldNeedsUpdate = true;

  if (phaseOuverte) {
    d.matVoyants.color.setHex(0x3ee880);
  } else if (phaseAlerte) {
    const clignote = Math.floor(tSec * 6) % 2 === 0;
    d.matVoyants.color.setHex(clignote ? 0xffa826 : 0xe03430);
  } else {
    d.matVoyants.color.setHex(0xe03430);
  }
}

/** À chaque image : anime la rame dynamique dans Saint-Lazare et/ou Pont-Cardinet ainsi que la rame croisée. */
export function imageTrain(): void {
  const tSec = heure();
  const c = cycleImage;

  if (gares.lazare.decors) {
    const visL = gares.lazare.montree;
    animerRameGare(
      gares.lazare.decors,
      visL,
      DY_LAZ_X,
      DY_LAZ_Z,
      c.s,
      c.ouverture,
      c.phase === 'embarquement',
      c.phase === 'alerte',
      tSec,
    );
    if (couloir) {
      couloir.couloir.visible = visL;
      couloir.rameCroisee.visible = false;
      if (visL && c.sCroisee !== null) {
        couloir.rameCroisee.visible = true;
        M_CROISEE.makeTranslation(DY_LAZ_X * c.sCroisee, 0, DY_LAZ_Z * c.sCroisee);
        couloir.rameCroisee.matrix.copy(M_CROISEE);
        couloir.rameCroisee.matrixWorldNeedsUpdate = true;
      }
    }
  }

  if (gares.cardinet.decors) {
    // À Pont-Cardinet, la rame est visible dès qu'elle approche ou quitte le quai A (sCardinet > -TUNNEL_CARDINET_M)
    const visC = gares.cardinet.montree && (c.aQuaiCardinet || c.sCardinet > -TUNNEL_CARDINET_M + 1);
    animerRameGare(
      gares.cardinet.decors,
      visC,
      DY_CAR_X,
      DY_CAR_Z,
      c.sCardinet,
      c.ouvertureCardinet,
      c.phase === 'terminus',
      c.phase === 'alerteCardinet',
      tSec,
    );
  }
}

export { TRAJET_M };
