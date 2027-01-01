// T1350 : `pres_auto.py <lieu> --rue` sans reprise à la main : un délai dépassé n'est pas un refus, une boutique en panne ne tue pas la passe, seules les boutiques changées repassent,
// un refus qui n'en nomme aucune arrête, et le tri préalable rend les fichiers comme il les a pris.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't1350-'));
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const lancer = code => {
  const tete = "import sys, json, os, glob, subprocess\nsys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport pres_auto as PA, pres_rue as PR, pres_paquets as PP, fiches\n";
  const q = spawnSync('python3', ['-c', tete + code], { cwd: tmp, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 26 });
  expect(q.status, q.stderr).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop());
};
// un vitest pour rire : il écrit le rapport que `rapports` donne à chaque passage, le dernier ensuite
const FAUX = `
passages = []
def faux(rapports):
    def run(cmd, env=None, **k):
        if cmd[0] == 'node': return subprocess.CompletedProcess(cmd, 1, 'vignon v7 : FAIL (1 règle)\\n  OK    poids : 12\\n  FAIL  appels : 41 sur 40\\n', '')
        r = rapports[min(len(passages), len(rapports) - 1)]; passages.append(cmd); open(env['POSE_RAPPORT'], 'w').write(json.dumps(r)); return subprocess.CompletedProcess(cmd, 0, '', '')
    PR.subprocess.run = run
def rapport(message=None, fichier='t743-x.test.mjs'): return {'arrets': [], 'essais': [{'fichier': fichier, 'titre': 'amsterdam a', 'vert': not message, 'erreurs': [{'message': message, 'mesure': '', 'obtenu': ''}] if message else []}]}
`;

describe.skipIf(!python)('T1350 : la pose d\'une rue', () => {
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map', 'shared/lieux']) fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) });
    fs.mkdirSync(path.join(tmp, 'client/public/zones'), { recursive: true });
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('un délai dépassé relance les essais et n\'accuse personne ; trois fois, l\'outil s\'arrête en le disant', () => {
    const r = lancer(`${FAUX}
faux([rapport('Test timed out in 60000ms.'), rapport()]); a = PR.lancer(['t743']); n = len(passages)
passages.clear(); faux([rapport('Hook timed out in 180000ms.')])
try: PR.lancer(['t743']); dit = 'passé'
except SystemExit as e: dit = str(e)
m = len(passages); passages.clear(); faux([rapport('expected 2 to be greater than 300')]); b = PR.lancer(['t743'])
print(json.dumps([a, n, dit, m, len(b), len(passages)]))`);
    expect(r[0]).toEqual([]); expect(r[1]).toBe(2); expect(r[2]).toContain('pas un refus'); expect(r[3]).toBe(3);
    // témoin : un vrai refus n'est pas relancé
    expect(r[4]).toBe(1); expect(r[5]).toBe(1);
  }, 60000);

  it('après un changement de garniture, cette boutique seule repasse, puis tout', () => {
    const r = lancer(`
cle = next(p['cle'] for p in fiches.fiches()['amsterdam']['paquet']['pres'] if p.get('auto') and len(PR.maison([q for q in fiches.fiches()['amsterdam']['paquet']['pres'] if q.get('auto')], PA.releve('amsterdam'), p)) == 1)
appels = []; PP.metier = lambda n: {}; PP.paquet = lambda nom, p, r, m: open(PA.paquet_de(nom, p), 'w').write(str(p['variante'])); fiches.generer = lambda: None; fiches.empreinte = lambda *a: None
def essayer(nom, ensemble=False, cles=()):
    appels.append(list(cles)); return [('t743-x', 'amsterdam ' + cle, 'A.lus', 'expected 2 to be greater than 300', '2')] if len(appels) == 1 else []
for p in fiches.fiches()['amsterdam']['paquet']['pres']: open(PA.paquet_de('amsterdam', p), 'w').write(p['cle'])
PR.essayer = essayer; PR.tamiser('amsterdam', {cle}); print(json.dumps([appels, cle]))`);
    expect(r[0]).toEqual([[], [r[1]], []]);
  }, 60000);

  it('une boutique qui fait planter l\'outil est laissée de côté, raison notée ; déjà livrée, la panne arrête', () => {
    const r = lancer(`
l = [p['cle'] for p in fiches.fiches()['amsterdam']['paquet']['pres'] if p.get('auto')]; mauvaise = l[0]; faites = []
def paquet(nom, p, r, m):
    if p['cle'] == mauvaise: raise KeyError('vitrine')
    faites.append(p['cle'])
PP.paquet = paquet; PA.verifier = lambda *a: None; fiches.verifier_versions = lambda n: None; PA.retraits = lambda n: None; PA.metiers = lambda n: {}; PA.degager = lambda *a, **k: {}; PA.intrus = lambda *a, **k: {}; PA.oubliees_du_lieu = lambda *a: {}; fiches.generer = lambda: None; fiches.empreinte = lambda *a: None
try: PA.batir('amsterdam', set(l)); arret = ''
except KeyError as e: arret = 'panne'
PA.FAITS.clear(); faites.clear(); PA.batir('amsterdam', set()); v = PA.releve('amsterdam')[mauvaise]['ecartee']
ranger = PA.ranger; vues = PA.releve('amsterdam'); libre = next(c for c in vues if c != mauvaise and c not in l and not c.startswith('bout-'))
def casse(v):
    if v is vues[libre]: raise ValueError('façade tordue')
    return ranger(v)
PA.ranger = casse; tri = {c: non for c, m, g, non in PA.trier('amsterdam', vues, [])}
print(json.dumps([arret, v, len(faites), len(l), tri[libre], len(tri) == len(vues)]))`);
    expect(r[0]).toBe('panne'); expect(r[1]).toEqual({ raison: 'panne', detail: "KeyError : 'vitrine'" }); expect(r[2]).toBe(r[3] - 1); expect(r[4]).toBe('panne du tri : ValueError : façade tordue'); expect(r[5]).toBe(true);
  }, 120000);

  it('un refus qui ne nomme aucune boutique arrête l\'outil, `lieu.mjs` compris', () => {
    const r = lancer(`${FAUX}
faux([{'arrets': [], 'essais': [{'fichier': f + '.test.mjs', 'titre': 't', 'vert': f != 't715-murs', 'erreurs': [] if f != 't715-murs' else [{'message': 'un mur de plus', 'mesure': '', 'obtenu': ''}]} for f in PR.LIEU]}])
l = PR.autour('vignon', fiches.versions())
try: PR.arreter('vignon', 'le lieu est refusé', l); dit = ''
except SystemExit as e: dit = str(e)
PR.arreter('vignon', 'rien', []); print(json.dumps([l, dit, PR.LIEU]))`);
    expect(r[0]).toEqual(['t715-murs, « t » : un mur de plus', 'lieu.mjs, vignon : appels : 41 sur 40']); expect(r[1]).toContain('rien n\'est écarté'); expect(r[1]).toContain('un mur de plus');
    for (const f of r[2]) expect(fs.readdirSync(import.meta.dirname).some(x => x.startsWith(f + '.') || x.startsWith(f + '-')), f).toBe(true);
  }, 60000);

  it('le tri préalable rend les fichiers comme il les a pris, et arrête avant la pose', () => {
    const r = lancer(`
f = os.path.join(fiches.LIEUX, 'amsterdam', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['paquet']['pres_coupe'].pop('autos', None); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2))
lire = lambda: {x: open(x, 'rb').read() for x in sorted(glob.glob(os.path.join(fiches.LIEUX, 'amsterdam', '*'))) if os.path.isfile(x)}; avant = lire(); neuf = os.path.join(fiches.SORTIE, 'amsterdam-pres-essai-v1.txt'); vus = []
def batir(nom, livrees, voisins=True):
    vus.append(len([p for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')])); open(neuf, 'w').write('x'); PA.ecarter(nom, next(p for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')), 'mur', 'essai')
PR.autour = lambda n, v: []; PA.poser = lambda n: None; PA.batir = batir; PR.nommer = lambda n: None; PR.tenir = lambda n: None; PR.photographier = lambda n: None; fiches.generer = lambda: None; fiches.empreinte = lambda *a: None
PR.lancer = lambda l, filtre=None: [('t758-x.test.mjs', 'amsterdam, photos', '', 'expected 0.0211 to be less than 0.01', '')]
try: PR.a_blanc('amsterdam'); dit = 'passé'
except SystemExit as e: dit = str(e)
print(json.dumps([dit, lire() == avant, os.path.exists(neuf), vus]))`);
    expect(r[0]).toContain('le lieu entier serait refusé'); expect(r[0]).toContain('0.0211'); expect(r[1]).toBe(true); expect(r[2]).toBe(false); expect(r[3]).toEqual([3]);
  }, 120000);

  it('le relevé des temps ôte de l\'étape appelante celui de l\'étape appelée', () => {
    const r = lancer(`
import atexit, time, pres_temps as T; atexit.unregister(T.releve)
with T.temps('dehors'):
    with T.temps('dedans'): time.sleep(0.3)
print(json.dumps([T.CUMUL['dehors'][1], T.CUMUL['dedans'][1]]))`);
    expect(r[1]).toBeGreaterThan(0.29); expect(r[0]).toBeLessThan(0.1);
  }, 60000);
});
