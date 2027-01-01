// T758 (docs/lieux/devantures-hd.md, « La devanture simple suit la HD ») : la devanture simple est la photo de la HD livrée, pas une autre ; son lieu
// n'en pèse pas plus que sans elle, et la refaire dix fois rend les mêmes octets.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import { aLaMain, autos, photographiees } from './pres-auto.mjs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const lieux = ZONES.filter(z => z.pres?.length), racine = new URL('../public/zones/', import.meta.url);
const sha = (...x) => { const h = crypto.createHash('sha256'); for (const v of x) h.update(v); return h.digest('hex'); };
const etat = nom => { try { return JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/simple.json`, import.meta.url), 'utf8')); } catch { return null; } };
const entre = (v, a, b) => v > Math.min(a, b) - 0.02 && v < Math.max(a, b) + 0.02;
const coupe = nom => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')).paquet.pres_coupe ?? {};
/** Les octets que la fiche d'un lieu accorde à ses photos (T962), 0 si elle n'en dit rien. */
const enPlus = nom => coupe(nom).octets_en_plus ?? 0;
/** Le triangle (s, d, z par sommet) est-il dans cette photo ? Baie : [s0, s1, z0, z1, plan] ; joue : [s, côté qu'elle regarde, avant, plan, z0, z1]. */
const dans = (b, q) => q.every(r => b.length === 6 ? Math.abs(r[0] - b[0]) < 0.03 && entre(r[1], b[2], b[3]) && entre(r[2], b[4], b[5]) : Math.abs(r[1] - b[4]) < 0.02 && entre(r[0], b[0], b[1]) && entre(r[2], b[2], b[3]));
/** Un paquet de lieu décodé : son document et ses tableaux. */
const ouvrir = t => { const v = inflateSync(Buffer.from(t.trim(), 'base64').subarray(4)), n = v.readUInt32LE(4); return { doc: JSON.parse(v.subarray(8, 8 + n)), b: v.subarray(8 + n) }; };
/** Tous les tableaux d'un paquet : [clé, place, octets] (avant_photos.py, `morceaux`). */
const morceaux = d => [...d.mailles.flatMap(m => [...Object.entries(m.att).map(([k, [o, n]]) => [`maille/${m.nom}/${k}`, o, 4 * n]), [`maille/${m.nom}/idx`, m.idx[0], (m.u32 ? 4 : 2) * m.idx[1]]]),
  ...d.tex.map(x => [`tex/${x.nom}`, ...x.o]), ...(d.inst ?? []).map(i => [`inst/${i.nom}`, i.poses[0], 4 * i.poses[1]])];
/** Le lieu d'avant ses photos, refait de sa source (`avant-photos.zon`) et du paquet livré : ce que l'outil relit avant de les refaire. */
function avantPhotos(nom, livre) {
  const v = inflateSync(fs.readFileSync(new URL(`../../tools/lieux/${nom}/avant-photos.zon`, import.meta.url))), n = v.readUInt32LE(4), j = v.subarray(8, 8 + n), s = JSON.parse(j); let o = 8 + n;
  const gardes = new Map(s.gardes.map(([k, l]) => [k, v.subarray(o, o += l)])), ici = new Map(morceaux(livre.doc).map(([k, p, l]) => [k, livre.b.subarray(p, p + l)])), b = Buffer.alloc(s.long);
  for (const [k, p] of morceaux(s.doc)) (gardes.get(k) ?? ici.get(k) ?? Buffer.alloc(0)).copy(b, p);
  return { doc: s.doc, b, texte: j.subarray('{"doc":'.length, j.lastIndexOf(',"long":')), sha256: s.sha256, gardes }; // le texte même : Python écrit 1.0, et l'empreinte est la sienne
}
/** Le poids d'un paquet tel que `annexe.ecrire` l'écrit (base64 de la longueur et du zlib de Python, niveau 9). */
const poids = brut => { const q = spawnSync('python3', ['-c', 'import sys, zlib; print(len(zlib.compress(sys.stdin.buffer.read(), 9)))'], { input: brut, encoding: 'utf8', maxBuffer: 1e6 }); expect(q.status, q.stderr).toBe(0); return Math.ceil((4 + Number(q.stdout)) / 3) * 4; };
const triangles = d => d.mailles.reduce((n, m) => n + m.tri, 0), textures = d => d.tex.reduce((n, x) => n + x.l * x.h * (x.c || 4), 0);
const texte = z => fs.readFileSync(new URL(nomPaquet(z), racine), 'utf8');

describe('T758 : la devanture simple suit la HD', () => {
  it('chaque lieu à devanture HD a ses photos, sans exception', () => {
    expect(lieux.filter(z => !etat(z.nom)).map(z => z.nom).sort()).toEqual([]);
  });

  // T1290 (demande du propriétaire, 31 déc.) : rue d'Amsterdam, l'échange des boutiques posées automatiquement se voyait ; aucune n'y reste sans photo.
  it('rue d\'Amsterdam, chaque boutique posée automatiquement a sa photo', () => {
    const z = lieux.find(q => q.nom === 'amsterdam'), l = [...autos(z.nom)].sort(); expect(l.length).toBeGreaterThan(0);
    expect(photographiees(z).map(p => p.cle).sort()).toEqual(l); expect([...new Set(etat(z.nom).autos.baies.map(b => b.cle))].sort()).toEqual(l);
  });

  // Le 29 déc., `amsterdam` cédait `facade`, que `clichy` prend dans son paquet : l'atlas des deux rues ne concordait plus (t664).
  it('aucun lieu ne cède une feuille qu\'un autre prend dans son paquet, et l\'outil la refuse', () => {
    const fiche = nom => JSON.parse(fs.readFileSync(new URL(`${nom}/fiche.json`, fiches), 'utf8')), fiches = new URL('../../tools/lieux/', import.meta.url);
    const cede = Object.fromEntries(lieux.map(z => [z.nom, [fiche(z.nom).paquet.pres_coupe.cede ?? []].flat()]));
    const q = spawnSync('python3', ['-c', 'import json, sys; sys.path.insert(0, sys.argv[1]); import fiches as F\n'
      + 'c = json.loads(sys.argv[2]); print(json.dumps([{n: F.prises(n, c[n]) for n in c}, F.prises("amsterdam", ["facade", "boutiques"]), F.prises("havre", ["facade"])]))',
    fileURLToPath(new URL('commun', fiches)), JSON.stringify(cede)], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    expect(q.status, q.stderr).toBe(0); const [prises, amsterdam, havre] = JSON.parse(q.stdout);
    expect(prises).toEqual(Object.fromEntries(lieux.map(z => [z.nom, []])));
    expect(amsterdam.sort()).toEqual([['facade', 'clichy', 'facades'], ['facade', 'havre', 'atlas_ici']]); // la règle voit bien les deux cas, et eux seuls
    expect(havre.sort()).toEqual([['facade', 'amsterdam', 'atlas_ici'], ['facade', 'haussmann', 'facades']]);
  });

  for (const z of lieux) describe(z.nom, () => {
    const e = etat(z.nom);

    it('les photos viennent des paquets HD livrés (sinon : `python3 tools/lieux/lieu.py <nom> --pres`)', () => {
      expect(Object.keys(e.hd).sort()).toEqual(aLaMain(z).map(p => p.cle).sort()); expect(Object.keys(e.autos?.hd ?? {}).sort()).toEqual(photographiees(z).map(p => p.cle).sort());
      const hd = { ...e.hd, ...e.autos?.hd };
      for (const p of [...aLaMain(z), ...photographiees(z)]) {
        const attendus = [nomPaquet(paquetPres(z.nom, p)), ...p.metier ? [nomPaquet(paquetMetier(p.metier))] : []];
        expect(hd[p.cle], p.cle).toEqual(Object.fromEntries(attendus.map(f => [f, sha(fs.readFileSync(new URL(f, racine)))])));
      }
    });

    it('le paquet du lieu porte ces photos-là, sur toute la glace et sur ses joues, et plus une carte derrière', async () => {
      const t = texte(z), brut = await decompresser(deBase64(t)), paq = lirePaquet(brut, z, t.length);
      expect(Buffer.from(brut.buffer ?? brut).includes(`"simple":"${e.marque}"`) || Buffer.from(brut.buffer ?? brut).includes(`"simple": "${e.marque}"`)).toBe(true);
      const feuilles = new Set(paq.mats.filter(m => m.tex?.map === 'boutiques').map(m => m.nom));
      for (const p of aLaMain(z)) {
        const siens = [...e.baies.filter(b => b.cle === p.cle).map(b => b.baie), ...e.joues.filter(j => j.cle === p.cle).map(j => j.joue)]; expect(siens.length, p.cle).toBeGreaterThan(0); const aire = siens.map(() => 0); let intrus = 0;
        for (const m of paq.mailles) {
          if (!feuilles.has(m.mat)) continue; let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0);
          for (const [cle, n] of m.coupes ?? []) {
            if (cle === `pres/${p.cle}`) for (let i = o; i < o + 3 * n; i += 3) {
              const P = m.att.position.a, q = [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], x = P[v] - p.x, y = -P[v + 2] - p.y; return [y * p.nx - x * p.ny + p.demi, x * p.nx + y * p.ny, P[v + 1]]; });
              const j = siens.findIndex(b => dans(b, q)), l = j >= 0 && siens[j].length === 6 ? 1 : 0; // une joue se mesure en profondeur, une baie en largeur
              if (j >= 0) aire[j] += Math.abs((q[1][l] - q[0][l]) * (q[2][2] - q[0][2]) - (q[2][l] - q[0][l]) * (q[1][2] - q[0][2])) / 2; else if (q.every(r => r[1] < -0.1)) intrus++;
            }
            o += 3 * n;
          }
        }
        siens.forEach((b, j) => expect(aire[j] / (b.length === 6 ? (b[2] - b[3]) * (b[5] - b[4]) : (b[1] - b[0]) * (b[3] - b[2])), `${p.cle} ${b.length === 6 ? 'joue' : 'baie'} ${j}`).toBeCloseTo(1, 1)); expect(intrus, p.cle).toBe(0);
      }
    });

    // T1290 : derrière chaque glace, la photo ; autour, ses joues, son sol et son plafond, dans la même feuille ; plus une carte peinte, plus rien du décor d'avant
    it.skipIf(!photographiees(z).length)('les boutiques posées automatiquement aussi : toute la glace, joues, sol et plafond, et plus rien d\'autre derrière', async () => {
      const t = texte(z), paq = lirePaquet(await decompresser(deBase64(t)), z, t.length), feuilles = new Set(paq.mats.filter(m => m.tex?.map === 'boutiques').map(m => m.nom)), proche = (q, k, v) => q.every(r => Math.abs(r[k] - v) < 0.02), tient = (q, k, a, b) => q.every(r => entre(r[k], a, b));
      for (const p of photographiees(z)) {
        const pans = e.autos.baies.filter(b => b.cle === p.cle).flatMap(({ baie: [s0, s1, z0, z1, d] }, i) => [{ nom: `baie ${i}`, aire: (s1 - s0) * (z1 - z0), axes: [0, 2], a: q => proche(q, 1, d) && tient(q, 0, s0, s1) && tient(q, 2, z0, z1) },
          ...d > -0.4 ? [] : [...[s0, s1].map((s, j) => ({ nom: `joue ${i} ${j}`, aire: -d * (z1 - z0), axes: [1, 2], a: q => proche(q, 0, s) && tient(q, 1, 0, d) && tient(q, 2, z0, z1) })), ...[z0, z1].map((h, j) => ({ nom: `${j ? 'plafond' : 'sol'} ${i}`, aire: -d * (s1 - s0), axes: [0, 1], a: q => proche(q, 2, h) && tient(q, 1, 0, d) && tient(q, 0, s0, s1) }))]]);
        expect(pans.length, p.cle).toBeGreaterThan(1); const aire = pans.map(() => 0), intrus = [];
        for (const m of paq.mailles) {
          const photo = feuilles.has(m.mat); if (!photo && !/-relief$/.test(m.nom)) continue; let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0);
          for (const [cle, n] of m.coupes ?? []) {
            if (cle === `pres/${p.cle}`) for (let i = o; i < o + 3 * n; i += 3) {
              const P = m.att.position.a, q = [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], x = P[v] - p.x, y = -P[v + 2] - p.y; return [y * p.nx - x * p.ny + p.demi, x * p.nx + y * p.ny, P[v + 1]]; }), j = photo ? pans.findIndex(b => b.a(q)) : -1;
              if (j >= 0) { const [u, v] = pans[j].axes; aire[j] += Math.abs((q[1][u] - q[0][u]) * (q[2][v] - q[0][v]) - (q[2][u] - q[0][u]) * (q[1][v] - q[0][v])) / 2; } else if (q.every(r => r[1] < (photo ? -0.1 : -0.35))) intrus.push(`${m.nom} ${q.map(r => r.map(v => v.toFixed(2)))}`);
            }
            o += 3 * n;
          }
        }
        pans.forEach((b, j) => expect(aire[j] / b.aire, `${p.cle} ${b.nom}`).toBeCloseTo(1, 1)); expect(intrus, p.cle).toEqual([]);
      }
    });

    // B1161, B1162 : sans numpy, donc sur GitHub aussi
    it('sa source rend le lieu d\'avant ses photos, à l\'octet près', () => {
      const s = avantPhotos(z.nom, ouvrir(texte(z))); expect(sha(s.texte, s.b)).toBe(s.sha256);
      expect(s.doc.simple).toBeUndefined(); expect([...s.gardes.keys()].includes('tex/boutiques'), 'sans boutique photographiée (Mathurins, T1063), la feuille est celle du bâti').toBe(aLaMain(z).length + photographiees(z).length > 0);
    });

    it.runIf(coupe(z.nom).octets_en_moins !== undefined)('le lieu tient sous la limite abaissée par sa fiche (T1290)', () => {
      const moins = coupe(z.nom).octets_en_moins; expect(moins).toBeGreaterThan(0); expect(texte(z).length).toBeLessThanOrEqual(e.avant.octets - moins);
    });

    // T962 (propriétaire, 30 déc.) : 50 Ko de plus par lot de trois boutiques, rue Tronchet seulement, à partir de la dixième ; ailleurs, rien
    it('le poids accordé en plus ne dépasse pas celui du propriétaire', () => {
      expect(enPlus(z.nom)).toBeGreaterThanOrEqual(0); expect(enPlus(z.nom)).toBeLessThanOrEqual(z.nom === 'tronchet' ? 51200 * Math.max(0, Math.floor((aLaMain(z).length - 9) / 3)) : 0);
    });

    // B1163 : le lieu avec ses photos contre le même lieu sans elles ; un immeuble de plus compte des deux côtés
    it('les photos n\'alourdissent pas le lieu : octets, triangles, textures décodées', () => {
      const t = texte(z), livre = ouvrir(t), s = avantPhotos(z.nom, livre), a = e.avant;
      expect(t.length).toBeLessThanOrEqual(a.octets + enPlus(z.nom)); expect(triangles(livre.doc)).toBeLessThanOrEqual(a.triangles); expect(textures(livre.doc)).toBeLessThanOrEqual(a.textures);
      // cette référence est bien le poids du lieu de la source, coupe comprise : compressé par Python comme l'outil l'écrit (T1351 : celle de Node s'en écarte de 2 à 3 %)
      const long = Buffer.alloc(8, 'ZON1'); long.writeUInt32LE(s.texte.length, 4); const brut = Buffer.concat([long, s.texte, s.b]), nu = poids(brut);
      expect(Math.abs(a.octets / nu - 1)).toBeLessThan(0.01);
      // le témoin : 2 % d'octets en plus (du bruit, qui ne se compresse pas) sortent de la borne
      expect(Math.abs(a.octets / poids(Buffer.concat([brut, crypto.randomBytes(Math.ceil(nu * 0.02))])) - 1)).toBeGreaterThan(0.01); expect(a.textures).toBe(textures(s.doc));
      expect(a.triangles - a.coupe).toBe(triangles(s.doc)); expect(a.coupe).toBeGreaterThanOrEqual(0); expect(a.coupe).toBeLessThanOrEqual(100 * z.pres.length);
    });
  });
});

// Sur une copie du dépôt, l'outil lui-même. La machine de GitHub n'a pas numpy : ces essais n'y tournent pas, ceux d'au-dessus si.
const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
describe.skipIf(!outils)('B1161 : refaire les photos ne dépend que du lieu bâti et de la HD du moment', () => {
  const DEPOT = fileURLToPath(new URL('../..', import.meta.url)), Z = 'client/public/zones', NOM = 'amsterdam', z = ZONES.find(q => q.nom === NOM), HD = nomPaquet(paquetPres(NOM, z.pres[0]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't758-')), paquet = path.join(tmp, Z, nomPaquet(z)), source = path.join(tmp, 'tools/lieux', NOM, 'avant-photos.zon'), simple = path.join(tmp, 'tools/lieux', NOM, 'simple.json');
  const env = { ...process.env, LIEUX_RACINE: tmp, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: ['tools/lieux/commun', 'tools/map'].map(d => path.join(tmp, d)).join(path.delimiter) };
  const python = (...a) => spawnSync('python3', a, { encoding: 'utf8', env, cwd: tmp }), outil = () => python('tools/lieux/commun/pres_paquets.py', NOM, '--coupe'); // l'étape des photos de tout rebâti, HD gardées
  const retouche = (f, code) => { const q = python('-c', `import sys, annexe as AN\nd, b = AN.lire(sys.argv[1])\n${code}\nAN.ecrire(d, b, {}, sys.argv[1])`, f); expect(q.status, q.stderr).toBe(0); };
  /** Les photos refaites, comme si leur marque avait changé : le paquet, sa source et son état. */
  const refaire = () => { retouche(paquet, "d['simple'] = 'x'"); const q = outil(); expect(q.status, q.stderr).toBe(0); expect(q.stdout).toContain('photos à '); return [paquet, source, simple].map(f => fs.existsSync(f) && sha(fs.readFileSync(f))); };
  beforeAll(() => {
    for (const d of ['tools/lieux', 'tools/map']) fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|[/\\]data$/.test(s) });
    fs.mkdirSync(path.join(tmp, Z), { recursive: true }); fs.mkdirSync(path.join(tmp, 'shared/lieux'), { recursive: true });
    for (const f of fs.readdirSync(path.join(DEPOT, Z))) if (f.startsWith(`${NOM}-`) || f.startsWith('metier-')) fs.copyFileSync(path.join(DEPOT, Z, f), path.join(tmp, Z, f));
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // Vu le 29 déc. : la vue d'une boutique gardée pour une autre, et EDENNE s'appelait Paulo.
  it('le nom peint de chaque devanture simple est celui de sa HD, pas celui d\'une voisine', () => {
    const q = spawnSync('python3', ['-c', `import json, sys
import numpy as np, annexe as AN, fiches, simple_pres as SP
r = {}
for nom in sys.argv[1:]:
    fiche = fiches.fiches()[nom]; d, b = AN.lire(fiches.os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))); f = SP.image(d, b, 'boutiques').astype(float).mean(-1)
    for q in json.load(open(SP.etat(nom)))['enseignes']:
        p = next(p for p in fiche['paquet']['pres'] if p['cle'] == q['cle']); x0, y0, x1, y1 = q['texels']; s0, s1, z0, z1, prof = q['place']
        im = SP.photo(SP.lire_hd(nom, p), 2 * p['demi'], p['haut'] + 0.9, -prof, 126, -SP.recul(prof)); im[np.isnan(im[..., 0])] = np.nanmedian(im[int(z0 * 126):int(z1 * 126)].reshape(-1, 3), 0)
        im = SP.sans_moulure(SP.srgb(np.clip(SP.extrait(im, 126, s0, s1, z0, z1, x1 - x0, y1 - y0) / 2, 0, 1))).mean(-1)
        r[nom + '/' + q['cle']] = float(np.corrcoef(im.ravel(), f[y0:y1, x0:x1].ravel())[0, 1])
print(json.dumps(r))`, ...lieux.map(l => l.nom)], { encoding: 'utf8', env: { ...env, LIEUX_RACINE: DEPOT, PYTHONPATH: ['tools/lieux/commun', 'tools/map'].map(d => path.join(DEPOT, d)).join(path.delimiter) } });
    expect(q.status, q.stderr).toBe(0); const r = JSON.parse(q.stdout); expect(Object.keys(r).length).toBeGreaterThan(0);
    expect(Object.entries(r).filter(([, v]) => !(v > 0.9))).toEqual([]);
  }, 120_000);

  it('deux fois avec la même HD : les mêmes octets, ceux du paquet livré', () => {
    const livre = sha(fs.readFileSync(paquet)), un = refaire(); expect(refaire()).toEqual(un); expect(un[0]).toBe(livre);
  }, 240_000);

  it('une HD, une autre, puis la première : le paquet de la première', () => {
    const hd = path.join(tmp, Z, HD), a = fs.readFileSync(hd), un = refaire();
    retouche(hd, "import io, numpy as np\nfrom PIL import Image\nfrom zones_outils import webp\nt = max((t for t in d['tex'] if t['type'] == 'image/webp'), key=lambda t: t['l'] * t['h']); o = t['o']\nim = np.asarray(Image.open(io.BytesIO(b[o[0]:sum(o)])).convert('RGB'))\nt['data'] = webp(np.ascontiguousarray(im[..., ::-1]), 82)");
    expect(sha(fs.readFileSync(hd))).not.toBe(sha(a)); const deux = refaire(); expect(deux[0]).not.toBe(un[0]);
    fs.writeFileSync(hd, a); expect(refaire()).toEqual(un);
  }, 240_000);

  it('sans sa source, un paquet à photos est refusé, rien n\'est écrit ; un lieu tout juste bâti, sans photo, en écrit une', () => {
    const p = fs.readFileSync(paquet), s = fs.readFileSync(source), etat_ = fs.readFileSync(simple); fs.rmSync(source);
    let q = outil(); expect(q.status).not.toBe(0); expect(q.stderr).toContain('avant-photos.zon manque'); expect(fs.readFileSync(paquet).equals(p)).toBe(true);
    fs.writeFileSync(source, s); q = python('-c', "import sys, avant_photos as V, annexe as AN\nd, b = V.lire(sys.argv[1], sys.argv[2])\nd['sim']['aire'][0][0] += 1\nAN.ecrire(d, b, {}, sys.argv[2])", NOM, paquet); expect(q.status, q.stderr).toBe(0); // un bâti qui a changé le lieu
    q = outil(); expect(q.status, q.stderr).toBe(0); expect(fs.readFileSync(source).equals(s)).toBe(false); const un = refaire(); expect(refaire()).toEqual(un);
    fs.writeFileSync(paquet, p); q = outil(); expect(q.status).not.toBe(0); expect(q.stderr).toContain('ne vont pas ensemble'); // l'ancien paquet avec la nouvelle source
    fs.writeFileSync(source, s); fs.writeFileSync(simple, etat_); q = outil(); expect(q.status, q.stderr).toBe(0); expect(q.stdout).toContain('à jour'); expect(fs.readFileSync(paquet).equals(p)).toBe(true);
  }, 300_000);
});
