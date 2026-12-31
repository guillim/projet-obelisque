// La chaisière (T871b) : chapeau à fleurs et longue jupe d'un autre temps, sacoche de cuir en bandoulière, rouleau de tickets. Le ticket se
// déchire d'un coup sec sous le nez de qui est assis ; à chaque chaise le ruban s'allonge, à la troisième il traîne dans le sable.
import * as THREE from 'three';
import { G } from '@shared/comportements/caracteres/textes';
import { groundAt } from '@shared/world';
import { ticket as bruitTicket } from '../../audio';
import { box, colored } from '../../decor/outils';
import { B } from '../squelette';
import { buste, droite, gauche, recul, tete, type Allure, type Geste, type Posture } from './allure';
import { ARRACHE, longueur, N_RUBAN, OURLET_Y, rayonJupe, TICKET, ticketEnMain, tomber } from './chaisiere-regles';
import { chapeauPaille, fleurs } from './coiffes';
import { OS_PAN, pan, sm } from './coutures';

const rouleau = (p: Posture): void => gauche(p, 0.24, 1.08, 0.08, 0.5);
const lisse = (p: Posture): void => droite(p, 0.27, 1.02, 0.1, 0.6);
/** Le ticket tendu : à hauteur du nez de qui est assis (1,2 m), à bout de bras. */
const sousLeNez = (p: Posture, k: number): void => droite(p, 0.3 + 0.32 * k, 1.12 + 0.2 * k, 0.08, 0.4, 0, 0.15);

const gestes: Record<number, Geste> = {
  [G.REPOS]: p => { rouleau(p); lisse(p); buste(p, -0.03); tete(p, -0.04); },
  [G.EPOUSSETE]: (p, tg) => { rouleau(p); droite(p, 0.31, 0.99 + 0.07 * Math.sin(tg * 12), 0.12, 0.6, 0, 0.3); buste(p, 0.12); tete(p, 0.2); },
  // un œil fermé, le pouce au bout du bras : cette chaise-là dépasse
  [G.ALIGNE]: (p, tg) => { const s = Math.sin(tg * 1.7); rouleau(p); droite(p, 0.52, 1.42 + 0.03 * s, 0.04 + 0.14 * s, 0.4, -1.4); buste(p, 0.12, -0.12 * s); tete(p, 0.05, -0.1 * s, 0.24); },
  // l'index saute d'une chaise à l'autre
  [G.COMPTE_CHAISES]: (p, tg) => { const n = Math.floor(tg / 0.55), u = (tg / 0.55) % 1, a = -0.55 + 0.22 * (n % 6), l = Math.sin(u * Math.PI); rouleau(p); droite(p, 0.48, 1.16 + 0.09 * l, 0.12 - 0.35 * a, 0.4, 0, 0.25 * (1 - l)); buste(p, 0.04, 0.4 * a); tete(p, 0.1 - 0.08 * l, 0.5 * a); },
  // le carnet au creux du bras, le crayon qui court
  [G.NOTE]: (p, tg) => { gauche(p, 0.27, 1.16, -0.02, 0.6, 1.2); droite(p, 0.27, 1.22 + 0.008 * Math.sin(tg * 17), 0.05 - 0.02 * Math.sin(tg * 5.3), 0.8, 0, 0.35); buste(p, 0.05); tete(p, 0.24, 0.08); },
  // il tend, il attend ; le ticket tremble un peu d'impatience
  [G.RECLAME]: (p, tg) => { rouleau(p); sousLeNez(p, 1 + 0.08 * Math.sin(tg * 9) * (1 - sm(0, 1.2, (tg % 2.4)))); buste(p, 0.45); recul(p, 0.02); tete(p, -0.24, 0, 0.1); },
  // elle sort le bout du rouleau, le tend, et l'arrache : le buste recule d'un coup
  [G.DECHIRE]: (p, tg) => { const k = sm(0.35, 0.8, tg), t = sm(ARRACHE - 0.02, ARRACHE + 0.12, tg); gauche(p, 0.27 + 0.13 * k - 0.16 * t, 1.1 + 0.08 * k - 0.04 * t, 0.06, 0.5); if (tg < 0.35) droite(p, 0.3, 1.14, -0.02, 0.6); else sousLeNez(p, k); buste(p, 0.1 + 0.35 * k - 0.06 * t, -0.18 * t); recul(p, 0.02 * k); tete(p, 0.05 - 0.27 * k, 0.1 * t, 0.06 * t); },
  // l'autre : le ruban levé à bout de bras, qu'on voie bien ce qu'il a grandi
  [G.RUBAN]: (p, tg) => { const k = sm(0, 0.6, tg); gauche(p, 0.24 + 0.1 * k, 1.12 + 0.32 * k, 0.16, 0.6); sousLeNez(p, 1); buste(p, 0.42, 0.08); recul(p, 0.02); tete(p, -0.24, 0.12, -0.08); },
  // elle le laisse filer, le suit des yeux jusque dans le sable, relève le menton
  [G.RUBAN_TRAINE]: (p, tg) => { const k = sm(1.4, 2.2, tg); gauche(p, 0.34, 1.32, 0.2, 0.6); droite(p, 0.05, 1.0, 0.17, 1); buste(p, 0.1 - 0.16 * k); tete(p, 0.4 - 0.57 * k, 0.32 * (1 - k)); },
  // les francs, les sous : elle compte sur ses doigts, lève les yeux, recommence
  [G.CALCULE]: (p, tg) => { const u = (tg / 0.45) % 1, l = Math.sin(u * Math.PI), h = sm(2.2, 2.6, tg) * (1 - sm(3.3, 3.7, tg)); gauche(p, 0.27, 1.27, 0.03, 0.6, 1.3); droite(p, 0.3, 1.31 + 0.07 * l * (1 - h), 0.02 - 0.012 * (Math.floor(tg / 0.45) % 5), 0.8, 0, 0.5); buste(p, 0.04 - 0.1 * h); tete(p, 0.32 - 0.6 * h, 0.12 * h, 0.12); },
};

const JUPE = 0x4a2238, CUIR = 0x7a4322, PAPIER = 0xf6a6b8, TALON = 0xfff1e6;
export const chaisiere: Allure = {
  habit: { corps: 7, profil: 1, coiffure: 2, haut: [0.78, 0.74, 0.66], bas: [0.068, 0.016, 0.04], motif: 0 },
  gestes,
  objets(a) {
    const drape = pan(19, 8, OURLET_Y, 0);
    // une cloche à elle : le tour de hanches mesuré prend les mains pendantes et y ferait une corne
    a.vetement({ large: 19, haut: 8, os: OS_PAN, couleur: () => JUPE, coudre: (m, i, j, o, w) => {
      drape(m, i, j, o, w); const u = j / 7, an = (i / 18 - 0.5) * 2 * Math.PI, t = m.tranche(m.R[B.spine_01].y + 0.06), pli = 0.014 * (i % 2 ? 1 : -1) * u, r = rayonJupe(u) + pli;
      // la couture de derrière : ses deux bords suivent les deux jambes à parts égales, sinon la jupe s'ouvre au premier pas
      if (i === 0 || i === 18) { w[1] = w[3] = (w[1] + w[3]) / 2; w[2] = w[4] = (w[2] + w[4]) / 2; }
      o.set((t.avant + t.arriere) / 2 * (1 - u) + (r * 0.9 - 0.02 * (1 - u)) * Math.cos(an), o.y, -r * Math.sin(an)); } });
    // la taille haute, serrée
    a.vetement({ large: 13, haut: 2, os: [B.spine_01], couleur: () => 0x2a1220, coudre: (m, i, j, o, w) => { const y = m.R[B.spine_01].y + 0.075 - 0.075 * j, s = m.tranche(y), an = (i / 12) * Math.PI * 2; o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + 0.03) * Math.cos(an), y, -(s.cote + 0.024) * Math.sin(an)); w[0] = 1; } });
    // la bandoulière : de l'épaule gauche à la hanche droite, tout le tour
    a.vetement({ large: 17, haut: 2, os: [B.spine_03, B.spine_01, B.pelvis], couleur: () => 0x4e2912, coudre: (m, i, j, o, w) => {
      const an = (i / 16) * Math.PI * 2, u = 0.5 - 0.5 * Math.cos(an), haut = m.R[B.upperarm_l].y + 0.085, bas = m.R[B.pelvis].y - 0.02, y = haut + (bas - haut) * u, s = m.tranche(Math.min(y, m.R[B.upperarm_l].y - 0.02)), z = -0.085 + (0.085 + s.cote + 0.03) * u;
      o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + 0.028) * Math.sign(Math.sin(an)) * Math.abs(Math.sin(an)) ** 0.45, y + (0.5 - j) * 0.012, z + (j - 0.5) * 0.034); w[0] = 1 - sm(0.2, 0.6, u); w[1] = 1 - w[0] - sm(0.6, 0.95, u); w[2] = sm(0.6, 0.95, u); } });
    chapeauPaille(a, 0xe2c27c, 0xa3203c);
    const sac = a.objet(colored([[box(0.23, 0.19, 0.08, 0, -0.095), CUIR], [box(0.236, 0.1, 0.09, 0, -0.045), 0x94552d], [box(0.035, 0.035, 0.1, 0, -0.095), 0xe0b03a]]));
    fleurs(a, [0xf2647f, 0xffd9a0, 0xf2647f], 0xf4efe2);
    const roul = a.objet(colored([[new THREE.CylinderGeometry(0.052, 0.052, 0.05, 12).rotateX(Math.PI / 2), PAPIER], [new THREE.CylinderGeometry(0.017, 0.017, 0.054, 8).rotateX(Math.PI / 2), 0x6b4a30]]));
    // un ticket : le papier, le talon clair au bout, la somme en noir
    const papier = (): THREE.BufferGeometry => colored([[new THREE.PlaneGeometry(0.05, TICKET * 0.97), PAPIER], [new THREE.PlaneGeometry(0.05, 0.022).translate(0, -TICKET / 2 + 0.013, 0.0012), TALON], [new THREE.PlaneGeometry(0.026, 0.03).translate(0, 0.012, 0.0012), 0x6e1f38]]);
    const mailles = Array.from({ length: N_RUBAN }, () => a.objet(papier())), billet = a.objet(papier());
    const carnet = a.objet(colored([[box(0.1, 0.014, 0.14), 0x1c1a22], [box(0.092, 0.004, 0.132, 0, 0.009), 0xf5f0e2]])), crayon = a.objet(colored([[new THREE.CylinderGeometry(0.0055, 0.0055, 0.13, 5).translate(0, 0.03, 0), 0xe0a92e]]));
    const av = new THREE.Vector3(), cote = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), main = new THREE.Vector3(), dir = new THREE.Vector3(), P = new THREE.Vector3(), ou = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3(), M = new THREE.Matrix4();
    const chaine = new Float32Array((N_RUBAN + 1) * 3); let l = 0, tenu = 1;
    return (c, k, p, dt) => {
      const m = k.os(B.pelvis).elements, sol = groundAt(p.st.x, p.st.y) + 0.012; av.set(m[0], 0, m[2]).normalize(); cote.crossVectors(av, Y); k.place(B.pelvis, P);
      sac.poser(M.makeBasis(av, Y, cote).setPosition(P.x + cote.x * 0.275 + av.x * 0.03, P.y - 0.04, P.z + cote.z * 0.275 + av.z * 0.03));
      // le rouleau : dans sa main gauche ; à la ceinture quand elle écrit ou qu'elle compte sur ses doigts
      const libre = c.geste !== G.NOTE && c.geste !== G.CALCULE; tenu = Math.max(0, Math.min(1, tenu + (libre ? 1 : -1) * dt / 0.35)); const u = sm(0, 1, tenu);
      k.main(false, main, dir); ou.copy(P).addScaledVector(cote, -0.2).addScaledVector(av, 0.1).setY(P.y + 0.06).lerp(main, u);
      roul.poser(M.makeBasis(av, Y, cote).setPosition(ou));
      const voulu = longueur(c.n, c.geste), saut = Math.abs(chaine[0] - ou.x) + Math.abs(chaine[2] - ou.z) > 1.5; l += Math.max(-1.6 * dt, Math.min(1.6 * dt, voulu - l));
      const n = tomber(chaine, ou.x + av.x * 0.05, ou.y - 0.01, ou.z + av.z * 0.05, l, sol, dt, saut, P.x, P.z, true);
      for (let i = 0; i < n; i++) {
        const o = i * 3; T.set(chaine[o] - chaine[o + 3], chaine[o + 1] - chaine[o + 4], chaine[o + 2] - chaine[o + 5]); const d = T.length(); if (d < 0.004) continue;
        // à plat vers qui regarde quand il pend, à plat sur le sable quand il traîne
        T.divideScalar(d); Z.copy(Math.abs(T.y) > 0.6 ? av : Y); X.crossVectors(T, Z).normalize(); Z.crossVectors(X, T);
        M.makeBasis(X, T.multiplyScalar(d / TICKET), Z).setPosition((chaine[o] + chaine[o + 3]) / 2, (chaine[o + 1] + chaine[o + 4]) / 2, (chaine[o + 2] + chaine[o + 5]) / 2); mailles[i].poser(M);
      }
      if (ticketEnMain(c.geste, c.tg)) { k.main(true, main, dir); main.addScaledVector(dir, 0.035); billet.poser(M.makeBasis(X.copy(cote).negate(), Y, av).setPosition(main.x, main.y + 0.045, main.z)); }
      if (c.geste === G.NOTE && c.tg > 0.35) {
        k.main(false, main, dir); main.addScaledVector(Y, 0.035); Z.copy(Y).addScaledVector(av, -0.45).normalize(); X.crossVectors(Z, cote).normalize(); carnet.poser(M.makeBasis(X, Z, cote).setPosition(main));
        k.main(true, main, dir); T.copy(Y).addScaledVector(av, -0.5).normalize(); X.crossVectors(T, cote).normalize(); crayon.poser(M.makeBasis(X, T, cote).setPosition(main));
      }
    };
  },
  son(geste, volume) { if (geste === G.DECHIRE) bruitTicket(volume, ARRACHE); },
};
