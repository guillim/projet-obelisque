// L'agent au sifflet (T869b) : un agent d'opérette, képi blanc, moustache en crocs, tunique bleu nuit à basques, baudrier, gants et
// fausses manches blancs, bâton blanc, sifflet à bille ; ni insigne, ni mot, ni drapeau, ni arme. À 20 m, le bleu nuit se perd sur les
// arbres : ce sont les avant-bras, le képi et le bâton blancs qui font lire ses grands gestes.
import * as THREE from 'three';
import { coupDeSifflet } from '../../audio';
import { box, colored, cyl } from '../../decor/outils';
import { G } from '@shared/comportements/caracteres/textes';
import { B } from '../squelette';
import { auBras, contravention, sifflet } from './agent-regles';
import { buste, droite, gauche, recul, tete, type Allure, type GesteVise, type Posture } from './allure';
import { kepi } from './coiffes';
import { gant } from './gants';
import { manche, OS_PAN, pan, sm } from './coutures';

const dansLeDos = (p: Posture): void => gauche(p, -0.17, 1.02, -0.02, 0.7);
/** Le carnet à hauteur de poitrine. */
const carnet = (p: Posture): void => gauche(p, 0.33, 1.22, 0.02, 0.5, -0.5, 0.2);
const TOUR = 3.2;

const gestes: Record<number, GesteVise> = {
  // le bâton le long de la jambe, le bras tenu même en marchant
  [G.REPOS]: p => { dansLeDos(p); droite(p, 0.05, 0.92, 0.26, 0.1); buste(p, -0.05); tete(p, -0.06); },
  // un bras barre la rue, l'autre fait venir à grands moulinets ; puis il change de bras. Personne ne regarde
  [G.CIRCULATION]: (p, _tg, t) => {
    const u = (t / TOUR) % 2, d = u < 1, a = (u % 1) * TOUR * 4.2, m = sm(0, 0.12, u % 1) * (1 - sm(0.88, 1, u % 1)), x = 0.2 + 0.18 * m * Math.cos(a), y = 1.42 + 0.3 * m * Math.sin(a);
    if (d) { droite(p, x + 0.1, y, 0.42, 0.3); gauche(p, 0.08, 1.42, 0.68, 0.1, 0, -0.9); }
    else { gauche(p, x + 0.1, y, 0.42, 0.3); droite(p, 0.08, 1.42, 0.68, 0.1); }
    buste(p, -0.05, (d ? 0.22 : -0.22) * m); tete(p, -0.1, (d ? 0.55 : -0.55) * m);
  },
  // le sifflet aux lèvres, le bâton brandi au-dessus du képi : il se voit de loin, jusqu'à ce qu'il soit près de vous
  [G.SIFFLE]: (p, tg) => { const k = sm(0.05, 0.45, tg), s = Math.sin(tg * 9) * k; gauche(p, 0.225, 1.5, 0.03, 0.8, 0, 0.3); droite(p, 0.16 + 0.06 * s, 1.35 + 0.52 * k, 0.24 + 0.05 * s, 0.2); buste(p, 0.08 * k, 0.1 * k); tete(p, -0.1); },
  // tout le bras vers les bandes, à grands coups, l'autre main sur la hanche : tourné vers vous, c'est de côté que cela se lit
  [G.BANDES]: (p, tg, _t, v) => {
    const s = 0.5 + 0.5 * Math.cos(tg * 6), k = sm(0, 0.35, tg), a = Math.atan2(-v.z, v.x), g = a > 0.35, b = Math.max(0.55, Math.min(1.9, Math.abs(a))), r = 0.44 + 0.13 * k - 0.16 * s * k, x = r * Math.cos(b), z = 0.17 + r * Math.sin(b), y = 1.34 + 0.16 * s;
    if (g) { gauche(p, x, y, z, 0.2, 0, -0.1); droite(p, 0.04, 1.05, 0.28, 1); } else { droite(p, x, y, z, 0.2); gauche(p, 0.04, 1.05, 0.28, 1); }
    // la tête va des bandes à vous
    const la = sm(0.2, 0.5, tg % 2) * (1 - sm(1, 1.3, tg % 2)); buste(p, 0.04, (g ? 0.22 : -0.22) * k, (g ? -0.1 : 0.1) * k); tete(p, 0, (g ? 0.7 : -0.7) * la);
  },
  // tout le bras fait revenir, à grands moulinets ; le bâton pointe le sol d'où l'on repart
  [G.REVENEZ]: (p, tg) => { const s = 0.5 + 0.5 * Math.sin(tg * 4.2); gauche(p, 0.36 - 0.16 * s, 1.2 + 0.6 * s, 0.52 - 0.3 * s, 0.4, -1.4, 0.5 * s); droite(p, 0.24, 1.02, 0.44, 0.2); buste(p, -0.08 + 0.05 * s, -0.12); tete(p, -0.12 + 0.12 * s, 0, 0.1 * Math.sin(tg * 2)); },
  // bras en croix, dos cambré : il retient à lui seul une file que personne ne voit
  [G.FILE]: (p, tg) => { const s = 0.02 * Math.sin(tg * 8); gauche(p, 0.05 + s, 1.44, 0.7, 0.1, 0, -1.1); droite(p, 0.05 - s, 1.44, 0.7, 0.1); buste(p, -0.16 + 2 * s, 0.25 * Math.sin(tg * 1.7)); tete(p, -0.1, 0.6 * Math.sin(tg * 1.7)); },
  // la main qui arrête tout : la paume en avant, le bâton dressé
  [G.STOP]: (p, tg) => { const k = sm(0, 0.35, tg); gauche(p, 0.3 + 0.18 * k, 1.36 + 0.27 * k, 0.16 + 0.16 * k, 0.1, 0, -1.25 * k); droite(p, 0.08, 1.5 + 0.3 * k, 0.4, 0.4); buste(p, 0.1 * k, -0.28 * k); tete(p, -0.12, 0.1); },
  // il dresse la contravention : le carnet, le stylo qui court, l'œil qui revient sur vous
  [G.PROCES]: (p, tg) => { const vous = sm(1.2, 1.45, tg % 2.2) * (1 - sm(1.85, 2.1, tg % 2.2)); carnet(p); droite(p, 0.34, 1.24 + 0.008 * Math.sin(tg * 31), 0.0 + 0.045 * Math.sin(tg * 9), 0.7, 0, 0.5); buste(p, 0.08); tete(p, 0.36 * (1 - vous) - 0.12 * vous); },
  // il la relit à bout de bras en reculant, l'index suit les lignes
  [G.RELIT]: (p, tg) => { gauche(p, 0.45, 1.42, 0.03, 0.4, -0.3); droite(p, 0.4, 1.38 - 0.02 * (tg % 1.4), 0.02 + 0.05 * Math.sin(tg * 4.5), 0.6, 0, 0.2); buste(p, -0.12); tete(p, 0.02, 0.1 * Math.sin(tg * 4.5)); },
  // il se siffle, découvre ses pieds, détache la feuille, la tend au coupable, personne, et l'empoche
  [G.POUR_MOI]: (p, tg) => {
    const sol = sm(0.8, 1.1, tg) * (1 - sm(1.7, 1.95, tg)), tire = sm(1.95, 2.2, tg), don = sm(2.45, 2.8, tg), poche = sm(3.1, 3.5, tg);
    if (tg < 0.85) gauche(p, 0.225, 1.5, 0.03, 0.8, 0, 0.3); else carnet(p);
    droite(p, 0.3 + 0.04 * tire + 0.2 * don - 0.37 * poche, 1.22 + 0.1 * tire + 0.1 * don - 0.13 * poche, 0.04 + 0.12 * tire + 0.26 * don - 0.4 * poche, 0.7, 0, 0.3 + 0.5 * poche);
    recul(p, 0.05 * sol); buste(p, 0.24 * sol + 0.1 * poche); tete(p, 0.42 * sol + 0.4 * poche - 0.12 * don * (1 - poche));
  },
  // rajusté, menton haut
  [G.RAIDE]: (p, tg) => { const k = sm(0, 0.25, tg) * (1 - sm(0.7, 1, tg)); gauche(p, 0.21, 1.2 - 0.06 * k, 0.04, 0.8); droite(p, 0.05, 0.92, 0.26, 0.1); buste(p, -0.1); tete(p, -0.2); },
  [G.EPOUSSETE]: (p, tg) => { gauche(p, 0.22, 1.32 + 0.05 * Math.sin(tg * 12), -0.05, 0.6, 0, 0.4); droite(p, 0.05, 0.92, 0.26, 0.1); tete(p, 0.26, -0.2); },
};

const NUIT = 0x141d3a, BLANC = 0xf6f4ee, ARGENT = 0xd8dce2, NOIR = 0x14151a;
/** Moustache en crocs, sous le nez du modèle h1 (repère de l'os de la tête au repos : corps debout). */
function moustache(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [];
  for (const s of [-1, 1]) for (const [z, y, r, inc] of [[0.02, -0.001, 0.0115, 0.2], [0.048, 0.005, 0.0075, -0.8]]) l.push([new THREE.SphereGeometry(1, 6, 4).scale(r * 0.8, r, r * 1.9).rotateX(inc * s).translate(-z * 0.32, y, z * s), 0x2a1c12]);
  return colored(l);
}

/** Gants, carnet et contravention plus grands que nature : à 5 m, vus de la caméra du jeu, c'est leur blanc qui porte le geste (T933). */
const GANT = 1.4, PAPIER = 1.5;

export const agent: Allure = {
  habit: { corps: 0, profil: 0, coiffure: 0, haut: [0.007, 0.012, 0.042], bas: [0.007, 0.011, 0.036], motif: 0 },
  gestes, portee: 34,
  // ce qu'il montre : le milieu des bandes
  vise(_c, _p, _s, out) { out.x = -28; out.y = 33; out.z = 0; return 0; },
  objets(a) {
    kepi(a, BLANC, NUIT, NOIR);
    const gros = (s: 1 | -1): THREE.BufferGeometry => { const g = gant(s, 6); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); return g.translate(-c.x, -c.y, -c.z).scale(GANT, GANT, GANT).translate(c.x, c.y, c.z); };
    const gd = a.objet(gros(1)), gg = a.objet(gros(-1)), mous = a.objet(moustache());
    // origine : la main ; le bâton la dépasse un peu derrière
    const bat = a.objet(colored([[cyl(0.023, 0.018, 0.74, 6).rotateZ(-Math.PI / 2).translate(0.32, 0, 0), BLANC], [cyl(0.026, 0.026, 0.1, 6).rotateZ(-Math.PI / 2), NOIR]]));
    const sif = a.objet(colored([[new THREE.CylinderGeometry(0.014, 0.014, 0.02, 7).rotateX(Math.PI / 2), ARGENT], [box(0.04, 0.011, 0.016, -0.022, 0.008), ARGENT]]));
    // carnet à souche dans le plan (x : largeur, y : hauteur), feuille détachée, stylo
    const car = a.objet(colored([[box(0.14, 0.21, 0.014), 0x1c2b4a], [box(0.126, 0.19, 0.006, 0, -0.006, 0.01), 0xfdfcf6], [box(0.14, 0.024, 0.02, 0, 0.1, 0.002), 0xc9ccd2]]));
    const feu = a.objet(colored([[box(0.13, 0.19, 0.003), 0xfff3a8], [box(0.09, 0.012, 0.005, 0, 0.055), 0x4b5060], [box(0.09, 0.008, 0.005, 0, 0.02), 0x8a8f9c], [box(0.09, 0.008, 0.005, 0, -0.012), 0x8a8f9c], [box(0.05, 0.008, 0.005, -0.02, -0.044), 0x8a8f9c]]));
    const sty = a.objet(colored([[cyl(0.0055, 0.0055, 0.12, 4), NOIR], [cyl(0.001, 0.005, 0.02, 4).rotateX(Math.PI).translate(0, -0.07, 0), ARGENT]]));
    a.vetement({ large: 17, haut: 4, os: OS_PAN, coudre: pan(17, 4, 0.74, 0.05), couleur: () => NUIT });
    for (const cote of [true, false]) a.vetement({ large: 7, haut: 10, os: cote ? [B.upperarm_r, B.lowerarm_r] : [B.upperarm_l, B.lowerarm_l], coudre: manche(7, 10, cote), couleur: (_i, j) => j > 4 ? BLANC : NUIT });
    const tronc = [B.spine_01, B.spine_02, B.spine_03, B.pelvis];
    const poids = (R: readonly THREE.Vector3[], y: number, w: number[]): void => { const h = sm(R[B.spine_02].y, R[B.spine_03].y + 0.04, y), b = 1 - sm(R[B.spine_01].y, R[B.spine_02].y + 0.04, y); w[0] = b; w[2] = h * (1 - b); w[1] = 1 - w[0] - w[2]; };
    // ceinturon blanc, puis le baudrier : de l'épaule droite à la hanche gauche, devant et derrière
    a.vetement({ large: 17, haut: 2, os: [B.pelvis], couleur: () => BLANC, coudre: (m, i, j, o, w) => { const y = m.R[B.spine_01].y + 0.055 - 0.05 * j, s = m.tranche(y), an = (i / 16) * Math.PI * 2; o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + 0.036) * Math.cos(an), y, -(s.cote + 0.036) * Math.sin(an)); w[0] = 1; } });
    for (const s of [1, -1]) a.vetement({ large: 2, haut: 9, os: tronc, couleur: () => BLANC, coudre: (m, i, j, o, w) => {
      const bas = m.R[B.spine_01].y + 0.03, haut = m.R[B.upperarm_r].y + 0.055, u = j / 8, y = haut + (bas - haut) * u + (i - 0.5) * 0.034, c = m.tranche(Math.min(y, haut - 0.06)), z = (0.12 - 0.26 * u) + (i - 0.5) * 0.034;
      // la profondeur du torse à cette distance du milieu : une ellipse
      const e = Math.sqrt(Math.max(0.05, 1 - (z / (c.cote + 0.03)) ** 2)) * (1 - 0.55 * sm(haut - 0.1, haut, y));
      o.set((c.avant + c.arriere) / 2 + s * ((c.avant - c.arriere) / 2 + 0.014) * e, y, z); poids(m.R, y, w);
    } });
    // un rang de boutons d'argent, cousus sur chaque corps
    for (let b = 0; b < 4; b++) a.vetement({ large: 5, haut: 3, os: tronc, couleur: () => ARGENT, coudre: (m, i, j, o, w) => { const y = m.R[B.spine_01].y + 0.12 + b * 0.075, an = (i / 4) * Math.PI * 2, r = [0.002, 0.012, 0.014][j]; o.set(m.tranche(y).avant + [0.016, 0.013, 0.002][j], y + r * Math.sin(an), -r * Math.cos(an)); poids(m.R, y, w); } });

    const main = new THREE.Vector3(), gau = new THREE.Vector3(), dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), BAS = new THREE.Vector3(0, -1, 0), av = new THREE.Vector3(), cote = new THREE.Vector3(), p = new THREE.Vector3(), z = new THREE.Vector3(), q = new THREE.Quaternion(), qb = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), R = new THREE.Matrix4(), M = new THREE.Matrix4();
    const auVisage = new THREE.Matrix4();
    /** Repère dont x suit `axe`. */
    const suivant = (axe: THREE.Vector3): THREE.Matrix4 => { z.crossVectors(axe, Math.abs(axe.y) > 0.9 ? av : Y).normalize(); return R.makeBasis(axe, p.crossVectors(z, axe).normalize(), z); };
    let sous = 0, coups = -1;
    return (c, k, _p, dt, e) => {
      if (coups >= 0 && c.klaxons !== coups) coupDeSifflet(e.volume); coups = c.klaxons;
      const m = k.os(B.pelvis).elements; av.set(m[0], 0, m[2]).normalize(); cote.crossVectors(av, Y);
      gd.poser(k.os(B.hand_r)); gg.poser(k.os(B.hand_l)); mous.poser(auVisage.multiplyMatrices(k.os(B.head), M.makeTranslation(0.119, 1.585, 0)));
      // le bâton : dans la main droite, ou coincé sous le bras gauche quand il écrit
      const v = auBras(c.geste) ? 1 : 0; sous += Math.max(-4 * dt, Math.min(4 * dt, v - sous));
      k.main(true, main, dir); q.setFromRotationMatrix(suivant(dir)); k.main(false, gau, p);
      const t = sous * sous * (3 - 2 * sous);
      if (t > 0) {
        k.place(B.upperarm_l, p).addScaledVector(Y, -0.17).addScaledVector(av, 0.02).addScaledVector(cote, 0.02);
        M.makeTranslation(main.x, main.y, main.z); un.copy(main).lerp(p, t); dir.copy(av).addScaledVector(Y, 0.1).addScaledVector(cote, -0.3).normalize(); qb.setFromRotationMatrix(suivant(dir)); q.slerp(qb, t);
      } else un.copy(main);
      bat.poser(M.compose(un, q, p.set(1, 1, 1)));
      // le sifflet : aux lèvres, sinon pendu au baudrier
      if (sifflet(c.geste, c.tg)) { k.place(B.head, p).addScaledVector(av, 0.165).addScaledVector(Y, 0.045); sif.poser(R.makeBasis(av, Y, cote).setPosition(p)); }
      else { k.place(B.spine_03, p).addScaledVector(av, 0.155).addScaledVector(cote, 0.05); sif.poser(R.makeBasis(BAS, av, cote).setPosition(p)); }
      const f = contravention(c.geste, c.tg); if (!f.carnet) return;
      // le carnet tourné vers son visage
      k.place(B.head, p).addScaledVector(Y, 0.06); gau.addScaledVector(av, 0.02).addScaledVector(Y, 0.05); z.copy(p).sub(gau).normalize(); p.crossVectors(Y, z).normalize(); M.makeBasis(p, dir.crossVectors(z, p), z).setPosition(gau); car.poser(M.scale(p.setScalar(PAPIER)));
      k.main(true, main, dir);
      if (f.stylo) { p.copy(main).addScaledVector(Y, 0.02); sty.poser(R.makeRotationZ(0.35).setPosition(p)); }
      if (f.feuille > 0) { main.addScaledVector(Y, 0.07); M.setPosition(main); feu.poser(M.scale(p.setScalar(f.feuille * PAPIER))); }
    };
  },
};
