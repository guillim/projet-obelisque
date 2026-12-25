// T294 : la carrosserie du camion à crêpes (decor/camion-caisse.ts). Lue dans le maillage construit, sans navigateur : emprise et hauteur
// tenues, passe-plat et porte ouverts, place du vendeur et du premier client libres, deux niveaux de détail de même silhouette, et
// un changement de niveau à marge (aucun aller-retour au seuil).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildCrepes, NIVEAU, niveauLoin } from '../src/crepes';
import { CAISSE, caisseCamion } from '../src/decor/camion-caisse';
import { MAT } from '../src/ornements';
import type { People } from '../src/people';
import { COUNTER, makeCrepes, TRUCK as T, VENDOR_AREA } from '@shared/crepes';
import { groundAt, STATIC_Z } from '@shared/world';

// toile factice : l'atlas est dessiné sans navigateur
beforeAll(() => {
  const rien: unknown = new Proxy(() => rien, { get: (_o, k) => k === Symbol.toPrimitive ? () => 0 : rien, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => rien }) });
});

/** Triangles d'une plage, en repère de la simulation : sommets [x, y, z] et centre. */
function triangles(geo: THREE.BufferGeometry, debut: number, n: number) {
  const p = geo.getAttribute('position'), o: { s: number[][]; c: number[] }[] = [];
  for (let i = debut; i < debut + n; i += 3) {
    const s = [0, 1, 2].map(k => [p.getX(i + k), -p.getZ(i + k), p.getY(i + k)]);
    o.push({ s, c: [0, 1, 2].map(a => (s[0][a] + s[1][a] + s[2][a]) / 3) });
  }
  return o;
}
const boite = (ts: ReturnType<typeof triangles>) => { const b = new THREE.Box3(); for (const t of ts) for (const s of t.s) b.expandByPoint(new THREE.Vector3(s[0], s[1], s[2])); return b; };
/** Triangles de la carrosserie avant T294 (mesuré sur la base 734fcc5 par ce même comptage). */
const AVANT = 1880;
const RAYON = 0.42;

describe('camion à crêpes : carrosserie (T294)', () => {
  const c = caisseCamion(), proche = triangles(c.geo, 0, c.proche), loin = triangles(c.geo, c.proche, c.loin);

  it('coût : au plus 6 000 triangles de plus de près, moins de la moitié au loin', () => {
    expect(proche.length).toBeGreaterThan(AVANT);
    expect(proche.length).toBeLessThanOrEqual(AVANT + 6000);
    expect(loin.length).toBeLessThan(proche.length * 0.5);
    expect(c.geo.getAttribute('position').count).toBe(c.proche + c.loin);
  });

  it.each([['proche', proche], ['loin', loin]] as const)('niveau %s : emprise, hauteur, ouvertures et places libres', (_n, ts) => {
    for (const t of ts) for (const [x, y, z] of t.s) {
      // hauteur déclarée du camion (enseigne comprise), rien sous le sol
      expect(z).toBeLessThanOrEqual(STATIC_Z.truck); expect(z).toBeGreaterThanOrEqual(-1e-6);
      // en long : l'emprise, plus le marchepied et le battant de la porte arrière
      expect(y).toBeGreaterThanOrEqual(T.y0 - 0.02); expect(y).toBeLessThanOrEqual(T.y1 + 0.36);
      // en large : l'emprise à 3,5 cm près (lèvres des passages de roue, pare-chocs) ; au-delà, seulement les rétroviseurs, et à
      // l'ouest le plan de travail (30 cm) et l'auvent au-dessus des têtes
      if (x > T.x1 + 0.035) { expect(x).toBeLessThanOrEqual(T.x1 + 0.3); expect(z).toBeGreaterThan(1.45); expect(z).toBeLessThan(1.85); }
      if (x < T.x0 - 0.035) {
        expect(x).toBeGreaterThanOrEqual(T.x0 - 1.32);
        // le premier client (rayon de corps 42 cm) n'est dans rien : sous l'auvent, rien ne dépasse le plan de travail
        if (z < 1.7) expect(x).toBeGreaterThanOrEqual(COUNTER.x + RAYON);
      }
    }
    const dans = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
      ts.filter(t => t.c[0] > x0 && t.c[0] < x1 && t.c[1] > y0 && t.c[1] < y1 && t.c[2] > z0 && t.c[2] < z1).length;
    // passe-plat ouvert dans l'épaisseur de la paroi (au-dessus de ce qui est posé sur le plan de travail)
    expect(dans(T.x0 - 0.05, T.x0 + 0.14, CAISSE.hy0 + 0.1, CAISSE.hy1 - 0.1, 1.3, CAISSE.ht - 0.05)).toBe(0);
    // la même fenêtre, décalée sur la cabine, est pleine : le comptage voit bien la coque
    expect(dans(T.x0 - 0.05, T.x0 + 0.14, T.y0 + 0.6, T.cab, 1.3, CAISSE.ht - 0.05)).toBeGreaterThan(0);
    // porte arrière ouverte (shared/camion.ts : door0..door1), du plancher au linteau
    expect(dans(T.door0 + 0.05, T.door1 - 0.05, T.y1 - 0.2, T.y1 + 0.011, T.floor + 0.1, 2.3)).toBe(0);
    expect(dans(T.x0 + 0.03, T.door0 - 0.05, T.y1 - 0.2, T.y1 + 0.011, T.floor + 0.1, 2.3)).toBeGreaterThan(0);
    // le vendeur (VENDOR_AREA, rayon de corps) tient debout entre le comptoir et le meuble
    expect(dans(VENDOR_AREA[0] - RAYON + 0.1, VENDOR_AREA[1] + RAYON, VENDOR_AREA[2], VENDOR_AREA[3], T.floor + 0.05, 2.1)).toBe(0);
  });

  it('les deux niveaux ont la même silhouette et les mêmes lumières', () => {
    const a = boite(proche), b = boite(loin);
    // les rétroviseurs (20 cm de part et d'autre, niveau proche seul) mis à part
    expect(Math.abs(a.min.x - b.min.x)).toBeLessThan(0.02); expect(a.max.x - b.max.x).toBeLessThan(0.25); expect(a.max.x - b.max.x).toBeGreaterThanOrEqual(0);
    for (const k of ['y', 'z'] as const) { expect(Math.abs(a.min[k] - b.min[k])).toBeLessThan(0.03); expect(Math.abs(a.max[k] - b.max[k])).toBeLessThan(0.03); }
    // ampoules et intérieur éclairé (classe écran de vcMetal) aux deux niveaux : la nuit, rien ne s'éteint au changement
    const col = c.geo.getAttribute('color'), ecran = (d: number, n: number) => { let k = 0; for (let i = d; i < d + n; i++) if (col.getW(i) === MAT.ecran) k++; return k; };
    expect(ecran(0, c.proche)).toBeGreaterThan(300); expect(ecran(c.proche, c.loin)).toBeGreaterThan(150);
  });

  it('changement de niveau : une marge de 4 m, aucun aller-retour à 0,2 m des seuils', () => {
    expect(NIVEAU.loin - NIVEAU.pres).toBeGreaterThanOrEqual(3);
    const scene = new THREE.Scene(), vue = buildCrepes(scene), corps = scene.children[0] as THREE.Mesh, q = makeCrepes(36);
    const people = { hand: () => false, crepeCachee: () => 0 } as unknown as People, cam = new THREE.PerspectiveCamera();
    const g0 = groundAt(T.x, T.y), a = (d: number) => { cam.position.set(T.x - d, g0 + 1.4, -T.y); vue.update(0, cam, q, people, 0, 1, -1); return corps.geometry.drawRange.start; };
    const P = 0, L = c.proche;
    expect(corps.geometry.drawRange.count).toBe(c.proche);
    // en s'éloignant : proche jusqu'au seuil lointain, puis lointain
    const aller: number[] = []; for (let d = 30; d <= 40.001; d += 0.2) aller.push(a(d));
    expect(aller.filter((v, i) => i > 0 && v !== aller[i - 1]).length).toBe(1);
    expect(a(NIVEAU.loin + 0.2)).toBe(L); expect(corps.geometry.drawRange.count).toBe(c.loin);
    // autour du seuil lointain, une fois lointain : rien ne bouge
    for (const d of [NIVEAU.loin - 0.2, NIVEAU.loin + 0.2, NIVEAU.loin - 0.2, NIVEAU.pres + 0.2]) expect(a(d)).toBe(L);
    // en revenant : lointain jusqu'au seuil proche
    const retour: number[] = []; for (let d = 40; d >= 29.999; d -= 0.2) retour.push(a(d));
    expect(retour.filter((v, i) => i > 0 && v !== retour[i - 1]).length).toBe(1);
    expect(a(NIVEAU.pres - 0.2)).toBe(P); expect(corps.geometry.drawRange.count).toBe(c.proche);
    for (const d of [NIVEAU.pres + 0.2, NIVEAU.pres - 0.2, NIVEAU.pres + 0.2, NIVEAU.loin - 0.2]) expect(a(d)).toBe(P);
    // la règle seule : sans marge (seuils confondus) elle oscillerait ; ici l'état d'avant décide entre les deux seuils
    expect(niveauLoin(35, false)).toBe(false); expect(niveauLoin(35, true)).toBe(true);
  });
});
