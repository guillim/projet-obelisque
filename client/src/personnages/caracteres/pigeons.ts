// La dame aux pigeons (T872b) : long manteau prune, chapeau assorti à plume, gants et perles, un sac de papier plein de miettes. Digne et
// précise : elle sème, elle se tourne vers le coupable, elle recompte, et son index, de pigeon en pigeon, s'arrête sur vous.
import * as THREE from 'three';
import { papier } from '../../audio';
import { box, colored } from '../../decor/outils';
import { COUPABLE, DOIGT, INDEX, MANQUE } from '@shared/comportements/caracteres/pigeons';
import { G } from '@shared/comportements/caracteres/textes';
import { groundAt } from '@shared/world';
import { B } from '../squelette';
import { buste, droite, gauche, tete, type Allure, type GesteVise, type Posture } from './allure';
import { capeline } from './coiffes';
import { manche, OS_PAN, pan, sm } from './coutures';

/** Cap de ce qu'elle vise, de sa face vers sa gauche (rad). */
const vers = (x: number, z: number): number => Math.atan2(-z, x);
const borne = (a: number, m: number): number => Math.max(-m, Math.min(m, a));
/** Le sac tenu contre elle, l'anse au creux du bras gauche. */
const sac = (p: Posture, y = 1.08): void => gauche(p, 0.25, y, 0.06, 0.5);
/** Une poignée toutes les SEMIS s : la main puise, s'ouvre à LACHER ; la grande poignée jetée à vos pieds, une fois, à JET. */
export const SEMIS = 2.6, LACHER = 1.3, JET = 0.85;
/** L'index : de pigeon en pigeon jusqu'à STOP, en PAS sauts ; puis c'est vous. */
export const STOP = 1.9; const SAUTS = 4;
/** Cap visé par l'index à l'âge tg, parti du cap `de` de son vol : il saute d'un oiseau à l'autre, puis s'arrête droit devant, sur vous. */
export const capIndex = (tg: number, de: number): number => {
  const u = tg / STOP * SAUTS, k = Math.min(SAUTS - 1, Math.floor(u)), s = Math.min(1, k / SAUTS + sm(0.45, 0.95, u - k) / SAUTS); return tg >= STOP ? 0 : de * (1 - s);
};

const gestes: Record<number, GesteVise> = {
  [G.REPOS]: p => { sac(p); droite(p, 0.12, 0.95, 0.24, 0.4); buste(p, -0.02); tete(p, -0.04); },
  // elle puise, elle ouvre la main d'un geste rond ; `cas` : l'horloge des poignées
  [G.SEME]: (p, _tg, _t, v) => {
    const u = v.cas % SEMIS, a = sm(0.75, LACHER, u) * (1 - sm(1.9, 2.5, u)), pu = Math.sin(Math.PI * sm(0.1, 0.7, u)); sac(p);
    droite(p, 0.27 + 0.2 * a, 1.2 - 0.03 * pu - 0.02 * a, 0.0 + 0.36 * a, 0.5, 1.1 * a, -0.35 * a); buste(p, 0.06 + 0.1 * a, 0.08 - 0.2 * a); tete(p, 0.2 + 0.05 * a, 0.1 - 0.25 * a, 0.1);
  },
  // la tête d'abord, le corps suit ; le menton haut, la main sur la hanche, elle fait non, lentement
  [G.COUPABLE]: (p, tg, _t, v) => {
    const a = borne(vers(v.x, v.z), 0.95), k = sm(0, 0.5, tg), non = sm(1.6, 1.9, tg) * (1 - sm(3.6, 4, tg)); sac(p, 1.14); droite(p, 0.04, 1.07, 0.27, 1);
    buste(p, -0.09 * k, 0.25 * a * k); tete(p, 0.03, 0.75 * a * k + 0.24 * non * Math.sin(tg * 5), 0.09 * k);
  },
  // la main gauche haute, à côté du visage : l'index droit y lève un doigt par oiseau, bute sur le cinquième ; elle fait non
  [G.COMPTE_VOL]: (p, tg) => {
    const u = (tg - 0.5) / DOIGT, k = Math.max(0, Math.min(4, Math.floor(u))), bat = u > 0 && u < 4 ? Math.abs(Math.sin(Math.PI * u)) : 0, non = sm(MANQUE + 0.3, MANQUE + 0.5, tg);
    gauche(p, 0.24, 1.56, 0.36, 0.5); droite(p, 0.27 - 0.04 * bat, 1.42 + 0.03 * k + 0.05 * bat - 0.22 * non, -0.1 + 0.2 * bat + 0.3 * non, 0.7, 0, 0.1);
    buste(p, 0.02 - 0.06 * non, 0.12); tete(p, 0.02, 0.4 * (1 - non) + 0.34 * non * Math.sin((tg - MANQUE) * 7), 0.1 + 0.08 * bat);
  },
  [G.INDEX_PIGEONS]: (p, tg, _t, v) => {
    const de = borne(vers(v.x, v.z), 1.25), a = capIndex(tg, Math.abs(de) < 0.6 ? (de < 0 ? -0.6 : 0.6) : de), u = tg / STOP * SAUTS, bat = tg < STOP ? Math.sin(Math.PI * Math.min(1, (u % 1) / 0.45)) : Math.sin(Math.PI * sm(STOP, STOP + 0.35, tg)), vous = sm(STOP - 0.1, STOP + 0.25, tg);
    sac(p); droite(p, 0.5 * Math.cos(a * 0.85) + 0.02, 1.34 + 0.1 * vous + 0.05 * bat, 0.1 - 0.5 * Math.sin(a * 0.85), 0.25, 0, 0.05); buste(p, 0.05 * vous, 0.25 * a); tete(p, 0.16 - 0.1 * vous, 0.75 * a, 0.17 * vous);
  },
  // une grande poignée à vos pieds ; elle époussette ses gants, et vous salue d'une main
  [G.MIETTES]: (p, tg) => {
    const j = sm(0.42, JET, tg) * (1 - sm(1.3, 1.7, tg)), salut = sm(1.9, 2.3, tg) * (1 - sm(3.9, 4.3, tg)); sac(p);
    droite(p, 0.27 + 0.24 * j + 0.05 * salut, 1.17 - 0.05 * j + 0.33 * salut, 0.02 + 0.14 * j + 0.28 * salut + 0.05 * salut * Math.sin(tg * 6), 0.5, 1.2 * j, -0.3 * j - 0.6 * salut);
    buste(p, 0.2 * j); tete(p, 0.24 * j, 0, 0.13 * salut);
  },
};

const PRUNE = 0x5b2650, REVERS = 0x3d1636, CREME = 0xf1e9da, KRAFT = 0xc79c68, MIE = 0xf2dcae;
/** Main du modèle f2 au repos (m) : les gants y sont posés, `s` 1 à droite. */
const MAIN = [0.031, 1.063, 0.524] as const;
type Piece = [THREE.BufferGeometry, number];
const oeuf = (x: number, y: number, z: number, a: number, b: number, c: number, r: number, inc: number, s: number): Piece => { const g = new THREE.SphereGeometry(1, 6, 4); g.scale(a, b, c); g.rotateZ(r); g.rotateX(-inc * s); g.translate(MAIN[0] + x, MAIN[1] + y, (MAIN[2] + z) * s); return [g, CREME]; };
/** Le poignet du gant, sous la manche. */
function poignet(s: number): Piece { const g = new THREE.CylinderGeometry(0.04, 0.033, 0.07, 7, 1, true); g.rotateX(-0.42 * s); g.rotateZ(0.25); g.translate(MAIN[0] - 0.007, MAIN[1] + 0.012, (MAIN[2] - 0.006) * s); return [g, CREME]; }
const gant = (s: number): THREE.BufferGeometry => colored([oeuf(0.016, -0.061, 0.032, 0.048, 0.054, 0.029, 0.25, 0.35, s), oeuf(0.03, -0.112, 0.045, 0.048, 0.05, 0.024, 0.2, 0.05, s), oeuf(0.058, -0.068, 0, 0.017, 0.045, 0.018, 0.35, -0.3, s), poignet(s)]);
/** La main qui compte (T933), plus grande que nature : à 5 m, vue de la caméra du jeu, une vraie main fait quatre pixels. Paume et poignet, origine
 *  au creux de la main, paume vers +x, doigts vers le haut ; puis un doigt (origine : sa base), posé cinq fois. */
const GRANDE = 2.1, BASES = [[0.038, 0.037], [0.048, 0.013], [0.048, -0.013], [0.038, -0.037], [-0.005, 0.044]] as const;
/** Le gant à l'index tendu, de même (B1460). */
const VISE = 1.8;
const paume = (): THREE.BufferGeometry => colored([[new THREE.SphereGeometry(1, 8, 5).scale(0.02, 0.05, 0.044), CREME], [new THREE.CylinderGeometry(0.026, 0.034, 0.05, 7).translate(0, -0.055, 0), CREME], [new THREE.CylinderGeometry(0.0345, 0.0345, 0.008, 7).translate(0, -0.075, 0), REVERS]]);
const doigt = (): THREE.BufferGeometry => colored([[new THREE.CapsuleGeometry(0.0115, 0.07, 2, 6).translate(0, 0.041, 0), CREME]]);
/** Part levée du doigt n (0 à 3, puis 4 : le pouce, celui de Monique, qui essaie et retombe) à l'âge tg du compte. */
export const leve = (n: number, tg: number): number => {
  const t = 0.5 + n * DOIGT; return n < 4 ? sm(t, t + 0.18, tg) : 0.45 * sm(t, t + 0.15, tg) * (1 - sm(t + 0.3, t + 0.5, tg));
};
/** Main droite fermée, l'index tendu dans le prolongement de l'avant-bras. */
function gantIndex(): THREE.BufferGeometry {
  const d = new THREE.Vector3(0.05, -0.15, 0.09).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), i = new THREE.CapsuleGeometry(0.0135, 0.12, 2, 6); i.applyQuaternion(q); i.translate(MAIN[0] + d.x * 0.17 + 0.02, MAIN[1] + d.y * 0.17, MAIN[2] + d.z * 0.17 - 0.012);
  return colored([oeuf(0.024, -0.075, 0.036, 0.052, 0.062, 0.04, 0.25, 0.3, 1), oeuf(0.035, -0.112, 0.045, 0.046, 0.045, 0.032, 0.2, 0.1, 1), [i, CREME], poignet(1)]);
}
/** Sac de papier brun, ouvert, plein de miettes (origine : le haut, où elle le tient). */
function sachet(): THREE.BufferGeometry {
  const c = new THREE.CylinderGeometry(0.128, 0.105, 0.25, 4, 2, true).rotateY(Math.PI / 4).scale(1, 1, 0.72).toNonIndexed(), p = c.getAttribute('position');
  // le bord déchiré, les plis
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (y > 0.05 ? 1.06 : 1), y + (y > 0.05 && p.getX(i) > 0 ? 0.03 : 0), p.getZ(i) * (Math.abs(y) < 0.05 ? 0.9 : 1)); }
  c.computeVertexNormals();
  const l: Piece[] = [[c, KRAFT], [box(0.146, 0.004, 0.105, 0, -0.124), KRAFT], [new THREE.IcosahedronGeometry(0.095, 0).scale(1, 0.45, 0.72).translate(0, 0.095, 0), MIE], [new THREE.TorusGeometry(0.05, 0.006, 3, 6, Math.PI).scale(1, 2.2, 1).translate(0, 0.12, 0), KRAFT]];
  return colored(l).translate(0, -0.05, 0.0);
}
/** Une poignée de miettes, semées à plat autour de l'origine, à l'échelle d'une miette. */
function poignee(graine: number, n: number): THREE.BufferGeometry {
  const l: Piece[] = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4 + graine, r = RAYON / MIETTE * Math.sqrt((i + 0.5) / n); l.push([new THREE.TetrahedronGeometry(1, 0).rotateX(i * 1.7 + graine).rotateY(i * 2.1).translate(r * Math.cos(a), 0.4, r * Math.sin(a)), i % 3 ? MIE : 0xd9b27a]); }
  return colored(l);
}
/** Taille d'une miette (m) : plus grosse qu'en vrai, sinon elle ne se voit pas de la caméra du jeu ; rayon d'une poignée au sol (m). */
const MIETTE = 0.02, RAYON = 0.42;
/** Plume grise couchée sur le ruban, à sa droite (repère du corps au repos, modèle f2). */
function plume(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.27, 0.075, 6, 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.27 + 0.5, v = p.getY(i) / 0.0375; p.setXYZ(i, 0.07 - 0.25 * u, v * 0.0375 * Math.sin(Math.PI * (0.08 + 0.9 * u)) + 0.08 * u * u, 0.012 * Math.abs(v) + 0.03 * u); }
  g.computeVertexNormals(); return colored([[g, 0xb9bfc6]]).translate(-0.03, 1.735, 0.125);
}
/** Rang de perles à l'encolure du modèle f2. */
const perles = (): THREE.BufferGeometry => colored(Array.from({ length: 11 }, (_, i): Piece => { const a = (i / 10 - 0.5) * 2.5; return [new THREE.OctahedronGeometry(0.0105, 0).translate(-0.055 + 0.088 * Math.cos(a), 1.405 + 0.05 * (1 - Math.cos(a)), 0.085 * Math.sin(a)), 0xfbf6ec]; }));

const N_POIGNEES = 6;
/** Les poignées en l'air et au sol : lue par les essais. */
export interface Poignee { x: number; y: number; z: number; vx: number; vy: number; vz: number; sol: number; age: number; cap: number }
export const poignees: Poignee[] = Array.from({ length: N_POIGNEES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sol: 0, age: 1e9, cap: 0 }));
/** Une poignée reste DURE s au sol, puis se réduit : picorée. */
export const DURE = 11; const PESE = 9.8;
let suivante = 0;
/** Lance une poignée de la main vers `d` m devant elle. */
function lance(x: number, y: number, z: number, h: number, d: number): void {
  const q = poignees[suivante]; suivante = (suivante + 1) % N_POIGNEES; const sol = groundAt(x + Math.cos(h) * d, y + Math.sin(h) * d) + 0.012, vz = 0.9, t = (vz + Math.sqrt(vz * vz + 2 * PESE * Math.max(0.05, z - sol))) / PESE;
  Object.assign(q, { x, y, z, vx: Math.cos(h) * d / t, vy: Math.sin(h) * d / t, vz, sol, age: 0, cap: h });
}

export const pigeons: Allure = {
  habit: { corps: 4, profil: 2, coiffure: 2, haut: [0.105, 0.02, 0.08], bas: [0.05, 0.03, 0.045], motif: 0 },
  gestes,
  vise(c, p, s, out) {
    // le coupable, puis son vol, d'où part l'index (la conduite garde l'un, puis l'autre, en ax, ay)
    const la = c.e === COUPABLE || c.e === INDEX;
    out.x = la ? c.ax : p.st.x; out.y = la ? c.ay : p.st.y; out.z = 0; return s.t;
  },
  objets(a) {
    const gd = a.objet(gant(1)), gi = a.objet(gantIndex()), gg = a.objet(gant(-1)), pa = a.objet(paume()), doigts = BASES.map(() => a.objet(doigt())), sach = a.objet(sachet()), per = a.objet(perles()), plu = a.objet(plume());
    const poi = poignees.map((_, i) => a.objet(poignee(i * 1.3, 10)));
    capeline(a, PRUNE, 0xb9bfc6, { bord: 2.05, haut: 0.05, plonge: 0.012, penche: 0.28 });
    a.vetement({ large: 15, haut: 7, os: OS_PAN, coudre: pan(15, 7, 0.36, 0.075), couleur: (_i, j) => j === 6 ? REVERS : PRUNE });
    for (const cote of [true, false]) a.vetement({ large: 7, haut: 8, os: cote ? [B.upperarm_r, B.lowerarm_r] : [B.upperarm_l, B.lowerarm_l], coudre: manche(7, 8, cote), couleur: (_i, j) => j >= 6 ? REVERS : PRUNE });
    // le col châle, ouvert sur les perles, et la ceinture
    a.vetement({ large: 11, haut: 3, os: [B.spine_03, B.neck_01], couleur: () => REVERS, coudre(m, i, j, o, w) {
      const an = (i / 10 - 0.5) * 5.4 + Math.PI, c = Math.cos(an), n = m.R[B.neck_01], r = 0.074 + 0.026 * j; o.set(n.x + 0.018 + r * 1.05 * c, n.y + 0.03 - 0.038 * j - 0.055 * Math.max(0, c) * (1 + 0.5 * j), r * 1.12 * Math.sin(an)); w[1] = 0.4 * (1 - j / 2); w[0] = 1 - w[1];
    } });
    a.vetement({ large: 11, haut: 2, os: [B.spine_01], couleur: () => REVERS, coudre(m, i, j, o, w) { const y = m.R[B.spine_01].y + 0.055 - 0.05 * j, s = m.tranche(y), an = (i / 10) * Math.PI * 2; o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + 0.03) * Math.cos(an), y, -(s.cote + 0.03) * Math.sin(an)); w[0] = 1; } });
    const main = new THREE.Vector3(), dir = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), H = new THREE.Matrix4(), D = new THREE.Matrix4();
    let tour = -1, jete = false, creux = 0, tendu = 0;
    return (c, k, p, dt, e) => {
      const g = c.geste, h = p.st.h, compter = g === G.COMPTE_VOL, index = g === G.INDEX_PIGEONS || compter;
      // B1460 : l'index qui vise grandit avec le geste, autour du poignet ; la main ne se rouvre qu'une fois revenue à sa taille
      tendu += Math.max(-5 * dt, Math.min(5 * dt, (g === G.INDEX_PIGEONS ? 1 : 0) - tendu)); const te = 1 + (VISE - 1) * tendu;
      if (index || tendu > 0) gi.poser(M.multiplyMatrices(k.os(B.hand_r), D.makeScale(te, te, te).setPosition(MAIN[0] * (1 - te), MAIN[1] * (1 - te), MAIN[2] * (1 - te)))); else gd.poser(k.os(B.hand_r));
      gg.poser(k.os(B.hand_l)); per.poser(k.os(B.spine_03)); plu.poser(k.os(B.head));
      // le sac descend au creux du bras quand la main compte
      creux += Math.max(-4 * dt, Math.min(4 * dt, (compter ? 1 : 0) - creux)); const av = 0.03 - 0.13 * creux;
      k.main(false, main, dir); sach.poser(M.compose(P.set(main.x + av * Math.cos(h), main.y + 0.03 - 0.18 * creux, main.z - av * Math.sin(h)), Q.setFromEuler(E.set(0, h, 0)), S.set(1, 1, 1)));
      // la main qui compte grandit avec le geste et tient debout, paume vers vous ; coupé, elle se referme en rapetissant
      if (creux > 0) {
        const t = GRANDE * creux; k.main(false, main, dir); Q.setFromEuler(E.set(0, h, 0)); H.compose(P.set(main.x, main.y + 0.03 * creux, main.z), Q, S.set(t, t, t)); pa.poser(H);
        for (let i = 0; i < 5; i++) {
          const [y, z] = BASES[i], l = compter ? leve(i, c.tg) : 0;
          // couché devant la paume, ou levé, un peu en éventail
          doigts[i].poser(M.multiplyMatrices(H, D.makeRotationFromEuler(E.set(i < 4 ? z * 8 : 1.05, 0, -2.5 * (1 - l))).setPosition(0.008, y, z)));
        }
      }
      // les poignées quittent la main quand elle s'ouvre
      const n = Math.floor((e.s.t - LACHER) / SEMIS); k.main(true, main, dir);
      if (g === G.SEME && n !== tour && tour >= 0) lance(main.x, -main.z, main.y, h - 0.35, 1.15);
      tour = n;
      const jet = g === G.MIETTES && c.tg >= JET; if (jet && !jete) for (const [d, da] of [[1.5, 0.12], [1.75, -0.14]]) lance(main.x, -main.z, main.y, h + da, d); jete = jet;
      for (let i = 0; i < N_POIGNEES; i++) {
        const q = poignees[i]; if (q.age > DURE + 0.6) continue; q.age += dt; let vol = 0;
        if (q.z > q.sol) { q.x += q.vx * dt; q.y += q.vy * dt; q.vz -= PESE * dt; q.z = Math.max(q.sol, q.z + q.vz * dt); vol = 1; }
        const t = MIETTE * Math.max(0, Math.min(1, (DURE + 0.6 - q.age) / 0.6)), r = MIETTE * (0.18 + 0.82 * sm(0, 0.5, q.age));
        E.set(0, q.cap, vol ? -0.9 * (1 - sm(0.15, 0.6, q.age)) : 0); poi[i].poser(M.compose(P.set(q.x, q.z, -q.y), Q.setFromEuler(E), S.set(r, t, r)));
      }
    };
  },
  son(geste, volume) { if (geste === G.SEME || geste === G.MIETTES) papier(volume); },
};
