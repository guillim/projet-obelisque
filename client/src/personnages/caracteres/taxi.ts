// Le chauffeur de taxi (T858b) : casquette plate, écharpe et blouson, adossé bras croisés à sa portière, le lumineux au-dessus de lui.
// Sa voiture est une voiture garée ordinaire (PARKED[TAXI_GAREE]) : seul le lumineux posé sur son toit en fait un taxi.
import * as THREE from 'three';
import { box, colored, cyl, T } from '../../decor/outils';
import { groundAt } from '@shared/world';
import { G } from '@shared/comportements/caracteres/textes';
import { feuRouge } from '@shared/comportements/caracteres/taxi';
import { B } from '../squelette';
import { buste, droite, gauche, recul, tete, type Allure, type GesteVise, type Posture } from './allure';
import { sm } from './coutures';
import { brasVitre, enfonce, TOIT, VITRE, volee } from './taxi-regles';

/** Bassin en retrait quand il s'adosse (m) : du poste à la portière. */
const ADOS = 0.3;
const croises = (p: Posture): void => { droite(p, 0.24, 1.24, -0.1, 1, -0.8, 0); gauche(p, 0.285, 1.17, -0.1, 1, -0.8, 0); };
const hanche = (p: Posture, main: typeof droite): void => main(p, 0.03, 1.0, 0.24, 1.2, 0.5);
const adosse: GesteVise = (p, _tg, t) => { recul(p, ADOS); croises(p); buste(p, -0.12, 0, 0.03); tete(p, 0.04, 0.35 * Math.sin(t * 0.45)); };
let aDroite = true;

const gestes: Record<number, GesteVise> = {
  [G.REPOS]: p => hanche(p, gauche),
  [G.ADOSSE]: adosse,
  // toujours adossé : la montre sous le nez, tapotée du doigt
  [G.MONTRE]: (p, tg) => { recul(p, ADOS); gauche(p, 0.27, 1.27, -0.05, 0.9, 0.6); droite(p, 0.31, 1.32 + 0.03 * Math.max(0, Math.sin(tg * 9)), 0.0, 0.7, 0, 0.5); buste(p, -0.08); tete(p, 0.26, 0.12); },
  // il gonfle, puis tout retombe
  [G.SOUPIR]: (p, tg) => { const k = sm(0.6, 1, tg); recul(p, ADOS * (1 - k)); gauche(p, 0.12 + 0.1 * k, 1.05 - 0.12 * k, 0.34, 0.6, 1.2 * k); droite(p, 0.12 + 0.1 * k, 1.05 - 0.12 * k, 0.34, 0.6, 1.2 * k); buste(p, -0.24 + 0.46 * k); tete(p, -0.35 + 0.5 * k, 0, 0.12 * k); },
  // penché sur le rétroviseur : la casquette, puis la barbe
  [G.RETRO]: (p, tg) => { const k = sm(1.6, 2.1, tg), s = Math.sin(tg * 6); hanche(p, gauche); droite(p, 0.2 + 0.04 * k, 1.72 - 0.24 * k + 0.02 * s * k, 0.13 - 0.07 * k, 0.8, 0, 0.4); buste(p, 0.34); tete(p, -0.12, 0.3 * Math.sin(tg * 2.2), 0.1 * Math.sin(tg * 1.7)); },
  // la main par la vitre, sans quitter le joueur des yeux ; sans voiture, les mains en porte-voix
  [G.KLAXON]: (p, tg, _t, v) => {
    const e = enfonce(tg);
    if (volee()) { droite(p, 0.24, 1.57, 0.07, 0.8, 0.8); gauche(p, 0.24, 1.57, 0.07, 0.8, 0.8); buste(p, 0.1 * e); tete(p, -0.12 - 0.08 * e); return; }
    const sens = (aDroite = brasVitre(v.z, aDroite)) ? 1 : -1, z = v.z * sens, va = 1 + 0.07 * e;
    (aDroite ? droite : gauche)(p, v.x * va + 0.04, 1.18 - 0.06 * e, z * va, 0.5, 0, 0.3); hanche(p, aDroite ? gauche : droite);
    // le tronc suit la main d'un tiers de tour au plus et recule vers la vitre quand elle est dans son dos
    const tour = -sens * Math.min(0.6, Math.abs(Math.atan2(z, v.x)) * 0.35), dos = Math.max(0, -v.x);
    recul(p, 0.45 * dos); buste(p, 0.06 * e - 0.2 * dos + 0.25 * Math.max(0, v.x), tour, 0.35 * sens * Math.max(0, z)); tete(p, 0.05 + 0.1 * e, -tour);
  },
  // le ciel à témoin
  [G.CIEL]: (p, tg) => { const s = 0.05 * Math.sin(tg * 5) * (1 - sm(1.5, 3, tg)); droite(p, 0.2, 1.88 + s, 0.42, 0.7, 1.2, -0.3); gauche(p, 0.2, 1.88 + s, 0.42, 0.7, 1.2, -0.3); buste(p, -0.2); tete(p, -0.5, 0.12 * Math.sin(tg * 3)); },
  // le tour du propriétaire : courbé vers la tôle, à sa gauche, le doigt accusateur
  [G.TOUR]: (p, _tg, t) => { const s = Math.sin(t * 4.2); gauche(p, 0.3, 1.16 + 0.07 * s, 0.46, 0.5, -0.4, -0.2); hanche(p, droite); buste(p, 0.3, 0.35); tete(p, 0.12, 0.5 + 0.12 * s); },
  // l'index droit fait tomber les doigts de la main gauche un à un
  [G.DOIGTS]: (p, tg) => { const n = Math.min(4, Math.floor(tg / 0.5)), k = (tg / 0.5) % 1, l = Math.sin(k * Math.PI); gauche(p, 0.3, 1.24, 0.06, 0.6, 1.3); droite(p, 0.36, 1.27 + 0.1 * l, 0.03 - 0.02 * n, 0.8, 0, 0.6); buste(p, 0.06); tete(p, 0.2 - 0.12 * l, 0.1, 0.08); },
  // il écrit dans sa paume, puis la montre
  [G.PAUME]: (p, tg) => {
    const k = sm(2.7, 3.2, tg), s = Math.sin(tg * 14) * (1 - k);
    gauche(p, 0.29 + 0.22 * k, 1.23 + 0.2 * k, 0.05 + 0.08 * k, 0.5, 1.3, -0.5 * k);
    if (k < 0.5) droite(p, 0.33 + 0.012 * s, 1.31 + 0.012 * Math.sin(tg * 9), -0.03 + 0.02 * s, 0.7, 0, 0.55); else hanche(p, droite);
    buste(p, 0.1 - 0.12 * k); tete(p, 0.26 - 0.3 * k, 0.12 * (1 - k), 0.1 * k);
  },
  // debout dans la place vide : il la garde
  [G.GARDE_PLACE]: (p, _tg, t) => { croises(p); buste(p, -0.08); tete(p, -0.12, 0.4 * Math.sin(t * 0.6)); },
  [G.EPOUSSETE]: (p, tg) => { const s = Math.sin(tg * 11); hanche(p, gauche); droite(p, 0.25, 1.12 + 0.07 * s, -0.03, 0.6, 0, 0.4); buste(p, 0.12); tete(p, 0.2); },
};

/** Lettres en bâtons : centre, longueur, largeur et angle, dans une case de 1 × 1. */
const LETTRES: readonly (readonly [number, number, number, number, number])[][] = [
  [[0, 0.42, 0.8, 0.17, 0], [0, -0.06, 0.88, 0.2, Math.PI / 2]],
  [[-0.2, 0, 1.02, 0.18, 1.2], [0.2, 0, 1.02, 0.18, -1.2], [0, -0.16, 0.42, 0.15, 0]],
  [[0, 0, 1.12, 0.19, 1], [0, 0, 1.12, 0.19, -1]],
  [[0, 0, 1, 0.21, Math.PI / 2]],
];
/** Le lumineux : boîte de couleur vive, TAXI en relief clair des deux côtés (origine : dessous, au milieu). */
function lumineux(couleur: number): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[box(0.7, 0.03, 0.22, 0, 0.015), 0x17181a], [box(1.02, 0.31, 0.2, 0, 0.185), couleur]], PAS = [-0.35, -0.1, 0.16, 0.37];
  for (const dos of [0, Math.PI]) LETTRES.forEach((lettre, i) => {
    for (const [x, y, long, large, a] of lettre) {
      const g = new THREE.BoxGeometry(long, large, 0.03); g.rotateZ(a); g.scale(0.235, 0.225, 1); g.translate(PAS[i] + x * 0.235, 0.185 + y * 0.225, 0.105); g.rotateY(dos); l.push([g, 0xffffff]);
    }
  });
  // teintes au-delà de 1 : il reste vif à l'ombre et la nuit, sans matériau de plus
  const g = colored(l), c = g.getAttribute('color'); for (let i = 0; i < c.array.length; i++) c.array[i] *= 2.6;
  return g;
}
/** Casquette plate, dans le repère du corps au repos (tête du modèle h4 : milieu à 2,5 cm devant l'axe, sommet à 1,84 m). */
function casquette(): THREE.BufferGeometry {
  const calotte = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2); calotte.scale(0.15, 0.072, 0.122); calotte.rotateZ(-0.16); calotte.translate(0.036, 1.757, 0);
  const tour = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true); tour.scale(0.137, 0.05, 0.114); tour.rotateZ(-0.12); tour.translate(0.028, 1.74, 0);
  const visiere = new THREE.CylinderGeometry(1, 1, 0.012, 14); visiere.scale(0.09, 1, 0.09); visiere.rotateZ(-0.22); visiere.translate(0.16, 1.732, 0);
  return colored([[calotte, 0x5d5f58], [tour, 0x4c4e48], [visiere, 0x23251f]]);
}

export const taxi: Allure = {
  habit: { corps: 5, profil: 2, coiffure: 1, haut: [0.022, 0.034, 0.062], bas: [0.05, 0.05, 0.052], motif: 0 },
  gestes,
  vise: (_c, _p, _s, out) => { out.x = VITRE.x; out.y = VITRE.y; out.z = VITRE.z; return 0; },
  fixes(a) {
    const vert = a.objet(lumineux(0x16a34a)), rouge = a.objet(lumineux(0xdc1f1f)), toit = T(TOIT.x, groundAt(TOIT.x, TOIT.y) + TOIT.z, -TOIT.y, 0);
    return c => { if (!volee()) (feuRouge(c) ? rouge : vert).poser(toit); };
  },
  objets(a) {
    const cas = a.objet(casquette()), crayon = a.objet(colored([[cyl(0.006, 0.006, 0.13, 6), 0xf0b51c], [cyl(0.001, 0.006, 0.02, 6, 0, -0.075), 0x222222]]));
    // l'écharpe : un tour de cou, et un bout qui pend
    a.vetement({ large: 13, haut: 3, os: [B.spine_03, B.neck_01], couleur: (_i, j) => j === 1 ? 0xb3261e : 0x8e1c17, coudre: (m, i, j, o, w) => {
      const an = (i / 12) * Math.PI * 2, y = m.R[B.neck_01].y + 0.045 - 0.05 * j, s = m.tranche(m.R[B.neck_01].y + 0.045), e = [0.012, 0.04, 0.028][j];
      o.set((Math.min(s.avant, 0.1) + s.arriere) / 2 + ((Math.min(s.avant, 0.1) - s.arriere) / 2 + e) * Math.cos(an), y - 0.03 * Math.cos(an), -(Math.min(s.cote, 0.085) + e) * Math.sin(an)); w[0] = j / 2; w[1] = 1 - j / 2;
    } });
    const main = new THREE.Vector3(), dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), rot = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4();
    return (c, k) => {
      cas.poser(k.os(B.head));
      if (c.geste === G.PAUME && c.tg > 0.25 && c.tg < 3.1) { k.main(true, main, dir); main.addScaledVector(dir, 0.05); rot.setFromUnitVectors(Y, dir.multiplyScalar(-1).addScaledVector(Y, 0.9).normalize()); crayon.poser(M.compose(main, rot, un)); }
    };
  },
};
