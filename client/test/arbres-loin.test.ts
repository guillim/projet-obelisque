// T141 — arbres lointains en images : les listes changent là où rien ne se voit, la carte et le cœur plein ne manquent
// jamais ensemble, la clarté des couronnes pleines rejoint celle des images avant le relais, la géométrie tient dans son image.
import { describe, expect, it } from 'vitest';
import { ECRAN, ETROIT, eventail, fondus, LISTES, listes, type Listes } from '../src/decor/arbres-loin';
import { ATLAS, CADRE, ECRANS, ENVELOPPES } from '../src/decor/arbres-loin-data';
import { CARTE_LOIN, CARTE_U, FONDU, piedFeuillage } from '../src/decor/feuillage';

describe('arbres lointains en images (T141)', () => {
  it('un aller-retour de 20 cm autour d\'un seuil ne change aucune liste', () => {
    for (const seuil of [LISTES.carte, LISTES.coeur]) for (const depart of [seuil - 9, seuil + 9]) {
      let e: Listes = listes(depart, { carte: false, coeur: true }, false); const vus = new Set<string>();
      e = listes(seuil - 0.2 * Math.sign(seuil - depart), e, false);
      for (let k = 0; k < 20; k++) { e = listes(seuil + (k % 2 ? -0.2 : 0.2), e, false); vus.add(`${e.carte} ${e.coeur}`); }
      expect(vus.size, `seuil ${seuil} abordé depuis ${depart}`).toBe(1);
    }
  });

  it('une seule bascule par seuil et par sens, en marchant par pas de 20 cm', () => {
    let e: Listes = { carte: false, coeur: true }, cartes = 0, coeurs = 0;
    for (let d = 5; d <= 60; d += 0.2) { const s = listes(d, e, false); if (s.carte !== e.carte) cartes++; if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([cartes, coeurs, e.carte, e.coeur]).toEqual([1, 1, true, false]);
    for (let d = 60; d >= 5; d -= 0.2) { const s = listes(d, e, false); if (s.carte !== e.carte) cartes++; if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([cartes, coeurs, e.carte, e.coeur]).toEqual([2, 2, false, true]);
  });

  it('un arbre absent d\'une liste y serait invisible : listes refaites tous les 4 m, toutes les phases, dans les deux sens', () => {
    let pire = 0;
    for (let phase = 0; phase < LISTES.pas; phase += 0.1) for (const sens of [1, -1]) {
      let e: Listes = { carte: sens < 0, coeur: sens > 0 }, dernier = -1e9;
      for (let k = 0; k <= 400; k++) {
        const d = (sens > 0 ? 10 : 90) + sens * 0.2 * k;
        if (Math.abs(d - dernier) >= LISTES.pas || k === 0 && (dernier = d - phase * sens, false)) { dernier = d; e = listes(d, e, false); }
        const f = fondus(d);
        if (!e.carte) pire = Math.max(pire, f.carte);
        if (!e.coeur) pire = Math.max(pire, 1 - f.retrait);
        // jamais ni l'un ni l'autre : là où le cœur est rétracté, la carte est entière
        expect(Math.max(f.carte, 1 - f.retrait), `rien à ${d.toFixed(1)} m`).toBe(1);
      }
    }
    expect(pire).toBe(0);
    // la marge elle-même : un seuil de liste déplacé de 2 m vers le fondu ferait apparaître la carte déjà poussée
    expect(LISTES.carte + LISTES.marge + LISTES.pas).toBeLessThanOrEqual(CARTE_LOIN.pousse[0]);
    expect(LISTES.coeur - LISTES.marge - LISTES.pas).toBeGreaterThanOrEqual(CARTE_LOIN.retrait[1]);
    expect(fondus(LISTES.carte + LISTES.marge + LISTES.pas + 2).carte).toBeGreaterThan(0);
  });

  it('les fondus s\'enchaînent : la carte a fini de pousser quand le cœur se rétracte ; vu de haut, le cœur est revenu quand elle s\'efface', () => {
    expect(CARTE_LOIN.pousse[1]).toBeLessThanOrEqual(CARTE_LOIN.retrait[0]); expect(CARTE_LOIN.penteCoeur[1]).toBeLessThanOrEqual(CARTE_LOIN.penteCarte[0]);
    for (let e = 0; e <= 1; e += 0.01) { const f = fondus(200, e); expect(Math.max(f.carte, 1 - f.retrait)).toBe(1); }
    expect(fondus(200, 0)).toEqual({ carte: 1, retrait: 1 }); expect(fondus(200, CARTE_LOIN.penteCarte[1])).toEqual({ carte: 0, retrait: 0 });
    // au moment où la caméra passe en altitude, les cœurs qui entrent dans la liste (arbres à plus de 36 m) sont encore rétractés
    // (pente du regard comptée depuis le centre de couronne le plus bas : un jeune arbre d'échelle 0,55)
    const loin = LISTES.coeur - LISTES.marge - LISTES.pas, bas = piedFeuillage(0.55) + CARTE_LOIN.centre * 0.55;
    expect(fondus(loin, (LISTES.altitude[1] - bas) / loin).retrait).toBe(1);
    expect(listes(200, { carte: true, coeur: false }, true)).toEqual({ carte: true, coeur: true });
  });

  it('la clarté des couronnes pleines rejoint celle des images après le fondu des feuilles proches et avant le relais', () => {
    // T212 : tant que les cartes de feuilles proches sont entières (26 m) et que l'image n'a pas fini de pousser, un arbre garde son ton
    expect(CARTE_LOIN.clair[0]).toBeGreaterThanOrEqual(FONDU[0]); expect(CARTE_LOIN.clair[0]).toBeGreaterThanOrEqual(CARTE_LOIN.pousse[1]); expect(CARTE_LOIN.clair[1]).toBeGreaterThan(CARTE_LOIN.clair[0] + 10);
    expect(CARTE_LOIN.pousse[1]).toBeLessThanOrEqual(CARTE_LOIN.retrait[0]);
    expect(CARTE_U.value.toArray()).toEqual([...CARTE_LOIN.pousse, ...CARTE_LOIN.retrait]);
  });

  it('géométrie : 24 triangles par arbre, chaque enveloppe dans son image, en éventail autour du centre', () => {
    const g = eventail(ENVELOPPES); expect(g.index!.count / 3).toBe(24); expect(ENVELOPPES.length).toBe(4);
    ENVELOPPES.forEach((c, v) => {
      let avant = -Infinity, tour = 0, aire = 0;
      for (let k = 0; k < c.length; k += 2) {
        const x = c[k], y = c[k + 1], x1 = c[(k + 2) % c.length], y1 = c[(k + 3) % c.length];
        // hors de son image, un sommet lirait l'arbre voisin de l'atlas
        expect(x, `arbre ${v}, sommet ${k / 2}`).toBeGreaterThan(CADRE.x0); expect(x).toBeLessThan(CADRE.x0 + CADRE.cote); expect(y).toBeGreaterThan(CADRE.y0); expect(y).toBeLessThan(CADRE.y0 + CADRE.cote);
        // l'angle ne fait que croître, un seul tour : sinon des triangles de l'éventail se recouvrent (fragments tramés payés deux fois)
        let a = Math.atan2(y - CADRE.cy, x); while (a < avant - 1e-9) { a += 2 * Math.PI; } tour += avant === -Infinity ? 0 : a - avant; avant = a;
        aire += (x * (y1 - CADRE.cy) - x1 * (y - CADRE.cy)) / 2;
      }
      expect(tour).toBeLessThan(2 * Math.PI);
      // serrée sur la découpe : moins que le polygone convexe à 12 côtés qu'elle remplace (55,5 m² pour le plus petit arbre, 62,1 pour le plus grand)
      expect(aire, `arbre ${v}`).toBeGreaterThan(40); expect(aire).toBeLessThan(58);
    });
  });

  it('T212 : l\'image arrive sous les cartes de feuilles proches, et le cœur nu ne se voit presque plus', () => {
    // l'image commence à pousser avant que les cartes proches ne rétrécissent, et le cœur a rendu plus de la moitié de sa taille quand elles ont disparu
    expect(CARTE_LOIN.pousse[0]).toBeLessThanOrEqual(FONDU[0]); expect(fondus(FONDU[1]).retrait).toBeGreaterThan(0.5); expect(fondus(FONDU[1]).carte).toBe(1);
    // avant T212 le relais se faisait entre 50 et 68 m : à 40 m une couronne était encore un cœur de 28 triangles
    expect(fondus(40)).toEqual({ carte: 1, retrait: 1 });
  });

  it('T212 : l\'écran opaque tient dans la découpe de son image, derrière elle, et en couvre près de la moitié', () => {
    const g = eventail(ECRANS); expect(g.index!.count / 3).toBe(6); expect(ECRANS.length).toBe(4); expect(ECRAN.recul).toBeGreaterThan(0.4 + 0.3);
    expect(ETROIT).toBeGreaterThan(0.45); expect(ETROIT).toBeLessThanOrEqual(0.9);
    const dans = (c: readonly number[], x: number, y: number) => { let d = false; for (let k = 0, j = c.length - 2; k < c.length; j = k, k += 2) if ((c[k + 1] > y) !== (c[j + 1] > y) && x < c[k] + (c[j] - c[k]) * (y - c[k + 1]) / (c[j + 1] - c[k + 1])) d = !d; return d; };
    const aire = (c: readonly number[]) => { let a = 0; for (let k = 0; k < c.length; k += 2) a += (c[k] * c[(k + 3) % c.length] - c[(k + 2) % c.length] * c[k + 1]) / 2; return Math.abs(a); };
    ECRANS.forEach((e, v) => {
      // chaque sommet, et vingt points de chaque côté et de chaque rayon, dans l'enveloppe de l'image (un écran qui dépasse serait un aplat sombre sur le ciel)
      for (let k = 0; k < e.length; k += 2) for (let t = 0; t <= 1; t += 0.05) {
        const x1 = e[(k + 2) % e.length], y1 = e[(k + 3) % e.length];
        expect(dans(ENVELOPPES[v], e[k] + (x1 - e[k]) * t, e[k + 1] + (y1 - e[k + 1]) * t), `arbre ${v}, côté ${k / 2}`).toBe(true);
        expect(dans(ENVELOPPES[v], e[k] * t, CADRE.cy + (e[k + 1] - CADRE.cy) * t), `arbre ${v}, rayon ${k / 2}`).toBe(true);
      }
      // assez grand pour cacher les rangs suivants : 46 à 62 % de l'enveloppe (mesuré : 23,8 à 32,1 m²)
      expect(aire(e), `arbre ${v}`).toBeGreaterThan(0.45 * aire(ENVELOPPES[v])); expect(aire(e)).toBeGreaterThan(23);
    });
  });

  it('l\'atlas pèse moins du tiers du demi-mégaoctet accordé', () => { expect(ATLAS.startsWith('data:image/webp;base64,')).toBe(true); expect(ATLAS.length).toBeLessThan(500_000 / 3); });
});
