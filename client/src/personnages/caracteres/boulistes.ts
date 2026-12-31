// Les deux boulistes (T859b) : le tireur en béret, le pointeur en casquette plate. Boules, cochonnet et mètre ruban viennent de la partie
// (shared/comportements/caracteres/boulistes.ts) ; ce fichier dit comment ils les tiennent. Geste signature : la joue contre le sable.
import * as THREE from 'three';
import { COUPABLE, DISPUTE, JEU, LANCE_A, partie, REMET, VOIT, VOL } from '@shared/comportements/caracteres/boulistes';
import type { Caractere, Caracteres } from '@shared/comportements/caracteres/etat';
import { COCHONNET, POINTEUR, TIREUR } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import { hypot } from '@shared/maths';
import { groundAt } from '@shared/world';
import { boule as bruitBoule } from '../../audio';
import { ball, box, colored, cyl } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, JAMBES, jambes, tete, type Allure, type GesteVise, type Habit, type Posture, type Vise } from './allure';
import { beret, casquette } from './coiffes';

const sm = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Rayons dessinés, un peu plus gros que nature : une boule se voit à 12 m sur un téléphone. */
const R_BOULE = 0.048, R_COCHONNET = 0.028;
/** Du poignet au creux de la main (m) : la main vise le poignet d'autant plus haut. */
const PAUME = 0.1;
/** Cas donné au geste (`Vise.cas`) : la phase de la partie, ou celui-ci quand il porte le cochonnet. */
export const CAS_PORTE = 20;

const dansLeDos = (p: Posture): void => { droite(p, -0.17, 0.97, 0.03, 0.75); gauche(p, -0.17, 0.94, 0.05, 0.75); };
/** Accroupi, talons levés, l'avant-bras gauche sur le genou. */
const accroupi = (p: Posture, avant: number): void => { jambes(p, -0.12, 0.36, 0.15, [0.1, 0.45], [-0.12, 0.8], 0.05, 0.35); gauche(p, 0.32, 0.55, 0.2, 0.4, 0, 0.4); buste(p, avant); };
/** La main droite sur ce qu'il vise, au sol : on s'approche d'abord, on touche ensuite. */
const toucher = (p: Posture, v: Vise, k: number): void => droite(p, v.x - 0.03 - 0.1 * (1 - k), v.y + PAUME + 0.18 * (1 - k), v.z, 0.1, 0, 0.35);

const gestes = (tireur: boolean): Record<number, GesteVise> => ({
  [G.REPOS]: (p, _tg, _t, v) => {
    if (v.cas === CAS_PORTE) { droite(p, 0.3, 1.12, 0.06, 0.2); gauche(p, 0.29, 1.02, 0.04, 0.2); tete(p, 0.35); return; }
    dansLeDos(p); buste(p, -0.03); tete(p, 0.08);
  },
  // le pointeur plie les genoux et porte la boule, paume dessous ; en pleine dispute, le même numéro devient un doigt sous le nez
  [G.POINTE]: (p, tg, t, v) => {
    if (v.cas === DISPUTE) { droite(p, 0.52, 1.36 + 0.05 * Math.sin(t * 9), 0.02, 0.3); gauche(p, 0.0, 0.98, 0.24, 1.2); buste(p, 0.16); tete(p, -0.12, 0, 0.1 * Math.sin(t * 4)); return; }
    const recule = sm(0.1, 0.6, tg), part = sm(LANCE_A - 0.28, LANCE_A + 0.05, tg), fin = sm(1.7, 2.3, tg), b = recule * (1 - part);
    jambes(p, -0.1, 0.62 + 0.3 * fin, 0.1 * (1 - fin), [0.08, 0.1], [-0.1, 0.25], 0.03, 0.2);
    droite(p, 0.12 - 0.42 * b + 0.42 * part * (1 - fin), 0.6 + 0.12 * b + 0.62 * part + 0.1 * fin, 0.24 - 0.1 * part, 0.1, 0, 0.3); gauche(p, 0.02, 0.78 + 0.16 * fin, 0.3, 0.8);
    buste(p, 0.5 - 0.42 * fin); tete(p, -0.4 + 0.3 * fin);
  },
  // le tireur vise, balance loin derrière, et reste le bras en l'air à regarder partir sa boule
  [G.TIRE]: (p, tg) => {
    const vise = 1 - sm(0.12, 0.35, tg), part = sm(LANCE_A - 0.25, LANCE_A + 0.06, tg), b = (1 - vise) * (1 - part), fin = sm(2, 2.6, tg);
    droite(p, 0.45 * vise - 0.42 * b + 0.42 * part, 1.35 * vise + 0.88 * b + (1.62 - 0.6 * fin) * part, 0.2, 0.1); gauche(p, -0.12 + 0.2 * b, 1.0 + 0.1 * b, 0.4, 0.3);
    buste(p, 0.28 * b - 0.1 * part * (1 - fin)); tete(p, -0.12 * part);
  },
  [G.ACCROUPI]: (p, _tg, t, v) => { accroupi(p, 0.5); droite(p, Math.min(v.x - 0.18, 0.5), 0.4 + 0.03 * Math.sin(t * 5), v.z * 0.5 + 0.08, 0.2); tete(p, 0.15, 0, 0.1 * Math.sin(t * 1.7)); },
  // un genou, l'autre, une main au sol, et la joue contre le sable : l'œil au ras du cochonnet
  [G.MESURE]: (p, _tg, t, v) => {
    if (v.cas === DISPUTE) { droite(p, 0.42, 1.38, 0.24, 0.5); gauche(p, 0.42, 1.38, 0.24, 0.5); buste(p, 0.1); tete(p, -0.1, 0, -0.08 * Math.sin(t * 5)); return; }
    const x = v.x - 0.6; jambes(p, x, 0.47, 1.25, [x - 0.4, 1.35], [x - 0.36, 1.35], 0.06, 0.15);
    droite(p, v.x - 0.05, v.y + PAUME, v.z + 0.02, 0.3, 0, 0.35); gauche(p, v.x - 0.12, 0.09, 0.36, 0.6, 0, 0.1);
    buste(p, 0.9, 0.12); tete(p, -0.35, 0, 1.15 + 0.06 * Math.sin(t * 2.2));
  },
  // figé au milieu d'un geste ; puis les yeux au sol ; puis, mains sur les hanches, sur vous
  [G.FIGE]: (p, _tg, _t, v) => {
    if (v.cas === COUPABLE) { droite(p, -0.02, 1.02, 0.2, 1.3); gauche(p, -0.02, 1.02, 0.2, 1.3); buste(p, -0.06); tete(p, -0.06, 0, tireur ? 0.12 : -0.12); return; }
    droite(p, 0.3, 1.12, 0.3, 0.3, 0, -0.5); gauche(p, 0.24, 1.0, 0.34, 0.4, 0, -0.5); buste(p, v.cas === VOIT ? 0.2 : 0.02); tete(p, v.cas === VOIT ? 0.5 : -0.05);
  },
  [G.REPLACE]: (p, tg, _t, v) => { accroupi(p, 1.35); p[JAMBES + 1] = Math.max(-0.12, Math.min(0.06, v.x - 0.54)); toucher(p, v, sm(0.25, 0.6, tg)); tete(p, -0.4); },
  // d'accord, pour une fois : bras croisés, menton haut, penchés l'un contre l'autre
  [G.BRAS_CROISES]: p => { const s = tireur ? 1 : -1; droite(p, 0.25, 1.21, -0.05, 0.7, 0.5); gauche(p, 0.21, 1.15, -0.05, 0.7, 0.5); buste(p, -0.08, 0, 0.17 * s); tete(p, -0.2, 0, 0.1 * s); },
  [G.EPOUSSETE]: (p, tg) => { const s = Math.sin(tg * 11); droite(p, 0.2, 0.86 + 0.06 * s, 0.12, 0.4, 0, 0.4); gauche(p, 0.18, 0.9 - 0.06 * s, 0.14, 0.4, 0, 0.4); buste(p, 0.35); tete(p, 0.3); },
});

/** Le point visé : le cochonnet, ou l'endroit où il le repose. */
function vise(c: Caractere, _p: unknown, s: Caracteres, out: { x: number; y: number; z: number }): number {
  const q = partie(s), pose = q.ph === REMET && q.et === 1;
  out.x = pose ? COCHONNET.x : q.x; out.y = pose ? COCHONNET.y : q.y; out.z = R_COCHONNET; return q.porte === c.qui ? CAS_PORTE : q.ph;
}

const ACIER = 0xb9c0c6, RAINURE = 0x6d757c, RUBAN = 0xf2c81e;
const uneBoule = (rainures: number): THREE.BufferGeometry => {
  const l: [THREE.BufferGeometry, number][] = [[ball(R_BOULE), ACIER]];
  for (let k = 0; k < rainures; k++) l.push([cyl(R_BOULE * 1.012, R_BOULE * 1.012, 0.005, 14, 0, (k - (rainures - 1) / 2) * 0.03), RAINURE]);
  return colored(l);
};

function objets(qui: number): NonNullable<Allure['objets']> {
  const tir = qui === TIREUR, n0 = tir ? 0 : 2;
  return a => {
    if (tir) beret(a, 0x1b2036, 0x12141f); else casquette(a, 0x7a6a50, 0x5b4d39);
    const boules = [a.objet(uneBoule(tir ? 1 : 2)), a.objet(uneBoule(tir ? 1 : 2))], coch = tir ? null : a.objet(colored([[ball(R_COCHONNET), 0xe2571c]]));
    const boitier = a.objet(colored([[cyl(0.042, 0.042, 0.03, 14), RUBAN], [cyl(0.02, 0.02, 0.034, 10), 0x2b2b2b]])), ruban = a.objet(colored([[box(1, 0.026, 0.003, 0.5), RUBAN], ...Array.from({ length: 9 }, (_, k): [THREE.BufferGeometry, number] => [box(0.012, 0.018, 0.005, 0.1 * (k + 1)), 0x2b2b2b])]));
    const m = new THREE.Vector3(), g = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3(), M = new THREE.Matrix4(), rot = new THREE.Quaternion(), UN = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), W = new THREE.Vector3();
    // part (0 à 1) de chaque boule revenue en main (dans la poche, bras croisés) ; boule encore en vol ; ruban déroulé ; cochonnet dans la main
    const enMain = [1, 1], vol = [false, false]; let sorti = 0, tenu = 0;
    const vers = (v: number, cible: number, pas: number): number => v + Math.max(-pas, Math.min(pas, cible - v));
    return (c, k, _p, dt, e) => {
      const q = partie(e.s); k.main(true, m, dir); k.main(false, g, dir);
      for (let n = 0; n < 2; n++) {
        const b = q.boules[n0 + n]; rot.identity();
        if (b.la) {
          p.set(b.x, groundAt(b.x, b.y) + R_BOULE + b.z, -b.y); if (b.t < 0.25) p.lerpVectors(m, p, b.t / 0.25);
          enMain[n] = 0;
          if (vol[n] && b.t >= VOL) { let choc = false; for (const o of q.boules) if (o !== b && o.la && hypot(o.x - b.x, o.y - b.y) < 0.35) choc = true; bruitBoule(e.volume, choc); }
          vol[n] = b.t < VOL; boules[n].poser(M.compose(p, rot, UN.setScalar(1)));
        } else { vol[n] = false; enMain[n] = vers(enMain[n], c.geste === G.BRAS_CROISES ? 0 : 1, 3 * dt); boules[n].poser(M.compose(n === (q.tour >> 1) % 2 && q.ph === JEU ? m : g, rot, UN.setScalar(enMain[n]))); }
      }
      if (coch) {
        tenu = vers(tenu, q.porte === qui ? 1 : 0, 5 * dt); p.set(q.x, groundAt(q.x, q.y) + R_COCHONNET + (q.porte >= 0 ? 0 : q.z), -q.y);
        coch.poser(M.compose(p.lerp(m, sm(0, 1, tenu)), rot.identity(), UN.setScalar(1)));
      }
      // le mètre : du boîtier dans la main gauche au cochonnet, ou tendu entre les deux mains sous le nez de l'autre
      sorti = vers(sorti, c.geste === G.MESURE && c.tg > 0.5 ? 1 : 0, 2.5 * dt); if (sorti < 0.02) return;
      const sol = groundAt(q.x, q.y); if (q.ph === DISPUTE) p.copy(m); else p.set(q.x, sol + 0.045, -q.y);
      g.y = Math.max(g.y, sol + 0.045); W.copy(p).sub(g); const l = W.length(); if (l < 0.02) return; W.multiplyScalar(1 / l);
      rot.setFromUnitVectors(Y, k.place(B.head, p).sub(g).cross(W).normalize()); boitier.poser(M.compose(g, rot, UN.setScalar(1)));
      rot.setFromUnitVectors(X, W); ruban.poser(M.compose(g, rot, UN.set(l * sorti, 1, 1)));
    };
  };
}
const allure = (qui: number, habit: Habit): Allure => ({ habit, gestes: gestes(qui === TIREUR), objets: objets(qui), vise });

/** Béret bleu nuit, chemise à carreaux, pantalon de toile. */
export const tireur = allure(TIREUR, { corps: 5, profil: 0, coiffure: 1, haut: [0.3, 0.09, 0.07], bas: [0.16, 0.13, 0.09], motif: 3.5 });
/** Casquette de tweed, polo bleu ciel, pantalon gris. */
export const pointeur = allure(POINTEUR, { corps: 2, profil: 0, coiffure: 1, haut: [0.2, 0.38, 0.55], bas: [0.07, 0.075, 0.085], motif: 0 });
