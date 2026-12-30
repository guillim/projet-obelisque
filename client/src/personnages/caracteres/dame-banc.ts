// La dame du banc (T867b) : tailleur rose à liseré noir, foulard de soie noué sous le menton, très grandes lunettes noires à monture
// ivoire, sac sur les genoux. Le geste qui la signe : elle remonte ses lunettes sur le foulard, se penche sur vos chaussures, remonte
// jusqu'à la tête, les rabaisse. Rien ne quitte la tête et le bras reste plié (T933) : tenues devant elle, on y voyait une arme pointée.
import * as THREE from 'three';
import { BOUTS } from '@shared/comportements/caracteres/banc';
import { G } from '@shared/comportements/caracteres/textes';
import { tapote } from '../../audio';
import { ball, box, colored } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, tete, type Allure, type GesteVise, type Mesures, type Posture, type Vise } from './allure';
import { foulard } from './coiffes';
import { OS_PAN, sm } from './coutures';

/** `cas` : 1 assise, plus 2 si la place libre est à sa gauche (sinon à sa droite). */
const assise = (v: Vise): boolean => (v.cas & 1) === 1, aGauche = (v: Vise): boolean => (v.cas & 2) === 2;
/** Les deux mains sur l'anse, sac sur les genoux ; debout, le sac au creux du bras gauche et la main droite par-dessus. */
const mainGauche = (p: Posture, v: Vise): void => { if (assise(v)) gauche(p, 0.27, 1.27, 0.09, 0.4, 0, 0.3); else gauche(p, 0.25, 1.08, 0.1, 0.4); };
const mainDroite = (p: Posture, v: Vise): void => { if (assise(v)) droite(p, 0.27, 1.27, 0.09, 0.4, 0, 0.3); else droite(p, 0.26, 1.09, 0.0, 0.5, 0, 0.2); };
const mains = (p: Posture, v: Vise): void => { mainDroite(p, v); mainGauche(p, v); };
/** Vers ce qu'elle regarde (rad, à sa gauche), sans se dévisser la tête. */
const vers = (v: Vise): number => Math.max(-1.15, Math.min(1.15, Math.atan2(-v.z, Math.max(0.05, v.x))));
const toutDroit = (p: Posture, v: Vise, part = 1): void => { const a = vers(v) * part; buste(p, -0.05, 0.25 * a); tete(p, -0.12, 0.75 * a); };

/** Part relevée des lunettes à l'âge `tg` de son geste : 0 sur le nez, 1 sur le foulard. */
export const relevees = (geste: number, tg: number): number => geste === G.TOISE ? sm(0.42, 0.85, tg) * (1 - sm(2.72, 3.05, tg)) : 0;

const gestes: Record<number, GesteVise> = {
  [G.REPOS]: (p, _tg, _t, v) => { mains(p, v); buste(p, -0.04); tete(p, -0.08); },
  // le menton haut, la tête seule suit les passants
  [G.GUETTE]: (p, _tg, _t, v) => { mains(p, v); toutDroit(p, v); },
  // non, vraiment, non
  [G.NON]: (p, tg, _t, v) => { mains(p, v); toutDroit(p, v); const k = Math.sin(tg * 7.5) * (1 - sm(1.1, 1.4, tg)); p[18] += 0.3 * k; p[17] += 0.2 * sm(0, 0.3, tg); },
  // les lèvres pincées : le menton monte, le visage se détourne, les épaules se raidissent
  [G.PINCE]: (p, tg, _t, v) => { mains(p, v); toutDroit(p, v); const k = sm(0.15, 0.55, tg); p[14] -= 0.07 * k; p[17] -= 0.26 * k; p[18] -= 0.75 * k * (v.z > 0 ? -1 : 1); },
  // les lunettes sur le foulard, elle plonge sur vos chaussures et remonte, lentement, jusqu'à la tête
  [G.TOISE]: (p, tg, _t, v) => {
    // la main ne quitte le sac que pour les relever, puis pour les rabaisser : elle les suit par la branche, coude plié
    mainGauche(p, v); const l = relevees(G.TOISE, tg), h = sm(0, 0.3, tg) * (1 - sm(0.92, 1.3, tg)) + sm(2.1, 2.55, tg) * (1 - sm(3.12, 3.4, tg));
    const b = sm(0.95, 1.3, tg) * (1 - sm(1.55, 2.3, tg)), a = vers(v) * 0.8, c = Math.cos(a), n = Math.sin(a), x = 0.02 - 0.02 * l, y = 1.63 + 0.1 * l, z = 0.1;
    if (h > 0) droite(p, 0.27 + (x * c + z * n - 0.27) * h, 1.27 + (y - 1.27) * h, 0.09 + (z * c - x * n - 0.09) * h, 0.4 + 0.35 * h, 0, 0.3 + 0.05 * h); else mainDroite(p, v);
    buste(p, 0.46 * b - 0.1 * (1 - b), 0.65 * a); tete(p, -0.12 + 0.62 * b, 0.35 * a, 0.12 * sm(2.1, 2.4, tg) * (1 - sm(2.7, 3.1, tg)));
  },
  // trois grandes tapes sur les lattes, la main à hauteur de tête entre chaque, puis elle vous regarde
  [G.TAPOTE]: (p, tg, _t, v) => {
    const u = tg % 3.6, tape = u < 2.4 ? Math.abs(Math.sin(u / 0.8 * Math.PI)) : 0.3 * sm(2.4, 2.7, u) * (1 - sm(3.3, 3.6, u)), cote = aGauche(v) ? 1 : -1, k = 1 - sm(2.4, 2.7, u) + sm(3.3, 3.6, u), y = 0.87 + 0.75 * tape, x = 0.06 + 0.16 * tape, z = 0.5 - 0.22 * tape;
    if (aGauche(v)) { mainDroite(p, v); gauche(p, x, y, z, 0.4, 0, -0.5); } else { mainGauche(p, v); droite(p, x, y, z, 0.4, 0, -0.5); }
    buste(p, 0.06, 0.12 * cote, (-0.24 + 0.1 * tape) * cote); tete(p, -0.08 + 0.3 * k, 0.65 * cote * k + 0.75 * vers(v) * (1 - k), 0.12 * cote);
  },
  // penchée vers sa voisine de banc, la main devant la bouche : « et celui-là, alors »
  [G.JUGE]: (p, tg, _t, v) => {
    const k = sm(0, 0.4, tg) * (1 - sm(2.6, 3, tg)), g = aGauche(v), cote = g ? 1 : -1;
    if (g) { mainGauche(p, v); droite(p, 0.25, 1.4, 0.01, 0.6, 0.9, 0.1); } else { mainDroite(p, v); gauche(p, 0.25, 1.4, 0.01, 0.6, 0.9, 0.1); }
    toutDroit(p, v, 1 - 0.6 * k); p[16] -= 0.17 * cote * k; p[15] += 0.12 * cote * k; p[17] += 0.12 * k; p[19] -= 0.1 * cote * k;
  },
};

/** Lunettes sur le foulard : plus grandes, plus haut et en retrait de leur place sur le nez (m), verres levés (rad). */
const GROSSIES = 1.45, MONTE = 0.1, RETRAIT = 0.03, LEVE = 0.5;
const ROSE = 0xd98b9b, NOIR = 0x141317, OR = 0xd9a441, SOIE = 0xf3ead6, MARINE = 0x1d2c5a, IVOIRE = 0xf0e4c8;
const COLS = 17;
/** Tour du tronc à la hauteur y, à `marge` du corps, à l'angle a (0 : devant, positif vers sa gauche). */
function ceinture(m: Mesures, y: number, marge: number, a: number, out: THREE.Vector3): void {
  const s = m.tranche(y); out.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + marge) * Math.cos(a), y, -(s.cote + marge) * Math.sin(a));
}
const ANGLE = (i: number, cols: number): number => (i / (cols - 1) - 0.5) * 2 * Math.PI;
/** Jupe droite, de la taille sous le genou : elle suit les deux cuisses quand on s'assied et tombe des genoux. */
function jupe(m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void {
  const R = m.R, haut = R[B.spine_01].y, genou = R[B.calf_l].y, bas = genou - 0.1, y = haut + (bas - haut) * (j / 8), hanche = R[B.pelvis].y - 0.05;
  const s = m.tranche(Math.max(y, hanche)), a = ANGLE(i, COLS), k = 1 - 0.1 * sm(hanche, bas, y);
  out.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 * k + 0.018) * Math.cos(a), y, -(s.cote * k + 0.018) * Math.sin(a));
  const cuisse = R[B.thigh_l].y, jambe = 1 - sm(cuisse - 0.12, cuisse + 0.05, y), droit = sm(-0.09, 0.09, out.z), sous = 1 - sm(genou - 0.05, genou + 0.05, y);
  w[0] = 1 - jambe; w[1] = jambe * (1 - droit) * (1 - sous); w[2] = jambe * (1 - droit) * sous; w[3] = jambe * droit * (1 - sous); w[4] = jambe * droit * sous;
}
/** Basque de la veste, sur les hanches ; le dernier rang est le liseré. */
function basque(m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void {
  const R = m.R, haut = R[B.spine_01].y + 0.07, bas = R[B.pelvis].y - 0.02, u = [0, 0.45, 0.86, 1][j];
  ceinture(m, haut + (bas - haut) * u, 0.022 + 0.022 * u, ANGLE(i, COLS), out); w[1] = 1 - sm(R[B.spine_01].y - 0.03, haut, out.y); w[0] = 1 - w[1];
}

/** Lunettes, origine au milieu des deux verres, le visage vers +x : verres larges, un reflet peint, branches. */
function lunettes(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[box(0.008, 0.01, 0.024, 0, 0.012), IVOIRE]];
  for (const s of [-1, 1]) {
    // la monture est la tranche évasée du verre : elle se voit de face et sépare les deux ronds noirs
    const pose = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.scale(0.01, 0.034, 0.039).rotateY(-0.2 * s).translate(-0.006, 0, 0.041 * s);
    const verre = (x: number, r: number, sens: number): THREE.BufferGeometry => pose(new THREE.CircleGeometry(r, 14).rotateY(sens * Math.PI / 2).translate(x, 0, 0));
    l.push([pose(new THREE.CylinderGeometry(1, 0.78, 1, 14, 1, true).rotateZ(Math.PI / 2)), IVOIRE], [verre(0.5, 0.78, 1), 0x08080a], [verre(-0.5, 1, -1), 0x08080a], [box(0.002, 0.022, 0.007).rotateX(0.7).rotateY(-0.2 * s).translate(0, 0.011, 0.041 * s - 0.01), 0x8fa0b5], [box(0.1, 0.01, 0.005, -0.062, 0.012, 0.079 * s), IVOIRE]);
  }
  return colored(l);
}
/** Sac rigide, origine au milieu du dessous ; l'anse monte à 27 cm. */
function sac(): THREE.BufferGeometry {
  const corps = new THREE.BoxGeometry(0.1, 0.17, 0.25), p = corps.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.55);
  corps.translate(0, 0.085, 0);
  return colored([[corps, NOIR], [box(0.06, 0.012, 0.225, 0, 0.172), OR], [ball(0.013, 0, 0.184, 0), OR], [new THREE.TorusGeometry(0.075, 0.0075, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(0, 0.172, 0), NOIR]]);
}
/** Nœud du foulard et ses deux pointes, origine sous le menton. */
const noeud = (): THREE.BufferGeometry => {
  const pointe = (s: number): THREE.BufferGeometry => new THREE.ConeGeometry(0.032, 0.12, 4).scale(0.35, 1, 1).rotateX(-0.5 * s).translate(0.012, -0.05, 0.034 * s);
  return colored([[ball(0.018, 0, 0, 0, 0.8, 0.8, 1.1), MARINE], [pointe(1), SOIE], [pointe(-1), SOIE]]);
};

export const dameBanc: Allure = {
  habit: { corps: 4, profil: 1, coiffure: 2, haut: [0.6, 0.24, 0.3], bas: [0.045, 0.035, 0.035], motif: 0 },
  gestes,
  vise(c, _p, _s, out) { out.x = c.ax; out.y = c.ay; out.z = 1; return (c.siege && c.assis > 0.5 ? 1 : 0) + (c.siege === BOUTS[1] ? 2 : 0); },
  objets(a) {
    const lun = a.objet(lunettes()), sa = a.objet(sac()), no = a.objet(noeud());
    foulard(a, SOIE, MARINE);
    a.vetement({ large: COLS, haut: 9, os: OS_PAN, coudre: jupe, couleur: () => ROSE });
    a.vetement({ large: COLS, haut: 4, os: [B.pelvis, B.spine_01], coudre: basque, couleur: (_i, j) => j === 3 ? NOIR : ROSE });
    // le liseré noir : le bord de la veste, du cou à la basque
    a.vetement({ large: 3, haut: 6, os: [B.pelvis, B.spine_01, B.spine_02, B.spine_03], couleur: () => NOIR, coudre: (m, i, j, o, w) => {
      const R = m.R, u = j / 5, y = R[B.neck_01].y - 0.06 + (R[B.pelvis].y + 0.04 - R[B.neck_01].y) * u; o.set(m.tranche(y).avant + (i === 1 ? 0.03 : 0.022) + 0.012 * u, y, (i - 1) * 0.016);
      w[3] = 1 - sm(0.1, 0.4, u); w[2] = sm(0.1, 0.4, u) * (1 - sm(0.4, 0.7, u)); w[1] = sm(0.4, 0.7, u) * (1 - sm(0.75, 1, u)); w[0] = sm(0.75, 1, u);
    } });
    // trois boutons dorés, de part et d'autre
    for (const s of [-1, 1]) for (let b = 0; b < 3; b++) a.vetement({ large: 3, haut: 3, os: [b < 2 ? B.spine_03 : B.spine_02], couleur: () => OR, coudre: (m, i, j, o, w) => {
      const y = m.R[B.spine_03].y - 0.02 - 0.085 * b - (j - 1) * 0.013; o.set(m.tranche(y).avant + (i === 1 && j === 1 ? 0.034 : 0.024), y, s * 0.048 + (i - 1) * 0.013); w[0] = 1;
    } });
    const M = new THREE.Matrix4(), L = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3(), av = new THREE.Vector3(), cote = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const F = new THREE.Matrix4();
    let haut = 0;
    return (c, k, _p, dt) => {
      // les lunettes, toujours portées par la tête : sur le nez, ou sur le foulard le temps de toiser ; elles retombent si le geste est coupé
      haut += Math.max(-4 * dt, Math.min(4 * dt, relevees(c.geste, c.tg) - haut));
      const t = k.os(B.head); k.place(B.head, p); L.copy(t).invert(); p.applyMatrix4(L);
      F.multiplyMatrices(t, L.makeTranslation(p.x + 0.125 - RETRAIT * haut, p.y + 0.085 + MONTE * haut, 0));
      const g = 1 + (GROSSIES - 1) * haut; F.multiply(L.makeRotationZ(LEVE * haut)).multiply(L.makeScale(g, g, g));
      lun.poser(F);
      no.poser(M.multiplyMatrices(t, L.makeTranslation(p.x + 0.075, p.y - 0.045, 0)));
      // le sac : sur les genoux, assise ; pendu à l'avant-bras gauche, debout
      const e = k.os(B.pelvis).elements; av.set(e[0], 0, e[2]).normalize(); cote.crossVectors(av, Y);
      k.place(B.lowerarm_l, q); k.place(B.hand_l, p).lerp(q, 0.45).addScaledVector(Y, -0.25);
      k.place(B.thigh_l, q); q.lerp(k.place(B.thigh_r, r), 0.5).addScaledVector(av, 0.27).addScaledVector(Y, 0.085);
      sa.poser(M.makeBasis(av, Y, cote).setPosition(p.lerp(q, sm(0.3, 0.9, c.assis))));
    };
  },
  son(geste, volume) { if (geste === G.TAPOTE) for (const t of [0.9, 1.7, 2.5]) tapote(volume, t); },
};
