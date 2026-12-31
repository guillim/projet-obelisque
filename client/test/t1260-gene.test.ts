// T1260 : ce qui empêche la caméra de s'approcher, avec les vrais modules et un monde réduit : voitures vraiment là, mur mesuré là où est le héros.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const m = vi.hoisted(() => ({ cars: [] as object[], ai: [] as object[], parked: [] as object[], garees: [] as object[], zone: undefined as unknown }));
vi.mock('../src/jeu/monde', () => ({ cars: m.cars, ai: m.ai, parked: m.parked }));
vi.mock('../src/zones/zones', () => ({ gareesOuvertes: () => m.garees, zoneIci: () => m.zone }));
import { voitureContre } from '../src/jeu/camera-voiture';
import { ecarterDuMur, reculCourt } from '../src/jeu/camera-mur';
import { sorties } from '../src/jeu/sorties';

const ici = { x: 10, y: 5, h: 0 };
beforeEach(() => { m.cars.length = m.ai.length = m.parked.length = m.garees.length = 0; sorties.clear(); m.zone = undefined; });

describe('T1260 : une voiture contre la caméra proche', () => {
  it('partagée, de la circulation, garée sur la place ou dans une rue', () => {
    expect(voitureContre(10, 5)).toBe(false);
    for (const [l, v] of [[m.cars, { s: ici }], [m.ai, { st: ici }], [m.parked, ici], [m.garees, { ...ici, cle: 'z1' }]] as const) { l.push(v); expect(voitureContre(10, 5)).toBe(true); expect(voitureContre(10, 8)).toBe(false); l.length = 0; }
  });
  it('une place que sa voiture a quittée ne gêne pas', () => {
    m.parked.push({ ...ici, vide: true }); expect(voitureContre(10, 5)).toBe(false);
    m.garees.push({ ...ici, cle: 'z1' }); expect(voitureContre(10, 5)).toBe(true);
    sorties.set('z1', {} as never); expect(voitureContre(10, 5)).toBe(false);
  });
});

describe('T1260 : un mur qui raccourcit le recul', () => {
  it('ne vaut que là où il a été mesuré : ni après un trajet en voiture, ni après un déplacement d\'un coup', () => {
    m.zone = { aire: [{ x: 50, y: 0, hw: 50, hh: 50 }], cat: { murs: [], x: -99, y: 0, nx: 1, ny: 0 } };
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    const image = (x: number, y: number) => { c.set(x - 2.6, 1.92, -y); v.set(x + 2, 1.07, -y); ecarterDuMur(c, v, x, y, 1, 0, 1 / 60, 1.07, 2.6); };
    image(2, 0); expect(reculCourt(2, 0)).toBe(true); expect(reculCourt(2.1, 0)).toBe(true);
    expect(reculCourt(40, 0)).toBe(false); expect(reculCourt(2, 20)).toBe(false);
    // témoin : au large, rien
    image(40, 0); expect(reculCourt(40, 0)).toBe(false);
  });
});
