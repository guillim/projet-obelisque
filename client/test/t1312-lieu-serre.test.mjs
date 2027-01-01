// T1312 : un lieu que ses boutiques portent au-dessus de son plafond est mieux tassé, sans un octet de différence une fois ouvert ; l'outil n'accuse pas les boutiques.
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const lancer = code => { const q = spawnSync('python3', ['-c', `import sys, json, os, tempfile; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport annexe as AN, fiches, pres_rue as PR, pres_paquets as PP\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 26 }); expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop()); };

it.skipIf(!python)('`serre` : le paquet du lieu est plus léger, et le même une fois ouvert ; seuls les lieux qui le demandent y passent', () => {
  const r = lancer(`f = os.path.join(fiches.SORTIE, fiches.nom_paquet('rondpoint', fiches.fiches()['rondpoint']))
with tempfile.TemporaryDirectory() as d:
    l = []
    for s in (False, True): doc, b = AN.lire(f); g = os.path.join(d, str(s)); l.append((AN.ecrire(doc, b, {}, g, serre=s), AN.lire(g)))
print(json.dumps([l[0][0], l[1][0], l[0][1] == l[1][1], os.path.getsize(f), [AN.serree(r) for r in ({}, {'autos': True}, {'bords': 'glace'}, {'serre': True})]]))`);
  expect(r[2]).toBe(true); expect(r[1]).toBeLessThan(r[0] - 20000); expect(r[3]).toBe(r[1]); expect(r[4]).toEqual([false, false, true, true]);
}, 60000);

it.skipIf(!python)('trop lourd : le lieu est serré, puis l\'outil s\'arrête s\'il dépasse encore ; sous son plafond, rien ne change', () => {
  const r = lancer(`F = {'x': {'paquet': {'pres_coupe': {}}, 'catalogue': {'octetsMax': 100}}}; faits = []; poids = []
fiches.fiches = lambda: F; fiches.generer = lambda: None; PR.mesures = lambda n: {'octets': poids[0]}
def regler(n, **k): faits.append(k); F['x']['paquet']['pres_coupe'].update(k)
def construire(n, paquets=True): poids.pop(0)
PR.regler, PP.construire = regler, construire
def cas(*p):
    poids[:] = p; faits.clear(); F['x']['paquet']['pres_coupe'].clear()
    try: PR.tenir('x'); return [list(faits), '']
    except SystemExit as e: return [list(faits), str(e)]
print(json.dumps([cas(100), cas(103, 90), cas(130, 110)]))`);
  expect(r[0]).toEqual([[], '']); expect(r[1]).toEqual([[{ serre: true }], '']); expect(r[2][0]).toEqual([{ serre: true }]); expect(r[2][1]).toMatch(/10 octets.*rien n'est écarté/);
}, 60000);
