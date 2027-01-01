// T716 : le bilan d'avant raccord (`lieu.mjs --raccord`) refuse un parent plein, passe un parent libre et voit le voisin qui ne cède pas.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { BORNE_M, ZONES } from '@shared/zones';
import { charger } from './lieu/monde.mjs';
import { avantRaccord, conseilAtlas, ecartsAtlas, RESERVE, restes } from './lieu/raccord-avant.mjs';

const porte = { x: 300, y: -200, nx: 0, ny: -1 };
const bilan = o => avantRaccord({ zones: ZONES, porte, sansAtlas: true, ...o });

describe('avant un raccord (T716)', () => {
  it('passe un parent libre, et demande d\'alléger le même une fois rempli', async () => {
    const { cat, paquet } = await charger('quai'), libre = restes(cat, paquet);
    expect(libre.triangles).toBeGreaterThan(RESERVE.parent.triangles);
    const ok = await bilan({ parent: 'quai', paquet });
    expect(ok.code).toBe(0);
    expect(ok.lignes.at(-1)).toBe('VERDICT : POSSIBLE');
    // le même paquet, un maillage grossi jusqu'à ne laisser que 100 triangles sous le plafond
    const m = paquet.mailles.find(q => !q.modele && !q.annexe && !q.portee);
    const plein = { ...paquet, mailles: paquet.mailles.map(q => (q === m ? { ...q, tri: q.tri + libre.triangles - 100 } : q)) };
    const non = await bilan({ parent: 'quai', paquet: plein });
    expect(non.code).toBe(1);
    expect(non.lignes.at(-1)).toMatch(new RegExp(`^VERDICT : À ALLÉGER D'ABORD \\(quai : ${(RESERVE.parent.triangles - 100).toLocaleString('fr-FR').replace(/\s/g, ' ')} triangles\\)$`));
  });

  it('dit d\'où le voisin reste en vue (le cas de `lazare`, avec et sans `rasante`)', async () => {
    // la porte de la rue d'Amsterdam, au bout de `havre`, et la porte des intérieurs de la gare à 110 m
    const porteAmsterdam = { x: -127, y: 1228, nx: -0.411, ny: 0.912 }, part = r => Number(/en vue de (\d+) %/.exec(r.lignes.find(l => l.startsWith('voisin lazare')))[1]);
    expect(part(await bilan({ parent: 'havre', porte: porteAmsterdam }))).toBe(0);
    expect(part(await bilan({ zones: ZONES.map(z => (z.nom === 'lazare' ? { ...z, rasante: undefined } : z)), parent: 'havre', porte: porteAmsterdam }))).toBeGreaterThan(20);
  });

  it('refuse une porte en vue d\'une autre quand le carrefour est plein', async () => {
    // à 30 m dans la rue Tronchet vue de `madeleine`, qui a déjà quatre voisines
    const t = ZONES.find(z => z.nom === 'tronchet'), pres = { x: t.x - t.nx * 30, y: t.y - t.ny * 30, nx: t.nx, ny: t.ny };
    const r = await bilan({ parent: 'madeleine', porte: pres });
    expect(r.code).toBe(3);
    expect(r.lignes.at(-1)).toContain('le carrefour de madeleine est plein');
    const libre = await bilan({ zones: ZONES.map(z => (z.nom === 'madeleine' ? { ...z, carrefour: [] } : z)), parent: 'madeleine', porte: pres });
    expect(libre.code).not.toBe(3);
  });

  it('refuse une porte au-delà de BORNE_M', async () => {
    const r = await bilan({ parent: 'quai', porte: { ...porte, x: BORNE_M + 50 } });
    expect(r.code).toBe(3);
    expect(r.lignes.at(-1)).toContain('au-delà de BORNE_M');
  });

  it('ne réclame pas la réserve d\'un raccord déjà dessiné', async () => {
    const r = await avantRaccord({ zones: ZONES, parent: 'havre', enfant: 'amsterdam', sansAtlas: true });
    expect(r.lignes.filter(l => l.includes('déjà dessiné')).length).toBe(10);
    expect(r.code).toBe(0);
  });

  // sans python3, numpy et Pillow (GitHub), la comparaison est sautée et la commande le dit. T1340 : trois atlas salis, le même à `pepiniere` et `haussmann`, un autre à `amsterdam`
  it('compare deux atlas de façades', async () => {
    const atlas = async n => (await charger(n, false)).paquet.tex.find(t => t.nom === 'facade').data;
    const e = ecartsAtlas(await atlas('pepiniere'), [await atlas('haussmann'), await atlas('amsterdam')]);
    if (e === null) return;
    expect(e[0]).toBe(0);
    expect(e[1]).toBeGreaterThan(1);
  });

  it('T1270 : ne conseille pas `atlas_ici` entre un lieu sali et un propre (témoins : deux propres, deux salis, si)', () => {
    const c = (p, ...e) => conseilAtlas(p, e, n => ['haussmann', 'opera'].includes(n)).join();
    expect(c('havre', ['amsterdam', 9.5])).toMatch(/un mur tiré/); expect(c('havre', ['malesherbes', 0])).toBe(''); expect(c('haussmann', ['opera', 9])).not.toMatch(/un seul/);
    expect(c('havre', ['haussmann', 12])).toMatch(/^ {2}haussmann : un seul/); expect(c('haussmann', ['havre', 12], ['amsterdam', 14])).toMatch(/^ {2}havre, amsterdam : un seul/);
    expect(c('havre', ['haussmann', 12], ['amsterdam', 9.5])).toMatch(/un mur tiré.*,.*haussmann : un seul/);
    // lu dans les fiches ; T1343 : `clichy`, sali, n'est plus le témoin propre, c'est `malesherbes`
    expect(conseilAtlas('havre', [['malesherbes', 12]]).join()).toMatch(/malesherbes : un seul/); expect(conseilAtlas('haussmann', [['havre', 12]]).join()).not.toMatch(/un seul/);
  });

  // sans python3, numpy ou Pillow (GitHub), sautée
  it('T1270 : un lieu propre relit les pieds de mur du boulevard dans ses refends, un lieu sali dans la bande éclaboussée ; `atlas_ici` compare sali à sali', () => {
    const r = spawnSync('python3', ['-c', `import sys; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import numpy as np, voisin as V, maisons as MA
from zones_outils import Maille
P = V.Paquet('haussmann'); H = V.Paquet('malesherbes')
def bande(z): return sum(int(((u > z) & (u < z + MA.H_REFEND)).sum()) for m in P.doc['mailles'] if m['nom'].startswith('haussmann-murs') for u in [P.maille(m['nom'])[0]['uv'][:, 1] * 46])
propre = bande(MA.Z_PIED), bande(MA.Z_REFEND); A, idx = P.maille('haussmann-murs')
def changes(sale):
    m = Maille({k: v.shape[1] for k, v in A.items()}); m.a = {k: v.reshape(-1).tolist() for k, v in A.items()}; m.idx = idx.tolist(); P.sale = sale
    return V._atlas_ici(m, P, {t['nom']: t for t in P.doc['tex']}, [{**t, 'data': H.octets(t)} for t in H.doc['tex'] if t['nom'].startswith('facade')])
ici = changes(True), changes(None); P.sale = True; V.Paquet.sale_ici = True
print(*propre, bande(MA.Z_PIED), bande(MA.Z_REFEND), *ici)`], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8' });
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const [pied, refend, piedSale, refendSale, avec, sans] = r.stdout.trim().split(' ').map(Number);
    expect(piedSale).toBeGreaterThan(200); expect(pied).toBe(0); expect(refend).toBe(refendSale + piedSale);
    // même atlas que `malesherbes`, à la saleté près : rien à remplacer ; comparé au propre, des centaines de triangles perdaient leurs fenêtres
    expect(avec).toBe(0); expect(sans).toBeGreaterThan(100);
  });

  // l'atlas de `malesherbes` (T1341 : celui d'`etoile` avant sa saleté, au point près), resté propre, est la source de celui du boulevard (`voisin.facades`) : mesuré 0,52 à 0,77 sous les saillies, 0,96 à 1,00 au nu du mur, 0,93 en tout
  it('T1270 : la suie tient sous la corniche et le balcon, la pierre reste claire, les vitres intactes', async () => {
    const sale = (await charger('haussmann')).paquet, b64 = P => Buffer.from(P.tex.find(t => t.nom === 'facade').data).toString('base64'), propre = (await charger('malesherbes')).paquet;
    const r = spawnSync('python3', ['-c', `import sys, json, io, base64
import numpy as np
from PIL import Image
S, P = (np.asarray(Image.open(io.BytesIO(base64.b64decode(q))).convert('L'), float) for q in json.load(sys.stdin)); k = S.shape[1] / 23
m = lambda x0, x1, z0, z1: float(S[int(z0 * k):int(z1 * k), int(x0 * k):int(x1 * k)].mean() / P[int(z0 * k):int(z1 * k), int(x0 * k):int(x1 * k)].mean())
D = ((0, 9.2), (9.2, 16.1), (16.1, 23))
print(json.dumps(dict(saillies=[m(*d, *z) for d in D for z in ((22.4, 22.9), (6.9, 7.25))], nu=[m(*d, 5.5 + 3.1 * q, 6.1 + 3.1 * q) for d in D for q in range(6)], vitres=[m(x - .35, x + .35, 9, 9.8) for x in (1.53, 4.6, 7.67, 17.8, 21.3)], tout=m(0, 23, 0, 22.9))))`], { input: JSON.stringify([b64(sale), b64(propre)]), encoding: 'utf8', maxBuffer: 1e8 });
    // sans python3, numpy ou Pillow (GitHub), sautée : comme `ecartsAtlas`
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const q = JSON.parse(r.stdout);
    expect(Math.max(...q.saillies)).toBeLessThan(0.85); expect(Math.min(...q.nu)).toBeGreaterThan(0.93); expect(q.tout).toBeGreaterThan(0.9);
    for (const v of q.vitres) expect(Math.abs(v - 1)).toBeLessThan(0.01);
  });

  it('T1270 : l’atlas d’`opera` est celui de `haussmann`, sali pareil, moins les rangs ôtés (témoin : celui de `malesherbes`, propre, non)', async () => {
    const b64 = async n => Buffer.from((await charger(n)).paquet.tex.find(t => t.nom === 'facade').data).toString('base64');
    const r = spawnSync('python3', ['-c', `import sys, json, io, base64
import numpy as np
from PIL import Image
O, H, V = (np.asarray(Image.open(io.BytesIO(base64.b64decode(q))).convert('RGB'), float) for q in json.load(sys.stdin)); g = np.ones(2048, bool)
for a, b in ((1168, 1200), (1272, 1396), (1496, 1576)): g[a:b] = 0
e = lambda P: float((np.abs(P[g] - O).max(2) > 24).mean() * 100) if P[g].shape == O.shape else -1
print(json.dumps([e(H), e(V)]))`], { input: JSON.stringify([await b64('opera'), await b64('haussmann'), await b64('malesherbes')]), encoding: 'utf8', maxBuffer: 1e8 });
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const [meme, propre] = JSON.parse(r.stdout);
    expect(meme).toBeGreaterThanOrEqual(0); expect(meme).toBeLessThan(0.5); expect(propre).toBeGreaterThan(3);
  });

  // vu d'`opera`, le magasin de `haussmann` est un `repli-` ; vu de `haussmann`, celui d'`opera` est un `loin-`. Les carreaux sont rangés autrement dans les deux atlas : on compare la teinte de chaque triangle
  it('T1270 : un grand magasin dessiné dans les deux lieux y a la même teinte, triangle par triangle (témoin : lu un carreau plus loin, non)', async () => {
    const O = (await charger('haussmann')).paquet, E = (await charger('opera')).paquet, b64 = P => Buffer.from(P.tex.find(t => t.nom === 'magasins').data).toString('base64');
    const lire = (P, f) => { const M = new Map(); for (const m of P.mailles) { if (m.modele || !/^z-magasin/.test(m.mat) || !f(m.nom)) continue; const A = m.att.position.a, U = m.att.uv.a;
      for (let i = 0; i < m.idx.length; i += 3) { const s = [0, 1, 2].map(k => m.idx[i + k]).map(j => [[0, 1, 2].map(k => Math.round(A[j * 3 + k] * 100)).join(), [U[j * 2], U[j * 2 + 1]]]).sort((x, y) => (x[0] < y[0] ? -1 : 1)); M.set(s.map(q => q[0]).join(' '), s.map(q => q[1])); } }
    return M; };
    const paires = (a, b) => [...a].filter(([k]) => b.has(k)).map(([k, u]) => [u, b.get(k)]), vrai = n => !/^(loin|repli)-/.test(n);
    const replis = paires(lire(O, vrai), lire(E, n => n.startsWith('repli-'))), loin = paires(lire(O, n => n.startsWith('loin-opera-')), lire(E, vrai));
    expect(replis.length).toBeGreaterThan(1000); expect(loin.length).toBeGreaterThan(50);
    const r = spawnSync('python3', ['-c', `import sys, json, io, base64
import numpy as np
from PIL import Image
q = json.load(sys.stdin); O, E = (np.asarray(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB'), float) for b in q['img'])
G = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)], float) / 6 * 0.8 + 0.2 / 3
def teinte(I, u, d=0):
    h, w = I.shape[:2]; p = G @ np.array(u); return I[(p[:, 1] * h).astype(int).clip(0, h - 1), ((p[:, 0] + d) % 1 * w).astype(int).clip(0, w - 1)].mean(0)
part = lambda l, d=0: float(np.mean([np.abs(teinte(O, a) - teinte(E, b, d)).max() > 12 for a, b in l]) * 100)
print(json.dumps([part(q['replis']), part(q['loin']), part(q['replis'], 0.25)]))`], { input: JSON.stringify({ img: [b64(O), b64(E)], replis, loin }), encoding: 'utf8', maxBuffer: 1e8 });
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const [repli, vue, temoin] = JSON.parse(r.stdout);
    expect(repli).toBeLessThan(5); expect(vue).toBeLessThan(5); expect(temoin).toBeGreaterThan(30);
  });
});
