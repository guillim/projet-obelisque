// T286, point 1 — zones : les voitures garées paraissent et repartent sans saut.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const banc = vi.hoisted(() => ({ garees: undefined, fond: new Map() }));
vi.mock('../src/zones/zones', () => ({ rangsGarees: () => (banc.garees ? [banc.garees] : []), viesOuvertes: () => [] }));
vi.mock('../src/jeu/foule', () => ({ rendrePassants: () => {} }));
vi.mock('../src/jeu/monde', () => ({
  AI_N: 0, cars: [], parked: [], DT: 1 / 60, concertView: {}, crowd: {}, fleetColors: [],
  fleet: { set: () => {}, fond: (k, v) => banc.fond.set(k, v) },
}));
import * as THREE from 'three';
import { VUE } from '../src/zones/recul';
import { ENTREE_ETALE, ENTREE_PRES, ENTREE_S, imageVieZone, partEntree } from '../src/jeu/vie-zones';

const TOTAL = ENTREE_ETALE + ENTREE_S, DT = 1 / 60;

describe('voitures garées à l’ouverture (B607)', () => {
  // caméra en (0, 105) : la porte de la rue Royale ; une voiture proche, une moyenne, une lointaine
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 3, -105);
  const liste = [{ x: 0, y: 175, h: 0, model: 0, color: 0 }, { x: 0, y: 215, h: 0, model: 0, color: 0 }, { x: 0, y: 270, h: 0, model: 0, color: 0 }];
  const parts = () => [0, 1, 2].map(k => banc.fond.get(k) ?? 0);
  const images = (s, voir = () => {}) => { for (let i = 0; i < Math.ceil(s / DT); i++) { imageVieZone(cam, DT); voir(parts()); } };
  beforeEach(() => { banc.garees = undefined; VUE.autos = 0; images(TOTAL + 0.5); });

  test('aucun saut à l’ouverture, les lointaines d’abord, toutes entières à la fin', () => {
    banc.garees = liste;
    let avant = [0, 0, 0], saut = 0; const debut = [-1, -1, -1]; let n = 0;
    images(TOTAL + 0.1, p => { for (let k = 0; k < 3; k++) { saut = Math.max(saut, p[k] - avant[k]); if (debut[k] < 0 && p[k] > 0) debut[k] = n; } avant = p; n++; });
    expect(saut).toBeLessThan(1.6 * DT / ENTREE_S);
    expect(debut[2]).toBeLessThan(debut[1]); expect(debut[1]).toBeLessThan(debut[0]);
    expect(avant).toEqual([1, 1, 1]);
  });
  test('T702 : déjà vues de loin (`gareesVues`), elles sont entières dès l’image de l’échange, et repartent en fondu', () => {
    banc.garees = liste.map(g => ({ ...g, vue: true })); imageVieZone(cam, DT); expect(parts()).toEqual([1, 1, 1]);
    banc.garees = undefined; imageVieZone(cam, DT); expect(Math.min(...parts())).toBeGreaterThan(0.9);
  });
  test('une longue image à l’ouverture ne saute pas l’entrée', () => {
    banc.garees = liste; imageVieZone(cam, 0.8);
    expect(Math.max(...parts())).toBeLessThan(0.02);
  });
  test('à la fermeture elles repartent sans saut, les proches d’abord', () => {
    banc.garees = liste; images(TOTAL + 0.1); banc.garees = undefined;
    let avant = [1, 1, 1], saut = 0; const fin = [-1, -1, -1]; let n = 0;
    images(TOTAL + 0.1, p => { for (let k = 0; k < 3; k++) { saut = Math.max(saut, avant[k] - p[k]); if (fin[k] < 0 && p[k] === 0) fin[k] = n; } avant = p; n++; });
    expect(saut).toBeLessThan(1.6 * DT / ENTREE_S);
    expect(fin[0]).toBeLessThan(fin[1]); expect(fin[1]).toBeLessThan(fin[2]);
    expect(avant).toEqual([0, 0, 0]);
  });
  test('rouverte en cours de départ : la part reprend où elle en est', () => {
    banc.garees = liste; images(TOTAL + 0.1); banc.garees = undefined; images(1); const p = parts();
    banc.garees = liste; imageVieZone(cam, DT);
    parts().forEach((v, k) => expect(Math.abs(v - p[k])).toBeLessThan(2 * DT / ENTREE_S));
  });
  test('une voiture proche n’est jamais solide et invisible, et la proximité ne fait aucun saut', () => {
    expect(partEntree(ENTREE_PRES - 10, 0, true)).toBe(1);
    for (let d = 0; d < 80; d += 0.2) expect(Math.abs(partEntree(d + 0.2, 0, true) - partEntree(d, 0, true))).toBeLessThanOrEqual(0.021);
    // témoin : zone fermée, pas de rattrapage par la proximité
    expect(partEntree(5, 0, false)).toBe(0);
  });
});

