// T345 : le vrai monde du jeu (jeu/monde.ts, sans navigateur) donne leur caractère aux promeneurs.
import './faux-page';
import { expect, it } from 'vitest';
import { C_BAGARREUR, C_PEUREUX } from '@shared/npc';
import { VENDOR } from '@shared/camion';

it('les promeneurs du jeu : un quart de peureux, un quart de bagarreurs', async () => {
  const { minds, PED_AMB } = await import('../src/jeu/monde');
  const n = (c: number) => minds.slice(0, PED_AMB).filter((m, i) => i !== VENDOR && m.pers.caractere === c).length;
  expect([n(C_PEUREUX), n(C_BAGARREUR)]).toEqual([9, 9]);
}, 60000);
