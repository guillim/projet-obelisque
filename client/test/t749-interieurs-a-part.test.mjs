// T749 (docs/lieux/devantures-hd.md, « Intérieurs à part ») : une boutique marquée `aPart` dans sa fiche n'est jamais rebâtie sans ordre nommé.
// Trois étages : les fiches publiées, sans rien lancer ; la règle de `fiches.py` sur une fiche d'essai, python3 seul ; l'outil entier sur une copie
// du dépôt, là où numpy et pillow sont (la machine de GitHub n'a pas numpy : c'est là que l'on bâtit des lieux).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { deflateSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const DEPOT = path.resolve(__dirname, '../..'), sha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't749-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));
const lire = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const ecrire = (f, c) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof c === 'string' ? c : JSON.stringify(c, null, 1)); };

/** Ce qui ne va pas dans les boutiques marquées d'un arbre : [] quand tout est tenu. */
function fautes(racine) {
  const l = [], dos = path.join(racine, 'tools/lieux');
  for (const nom of fs.readdirSync(dos)) {
    const f = path.join(dos, nom, 'fiche.json'); if (!fs.existsSync(f)) continue;
    for (const p of lire(f).paquet.pres ?? []) {
      if (!('aPart' in p)) continue;
      const q = path.join(racine, 'client/public/zones', `${nom}-pres-${p.cle}-v${p.version}.txt`);
      if ('metier' in p) l.push(`${p.cle} : métier`);
      if (!p.aPart.demande || !p.aPart.date) l.push(`${p.cle} : demande`);
      if (!fs.existsSync(q)) l.push(`${p.cle} : absent`); else if (sha(q) !== p.aPart.sha256) l.push(`${p.cle} : empreinte`);
      // B1115 : son entrée est celle avec laquelle son paquet a été bâti
      const v = path.join(dos, nom, `a-part-${p.cle}.json`), { aPart, metier, ...ici } = p;
      if (!fs.existsSync(v)) l.push(`${p.cle} : verrou`); else if (!isDeepStrictEqual(lire(v).fiche, ici)) l.push(`${p.cle} : fiche`);
    }
  }
  return l;
}

it('les fiches publiées : chaque intérieur à part n\'a pas de métier, son paquet est là, à l\'empreinte de sa marque', () => {
  expect(fautes(DEPOT)).toEqual([]);
});

/** Un arbre d'une boutique marquée, `t`, dans `essai`. */
function arbre(nom, f = () => {}) {
  const r = path.join(tmp, nom), paquet = path.join(r, 'client/public/zones/essai-pres-t-v1.txt'); ecrire(paquet, 'paquet de la boutique');
  const p = { cle: 't', version: 1, x: 0, y: 0, nx: 1, ny: 0, demi: 4, haut: 3, aPart: { demande: 'une autre vitrine', date: '2026-12-29', sha256: sha(paquet) } };
  const { aPart, ...place } = p, verrou = path.join(r, 'tools/lieux/essai/a-part-t.json'); ecrire(verrou, { fiche: place, sources: {} });
  const fiche = { rang: 1, paquet: { version: 1, pres: [p] } }; f(p, paquet, verrou);
  ecrire(path.join(r, 'tools/lieux/essai/fiche.json'), fiche); ecrire(path.join(r, 'tools/lieux/commun/metiers.json'), { boulangerie: { version: 1 } });
  return r;
}
const py = (racine, code) => spawnSync('python3', ['-c', `import sys; sys.path.insert(0, sys.argv[1]); import fiches as F\n${code}`, path.join(DEPOT, 'tools/lieux/commun')],
  { encoding: 'utf8', env: { ...process.env, LIEUX_RACINE: racine, PYTHONDONTWRITEBYTECODE: '1' } });
const verifier = (r, refaire = '()') => py(r, `print(F.verifier_a_part('essai', F.fiche('essai'), ${refaire}, True))`);

describe('la règle, sur une fiche d\'essai', () => {
  const CAS = [
    ['métier', p => { p.metier = 'boulangerie'; }, /a encore `metier`/],
    ['demande', p => { delete p.aPart.demande; }, /demande du propriétaire/],
    ['absent', (p, f) => fs.rmSync(f), /t : essai-pres-t-v1\.txt manque/],
    ['empreinte', (p, f) => fs.appendFileSync(f, 'x'), /n'est pas le paquet de sa marque/],
    ['verrou', (p, f, v) => fs.rmSync(v), /a-part-t\.json manque/],
    // B1115 : déplacée, élargie, rehaussée, tournée, ou un champ de plus : le paquet, lui, est resté celui d'avant
    ['fiche', p => { p.x = 12; }, /\(x : 0 à la construction, 12 dans la fiche\).*--refaire-a-part t/],
  ];
  it('en règle : la boutique est gardée ; nommée, elle ne l\'est plus', () => {
    const r = arbre('bon'); expect(fautes(r)).toEqual([]);
    expect(verifier(r).stdout.trim()).toBe("['t']"); expect(verifier(r, "['t']").stdout.trim()).toBe('[]');
    expect(verifier(r, "['u']").stderr).toContain('aucune boutique à part');
  });
  it.each(CAS)('%s : l\'essai le voit, et l\'outil refuse', (nom, casser, message) => {
    const r = arbre(nom, casser); expect(fautes(r)).toEqual([`t : ${nom}`]);
    const q = verifier(r); expect(q.status).toBe(1); expect(q.stderr).toMatch(message);
  });
  it.each(['y', 'demi', 'haut', 'nx', 'version', 'octetsMax'])('fiche : `%s` changé, l\'outil refuse, et le catalogue aussi', champ => {
    const r = arbre(`champ-${champ}`, p => { p[champ] = champ === 'nx' ? -1 : (p[champ] ?? 0) + 2; });
    for (const q of [verifier(r), py(r, "F.verifier_place('essai', F.fiche('essai')['paquet']['pres'][0])")]) { expect(q.status).toBe(1); expect(q.stderr).toContain(`(${champ} : `); }
  });
  it('l\'empreinte s\'écrit dans la marque de la boutique nommée, et nulle part ailleurs', () => {
    const r = arbre('noter'), f = path.join(r, 'tools/lieux/essai/fiche.json');
    const texte = v => `{"rang": 1, "paquet": {"version": 1, "pres": [\n  {"cle": "u", "aPart": {"demande": "a {b}", "date": "d", "sha256": "${v[0]}"}},\n  {"cle": "t", "aPart": {${v[1]}"demande": "c", "date": "d"}}\n]}}\n`;
    ecrire(f, texte(['vieux', ''])); expect(py(r, "F.noter_a_part('essai', 't', 'neuf')").status).toBe(0);
    expect(fs.readFileSync(f, 'utf8')).toBe(texte(['vieux', '"sha256": "neuf", ']));
    expect(py(r, "F.noter_a_part('essai', 'u', 'autre')").status).toBe(0);
    expect(fs.readFileSync(f, 'utf8')).toBe(texte(['autre', '"sha256": "neuf", ']));
  });
});

describe('un métier et ses adresses, sur des fiches d\'essai (T749, relecture)', () => {
  const paquet = d => { const j = Buffer.from(JSON.stringify(d)), n = Buffer.alloc(8); n.write('ZON1'); n.writeUInt32LE(j.length, 4); const b = Buffer.concat([n, j]), t = Buffer.alloc(4); t.writeUInt32LE(b.length); return Buffer.concat([t, deflateSync(b)]).toString('base64'); };
  const dire = r => py(r, "F.verifier_versions('boulangerie')");
  it('adresses bâties pour une autre version du métier : refus, chacune nommée, d\'un lieu à l\'autre ; ni la montée en version, ni la nouvelle, ni la boutique à part', () => {
    const r = path.join(tmp, 'versions'), z = path.join(r, 'client/public/zones'), une = (cle, version, o = { metier: 'boulangerie' }) => ({ cle, version, ...o });
    ecrire(path.join(r, 'tools/lieux/commun/metiers.json'), { boulangerie: { version: 2 }, restaurant: { version: 1 } });
    const fiches = l => { for (const [n, pres] of Object.entries(l)) ecrire(path.join(r, 'tools/lieux', n, 'fiche.json'), { rang: 1, paquet: { version: 1, pres } }); };
    fiches({ a: [une('p', 3), une('q', 1), une('r', 1, { aPart: {} }), une('s', 1, { metier: 'restaurant' })], b: [une('p', 1), une('t', 1)] });
    for (const [f, v] of [['a-pres-p-v3', 1], ['a-pres-q-v1', 2], ['b-pres-p-v1', 1]]) ecrire(path.join(z, `${f}.txt`), paquet({ metier: { nom: 'boulangerie', version: v } }));
    ecrire(path.join(z, 'a-pres-s-v1.txt'), paquet({ metier: { nom: 'restaurant', version: 7 } }));
    const q = dire(r); expect(q.status).toBe(1); expect(q.stderr).toContain('a : p (v3, faite pour boulangerie v1) ; b : p (v1, faite pour boulangerie v1)'); expect(q.stderr).not.toMatch(/a : [qrs]|b : t/);
    fiches({ a: [une('p', 4), une('q', 1)], b: [une('p', 2)] }); expect(dire(r).status).toBe(0);
  });
  it('un paquet est en ligne quand `origin/main` le porte ; sans Git pour le dire, dès qu\'il est là', () => {
    const r = path.join(tmp, 'ligne'), z = 'client/public/zones', git = (...a) => { const q = spawnSync('git', ['-C', r, '-c', 'user.name=essai', '-c', 'user.email=essai@users.noreply.github.com', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }); expect(q.status, q.stderr).toBe(0); };
    const lu = f => py(r, `print(F.en_ligne('${f}'))`).stdout.trim();
    ecrire(path.join(r, z, 'x.txt'), 'publie'); expect(lu('x.txt')).toBe("b'publie'"); expect(lu('y.txt')).toBe('None');
    git('init', '-q'); expect(lu('x.txt')).toBe("b'publie'");
    git('add', z); git('commit', '-qm', 'essai'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    ecrire(path.join(r, z, 'y.txt'), 'en chantier'); expect(lu('y.txt')).toBe('None');
    // refait ou effacé ici, c'est toujours celui d'origin/main que les téléphones ont
    ecrire(path.join(r, z, 'x.txt'), 'autre'); expect(lu('x.txt')).toBe("b'publie'"); fs.rmSync(path.join(r, z, 'x.txt')); expect(lu('x.txt')).toBe("b'publie'");
  });
  it('l\'empreinte notée dans la marque ne fait pas dire « à refaire » ; tout autre changement de la fiche, si', () => {
    const r = arbre('refaire'), f = path.join(r, 'tools/lieux/essai/fiche.json'), etat = () => py(r, `import tournee as T; print(sorted((k[-10:], v.hex()) for k, v in T.etat([F.LIEUX]).items()))`).stdout;
    const nue = lire(f); delete nue.paquet.pres[0].aPart.sha256; ecrire(f, nue); const avant = etat(); expect(avant).toContain('fiche.json');
    for (const e of ['un', 'deux']) { py(r, `F.noter_a_part('essai', 't', '${e}')`); expect(lire(f).paquet.pres[0].aPart.sha256).toBe(e); expect(etat()).toBe(avant); }
    const d = lire(f); d.paquet.pres[0].version = 2; ecrire(f, d); expect(etat()).not.toBe(avant);
  });
});

const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
describe.skipIf(!outils)('l\'outil entier, sur une copie du dépôt et des boutiques d\'essai', () => {
  const PRES = 'tools/lieux/havre/pres.py', BO = 'tools/lieux/commun/metier_boulangerie.py', METIERS = 'tools/lieux/commun/metiers.json', Z = 'client/public/zones';
  const env = r => ({ ...process.env, LIEUX_RACINE: r, PYTHONDONTWRITEBYTECODE: '1' });
  let modele, V;
  /** La rue du Havre et de quoi la bâtir, ailleurs : son paquet et ses coupes, mais des boutiques d'essai (devantures-essai.py). */
  beforeAll(() => {
    modele = path.join(tmp, 'modele'); const sans = { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) };
    for (const d of ['tools/lieux', 'tools/map']) fs.cpSync(path.join(DEPOT, d), path.join(modele, d), sans);
    V = lire(path.join(modele, METIERS)).boulangerie.version; const f = path.join(modele, 'tools/lieux/havre/fiche.json'), d = lire(f);
    for (const n of fs.readdirSync(path.join(modele, 'tools/lieux'))) { const g = path.join(modele, 'tools/lieux', n, 'fiche.json'); if (n !== 'havre' && fs.existsSync(g)) { const e = lire(g); if (e.paquet.pres) { e.paquet.pres = []; ecrire(g, e); } } }
    const n = { nx: 0.81212, ny: 0.5835, version: 1 };
    d.paquet.pres = [{ cle: 'temoin', x: -64.827, y: 1077.747, ...n, demi: 4.2, haut: 3.5 }, { cle: 'une', metier: 'boulangerie', x: -71.275, y: 1086.723, ...n, demi: 4.2, haut: 3.5 }, { cle: 'deux', metier: 'boulangerie', x: -77.461, y: 1095.332, ...n, demi: 4.2, haut: 3.5 }]; ecrire(f, d);
    for (const q of [`havre-v${d.paquet.version}.txt`, `metier-boulangerie-v${V}.txt`]) { fs.mkdirSync(path.join(modele, Z), { recursive: true }); fs.copyFileSync(path.join(DEPOT, Z, q), path.join(modele, Z, q)); }
    fs.copyFileSync(path.join(__dirname, 'devantures-essai.py'), path.join(modele, PRES)); fs.mkdirSync(path.join(modele, 'shared/lieux'), { recursive: true });
    const q = spawnSync('python3', [path.join(modele, 'tools/lieux/lieu.py'), 'havre', '--pres'], { encoding: 'utf8', env: env(modele) }); expect(q.status, q.stderr).toBe(0);
  }, 180_000);
  function copie(nom) {
    const r = path.join(tmp, nom); fs.cpSync(modele, r, { recursive: true });
    const C = {
      r, z: path.join(r, Z), fiche: path.join(r, 'tools/lieux/havre/fiche.json'), metier: v => path.join(r, Z, `metier-boulangerie-v${v}.txt`),
      paquet: (cle, v = 1) => path.join(r, Z, `havre-pres-${cle}-v${v}.txt`),
      changer(f, a, b) { const q = path.join(r, f), t = fs.readFileSync(q, 'utf8'); expect(t).toMatch(a); fs.writeFileSync(q, t.replace(a, b)); },
      entrees(f) { const d = lire(C.fiche); for (const p of d.paquet.pres) f(p); ecrire(C.fiche, d); },
      marquer(cle, f = () => {}) { C.entrees(p => { if (p.cle === cle) { p.aPart = { demande: 'une autre vitrine', date: '2026-12-29' }; f(p); } }); },
      entree: cle => lire(C.fiche).paquet.pres.find(p => p.cle === cle), metiers: f => { const d = lire(path.join(r, METIERS)); f(d.boulangerie); ecrire(path.join(r, METIERS), d); },
      tout: () => Object.fromEntries(fs.readdirSync(path.join(r, Z)).map(f => [f, sha(path.join(r, Z, f))])),
      outil: (...a) => spawnSync('python3', [path.join(r, 'tools/lieux/lieu.py'), 'havre', ...a], { encoding: 'utf8', env: env(r) }),
    };
    return C;
  }
  const mie = C => C.changer(BO, /'c-mie': \((\d+)/, (_, n) => `'c-mie': (${255 - n}`);

  it('B1109, B1115 : rebâtir une boutique à part après un changement du métier, ou la déplacer, ne passe pas sans le dire', () => {
    const C = copie('b1109'), f = C.paquet('une', 2); C.changer(PRES, 'A_PART = False', 'A_PART = True'); C.marquer('une', p => { delete p.metier; p.version = 2; });
    let q = C.outil('--pres', '--refaire-a-part', 'une'); expect(q.status, q.stderr).toBe(0); const avant = fs.readFileSync(f);
    // l'ordre seul, rien n'ayant changé : il passe, au même octet
    q = C.outil('--pres', '--refaire-a-part', 'une'); expect(q.status, q.stderr).toBe(0); expect(fs.readFileSync(f).equals(avant)).toBe(true);
    // B1115 : déplacée ou élargie, ni la coupe du lieu ni le catalogue ne la suivent sans que son paquet soit rebâti
    const fiche = fs.readFileSync(C.fiche, 'utf8'); let tout = C.tout();
    for (const champ of ['x', 'demi']) {
      C.entrees(p => { if (p.cle === 'une') p[champ] += 0.5; });
      for (const a of [['--pres'], ['--catalogue']]) { q = C.outil(...a); expect(q.status).toBe(1); expect(q.stderr).toContain(`intérieur à part une : son paquet n'a pas été bâti pour cette fiche (${champ} : `); }
      expect(C.tout()).toEqual(tout); fs.writeFileSync(C.fiche, fiche);
    }
    // B1109 : une teinte du métier change ; son dehors aussi est à reprendre
    mie(C); C.metiers(m => { m.version = V + 1; }); C.entrees(p => { if (p.metier) p.version = 2; });
    tout = C.tout(); q = C.outil('--pres', '--refaire-a-part', 'une'); expect(q.status).toBe(1);
    expect(q.stderr).toContain(`ont changé depuis son paquet : ${BO}.`); expect(q.stderr).toContain('--accepter-les-changements'); expect(C.tout()).toEqual(tout); expect(fs.readFileSync(f).equals(avant)).toBe(true);
    q = C.outil('--pres', '--refaire-a-part', 'une', '--accepter-les-changements'); expect(q.status, q.stderr).toBe(0); expect(fs.readFileSync(f).equals(avant)).toBe(false); expect(fautes(C.r)).toEqual([]);
    // le verrou est à jour : l'ordre seul repasse
    q = C.outil('--pres', '--refaire-a-part', 'une'); expect(q.status, q.stderr).toBe(0);
  }, 180_000);

  it('métier en nouvelle version et recette retouchée : la marquée reste à l\'octet près, jusqu\'à l\'ordre nommé ; altérée ou effacée, tout s\'arrête', () => {
    const C = copie('fige'), f = C.paquet('temoin'), avant = fs.readFileSync(f);
    C.marquer('temoin'); const marquee = C.outil('--pres', '--refaire-a-part', 'temoin'); expect(marquee.status, marquee.stderr).toBe(0); expect(fs.readFileSync(f).equals(avant)).toBe(true); C.changer(PRES, 'TEINTE = (60, 90, 70)', 'TEINTE = (120, 40, 30)'); mie(C); C.metiers(m => { m.version = V + 1; });
    // T749 (relecture) : les adresses restées à leur version : rien n'est écrit, chacune est nommée
    let tout = C.tout(), q = C.outil('--pres'); expect(q.status).toBe(1); expect(q.stderr).toMatch(/havre : une \(v1, .*havre : deux \(v1, /); expect(C.tout()).toEqual(tout);
    C.entrees(p => { if (p.metier) p.version = 2; });
    q = C.outil('--pres'); expect(q.stderr + q.stdout).toContain('temoin : intérieur à part (une autre vitrine, 2026-12-29), gardé tel quel'); expect(q.status).toBe(0);
    expect(fs.readFileSync(f).equals(avant)).toBe(true); expect(fs.existsSync(C.metier(V + 1))).toBe(true); for (const c of ['une', 'deux']) expect(sha(C.paquet(c, 2))).not.toBe(sha(C.paquet(c)));
    // toujours coupée du lieu, toujours au catalogue, sans la marque
    expect(q.stdout).toMatch(/cèdent \{'temoin': \{'havre-/); const cat = fs.readFileSync(path.join(C.r, 'shared/lieux/havre.ts'), 'utf8'); expect(cat).toContain('temoin'); expect(cat).not.toContain('aPart');
    expect(Object.keys(lire(path.join(C.r, 'tools/lieux/havre/empreinte.json')).pres)).toContain('havre-pres-temoin-v1.txt');
    // le métier a changé et la recette de la rue l'importe : l'ordre nommé seul ne suffit plus (B1109)
    q = C.outil('--pres', '--refaire-a-part', 'temoin'); expect(q.status).toBe(1); expect(fs.readFileSync(f).equals(avant)).toBe(true);
    q = C.outil('--pres', '--refaire-a-part', 'temoin', '--accepter-les-changements'); expect(q.status, q.stderr).toBe(0); expect(fs.readFileSync(f).equals(avant)).toBe(false); expect(q.stdout).not.toContain('à refaire');
    expect(C.entree('temoin').aPart.sha256).toBe(sha(f)); expect(fautes(C.r)).toEqual([]);
    fs.appendFileSync(f, 'A'); tout = C.tout(); C.changer(PRES, 'TEINTE = (120, 40, 30)', 'TEINTE = (20, 40, 130)');
    q = C.outil('--pres'); expect(q.status).toBe(1); expect(q.stderr).toContain('pas le paquet de sa marque'); expect(C.tout()).toEqual(tout);
    fs.rmSync(f); q = C.outil('--pres'); expect(q.status).toBe(1); expect(q.stderr).toContain('manque'); expect(fs.existsSync(f)).toBe(false);
  }, 180_000);

  it('une standard devient à part : les matières et les pièces du métier dans son atlas, dans les bornes', () => {
    const C = copie('passe'); C.changer(PRES, 'A_PART = False', 'A_PART = True'); C.marquer('une', p => { delete p.metier; p.version = 2; });
    let q = C.outil('--pres'); expect(q.status).toBe(1); expect(q.stderr).toContain('manque'); expect(fs.existsSync(C.paquet('une', 2))).toBe(false);
    q = C.outil('--pres', '--refaire-a-part', 'une'); expect(q.status, q.stderr).toBe(0);
    // les pièces posées sont dans son paquet : plus de 4 000 triangles à elles seules
    const tri = c => Number(new RegExp(`^${c} : (\\d+) triangles`, 'm').exec(q.stdout)[1]); expect(tri('une')).toBeGreaterThan(4000 + tri('temoin') - 1500); expect(tri('une')).toBeLessThanOrEqual(6000);
    expect(C.entree('une').aPart.sha256).toBe(sha(C.paquet('une', 2))); expect(fautes(C.r)).toEqual([]); expect(q.stdout).not.toContain('à refaire');
  }, 180_000);

  it('un métier d\'une seule adresse : en ligne, il ne change pas sous le même nom ; pas encore en ligne, il se refait librement', () => {
    const C = copie('seule'), git = (...a) => { const q = spawnSync('git', ['-C', C.r, '-c', 'user.name=essai', '-c', 'user.email=essai@users.noreply.github.com', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }); expect(q.status, q.stderr).toBe(0); };
    const d = lire(C.fiche); d.paquet.pres = d.paquet.pres.filter(p => p.cle !== 'deux'); ecrire(C.fiche, d); fs.rmSync(C.paquet('deux')); mie(C);
    git('init', '-q'); git('add', Z); git('commit', '-qm', 'en ligne'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    const tout = C.tout(); let q = C.outil('--pres'); expect(q.status).toBe(1); expect(q.stderr).toContain('il est déjà en ligne'); expect(C.tout()).toEqual(tout);
    git('rm', '-q', '--cached', `${Z}/metier-boulangerie-v${V}.txt`); git('commit', '-qm', 'pas en ligne'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    q = C.outil('--pres'); expect(q.status, q.stderr).toBe(0); expect(sha(C.metier(V))).not.toBe(tout[`metier-boulangerie-v${V}.txt`]); expect(lire(path.join(C.r, METIERS)).boulangerie.sha256).toBe(sha(C.metier(V)));
  }, 180_000);

  it('T758 : `--metier` monte les versions en ligne et rebâtit le métier, ses adresses et leurs lieux, photos comprises ; relancé, il ne monte plus rien ; l\'intérieur à part garde ses octets ; `--pres` monte seul celles de son lieu', () => {
    const C = copie('commande'), git = (...a) => { const q = spawnSync('git', ['-C', C.r, '-c', 'user.name=essai', '-c', 'user.email=essai@users.noreply.github.com', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }); expect(q.status, q.stderr).toBe(0); };
    const metier = () => spawnSync('python3', [path.join(C.r, 'tools/lieux/lieu.py'), '--metier', 'boulangerie'], { encoding: 'utf8', env: env(C.r) }), enLigne = () => { git('add', Z); git('commit', '-qm', 'en ligne'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); };
    const simple = () => lire(path.join(C.r, 'tools/lieux/havre/simple.json')), v0 = lire(C.fiche).paquet.version, lieu = v => `havre-v${v}.txt`;
    C.marquer('temoin'); let q = C.outil('--pres', '--refaire-a-part', 'temoin'); expect(q.status, q.stderr).toBe(0); git('init', '-q'); enLigne(); const avant = C.tout(), marque = simple().marque;
    mie(C); q = metier(); expect(q.status, q.stderr).toBe(0); let t = C.tout();
    expect(lire(path.join(C.r, METIERS)).boulangerie).toEqual({ version: V + 1, sha256: t[`metier-boulangerie-v${V + 1}.txt`] }); expect(['temoin', 'une', 'deux'].map(c => C.entree(c).version)).toEqual([1, 2, 2]); expect(lire(C.fiche).paquet.version).toBe(v0 + 1);
    expect(t['havre-pres-temoin-v1.txt']).toBe(avant['havre-pres-temoin-v1.txt']); expect(Object.keys(t).sort()).toEqual([lieu(v0 + 1), `metier-boulangerie-v${V + 1}.txt`, ...['deux-v2', 'temoin-v1', 'une-v2'].map(c => `havre-pres-${c}.txt`)].sort());
    // la photo de la devanture simple a été refaite d'après ce métier-là
    expect(simple().marque).not.toBe(marque); expect(simple().hd.une).toEqual({ 'havre-pres-une-v2.txt': t['havre-pres-une-v2.txt'], [`metier-boulangerie-v${V + 1}.txt`]: t[`metier-boulangerie-v${V + 1}.txt`] });
    expect(q.stdout).toMatch(/versions montées : métier boulangerie v\d+ -> v\d+ ; .*havre, devanture deux v1 -> v2/); expect(fs.readFileSync(path.join(C.r, 'shared/lieux/havre.ts'), 'utf8')).toMatch(new RegExp(`version: ?${v0 + 1}\\b|"version": ?${v0 + 1}\\b`));
    q = metier(); expect(q.status, q.stderr).toBe(0); expect(q.stdout).toContain('versions montées : aucune'); expect(C.tout()).toEqual(t);
    enLigne(); C.changer(PRES, 'TEINTE = (60, 90, 70)', 'TEINTE = (120, 40, 30)'); q = C.outil('--pres'); expect(q.status, q.stderr).toBe(0); t = C.tout();
    expect(['temoin', 'une', 'deux'].map(c => C.entree(c).version)).toEqual([1, 3, 3]); expect(lire(C.fiche).paquet.version).toBe(v0 + 2); expect(t[`metier-boulangerie-v${V + 1}.txt`]).toBeTruthy(); expect(q.stdout).not.toContain('à refaire'); expect(fautes(C.r)).toEqual([]);
  }, 240_000);
});
