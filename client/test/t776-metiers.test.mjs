// T776 (docs/lieux/devantures-hd.md, « Un métier sans adresse ») : le contrat de tout métier, porté ou non par une adresse. Un métier de plus
// n'y change rien : les métiers se lisent de `metiers.json`. Deux étages : ce qui est livré, sans python ; ses démonstrations et l'outil sur une
// copie du dépôt, là où numpy et pillow sont (la machine de GitHub n'a pas numpy : c'est là que l'on bâtit les métiers).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { paquetMetier, PRES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusMetier } from '../src/zones/pres';
import { METIERS } from '../../shared/lieux/metiers';

const DEPOT = path.resolve(__dirname, '../..'), COMMUN = 'tools/lieux/commun';
const texte = f => fs.readFileSync(path.join(DEPOT, f), 'utf8'), registre = JSON.parse(texte(`${COMMUN}/metiers.json`));
const noms = Object.keys(registre).filter(n => n !== '//');
// ce que l'atlas et les reflets d'une devanture prennent des 4 Mio (banc_metier.DEHORS_TEXTURES)
const DEHORS = 1_468_006;

describe('T776 : ce qui est livré de chaque métier', () => {
  it('un module, une ligne et un paquet par métier, sans doublon après une fusion', () => {
    expect(noms.sort()).toEqual(fs.readdirSync(path.join(DEPOT, COMMUN)).flatMap(f => f.match(/^metier_(\w+)\.py$/)?.[1] ?? []).sort());
    for (const [f, ligne] of [[`${COMMUN}/metiers.json`, n => `"${n}": {`], ['shared/lieux/metiers.ts', n => new RegExp(`^\\s*'?${n}'?:`, 'gm')]]) for (const n of noms) expect([f, n, texte(f).split(ligne(n)).length - 1]).toEqual([f, n, 1]);
  });
  it('chaque paquet est celui du registre, se lit, et laisse sa part au dehors', async () => {
    for (const n of noms) {
      const t = texte(`client/public/zones/metier-${n}-v${METIERS[n]}.txt`);
      expect([n, createHash('sha256').update(t).digest('hex')]).toEqual([n, registre[n].sha256]);
      const m = lirePaquet(await decompresser(deBase64(t)), paquetMetier(n), t.length);
      expect([n, refusMetier(m), t.length <= PRES.OCTETS, m.gpu <= PRES.TEXTURES - DEHORS]).toEqual([n, '', true, true]);
    }
  });
});

const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0, env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
const banc = (racine, ...m) => { const r = spawnSync('python3', [path.join(racine, COMMUN, 'banc_metier.py'), '--json', ...m], { encoding: 'utf8', env: { ...env, LIEUX_RACINE: racine } }); return { code: r.status, d: JSON.parse(r.stdout || '{}'), err: r.stderr }; };

describe.skipIf(!outils)('T776 : les démonstrations et l\'outil', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't776-'));
  const f = q => path.join(tmp, q), lire = q => fs.readFileSync(f(q), 'utf8'), module_ = f(`${COMMUN}/metier_zzz.py`), paquet = 'client/public/zones/metier-zzz-v1.txt';
  const git = (...a) => expect(spawnSync('git', ['-c', 'user.name=essai', '-c', 'user.email=essai@invalid', '-c', 'commit.gpgsign=false', '-C', tmp, ...a]).status).toBe(0);
  const lieu = () => { const r = spawnSync('python3', [f('tools/lieux/lieu.py'), '--metier', 'zzz'], { encoding: 'utf8', env: { ...env, LIEUX_RACINE: tmp } }); expect([r.status, r.stderr]).toEqual([0, '']); return r.stdout; };
  let source = '';
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map', 'shared', 'client/public/zones']) fs.cpSync(path.join(DEPOT, d), f(d), { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) });
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'base'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    source = lire(`${COMMUN}/metier_boulangerie.py`).replace("NOM = 'boulangerie'", "NOM = 'zzz'");
    fs.writeFileSync(module_, source);
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('les démonstrations de chaque métier tiennent les bornes, et leurs pièces existent', () => {
    const r = banc(DEPOT);
    expect(Object.keys(r.d).sort()).toEqual(noms.sort());
    for (const n of noms) expect([n, r.d[n].defauts]).toEqual([n, []]);
  }, 240000);
  it('un métier sans adresse : --metier le bâtit, le refait tant qu\'il n\'est pas en ligne, et le banc l\'accepte', () => {
    expect(lieu()).toContain('aucune adresse');
    const v1 = lire(paquet);
    expect(lire(`${COMMUN}/metiers.json`)).toContain('"zzz": {"version": 1'); expect(lire('shared/lieux/metiers.ts')).toMatch(/zzz'?: 1,/);
    fs.writeFileSync(module_, source + "PIECES['miche'], PIECES['caisse'] = PIECES['caisse'], PIECES['miche']\n");
    lieu();
    expect(lire(paquet)).not.toBe(v1); expect(fs.existsSync(f(paquet.replace('v1', 'v2')))).toBe(false);
    fs.writeFileSync(module_, source); lieu();
    expect(lire(paquet)).toBe(v1); expect(banc(tmp, 'zzz')).toMatchObject({ code: 0, d: { zzz: { defauts: [] } } });
  }, 240000);
  it('rouge : une pièce qui n\'existe pas, puis une boutique trop lourde', () => {
    const rouge = (ajout, attendu) => { fs.writeFileSync(module_, source + ajout); const r = banc(tmp, 'zzz'); expect([r.code, r.d.zzz.defauts.join(' | ')]).toEqual([1, expect.stringMatching(attendu)]); };
    rouge("DEMOS['etroite']['pieces'].append(('brioche-fantome', 1.0, -1.0, 1.0))\n", /pièces inconnues de PIECES : brioche-fantome/);
    rouge("DEMOS['large']['pieces'] += [('gradin-miches', 5.0, -0.42, ETAL)] * 40\n", /large : \d+ triangles dedans, au plus 4500.*large : \d+ triangles, au plus 6000/);
  }, 240000);
});
