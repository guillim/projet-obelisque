// Le bouquiniste (T868b) : gros pull écru à col roulé, longue écharpe rouille, cheveux gris, lunettes oubliées sur le front, un roman
// toujours ouvert. Il lève l'index pour raconter la fin sans quitter sa page des yeux ; la dernière page tournée, il secoue le livre.
import * as THREE from 'three';
import { G } from '@shared/comportements/caracteres/textes';
import { feuillet } from '../../audio';
import { box, colored } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, recul, tete, type Allure, type Geste, type Mesures, type Posture } from './allure';
import { sm } from './coutures';

/** Le livre tenu ouvert devant lui, et les yeux dessus. */
const livre = (p: Posture): void => gauche(p, 0.31, 1.19, 0.03, 0.4, 0.5, 0);
const nez = (p: Posture, plus = 0): void => { buste(p, 0.05); tete(p, 0.42 + plus); };
/** La main droite au coin de la page. */
const coin = (p: Posture): void => droite(p, 0.29, 1.15, 0.1, 0.4, 0, 0.2);

/** Il secoue le livre retourné, de RETOURNE à la fin de chaque tour de SECOUSSE secondes, puis regarde dessous. */
const RETOURNE = 0.9, SECOUSSE = 4;
/** Part retournée (0 : à l'endroit, 1 : tranche vers le bas) à l'âge `tg`. */
export const retourne = (geste: number, tg: number): number => { if (geste !== G.SECOUE) return 0; const u = tg % SECOUSSE; return sm(RETOURNE, RETOURNE + 0.4, u) * (1 - sm(3.5, 3.9, u)); };
/** Page qui passe de droite à gauche : 0 à droite, 1 à gauche, -1 : aucune ne tourne. */
export const page = (geste: number, tg: number): number => {
  const d = geste === G.PAGE ? 0.85 : geste === G.SECOUE ? 0.25 : -1, u = d < 0 ? -1 : (tg - d) / 0.45; return u > 0 && u < 1 ? sm(0, 1, u) : -1;
};

const gestes: Record<number, Geste> = {
  [G.REPOS]: p => { livre(p); coin(p); nez(p); },
  // la tête suit la ligne, revient au début
  [G.LIT]: (p, _tg, t) => { livre(p); coin(p); nez(p); p[18] = 0.09 - 0.18 * ((t / 2.4) % 1) ** 0.8; },
  // le doigt mouillé, la page qui tourne
  [G.PAGE]: (p, tg) => {
    livre(p); const b = sm(0.8, 1.3, tg);
    if (tg < 0.6) droite(p, 0.225, 1.45, 0.05, 0.7, 0, 0.3); else droite(p, 0.31, 1.2 + 0.05 * Math.sin(b * Math.PI), 0.12 - 0.17 * b, 0.4, 0, 0.2);
    nez(p, -0.2 * (1 - sm(0.45, 0.75, tg)));
  },
  // la poitrine, la poche, puis il se gratte la tête, juste à côté des lunettes
  [G.CHERCHE]: (p, tg) => {
    livre(p); const s = 0.025 * Math.abs(Math.sin(tg * 9));
    if (tg < 0.8) droite(p, 0.19 + s, 1.27, 0.0, 0.7, 0, 0.4); else if (tg < 1.6) droite(p, 0.1, 0.98, 0.2 + s, 0.7, 0, 0.2); else droite(p, 0.12, 1.64 + s, 0.17, 0.9, 0, 0.7);
    const k = sm(0.2, 0.5, tg) * (1 - sm(2.2, 2.5, tg)); buste(p, 0.05); tete(p, 0.42 - 0.3 * k, -0.35 * k * sm(0.7, 1, tg) * (1 - sm(1.5, 1.8, tg)), 0.1 * k);
  },
  // l'index se lève tout seul : les yeux restent sur la page
  [G.INDEX]: (p, tg) => { livre(p); droite(p, 0.2, 1.24 + 0.42 * sm(0, 0.35, tg), 0.34, 0.5); nez(p); },
  [G.DIVULGUE]: (p, tg) => { livre(p); const s = Math.sin(tg * 7) * (1 - sm(1.2, 1.6, tg)); droite(p, 0.2 + 0.05 * s, 1.66, 0.34 + 0.02 * s, 0.5); nez(p, 0.04 * s); },
  // il en a assez : le livre pend, le bras balaie les boîtes, les yeux au ciel
  [G.EXCEDE]: (p, tg) => {
    const k = sm(0, 0.4, tg), a = sm(0.3, 0.7, tg) * (1 - sm(1.8, 2.3, tg)), c = sm(2.2, 2.7, tg); gauche(p, 0.12, 0.98, 0.27, 0.3, 0.2);
    if (tg < 2.3) droite(p, 0.3, 1.2 + 0.1 * a, 0.12 + 0.42 * a, 0.3, 0.9 * a); else droite(p, 0.04, 1.02, 0.22, 1.2, 0.5);
    buste(p, 0.08 * k - 0.16 * c, -0.2 * a); tete(p, 0.05 - 0.45 * c, -0.2 * a, 0.1 * c);
  },
  // la dernière page ; il retourne le livre, le secoue à deux mains, regarde dessous
  [G.SECOUE]: (p, tg) => {
    const u = tg % SECOUSSE, r = retourne(G.SECOUE, tg), s = r * Math.sin(tg * 21) * (1 - sm(2.7, 2.9, u)), voir = sm(2.7, 3.1, u) * (1 - sm(3.5, 3.8, u));
    gauche(p, 0.33 + 0.03 * r, 1.19 + 0.13 * r + 0.045 * s + 0.12 * voir, 0.05, 0.5, 0.5 * (1 - r), 0); droite(p, 0.33 + 0.03 * r, 1.17 + 0.15 * r + 0.045 * s + 0.12 * voir, 0.08, 0.5, 0, 0.1);
    recul(p, 0.05 * voir); buste(p, 0.05 + 0.2 * voir); tete(p, 0.42 - 0.12 * r + 0.1 * voir, 0, 0.25 * voir);
  },
};

const LAINE = 0xe0d8c4, COTE = 0xc9bea2, ECHARPE = 0xa8431c, FRANGE = 0x7a2c10, PEAU = 0xcf9a7c, MONTURE = 0x6b4a1c, PAPIER = 0xf4ecd8, ENCRE = 0x9a917f, TOILE = 0x1f4f8a;
/** Bas du pull : il blouse sur les hanches et se resserre en côtes. */
function taille(m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void {
  const R = m.R, h = R[B.spine_02].y, y = h + (R[B.pelvis].y - 0.07 - h) * [0, 0.4, 0.74, 0.8, 1][j], s = m.tranche(Math.max(y, R[B.pelvis].y - 0.03)), a = (i / 16 - 0.5) * 2 * Math.PI, k = [0.004, 0.022, 0.04, 0.036, 0.04][j] + (j > 1 ? 0.018 * Math.max(0, -Math.cos(a)) : 0);
  out.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + k) * Math.cos(a), y, -(s.cote + k) * Math.sin(a));
  w[2] = sm(R[B.spine_01].y, h, y); w[0] = 1 - sm(R[B.pelvis].y - 0.03, R[B.spine_01].y, y); w[1] = 1 - w[0] - w[2];
}
/** Col roulé, puis l'écharpe par-dessus : un tour de cou, à la hauteur et au gonflement de chaque rang. */
const col = (rangs: readonly { y: number; r: number }[]) => (m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void => {
  const R = m.R[B.neck_01], a = (i / 14 - 0.5) * 2 * Math.PI, q = rangs[j];
  out.set(R.x + 0.012 + q.r * Math.cos(a) * 1.05, R.y + q.y - 0.022 * Math.cos(a), -q.r * Math.sin(a)); w[1] = sm(0.03, 0.09, q.y); w[0] = 1 - w[1];
};
/** Un pan d'écharpe sur la poitrine, du côté s, long de `long`. */
const bout = (s: number, long: number) => (m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void => {
  const R = m.R, y = R[B.neck_01].y - 0.01 - long * (j / 7), h = R[B.spine_01].y; out.set(m.tranche(y).avant + 0.036 + (i === 1 ? 0.012 : 0), y, s * (0.05 + 0.03 * (j / 7)) + (i - 1) * 0.042);
  const u = sm(h - 0.02, R[B.spine_03].y, y); w[0] = u; w[1] = 1 - u;
};
/** Une moitié du livre, la reliure à l'origine, la page vers +y, le haut de la page vers -x ; `s` : 1 à sa droite. */
function moitie(s: number): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[box(0.205, 0.006, 0.142, 0, -0.012, 0.071 * s), TOILE], [box(0.19, 0.018, 0.13, 0, 0, 0.066 * s), PAPIER]];
  for (let k = 0; k < 6; k++) l.push([new THREE.PlaneGeometry(0.008, k === 5 ? 0.06 : 0.1).rotateX(-Math.PI / 2).translate(-0.066 + 0.024 * k, 0.0098, 0.066 * s), ENCRE]);
  return colored(l);
}
const feuille = (): THREE.BufferGeometry => colored([[new THREE.PlaneGeometry(0.188, 0.128, 1, 3).rotateX(-Math.PI / 2).translate(0, 0, 0.064), 0xfffaee]]);
/** Lunettes sur le front, origine au milieu : petits verres clairs de lecture, monture fine, branches vers les tempes. */
function lunettes(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[box(0.005, 0.004, 0.02), MONTURE]];
  for (const s of [-1, 1]) l.push([new THREE.TorusGeometry(0.028, 0.0032, 4, 12).scale(1, 0.72, 1).rotateY(Math.PI / 2).translate(0, 0, 0.038 * s), MONTURE], [new THREE.CircleGeometry(0.027, 12).scale(1, 0.72, 1).rotateY(Math.PI / 2).translate(0, 0, 0.038 * s), 0xe4f0f4], [box(0.1, 0.005, 0.004, -0.05, 0.002, 0.069 * s), MONTURE]);
  return colored(l);
}

export const bouquiniste: Allure = {
  habit: { corps: 2, profil: 0, coiffure: 1, haut: [0.76, 0.66, 0.46], bas: [0.09, 0.055, 0.03], motif: 0 },
  gestes,
  objets(a) {
    const md = a.objet(moitie(1)), mg = a.objet(moitie(-1)), fe = a.objet(feuille()), lun = a.objet(lunettes());
    // l'index tendu, que la main du corps, à demi ouverte, ne sait pas faire
    const doigt = a.objet(colored([[new THREE.CapsuleGeometry(0.008, 0.052, 2, 6).translate(0, 0.028, 0), PEAU]]));
    const signet = a.objet(colored([[box(0.14, 0.002, 0.035), 0xd23a2a]]));
    // le pull : il blouse sur les hanches
    a.vetement({ large: 17, haut: 5, os: [B.pelvis, B.spine_01, B.spine_02], coudre: taille, couleur: (_i, j) => j > 2 ? COTE : LAINE });
    a.vetement({ large: 15, haut: 5, os: [B.spine_03, B.neck_01], coudre: col([{ y: 0.085, r: 0.068 }, { y: 0.075, r: 0.094 }, { y: 0.035, r: 0.112 }, { y: 0.0, r: 0.115 }, { y: -0.025, r: 0.095 }]), couleur: (_i, j) => j === 2 ? FRANGE : ECHARPE });
    for (const [s, long] of [[1, 0.5], [-1, 0.36]]) a.vetement({ large: 3, haut: 8, os: [B.spine_03, B.spine_01], coudre: bout(s, long), couleur: (_i, j) => j > 5 ? FRANGE : ECHARPE });
    const M = new THREE.Matrix4(), L = new THREE.Matrix4(), p = new THREE.Vector3(), d = new THREE.Vector3(), av = new THREE.Vector3(), cote = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), N = new THREE.Vector3(), chute = new THREE.Vector3(), droit = new THREE.Quaternion();
    let bas = 0, tour = 0, tombe = false;
    return (c, k, p_, dt) => {
      const t = k.os(B.head); k.place(B.head, p); L.copy(t).invert(); p.applyMatrix4(L);
      lun.poser(M.multiplyMatrices(t, L.makeRotationZ(0.45).setPosition(p.x + 0.1, p.y + 0.155, 0)));
      // le livre : ouvert vers ses yeux dans la main gauche ; pendu à la hanche quand il en a assez ; retourné quand il le secoue
      const e = k.os(B.pelvis).elements; av.set(e[0], 0, e[2]).normalize(); cote.crossVectors(av, Y);
      const v = c.geste === G.EXCEDE ? 1 : 0; bas += Math.max(-3 * dt, Math.min(3 * dt, v - bas)); const r = retourne(c.geste, c.tg); tour += Math.max(-5 * dt, Math.min(5 * dt, r - tour));
      // `ouverture` : demi-angle entre les deux pages ; `penche` : la page se redresse vers le visage, puis bascule tranche en bas
      const ouverture = 0.28 + 1.0 * bas + 0.75 * tour, penche = 0.75 + 0.7 * bas + 2.4 * tour;
      X.copy(av).multiplyScalar(-Math.cos(penche)).addScaledVector(Y, -Math.sin(penche)); N.copy(Y).multiplyScalar(Math.cos(penche)).addScaledVector(av, -Math.sin(penche));
      k.main(false, p, d); p.addScaledVector(N, 0.035).addScaledVector(cote, 0.03 * (1 - bas));
      const base = L.makeBasis(X, N, cote).setPosition(p);
      md.poser(M.makeRotationX(-ouverture).premultiply(base)); mg.poser(M.makeRotationX(ouverture).premultiply(base));
      const u = page(c.geste, c.tg); if (u >= 0) fe.poser(M.makeRotationX(-(ouverture + (Math.PI - 2 * ouverture) * u)).setPosition(0, 0.012, 0).premultiply(base));
      const leve = c.geste === G.INDEX ? sm(0.2, 0.45, c.tg) : c.geste === G.DIVULGUE ? 1 - sm(1.7, 2, c.tg) : 0;
      if (leve > 0) { k.main(true, chute, d); chute.addScaledVector(d, 0.005).addScaledVector(av, 0.012); d.lerp(Y, 0.6).normalize(); doigt.poser(M.makeRotationFromQuaternion(droit.setFromUnitVectors(Y, d)).scale(X.set(1, leve, 1)).setPosition(chute)); }
      // le marque-page : tout ce qui en tombe
      const chu = tombe; tombe = c.geste === G.SECOUE && c.tg > 1.7;
      if (tombe) {
        const q = c.tg - 1.7; if (!chu) chute.copy(p).addScaledVector(Y, -0.12).addScaledVector(av, 0.03);
        const sol = k.place(B.foot_r, d).y - 0.075;
        // il tournoie, puis reste à plat
        signet.poser(M.makeRotationY(p_.st.h + 2 * Math.min(q, 1.1)).multiply(L.makeRotationZ(1.3 * (1 - sm(0.7, 1, q)) * Math.cos(q * 9))).setPosition(chute.x + 0.06 * Math.sin(q * 6) * Math.max(0, 1.1 - q), Math.max(sol, chute.y - 0.9 * q * q - 0.4 * q), chute.z));
      }
    };
  },
  son(geste, volume) { if (geste === G.PAGE) feuillet(volume, 0.85); else if (geste === G.SECOUE) for (const t of [0.25, 1.4, 1.8, 2.2]) feuillet(volume, t); },
};
