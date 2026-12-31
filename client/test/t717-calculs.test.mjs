// T717 : les calculs raccourcis des lieux rendent les mêmes octets (tools/lieux/commun/essai_calculs.py)
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const py = (...a) => spawnSync('python3', a, { encoding: 'utf8' });
const essai = nom => { const r = py(path.join(LIEUX, 'commun/essai_calculs.py'), nom); expect(r.stderr + r.stdout).toBe(`${nom} : ok\n`); };
const outils = py('-c', 'import numpy, PIL, shutil; assert shutil.which("cc")').status === 0;

it.skipIf(py('-c', 'import numpy, PIL').status !== 0)('les outils des lieux : sol au-delà des marches (B1272), aire sans repère (B1187)', () => { essai('limite'); essai('brouillon'); }, 60_000);
it('lieu sans rue et relief d\'un lieu (T1241) : la fiche est lue, contrôlée, et ce qui est faux refusé', () => essai('sansrue'));
it('bâtis de front, les lieux sont ceux d\'une suite ; `--tours` s\'arrête quand plus rien ne bouge', () => essai('tournee'), 60_000);
// GitHub n'a pas numpy : cette moitié ne tourne que là où l'on bâtit des lieux
it.skipIf(!outils)('le dessin écourté de caches.c rend ce que rendait le dessin entier', () => essai('pixels'), 60_000);
