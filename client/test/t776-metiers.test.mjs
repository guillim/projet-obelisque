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

  // T1062 : un essai par métier. Tous d'un trait, ils auraient dépassé le délai de 600 s vers 35 métiers ; ici chacun a le sien, et l'échec le nomme
  it('le banc sans nom prend tous les métiers livrés', () => {
    const r = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, '${path.join(DEPOT, COMMUN)}')\nimport fiches\nprint(json.dumps(fiches.modules_metiers()))`], { encoding: 'utf8', env });
    expect([r.status, r.stderr]).toEqual([0, '']); expect(JSON.parse(r.stdout).sort()).toEqual([...noms].sort());
  });
  it.each(noms)('les démonstrations tiennent les bornes, et leurs pièces existent : %s', n => {
    const r = banc(DEPOT, n);
    expect([r.code, Object.keys(r.d), r.d[n]?.defauts, r.err]).toEqual([0, [n], [], '']); expect(Object.keys(r.d[n].demos).sort()).toEqual(['etroite', 'large']);
  }, 120000);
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
  // T850 : la relecture a trouvé les chaises du café dos à leur table, dossier dans le plateau ; une montre noyée dans son socle
  it('la sonde : les chaises du café dos à leur table, un dossier dans le plateau, un pied noyé ; rien à redire quand tout est posé juste', () => {
    const sonder = (metier, largeur, pieces) => { const r = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, '${path.join(DEPOT, COMMUN)}')\nimport banc_metier as B, metier_${metier} as M\nprint(json.dumps(B.sonder(M, dict(largeur=${largeur}, salle={}, pieces=[${pieces}])), ensure_ascii=False))`], { encoding: 'utf8', env }); expect(r.stderr).toBe(''); return JSON.parse(r.stdout).join(' | '); };
    const cafe = g => sonder('cafe', 3, `('table-chene', 1.5, -1.5, M.SOL, 3), ('creme', 1.5, -1.5, M.T), ('chaise-chene', 0.97, -1.53, M.SOL, ${-90 * g}), ('chaise-chene', 2.03, -1.47, M.SOL, ${90 * g})`);
    expect(cafe(1)).toMatch(/table-chene \S+ \S+ \S+ traverse chaise-chene.*chaise-chene \(0\.97.* tourne le dos à table-chene.*chaise-chene \(2\.03.* tourne le dos à table-chene/);
    expect(cafe(-1)).toBe('');
    const montre = h => sonder('bijoux', 3, `('socle-3', 1.5, -1.5, 0.86), ('montre-acier', 1.5, -1.48, 0.86 + ${h})`);
    expect(montre(0.3)).toMatch(/montre-acier .* est enfoncé dans socle-3/); expect(montre(0.32)).toBe('');
  }, 120000);
  // B1230 (relecture de T840 à T845 et T850) : ce que la sonde laissait passer. Chaque règle : la faute, puis la même pose juste
  const SONDER = (metier, cas, avant = '') => { const r = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, '${path.join(DEPOT, COMMUN)}')\nimport banc_metier as B, metier_${metier} as M\n${avant}\nprint(json.dumps([B.sonder(M, dict(dict(largeur=6, salle={}), **q)) for q in (${cas.join(', ')},)], ensure_ascii=False))`], { encoding: 'utf8', env }); expect([r.status, r.stderr]).toEqual([0, '']); return JSON.parse(r.stdout).map(l => l.join(' | ')); };
  it('la sonde : un canapé ou un club dos à la table, un siège non déclaré, un tabouret qui ne se contrôle pas', () => {
    const p = q => `dict(salle=dict(style='charme'), pieces=[('table-basse', 3, -1.4, M.SOL), ${q}])`;
    const [club, clubBon, canape, canapeBon] = SONDER('hotel', [p("('club', 4, -1.4, M.SOL, 90)"), p("('club', 4, -1.4, M.SOL, -90)"), p("('canape', 3, -2.3, M.SOL, 180)"), p("('canape', 3, -2.3, M.SOL)")]);
    expect([club, canape]).toEqual([expect.stringMatching(/club .* tourne le dos à table-basse/), expect.stringMatching(/canape .* tourne le dos à table-basse/)]); expect([clubBon, canapeBon]).toEqual(['', '']);
    const [oubli] = SONDER('hotel', [p('')], "del M.SIEGES['club']; M.PIECES['tabouret-neuf'] = M.PIECES['club']"); expect(oubli).toMatch(/club/); expect(oubli).toMatch(/tabouret-neuf/);
    // un tabouret n'a pas de face : déclaré `None`, il passe dans tous les sens
    expect(SONDER('cafe', [0, 90, 180].map(a => `dict(salle={}, pieces=[('tabouret', 1.5, -1.2, M.SOL, ${a})])`))).toEqual(['', '', '']);
  }, 120000);
  it('la sonde : un cageot enfoncé de 10 cm ou levé de 15 cm, une pièce qui flotte', () => {
    const [juste, bas, haut] = SONDER('epicerie', [0, -0.1, 0.15].map(h => `dict(M.DEMOS['etroite'], pieces=[(n, s, d, z + (${h} if k == 0 else 0), *a) for k, (n, s, d, z, *a) in enumerate(M.DEMOS['etroite']['pieces'])])`));
    expect(juste).toBe(''); expect(bas).toMatch(/cageot-\S+ .*(enfoncé|traverse)/); expect(haut).toMatch(/cageot-\S+ .*(flotte|traverse|enfoncé)/);
  }, 120000);
  it('la sonde : la porte barrée par une pièce, un étal ou un comptoir', () => {
    const porte = q => `dict(porte=(2, 3.2), ${q})`;
    const [rien, piece, etal, comptoir] = SONDER('epicerie', [porte('pieces=[]'), porte("pieces=[('sac-lentilles', 2.6, -0.4, M.SOL)]"), porte('pieces=[], salle=dict(etals=((1.5, 3.6, -0.2, 0.5, 2),))'), porte('pieces=[], salle=dict(comptoir=(1.5, 4))')]);
    expect(piece).toMatch(/sac-lentilles .*en travers de la porte/); expect(etal).toMatch(/en travers de la porte/);
    // un comptoir face à la porte laisse 1,4 m : admis. Le même, s'il fallait 1,6 m : vu
    expect([rien, comptoir]).toEqual(['', '']); expect(SONDER('epicerie', [porte('pieces=[], salle=dict(comptoir=(1.5, 4))')], 'import sonde_metier as SO; SO.COMPTOIR = 1.6')[0]).toMatch(/comptoir.*en travers de la porte/);
  }, 120000);
  it('la sonde : une pièce murale face au mur, ou décollée', () => {
    const [juste, retourne, loin] = SONDER('epicerie', ["('carte', 3, M.PLAT, 1.8)", "('carte', 3, M.PLAT, 1.8, 180)", "('carte', 3, M.PLAT + 0.1, 1.8)"].map(q => `dict(pieces=[${q}])`));
    expect(juste).toBe(''); expect(retourne).toMatch(/carte .* est face au mur/); expect(loin).toMatch(/carte .* est à 1\d cm du mur/);
  }, 120000);
  it('la sonde d\'une adresse d\'un lieu : juste chez Paulo, rouge dès qu\'une pièce y est retournée', () => {
    const sonde = () => { const r = spawnSync('python3', [f(`${COMMUN}/banc_metier.py`), '--json', '--adresse', 'malesherbes', 'paulino'], { encoding: 'utf8', env: { ...env, LIEUX_RACINE: tmp } }); return [r.status, r.stdout, r.stderr]; };
    const [code, dit] = sonde(); expect([code, dit]).toEqual([0, expect.stringContaining('paulino')]);
    const q = 'tools/lieux/commun/metier_boulangerie.py', avant = lire(q); fs.writeFileSync(f(q), avant + "\n_poser = poser\ndef poser(A, L): _poser(A, [*L, ('caisse', 2.0, -0.3, 1.9)])\n");
    const faute = sonde(); fs.writeFileSync(f(q), avant); expect([faute[0], faute[1]]).toEqual([1, expect.stringMatching(/caisse/)]);
  }, 120000);
  it('rouge : une pièce qui n\'existe pas, puis une boutique trop lourde', () => {
    const rouge = (ajout, attendu) => { fs.writeFileSync(module_, source + ajout); const r = banc(tmp, 'zzz'); expect([r.code, r.d.zzz.defauts.join(' | ')]).toEqual([1, expect.stringMatching(attendu)]); };
    rouge("DEMOS['etroite']['pieces'].append(('brioche-fantome', 1.0, -1.0, 1.0))\n", /pièces inconnues de PIECES : brioche-fantome/);
    rouge("DEMOS['large']['pieces'] += [('gradin-miches', 5.0, -0.42, ETAL)] * 40\n", /large : \d+ triangles dedans, au plus 4500.*large : \d+ triangles, au plus 6000/);
  }, 240000);
});
