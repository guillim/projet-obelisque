// La gardienne qui vient de laver (T865b) : blouse à fleurs sans manches, fichu et bigoudis, gants de ménage roses, serpillière et seau. Son
// seuil brille, vos semelles y marquent (gardienne-sol.ts) ; elle les efface une à une, puis s'assied sur son seau et vous laisse le manche.
import * as THREE from 'three';
import { viseTrace } from '@shared/comportements/caracteres/gardienne';
import type { Caractere } from '@shared/comportements/caracteres/etat';
import { hypot } from '@shared/maths';
import { G } from '@shared/comportements/caracteres/textes';
import { groundAt } from '@shared/world';
import { seau as bruitSeau, serpilliere } from '../../audio';
import { colored, cyl, type Part } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, jambes, recul, tete, type Allure, type Atelier, type GesteVise, type Mesures, type Posture, type Vise } from './allure';
import { fichu } from './coiffes';
import { sm } from './coutures';
import { type Bas, basDuManche, mainHaute, PRISE, seauEnMain } from './gardienne-regles';
import { seuilLave } from './gardienne-sol';

/** La trace qu'elle efface, si son manche y arrive de (x, y). */
const visee = (c: Caractere, x: number, y: number) => { const t = c.geste === G.EFFACE ? viseTrace(c) : null; return t && hypot(t.x - x, t.y - y) < 1.25 ? t : null; };
const bas: Bas = { x: 0, y: 0, z: 0 }, haut: Bas = { x: 0, y: 0, z: 0 };
/** Les deux mains au manche, là où il est à cet instant. */
function auManche(p: Posture, geste: number, tg: number, v: Vise): void {
  basDuManche(bas, geste, tg, v); mainHaute(haut, bas);
  const k = PRISE; droite(p, haut.x - 0.06, haut.y - 0.02, haut.z, 0.7); gauche(p, haut.x + (bas.x - haut.x) * k - 0.05, haut.y + (bas.y - haut.y) * k + 0.06, -(haut.z + (bas.z - haut.z) * k) + 0.02, 0.4);
}
const manche = (p: Posture): void => droite(p, 0.2, 1.06, 0.25, 0.5);
const hanche = (p: Posture): void => gauche(p, 0.05, 1.03, 0.235, 1);
const seauPendu = (p: Posture): void => gauche(p, 0.05, 0.84, 0.29, 0.1);

const gestes: Record<number, GesteVise> = {
  [G.REPOS]: p => { manche(p); seauPendu(p); buste(p, 0.03, 0, -0.05); },
  [G.EPOUSSETE]: (p, tg) => { manche(p); gauche(p, 0.24, 1.06 + 0.07 * Math.sin(tg * 13), 0.02, 0.6, 0, 0.3); buste(p, 0.08); tete(p, 0.32); },
  // de grands arcs, sans se presser
  [G.LAVE]: (p, tg, _t, v) => { auManche(p, G.LAVE, tg, v); buste(p, 0.26, -0.22 * Math.sin(tg * 2.3)); recul(p, 0.05); tete(p, 0.2); },
  // la main sur la hanche, elle penche la tête d'un côté, de l'autre : c'est propre
  [G.ADMIRE]: (p, tg) => { manche(p); hanche(p); buste(p, -0.1); tete(p, 0.16, 0.3 * Math.sin(tg * 1.3), 0.2 * Math.sin(tg * 1.3)); },
  // une tache tient bon
  [G.FROTTE]: (p, tg, _t, v) => { auManche(p, G.FROTTE, tg, v); buste(p, 0.42 + 0.03 * Math.sin(tg * 11)); recul(p, 0.1); tete(p, 0.15); },
  // les yeux partent du sol, suivent les pas un à un, et finissent sur vos souliers
  [G.SEMELLES]: (p, tg) => { const k = sm(0.2, 1.1, tg); manche(p); hanche(p); buste(p, 0.16 - 0.1 * k); tete(p, 0.62 - 0.22 * k, 0.4 * (1 - k)); },
  // la paume remonte par à-coups : plus haut, les pieds ; le manche tape la mesure
  [G.LEVEZ]: (p, tg) => { const u = Math.max(0, Math.sin(tg * 7)); manche(p); gauche(p, 0.44, 0.98 + 0.24 * u, 0.26, 0.3, 1.5, 0.2); buste(p, 0.06); tete(p, 0.3 - 0.35 * u, 0, 0.08); },
  [G.MERCI]: (p, tg) => { const k = sm(0.1, 0.5, tg) * (1 - sm(1.1, 1.7, tg)); manche(p); gauche(p, 0.17, 1.27, -0.05, 0.7); recul(p, 0.06 * k); buste(p, 0.3 * k); tete(p, 0.24 * k, 0, 0.1); },
  // le seau dans une main, l'autre frotte à toute vitesse
  [G.EFFACE]: (p, tg, _t, v) => { basDuManche(bas, G.EFFACE, tg, v); droite(p, 0.24 + 0.22 * (bas.x - 0.7), 1.05, 0.14 + 0.2 * bas.z, 0.7); seauPendu(p); buste(p, 0.3, -0.12); tete(p, 0.24); },
  // assise, bras croisés, le menton haut, l'air de compter les secondes
  [G.SEAU]: (p, tg) => { jambes(p, -0.3, 0.45, -0.06, [0.1, 0], [0.16, 0], 0.05, 0.35); droite(p, -0.04, 0.79, -0.05, 0.7, 0.5); gauche(p, -0.08, 0.73, -0.05, 0.7, 0.5); buste(p, -0.04); tete(p, -0.12 + 0.04 * Math.sin(tg * 5), 0.2 * Math.sin(tg * 0.9), 0.08); },
};

const FOND = 0x3a55a0, FLEURS = [0xff5f8f, 0xffd23f, 0xffffff, 0xff8a3c], COLS = 25, RANGS = 15;
/** Un semis de fleurs en quinconce : un sommet coloré par fleur, fondu dans ses voisins. */
const fleuri = (i: number, j: number): number => {
  if (j === RANGS - 1 || j === 0) return 0xf4e9d8;
  return j % 2 === 0 && (i + (j % 4 === 0 ? 0 : 1)) % 3 === 0 ? FLEURS[(i * 7 + j * 5) % 4] : FOND;
};
/** La blouse d'une pièce : des épaules au genou, sans manches, serrée à la taille. */
function blouse(m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void {
  const R = m.R, ep = R[B.upperarm_r].y + 0.035, y = ep + (0.5 - ep) * (j / (RANGS - 1)), taille = R[B.spine_01].y + 0.03, hanches = R[B.pelvis].y - 0.03;
  const s = m.tranche(Math.max(y, hanches)), a = (i / (COLS - 1) - 0.5) * 2 * Math.PI, sous = Math.max(0, taille - y) / (taille - 0.5), c = Math.cos(a), n = Math.sin(a);
  // devant et derrière elle monte plus haut que sous les bras ; sous la taille elle s'évase
  const larg = Math.min(s.cote, Math.abs(R[B.upperarm_r].z) * (0.72 + 0.4 * sm(ep - 0.02, ep - 0.16, y))), marge = 0.02 + 0.075 * sous, devant = 0.02 + (c > 0 ? 0.022 : 0.032) * sous;
  out.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + devant) * Math.sign(c) * Math.abs(c) ** 0.8, y, -(larg + marge) * Math.sign(n) * Math.abs(n) ** 0.8);
  if (y > taille) { const h = sm(taille, R[B.spine_03].y, y); w[0] = 1 - h; w[1] = h; return; }
  const jambe = (0.6 + 0.4 * sm(-0.3, 0.5, c)) * (1 - sm(R[B.thigh_l].y - 0.35, R[B.thigh_l].y + 0.02 + 0.06 * Math.max(0, c), y)), droit = sm(-0.07, 0.07, out.z), b = sm(hanches, taille, y);
  w[0] = b * (1 - jambe); w[2] = (1 - b) * (1 - jambe); w[3] = jambe * (1 - droit); w[4] = jambe * droit;
}
/** Une épaule de la blouse : une large bande, du haut du devant au haut du dos. */
function epaule(a: Atelier, cote: number): void {
  a.vetement({ large: 3, haut: 8, os: [B.spine_03], couleur: (i, j) => i === (cote > 0 ? 0 : 2) ? 0xf4e9d8 : j % 3 === 1 && i === 1 ? FLEURS[j % 4] : FOND, coudre(m, i, j, o, w) {
    const E = m.R[B.upperarm_r], u = j / 7, s = m.tranche(E.y + 0.01), an = Math.PI * u, mi = (s.avant + s.arriere) / 2, de = (s.avant - s.arriere) / 2 + 0.022, z = Math.abs(E.z) * (0.42 + 0.27 * i);
    o.set(mi + de * Math.cos(an), E.y - 0.005 + (0.082 - 0.016 * i) * Math.sin(an) ** 0.6, cote * z); if (cote < 0) o.z = -Math.abs(E.z) * (0.96 - 0.27 * i); w[0] = 1; } });
}
const ROSE = 0xff6fa3;
/** Gant de caoutchouc long, de l'avant-bras au bout des doigts : une moufle un peu large, à revers. */
function gant(a: Atelier, droit: boolean): void {
  const D = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3(), LE = [-0.155, -0.15, -0.03, 0.02, 0.085, 0.15, 0.2], LA = [0.062, 0.054, 0.04, 0.05, 0.062, 0.052, 0.014], EP = [0.062, 0.054, 0.04, 0.038, 0.05, 0.046, 0.014];
  a.vetement({ large: 9, haut: LE.length, os: droit ? [B.lowerarm_r, B.hand_r] : [B.lowerarm_l, B.hand_l], couleur: (_i, j) => j === 0 ? 0xffc2d8 : ROSE, coudre(m, i, j, o, w) {
    const H = m.R[droit ? B.hand_r : B.hand_l], an = (i / 8) * Math.PI * 2; D.subVectors(H, m.R[droit ? B.lowerarm_r : B.lowerarm_l]).normalize();
    Z.set(1, 0, 0).addScaledVector(D, -D.x).normalize(); W.crossVectors(D, Z);
    o.copy(H).addScaledVector(D, LE[j]).addScaledVector(Z, LA[j] * Math.cos(an) + (j > 2 ? 0.006 : 0)).addScaledVector(W, EP[j] * Math.sin(an)); w[1] = sm(-0.04, 0.03, LE[j]); w[0] = 1 - w[1]; } });
}

export const gardienne: Allure = {
  habit: { corps: 4, profil: 1, coiffure: 2, haut: [0.8, 0.76, 0.68], bas: [0.1, 0.09, 0.11], motif: 0 },
  gestes,
  objets(a) {
    const franges: Part[] = [[new THREE.CylinderGeometry(0.045, 0.16, 0.15, 10, 1, true).translate(0, 0.075, 0), 0xd9d4c6], [cyl(0.05, 0.05, 0.05, 8, 0, 0.165), 0x2f6fb5]];
    const tetier = a.objet(colored(franges)), bois = a.objet(colored([[cyl(0.0145, 0.0145, 1.38, 6, 0, 0.84), 0xc98f4e], [cyl(0.018, 0.018, 0.07, 6, 0, 1.5), 0xc8202a]]));
    const cuve = a.objet(colored([[new THREE.CylinderGeometry(0.165, 0.12, 0.29, 14, 1, true).translate(0, 0.145, 0), 0xd3232b], [new THREE.CylinderGeometry(0.171, 0.169, 0.024, 14, 1, true).translate(0, 0.285, 0), 0xf3f1ea], [new THREE.CircleGeometry(0.152, 12).rotateX(-Math.PI / 2).translate(0, 0.235, 0), 0xa9c7cf], [new THREE.CircleGeometry(0.12, 10).rotateX(Math.PI / 2).translate(0, 0.004, 0), 0x7d1218]]));
    const anse = a.objet(colored([[new THREE.TorusGeometry(0.162, 0.006, 4, 9, Math.PI).translate(0, 0, 0), 0xdadde0]]));
    a.vetement({ large: COLS, haut: RANGS, os: [B.spine_01, B.spine_03, B.pelvis, B.thigh_l, B.thigh_r], coudre: blouse, couleur: fleuri });
    epaule(a, 1); epaule(a, -1); fichu(a, 0xd8403a, 0xf4e9d8);
    // les bigoudis, sur le devant du crâne : trois rouleaux en travers
    for (let r = 0; r < 3; r++) a.vetement({ large: 7, haut: 2, os: [B.head], couleur: () => [0xff86b4, 0x7fd0e8, 0xff86b4][r], coudre(m, i, j, o, w) {
      let s = m.R[B.head].y; while (m.tranche(s + 0.01).avant > -1) s += 0.01; s -= 0.04; const q = m.tranche(s - 0.05), an = (i / 6) * 2 * Math.PI, ou = (r - 1) * 0.062;
      o.set(q.avant + 0.004 - 0.02 * Math.abs(r - 1) + 0.031 * Math.cos(an), s - 0.052 - 0.008 * Math.abs(r - 1) + 0.031 * Math.sin(an), ou + (j - 0.5) * 0.056); w[0] = 1; } });
    // les gants suivent la main ; cousus sur ce corps, donc à sa taille
    gant(a, true); gant(a, false);
    const av = new THREE.Vector3(), cote = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), main = new THREE.Vector3(), dir = new THREE.Vector3(), pied = new THREE.Vector3(), axe = new THREE.Vector3(), but = new THREE.Vector3(), prise = new THREE.Vector3(), coin = new THREE.Vector3(0, -1e3, 0), place = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), M = new THREE.Matrix4(), R = new THREE.Matrix4();
    // `loc` : bas du manche dans le repère du corps, adouci ; `leve` : 1 le seau en main, 0 posé ; `plante` : 1 le manche tient tout seul
    const loc: Bas = { x: 0.32, y: 0, z: 0.33 }, vu: Bas = { x: 0, y: 0, z: 0 }, v = { x: 0, z: 0, cas: 0 }, debout = new THREE.Vector3(); let leve = 1, plante = 0, pose = false;
    return (c, k, p, dt) => {
      const m = k.os(B.pelvis).elements, sol = groundAt(p.st.x, p.st.y); av.set(m[0], 0, m[2]).normalize(); cote.crossVectors(av, Y); k.place(B.pelvis, P); P.y = sol;
      const assise = c.geste === G.SEAU, tr = visee(c, p.st.x, p.st.y); v.cas = tr ? 1 : 0;
      if (tr) { const dx = tr.x - P.x, dz = -tr.y - P.z; v.x = dx * av.x + dz * av.z; v.z = dx * cote.x + dz * cote.z; }
      basDuManche(vu, c.geste, c.tg, v); const r = 1 - Math.exp(-18 * dt); loc.x += (vu.x - loc.x) * r; loc.y += (vu.y - loc.y) * r; loc.z += (vu.z - loc.z) * r;
      pied.copy(P).addScaledVector(av, loc.x).addScaledVector(cote, loc.z); pied.y = sol + loc.y;
      k.main(true, main, dir); axe.subVectors(main, pied);
      // plantée devant elle, à portée de votre main : le manche tient droit tout seul
      if (assise && plante === 0) debout.copy(P).addScaledVector(av, 0.5).addScaledVector(cote, 0.42).setY(sol);
      plante = Math.max(0, Math.min(1, plante + (assise ? 1 : -1) * dt / 0.45)); const pl = sm(0, 1, plante);
      if (pl > 0) { pied.lerp(debout, pl); axe.normalize().lerp(Y, pl); }
      axe.normalize(); tetier.poser(M.makeTranslation(pied.x, pied.y, pied.z)); q.setFromUnitVectors(Y, axe); bois.poser(M.compose(pied, q, un));
      // le seau : pendu par l'anse, posé à sa gauche, ou sous elle
      k.main(false, prise, dir); const veut = !seauEnMain(c.geste);
      if (veut && !pose && leve > 0.999) { pose = true; coin.copy(P).addScaledVector(av, 0.1).addScaledVector(cote, -0.44); }
      if (!veut || (!assise && Math.hypot(coin.x - P.x, coin.z - P.z) > 1.3)) pose = false;
      if (assise) { but.copy(P).addScaledVector(av, -0.02); coin.lerp(but, 1 - Math.exp(-9 * dt)); }
      coin.y = sol + 0.002; leve = Math.max(0, Math.min(1, leve + (pose ? -1 : 1) * dt / 0.4));
      but.copy(prise).setY(prise.y - 0.455); place.lerpVectors(coin, but, sm(0, 1, leve)); if (place.y < sol) place.y = sol;
      cuve.poser(R.makeBasis(cote, Y, dir.copy(av).negate()).setPosition(place));
      // l'anse, debout en main, retombe sur le bord une fois posé
      const an = (1 - sm(0, 1, leve)) * 1.45; R.multiply(M.makeRotationX(an).setPosition(0, 0.285, 0)); anse.poser(R);
    };
  },
  sol: seuilLave,
  vise(c, p, _s, out) { const t = visee(c, p.st.x, p.st.y); out.x = t ? t.x : p.st.x; out.y = t ? t.y : p.st.y; out.z = 0; return t ? 1 : 0; },
  son(geste, volume) { if (geste === G.LAVE || geste === G.FROTTE || geste === G.EFFACE) serpilliere(volume); else if (geste === G.SEAU) bruitSeau(volume); },
};
