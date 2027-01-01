// T1399 : la caméra du match, sur un écran de 844 × 390 px : taille des joueurs, tribune d'en face, place du ballon, ni saut ni sortie du stade ;
// et l'aller-retour entre le doigt et la pelouse.
import './faux-page';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { creerMatch, passerEntree, pasMatch } from '@shared/match';
import { PAS, PHASE, TERRAIN } from '@shared/match-types';
import { P, VUE, cadrer, poserCamera, suivre, versEcran, versSol } from '../src/jeu/match-camera';

const W = 844, H = 390, D = TERRAIN.demil, cam = new THREE.PerspectiveCamera(30, W / H, 0.3, 600);
const voir = (x: number, y: number) => { cadrer(x, y); poserCamera(cam); };
const px = (x: number, y: number, z: number) => { versEcran(cam, x, y, z); return [(P.x + 1) * W / 2, (1 - P.y) * H / 2] as const; };
/** Hauteur à l'écran d'un joueur de 1,85 m. */
const taille = (x: number, y: number) => px(x, y, 0)[1] - px(x, y, 1.85)[1];
/** Le pied de la tribune d'en face (decor/parc.ts) : muret au bord de l'aire de jeu. */
const FACE = D + 7;

describe('la caméra du match', () => {
  it('ballon au milieu : des joueurs d\'au moins 38 px, la tribune d\'en face dans les 15 à 25 % du haut, le ballon un peu sous le milieu', () => {
    voir(0, 0); expect(taille(0, 0)).toBeGreaterThan(38);
    const pied = px(0, FACE, 0)[1] / H; expect(pied).toBeGreaterThan(0.15); expect(pied).toBeLessThan(0.25);
    const b = px(0, 0, 0)[1] / H; expect(b).toBeGreaterThan(0.5); expect(b).toBeLessThan(0.62);
  });
  it('où que soit le ballon : il reste dans l\'image, les joueurs lisibles, et la caméra devant le balcon de notre tribune', () => {
    for (let y = -D; y <= D; y += 2) {
      voir(0, y); expect(taille(0, y), `y ${y}`).toBeGreaterThan(33); const b = px(0, y, 0)[1] / H; expect(b).toBeGreaterThan(0.3); expect(b).toBeLessThan(0.75);
      // balcon : y = -53,9, de 11,4 à 12,5 m de haut (decor/parc.ts) ; ligne d'en face : on reste au-dessus de la pelouse
      expect(VUE.y).toBeGreaterThan(-53.5); expect(VUE.z).toBeGreaterThan(12);
    }
  });
  it('des poteaux de corner au but : le ballon arrêté se voit, avec ce qui l\'entoure', () => {
    const m = creerMatch(1); m.phase = PHASE.jeu;
    for (const x of [-TERRAIN.demiL, TERRAIN.demiL]) for (const y of [-D, 0, D]) { suivre(m, x, y, PAS, true); poserCamera(cam); const [a, b] = px(x, y, 0); expect(a / W).toBeGreaterThan(0.04); expect(a / W).toBeLessThan(0.96); expect(b / H).toBeGreaterThan(0.2); expect(b / H).toBeLessThan(0.85); }
  });
  it('tout un match : jamais d\'à-coup, à 60 comme à 120 images par seconde, et elle devance le PSG', () => {
    for (const pas of [1, 2]) {
      const m = creerMatch(7), j = { x: 1, y: 0 }; passerEntree(m); suivre(m, m.balle.x, m.balle.y, PAS, true);
      let x = VUE.x, y = VUE.y, vx = 0, vy = 0, vite = 0, brusque = 0, jeu = 0, dehors = 0;
      for (let i = 0; i < 60 * 120; i++) {
        pasMatch(m, j); const coupe = m.phase === PHASE.engagement && m.phaseT < 2 * PAS, b = m.balle;
        for (let k = 1; k <= pas; k++) {
          const a = k / pas, dt = PAS / pas; suivre(m, b.px + (b.x - b.px) * a, b.py + (b.y - b.py) * a, dt, coupe); const ux = (VUE.x - x) / dt, uy = (VUE.y - y) / dt;
          if (!coupe && i) { vite = Math.max(vite, Math.hypot(ux, uy)); brusque = Math.max(brusque, Math.hypot(ux - vx, uy - vy)); vx = ux; vy = uy; } else vx = vy = 0;
          x = VUE.x; y = VUE.y;
        }
        if (m.phase === PHASE.jeu && b.z < 2) { poserCamera(cam); const [e, f] = px(b.x, b.y, b.z); jeu++; if (e < 0 || e > W || f < 0 || f > H) dehors++; }
      }
      console.log(`caméra, ${60 * pas} images/s : au plus ${vite.toFixed(1)} m/s, ${brusque.toFixed(2)} m/s d'une image à l'autre ; ballon hors de l'image ${dehors} pas sur ${jeu}`);
      // le ballon reposé à une remise demande jusqu'à w² × dt × distance : 4,5² / 60 × 35 m = 12 m/s ; un suivi sans ressort en ferait des centaines
      expect(vite).toBeLessThan(60); expect(brusque).toBeLessThan(12); expect(jeu).toBeGreaterThan(3000); expect(dehors / jeu).toBeLessThan(0.01);
    }
    const m = creerMatch(1); m.phase = PHASE.jeu; m.balle.porteur = 9; for (let i = 0; i < 300; i++) suivre(m, 0, 0, PAS, i === 0); expect(VUE.x).toBeCloseTo(5, 1);
    m.balle.porteur = 15; for (let i = 0; i < 600; i++) suivre(m, 0, 0, PAS, false); expect(VUE.x).toBeCloseTo(-3, 1);
  });
  it('du sol à l\'écran et retour, au centimètre', () => {
    for (const [x, y] of [[0, 0], [30, 20], [-40, -25]]) { voir(x, y); versEcran(cam, x + 6, y - 4, 0); versSol(cam, P.x, P.y); expect(Math.hypot(P.x - x - 6, P.y - y + 4)).toBeLessThan(0.01); expect(P.ok).toBe(true); }
    // au-dessus de l'horizon : loin, mais dans la bonne direction
    voir(0, 0); versSol(cam, 0, 3); expect(P.ok).toBe(false); expect(P.y).toBeGreaterThan(20);
  });
});
