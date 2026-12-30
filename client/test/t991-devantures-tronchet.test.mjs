// T991 (docs/lieux/devantures-hd.md) : Étame, Aubaine, Sophie-flore, rue Tronchet. Les paquets publiés, sans rendu.
// T749 : chacune peut devenir un intérieur à part ; on la cherche par sa clé, et les essais du métier sont alors passés. Appui, corniche et dessous de store : essai t901, qui prend toute la rue.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';
import { aLaMain } from './pres-auto.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres?.find(p => p.cle === cle), special = cle => aPart('tronchet', cle);
const CLES = ['etamine', 'serenade', 'florine'], AUTRES = zone.pres.filter(p => !CLES.includes(p.cle) && p.metier === 'vetements').map(p => p.cle);
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
const aire = (a, b, c) => { const u = [0, 1, 2].map(i => (b[i] ?? 0) - (a[i] ?? 0)), v = [0, 1, 2].map(i => (c[i] ?? 0) - (a[i] ?? 0)); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };

describe('T991 : Étame, Aubaine, Sophie-flore', () => {
  const ici = {}; let lieu, metier;
  beforeAll(async () => { lieu = (await lire(zone)).q; metier = (await lire(paquetMetier('vetements'))).q; for (const cle of [...CLES, ...AUTRES]) ici[cle] = await lire(paquetPres('tronchet', adresse(cle))); });
  /** Triangles du dehors et de la salle, cuits à l'adresse, dans le repère de la devanture. */
  const faces = cle => ici[cle].q.mailles.flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => vers(adresse(cle), m.att.position.a, m.idx[3 * t + k]))));
  const dans = (cle, s0, s1, d0, d1, z0, z1) => faces(cle).filter(f => f.every(([s, d, z]) => s > s0 && s < s1 && d > d0 && d < d1 && z > z0 && z < z1));
  const hauteur = l => { const Z = l.flat().map(x => x[2]); return Math.max(...Z) - Math.min(...Z); };
  const poses = cle => ici[cle].q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + ici[cle].q.pieces.reduce((n, [nom]) => n + metier.mailles.find(x => x.nom === nom).idx.length / 3, 0);

  it.each(CLES)('%s tient ses plafonds, avec son métier ou à part', cle => {
    expect(adresse(cle).metier).toBe(special(cle) ? undefined : 'vetements');
    expect(refusPres(ici[cle].q, special(cle) ? undefined : metier)).toBe(''); expect(ici[cle].octets).toBeLessThan(250000);
  });
  it.each([['etamine', 5500], ['serenade', 3800], ['florine', 5600]].filter(([c]) => !special(c)))('%s est garnie, pas vidée pour tenir le plafond', (cle, bas) => {
    const n = poses(cle); expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(bas);
  });
  it.each(CLES.filter(c => !special(c)))('%s n\'est la copie d\'aucun magasin de vêtements de la rue : moins de la moitié des pièces en commun', cle => {
    const l = c => new Set(ici[c].q.pieces.map(x => x[0])), a = l(cle); expect(AUTRES.length).toBeGreaterThan(3); expect(a.size).toBeGreaterThan(2);
    for (const c of [...AUTRES, ...CLES].filter(c => c !== cle && !special(c))) { const b = l(c); expect([...a].filter(x => b.has(x)).length / new Set([...a, ...b]).size, c).toBeLessThan(0.5); }
  });
  it.skipIf(special('etamine'))('Étame : le grand nœud de satin, entier, et les trois pyjamas sur leur tringle', () => {
    const n = dans('etamine', 0.72, 2.12, -0.85, -0.2, 1.5, 2.75); expect(n.length).toBeGreaterThan(350); expect(hauteur(n)).toBeGreaterThan(0.6);
    for (const s of [2.99, 3.49, 3.99]) { const l = dans('etamine', s - 0.3, s + 0.3, -0.75, -0.45, 0.55, 2.0); expect(l.length, `${s}`).toBeGreaterThan(80); expect(hauteur(l), `${s}`).toBeGreaterThan(1.1); }
  });
  it.skipIf(special('serenade'))('Aubaine : le kimono bras ouverts, ses deux grandes photos et ses éventails', () => {
    const k = dans('serenade', 3.75, 5.5, -0.75, -0.35, 0.5, 2.05), S = k.flat().map(x => x[0]); expect(k.length).toBeGreaterThan(150); expect(Math.max(...S) - Math.min(...S)).toBeGreaterThan(1.2);
    for (const s of [2.2, 3.3]) expect(dans('serenade', s - 0.55, s + 0.55, -0.91, -0.89, 0.4, 2.25).some(f => aire(...f) > 0.05), `${s}`).toBe(true);
    for (const [s, d, z] of [[1.84, -0.2, 0.35], [4.0, -0.2, 0.35], [4.62, -0.5, 2.2]]) expect(dans('serenade', s - 0.5, s + 0.5, d - 0.15, d + 0.15, z - 0.05, z + 0.5).length, `${s}`).toBeGreaterThan(20);
  });
  it.skipIf(special('florine'))('Sophie-flore : quatre robes, deux par glace', () => {
    for (const s of [0.68, 1.52, 4.08, 4.93]) { const l = dans('florine', s - 0.4, s + 0.4, -0.95, -0.12, 0.6, 1.95); expect(l.length, `${s}`).toBeGreaterThan(400); expect(hauteur(l), `${s}`).toBeGreaterThan(1.0); }
    for (const [a, b] of [[0.2, 2.06], [3.55, 5.4]]) expect(dans('florine', a, b, -0.6, -0.06, 2.3, 2.9).length, `guirlande ${a}`).toBeGreaterThan(60);
  });
  it('côté ombre, rien du paquet n\'est tourné vers le soleil', () => {
    const VERS = [-0.793, 0.507, 0.336];
    for (const cle of CLES) { let max = -1, n = 0; for (const m of ici[cle].q.mailles) { const a = m.att.normal?.a; if (!a) continue; for (let i = 0; i < a.length; i += 3) { n++; max = Math.max(max, (a[i] * VERS[0] + a[i + 1] * VERS[1] + a[i + 2] * VERS[2]) / Math.hypot(a[i], a[i + 1], a[i + 2])); } } expect(n, cle).toBeGreaterThan(1000); expect(max, cle).toBeLessThan(0.02); }
  });
  it('les devantures simples du paquet du lieu s\'effacent derrière elles, drapeau d\'Étame compris', () => {
    for (const cle of CLES) expect(lieu.mailles.filter(m => m.coupes?.some(([c, n]) => c === `pres/${cle}` && n > 0)).length, cle).toBeGreaterThan(1);
    const p = adresse('etamine'); let reste = 0, cede = 0;
    for (const m of lieu.mailles.filter(m => /boutiques-(ombre|soleil)$/.test(m.nom))) { const r = m.idx.length - 3 * (m.coupes ?? []).reduce((n, [, k]) => n + k, 0);
      for (let t = 0; t < m.idx.length; t += 3) if ([0, 1, 2].every(k => { const [s, d, z] = vers(p, m.att.position.a, m.idx[t + k]); return s > 0 && s < 0.5 && d > 0.2 && d < 0.9 && z > 2.9 && z < 3.7; })) { if (t < r) reste++; else cede++; } }
    expect(reste).toBe(0); expect(cede).toBeGreaterThan(3);
  });
  it('les photos des vitrines simples de la rue ont 42 texels par mètre, mesurés sur le paquet', () => {
    const baies = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/tronchet/simple.json', import.meta.url), 'utf8')).baies, tailles = Object.fromEntries(lieu.tex.map(t => [t.nom, t])); let vues = 0;
    for (const p of aLaMain(zone)) {
      const mes = [];
      for (const m of lieu.mailles.filter(m => m.nom === 'tronchet-boutiques-ombre' && m.coupes?.some(([c]) => c === `pres/${p.cle}`))) {
        const T = tailles[lieu.mats.find(x => x.nom === m.mat)?.tex?.map]; if (!T) continue;
        for (let t = 0; t < m.idx.length; t += 3) {
          const I = [0, 1, 2].map(k => m.idx[t + k]), f = I.map(i => vers(p, m.att.position.a, i)); if (!baies.some(({ cle, baie: [a, b, u, v, d] }) => cle === p.cle && f.every(q => q[0] > a - 0.01 && q[0] < b + 0.01 && q[2] > u - 0.01 && q[2] < v + 0.01 && Math.abs(q[1] - d) < 0.02))) continue;
          const A = aire(...f); if (A > 0.02) mes.push([A, aire(...I.map(i => [m.att.uv.a[2 * i] * T.l, m.att.uv.a[2 * i + 1] * T.h]))]);
        }
      }
      const [A, U] = mes.reduce((n, x) => [n[0] + x[0], n[1] + x[1]], [0, 0]); expect(A, p.cle).toBeGreaterThan(1); for (const d of [Math.sqrt(U / A), ...mes.map(x => Math.sqrt(x[1] / x[0]))]) { expect(d, p.cle).toBeGreaterThan(41.5); expect(d, p.cle).toBeLessThan(42.5); } vues++;
    }
    expect(vues).toBe(aLaMain(zone).length);
  });
});
