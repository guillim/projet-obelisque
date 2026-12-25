import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import os from 'node:os';
import path from 'node:path';

// T161 : les fichiers les plus longs partent les premiers, sinon l'un d'eux finit seul. Vitest les rangeait par taille (ou par durée de
// la passe précédente, absente d'un clone neuf). Un nom oublié ou disparu d'ici ne retire aucun essai : il change seulement l'ordre.
const LONGS = ['t352', 't412', 't311', 'la-haut', 'au-sol', 'alloc-nuit', 'alloc-joueurs', 'noel-foule', 'alloc-noel', 'chute-avant', 'but', 'relais', 't400-course', 'lien', 'crepes', 'densite', 'trafic', 't400', 't413', 'solides', 'ouvertures'];
const rang = (s: TestSpecification) => { const i = LONGS.indexOf(path.basename(s.moduleId).replace(/\.test\.\w+$/, '')); return i < 0 ? LONGS.length : i; };
class LongsDabord extends BaseSequencer {
  async sort(files: TestSpecification[]) { return (await super.sort(files)).sort((a, b) => rang(a) - rang(b)); }
}

export default defineConfig({
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  // T161 : un processus par cœur (par défaut : un de moins, et certains fichiers attendent plus qu'ils ne calculent).
  // T223 : un seul délai, ici, garde-fou contre un blocage et jamais une mesure : très large, pour qu'une machine lente ou chargée ne
  // fasse pas échouer un essai juste. Un essai n'en donne un autre que plus long.
  test: { maxWorkers: os.availableParallelism(), minWorkers: 1, testTimeout: 180_000, hookTimeout: 180_000, sequence: { sequencer: LongsDabord } },
});
