// T505 : la grande roue et le grand huit qui restent à l'horizon du Louvre quand le jardin n'est plus dessiné (`foire()`, tools/lieux/commun/
// vue_lointaine.py) suivent ceux du jeu. Après un changement de la foire : MAJ=1 npx vitest run test/t505-foire-loin.test.mjs, puis reconstruire `carrousel`.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { piedsVoie, ROUE } from '@shared/foire';
import { laVoie, PAS_VOIE } from '@shared/foire-rail';

const FICHIER = path.resolve(import.meta.dirname, '../../tools/lieux/commun/foire_loin.json');
/** La voie tous les 4 m [x, y, z] ; ses pieds [x, y, haut]. */
function relever() {
  const v = laVoie(), pas = Math.max(1, Math.round(4 / PAS_VOIE)), voie = [], r = q => Math.round(q * 100) / 100;
  for (let i = 0; i < v.n; i += pas) voie.push([r(v.p[3 * i]), r(v.p[3 * i + 1]), r(v.p[3 * i + 2])]);
  return { roue: { x: ROUE.x, y: ROUE.y, z: ROUE.z, r: ROUE.r, n: ROUE.n, pend: ROUE.pend }, voie, pieds: piedsVoie().map(p => p.map(r)) };
}

describe('T505, la foire vue du Louvre', () => {
  it('suit la roue et la voie du jeu', () => {
    const d = relever(); if (process.env.MAJ) fs.writeFileSync(FICHIER, JSON.stringify(d) + '\n');
    expect(JSON.parse(fs.readFileSync(FICHIER, 'utf8'))).toEqual(d);
    // témoin : la voie monte bien au-dessus des bosquets, sinon il n'y aurait rien à montrer
    expect(Math.max(...d.voie.map(p => p[2]))).toBeGreaterThan(12);
  });
});
