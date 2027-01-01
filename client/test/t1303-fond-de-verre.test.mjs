// T1303 : aux Champs-Élysées, le fond d'une vitrine est parfois une glace sans carte peinte. La vue de loin y cherchait une carte : pas de photo, ou une photo sur un quart de la baie.
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const appel = (code, args) => {
  const q = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, "tools/lieux/commun"); import numpy as np, simple_pres as S; print(json.dumps(${code}))`, JSON.stringify(args)], { cwd: DEPOT, encoding: 'utf8' });
  expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout);
};
const fonds = (...a) => appel('S.fonds_de_verre(*json.loads(sys.argv[1]))', a), cachees = (...a) => appel('(lambda q, b, g: S.cachees(np.array(q), b, g).tolist())(*json.loads(sys.argv[1]))', a);

it.skipIf(!python)('la vue de loin prend pour fond la glace qu\'aucune carte ne couvre, et ne touche pas une baie déjà entière', () => {
  const gauche = [0.2, 5.95, 0.3, 3.9, -0.75], droite = [7.45, 13.2, 0.3, 3.9, -0.75], pleine = [0.2, 5.95, 0.3, 3.9, -0.6];
  expect(fonds([], [gauche, gauche, droite])).toEqual([[...gauche.slice(0, 4), -0.6], [...droite.slice(0, 4), -0.6]]);
  expect(fonds([[0.2, 3.07, 0.3, 3.9, -0.6]], [gauche])).toEqual([pleine]);      // une carte sur la moitié : la baie entière, une seule fois
  expect(fonds([pleine], [gauche])).toEqual([pleine]);
  expect(fonds([pleine], [[0.2, 5.95, 0.3, 3.9, 0]])).toEqual([pleine]);      // la glace de la rue n'est pas un fond
  expect(fonds([pleine], [[6.05, 7.35, 0.3, 3.9, -0.28]])).toEqual([pleine, [6.05, 7.35, 0.3, 3.9, -0.29]]);      // une porte sans carte : sa photo, juste derrière son verre
}, 60000);

it.skipIf(!python)('le panneau sombre qui court derrière la boutique s\'en va si chaque glace a sa photo, et reste sinon', () => {
  const baie = [0.2, 5.95, 0.3, 3.9, -0.6], porte = [6.05, 7.35, 0.3, 3.9, -0.29], glaces = [[0.2, 5.95], [6.05, 7.35]];
  const panneau = [[0, -0.57, 0], [7.5, -0.56, 0], [7.5, -0.56, 2.96]], chassis = [[0.2, -0.05, 0.3], [0.3, -0.05, 0.3], [0.3, -0.05, 3.9]];
  expect(cachees([panneau, chassis], [baie, porte], glaces)).toEqual([true, false]);
  expect(cachees([panneau, chassis], [baie], glaces)).toEqual([false, false]);      // la porte n'a pas de photo : le panneau s'y voit encore
}, 60000);
