// T901 (docs/lieux/devantures-hd.md) : Centrale d'Optique, Pierre Cuvex, Caramel, rue Tronchet, et le jour au-dessus des six corniches de la rue.
// Les paquets publiés, sans rendu. T749 : chacune peut devenir un intérieur à part ; on la cherche par sa clé, et les essais du métier sont alors passés.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres?.find(p => p.cle === cle);
const METIER = { centrale: 'opticien', cuvex: 'bijoux', caramel: 'chaussures' }, CLES = Object.keys(METIER), SOLEIL = ['cuvex', 'caramel'];
const TOUTES = ['madeleine', 'croizel', 'jamais', ...CLES, 'kuiten', 'cosy', 'village'], special = cle => aPart('tronchet', cle);
/** Triangles d'une adresse une fois ses pièces posées. */
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);
/** Un sommet dans le repère de la devanture : le long du mur, vers la rue, hauteur. */
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx, x * p.nx + y * p.ny, a[3 * i + 1]]; };

describe('T901 : trois devantures de plus rue Tronchet', () => {
  const ici = {}, metier = {}; let lieu;
  beforeAll(async () => {
    lieu = (await lire(zone)).q; for (const cle of TOUTES) ici[cle] = await lire(paquetPres('tronchet', adresse(cle)));
    for (const cle of CLES) metier[cle] = (await lire(paquetMetier(METIER[cle]))).q;
  });
  it.each(CLES)('%s tient ses plafonds, avec son métier ou à part', cle => {
    expect(adresse(cle).metier).toBe(special(cle) ? undefined : METIER[cle]);
    expect(refusPres(ici[cle].q, special(cle) ? undefined : metier[cle])).toBe(''); expect(ici[cle].octets).toBeLessThan(250000);
  });
  it.each(CLES.filter(c => !special(c)))('%s est garnie, pas vidée pour tenir le plafond', cle => {
    const n = poses(ici[cle].q, metier[cle]); expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(4900);
  });
  it.each(['centrale'].filter(c => !special(c)))('%s, à l\'ombre : ses pièces sont celles du métier, posées derrière la glace', cle => {
    expect(ici[cle].q.pieces.length).toBeGreaterThan(8); for (const [nom, , d] of ici[cle].q.pieces) expect(d, nom).toBeLessThan(-0.15);
  });
  it.each(SOLEIL.filter(c => !special(c)))('%s, au soleil : salle cuite sur place, et les nuages passent dehors comme sur la devanture simple', cle => {
    expect(ici[cle].q.pieces).toEqual([]); expect(ici[cle].q.mats.every(m => !m.uni?.uNuage)).toBe(true);
  });
  it('les devantures simples du paquet du lieu s\'effacent derrière elles', () => {
    for (const cle of CLES) expect(lieu.mailles.filter(m => m.coupes?.some(([c, n]) => c === `pres/${cle}` && n > 0)).length, cle).toBeGreaterThan(1);
  });
  it.each(TOUTES)('%s, devanture simple : aucun plafond de baie dans le mobilier, dont la matière n\'y reçoit que le sable du sol', cle => {
    const p = adresse(cle); let ocres = 0, photo = 0;
    for (const m of lieu.mailles) for (let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, [, k]) => n + k, 0), i = 0; i < (m.coupes ?? []).length; o += m.coupes[i++][1]) {
      if (m.coupes[i][0] !== `pres/${cle}`) continue;
      for (let t = o; t < o + m.coupes[i][1]; t++) {
        const S = [0, 1, 2].map(j => vers(p, m.att.position.a, m.idx[3 * t + j])), D = S.map(x => x[1]), Z = S.map(x => x[2]);
        if (Math.max(...Z) - Math.min(...Z) > 0.02 || Math.min(...Z) < 2.3 || Math.max(...Z) > p.haut - 0.3 || Math.min(...D) > -0.5 || Math.max(...D) < 0) continue;
        if (m.mat === 'vcFlat') ocres++; else photo++;
      }
    }
    expect(ocres).toBe(0); expect(photo).toBeGreaterThan(3);
  });
  /** Les triangles que la devanture simple cède à la HD : matière, coins dans le repère de la devanture, normale (w : celle du sens de tracé) et normales écrites. */
  const cedes = cle => {
    const p = adresse(cle), l = [];
    for (const m of lieu.mailles) for (let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, [, k]) => n + k, 0), i = 0; i < (m.coupes ?? []).length; o += m.coupes[i++][1]) {
      if (m.coupes[i][0] !== `pres/${cle}`) continue;
      for (let t = o; t < o + m.coupes[i][1]; t++) {
        const j = [0, 1, 2].map(k => m.idx[3 * t + k]), P = j.map(k => [...m.att.position.a.slice(3 * k, 3 * k + 3)]), u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((x, k) => x - P[0][k]);
        const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], aire = Math.hypot(...c) || 1e-9;
        l.push({ mat: m.mat, S: j.map(k => vers(p, m.att.position.a, k)), w: c.map(x => x / aire), aire: aire / 2, N: m.att.normal && j.map(k => m.att.normal.a[3 * k] * p.nx - m.att.normal.a[3 * k + 2] * p.ny) });
      }
    }
    return l;
  };
  it('devanture simple de Cuvex : le drapeau est éclairé comme la rue, et non tourné vers l\'ombre', () => {
    const faces = cedes('cuvex').filter(({ S, N, mat }) => N && mat !== 'vcFlat' && Math.max(...S.map(x => x[0])) - Math.min(...S.map(x => x[0])) < 0.02 && Math.min(...S.map(x => x[1])) > 0.16);
    expect(faces.length).toBeGreaterThan(1); for (const f of faces) for (const n of f.N) expect(n).toBeGreaterThan(0.95);
  });
  it.each(['madeleine', 'croizel', 'jamais', 'caramel', 'village'])('%s, devanture simple : le dessous du store a la teinte de la HD, hors du mobilier qui l\'éteint', cle => {
    const l = cedes(cle).filter(({ S, w, aire }) => w[1] < -0.3 && aire > 0.04 && Math.max(...S.map(x => x[1])) > 0.5 && Math.min(...S.map(x => x[2])) > 2.2);
    expect(l.length).toBeGreaterThan(0); expect(l.filter(f => f.mat === 'vcFlat')).toEqual([]);
  });
  it.each(TOUTES)('%s, devanture simple : l\'appui des vitrines n\'est plus dans le mobilier, et l\'allège est au nu des piles', cle => {
    const l = cedes(cle), appuis = l.filter(({ S, w, aire }) => w[1] > 0.95 && aire > 0.02 && Math.min(...S.map(x => x[1])) < -0.3 && Math.max(...S.map(x => x[1])) > -0.1 && Math.max(...S.map(x => x[2])) < 1.1);
    expect(appuis.length).toBeGreaterThan(1); expect(appuis.filter(f => f.mat === 'vcFlat')).toEqual([]);
    const p = adresse(cle), devant = l.filter(({ S, w, aire }) => aire > 0.02 && w[0] * p.nx - w[2] * p.ny > 0.95 && Math.min(...S.map(x => x[2])) < 0.05 && S.every(x => x[1] > 0.015 && x[1] < 0.16)), nus = devant.map(f => f.S[0][1]);
    const haut = devant.map(f => Math.max(...f.S.map(x => x[2]))); expect(Math.min(...haut)).toBeLessThan(1.2); expect(Math.max(...haut)).toBeGreaterThan(2);
    expect(Math.max(...nus) - Math.min(...nus)).toBeLessThan(0.01);
  });
  it.each(TOUTES)('%s : aucun jour entre le haut de la devanture et le mur au-dessus', cle => {
    const p = adresse(cle), haut = Math.max(...ici[cle].q.mailles.flatMap(m => { const a = m.att.position.a, h = []; for (let i = 0; i < a.length / 3; i++) { const [, d, z] = vers(p, a, i); if (d > -0.1 && d < 0.12) h.push(z); } return h; }));
    const bas = [];
    for (const m of lieu.mailles) {
      if (!m.nom.startsWith('tronchet-murs')) continue;
      let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, [, k]) => n + k, 0); const gardes = [[0, o]];
      for (const [c, n] of m.coupes ?? []) { if (c !== `pres/${cle}`) gardes.push([o, o + n]); o += n; }
      for (const [a, b] of gardes) for (let t = a; t < b; t++) {
        const S = [0, 1, 2].map(j => vers(p, m.att.position.a, m.idx[3 * t + j])), z = Math.min(...S.map(s => s[2]));
        if (Math.max(...S.map(s => s[0])) > 0.3 - p.demi && Math.min(...S.map(s => s[0])) < p.demi - 0.3 && S.every(s => Math.abs(s[1]) < 0.12) && z > 2.9 && z < 4.2) bas.push(z);
      }
    }
    expect(bas.length).toBeGreaterThan(0); expect(haut).toBeGreaterThan(Math.min(...bas) + 0.005);
  });
});
