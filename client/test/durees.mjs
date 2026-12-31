// T725 : durée de chaque fichier d'essais, import compris, dans qa/.logs/durees.json (rapporteur de vitest, lancé par check.mjs). Le
// rapport JSON de vitest ne compte pas l'import : un fichier qui travaille en se chargeant y paraissait court (lieu.test.mjs, 9 min, 30 s lues).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export default class Durees {
  t = {};
  onTestModuleEnd(m) {
    const d = m.diagnostic();
    this.t[path.basename(m.moduleId).replace(/\.test\.\w+$/, '')] = +((d.collectDuration + d.setupDuration + d.duration) / 1000).toFixed(1);
  }
  onTestRunEnd() { fs.writeFileSync(fileURLToPath(new URL('../../qa/.logs/durees.json', import.meta.url)), JSON.stringify(this.t)); }
}
