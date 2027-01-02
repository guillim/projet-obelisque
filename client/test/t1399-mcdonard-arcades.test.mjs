// T1399 (docs/lieux/devantures-hd.md, « Sous les arcades : macadams ») : le McDonard's de la rue de Rivoli, quatre travées, une seule salle. Les paquets publiés, sans rendu.
// T749 : la boutique peut devenir un intérieur à part ; on la cherche par sa clé, et les essais de la chaîne sont alors passés.
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const DEPOT = path.resolve(import.meta.dirname, '../..'), lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'rohan'), CLE = 'macadams', p = zone.pres?.find(q => q.cle === CLE), special = aPart('rohan', CLE), L = 2 * (p?.demi ?? 0), W = L / 4;
const simple = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/rohan/simple.json'), 'utf8'));
const vers = (a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };
const faces = l => l.flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => vers(m.att.position.a, m.idx[3 * t + k]))));
// le lieu range ses coupes en fin d'index : ce que la boutique fait partir (`true`), ou ce qui reste dessiné avec elle
const part = (m, cede) => { let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, x) => n + (x[1] ?? x.n), 0); const l = [[0, o, false]]; for (const x of m.coupes ?? []) { const n = x[1] ?? x.n; l.push([o, o + n, (x[0] ?? x.nom) === `pres/${CLE}`]); o += n; } return faces([m]).filter((_, i) => l.some(([a, b, q]) => i >= a && i < b && q === cede)); };
const max = (l, k) => l.reduce((n, f) => Math.max(n, ...f.map(v => v[k])), -Infinity), min = (l, k) => l.reduce((n, f) => Math.min(n, ...f.map(v => v[k])), Infinity);

describe('T1399 : McDonard\'s, sous les arcades de la rue de Rivoli', () => {
  let ici, metier, lieu, hd;
  const dans = (s0, s1, d0, d1, z0, z1, l = hd) => l.filter(f => f.every(([s, d, z]) => s > s0 && s < s1 && d > d0 && d < d1 && z > z0 && z < z1));
  beforeAll(async () => { ici = await lire(paquetPres('rohan', p)); metier = special ? undefined : (await lire(paquetMetier('mcdonard'))).q; lieu = await lire(zone); hd = faces(ici.q.mailles); });

  it('tient ses bornes, avec le dedans de la chaîne ou à part ; le lieu reste sous son plafond', () => {
    expect(p.metier).toBe(special ? undefined : 'mcdonard'); expect(refusPres(ici.q, metier)).toBe(''); expect(ici.octets).toBeLessThan(PRES.OCTETS ?? 400000);
    expect(lieu.octets).toBeLessThanOrEqual(zone.octetsMax ?? 2097152);
  });
  it.skipIf(special)('le dedans est celui de la chaîne : comptoir, quatre menus, quatre bornes, deux salons', () => {
    const n = k => ici.q.pieces.filter(x => x[0].startsWith(k)).length; expect(n('menu-')).toBe(4); expect(n('borne-')).toBe(4); expect(n('banquette')).toBeGreaterThanOrEqual(3); expect(n('fontaine')).toBe(1);
  });
  it('les quatre travées ont chacune sa porte en retrait, sa glace et son bandeau', () => {
    for (let k = 0; k < 4; k++) {
      const o = W * k; expect(dans(o + 0.7, o + 1.75, -0.35, -0.1, 0, 2.6).length, `porte ${k}`).toBeGreaterThan(30);
      expect(dans(o + 1.75, o + 2.85, -0.08, 0.05, 0.15, 2.6).length, `cadre ${k}`).toBeGreaterThan(8); expect(dans(o + 0.4, o + 3.2, 0.13, 0.15, 2.5, 3.3).length, `bandeau ${k}`).toBeGreaterThan(1);
    }
  });
  it('rien ne sort de sa place : ni vers la galerie, ni au-dessus de la corniche, ni chez les voisins', () => {
    expect(max(hd.filter(f => min([f], 2) > 0.15), 1)).toBeLessThan(0.26); expect(max(hd, 1)).toBeLessThan(0.4);      // au sol, l'ombre du pied (`E.pied`) avance un peu plus
    expect(max(hd, 2)).toBeLessThan(3.38); expect(min(hd, 0)).toBeGreaterThan(-0.01); expect(max(hd, 0)).toBeLessThan(L + 0.01); expect(min(hd, 1)).toBeGreaterThan(-3.2);
  });
  it('la simple cède en entier, la pierre de la galerie reste ; aucun mur du lieu ne traverse la salle', () => {
    let cede = 0; const visible = lieu.q.mailles.filter(m => !/^(repli|loin)/.test(m.nom) && m.nom.startsWith('rohan-'));
    for (const m of visible) {
      const reste = part(m, false); cede += part(m, true).length;
      if (!m.nom.includes('sol')) expect(dans(0.1, L - 0.1, -2.9, -0.3, 0.15, 2.9, reste.map(f => [[0, 1, 2].map(k => (f[0][k] + f[1][k] + f[2][k]) / 3)])).length, m.nom).toBe(0);
      if (/mur/.test(m.nom)) expect(part(m, true).length, m.nom).toBe(0);
    }
    expect(cede).toBeGreaterThan(200); expect(dans(-0.4, L + 0.4, -0.01, 0.2, -0.1, 5.4, visible.filter(m => m.nom === 'rohan-mur-ombre').flatMap(m => part(m, false))).length).toBeGreaterThan(20);
  });
  it('de loin : huit baies photographiées, sans que le lieu pèse plus qu\'avant ses photos', () => {
    expect(simple.baies.filter(x => x.cle === CLE).length).toBe(8); expect(simple.densite).toBeGreaterThan(35); expect(lieu.octets).toBeLessThan(simple.avant.octets);
  });
});
