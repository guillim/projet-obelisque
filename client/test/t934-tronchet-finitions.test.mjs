// T934 (docs/lieux/devantures-hd.md, « Rue Tronchet ») : finitions des devantures de la rue, relues dans les paquets publiés, sans rendu.
import { autos } from './pres-auto.mjs';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { aPart } from './apart-essai.mjs';

const DEPOT = fileURLToPath(new URL('../..', import.meta.url)), chemin = f => `${DEPOT}client/public/zones/${nomPaquet(f)}`;
const lire = async f => { const t = fs.readFileSync(chemin(f), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
const SEULES = autos('tronchet'), zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres.find(p => p.cle === cle), PIERRE = ['kuiten', 'cosy'].filter(c => !aPart('tronchet', c));
/** Un sommet dans le repère de la devanture : le long du mur depuis son bout gauche, vers la rue, hauteur. */
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
/** Le long du mur, de quel côté regarde une face. */
const cote = ([a, b, c]) => -Math.sign((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]));
const etendue = (l, k) => [Math.min(...l.flat().map(x => x[k])), Math.max(...l.flat().map(x => x[k]))];

describe('T934 : finitions de la rue Tronchet', () => {
  let lieu; const hd = {};
  beforeAll(async () => { lieu = await lire(zone); for (const cle of PIERRE) hd[cle] = await lire(paquetPres('tronchet', adresse(cle))); });
  /** Les faces du lieu, avec la coupe qui les tient : '' quand elles restent sous la HD. */
  const faces = p => lieu.mailles.flatMap(m => {
    const c = m.coupes ?? [], n = m.idx.length / 3, l = []; let o = n - c.reduce((s, [, k]) => s + k, 0);
    const prendre = (a, b, nom) => { for (let t = a; t < b; t++) { const j = [0, 1, 2].map(k => m.idx[3 * t + k]); l.push({ mat: m.mat, nom, S: j.map(k => vers(p, m.att.position.a, k)), uv: m.att.uv && j.map(k => [m.att.uv.a[2 * k], m.att.uv.a[2 * k + 1]]) }); } };
    prendre(0, o, ''); for (const [nom, k] of c) { prendre(o, o + k, nom); o += k; }
    return l;
  });

  it('toute la rue, devanture simple : la corniche est fermée à ses deux bouts, on voyait le ciel en triangle', () => {
    for (const p of zone.pres) {
      const l = faces(p).filter(f => f.mat === 'vcFlat' && f.nom === (SEULES.has(p.cle) ? '' : `pres/${p.cle}`)).map(f => f.S), L = 2 * p.demi;
      for (const [s, v] of [[0, -1], [L, 1]]) {
        const bout = l.filter(S => S.every(x => Math.abs(x[0] - s) < 0.08 && x[2] > 2.9) && cote(S) === v); expect(bout.length, `${p.cle} ${v}`).toBeGreaterThan(0);
        expect(etendue(bout, 1)[1], `${p.cle} ${v}`).toBeGreaterThan(0.17);      // le bout suit la corniche jusqu'à son nez, plus loin que le bandeau (0,15)
      }
    }
  });
  it('Cosy : le montant de la maison voisine a son flanc, et il reste quand la HD se montre', () => {
    const l = faces(adresse('cosy')).filter(f => f.mat === 'vcFlat' && f.S.every(x => Math.abs(x[0]) < 0.03 && x[1] > -0.1 && x[1] < 0.12) && cote(f.S) > 0);
    expect(l.length).toBeGreaterThanOrEqual(2); expect(l.map(f => f.nom)).toEqual(l.map(() => ''));      // cédé avec la simple, le trou se rouvrait
    const z = etendue(l.map(f => f.S), 2); expect(z[0]).toBeLessThan(0.05); expect(z[1]).toBeGreaterThan(2.96);
  });
  it.each(PIERRE)('%s, devanture simple : un seul ton de pierre des deux côtés du nom', cle => {
    const p = adresse(cle), [s0, s1] = cle === 'cosy' ? [4.26, 6.34] : [1.28, 3.72], bas = cle === 'cosy' ? 2.94 : 2.54;
    const l = faces(p).filter(f => f.nom === `pres/${cle}` && f.uv && f.S.every(x => x[2] > bas - 0.02 && x[2] < bas + 0.71 && x[1] > 0.12 && x[1] < 0.16) && Math.max(...f.S.map(x => x[2])) - Math.min(...f.S.map(x => x[2])) > 0.3);
    const cotes = [l.filter(f => f.S.every(x => x[0] < s0 + 0.03)), l.filter(f => f.S.every(x => x[0] > s1 - 0.03))], texels = cotes.map(q => [...new Set(q.flatMap(f => f.uv.map(u => u.join())))].sort());
    expect(texels[0].length).toBe(1); expect(texels[1]).toEqual(texels[0]);
  });
  it.each(PIERRE)('%s : le bandeau garde sa lumière jusqu\'au ras de la corniche, dont l\'ombre s\'arrête à 10 cm', cle => {
    const p = adresse(cle), bas = cle === 'cosy' ? 2.94 : 2.54, z = new Set();
    for (const m of hd[cle].mailles) for (let i = 0; i < m.att.position.a.length / 3; i++) { const x = vers(p, m.att.position.a, i); if (Math.abs(x[1] - 0.14) < 0.005 && Math.abs(x[0]) < 0.01) z.add(Math.round((x[2] - bas) * 100)); }
    expect([...z]).toEqual(expect.arrayContaining([0, 48, 58]));
  });
  // La machine de GitHub n'a pas numpy : là, seul l'essai d'au-dessus garde le bandeau.
  it.skipIf(!PIERRE.length || spawnSync('python3', ['-c', 'import numpy, PIL']).status !== 0)('le bandeau de pierre a la clarté cuite des piles, à un dixième près', () => {
    const q = spawnSync('python3', ['-c', `import json, sys
import numpy as np, annexe as AN, simple_pres as SP
r = {}
for a in json.loads(sys.argv[1]):
    d, b = AN.lire(a['f']); m = d['mailles'][0]; A, I = SP.tableaux(b, m); P, U = [np.asarray(A[k], float).reshape(-1, n) for k, n in (('position', 3), ('uv', 2))]
    im = SP.image(d, b, d['tex'][0]['nom']).astype(float) @ [.2126, .7152, .0722]; H, W = im.shape; L = 2 * a['demi']
    x, y = P[:, 0] - a['x'], -P[:, 2] - a['y']; I = np.asarray(I).reshape(-1, 3); T = np.stack([-x * a['ny'] + y * a['nx'] + a['demi'], x * a['nx'] + y * a['ny'], P[:, 1]], 1)[I]; uv = U[I].mean(1); aire = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); s, e, z = T[..., 0], T[..., 1], T[..., 2]
    moy = lambda k: float((im[(uv[k, 1] * H).astype(int), (uv[k, 0] * W).astype(int)] * aire[k]).sum() / aire[k].sum()); plat = np.ptp(e, axis=1) < 0.003
    r[a['cle']] = [moy(plat & (abs(e - 0.14) < 0.01).all(1) & (z > a['bas'] - 0.01).all(1) & (z < a['bas'] + 0.72).all(1)), moy(plat & (e > 0.05).all(1) & (e < 0.15).all(1) & (z < a['bas']).all(1) & (z.max(1) > 0.6) & ((s < 0.6).all(1) | (s > L - 0.6).all(1)))]
print(json.dumps(r))`, JSON.stringify(PIERRE.map(cle => ({ ...adresse(cle), f: chemin(paquetPres('tronchet', adresse(cle))), bas: cle === 'cosy' ? 2.94 : 2.54 })))], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: `${DEPOT}tools/lieux/commun:${DEPOT}tools/map` } });
    expect(q.status, q.stderr).toBe(0); for (const [cle, [bandeau, piles]] of Object.entries(JSON.parse(q.stdout))) expect(Math.abs(bandeau / piles - 1), `${cle} ${bandeau} ${piles}`).toBeLessThan(0.1);
  });
  it.skipIf(!PIERRE.includes('kuiten'))('KUITEN : les deux jambes du N ont l\'épaisseur du I, en bas comme en haut', () => {
    const p = adresse('kuiten'), l = [];
    for (const m of hd.kuiten.mailles) for (let t = 0; t < m.idx.length; t += 3) { const S = [0, 1, 2].map(k => vers(p, m.att.position.a, m.idx[t + k])); if (S.every(x => x[1] > 0.145 && x[1] < 0.2 && x[2] > 2.6 && x[2] < 3.2) && etendue([S], 1)[1] - etendue([S], 1)[0] < 0.002) l.push(S); }
    const [z0, z1] = etendue(l, 2);
    /** Ce que les lettres couvrent à cette hauteur, de gauche à droite. */
    const traits = z => { const q = l.flatMap(S => { const x = []; for (let i = 0; i < 3; i++) { const a = S[i], b = S[(i + 1) % 3]; if ((a[2] - z) * (b[2] - z) < 0) x.push(a[0] + (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2])); } return x.length === 2 ? [x.sort((a, b) => a - b)] : []; }).sort((a, b) => a[0] - b[0]), r = []; for (const [a, b] of q) if (r.length && a < r.at(-1)[1] + 0.002) r.at(-1)[1] = Math.max(b, r.at(-1)[1]); else r.push([a, b]); return r; };
    const larg = q => q[1] - q[0], h = z1 - z0, [bas, milieu, haut] = [0.08, 0.3, 0.92].map(t => traits(z0 + t * h)), tige = larg(milieu[4]);      // K : deux traits ; U : deux ; puis le I
    for (const [nom, q] of [['gauche, en bas', bas.at(-2)], ['gauche, au milieu', milieu.at(-3)], ['droite, au milieu', milieu.at(-1)], ['droite, en haut', haut.at(-1)]]) expect(Math.abs(larg(q) / tige - 1), nom).toBeLessThan(0.05);
  });
});
