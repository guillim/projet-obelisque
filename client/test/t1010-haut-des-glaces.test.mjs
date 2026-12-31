// T1010 (docs/lieux/devantures-hd.md) : par le haut des glaces et des portes, aucune devanture HD de la rue Tronchet ne laisse voir le ciel. Les paquets publiés, sans rendu.
// Des rayons montent du trottoir par les 25 derniers centimètres de chaque baie et doivent tous rencontrer une face tournée vers l'œil : le jeu ne dessine pas l'envers. Objets du métier et vitres ne comptent pas, seule la boutique ferme.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { aPart } from './apart-essai.mjs';
import { autos } from './pres-auto.mjs';

const zone = ZONES.find(z => z.nom === 'tronchet'), BAIES = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/tronchet/simple.json', import.meta.url), 'utf8')).baies;
// Une boutique posée par l'outil (T995) n'a pas de photo, donc pas de baie notée : ses glaces et sa porte sont celles du relevé du lieu.
const RELEVE = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/tronchet/devantures.json', import.meta.url), 'utf8')), SEULES = autos('tronchet');
const baiesDe = cle => SEULES.has(cle) ? [...RELEVE[cle].baies, ...RELEVE[cle].porte ? [RELEVE[cle].porte] : []].map(([a, b]) => [a, b, 0, RELEVE[cle].zh]) : BAIES.filter(b => b.cle === cle).map(b => b.baie);
const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
/** L'œil : [distance au mur, hauteur, décalage le long de la rue]. De près le regard monte fort, de loin il file sous le plafond. */
const YEUX = [[0.7, 1.65, 0], [1, 1.65, 0.6], [1.4, 1.65, 0], [2, 1.65, -1.2], [2, 1.65, 0], [3, 1.65, 0], [3, 1.65, 3], [3, 1.65, -3], [5, 1.65, 0], [8, 2.2, 0], [12, 2.2, 0]];

/** Les triangles pleins qui montent plus haut que `bas`, dans le repère de la devanture. */
function haut(q, p, bas) {
  const T = [];
  for (const m of q.mailles) if (!/voile/.test(m.nom)) for (let t = 0; t < m.idx.length; t += 3) {
    const [a, c, b] = [0, 1, 2].map(k => vers(p, m.att.position.a, m.idx[t + k])); if (Math.max(a[2], b[2], c[2]) < bas) continue;
    const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); T.push([a, u, v, [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]]);
  }
  return T;
}
/** Vrai si le rayon rencontre l'endroit d'un triangle. Le repère (s, d, z) est indirect : `haut` a retourné le tour des sommets. */
function touche(T, o, r) {
  for (const [a, u, v, n] of T) {
    const f = r[0] * n[0] + r[1] * n[1] + r[2] * n[2]; if (f >= 0) continue;                  // de dos : non dessiné
    const x = o[0] - a[0], y = o[1] - a[1], z = o[2] - a[2]; if (-(x * n[0] + y * n[1] + z * n[2]) / f <= 0) continue;
    const e0 = y * r[2] - z * r[1], e1 = z * r[0] - x * r[2], e2 = x * r[1] - y * r[0], p = -(v[0] * e0 + v[1] * e1 + v[2] * e2) / f, q = (u[0] * e0 + u[1] * e1 + u[2] * e2) / f;
    if (p >= -1e-6 && q >= -1e-6 && p + q <= 1 + 1e-6) return true;
  }
  return false;
}

describe('T1010 : pas de ciel par le haut des glaces', () => {
  it.each(zone.pres.map(p => p.cle))('%s est fermée au-dessus de ses glaces et de sa porte', async cle => {
    const p = zone.pres.find(x => x.cle === cle), q = await lire(paquetPres('tronchet', p)), baies = baiesDe(cle), jours = {}; let n = 0;
    expect(baies.length).toBeGreaterThan(1);
    for (const [a, b, , V] of baies) {
      const T = haut(q, p, V - 0.3);
      for (let s = a + 0.06; s < b - 0.05; s += 0.11) for (let z = V - 0.25; z < V - 0.002; z += 0.004) for (const [d, h, e] of YEUX) {
        n++; if (!touche(T, [s + e, d, h], [-e, -d, z - h])) { const k = `baie ${a} : z ${z.toFixed(2)}`; jours[k] = (jours[k] ?? 0) + 1; }
      }
    }
    expect(n).toBeGreaterThan(5000); expect(jours).toEqual({});
  });
  it.skipIf(aPart('tronchet', 'etamine'))('les trois pyjamas d\'Étame pendent côte à côte sans se traverser', async () => {
    const p = zone.pres.find(x => x.cle === 'etamine'), q = await lire(paquetPres('tronchet', p)); let coupes = 0, vus = 0;
    for (const m of q.mailles) if (!/voile/.test(m.nom)) for (let t = 0; t < m.idx.length; t += 3) {
      const f = [0, 1, 2].map(k => vers(p, m.att.position.a, m.idx[t + k])); if (!f.every(([, d, z]) => d > -0.72 && d < -0.48 && z > 0.7 && z < 1.9)) continue;
      const S = f.map(x => x[0]); if (Math.min(...S) > 2.7 && Math.max(...S) < 4.28) vus++; for (const s of [3.24, 3.74]) if (Math.min(...S) < s && Math.max(...S) > s) coupes++;
    }
    expect(vus).toBeGreaterThan(200); expect(coupes).toBe(0);
  });
});
