// Le cycliste furieux (T866b) : casque, gilet jaune fluo à bandes grises, pinces à pantalon. Assis, à terre ou poussant, son corps et ses
// mains au guidon viennent de selle.ts ; ici, ce que ses bras en font quand ils le lâchent. Le vélo : jeu/velo-caractere.ts.
import { sonnette } from '../../audio';
import * as THREE from 'three';
import { G } from '@shared/comportements/caracteres/textes';
import { B } from '../squelette';
import { buste, droite, gauche, tete, type Allure, type Geste } from './allure';
import { casqueVelo } from './coiffes';
import { manche, sm } from './coutures';

const gestes: Record<number, Geste> = {
  // à vélo les deux mains restent au guidon, à pied la droite : un bras n'est nommé que s'il le lâche
  [G.REPOS]: () => {},
  [G.PEDALE]: (p, _tg, t) => { buste(p, 0.04, 0, 0.05 * Math.sin(t * 5.6)); tete(p, 0.02, 0.4 * Math.sin(t * 0.9)); },
  // personne devant : il sonne quand même, menton en avant
  [G.SONNE]: (p, tg) => { const s = Math.max(0, Math.sin(tg * 14)); droite(p, 0.52, 1.03 + 0.08 * s, 0.17, 0.6, 0, 0.3); buste(p, 0.12); tete(p, -0.16 + 0.1 * s); },
  [G.PIED_A_TERRE]: (p, tg) => { const k = 1 - sm(0.25, 0.7, tg); buste(p, 0.3 * k); tete(p, -0.2 * k); },
  // la main droite martèle la sonnette, tout le corps avec
  [G.SONNE_VITE]: (p, tg) => { const s = Math.abs(Math.sin(tg * 9)); droite(p, 0.4, 1.1 + 0.13 * s, 0.13, 0.7, 0, 0.45); buste(p, 0.2 - 0.05 * s); tete(p, -0.14 + 0.07 * s, 0.16 * Math.sin(tg * 4.5)); },
  // deux doigts au casque, puis la main ouverte
  [G.SALUT_VELO]: (p, tg) => { const k = sm(0.55, 0.95, tg); gauche(p, 0.2 + 0.18 * k, 1.66 + 0.04 * k, 0.16 + 0.26 * k, 0.6, 0, -0.3 * k); buste(p, -0.12); tete(p, 0.14 * sm(0.2, 0.5, tg) * (1 - sm(0.9, 1.2, tg)), 0.35); },
  // il se penche hors du vélo et montre la piste à ses pieds, bras tendu, par à-coups ; vous regarde ; la remontre. À sa gauche : à
  // droite, la caisse et le guidon cacheraient la main
  [G.PEINTURE]: (p, tg) => {
    const s = sm(0.2, 0.9, Math.abs(Math.sin(tg * 3.4))), r = 0.3 + 0.15 * s, vous = sm(0.9, 1.15, tg) * (1 - sm(1.45, 1.7, tg));
    gauche(p, 0.06 + 0.62 * r, 1.14 - 0.12 * s, 0.24 + 0.78 * r, 0.1, 0, 0.1); buste(p, 0.26, 0.2, -0.24);
    tete(p, 0.42 * (1 - vous) - 0.25 * vous, 0.7 * (1 - vous));
  },
  // descendu, il prend le ciel à témoin de sa main libre
  [G.POUSSE]: (p, _tg, t) => { const s = Math.sin(t * 5.2); gauche(p, 0.34, 1.3 + 0.13 * s, 0.32 + 0.05 * s, 0.4, -1.3, -0.3); buste(p, 0.14); tete(p, 0.05, 0.26 * Math.sin(t * 3.1)); },
  [G.REMONTE]: p => { buste(p, 0.1); tete(p, 0.3); },
  // secoué, debout près du vélo : il tire sur son gilet, puis s'époussette
  [G.RAIDE]: p => { gauche(p, 0.2, 1.12, 0.1, 0.7); buste(p, -0.08); tete(p, -0.16); },
  [G.EPOUSSETE]: (p, tg) => { gauche(p, 0.22, 1.22 + 0.06 * Math.sin(tg * 12), 0.02, 0.6, 0, 0.4); tete(p, 0.3, -0.2); },
};

const FLUO = 0xd9f200, GRIS = 0xe4e8ea, LAINE = 0x2b3547;
export const cycliste: Allure = {
  habit: { corps: 3, profil: 0, coiffure: 1, haut: [0.66, 0.86, 0.01], bas: [0.05, 0.06, 0.09], motif: 0 },
  gestes, portee: 26,
  objets(a) {
    casqueVelo(a, 0xf4f4f0, 0x20242a);
    // le pull sombre sous le gilet, qui se lit alors comme un gilet
    for (const cote of [true, false]) {
      a.vetement({ large: 9, haut: 10, os: cote ? [B.upperarm_r, B.lowerarm_r] : [B.upperarm_l, B.lowerarm_l], coudre: manche(9, 10, cote), couleur: () => LAINE });
      // pince à pantalon : un anneau clair au-dessus de la chaussure
      const f = cote ? B.foot_r : B.foot_l, ca = cote ? B.calf_r : B.calf_l;
      a.vetement({ large: 11, haut: 2, os: [ca], couleur: () => FLUO, coudre: (m, i, j, o, w) => { const an = (i / 10) * Math.PI * 2, F = m.R[f], C = m.R[ca], y = F.y + 0.12 - 0.05 * j, u = (y - F.y) / (C.y - F.y); o.set(F.x + (C.x - F.x) * u + 0.074 * Math.cos(an), y, F.z + (C.z - F.z) * u - 0.068 * Math.sin(an)); w[0] = 1; } });
    }
    // deux bandes grises autour du gilet, deux bretelles devant et derrière
    const os = [B.spine_01, B.spine_02, B.spine_03];
    const poids = (R: readonly THREE.Vector3[], y: number, w: number[]): void => { const h = sm(R[B.spine_02].y, R[B.spine_03].y + 0.04, y), b = 1 - sm(R[B.spine_01].y, R[B.spine_02].y + 0.04, y); w[0] = b; w[2] = h * (1 - b); w[1] = 1 - w[0] - w[2]; };
    for (const [haut, large] of [[0.02, 0.055], [0.17, 0.055]]) a.vetement({ large: 19, haut: 2, os, couleur: () => GRIS, coudre: (m, i, j, o, w) => {
      const y = m.R[B.spine_01].y + haut + large * (1 - j), s = m.tranche(y), an = (i / 18) * Math.PI * 2, r = 0.009;
      o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + r) * Math.cos(an), y, -(s.cote + r) * Math.sin(an)); poids(m.R, y, w);
    } });
    let dernier = -1;
    return (c, _k, _p, _dt, e) => { if (dernier >= 0 && c.klaxons !== dernier) sonnette(e.volume); dernier = c.klaxons; };
  },
};
