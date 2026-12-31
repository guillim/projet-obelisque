// T880 : les devantures dessinées un numéro à la fois (`tools/lieux/commun/numeros/`), toutes dans ce seul essai : un essai qui lance un sous-processus
// tourne à chaque PR (`selection.mjs`), un par numéro ne tenait pas. Un cas par numéro dans `numeros/<nom du module>.mjs`, trouvé seul : `python` (imprime
// du JSON) et `essais({ it, expect, lancer, tenir })`, `lancer()` rendant ce JSON. Python n'est lancé qu'une fois pour tous.
// Les machines d'essai de GitHub n'ont ni numpy ni Pillow : là, seule la présence d'un cas par numéro est vérifiée ; tous les cas ne tournent que chez nous.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const racine = path.resolve(import.meta.dirname, '../..');
const dossier = path.join(import.meta.dirname, 'numeros'), numeros = path.join(racine, 'tools/lieux/commun/numeros');
const cas = await Promise.all(fs.readdirSync(dossier).filter((f) => f.endsWith('.mjs')).sort()
  .map(async (f) => ({ nom: f.slice(0, -4), ...await import(pathToFileURL(path.join(dossier, f)).href) })));

// chaque cas dans un espace à lui : ce qu'il a importé du dépôt est oublié ensuite, pour qu'un module retouché par l'un n'arrive pas retouché à l'autre
const lanceur = `
import contextlib, io, json, sys, traceback
try:
    import numpy, PIL
except ImportError:
    sys.exit(3)
racine, outils = sys.argv[1], sys.argv[1] + '/tools/lieux'
sys.argv = ['-c', outils]
sys.path[:0] = [outils + '/commun', racine + '/tools/map']
chemins, rendus = list(sys.path), {}
for nom, code in json.load(sys.stdin).items():
    avant, sortie, erreur = set(sys.modules), io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(sortie), contextlib.redirect_stderr(erreur):
        try:
            exec(compile(code, nom, 'exec'), {})
        except BaseException:
            traceback.print_exc()
    rendus[nom] = dict(sortie=sortie.getvalue(), erreur=erreur.getvalue())
    for m in set(sys.modules) - avant:
        if m.split('.')[0] == 'numeros' or str(getattr(sys.modules[m], '__file__', '')).startswith(racine):
            del sys.modules[m]
    sys.path[:] = chemins
print(json.dumps(rendus))`;
const r = spawnSync('python3', ['-c', lanceur, racine], {
  cwd: racine, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  input: JSON.stringify(Object.fromEntries(cas.map((c) => [c.nom, c.python]))),
});
// pas de python3, ou ni numpy ni Pillow
const present = !r.error && r.status !== 3;
const rendus = present && r.status === 0 ? JSON.parse(r.stdout) : {};

/** Ce que tout nom doit tenir : la plaque `[a, b, z0, z1]` (m), de `px` = [largeur, hauteur] texels, à l'endroit, non étirée (à `ecart` près), nette (`densite` texels/m au moins), et dans sa boutique `entre` si on la donne. */
function tenir([a, b, z0, z1], [l, h], { densite, ecart, entre }) {
  expect(b).toBeGreaterThan(a); expect(z1).toBeGreaterThan(z0);
  if (entre) { expect(a).toBeGreaterThan(entre[0]); expect(b).toBeLessThan(entre[1]); }
  expect(Math.abs((l / (b - a)) / (h / (z1 - z0)) - 1)).toBeLessThan(ecart);
  expect(l / (b - a)).toBeGreaterThanOrEqual(densite);
}

describe('un cas par numéro', () => {
  // T853 et T873 : les lieux dont chaque numéro a son cas
  it('chaque numéro de `capucines` et de `montmartre` a le sien, et chaque cas son numéro', () => {
    const dessines = fs.readdirSync(numeros).filter((f) => /^[^_].*\.py$/.test(f) && /^LIEU = '(capucines|montmartre)'/m.test(fs.readFileSync(path.join(numeros, f), 'utf8'))).map((f) => f.slice(0, -3));
    const noms = cas.map((c) => c.nom);
    expect(dessines.length).toBeGreaterThan(0);
    expect(dessines.filter((n) => !noms.includes(n))).toEqual([]);
    expect(noms.filter((n) => !fs.existsSync(path.join(numeros, `${n}.py`)))).toEqual([]);
  });
});

describe.skipIf(!present).each(cas)('$nom', ({ nom, essais }) => {
  const lancer = () => {
    expect([r.status, r.stderr]).toEqual([0, '']);
    expect(rendus[nom].erreur).toBe('');
    return JSON.parse(rendus[nom].sortie);
  };
  it('s’exécute', () => { lancer(); });
  essais({ it, expect, lancer, tenir });
});
