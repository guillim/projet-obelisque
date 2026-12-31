// T1249 : dans un lieu en relief la carte d'ombre du soleil suit le sol du joueur (sinon son ombre manque en haut de la Butte) ;
// ailleurs elle reste à 0. Le pas de hauteur vaut un texel vu du soleil : la grille de la carte ne glisse pas quand on monte.
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RELIEFS } from '@shared/relief';
import { fermerZone, groundAt, ouvrirZone } from '@shared/world';
import { boiteAire, zoneOuverte } from '@shared/zones';
import { OMBRE_DEMI } from '../src/soleil';
import { hautOmbre } from '../src/decor/ciel';

const NOM = 'pente-essai', N = 61, soleil = new THREE.Vector3(-0.48, 0.55, 0.68).normalize(), pas = 2 * OMBRE_DEMI / 1024 / Math.hypot(soleil.x, soleil.z);
/** Pente régulière de 30 m sur 60 m, vers x. */
const pente = () => ouvrirZone({ nom: NOM, pietons: true, aire: [boiteAire([330, 0, 30, 30])], solides: [], trottoirs: [],
  relief: { x0: 300, y0: -30, pas: 1, nx: N, ny: N, cap: 0, z: Array.from({ length: N * N }, (_, k) => 50 * (k % N)) } }, -2);
afterEach(() => { if (zoneOuverte(NOM)) fermerZone(NOM, -2); });

describe('carte d’ombre du soleil sur un relief', () => {
  it('à 0 sans relief, au sol du joueur dans le lieu, à 0 après', () => {
    expect(hautOmbre(350, 0, soleil)).toBe(0);
    pente(); expect(RELIEFS.length).toBe(1);
    for (let x = 301; x < 359; x += 0.37) expect(Math.abs(hautOmbre(x, 0, soleil) - groundAt(x, 0))).toBeLessThanOrEqual(pas / 2 + 1e-9);
    expect(hautOmbre(0, 0, soleil)).toBe(0);
    fermerZone(NOM, -2); expect(hautOmbre(350, 0, soleil)).toBe(0);
  });
  it('en montant, elle avance par texels entiers : jamais une fraction', () => {
    pente(); let pasVus = 0, avant = hautOmbre(301, 0, soleil);
    for (let x = 301; x < 359; x += 0.05) {
      const h = hautOmbre(x, 0, soleil), n = (h - avant) / pas;
      expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6); if (n) pasVus++; avant = h;
    }
    expect(pasVus).toBeGreaterThan(100);
  });
});
