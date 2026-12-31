// T345 : le vrai monde du jeu (jeu/monde.ts, sans navigateur) donne leur caractère aux promeneurs.
import './faux-page';
import { expect, it } from 'vitest';
import { C_BAGARREUR, C_PEUREUX } from '@shared/npc';
import { VENDOR } from '@shared/camion';
import { epingle } from '@shared/comportements/caracteres/postes';

it('les promeneurs du jeu : un quart de peureux, un quart de bagarreurs', async () => {
  const { minds, PED_AMB } = await import('../src/jeu/monde');
  const n = (c: number) => minds.slice(0, PED_AMB).filter((m, i) => i !== VENDOR && m.pers.caractere === c).length;
  // T932 : le quart des passants ordinaires (le vendeur et les personnages à caractère gardent leur conduite)
  const quart = Math.round([...Array(PED_AMB).keys()].filter(i => i !== VENDOR && !epingle(i)).length / 4);
  expect(quart).toBeGreaterThanOrEqual(5); expect([n(C_PEUREUX), n(C_BAGARREUR)]).toEqual([quart, quart]);
});
