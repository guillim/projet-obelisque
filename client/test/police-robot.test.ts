// T1247 : 200 parties par robot sur le vrai terrain de la butte (spécification §8).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { voieLibre } from '@shared/comportements/police';
import { BUTTE_POLICE, PIED_BUTTE, PORTILLON } from '@shared/comportements/police-butte';
import { versLieu } from '@shared/bosses';
import type { Police } from '@shared/comportements/police';
import { jouer, ouvrirButte, type Robot } from './police-banc';

const N = 200;
let fermer = () => {};
beforeAll(async () => { fermer = await ouvrirButte(); });
afterAll(() => fermer());

function serie(robot: Robot) {
  let pris = 0, gagne = 0;
  for (let g = 1; g <= N; g++) { const q = jouer(g * 2654435761, robot); if (q.pris) pris++; if (q.gagne) gagne++; }
  console.log(`${JSON.stringify(robot)} : pris ${pris}, passés ${gagne} sur ${N}`);
  return { pris, gagne };
}

describe('T1247 : les robots contre les policiers de la Butte', () => {
  it('chaque ronde tient sur une voie ouverte, sans mur au milieu ; le pied et le portillon sont libres', () => {
    for (const [i, r] of BUTTE_POLICE.rondes.entries()) expect(voieLibre(r.ax, r.ay, r.bx, r.by), `ronde ${i}`).toBe(true);
    for (const q of [PIED_BUTTE, PORTILLON]) expect(voieLibre(q.x, q.y, q.x + 0.1, q.y)).toBe(true);
  });
  it('qui court tout droit par le centre est pris au moins 7 fois sur 10', () => {
    for (const vitesse of [6.2, 7.8]) expect(serie({ chemin: 'centre', vitesse, cache: false, esquive: false }).pris).toBeGreaterThanOrEqual(0.7 * N);
  });
  it('qui se cache et esquive passe au moins 7 fois sur 10', () => {
    expect(serie({ chemin: 'foyatier', vitesse: 7.8, cache: true, esquive: true }).gagne).toBeGreaterThanOrEqual(0.7 * N);
  });
  it('aucune ronde ni poursuite n\'entre dans la piste de ski', () => {
    const q = { x: 0, y: 0 }; let dedans = 0, chasses = 0;
    // la piste et son talus : 6,6 m de part et d'autre de u 10, de v -21,5 à 144,5
    const voir = (p: Police) => {
      for (let k = 0; k < p.effectif; k++) { const a = p.agents[k]; versLieu(a.corps.x, a.corps.y, q); if (Math.abs(q.x - 10) < 6.6 && q.y > -21.5 && q.y < 144.5) dedans++; if (a.etat === 'poursuite') chasses++; }
    };
    for (let g = 1; g <= N; g++) jouer(g * 2654435761, { chemin: 'centre', vitesse: 7.8, cache: true, esquive: true }, voir);
    expect(chasses).toBeGreaterThan(0);
    expect(dedans).toBe(0);
  });
});
