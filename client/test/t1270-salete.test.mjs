// T1270 : la saleté des façades (`style.salete`), peinte dans l'atlas et les couleurs des sommets, sur le boulevard Haussmann seulement.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const Z_PIED = 27.1, HAUT = 1.3, ATLAS = 46;
let sale, propre;
beforeAll(async () => { sale = (await charger('haussmann')).paquet; propre = (await charger('opera')).paquet; });

/** Part des sous-faces des saillies dont la couleur change d'un sommet à l'autre (la suie vers le mur). */
function degrades(P) {
  let n = 0, d = 0;
  for (const m of P.mailles) { if (m.modele || !/^(haussmann|opera)-volumes/.test(m.nom) || !m.att.color) continue; const N = m.att.normal.a, C = m.att.color.a, I = m.idx.a ?? m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]]; if (s.some(v => N[v * 3 + 1] > -0.9)) continue; const c = s.map(v => C[v * 3]); n++; if (Math.min(...c) < 0.85 * Math.max(...c)) d++; } }
  return { n, part: d / n };
}
/** Sommets de mur qui lisent la bande des refends éclaboussés. */
const pieds = P => P.mailles.filter(m => /^(haussmann|opera)-murs/.test(m.nom)).reduce((t, m) => { const U = m.att.uv.a; let k = 0; for (let i = 1; i < U.length; i += 2) if (U[i] * ATLAS > Z_PIED && U[i] * ATLAS < Z_PIED + HAUT) k++; return t + k; }, 0);

describe('T1270 : saleté des façades', () => {
  it('option éteinte partout, sauf sur le boulevard Haussmann', () => {
    const oui = fs.readdirSync(LIEUX).filter(n => fs.existsSync(`${LIEUX}/${n}/fiche.json`) && JSON.parse(fs.readFileSync(`${LIEUX}/${n}/fiche.json`, 'utf8')).paquet?.style?.salete);
    expect(oui).toEqual(['haussmann']);
  });
  // mesuré : 35 % des sous-faces au boulevard (les autres sont des boutiques et des auvents), 0 % à l'Opéra
  it('les dessous de balcon et de bandeau noircissent vers le mur, le pied du mur est éclaboussé ; pas à l\u2019Opéra', () => {
    const a = degrades(sale), b = degrades(propre);
    expect(a.n).toBeGreaterThan(200); expect(b.n).toBeGreaterThan(200); expect(a.part).toBeGreaterThan(0.25); expect(b.part).toBeLessThan(0.05);
    // 319 sommets ; aucun sur le paquet v23, d'avant la saleté
    expect(pieds(sale)).toBeGreaterThan(200);
  });
  // l'atlas de `havre` est la source propre de celui du boulevard (`voisin.facades`) : mesuré 0,52 à 0,77 sous les saillies, 0,96 à 1,00 au nu du mur, 0,93 en tout
  it('la suie tient sous la corniche et le balcon, la pierre reste claire, les vitres intactes', async () => {
    const b64 = P => Buffer.from(P.tex.find(t => t.nom === 'facade').data).toString('base64'), havre = (await charger('havre')).paquet;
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
});
