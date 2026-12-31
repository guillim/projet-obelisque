// T931 (docs/lieux/devantures-hd.md) : Kuiten, Cosy, Village Madeleine, rue Tronchet. Les paquets publiés, sans rendu.
// T749 : chacune peut devenir un intérieur à part ; on la cherche par sa clé, et les essais du métier sont alors passés. Appui, corniche et dessous de store : essai t901, qui prend toute la rue.
import fs from 'node:fs';
import { aLaMain } from './pres-auto.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres?.find(p => p.cle === cle);
const METIER = { kuiten: 'vetements', cosy: 'vetements', village: 'cafe' }, CLES = Object.keys(METIER), special = cle => aPart('tronchet', cle);
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);
/** Un sommet dans le repère de la devanture : le long du mur, vers la rue, hauteur. */
const vers = (p, a, i) => { const x = a[3 * i] - p.x, y = -a[3 * i + 2] - p.y; return [-x * p.ny + y * p.nx, x * p.nx + y * p.ny, a[3 * i + 1]]; };

describe('T931 : Kuiten, Cosy, Village Madeleine', () => {
  const ici = {}, metier = {}; let lieu;
  beforeAll(async () => {
    lieu = (await lire(zone)).q; for (const cle of [...CLES, 'jamais']) ici[cle] = await lire(paquetPres('tronchet', adresse(cle)));
    for (const cle of CLES) metier[cle] = (await lire(paquetMetier(METIER[cle]))).q;
  });
  /** Triangles que la simple cède à l'adresse : corps, coins et couleur de sommet s'il y en a une. */
  const cedes = cle => {
    const p = adresse(cle), l = [];
    for (const m of lieu.mailles) for (let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, [, k]) => n + k, 0), i = 0; i < (m.coupes ?? []).length; o += m.coupes[i++][1]) {
      if (m.coupes[i][0] !== `pres/${cle}`) continue;
      for (let t = o; t < o + m.coupes[i][1]; t++) { const j = [0, 1, 2].map(k => m.idx[3 * t + k]); l.push({ mat: m.mat, S: j.map(k => vers(p, m.att.position.a, k)), C: m.att.color && [0, 1, 2].map(k => m.att.color.a[m.att.color.t * j[0] + k]) }); }
    }
    return l;
  };
  it.each(CLES)('%s tient ses plafonds, avec son métier ou à part', cle => {
    expect(adresse(cle).metier).toBe(special(cle) ? undefined : METIER[cle]);
    expect(refusPres(ici[cle].q, special(cle) ? undefined : metier[cle])).toBe(''); expect(ici[cle].octets).toBeLessThan(250000);
  });
  it.each(CLES.filter(c => !special(c)))('%s est garnie, pas vidée pour tenir le plafond', cle => {
    const n = poses(ici[cle].q, metier[cle]); expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(cle === 'kuiten' ? 4500 : 5500);      // Kuiten n'a que 5 m de large
  });
  it.each(['kuiten', 'cosy'].filter(c => !special(c)))('%s, à l\'ombre : ses pièces sont celles du métier, posées derrière la glace', cle => {
    expect(ici[cle].q.pieces.length).toBeGreaterThan(6); for (const [nom, , d] of ici[cle].q.pieces) expect(d, nom).toBeLessThan(-0.15);
  });
  it.skipIf(special('village'))('Village Madeleine, au soleil : salle cuite sur place, et les nuages passent dehors comme sur la devanture simple', () => {
    expect(ici.village.q.pieces).toEqual([]); expect(ici.village.q.mats.every(m => !m.uni?.uNuage)).toBe(true);
  });
  it.skipIf(['kuiten', 'cosy', 'jamais'].some(special))('les trois boutiques de mode ne montrent pas la même vitrine', () => {
    const l = ['kuiten', 'cosy', 'jamais'].map(c => new Set(ici[c].q.pieces.map(x => x[0])));
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { const deux = [...l[a]].filter(x => l[b].has(x)).length, tous = new Set([...l[a], ...l[b]]).size; expect(deux / tous, `${a}/${b}`).toBeLessThan(0.5); }
  });
  it('les devantures simples du paquet du lieu s\'effacent derrière elles', () => {
    for (const cle of CLES) expect(lieu.mailles.filter(m => m.coupes?.some(([c, n]) => c === `pres/${cle}` && n > 0)).length, cle).toBeGreaterThan(1);
  });
  it('Village Madeleine, devanture simple : la retombée du store, à 2,80 m du mur, est rayée de deux teintes comme la HD', () => {
    const p = adresse('village'), bandes = new Map();
    for (const m of lieu.mailles) for (let o = m.idx.length / 3 - (m.coupes ?? []).reduce((n, [, k]) => n + k, 0), i = 0; i < (m.coupes ?? []).length; o += m.coupes[i++][1]) {
      if (m.coupes[i][0] !== 'pres/village') continue;
      for (let t = o; t < o + m.coupes[i][1]; t++) {
        const j = [0, 1, 2].map(k => m.idx[3 * t + k]), S = j.map(k => vers(p, m.att.position.a, k)), Z = S.map(x => x[2]), U = j.map(k => `${m.att.uv?.a[2 * k]}/${m.att.uv?.a[2 * k + 1]}`);
        if (S.every(x => x[1] > 2.7) && Math.max(...Z) - Math.min(...Z) > 0.1 && new Set(U).size === 1) { const s = Math.round(Math.min(...S.map(x => x[0])) * 10); bandes.set(s, U[0]); }      // une bande : un seul texel de la feuille
      }
    }
    const l = [...bandes].sort((a, b) => a[0] - b[0]);
    expect(l.length).toBeGreaterThan(7);
    for (let i = 1; i < l.length; i++) if (l[i][0] - l[i - 1][0] < 7) expect(l[i][1], `${l[i][0] / 10} m`).not.toBe(l[i - 1][1]);      // deux bandes voisines (le nom coupe la rangée au milieu)
  });
  it('Village Madeleine, devanture simple : chaises noires et écrues, comme le cannage de la HD', () => {
    const l = cedes('village').filter(({ S, C }) => C && S.every(x => x[1] > 0.4 && x[2] < 1.1)).map(f => f.C);
    expect(l.filter(c => Math.max(...c) < 0.06).length).toBeGreaterThan(20); expect(l.filter(([r, v, b]) => r > 0.4 && v > 0.6 * r && b > 0.4 * r).length).toBeGreaterThan(20); expect(l.filter(([r, v]) => r > 3 * v)).toEqual([]);
  });
  it.each(['kuiten', 'cosy'])('%s, devanture simple : le dessous du bandeau de pierre a la teinte de la HD, et non l\'olive du mobilier', cle => {
    const bas = cedes(cle).filter(({ S: [a, b, c] }) => Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) < 0.02 && Math.min(a[2], b[2], c[2]) > 2.3 && Math.min(a[1], b[1], c[1]) > -0.1 && Math.max(a[1], b[1], c[1]) > 0.1
      && (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0.05);      // tourné vers le bas
    expect(bas.length).toBeGreaterThan(1); expect(bas.filter(f => f.mat === 'vcFlat')).toEqual([]);
  });
  it.each(['kuiten', 'cosy'])('%s : autour de la porte, une seule face par plan ; pierre et acier superposés clignotaient', cle => {
    const p = adresse(cle), L = 2 * p.demi, milieu = cle === 'kuiten' ? 2.5 : 5.3, plans = { gauche: [], droite: [], haut: [] };
    for (const m of ici[cle].q.mailles) for (let t = 0; t < m.idx.length; t += 3) {
      const S = [0, 1, 2].map(k => vers(p, m.att.position.a, m.idx[t + k])).map(([s, d, z]) => [s + L / 2 - milieu, d, z]), tous = f => S.every(f), [A, B, C] = S;
      // les dos ne se dessinent pas : le côté vient de l'ordre des sommets (repère inversé), les normales écrites regardent toutes la rue
      const cote = (u, v) => -Math.sign((B[u] - A[u]) * (C[v] - A[v]) - (B[v] - A[v]) * (C[u] - A[u])), n = cote(1, 2), h = cote(0, 1);
      if (n > 0 && tous(x => Math.abs(x[0] + 0.65) < 0.001 && x[1] > -0.17 && x[1] < 0.07)) plans.gauche.push(S.map(x => [x[1], x[2]]));
      if (n < 0 && tous(x => Math.abs(x[0] - 0.65) < 0.001 && x[1] > -0.17 && x[1] < 0.07)) plans.droite.push(S.map(x => [x[1], x[2]]));
      if (h < 0 && tous(x => x[2] > 2.4 && Math.abs(x[2] - S[0][2]) < 0.001 && x[1] > -0.17 && x[1] < 0.15) && Math.abs(S[0][2] - (cle === 'kuiten' ? 2.54 : 2.94)) < 0.002) plans.haut.push(S.map(x => [x[1], x[0]]));
    }
    const dans = ([x, y], [a, b, c]) => { const k = (u, v) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]), l = [k(a, b), k(b, c), k(c, a)]; return l.every(v => v > 1e-6) || l.every(v => v < -1e-6); };
    for (const [ou, T, points] of [['gauche', plans.gauche, [0.55, 1.13, 1.71, 2.21]], ['droite', plans.droite, [0.55, 1.13, 1.71, 2.21]], ['haut', plans.haut, [-0.43, -0.11, 0.23, 0.47]]])
      for (const q of points) for (const d of [-0.101, -0.043, 0.027]) expect(T.filter(t => dans([d, q], t)).length, `${ou} ${d} ${q}`).toBe(1);
  });
  it('toute la rue, devanture simple : les joues des baies montent jusqu\'au plafond, aucun jour d\'un texel sur le ciel', () => {
    for (const { cle } of aLaMain(zone)) {
      const photos = cedes(cle).filter(f => f.mat !== 'vcFlat' && f.mat !== 'z-vitrine').map(({ S }) => [0, 1, 2].map(k => [Math.min(...S.map(x => x[k])), Math.max(...S.map(x => x[k]))]));
      const plafonds = photos.filter(([, d, z]) => z[1] - z[0] < 0.02 && z[0] > 2.3 && d[0] < -0.5 && d[1] < 0.1), joues = photos.filter(([s, d, z]) => s[1] - s[0] < 0.01 && d[0] < -0.2 && d[1] < 0.2 && z[1] - z[0] > 0.1);
      expect(plafonds.length, cle).toBeGreaterThan(1); let vues = 0;
      for (const [s, , z] of plafonds) for (const bord of s) { const l = joues.filter(j => Math.abs(j[0][0] - bord) < 0.02); if (!l.length) continue; vues++; expect(Math.max(...l.map(j => j[2][1])), `${cle} ${bord.toFixed(2)}`).toBeGreaterThan(z[1] - 0.012); }
      expect(vues, cle).toBeGreaterThan(3);
    }
  });
  it('Kuiten et Cosy, devanture simple : le bas du châssis d\'acier est là, comme en HD', () => {
    for (const cle of ['kuiten', 'cosy']) {
      const bas = cedes(cle).filter(({ S }) => S.every(x => Math.abs(x[1] - 0.042) < 0.012 && x[2] < 0.35) && Math.max(...S.map(x => x[0])) - Math.min(...S.map(x => x[0])) > 1.2);
      expect(bas.length, cle).toBeGreaterThanOrEqual(4);
    }
  });
});
