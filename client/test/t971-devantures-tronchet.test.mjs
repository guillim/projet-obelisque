// T971 (docs/lieux/devantures-hd.md) : Le Week-end, Rubber D, Arthus, rue Tronchet, trois métiers. Les paquets publiés, sans rendu.
// T749 : chacune peut devenir un intérieur à part ; on la cherche par sa clé, et les essais du métier sont alors passés. Appui, corniche et dessous de store : essai t901, qui prend toute la rue.
import fs from 'node:fs';
import { aLaMain } from './pres-auto.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres?.find(p => p.cle === cle), special = cle => aPart('tronchet', cle);
const METIERS = { dimanche: 'cafe', tourmaline: 'bijoux', artus: 'vetements' }, CLES = Object.keys(METIERS), AUTRES = zone.pres.filter(p => !CLES.includes(p.cle)).map(p => p.cle);
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[3 * i + 1]]; };

describe('T971 : Le Week-end, Rubber D, Arthus', () => {
  const ici = {}, metier = {}; let lieu;
  beforeAll(async () => { lieu = (await lire(zone)).q; for (const m of Object.values(METIERS)) metier[m] = (await lire(paquetMetier(m))).q; for (const cle of [...CLES, ...AUTRES]) ici[cle] = await lire(paquetPres('tronchet', adresse(cle))); });
  /** Triangles du dehors et de la salle, cuits à l'adresse, dans le repère de la devanture. */
  const faces = (cle, voile = true) => ici[cle].q.mailles.filter(m => voile || !m.nom.endsWith('-voile')).flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, t) => [0, 1, 2].map(k => { const i = m.idx[3 * t + k]; return [...vers(adresse(cle), m.att.position.a, i), m.att.uv.a[2 * i], m.att.uv.a[2 * i + 1]]; })));
  const dans = (cle, s0, s1, d0, d1, z0, z1) => faces(cle).filter(f => f.every(([s, d, z]) => s > s0 && s < s1 && d > d0 && d < d1 && z > z0 && z < z1));

  it.each(CLES)('%s tient ses plafonds, avec son métier ou à part', cle => {
    expect(adresse(cle).metier).toBe(special(cle) ? undefined : METIERS[cle]);
    expect(refusPres(ici[cle].q, special(cle) ? undefined : metier[METIERS[cle]])).toBe(''); expect(ici[cle].octets).toBeLessThan(250000);
  });
  it.each([['dimanche', 5200], ['tourmaline', 4000], ['artus', 5200]].filter(([c]) => !special(c)))('%s est garnie à sa largeur, pas vidée pour tenir le plafond', (cle, bas) => {
    const n = poses(ici[cle].q, metier[METIERS[cle]]); expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(bas); expect(ici[cle].q.pieces.length).toBeGreaterThan(6);
  });
  it.each(CLES.filter(c => !special(c)))('%s n\'est la copie d\'aucune boutique de la rue du même métier : moins de la moitié des pièces en commun', cle => {
    const l = c => new Set(ici[c].q.pieces.map(x => x[0])), a = l(cle), M = AUTRES.filter(c => adresse(c).metier === METIERS[cle]); expect(M.length).toBeGreaterThan(0);
    for (const c of M) { const b = l(c); expect([...a].filter(x => b.has(x)).length / new Set([...a, ...b]).size, c).toBeLessThan(0.5); }
  });
  it.skipIf(special('tourmaline'))('Rubber D : la montre géante pend au milieu de la glace, entière, tournée vers la rue', () => {
    const l = dans('tourmaline', 0.6, 1.02, -0.6, -0.26, 1.45, 2.95), Z = l.flat().map(x => x[2]); expect(l.length).toBeGreaterThan(400); expect(Math.max(...Z) - Math.min(...Z)).toBeGreaterThan(0.95);
    const m = ici.tourmaline.q.mailles, p = adresse('tourmaline'); let rue = 0, fond = 0;
    for (const x of m) for (let i = 0; i < x.att.position.a.length / 3; i++) { const [s, d, z] = vers(p, x.att.position.a, i); if (s > 0.72 && s < 0.9 && d > -0.6 && d < -0.3 && z > 1.5 && z < 1.75 && x.att.normal) { const v = x.att.normal.a[3 * i] * p.nx - x.att.normal.a[3 * i + 2] * p.ny; if (v > 0.3) rue++; else if (v < -0.3) fond++; } }
    expect(rue).toBeGreaterThan(10); expect(rue).toBeGreaterThan(fond);
  });
  it.skipIf(special('tourmaline'))('Rubber D : quatre tringles de bracelets à changer, de part et d\'autre de la montre', () => {
    for (const s of [0.42, 1.2]) for (const z of [1.52, 2.02]) expect(dans('tourmaline', s - 0.2, s + 0.2, -0.6, -0.36, z - 0.24, z + 0.03).length, `${s} ${z}`).toBeGreaterThan(120);
  });
  it('côté ombre, rien du paquet n\'est tourné vers le soleil, ni ici ni chez les six premières du même trottoir (B1451)', () => {
    const VERS = [-0.793, 0.507, 0.336];
    for (const cle of [...CLES, 'madeleine', 'croizel', 'jamais', 'centrale', 'kuiten', 'cosy']) { let max = -1, n = 0; for (const m of ici[cle].q.mailles) { const a = m.att.normal?.a; if (!a) continue; for (let i = 0; i < a.length; i += 3) { n++; max = Math.max(max, (a[i] * VERS[0] + a[i + 1] * VERS[1] + a[i + 2] * VERS[2]) / Math.hypot(a[i], a[i + 1], a[i + 2])); } } expect(n, cle).toBeGreaterThan(1000); expect(max, cle).toBeLessThan(0.02); }
  });
  it.skipIf(special('artus'))('Arthus : neuf caleçons sur la corde de la grande glace, un dans la petite', () => {
    const L = dans('artus', 2.6, 7.5, -0.8, -0.45, 1.55, 2.2), pris = new Set(L.flat().map(x => Math.floor((x[0] - 2.72) / 0.512))); expect(L.length).toBeGreaterThan(850); for (let i = 0; i < 9; i++) expect(pris.has(i), `${i}`).toBe(true);
    expect(dans('artus', 0.3, 0.86, -0.8, -0.45, 1.55, 2.2).length).toBeGreaterThan(90);
  });
  it('Le Week-end : trois rangs de tables et leurs douze chaises, sous le store', () => {
    for (const s of [1.75, 3.85, 5.95]) for (const y of [0.75, 2.05]) for (const g of [-1, 1]) expect(dans('dimanche', s + g * 0.65 - 0.4, s + g * 0.65 + 0.4, y - 0.4, y + 0.4, 0.05, 1.1).length, `${s} ${y} ${g}`).toBeGreaterThan(60);
  });
  it.each([['dimanche', 0.35, 7.35], ['village', 0.35, 7.15]])('%s : l\'image des deux haies se raccorde d\'un pas à l\'autre (elle repartait de l\'autre bord de sa tuile, un fil rouge au milieu, T991)', (cle, ...haies) => {
    for (const h of haies) {
      const u = new Map(); let n = 0;
      for (const f of faces(cle)) { const Z = f.map(x => x[2]); if (!f.every(([s, d, z]) => Math.abs(s - h) < 0.3 && d > 0.4 && d < 2.35 && z > 0.5 && z < 1.25) || Math.max(...Z) - Math.min(...Z) < 0.2) continue; n++; for (const x of f) { const k = x.slice(0, 3).map(q => q.toFixed(2)).join(); u.set(k, [...(u.get(k) ?? []), x[3]]); } }
      expect(n).toBeGreaterThan(40); for (const [k, l] of u) expect(Math.max(...l) - Math.min(...l), `${h} : ${k}`).toBeLessThan(0.002);
    }
  });
  it('Rubber D : la porte est là et touche le pilastre du bout, aucune face de bois sans largeur à cet endroit', () => {
    // De la vitrine au bout de la façade, tous les 2 cm : du bois sans trou en bas du vantail et sur la traverse de l'imposte ; à 1 m, un montant de chaque côté de la glace (T991 : ôter la porte laissait l'essai vert).
    const devant = faces('tourmaline', false).filter(f => f.every(([s, d]) => s > 1.4 && s < 2.7 && d > -0.2 && d < 0.2)), plein = (s, z) => devant.some(([a, b, c]) => { const w = (p, q) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (s - p[0]), x = w(a, b), y = w(b, c), t = w(c, a); return (x > 0 && y > 0 && t > 0) || (x < 0 && y < 0 && t < 0); });
    const trous = z => Array.from({ length: 53 }, (_, i) => 1.531 + 0.02 * i).filter(s => !plein(s, z)).map(s => s.toFixed(2));
    for (const z of [0.2, 0.35, 2.2]) expect(trous(z), `${z} m`).toEqual([]);
    const vitre = trous(1).map(Number); expect(vitre.length).toBeGreaterThan(30); expect(vitre[0]).toBeGreaterThan(1.58); expect(vitre.at(-1)).toBeLessThan(2.32);
    for (const f of faces('tourmaline')) { const [a, b, c] = f, u = b.slice(0, 3).map((x, i) => x - a[i]), v = c.slice(0, 3).map((x, i) => x - a[i]); expect(Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])).toBeGreaterThan(1e-9); }
  });
  // La densité des photos se mesure sur le paquet, pour toute la rue : essai t991.
  it('les devantures simples du paquet du lieu s\'effacent derrière elles', () => {
    for (const cle of CLES) expect(lieu.mailles.filter(m => m.coupes?.some(([c, n]) => c === `pres/${cle}` && n > 0)).length, cle).toBeGreaterThan(1);
  });
  it('une devanture HD emporte aussi l\'enseigne en drapeau de la simple : pas deux drapeaux l\'un sur l\'autre', () => {
    const cedes = {};
    for (const p of aLaMain(zone)) for (const m of lieu.mailles.filter(m => /boutiques-(ombre|soleil)$/.test(m.nom))) {
      const reste = m.idx.length - 3 * (m.coupes ?? []).reduce((n, [, k]) => n + k, 0); let o = reste;
      const drapeau = (a, b) => { let n = 0; for (let t = a; t < b; t += 3) n += [0, 1, 2].every(k => { const [s, d, z] = vers(p, m.att.position.a, m.idx[t + k]); return s > 0 && s < 2 * p.demi && Math.min(s, 2 * p.demi - s) < 0.5 && d > 0.2 && d < 0.9 && z > 2.9 && z < 3.7; }); return n; };
      expect(drapeau(0, reste), p.cle).toBe(0);
      for (const [c, n] of m.coupes ?? []) { if (c === `pres/${p.cle}`) cedes[p.cle] = (cedes[p.cle] ?? 0) + drapeau(o, o + 3 * n); o += 3 * n; }
    }
    for (const cle of ['centrale', 'cuvex', 'baleine', 'jacadabra', 'tourmaline', 'artus']) expect(cedes[cle], cle).toBeGreaterThan(3);      // ses deux images au moins
  });
  it('Le Week-end : sa toile, ses lampes et ses rangs de tables simples cèdent jusqu\'au bout de la terrasse', () => {
    const p = adresse('dimanche'); let n = 0, cede = 0;
    for (const m of lieu.mailles.filter(m => /-(boutiques|mobilier)/.test(m.nom))) {
      const reste = m.idx.length - 3 * (m.coupes ?? []).reduce((k, [, c]) => k + c, 0);
      const dedans = t => [0, 1, 2].every(k => { const [s, d, z] = vers(p, m.att.position.a, m.idx[t + k]); return s > 0.05 && s < 2 * p.demi - 0.05 && d > 1.3 && d < 2.85 && z > 0.12 && z < 3.62; });
      for (let t = 0; t < m.idx.length; t += 3) if (dedans(t)) { if (t < reste) n++; else cede++; }
    }
    expect(n).toBe(0); expect(cede).toBeGreaterThan(100);
  });
  it.skipIf(special('dimanche'))('Le Week-end : cinq lampes allumées sous la toile, aux places de la simple', () => {
    const verres = dans('dimanche', 0, 7.7, 2.45, 2.55, 3.12, 3.18).map(f => (Math.min(...f.map(q => q[0])) + Math.max(...f.map(q => q[0]))) / 2).sort((a, b) => a - b);
    expect(verres).toHaveLength(10); verres.forEach((s, i) => expect(Math.abs(s - 0.81 - 1.52 * Math.floor(i / 2))).toBeLessThan(0.02));
  });
});
