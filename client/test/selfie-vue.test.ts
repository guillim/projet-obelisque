// B322 : la caméra de mon selfie, image par image : départ, retour, interruption, rien traversé.
import { describe, expect, it } from 'vitest';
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
