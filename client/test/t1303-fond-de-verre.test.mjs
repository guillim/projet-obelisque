// T1303 : aux Champs-Élysées, le fond d'une vitrine est parfois une glace sans carte peinte. La vue de loin y cherchait une carte : pas de photo, ou une photo sur un quart de la baie.
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const fonds = (baies, glaces) => {
  const q = spawnSync('python3', ['-c', 'import sys, json; sys.path.insert(0, "tools/lieux/commun"); import simple_pres as S; print(json.dumps(S.fonds_de_verre(*json.loads(sys.argv[1]))))', JSON.stringify([baies, glaces])], { cwd: DEPOT, encoding: 'utf8' });
  expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout);
};

it.skipIf(!python)('la vue de loin prend pour fond la glace qu\'aucune carte ne couvre, et ne touche pas une baie déjà entière', () => {
  const gauche = [0.2, 5.95, 0.3, 3.9, -0.75], droite = [7.45, 13.2, 0.3, 3.9, -0.75], pleine = [0.2, 5.95, 0.3, 3.9, -0.6];
  expect(fonds([], [gauche, gauche, droite])).toEqual([[...gauche.slice(0, 4), -0.6], [...droite.slice(0, 4), -0.6]]);
  expect(fonds([[0.2, 3.07, 0.3, 3.9, -0.6]], [gauche])).toEqual([pleine]);      // une carte sur la moitié : la baie entière, une seule fois
  expect(fonds([pleine], [gauche])).toEqual([pleine]);
  expect(fonds([pleine], [[6.05, 7.35, 0.1, 3.9, -0.28], [0.2, 5.95, 0.3, 3.9, 0]])).toEqual([pleine]);      // la porte et la glace de la rue ne sont pas des fonds
}, 60000);
