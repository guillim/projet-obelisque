// T737 (docs/lieux/devantures-hd.md) : les devantures proches du havre et leur coupe, telles qu'elles sont publiées.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import { refusPres } from '../src/zones/pres';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const cat = ZONES.find(z => z.nom === 'havre');
const lire = async paq => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(paq)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), { ...cat, ...paq }, t.length); };
/** Sommets d'un triangle dans le repère d'une devanture : le long (0 au milieu), devant (> 0 : la rue), hauteur. */
const local = (m, i, p) => [0, 1, 2].map(k => { const v = 3 * m.idx[i + k], P = m.att.position.a, x = P[v] - p.x, y = -P[v + 2] - p.y; return [y * p.nx - x * p.ny, x * p.nx + y * p.ny, P[v + 1]]; });
/** Où commencent et finissent les bouts d'un maillage, par clé. */
const bouts = m => { let o = m.idx.length - 3 * (m.coupes ?? []).reduce((n, c) => n + c[1], 0); return (m.coupes ?? []).map(([cle, n]) => ({ cle, de: o, a: o += 3 * n })); };

/** Jusqu'où chacune avance et monte (m) : les trois premières, puis le 119 (T1397), son grand store, sa balustrade et son M en potence. */
const BOITE = { helmia: [1.3, 4, 3.9], marceau: [1.3, 4, 3.9], paulino: [1.3, 4, 3.9], mcdonard: [1.6, 4.3, 4.3] };

describe('T737 : devantures proches du havre', () => {
  let lieu; const pres = {}, metiers = {};
  beforeAll(async () => { lieu = await lire(cat); for (const p of cat.pres) { pres[p.cle] = await lire(paquetPres(cat.nom, p)); if (p.metier) metiers[p.metier] ??= await lire(paquetMetier(p.metier)); } });

  it('Théma, Edenne, Paulo et le McDonard\'s du 119, dans les bornes du moteur', () => {
    expect(cat.pres.map(p => p.cle)).toEqual(['helmia', 'marceau', 'paulino', 'mcdonard']);
    for (const p of cat.pres) expect(refusPres(pres[p.cle], metiers[p.metier]), p.cle).toBe('');
  });

  it('le mur se dessine de la rue vers le fond', () => {
    for (const p of cat.pres) {
      const m = pres[p.cle].mailles[0]; let avant = Infinity;
      for (let i = 0; i < m.idx.length; i += 3) { const d = local(m, i, p).reduce((s, q) => s + q[1] / 3, 0); expect(d, `${p.cle} ${i}`).toBeLessThan(avant + 0.012); avant = Math.min(avant, d); }
    }
  });

  it('deux maillages, trois quand le dedans est au métier (T741), sur les programmes de la place, et une vitre d\'une seule face tournée vers la rue', () => {
    for (const p of cat.pres) {
      const q = pres[p.cle], murs = q.mailles.slice(0, -1), voile = q.mailles.at(-1), mat = m => [...q.mats, ...metiers[p.metier]?.mats ?? []].find(x => x.nom === m.mat);
      expect([murs.length, ...murs.map(m => mat(m).base), mat(voile).base, mat(voile).recto]).toEqual([...(p.metier ? [2, 't38-vitres'] : [1]), 't38-vitres', 'nappe-eau', 1]);
      for (let i = 0; i < voile.idx.length; i += 3) {
        const [a, b, c] = local(voile, i, p), n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), sol = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        expect(Math.max(Math.abs(n), Math.abs(sol)), `${p.cle} ${i}`).toBeGreaterThan(1e-5);
      }
    }
  });

  it('chacune tient entre ses voisines : 3,2 m de pièce, 1,3 m de banne (1,6 au 119)', () => {
    for (const p of cat.pres) for (const m of pres[p.cle].mailles) for (let i = 0; i < m.idx.length; i += 3) for (const [u, d, h] of local(m, i, p)) {
      expect(Math.abs(u)).toBeLessThan(p.demi + 0.16); expect(d).toBeGreaterThan(-3.2); expect(d).toBeLessThan(BOITE[p.cle][0]); expect(h).toBeLessThan(BOITE[p.cle][1]);
    }
  });

  it('la devanture simple cède tout ce qu\'elle a dans la boîte, et rien de plus', () => {
    for (const p of cat.pres) {
      const cle = `pres/${p.cle}`, pris = lieu.mailles.filter(m => bouts(m).some(b => b.cle === cle)).map(m => m.nom).sort();
      expect(pris).toEqual(['havre-boutiques-ombre', 'havre-boutiques-verre', 'havre-mobilier2', 'havre-sol', 'havre-volumes2']);
      for (const m of lieu.mailles) {
        const b = bouts(m).find(x => x.cle === cle); let reste = 0;
        for (let i = 0; i < m.idx.length; i += 3) {
          const t = local(m, i, p), dedans = b && i >= b.de && i < b.a;
          // ce qui part tient dans la largeur de la boutique : jamais la voisine ni l'étage (la toile cachée derrière les murs, elle, part sur toute sa hauteur)
          if (dedans) for (const [u, d, h] of t) { expect(Math.abs(u)).toBeLessThan(p.demi + 0.13); expect(d).toBeGreaterThan(-3.1); expect(h).toBeLessThan(m.nom === 'havre-sol' ? 6.6 : BOITE[p.cle][2]); }
          else if (/boutiques/.test(m.nom) && t.every(([u, d, h]) => Math.abs(u) < p.demi && d > -2.5 && d < BOITE[p.cle][0] && h < 3.4)) reste++;
        }
        expect(reste, `${m.nom} dans ${p.cle}`).toBe(0);
      }
    }
  });
});
