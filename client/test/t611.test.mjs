// T611 : des lieux jusqu'à x = -2 300 m (Champs-Élysées à l'Étoile). Le serveur est construit avec le vrai catalogue plus un lieu
// d'essai à cet endroit, qu'aucun lieu en jeu n'atteint encore : la position et le geste d'un joueur y sont relayés tels quels. Plus de 32 lieux au catalogue : t710-rangs.test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fixesPres, fermerZone, ouvrirZone, STATICS } from '@shared/world';
import { AIRES, BORNE_M } from '@shared/zones';
import { AUCUN, lireGrimpe, makeGrimpe } from '@shared/escalade';
import { banc, jusqua } from './lien-outils.mjs';

const X = -2299, LIEUX = path.resolve(import.meta.dirname, '../../shared/lieux/index.ts');
const ESSAI = `{ nom: 'essai-loin', version: 1, octetsMax: 1, fermeture: 'lisses', porte: 0, proto: 1, x: -1890, y: 0, nx: -1, ny: 0, aire: [[-2095, 0, 205, 70]], remplace: [], carte: { noms: [] } }`;
const catalogue = {
  name: 'lieu-d-essai',
  // ajouté au bout : les rangs des vrais lieux ne bougent pas
  setup(b) { b.onLoad({ filter: /shared[\\/]lieux[\\/]index\.ts$/ }, () => ({ contents: `${fs.readFileSync(LIEUX, 'utf8').replace('export const LIEUX', 'const VRAIS')}\nexport const LIEUX: ZoneCat[] = [...VRAIS, ${ESSAI}];\n`, loader: 'ts', resolveDir: path.dirname(LIEUX) })); },
};
const geste = { t: 'grimpe', mv: 1, d: 0.6, h: 1, z: 0, x: X, y: 3, dx: -1, dy: 0 };

describe('T611 : jusqu’à l’Étoile', () => {
  const b = banc('t611');
  beforeAll(() => b.construire([catalogue]), 60_000);
  afterAll(() => b.ranger());

  it('le serveur relaie la position et le geste à x = -2 299', async () => {
    const s = await b.serveur(), A = await b.phone(s), B = await b.phone(s), id = A.a('welcome').id;
    // cinq fois : un saut n'est accepté que s'il persiste
    for (let k = 0; k < 5; k++) A.send({ t: 'st', m: 0, x: X, y: 3, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 });
    await A.vu();
    const vu = () => B.l.findLast(o => o.t === 's')?.p.find(r => r[0] === id);
    await jusqua(() => vu()?.[2] !== undefined && vu()[2] < -1000);
    expect(vu().slice(2, 4)).toEqual([X, 3]);
    A.send(geste);
    await jusqua(() => B.a('grimpe'), 5000);
    expect(B.a('grimpe')).toMatchObject({ from: id, x: X, y: 3 });
  });

  it('une page relit le geste jusqu’à la borne, pas au-delà', () => {
    const g = makeGrimpe();
    expect(lireGrimpe(g, geste)).toBe(true);
    expect([g.ex, g.ey]).toEqual([X, 3]);
    expect(lireGrimpe(g, { ...geste, x: -BORNE_M - 1 })).toBe(false);
    expect(g.mv).not.toBe(AUCUN);
  });

  it('la grille des marcheurs suit jusque-là', () => {
    ouvrirZone({ nom: 'essai-loin', aire: [{ kind: 'box', x: -2095, y: 0, hw: 205, hh: 70, tag: 'zone-aire' }], solides: [{ kind: 'circle', x: X, y: 3, r: 0.5, tag: 'zone-banc' }], trottoirs: [] }, -2);
    try {
      expect(AIRES.length).toBe(1);
      expect((fixesPres(X, 3) ?? []).map(i => STATICS[i].tag)).toContain('zone-banc');
    } finally { fermerZone('essai-loin'); }
  });
});
