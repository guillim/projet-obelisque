// T243 : les outils des essais à serveur, sans navigateur : ports (B206), serveur arrêté sur erreur (B89), verrou de server/dist (B132).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { LIEUX } from './bassins.mjs';
import { DECALAGES, portEssai } from './port.mjs';
import { reserver, utiliser } from './verrou-dist.mjs';

const ICI = import.meta.dirname, lire = f => fs.readFileSync(path.join(ICI, f), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't243-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));
const vivant = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };

describe('ports des essais (B206)', () => {
  const cas = [['ausol.mjs', 'AUSOL_PORT', 2596], ['casse-serveur.mjs', 'CASSE_PORT', 2598], ['epave-serveur.mjs', 'EPAVE_PORT', 2597], ['batte-personnes.mjs', 'PERSONNES_PORT', 2595]];
  it('défaut sans MULTI_PORT ; avec, un port qui le suit ; la variable de l\'essai l\'emporte', () => {
    for (const [, v, d] of cas) {
      expect(portEssai(v, d, {})).toBe(d);
      expect(portEssai(v, d, { MULTI_PORT: '2843' })).toBe(2843 + DECALAGES[v]);
      expect(portEssai(v, d, { MULTI_PORT: '2843', [v]: '4000' })).toBe(4000);
    }
  });
  it('deux contrôles aux MULTI_PORT voisins (numéros de tâche 43 et 244) ne partagent aucun port, ceux de check.mjs compris', () => {
    const de = m => [m, m + 100, m + 200, m + 300, ...cas.map(([, v, d]) => portEssai(v, d, { MULTI_PORT: String(m) }))];
    for (const v of Object.values(DECALAGES)) expect(v).toBeGreaterThanOrEqual(10000);
    expect(new Set([...de(2643), ...de(2844)]).size).toBe(16);
  });
  it('chaque essai prend son port là', () => {
    for (const [f, v, d] of cas) expect(lire(f), f).toContain(`portEssai('${v}', ${d})`);
  });
});

describe('serveur d\'un essai arrêté sur erreur (B89)', () => {
  // un essai factice : il lance un « serveur » qui dort, écrit son numéro, puis lève
  const essai = surveille => {
    const f = path.join(tmp, `essai-${surveille}.mjs`);
    fs.writeFileSync(f, `import { spawn } from 'node:child_process';
import { surveiller } from ${JSON.stringify(pathToFileURL(path.join(ICI, 'port.mjs')).href)};
const srv = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
${surveille ? 'surveiller(srv);' : 'srv.unref();'}
console.log(srv.pid);
await new Promise(r => setTimeout(r, 50));
throw new Error('plantage');
`);
    const r = spawnSync(process.execPath, [f], { encoding: 'utf8', timeout: 60000 });
    expect(r.status).toBe(1); expect(r.stderr).toContain('plantage');
    return +r.stdout.trim();
  };
  const parti = async pid => { for (let t = Date.now(); vivant(pid) && Date.now() - t < 20000;) await new Promise(r => setTimeout(r, 20)); return !vivant(pid); };
  it('erreur non rattrapée : le serveur surveillé s\'arrête ; sans surveillance il reste (témoin)', async () => {
    expect(await parti(essai(true))).toBe(true);
    const orphelin = essai(false);
    expect(vivant(orphelin)).toBe(true);
    process.kill(orphelin);
  });
  it('multi.mjs arrête aussi le sien dans un finally (non lancé ici : navigateurs)', () => {
    expect(lire('multi.mjs')).toMatch(/\ntry \{\n[\s\S]*\n\} finally \{ srv\.kill\(\); \}\s*$/);
    execFileSync(process.execPath, ['--check', path.join(ICI, 'multi.mjs')]);
  });
});

describe('verrou de server/dist (B132)', () => {
  const autre = () => { const p = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' }); return p; };
  const mort = () => +execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' });
  const dist = nom => path.join(tmp, nom);

  it('refusé tant qu\'un essai vivant s\'en sert ; un essai mort ne compte pas', () => {
    const d = dist('a'), p = autre(); fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, `.usage-${p.pid}`), String(p.pid));
    expect(() => reserver(d)).toThrow(/essai en cours/);
    expect(fs.existsSync(path.join(d, '.reserve'))).toBe(false);
    fs.rmSync(path.join(d, `.usage-${p.pid}`)); p.kill();
    const m = mort(); fs.writeFileSync(path.join(d, `.usage-${m}`), String(m));
    const rendre = reserver(d);
    expect(() => reserver(d)).toThrow(/déjà réservé/);
    rendre();
  });
  it('réservé par un autre : les essais sont refusés, sauf ceux qu\'il lance ; la réservation d\'un mort tombe', () => {
    const d = dist('b'), p = autre(); fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, '.reserve'), String(p.pid));
    expect(() => utiliser(d)).toThrow(/réservé par mutants-monde/);
    expect(fs.readdirSync(d)).toEqual(['.reserve']);
    process.env.SERVEUR_RESERVE = String(p.pid);
    try { utiliser(d)(); } finally { delete process.env.SERVEUR_RESERVE; p.kill(); }
    fs.writeFileSync(path.join(d, '.reserve'), String(mort()));
    utiliser(d)();
    expect(fs.existsSync(path.join(d, '.reserve'))).toBe(false);
  });
  it('mutants-monde réserve avant de muter et reconstruit le serveur dans un finally ; relais et surveiller déclarent leur usage', () => {
    const m = lire('mutants-monde.mjs');
    expect(m.indexOf('reserver()')).toBeGreaterThan(0); expect(m.indexOf('reserver()')).toBeLessThan(m.indexOf('writeFileSync'));
    expect(m).toMatch(/\} finally \{\n\s*const b = spawnSync\('npm', \['run', 'build'\], \{ cwd: path\.join\(R, 'server'\)/);
    expect(lire('relais.test.mjs')).toContain('utiliser()'); expect(lire('port.mjs')).toContain('utiliser()');
  });
});

// T768 : un banc définit des essais que d'autres fichiers appellent, par part, clé ou vitesse. Une part sans fichier ne rougit nulle part : elle n'est pas jouée.
describe('essais découpés : chaque part d\'un banc est appelée une fois, et une seule (T768)', () => {
  const fichiers = fs.readdirSync(ICI).filter(f => /\.(mjs|ts)$/.test(f)), estEssai = f => /\.test\.\w+$/.test(f);
  const trouver = (f, re) => { const m = re.exec(lire(f)); if (!m) throw new Error(`${f} : ${re} introuvable`); return m[1]; };
  const parts = f => Array.from({ length: +trouver(f, /^const PARTS = (\d+)/m) }, (_, i) => `${i}`);
  const type = (f, fonction) => trouver(f, new RegExp(`${fonction} = \\(\\w+: ([^)]*)\\)`)).split('|').map(x => x.trim().slice(1, -1));
  /** Ce que chaque fonction à paramètre doit recevoir, lu dans le banc ; les vitesses n'y sont écrites nulle part : elles le sont ici. */
  const ATTENDU = {
    't423-banc.mjs basDeLImage': () => parts('t423-banc.mjs'),
    'lieu-banc.mjs lieux': () => parts('lieu-banc.mjs'),
    'file-joueur-banc.ts autourDuComptoir': () => parts('file-joueur-banc.ts'),
    't1084-banc.mjs bassins': () => Object.keys(LIEUX).map(k => `LIEUX.${k}`),
    'b1091-banc.mjs bassins': () => Object.keys(LIEUX).map(k => `LIEUX.${k}`),
    't573-banc.mjs essais': () => ['rues', ...[...trouver('t573-banc.mjs', /\bTAGS = \{([^}]*)\}/).matchAll(/(\w+):/g)].map(m => m[1])],
    'banc-gestes.ts auHasard': () => type('banc-gestes.ts', 'auHasard'),
    't245-corps-banc.ts sortirDeLaFoule': () => type('t245-corps-banc.ts', 'sortirDeLaFoule'),
    't550-portes-banc.mjs auxPortes': () => ['8', '14', '34'],
    't652-banc.mjs rueEntiere': () => ['8', '14'],
    't352-banc.ts vingtMinutes': () => parts('t352-banc.ts'),
    // T1203 : les bancs partagés par `tranches.ts`, un fichier par morceau
    ...Object.fromEntries(fichiers.filter(f => !estEssai(f) && /\btranches\(PARTS/.test(lire(f))).map(f => [`${f} essais`, () => parts(f)])),
  };
  // les fonctions exportées qui définissent des essais : { 'banc fonction': a-t-elle un paramètre }
  const fonctions = {}, appels = {};
  for (const f of fichiers) if (!estEssai(f)) for (const bloc of lire(f).split(/^(?=export )/m)) {
    const m = /^export (?:const (\w+) = \(?([^)=]*)|(?:async )?function (\w+)\(([^)]*))/.exec(bloc);
    if (m && /\b(describe|it)(\.each\([^)]*\))?\(|=> T\.jouer\(/.test(bloc)) fonctions[`${f} ${m[1] ?? m[3]}`] = !!(m[2] ?? m[4]).trim();
  }
  for (const f of fichiers) if (estEssai(f)) for (const [, noms, de] of lire(f).matchAll(/^import \{([^}]*)\} from '\.\/([\w.-]+)'/gm)) {
    const banc = [de, `${de}.ts`].find(b => fichiers.includes(b));
    for (const nom of noms.split(',').map(x => x.trim())) if (`${banc} ${nom}` in fonctions)
      for (const [, args] of lire(f).matchAll(new RegExp(`(?:^|; )(?:await )?${nom}\\(([^)]*)\\)`, 'gm')))
        (appels[`${banc} ${nom}`] ??= []).push(...args.split(',').map(x => x.trim().replace(/^'|'$/g, '')));
  }
  it('la table ci-dessus dit les fonctions à paramètre, toutes et rien d\'autre', () => {
    expect(Object.keys(fonctions).filter(k => fonctions[k]).sort()).toEqual(Object.keys(ATTENDU).sort());
  });
  it('un banc partagé par `tranches.ts` lui prend ses blocs, ses essais et ses crochets, jamais à vitest (T1203)', () => {
    const partages = fichiers.filter(f => !estEssai(f) && /\btranches\(PARTS/.test(lire(f)));
    expect(partages.length).toBeGreaterThan(15);
    for (const f of partages) {
      const pris = /^import \{([^}]*)\} from 'vitest';$/m.exec(lire(f))?.[1].split(',').map(x => x.trim()) ?? [];
      expect(pris.filter(x => /^(describe|it|test|suite|beforeAll|afterAll|beforeEach|afterEach)\b/.test(x)), f).toEqual([]);
      expect(lire(f), f).toMatch(/^export const essais = \(?part(: number\))? => T\.jouer\(part\);$/m);
    }
  });
  it.each(Object.keys(fonctions))('%s', k => { expect((appels[k] ?? []).sort()).toEqual((ATTENDU[k]?.() ?? ['']).sort()); });
});
