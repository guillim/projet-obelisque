// T496 : on passe sous les quatre baies de l'arc et par la rampe de la terrasse ; les piles et les marches arrêtent. Étape 2 : les œuvres à leur place
// relevée et à leur taille, sur un socle solide, le noyau lointain sous la figure fine
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const RAYON = 0.35, ARC = [959.85, 0.85];
let paquet, solides;
beforeAll(async () => { ({ paquet } = await charger('carrousel')); solides = paquet.sim.solides; });

/** Place libre la plus étroite le long d'un trajet droit, pas de 10 cm. */
const place = (liste, x0, y0, x1, y1) => {
  let min = Infinity; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1);
  for (let i = 0; i <= n; i++) for (const s of liste) min = Math.min(min, staticGap(s, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n));
  return min;
};

describe('T496 : carrousel', () => {
  it('trois baies et la transversale se traversent', () => {
    for (const dy of [-5.61, 0, 5.61]) expect(place(solides, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `baie ${dy}`).toBeGreaterThan(RAYON);
    expect(place(solides, ARC[0], ARC[1] - 12, ARC[0], ARC[1] + 12)).toBeGreaterThan(RAYON);
  });
  it('les piles arrêtent, et seulement elles', () => {
    const sans = solides.filter(s => Math.hypot(s.x - ARC[0], s.y - ARC[1]) > 12);
    for (const dy of [-8, -3.3, 3.3, 8]) {
      expect(place(solides, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `pile ${dy}`).toBeLessThanOrEqual(0);
      expect(place(sans, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `témoin ${dy}`).toBeGreaterThan(RAYON);
    }
  });
  it('la terrasse se franchit par la rampe de l\'axe, pas par les marches', () => {
    expect(place(solides, 770, 0, 815, 0)).toBeGreaterThan(RAYON);
    for (const y of [-8, 8]) expect(place(solides, 784, y, 806, y)).toBeLessThanOrEqual(0);
  });
  it('quadrige et soldats : une pose, un niveau lointain au moins quatre fois plus léger', () => {
    const tri = n => paquet.mailles.find(m => m.nom === n).idx.length / 3, i = paquet.inst.find(q => q.modele === 'oeuvres-arc');
    expect(i.poses.length).toBe(5);
    expect(tri(i.niveaux[0][0]) * 4).toBeLessThan(tri('oeuvres-arc'));
  });
  // œuvre (scan libre) : place d'OpenStreetMap, hauteur de la figure (docs/details-louvre-sculptures.md)
  const SCANS = { 'france-victorieuse': [979.7, 28.2, 2.8], 'hommage-cezanne': [809.5, 61.1, 1.4], montagne: [906.2, 75.1, 1.7], 'trois-nymphes': [910.6, 64.7, 1.6], 'action-enchainee': [998.9, 111.8, 2.15], thesee: [675.8, 42.3, 2.8], 'retour-de-chasse': [777, 141.3, 2.5], 'faune-chevreau': [678, 110.2, 1.9] };
  const ici = (liste, x, y) => Math.min(...liste.map(s => staticGap(s, x, y)));
  const figures = () => paquet.inst.filter(q => q.modele.startsWith('fig-'));
  const haut = m => { const a = paquet.mailles.find(q => q.nom === m).att.position.a; let h = 0; for (let i = 1; i < a.length; i += 3) h = Math.max(h, a[i]); return h; };
  it.each(Object.entries(SCANS))('%s : à sa place, à sa taille, sur un socle qui arrête', (nom, [x, y, h]) => {
    const i = figures().find(q => q.modele === `fig-${nom}`), p = i.poses;
    expect(p.length).toBe(5);
    expect(Math.hypot(p[0] - x, -p[2] - y)).toBeLessThan(0.1);
    expect(Math.abs(haut(i.modele) * p[4] / h - 1)).toBeLessThan(0.03);
    expect(ici(solides, x, y)).toBeLessThanOrEqual(0);
    expect(ici(solides.filter(s => s.tag !== 'zone-statue' && s.tag !== 'zone-muret'), x, y), 'témoin').toBeGreaterThan(0);
  });
  it('chaque figure fine a son noyau cuit, moins large et presque aussi haut : aucun vide quand elle s\'efface', () => {
    const cuits = ['carrousel-pierre', 'carrousel-mobilier'].map(n => paquet.mailles.find(m => m.nom === n).att.position.a);
    expect(figures().length).toBeGreaterThan(30);
    for (const i of figures()) {
      expect(i.niveaux, i.nom).toEqual([['', 30]]);
      const [x, z0, z, , e] = i.poses, a = paquet.mailles.find(m => m.nom === i.modele).att.position.a, h = haut(i.modele) * e;
      let large = 0, sommet = 0, noyau = 0, n = 0;
      for (let k = 0; k < a.length; k += 3) large = Math.max(large, Math.hypot(a[k], a[k + 2]) * e);
      for (const c of cuits) for (let k = 0; k < c.length; k += 3) { const d = Math.hypot(c[k] - x, c[k + 2] - z); if (d < 2.5 && c[k + 1] > z0 + 0.05 && c[k + 1] < z0 + h + 1) { n++; sommet = Math.max(sommet, c[k + 1] - z0); noyau = Math.max(noyau, d); } }
      expect(n, i.nom).toBeGreaterThan(30);
      expect(sommet / h, i.nom).toBeGreaterThan(0.85); expect(sommet, i.nom).toBeLessThanOrEqual(h + 0.01);
      expect(noyau, i.nom).toBeLessThanOrEqual(large + 0.01);
    }
  });
  it('B838 : aucun pied de mur de l\'arc dans les 8 mm que le fondu devant la caméra garde', () => {
    const ras = Number(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/devant.ts'), 'utf8').match(/\bras: ([\d.]+)/)[1]);
    for (const nom of ['carrousel-arc', 'carrousel-arc-dos']) {
      const a = paquet.mailles.find(m => m.nom === nom).att.position.a; let bas = Infinity;
      for (let k = 1; k < a.length; k += 3) bas = Math.min(bas, a[k]);
      expect(bas, nom).toBeGreaterThan(ras); expect(bas, nom).toBeLessThan(0.02);
    }
  });
  it('les figures modelées sont rangées à part des scans, sans doublon', () => {
    const la = path.resolve(import.meta.dirname, '../../tools/lieux/commun'), lire = d => fs.readdirSync(path.join(la, d)).filter(f => f.endsWith('.json')), modelees = lire('figures'), scans = new Set(lire('scans'));
    expect(modelees.length).toBeGreaterThan(25);
    expect(modelees.filter(f => scans.has(f))).toEqual([]);
  });
});

// B1039 (T580) : coupés à mi-opacité, les barreaux de 2 cm tombaient en tirets dès 6 m. La feuille est celle de la rue de Rivoli, dont `t580-grilles.test.mjs` prouve qu'un barreau reste à chaque réduction.
describe('B1039 : grille et garde-corps', () => {
  /** Panneaux du fer d'ici, tête et corps réunis : bouts, hauteurs, côté regardé. */
  const pans = () => {
    const m = paquet.mailles.find(q => q.nom === 'carrousel-grille'), p = m.att.position.a, n = m.att.normal, u = n.a, R = new Map();
    for (let i = 0; i < p.length / 3; i += 4) {
      const c = [0, 1, 2, 3].map(k => [p[(i + k) * 3], -p[(i + k) * 3 + 2], p[(i + k) * 3 + 1]]), X = c.map(q => q[0]), Y = c.map(q => q[1]), Z = c.map(q => q[2]);
      const b = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], cote = Math.sign(u[i * 3] + 1e-3 * u[i * 3 + 2]), cle = [...b.map(v => v.toFixed(1)), cote].join(), q = R.get(cle) ?? { b, cote, z: [] };
      q.z.push([Math.min(...Z), Math.max(...Z)]); R.set(cle, q);
    }
    return [...R.values()];
  };
  it('le fer est sur la matière mélangée de la rue de Rivoli, avec la même feuille', async () => {
    const r = (await charger('rivoli')).paquet, mat = q => q.mats.find(m => m.nom === 'z-fer'), feuille = q => q.tex.find(t => t.nom === 'fer');
    expect(mat(paquet)).toEqual(mat(r)); expect(mat(paquet).base).toBe('grille-fer');
    expect([feuille(paquet).l, feuille(paquet).h]).toEqual([feuille(r).l, feuille(r).h]); expect(Buffer.compare(Buffer.from(feuille(paquet).data), Buffer.from(feuille(r).data))).toBe(0);
    const F = paquet.mailles.filter(m => m.mat === 'z-fer'); expect(F.map(m => m.nom)).toEqual(['carrousel-grille']); expect(Object.keys(F[0].att).sort()).toEqual(['normal', 'position', 'uv']);
  });
  it('chaque panneau a ses deux côtés, d\'un seul tenant du muret au bout des lances', () => {
    const P = pans(), vues = new Set(); expect(P.length).toBe(38);
    for (const { b, cote, z } of P) {
      const [a, c] = z.sort((p, q) => p[0] - q[0]); expect(z.length, `${b}`).toBe(2); expect(a[1], `${b}`).toBeCloseTo(c[0], 2); vues.add(`${a[0].toFixed(2)} ${c[1].toFixed(2)}`);
      expect(P.filter(q => q.cote === -cote && q.b.every((v, i) => Math.abs(v - b[i]) < 0.02)).length, `l'autre côté de ${b}`).toBe(1);
    }
    expect([...vues].sort()).toEqual(['0.00 2.40', '0.25 1.35', '0.30 1.30']);
  });
  it('le pied des façades est bordé d\'un bout à l\'autre, et le feuillage découpé n\'y porte plus de fer', () => {
    const P = pans(), couvert = (x, y) => P.some(({ b }) => x >= b[0] - 0.05 && x <= b[2] + 0.05 && y >= b[1] - 0.05 && y <= b[3] + 0.05);
    for (const [y, x0, x1] of [[130.7, 787, 803], [130.7, 817, 1000], [-112.5, 787, 804], [-112.5, 818, 936.5], [-98.5, 936.5, 1000.4]]) for (let x = x0; x <= x1; x += 0.5) expect(couvert(x, y), `(${x} ; ${y})`).toBe(true);
    for (const m of paquet.mailles.filter(q => q.mat === 'z-ajoure')) { const a = m.att.position.a; for (let k = 0; k < a.length; k += 3) expect(a[k] > 817 && a[k] < 1000 && Math.abs(-a[k + 2] - 130.7) < 0.02, `${m.nom} ${a[k]}`).toBe(false); }
  });
});

// B909 (T580) : le dallage de `louvre` recouvre une bande de l'aire d'ici. Fermé, le lieu doit le montrer au même endroit, sinon le sable devient dallage quand la porte s'ouvre.
describe('B909 : le sol à la porte du Louvre', () => {
  /** Hauteur la plus haute d'une maille au point (x ; y), null hors d'elle. */
  const hauteur = (m, x, y) => {
    const p = m.att.position.a, I = m.idx?.a ?? m.idx, n = I ? I.length : p.length / 3; let z = null;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => { const i = (I ? I[t + k] : t + k) * 3; return [p[i], -p[i + 2], p[i + 1]]; }), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z ?? -Infinity, u * a[2] + v * b[2] + (1 - u - v) * c[2]);
    }
    return z;
  };
  it('le sol lointain couvre la même bande que le dallage ouvert, assez bas pour y marcher', async () => {
    const vrai = (await charger('louvre')).paquet.mailles.find(m => m.nom === 'louvre-sol'), loin = paquet.mailles.find(m => m.nom === 'loin-louvre-sol'), faux = []; let bande = 0;
    for (let x = 976.25; x < 1012; x += 1.5) for (let y = -90.3; y < 125; y += 6) {
      const a = hauteur(vrai, x, y), b = hauteur(loin, x, y); if (a !== null && x < 1000) bande++;
      if ((a === null) !== (b === null)) faux.push(`(${x} ; ${y})`);
      else if (b !== null && Math.abs(b - (x < 1000 ? 0.02 : x > 1004 ? a : b)) > 0.011) faux.push(`(${x} ; ${y}) à ${b.toFixed(3)}, ouvert ${a.toFixed(3)}`);
    }
    expect(bande).toBeGreaterThan(100); expect(faux).toEqual([]);
  });
});
