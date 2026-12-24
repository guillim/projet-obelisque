// B322 : la caméra de mon selfie, image par image : départ, retour, interruption, rien traversé.
import { describe, expect, it } from 'vitest';
import { STATICS, staticGap, makeProps } from '@shared/world';
import { creerVueSelfie, ALLER, COUPE, RECUL, RETOUR, FIN_VUE, type Lieu, type Moi } from '../src/jeu/selfie-vue';

const libreur: Lieu = { libre: () => true, voit: () => true };
const H = 1.75;
// moi en (0, -20), dos à l'obélisque (cap -90°) ; vue de jeu 6 m derrière, côté obélisque, à 2,9 m
function scene(lieu: Lieu = libreur, h = -Math.PI / 2) {
  const v = creerVueSelfie(lieu), moi: Moi = { geste: 1000, t: 0, coupe: false, x: 0, y: -20, h, sol: 0, taille: H };
  const base = () => ({ x: -Math.cos(h) * 6, y: 2.9, z: -(moi.y - Math.sin(h) * 6) });
  const image = (dt: number) => {
    const cam = base(), vise = { x: Math.cos(h) * 2, y: 1.5, z: -(moi.y + Math.sin(h) * 2) };
    const k = v.image(moi, cam, vise, dt); return { k, cam, vise };
  };
  return { v, moi, image, base };
}
const ecart = (a: { x: number; y: number; z: number }, b: typeof a) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('B322 : caméra du selfie', () => {
  for (const hz of [60, 120]) it(`aller puis retour à ${hz} Hz : devant le visage, obélisque derrière, sans saut`, () => {
    const { moi, image, base } = scene(), dt = 1 / hz;
    let avant = base(), pas = 0, plein = null as ReturnType<typeof image> | null;
    for (let t = 0; t < 3.5; t += dt) {
      moi.t = t; if (t >= 2.75) moi.geste = -1;
      const r = image(dt); pas = Math.max(pas, ecart(r.cam, avant)); avant = r.cam;
      // le recul ne descend jamais sous celui de la vue devant : la caméra tourne autour de moi, pas à travers
      expect(Math.hypot(r.cam.x - moi.x, -r.cam.z - moi.y)).toBeGreaterThan(RECUL - 0.01);
      if (Math.abs(t - (ALLER + FIN_VUE) / 2) < dt) plein = r;
    }
    expect(plein!.k).toBe(1);
    // devant moi (vers le sud), à RECUL, tournée vers le nord : l'obélisque est derrière ma tête
    expect(-plein!.cam.z).toBeLessThan(moi.y - RECUL * 0.8); expect(plein!.vise.z).toBeCloseTo(20, 6); expect(plein!.vise.y).toBeCloseTo(H - 0.18, 6);
    expect(ecart(avant, base())).toBe(0);
    // plus grand pas par image : celui d'un demi-tour de 6 m à 2 m en ALLER ou RETOUR, en douceur
    expect(pas).toBeLessThan(1.5 * 14.5 / RETOUR * dt); expect(pas).toBeGreaterThan(0);
  });
  it('interrompu à l\'aller comme à la tenue : retour en COUPE s au plus, sans saut, et plus de reprise', () => {
    for (const quand of [0.4, 1.5]) {
      const { moi, image, base } = scene(), dt = 1 / 120;
      let avant = base();
      for (let t = 0; t < quand; t += dt) { moi.t = t; avant = image(dt).cam; }
      moi.coupe = true; let n = 0, pas = 0;
      for (; n < 200; n++) { moi.t += dt; const r = image(dt); pas = Math.max(pas, ecart(r.cam, avant)); avant = r.cam; if (!r.k) break; }
      expect((n + 1) * dt).toBeLessThanOrEqual(COUPE + 2 * dt); expect(pas).toBeLessThan(1.5 * 14.5 / COUPE * dt);
      moi.coupe = false; for (let k = 0; k < 60; k++) { moi.t += dt; expect(image(dt).k).toBe(0); }
    }
  });
  it('sans chemin libre elle ne bouge pas (témoin : libre, elle bouge)', () => {
    const mur: Lieu = { libre: (_x, y) => y > -20.5, voit: () => true };
    const a = scene(mur), b = scene();
    for (let t = 0; t < 1.5; t += 1 / 60) { a.moi.t = b.moi.t = t; const r = a.image(1 / 60); b.image(1 / 60); expect(ecart(r.cam, a.base())).toBe(0); }
    expect(b.image(1 / 60).k).toBe(1);
  });
  it('un mur d\'un côté : elle tourne de l\'autre, jamais dedans', () => {
    for (const cote of [1, -1]) {
      const libre = (x: number) => x * cote < 1.2, a = scene({ libre, voit: () => true }); let k = 0;
      for (let t = 0; t < 1.5; t += 1 / 120) { a.moi.t = t; const r = a.image(1 / 120); expect(libre(r.cam.x)).toBe(true); k = r.k; }
      expect(k).toBe(1);
    }
  });
  it('quelqu\'un vient à sa place : vue de jeu à l\'image même', () => {
    let la = false; const { moi, image, base } = scene({ libre: () => !la, voit: () => true });
    for (let t = 0; t < 1.5; t += 1 / 60) { moi.t = t; image(1 / 60); }
    la = true; const r = image(1 / 60); expect(r.k).toBe(0); expect(ecart(r.cam, base())).toBe(0);
  });
  it('relancé avant le retour (tenue, puis pendant le retour) : la vue repart devant, sans saut', () => {
    for (const quand of [1.2, ALLER + FIN_VUE]) {
      const { moi, image, base } = scene(), dt = 1 / 120;
      let avant = base(), pas = 0, k = 0;
      for (let t = 0; t < quand; t += dt) { moi.t = t; avant = image(dt).cam; }
      moi.geste = 2000;
      for (let t = 0; t < 1.2; t += dt) { moi.t = t; const r = image(dt); k = r.k; pas = Math.max(pas, ecart(r.cam, avant)); avant = r.cam; }
      expect(k).toBe(1); expect(pas).toBeLessThan(1.5 * 14.5 / RETOUR * dt);
    }
  });
});

// B407
describe('B407 : la vue n’est pas abandonnée en route', () => {
  // lampadaire au bord de la place, derrière la fontaine sud : le seul obstacle qui compte à la fin du chemin
  it('un chemin accepté au départ est suivi jusqu’au bout (lampadaire à (0,4 ; −76,75), au travers du regard vers le visage)', () => {
    // trois lampadaires (rayon 0,3) et la fontaine sud (7,66), comme sur la place
    const lampes = [[-6.93, -76.54, 0.3], [0.26, -78.45, 0.3], [7.92, -76.45, 0.3], [0.4, -64.25, 7.66]], x = 0.4, y = -76.75, h = -Math.PI / 2;
    const loin = (a: number, b: number) => lampes.every(([lx, ly, r]) => Math.hypot(a - lx, b - ly) - r >= 0.25);
    const voit = (cx: number, cy: number) => { const L = Math.hypot(x - cx, y - cy); for (let u = 0; u < L - 0.5; u += 0.25) { const px = cx + (x - cx) * u / L, py = cy + (y - cy) * u / L; if (lampes.some(([lx, ly, r]) => Math.hypot(px - lx, py - ly) - r < 0.1)) return false; } return true; };
    const v = creerVueSelfie({ libre: loin, voit }), moi: Moi = { geste: 1, t: 0, coupe: false, x, y, h, sol: 0, taille: H };
    let haut = 0, coupes = 0;
    for (let t = 0; t < FIN_VUE; t += 1 / 60) {
      moi.t = t; const cam = { x: x - Math.cos(h) * 6, y: 2.9, z: -(y - Math.sin(h) * 6) }, k = v.image(moi, cam, { x, y: 1.5, z: -y }, 1 / 60);
      if (k === 0 && haut > 0) coupes++; haut = Math.max(haut, k);
    }
    expect(coupes).toBe(0); expect(haut).toBe(1);
  });
  // le chemin ne se vérifie pas qu’aux images jouées : un poteau mince entre deux essais serait manqué (places trouvées par balayage)
  it('sur la place, aux endroits où un poteau mince passait entre deux essais, la vue tient jusqu’au bout', () => {
    const props = makeProps();
    const pres = (x: number, y: number) => Math.min(...STATICS.map(o => staticGap(o, x, y)), ...props.map(p => Math.hypot(p.x - x, p.y - y) - p.r));
    for (const [x, y, q] of [[-23.2, -12.3, 5], [-19, 50.6, 7], [-8.5, 35.8, 0]]) {
      const h = -Math.PI + q * Math.PI / 4;
      const voit = (cx: number, cy: number) => { const L = Math.hypot(x - cx, y - cy); for (let k = 0, n = Math.ceil(L / 0.25); k < n; k++) { const u = k / n * L; if (u > L - 0.5) break; if (pres(cx + (x - cx) * u / L, cy + (y - cy) * u / L) < 0.1) return false; } return true; };
      const v = creerVueSelfie({ libre: (a, b) => pres(a, b) >= 0.25, voit }), moi: Moi = { geste: 1, t: 0, coupe: false, x, y, h, sol: 0, taille: H };
      let haut = 0, coupes = 0;
      for (let t = 0; t < FIN_VUE; t += 1 / 60) {
        moi.t = t; const k = v.image(moi, { x: x - Math.cos(h) * 6, y: 2.9, z: -(y - Math.sin(h) * 6) }, { x, y: 1.5, z: -y }, 1 / 60);
        if (k === 0 && haut > 0) coupes++; haut = Math.max(haut, k);
      }
      expect(haut, `${x} ${y}`).toBeGreaterThan(0); expect(coupes, `${x} ${y}`).toBe(0);
    }
  });
  // la part du chemin où le visage doit être en vue (VISAGE) : la caméra va de 6 m à 2 m, 2,2 m en est les 95 %
  it('visage caché entre 2,05 et 2,15 m : jamais montré ainsi ; caché entre 2,25 et 2,4 m, trop tôt pour compter : même vue que sans rien', () => {
    const joue = (r0: number, r1: number) => {
      const dist = (x: number, y: number) => Math.hypot(x, y + 20), { moi, image } = scene({ libre: () => true, voit: (x, y) => !(dist(x, y) > r0 && dist(x, y) < r1) });
      const r: number[] = []; for (let t = 0; t < FIN_VUE; t += 1 / 120) { moi.t = t; const { cam } = image(1 / 120); r.push(dist(cam.x, -cam.z)); }
      return r;
    };
    const temoin = joue(0, 0), dans = (r: number[]) => r.filter(d => d > 2.05 && d < 2.15).length;
    expect(dans(temoin)).toBeGreaterThan(2);
    const cache = joue(2.05, 2.15); expect(dans(cache)).toBe(0); expect(cache[cache.length - 1]).toBeCloseTo(RECUL, 9);
    expect(joue(2.25, 2.4)).toEqual(temoin);
  });
  // après un saut, par le court chemin seulement (la ligne « if (sens !== court) continue; »)
  it('après un saut, la caméra ne prend jamais le long chemin, deux fois plus rapide', () => {
    // moi en (0, −20), cap vers le sud ; la vue de jeu, tournée au pouce, est à l'ouest-nord-ouest (angle 2,6 autour de moi) : le
    // court chemin vers l'avant passe par l'ouest, le long par le nord et l'est. Bouché au départ, et à l'ouest jusque tard ;
    // à l'est ce serait libre presque tout de suite
    const libre = (px: number, py: number) => { const g = Math.atan2(py + 20, px), r = Math.hypot(px, py + 20); return r < 1 || !(g > 1.5 || g < -1.9); };
    const v = creerVueSelfie({ libre, voit: () => true }), moi: Moi = { geste: 1, t: 0, coupe: false, x: 0, y: -20, h: -Math.PI / 2, sol: 0, taille: H };
    let k = 0, est = 0, sauts = 0, avant: { x: number; y: number; z: number } | null = null;
    for (let t = 0; t < FIN_VUE; t += 1 / 120) {
      moi.t = t; const cam = { x: 6 * Math.cos(2.6), y: 2.9, z: -(-20 + 6 * Math.sin(2.6)) }; k = v.image(moi, cam, { x: 0, y: 1.5, z: 20 }, 1 / 120);
      const g = Math.atan2(-cam.z + 20, cam.x); if (k > 0 && g > -0.8 && g < 1.55) est++;
      if (avant && ecart(cam, avant) > 1) sauts++; avant = cam;
    }
    expect(k).toBe(1); expect(sauts).toBeLessThanOrEqual(1); expect(est).toBe(0);
  });
});
