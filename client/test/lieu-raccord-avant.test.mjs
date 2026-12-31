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

  // sans python3, numpy et Pillow (GitHub), la comparaison est sautée et la commande le dit. T1270 : `malesherbes`, celui de `haussmann` est sali
  it('compare deux atlas de façades', async () => {
    const atlas = async n => (await charger(n, false)).paquet.tex.find(t => t.nom === 'facade').data;
    const e = ecartsAtlas(await atlas('havre'), [await atlas('malesherbes'), await atlas('amsterdam')]);
    if (e === null) return;
    expect(e[0]).toBe(0);
    expect(e[1]).toBeGreaterThan(1);
  });

  it('T1270 : ne conseille pas `atlas_ici` entre un lieu sali et un propre (témoins : deux propres, deux salis, si)', () => {
    const c = (p, ...e) => conseilAtlas(p, e, n => ['haussmann', 'opera'].includes(n)).join();
    expect(c('havre', ['amsterdam', 9.5])).toMatch(/un mur tiré/); expect(c('havre', ['malesherbes', 0])).toBe(''); expect(c('haussmann', ['opera', 9])).not.toMatch(/un seul/);
    expect(c('havre', ['haussmann', 12])).toMatch(/^ {2}haussmann : un seul/); expect(c('haussmann', ['havre', 12], ['amsterdam', 14])).toMatch(/^ {2}havre, amsterdam : un seul/);
    expect(c('havre', ['haussmann', 12], ['amsterdam', 9.5])).toMatch(/un mur tiré.*,.*haussmann : un seul/);
    // lu dans les fiches
    expect(conseilAtlas('haussmann', [['havre', 12]]).join()).toMatch(/havre : un seul/);
  });

  // sans python3, numpy ou Pillow (GitHub), sautée
  it('T1270 : un lieu propre relit les pieds de mur du boulevard dans ses refends, un lieu sali dans la bande éclaboussée ; `atlas_ici` compare sali à sali', () => {
    const r = spawnSync('python3', ['-c', `import sys; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import numpy as np, voisin as V, maisons as MA
from zones_outils import Maille
P = V.Paquet('haussmann'); H = V.Paquet('havre')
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
    // même atlas que `havre`, à la saleté près : rien à remplacer ; comparé au propre, des centaines de triangles perdaient leurs fenêtres
    expect(avec).toBe(0); expect(sans).toBeGreaterThan(100);
  });

  // l'atlas de `havre` est la source propre de celui du boulevard (`voisin.facades`) : mesuré 0,52 à 0,77 sous les saillies, 0,96 à 1,00 au nu du mur, 0,93 en tout
  it('T1270 : la suie tient sous la corniche et le balcon, la pierre reste claire, les vitres intactes', async () => {
    const sale = (await charger('haussmann')).paquet, b64 = P => Buffer.from(P.tex.find(t => t.nom === 'facade').data).toString('base64'), havre = (await charger('havre')).paquet;
    const r = spawnSync('python3', ['-c', `import sys, json, io, base64
import numpy as np
from PIL import Image
S, P = (np.asarray(Image.open(io.BytesIO(base64.b64decode(q))).convert('L'), float) for q in json.load(sys.stdin)); k = S.shape[1] / 23
m = lambda x0, x1, z0, z1: float(S[int(z0 * k):int(z1 * k), int(x0 * k):int(x1 * k)].mean() / P[int(z0 * k):int(z1 * k), int(x0 * k):int(x1 * k)].mean())
D = ((0, 9.2), (9.2, 16.1), (16.1, 23))
print(json.dumps(dict(saillies=[m(*d, *z) for d in D for z in ((22.4, 22.9), (6.9, 7.25))], nu=[m(*d, 5.5 + 3.1 * q, 6.1 + 3.1 * q) for d in D for q in range(6)], vitres=[m(x - .35, x + .35, 9, 9.8) for x in (1.53, 4.6, 7.67, 17.8, 21.3)], tout=m(0, 23, 0, 22.9))))`], { input: JSON.stringify([b64(sale), b64(havre)]), encoding: 'utf8', maxBuffer: 1e8 });
    // sans python3, numpy ou Pillow (GitHub), sautée : comme `ecartsAtlas`
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const q = JSON.parse(r.stdout);
    expect(Math.max(...q.saillies)).toBeLessThan(0.85); expect(Math.min(...q.nu)).toBeGreaterThan(0.93); expect(q.tout).toBeGreaterThan(0.9);
    for (const v of q.vitres) expect(Math.abs(v - 1)).toBeLessThan(0.01);
  });

  it('T1270 : l’atlas d’`opera` est celui de `haussmann`, sali pareil, moins les rangs ôtés (témoin : celui de `havre`, propre, non)', async () => {
    const b64 = async n => Buffer.from((await charger(n)).paquet.tex.find(t => t.nom === 'facade').data).toString('base64');
    const r = spawnSync('python3', ['-c', `import sys, json, io, base64
import numpy as np
from PIL import Image
O, H, V = (np.asarray(Image.open(io.BytesIO(base64.b64decode(q))).convert('RGB'), float) for q in json.load(sys.stdin)); g = np.ones(2048, bool)
for a, b in ((1168, 1200), (1272, 1396), (1496, 1576)): g[a:b] = 0
e = lambda P: float((np.abs(P[g] - O).max(2) > 24).mean() * 100) if P[g].shape == O.shape else -1
print(json.dumps([e(H), e(V)]))`], { input: JSON.stringify([await b64('opera'), await b64('haussmann'), await b64('havre')]), encoding: 'utf8', maxBuffer: 1e8 });
    if (r.error || /No module named/.test(r.stderr)) return;
    expect(r.stderr).toBe(''); const [meme, propre] = JSON.parse(r.stdout);
    expect(meme).toBeGreaterThanOrEqual(0); expect(meme).toBeLessThan(0.5); expect(propre).toBeGreaterThan(3);
  });
});
