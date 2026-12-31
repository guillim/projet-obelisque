// T766 : le choix des essais d'une PR n'en oublie pas, et le contrôle exigé par la règle de main échoue dès qu'un travail n'est pas vert.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { choisir, graphe, lire, selection, selectionDuLot, TOUT, versionsSeules } from './selection.mjs';

// un petit dépôt : deux essais indépendants, un banc, un outil lancé, un dossier parcouru, un document lu
const DEPOT = {
  'client/test/a.test.ts': "import { a } from '../src/a'; import './banc'; import type { T } from '../src/types';",
  'client/test/banc.ts': "const s = readFileSync(new URL('../index.html', import.meta.url)); const n = `../public/zones/${nom}.txt`;",
  'client/test/b.test.mjs': "import { b } from '../../shared/b'; spawn('node', ['tools/outil.mjs']);",
  'client/test/c.test.ts': "readdirSync(path.join(RACINE, 'shared/lieux')); readFileSync(path.join(d, 'fiche.json'));",
  'client/test/d.test.mjs': "readFileSync('docs/regle.md'); const u = '?bench'; const m = `${x}-${y}`;",
  'client/test/e.test.ts': '', 'client/test/f.test.ts': '',
  'client/src/a.ts': "export * from './commun';", 'client/src/commun.ts': "const adresse = 'client/test/e.test.ts';", 'client/src/types.ts': '',
  'client/src/seul.ts': '', 'client/index.html': '', 'client/public/zones/z-v1.txt': '',
  'shared/b.ts': '', 'shared/lieux/x.ts': '', 'tools/outil.mjs': "import './aide.mjs';", 'tools/aide.mjs': '',
  'tools/lieux/x/fiche.json': '', 'docs/regle.md': '', 'docs/autre.md': '', 'README.md': '', '.github/workflows/publication.yml': '',
  'client/package.json': '',
};
const G = graphe(Object.keys(DEPOT).sort(), f => DEPOT[f]);
const noms = (...changes) => {
  const r = choisir(changes.map(([etat, fichier]) => ({ etat, fichier })), G);
  return r.tout ? 'tout' : r.essais.map(f => f.replace(/^client\/test\/|\.test\.\w+$/g, '')).join(' ');
};
const m = f => noms(['M', f]);

describe('choix des essais d\'un changement', () => {
  it('suit les imports, les bancs, les chaînes, les motifs et les outils lancés', () => {
    expect(m('client/src/commun.ts')).toBe('a');
    expect(m('client/index.html')).toBe('a');
    expect(m('client/public/zones/z-v1.txt')).toBe('a');
    expect(m('shared/b.ts')).toBe('b');
    expect(m('tools/aide.mjs')).toBe('b');
    expect(m('shared/lieux/x.ts')).toBe('c');
    expect(m('tools/lieux/x/fiche.json')).toBe('c');
    expect(m('docs/regle.md')).toBe('d');
  });
  it('un essai changé ou nouveau tourne', () => {
    expect(noms(['A', 'client/test/e.test.ts'])).toBe('e');
    expect(noms(['M', 'client/test/e.test.ts'], ['M', 'shared/b.ts'])).toBe('b e');
  });
  it('un document que personne ne lit ne lance rien', () => expect(m('docs/autre.md')).toBe(''));
  it('un fichier supprimé ou renommé lance les essais qui lisaient son chemin : import, motif, dossier, nom seul', () => {
    const d = {
      'client/test/i.test.ts': "import '../src/parti'; import '../src/reste';", 'client/test/m.test.mjs': "readFileSync(new URL('../public/zones/' + n, u));",
      'client/test/d.test.mjs': "readdirSync(path.join(RACINE, 'shared/lieux'));", 'client/test/n.test.mjs': "readFileSync(path.join(d, 'fiche.json'));",
      'client/test/z.test.ts': '', 'client/test/y.test.ts': '', 'client/src/reste.ts': '', 'client/public/zones/z-v2.txt': '', 'shared/lieux/x.ts': '',
    };
    const partis = ['client/src/parti.ts', 'client/public/zones/z-v1.txt', 'shared/lieux/parti.ts', 'tools/lieux/x/fiche.json', 'client/src/orphelin.ts', 'client/test/vieux.test.ts'];
    const g = graphe(Object.keys(d).sort(), f => d[f]), avant = graphe([...Object.keys(d), ...partis].sort(), f => d[f] ?? '');
    const choix = (...c) => { const r = choisir(c.map(([etat, fichier]) => ({ etat, fichier })), g, avant); return r.tout ? 'tout' : r.essais.map(e => path.basename(e).split('.')[0]).join(' '); };
    expect(choix(['D', 'client/src/parti.ts'])).toBe('i');
    expect(choix(['D', 'client/public/zones/z-v1.txt'], ['A', 'client/public/zones/z-v2.txt'])).toBe('m');
    expect(choix(['D', 'shared/lieux/parti.ts'])).toBe('d');
    expect(choix(['D', 'tools/lieux/x/fiche.json'])).toBe('n');
    expect(choix(['D', 'client/src/orphelin.ts'])).toBe('tout');
    // sans le graphe d'avant, personne ne lit le chemin disparu : tout
    expect(choisir([{ etat: 'D', fichier: 'client/src/parti.ts' }], g).tout).toBe(true);
  });
  it('une version seule dans le catalogue se reconnaît, au caractère près', () => {
    const lieu = (v, p, x = 5) => `export const lieu = { zone: { nom: "z", version: ${v}, x: ${x}, pres: [{"cle": "a", "version": ${p}, "x": 1}], annexes: [{ voisin: 'w', porte: 'nord', version: 3 }] } };`;
    const paquets = (a, b, f = 'shared/lieux/z.ts') => versionsSeules(f, a, b)?.map(c => `${c.etat} ${c.fichier.replace('client/public/zones/', '')}`);
    expect(paquets(lieu(1, 2), lieu(2, 2))).toEqual(['D z-v1.txt', 'A z-v2.txt']);
    expect(paquets(lieu(1, 2), lieu(1, 4))).toEqual(['D z-pres-a-v2.txt', 'A z-pres-a-v4.txt']);
    expect(paquets(lieu(1, 2), lieu(1, 2).replace('version: 3', 'version: 4'))).toEqual(['D z-w-nord-v3.txt', 'A z-w-nord-v4.txt']);
    const m = v => `export const METIERS: Record<string, number> = {\n  cafe: ${v},\n};`;
    expect(paquets(m(1), m(2), 'shared/lieux/metiers.ts')).toEqual(['D metier-cafe-v1.txt', 'A metier-cafe-v2.txt']);
    // autre chose change, une ligne de plus, rien ne change, un fichier qui n'est pas le catalogue : la règle ordinaire
    expect(paquets(lieu(1, 2), lieu(2, 2, 6))).toBeUndefined();
    expect(paquets(lieu(1, 2), `${lieu(2, 2)} `)).toBeUndefined();
    expect(paquets(m(1), m(1).replace('cafe', 'bar'), 'shared/lieux/metiers.ts')).toBeUndefined();
    expect(paquets(lieu(1, 2), lieu(1, 2))).toBeUndefined();
    expect(paquets(lieu(1, 2), lieu(2, 2), 'shared/zones.ts')).toBeUndefined();
  });
  it('une version seule lance les lecteurs du paquet et des versions, pas tout ce qui importe le catalogue', () => {
    const d = {
      'client/test/j.test.ts': "import '../../shared/lieux/z';", 'client/test/p.test.mjs': "import '../../shared/lieux/z'; readFileSync(`../public/zones/z-v${v}.txt`);",
      'client/test/v.test.ts': "import { lieu } from '../../shared/lieux/z'; expect(lieu.zone.version).toBe(2);", 'client/test/t.test.mjs': "readFileSync('shared/lieux/z.ts');",
      'client/test/o.test.mjs': "import '../../shared/lieux/z'; readFileSync(`../public/zones/autre-v${v}.txt`);",
      'shared/lieux/z.ts': '', 'client/public/zones/z-v2.txt': '', 'client/public/zones/autre-v1.txt': '',
    };
    const g = graphe(Object.keys(d).sort(), f => d[f]), avant = graphe([...Object.keys(d), 'client/public/zones/z-v1.txt'].sort(), f => d[f] ?? '');
    const paquets = [{ etat: 'D', fichier: 'client/public/zones/z-v1.txt' }, { etat: 'A', fichier: 'client/public/zones/z-v2.txt' }];
    const choix = c => choisir([c], g, avant).essais.map(e => path.basename(e).split('.')[0]);
    expect(choix({ etat: 'M', fichier: 'shared/lieux/z.ts', paquets })).toEqual(expect.arrayContaining(['p', 't', 'v']));
    expect(choix({ etat: 'M', fichier: 'shared/lieux/z.ts', paquets })).not.toContain('j');
    // le témoin : sans la règle, tous ceux qui l'importent
    expect(choix({ etat: 'M', fichier: 'shared/lieux/z.ts' })).toContain('j');
  });
  it('la configuration d\'une autre page et la liste des fichiers publiés ne lancent pas tout', () => {
    expect(noms(['M', 'deploy/publication.mjs'])).toBe('');
    expect(TOUT.test('client/charge/vite.config.ts')).toBe(false);
  });
  it('dans le doute, tout : suppression sans lecteur, fichier inconnu, fichiers qui décident, liste vide', () => {
    expect(noms(['D', 'client/src/parti.ts'])).toBe('tout');
    expect(noms(['T', 'client/src/a.ts'])).toBe('tout');
    expect(noms(['D', 'docs/autre.md'])).toBe('');
    expect(m('client/src/seul.ts')).toBe('tout');
    // un type seul n'est pas un import à l'exécution : personne ne le lit
    expect(m('client/src/types.ts')).toBe('tout');
    expect(m('client/package.json')).toBe('tout');
    expect(m('.github/workflows/publication.yml')).toBe('tout');
    for (const f of ['server/package-lock.json', 'client/vitest.config.ts', 'client/vite.config.ts', 'client/tsconfig.json', 'client/test/selection.mjs', 'client/test/check.mjs', 'client/test/lots.mjs', 'client/test/durees-essais.json']) {
      expect([f, choisir([{ etat: 'M', fichier: f }], G).tout]).toEqual([f, true]);
    }
    expect(choisir([], G).tout).toBe(true);
  });
  it('un essai qui lance un sous-processus, lui-même ou par un banc, tourne à chaque changement', () => {
    const d = {
      'client/test/g.test.mjs': "import { execFileSync } from 'node:child_process'; execFileSync('grep', ['-r', 'x', 'src']);",
      'client/test/h.test.ts': "import './lanceur';", 'client/test/lanceur.ts': "const { spawn } = await import('child_process' as string);",
      'client/test/i.test.ts': "import '../src/jeu';", 'client/src/jeu.ts': '', 'docs/autre.md': '',
    };
    const g = graphe(Object.keys(d).sort(), f => d[f]);
    const choix = f => choisir([{ etat: 'M', fichier: f }], g).essais.map(e => path.basename(e)).join(' ');
    expect(choix('client/src/jeu.ts')).toBe('g.test.mjs h.test.ts i.test.ts');
    expect(choix('docs/autre.md')).toBe('g.test.mjs h.test.ts');
  });
  it('les essais sont ceux de vitest, où qu\'ils soient sous client/', () => {
    const d = { 'client/src/zz.test.ts': '', 'client/test/zz.spec.mjs': '', 'client/zz.test.tsx': '', 'client/test/zz.ts': '', 'tools/zz.test.ts': '' };
    expect([...graphe(Object.keys(d), f => d[f]).keys()]).toEqual(['client/src/zz.test.ts', 'client/test/zz.spec.mjs', 'client/zz.test.tsx']);
  });
  it('les chaînes du jeu ne sont pas des lectures', () => expect(G.get('client/test/a.test.ts').fichiers.has('client/test/e.test.ts')).toBe(false));
  it('une chaîne calculée devient un motif', () => {
    expect(lire('x.mjs', "f(`../zones/${n}.txt`); g('../src/' + f + '.ts');").chaines).toEqual(['../zones/*.txt', '../src/*.ts']);
  });
});

describe('sur le dépôt réel', () => {
  let tous, seul, g;
  beforeAll(() => {
    g = graphe(execFileSync('git', ['ls-files'], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' }).split('\n').filter(Boolean));
    tous = choisir([{ etat: 'M', fichier: 'shared/maths.ts' }], g);
    seul = choisir([{ etat: 'M', fichier: 'docs/domaines/tests.md' }], g);
  });
  it('un fichier commun lance tout, un document presque rien', () => {
    expect(tous.tout).toBe(true);
    expect(seul.tout).toBe(false);
    expect(seul.essais.length).toBeLessThan(tous.essais.length / 10);
  });
  it('des lectures connues sont vues', () => {
    const lit = (e, f) => g.get(`client/test/${e}`).fichiers.has(f);
    expect(lit('selection.test.mjs', '.github/workflows/publication.yml')).toBe(true);
    expect(lit('lots.test.mjs', 'client/test/t302.test.mjs')).toBe(true);
    expect(lit('relais.test.mjs', 'server/index.ts')).toBe(true);
    expect(lit('lieux.test.mjs', 'tools/lieux/vignon/fiche.json')).toBe(true);
    // nommé dans un JSON, par un `../nom.json`, par un motif `**/`
    expect(lit('notables.test.mjs', 'client/src/decor/sud.ts')).toBe(true);
    expect(lit('t492-scans.test.mjs', 'tools/lieux/commun/hommes_illustres.json')).toBe(true);
    expect(lit('maths.test.ts', 'shared/gp.ts')).toBe(true);
    // un motif à accolades de import.meta.glob
    expect(lit('sons-coups.test.ts', 'client/src/jeu/plaquage.ts')).toBe(true);
  });
  it('une recherche lancée dans un dossier (`grep -r src`) n\'échappe pas au choix', () => {
    for (const f of ['client/src/cars.ts', 'client/src/decor/cabines.ts', 'client/src/temporaire.ts', 'client/src/effects.ts', 'client/src/decor/peinture.ts']) {
      expect([f, choisir([{ etat: 'M', fichier: f }], g).essais.includes('client/test/zones-moteur.test.mjs')]).toEqual([f, true]);
    }
  });
  it('sans base lisible, tout', () => {
    const r = selection('pas-une-base');
    expect(r.tout).toBe(true);
    expect(r.raison).toMatch(/choix impossible/);
  });
});

// T1205 : un lot dont le choix échoue ne se rabat pas seul sur « tout » : il partagerait autrement que les quinze autres
describe('choix d\'un lot', () => {
  const rate = n => { let k = 0; const f = () => { if (++k <= n) throw new Error('git en échec\nsuite'); return 'choix'; }; f.appels = () => k; return f; };
  it('un raté passager est repris', async () => {
    const essayer = rate(2);
    expect(await selectionDuLot('base', { essayer, pauses: [0, 0] })).toBe('choix');
    expect(essayer.appels()).toBe(3);
  });
  it('un échec qui dure lève une erreur avec sa cause', async () => {
    const essayer = rate(3);
    await expect(selectionDuLot('base', { essayer, pauses: [0, 0] })).rejects.toThrow(/\(git en échec\) : le lot s'arrête plutôt que de partager seul, à relancer$/);
    expect(essayer.appels()).toBe(3);
    await expect(selectionDuLot('pas-une-base', { pauses: [] })).rejects.toThrow(/choix des essais impossible/);
  });
  // `--skip=vitest` : sans la correction, la commande sort en vert sans lancer la suite dans la suite
  it('la commande d\'un lot sort en rouge avant toute étape', () => {
    const r = spawnSync('node', ['client/test/check.mjs', '--fast', '--only=vitest', '--skip=vitest', '--lot=1/16', '--selection=pas-une-base'], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('plutôt que de partager seul, à relancer');
    expect(r.stdout).not.toContain('sélection :');
  });
});

describe('publication.yml', () => {
  const CI = readFileSync(new URL('../../.github/workflows/publication.yml', import.meta.url), 'utf8');
  const travail = id => CI.split(/^  (?=[\w-]+:\n)/m).find(b => b.startsWith(`${id}:\n`));
  const barriere = travail('tests');
  it('le contrôle exigé garde son nom, attend les essais et la construction, même sautés', () => {
    expect(barriere).toContain('name: Vérifications (tsc, vitest, build)\n    needs: [essais, construction]\n    if: always()\n');
    expect(travail('documents')).toContain("name: Documents (n'empêche pas la publication)\n");
  });
  it('il échoue dès qu\'un travail n\'est pas vert', () => {
    const commande = barriere.match(/run: (test .*)$/m)[1];
    const vert = (essais, construction) => {
      try { execFileSync('bash', ['-e', '-c', commande.replace('${{ needs.essais.result }}', essais).replace('${{ needs.construction.result }}', construction)]); return true; } catch { return false; }
    };
    const etats = ['success', 'failure', 'cancelled', 'skipped'];
    for (const e of etats) for (const c of etats) expect([e, c, vert(e, c)]).toEqual([e, c, e === 'success' && c === 'success']);
  });
  it('la sélection ne vaut que sur une PR, avec la base à portée', () => {
    expect(travail('essais')).toContain("${{ github.event_name == 'pull_request' && '--selection=HEAD^1' || '' }}");
    expect(travail('essais')).toContain('fetch-depth: 2');
    expect(CI.match(/--selection/g)).toHaveLength(1);
  });
});
