// Le voiturier du palace (T860b) : haut-de-forme, long manteau à boutons dorés, gants blancs, sifflet au cou. Une dignité que chaque
// véhicule met à l'épreuve : la voiture de course n'a pas de portière, il apporte la sienne.
import * as THREE from 'three';
import { coupDeSifflet } from '../../audio';
import { box, colored, cyl } from '../../decor/outils';
import { G } from '@shared/comportements/caracteres/textes';
import { B } from '../squelette';
import { buste, droite, gauche, recul, tete, type Allure, type Geste, type Posture } from './allure';
import { manche, OS_PAN, pan, sm } from './coutures';
import { auDoigt, chapeauEnMain } from './voiturier-regles';

const dansLeDos = (p: Posture): void => gauche(p, -0.17, 1.02, -0.02, 0.7);
const jointes = (p: Posture): void => { droite(p, 0.24, 0.99, -0.03, 0.7); gauche(p, 0.22, 0.96, -0.03, 0.7); };
const droit: Geste = (p, _tg, t) => { jointes(p); buste(p, -0.05); tete(p, -0.1, 0.22 * Math.sin(t * 0.4)); };

const gestes: Record<number, Geste> = {
  // le bras droit tenu le long du manteau, même en marchant : lâché puis repris, il sauterait
  [G.REPOS]: p => { dansLeDos(p); droite(p, 0.06, 0.9, 0.27, 0.2); buste(p, -0.03); },
  [G.DROIT]: droit,
  // plié en deux, les deux mains sur un bord qu'il est seul à voir : il tire, il lisse
  [G.TAPIS]: (p, tg) => { const k = sm(0, 0.5, tg) * (1 - sm(2.4, 2.9, tg)), s = Math.sin(tg * 6); recul(p, 0.2 * k); droite(p, 0.3 + 0.2 * k, 1 - 0.58 * k, 0.2 + 0.07 * s, 0.3, 0, 0.3); gauche(p, 0.3 + 0.2 * k, 1 - 0.58 * k, 0.2 - 0.07 * s, 0.3, 0, 0.3); buste(p, 1.15 * k); tete(p, 0.1 * k); },
  // le sifflet aux lèvres, l'autre bras hèle
  [G.SIFFLET]: (p, tg) => { droite(p, 0.235, 1.53, 0.02, 0.75, 0, 0.3); gauche(p, 0.26, 1.84, 0.3 + 0.09 * Math.sin(tg * 9), 0.5); buste(p, -0.08); tete(p, -0.08); },
  [G.COURBETTE]: (p, tg) => { const k = sm(0, 0.5, tg) * (1 - sm(1.15, 1.6, tg)); dansLeDos(p); droite(p, 0.24 + 0.06 * k, 1.0 + 0.04 * k, -0.08 + 0.3 * (1 - k), 0.7); recul(p, 0.17 * k); buste(p, 0.95 * k); tete(p, 0.2 * k); },
  // la portière à sa droite, l'autre main montre le chemin
  [G.PORTIERE]: (p, tg) => { const k = sm(0.3, 0.8, tg); droite(p, 0.34, 1.08, 0.3, 0.4); gauche(p, 0.2 + 0.12 * k, 1.05, 0.2 + 0.4 * k, 0.2, 1.3 * k); recul(p, 0.05 * k); buste(p, 0.24 * k, 0, -0.06 * k); tete(p, -0.08, 0.35 * k); },
  [G.DEMI]: (p, tg) => { const k = sm(0, 0.35, tg) * (1 - sm(0.9, 1.4, tg)); jointes(p); recul(p, 0.06 * k); buste(p, 0.38 * k - 0.05 * (1 - k)); tete(p, 0.12 * k - 0.1 * (1 - k)); },
  // les deux doigts au bout du bras tendu, sur le guidon ; le nez pincé, le visage ailleurs
  [G.DEUX_DOIGTS]: (p, tg) => { const k = sm(0.1, 0.7, tg); recul(p, 0.1 * k); droite(p, 0.45 + 0.24 * k, 1.12, 0.14, 0.2, 0, 0.35); gauche(p, 0.24, 1.52, 0.1 * k, 0.8, 0, 0.3); buste(p, 0.2 * k, 0.3 * k); tete(p, -0.22 * k, 0.5 * k, -0.1 * k); },
  // il découvre les souliers, remonte jusqu'aux yeux
  [G.CHAUSSURES]: (p, tg) => { const k = sm(0, 0.35, tg) * (1 - 0.7 * sm(1, 1.4, tg)); dansLeDos(p); droite(p, 0.12, 1.0, 0.26, 0.9); buste(p, 0.32 * k); tete(p, 0.32 * k, 0, 0.14); },
  // un doigt sur la tôle, puis sous les yeux
  [G.DOIGT_GANT]: (p, tg) => { const k = sm(0.9, 1.35, tg), g = sm(0.25, 0.9, tg); dansLeDos(p); droite(p, 0.5 - 0.23 * k, 0.94 + 0.49 * k, 0.24 * (1 - g) * (1 - k) + 0.03, 0.3 + 0.4 * k, -0.6 * k, -0.2 * (1 - k)); buste(p, 0.42 * (1 - k) - 0.04 * k, 0.12 * (1 - k)); tete(p, 0.12 + 0.1 * k, 0, 0.16 * k); },
  // le mouchoir au bout de la main gauche essuie l'index droit
  [G.MOUCHOIR]: (p, tg) => { const s = Math.sin(tg * 13) * sm(0.4, 0.6, tg); droite(p, 0.27, 1.27, 0.03, 0.7, -0.4, 0); gauche(p, 0.3, 1.3 + 0.035 * s, 0.02, 0.8, 0, 0.4); buste(p, 0.04); tete(p, 0.14, 0, 0.1); },
  // le chapeau sur le cœur, comme à un enterrement
  [G.CHAPEAU]: (p, tg) => { const k = chapeauEnMain(G.CHAPEAU, tg), b = sm(0.9, 1.5, tg) * (1 - sm(2.9, 3.3, tg)); dansLeDos(p); droite(p, 0.17 + 0.08 * k, 1.68 - 0.44 * k, 0.17 - 0.2 * k, 0.8, 0, 0.3 * k); buste(p, 0.14 * b); tete(p, 0.5 * b); },
  // tiré à quatre épingles : les revers, puis le menton
  [G.RAIDE]: (p, tg) => { const k = sm(0, 0.25, tg) * (1 - sm(0.7, 1, tg)); droite(p, 0.21, 1.22 - 0.05 * k, 0.05, 0.8); gauche(p, 0.21, 1.22 - 0.05 * k, 0.05, 0.8); buste(p, -0.1); tete(p, -0.18); },
  [G.EPOUSSETE]: (p, tg) => { const s = Math.sin(tg * 12), b = sm(0.9, 1.2, tg); dansLeDos(p); droite(p, 0.22, 1.36 - 0.2 * b, -0.17 + 0.03 * s + 0.14 * b, 0.6, 0, 0.4 + 0.3 * s); tete(p, 0.28, 0.3 * (1 - b)); },
};

const DRAP = 0x5c1220, OR = 0xe0a92e, BLANC = 0xf6f4ee;
/** Haut-de-forme (origine : dessous du bord, au milieu ; tête du modèle h1). */
function chapeau(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [[cyl(0.118, 0.105, 0.2, 18, 0, 0.1), 0x131316], [cyl(0.109, 0.108, 0.036, 18, 0, 0.026), 0x7c1a2b], [cyl(0.166, 0.166, 0.012, 20, 0, 0.004), 0x131316]];
  for (const [g] of l) g.scale(1.16, 1, 0.96);
  return colored(l);
}
/** Gant, dans le repère du corps au repos (main du modèle h1) : paume, doigts, pouce et revers ; `s` : son côté (1 droite). */
function gant(s: number): THREE.BufferGeometry {
  const oeuf = (x: number, y: number, z: number, a: number, b: number, c: number, r: number, inc: number): [THREE.BufferGeometry, number] => { const g = new THREE.SphereGeometry(1, 9, 7); g.scale(a, b, c); g.rotateZ(r); g.rotateX(-inc * s); g.translate(x, y, z * s); return [g, BLANC]; };
  const revers = new THREE.CylinderGeometry(0.044, 0.036, 0.06, 10); revers.rotateX(-0.42 * s); revers.rotateZ(0.25); revers.translate(0.074, 1.055, 0.583 * s);
  return colored([oeuf(0.097, 0.985, 0.62, 0.053, 0.056, 0.031, 0.25, 0.35), oeuf(0.112, 0.932, 0.634, 0.054, 0.046, 0.026, 0.2, 0.05), oeuf(0.143, 0.975, 0.588, 0.018, 0.045, 0.019, 0.35, -0.3), [revers, BLANC]]);
}
/** Deux rangs de boutons dorés sur la poitrine du modèle h1 (repère du corps au repos). */
function boutons(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, number][] = [];
  for (const [y, x] of [[1.42, 0.103], [1.35, 0.124], [1.28, 0.136], [1.21, 0.143], [1.14, 0.148]]) for (const z of [-0.055, 0.055]) l.push([new THREE.SphereGeometry(0.0155, 7, 5).translate(x, y, z), OR]);
  return colored(l);
}
/** La portière qu'il apporte : tôle rouge, cadre de vitre, rétroviseur, poignée dorée (origine : la main, sur le cadre), entrouverte vers qui arrive. */
const portiere = (): THREE.BufferGeometry => colored(([[box(0.95, 0.42, 0.05, 0.36, -0.55), 0xd3202e], [box(0.75, 0.16, 0.05, 0.3, -0.83), 0xd3202e], [box(0.95, 0.06, 0.056, 0.36, -0.47), 0xf7c21a], [box(0.045, 0.34, 0.04, -0.09, -0.18), 0x1b1c1e], [box(0.55, 0.045, 0.04, 0.16, -0.01), 0x1b1c1e],
  [box(0.045, 0.5, 0.04).rotateZ(0.85).translate(0.6, -0.18, 0), 0x1b1c1e], [box(0.07, 0.11, 0.13, 0.72, -0.28, 0.08), 0xd3202e], [box(0.15, 0.035, 0.03, 0, -0.4, 0.04), OR], [box(0.15, 0.035, 0.03, 0, -0.4, -0.04), OR]] as [THREE.BufferGeometry, number][]).map(([g, c]) => [g.rotateY(0.65), c]));

export const voiturier: Allure = {
  habit: { corps: 0, profil: 1, coiffure: 1, haut: [0.105, 0.012, 0.022], bas: [0.012, 0.012, 0.015], motif: 0 },
  gestes,
  objets(a) {
    const hdf = a.objet(chapeau()), bou = a.objet(boutons()), gd = a.objet(gant(1)), gg = a.objet(gant(-1)), port = a.objet(portiere());
    const sif = a.objet(colored([[new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10).rotateX(Math.PI / 2), OR], [box(0.04, 0.011, 0.016, -0.022, 0.008), OR]]));
    const tache = a.objet(colored([[new THREE.SphereGeometry(0.017, 7, 5), 0x1d1a17]]));
    const mou = new THREE.PlaneGeometry(0.17, 0.2, 5, 5), pos = mou.getAttribute('position'); for (let i = 0; i < pos.count; i++) { const y = 0.1 - pos.getY(i); pos.setXYZ(i, pos.getX(i) * (0.25 + 3.6 * y), -y, 0.02 * Math.sin(pos.getX(i) * 60) * (0.3 + 4 * y)); } mou.computeVertexNormals();
    const linge = a.objet(colored([[mou, 0xffffff]]));
    const devant = pan(17, 8, 0.4, 0.045);
    a.vetement({ large: 17, haut: 8, os: OS_PAN, coudre: devant, couleur: (_i, j) => j === 7 ? 0x3d0c15 : DRAP });
    // le galon de la fermeture, tout le long du pan
    a.vetement({ large: 2, haut: 8, os: OS_PAN, couleur: () => OR, coudre: (m, i, j, o, w) => { devant(m, 8, j, o, w); o.x += 0.006; o.z = (i - 0.5) * 0.022; } });
    for (const cote of [true, false]) {
      a.vetement({ large: 9, haut: 10, os: cote ? [B.upperarm_r, B.lowerarm_r] : [B.upperarm_l, B.lowerarm_l], coudre: manche(9, 10, cote), couleur: (_i, j) => j >= 8 ? OR : DRAP });
      // l'épaulette, à plat sur l'épaule
      a.vetement({ large: 4, haut: 3, os: [B.spine_03, cote ? B.upperarm_r : B.upperarm_l], couleur: () => OR, coudre: (m, i, j, o, w) => { const E = m.R[cote ? B.upperarm_r : B.upperarm_l], u = i / 3; o.set(E.x + (j - 1) * 0.05, E.y + 0.092 - 0.03 * u * u - (j === 1 ? 0 : 0.014), E.z * (0.66 + 0.5 * u)); w[0] = 1 - 0.5 * u; w[1] = 0.5 * u; } });
    }
    a.vetement({ large: 13, haut: 2, os: [B.pelvis], couleur: () => 0x101012, coudre: (m, i, j, o, w) => { const y = m.R[B.spine_01].y + 0.045 - 0.05 * j, s = m.tranche(y), an = (i / 12) * Math.PI * 2; o.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + 0.034) * Math.cos(an), y, -(s.cote + 0.034) * Math.sin(an)); w[0] = 1; } });
    const main = new THREE.Vector3(), dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), BAS = new THREE.Vector3(0, -1, 0), av = new THREE.Vector3(), cote = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), qt = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), R = new THREE.Matrix4();
    const surTete = new THREE.Matrix4().makeRotationZ(0.1).setPosition(0.03, 1.735, 0);
    let en = 0;
    return (c, k, _p, dt) => {
      const m = k.os(B.pelvis).elements; av.set(m[0], 0, m[2]).normalize(); cote.crossVectors(av, Y);
      bou.poser(k.os(B.spine_03)); gd.poser(k.os(B.hand_r)); gg.poser(k.os(B.hand_l));
      // le chapeau passe de la tête à la main et retour, même si le geste est coupé
      const v = c.geste === G.CHAPEAU ? chapeauEnMain(c.geste, c.tg) : 0; en += Math.max(-4 * dt, Math.min(4 * dt, v - en));
      M.multiplyMatrices(k.os(B.head), surTete);
      if (en > 0.001) {
        k.main(true, main, dir); M.decompose(p, qt, un); un.set(1, 1, 1);
        // devant la poitrine, l'ouverture contre le drap
        main.addScaledVector(av, 0.05); p.lerp(main, en); R.makeBasis(cote, av, Y); q.setFromRotationMatrix(R); qt.slerp(q, en); M.compose(p, qt, un);
      }
      hdf.poser(M);
      // le sifflet : aux lèvres, sinon pendu sur la poitrine
      k.main(true, main, dir);
      if (c.geste === G.SIFFLET && c.tg > 0.25) { k.place(B.head, p).addScaledVector(av, 0.165).addScaledVector(Y, 0.045); R.makeBasis(av, Y, cote); sif.poser(R.setPosition(p)); }
      else { R.makeBasis(BAS, av, cote); k.place(B.spine_03, p).addScaledVector(av, 0.175); sif.poser(R.setPosition(p)); }
      if (c.geste === G.PORTIERE && c.tg > 0.3) { main.y -= 0.02; R.makeBasis(av, Y, cote); port.poser(R.setPosition(main).scale(p.setScalar(sm(0.3, 0.55, c.tg)))); }
      if (auDoigt(c.geste, c.tg)) { main.addScaledVector(dir, 0.085); tache.poser(M.makeTranslation(main.x, main.y, main.z)); }
      if (c.geste === G.MOUCHOIR && c.tg > 0.25) { k.main(false, main, dir); main.addScaledVector(av, 0.03); R.makeBasis(cote, Y, p.copy(av).negate()); linge.poser(R.setPosition(main)); }
    };
  },
  son(geste, volume) { if (geste === G.SIFFLET) coupDeSifflet(volume); },
};
