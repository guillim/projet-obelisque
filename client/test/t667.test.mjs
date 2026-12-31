// T667 : la rue d'Amsterdam et la place de Clichy (y jusqu'à 2 075 m). Le serveur est construit avec le catalogue du jeu plus les
// lieux encore `horsJeu` : position et geste d'un joueur sur la place de Clichy sont relayés tels quels, et le niveau annoncé les ouvre.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Lieux from '@shared/lieux';
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { boiteAire, dansZone } from '@shared/zones';
import { banc, jusqua } from './lien-outils.mjs';

const X = -427, Y = 2050, INDEX = path.resolve(import.meta.dirname, '../../shared/lieux/index.ts');
const NOUVEAUX = ['amsterdam', 'clichy'], HORS_JEU = Lieux.HORS_JEU ?? [], lieux = [...Lieux.LIEUX, ...HORS_JEU].filter(z => NOUVEAUX.includes(z.nom));
// ajoutés au bout : les rangs des lieux en jeu ne bougent pas, et un lieu entré en jeu n'est pas compté deux fois
const catalogue = {
  name: 'lieux-hors-jeu',
  setup(b) { b.onLoad({ filter: /shared[\\/]lieux[\\/]index\.ts$/ }, () => ({ contents: `${fs.readFileSync(INDEX, 'utf8').replace('export const LIEUX', 'const VRAIS')}\nexport const LIEUX: ZoneCat[] = [...VRAIS${HORS_JEU.length ? ', ...HORS_JEU' : ''}];\n`, loader: 'ts', resolveDir: path.dirname(INDEX) })); },
};

describe('T667 : jusqu’à la place de Clichy', () => {
  const b = banc('t667');
  beforeAll(() => b.construire([catalogue]), 60_000);
  afterAll(() => b.ranger());

  it('le serveur relaie la position et le geste, et annonce un niveau qui ouvre les deux lieux', async () => {
    const clichy = lieux.find(z => z.nom === 'clichy');
    expect(dansZone(X, Y, 0, clichy.aire.map(boiteAire))).toBe(true);
    const s = await b.serveur(), A = await b.phone(s), B = await b.phone(s), id = A.a('welcome').id;
    expect(lieux.length).toBe(2);
    // cinq fois : un saut n'est accepté que s'il persiste
    for (let k = 0; k < 5; k++) A.send({ t: 'st', m: 0, x: X, y: Y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 });
    await A.vu();
    const vu = () => B.l.findLast(o => o.t === 's')?.p.find(r => r[0] === id);
    await jusqua(() => vu()?.[2] !== undefined && vu()[2] < -100);
    expect(vu().slice(2, 4)).toEqual([X, Y]);
    A.send({ t: 'grimpe', mv: 1, d: 0.6, h: 1, z: 0, x: X, y: Y, dx: -1, dy: 0 });
    await jusqua(() => B.a('grimpe'), 5000);
    expect(B.a('grimpe')).toMatchObject({ from: id, x: X, y: Y });
    for (const z of lieux) expect(niveauZones(A.a('welcome'))).toBeGreaterThanOrEqual(z.proto);
  });

  it('un serveur d’avant (niveaux 8 à 11) garde les deux lieux fermés', () => {
    expect(lieux.length).toBe(2);
    // 11 ouvre les Champs-Élysées jusqu'à l'Étoile (T695), pas la rue d'Amsterdam
    for (const z of lieux) { expect(niveauZones({ t: 'welcome', z: 11 })).toBeLessThan(z.proto); expect(z.proto).toBeLessThanOrEqual(ZONES_PROTO); }
  });
});
