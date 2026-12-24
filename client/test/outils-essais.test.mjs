// T243 : les outils des essais à serveur, sans navigateur : ports (B206), serveur arrêté sur erreur (B89), verrou de server/dist (B132).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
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
