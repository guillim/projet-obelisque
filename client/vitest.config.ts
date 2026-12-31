import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import os from 'node:os';
import path from 'node:path';
import { dureeEssai, partage } from './test/lots.mjs';

// T161, T725 : les fichiers les plus longs partent les premiers, sinon l'un d'eux finit seul ; et chaque machine de GitHub (`--shard`)
// prend une part de durée égale, non un nombre égal de fichiers (test/lots.mjs, durées de test/durees-essais.json).
const chemin = (s: TestSpecification) => path.relative(__dirname, s.moduleId).split(path.sep).join('/');
class ParDuree extends BaseSequencer {
  async sort(files: TestSpecification[]) { return (await super.sort(files)).sort((a, b) => dureeEssai(b.moduleId) - dureeEssai(a.moduleId)); }
  async shard(files: TestSpecification[]) {
    const { index, count } = this.ctx.config.shard!, lot = new Set(partage(files.map(chemin), count)[index - 1].fichiers);
    return files.filter(f => lot.has(chemin(f)));
  }
}

export default defineConfig({
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  // T161 : un processus par cœur (par défaut : un de moins, et certains fichiers attendent plus qu'ils ne calculent).
  // T223 : un seul délai, ici, garde-fou contre un blocage et jamais une mesure : très large, pour qu'une machine lente ou chargée ne
  // fasse pas échouer un essai juste. Un essai n'en donne un autre que plus long.
  test: { maxWorkers: os.availableParallelism(), minWorkers: 1, testTimeout: 180_000, hookTimeout: 180_000, sequence: { sequencer: ParDuree } },
});
