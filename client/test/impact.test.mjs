// T86 : `multi` ne suit que le code multijoueur (impact.mjs, MULTI).
import { expect, test } from 'vitest';
import { impact } from './impact.mjs';

const tire = f => impact([f], ['multi', 'punch']).etapes.has('multi');

test('multi : tiré par le code multijoueur et son script', () => {
  for (const f of ['server/src/server.ts', 'shared/proto.ts', 'client/src/net.ts', 'client/src/jeu/reseau.ts', 'client/test/multi.mjs']) expect(tire(f), f).toBe(true);
});

test('multi : pas par les combats, piétons, voitures, ballons, émotes, accueil, rendu ni fichier sans règle', () => {
  for (const f of ['shared/punch.ts', 'shared/peds.ts', 'shared/car.ts', 'shared/balloon.ts', 'shared/emote.ts', 'client/src/jeu/actions/coups.ts', 'client/src/jeu/accueil.ts',
    'client/src/scene.ts', 'shared/world.ts', 'client/test/avec-paquet.mjs', 'client/test/port.mjs']) expect(tire(f), f).toBe(false);
});
