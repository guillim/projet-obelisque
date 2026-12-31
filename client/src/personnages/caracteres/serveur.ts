// Le serveur vexé (T856b) : gilet noir, chemise blanche, nœud, long tablier blanc, plateau rond, torchon. Le café est déjà sur son
// plateau : il le garde en l'air tant qu'il boude, et le pose sur la table quand il cède.
import * as THREE from 'three';
import { TABLE } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import { groundAt } from '@shared/world';
import { tasse } from '../../audio';
import { colored, cyl, box, T } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, tete, type Allure, type Geste, type Mesures, type Posture } from './allure';
import { EN_CAFE, placeTasse } from './serveur-regles';

const sm = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Plateau : serré sous le bras gauche, à plat devant, haut près de l'épaule. */
const sousBras = (p: Posture): void => gauche(p, 0.06, 0.92, 0.27, 0.2);
const devant = (p: Posture): void => gauche(p, 0.31, 1.17, 0.2, -0.1);
const enHaut = (p: Posture): void => gauche(p, 0.16, 1.44, 0.36, 0.5);
const dansLeDos = (p: Posture): void => droite(p, -0.17, 0.99, 0.04, 0.7);
const attend: Geste = p => { devant(p); dansLeDos(p); buste(p, -0.04); tete(p, -0.05); };
const boude: Geste = (p, tg) => { enHaut(p); droite(p, 0.03, 1.0, 0.24, 1.2, 0.5); const h = Math.exp(-tg * 5); buste(p, -0.09 - 0.08 * h); tete(p, -0.32 - 0.1 * h, 0, 0.06); };

const gestes: Record<number, Geste> = {
  [G.REPOS]: p => sousBras(p),
  // la main fait de petits ronds sur une table déjà propre
  [G.ESSUIE]: (p, _tg, t) => { sousBras(p); droite(p, 0.52 + 0.06 * Math.cos(t * 5), TABLE.z + 0.07, 0.05 + 0.08 * Math.sin(t * 5), 0.3, 0, 0.35); buste(p, 0.86, 0.2); tete(p, -0.1); },
  [G.PLATEAU]: attend,
  // un client lève la main : il regarde ailleurs, menton haut
  [G.DETOURNE]: (p, tg, t) => { attend(p, tg, t); tete(p, -0.28, 0.35, 0.05); },
  // il s'incline à peine, lève la main, et la garde en l'air : à vous
  [G.SALUE]: (p, tg) => { devant(p); const s = Math.sin(tg * 9) * (1 - sm(1.2, 1.7, tg)); droite(p, 0.24, 1.46, 0.34 + 0.07 * s, 0.2); buste(p, 0.2 * sm(0, 0.35, tg) * (1 - sm(0.6, 1.1, tg))); tete(p, 0.1 * (1 - sm(0.6, 1.1, tg)), 0, 0.12 * sm(1.7, 2.3, tg)); },
  [G.HOCHE]: (p, tg) => { devant(p); dansLeDos(p); const k = sm(0.05, 0.3, tg) * (1 - sm(0.5, 0.9, tg)); buste(p, 0.12 * k); tete(p, 0.5 * k); },
  [G.DOS]: boude,
  [G.PART]: boude,
  // prend la tasse sur le plateau, la pose, retire la main, se redresse
  [G.CAFE]: (p, tg) => {
    const va = sm(EN_CAFE.prend, EN_CAFE.pose - 0.1, tg), fin = sm(EN_CAFE.lache + 0.2, EN_CAFE.lache + 1, tg);
    devant(p);
    if (tg < EN_CAFE.lache + 0.3) droite(p, 0.33 + 0.2 * va, 1.2 + (TABLE.z + 0.14 - 1.2) * va + 0.08 * Math.sin(va * Math.PI), -0.12 + 0.16 * va, 0.5, 0, 0.2); else dansLeDos(p);
    buste(p, 0.86 * va * (1 - fin) - 0.05 * fin, 0.2 * va * (1 - fin)); tete(p, 0.05 * (1 - fin) - 0.2 * fin);
  },
  // relevé : il se penche, ramasse ce qui a roulé, puis tire sur son gilet
  [G.RAMASSE]: (p, tg) => { const k = 1 - sm(1, 1.6, tg); sousBras(p); droite(p, 0.2 + 0.3 * k, 1.02 - 0.5 * k, 0.08, 0.4); buste(p, 1.05 * k); tete(p, 0.15 * k); },
  [G.RAIDE]: p => { sousBras(p); dansLeDos(p); buste(p, -0.08); tete(p, -0.1); },
  // sa main brosse sa manche gauche, puis son gilet
  [G.EPOUSSETE]: (p, tg) => { const s = Math.sin(tg * 11), b = sm(1.2, 1.6, tg); sousBras(p); droite(p, 0.24 + 0.02 * b, 1.27 - 0.13 * b + 0.05 * s, -0.2 + 0.2 * b, 0.6, 0, 0.5); tete(p, 0.3, 0.35 * (1 - b)); },
};

// --- Tablier et plastron, recousus sur chaque corps ---
const TOUR = 3.05, COLS = 15, RANGS = 8, OURLET = 0.27;
function tablier(m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void {
  const R = m.R, haut = R[B.spine_01].y + 0.02, y = haut + (OURLET - haut) * (j / (RANGS - 1)), hanche = R[B.pelvis].y - 0.03, s = m.tranche(Math.max(y, R[B.calf_l].y));
  // il tombe droit : jamais plus étroit que les hanches, un peu évasé
  const h = m.tranche(hanche), k = sm(haut - 0.04, hanche, y), av = Math.max(s.avant, h.avant * k + s.avant * (1 - k)), ar = Math.min(s.arriere, h.arriere * k + s.arriere * (1 - k)), co = Math.max(s.cote, h.cote * k + s.cote * (1 - k));
  const a = (i / (COLS - 1) - 0.5) * 2 * TOUR, marge = 0.03 + 0.03 * (1 - y / haut), pli = 0.008 * Math.cos(i * Math.PI) * (j / (RANGS - 1));
  out.set((av + ar) / 2 + ((av - ar) / 2 + marge + pli + 0.016 * Math.max(0, Math.cos(a))) * Math.cos(a), y, -(co + marge + pli) * Math.sin(a));
  const jambe = 1 - sm(R[B.thigh_l].y - 0.3, R[B.thigh_l].y + 0.02, y), droit = sm(-0.09, 0.09, out.z), genou = R[B.calf_l].y, bas = 1 - sm(genou - 0.1, genou + 0.1, y);
  w[0] = 1 - jambe; w[1] = jambe * (1 - droit) * (1 - bas); w[2] = jambe * (1 - droit) * bas; w[3] = jambe * droit * (1 - bas); w[4] = jambe * droit * bas;
}
function plastron(m: Mesures, i: number, j: number, out: THREE.Vector3): void {
  const y0 = m.R[B.neck_01].y - 0.035, y = y0 - 0.055 * j;
  out.set(m.tranche(y).avant + 0.012, y, (1 - i) * 0.055 * (1 - j / 4)); if (i !== 1) out.x -= 0.02 * (1 - j / 4);
}

/** Tasse et soucoupe (origine : dessous de la soucoupe). */
const cafe = (): THREE.BufferGeometry => colored([[cyl(0.066, 0.045, 0.012, 14, 0, 0.006), 0xf4f1ea], [cyl(0.037, 0.026, 0.055, 12, 0, 0.04), 0xf4f1ea], [cyl(0.031, 0.031, 0.003, 12, 0, 0.0675), 0x2a1408], [box(0.026, 0.026, 0.008, 0.047, 0.042), 0xf4f1ea]]);
const plateau = (): THREE.BufferGeometry => colored([[cyl(0.185, 0.175, 0.012, 24, 0, 0.006), 0x9fa4a8], [cyl(0.168, 0.168, 0.003, 24, 0, 0.0125), 0x4b4f54]]);
function torchon(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = []; for (let k = 0; k < 7; k++) l.push([box(0.2, 0.012, k % 2 ? 0.012 : 0.034, 0, 0.006, (k - 3) * 0.024), k % 2 ? 0x2f5597 : 0xf2f0ea]);
  return colored(l);
}

export const serveur: Allure = {
  habit: { corps: 2, profil: 0, coiffure: 2, haut: [0.21, 0.21, 0.21], bas: [0.012, 0.012, 0.014], motif: 4.7 },
  gestes,
  objets(a) {
    const pl = a.objet(plateau()), ca = a.objet(cafe()), to = a.objet(torchon());
    const os = [B.pelvis, B.thigh_l, B.calf_l, B.thigh_r, B.calf_r];
    a.vetement({ large: COLS, haut: RANGS, os, coudre: tablier, couleur: (_i, j) => j === 0 ? 0xd9d6cf : 0xf4f2ec });
    a.vetement({ large: 3, haut: 5, os: [B.spine_03], coudre: (m, i, j, o, w) => { plastron(m, i, j, o); w[0] = 1; }, couleur: () => 0xf4f2ec });
    // le nœud : une grille de 3 × 2 plus large aux bouts qu'au milieu
    a.vetement({ large: 3, haut: 2, os: [B.spine_03], coudre: (m, i, j, o, w) => { plastron(m, 1, 0, o); o.x += 0.012; o.z = (1 - i) * 0.055; o.y += (0.5 - j) * (i === 1 ? 0.022 : 0.05); w[0] = 1; }, couleur: () => 0x0c0c0e });
    const main = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), cote = new THREE.Vector3(), av = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), UN = new THREE.Vector3(1, 1, 1), rot = new THREE.Quaternion();
    const table = T(TABLE.x - 0.02, groundAt(TABLE.x, TABLE.y) + TABLE.z + 0.004, -(TABLE.y - 0.06), 0.6), posee = new THREE.Vector3().setFromMatrixPosition(table);
    let essuie = 0;
    return (c, k, _p, dt) => {
      const m = k.os(B.pelvis).elements; av.set(m[0], m[1], m[2]).normalize(); up.set(m[4], m[5], m[6]).normalize(); cote.set(m[8], m[9], m[10]).normalize();
      // le plateau : à plat sur la main quand l'avant-bras monte, le long du corps quand il pend
      k.main(false, main, dir); const plat = sm(-0.8, -0.45, dir.dot(up));
      n.copy(cote).negate().lerp(Y, plat).normalize(); rot.setFromUnitVectors(Y, n);
      p.copy(main).addScaledVector(Y, 0.035 * plat + 0.1 * (1 - plat)).addScaledVector(cote, 0.03 * (1 - plat)).addScaledVector(dir, 0.03 * plat);
      pl.poser(M.compose(p, rot, UN));
      // la tasse : sur le plateau tant qu'il est à plat, dans la main droite le temps du geste, puis sur la table
      const e = placeTasse(c), h = 0.014;
      if (e === 'table') ca.poser(table);
      else {
        q.copy(p).addScaledVector(n, h);
        if (e === 'main') { k.main(true, main, dir); main.addScaledVector(Y, -0.05); q.lerp(main, sm(EN_CAFE.prend - 0.12, EN_CAFE.prend + 0.1, c.tg)).lerp(posee, sm(EN_CAFE.pose - 0.15, EN_CAFE.pose, c.tg)); }
        if (plat > 0.02) ca.poser(M.compose(q, rot, av.setScalar(plat)));
      }
      // le torchon : sous la main qui essuie, sinon pendu à la ceinture, à droite
      const cible = c.geste === G.ESSUIE && c.tg > 0.35 ? 1 : 0; essuie += Math.max(-5 * dt, Math.min(5 * dt, cible - essuie));
      av.set(m[0], m[1], m[2]).normalize(); k.place(B.thigh_r, q).addScaledVector(cote, 0.13).addScaledVector(up, -0.06).addScaledVector(av, 0.03);
      k.main(true, main, dir); main.y = Math.max(main.y - 0.03, posee.y); if (essuie > 0.99) main.y = posee.y;
      p.lerpVectors(q, main, sm(0, 1, essuie)); n.copy(cote).lerp(Y, sm(0, 1, essuie)).normalize();
      // la longueur du torchon pend quand il est à la ceinture, suit l'avant quand il est à plat
      q.copy(up).lerp(av, sm(0, 1, essuie)).addScaledVector(n, -q.dot(n)).normalize(); dir.crossVectors(q, n);
      to.poser(M.makeBasis(q, n, dir).setPosition(p));
    };
  },
  // la tasse touche le marbre
  son(geste, volume) { if (geste === G.CAFE) tasse(volume, EN_CAFE.pose); },
};
