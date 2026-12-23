// T141 — arbres lointains en images : les listes changent là où rien ne se voit, la carte et le cœur plein ne manquent
// jamais ensemble, la clarté des couronnes pleines rejoint celle des images avant le relais, la géométrie tient dans son image.
import { describe, expect, it } from 'vitest';
import { eventail, fondus, LISTES, listes, type Listes } from '../src/decor/arbres-loin';
import { ATLAS, CADRE, ENVELOPPES } from '../src/decor/arbres-loin-data';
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
    for (let d = 30; d <= 90; d += 0.2) { const s = listes(d, e, false); if (s.carte !== e.carte) cartes++; if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([cartes, coeurs, e.carte, e.coeur]).toEqual([1, 1, true, false]);
    for (let d = 90; d >= 30; d -= 0.2) { const s = listes(d, e, false); if (s.carte !== e.carte) cartes++; if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([cartes, coeurs, e.carte, e.coeur]).toEqual([2, 2, false, true]);
  });

  it('un arbre absent d\'une liste y serait invisible : listes refaites tous les 4 m, toutes les phases, dans les deux sens', () => {
    let pire = 0;
    for (let phase = 0; phase < LISTES.pas; phase += 0.1) for (const sens of [1, -1]) {
      let e: Listes = { carte: sens < 0, coeur: sens > 0 }, dernier = -1e9;
      for (let k = 0; k <= 400; k++) {
        const d = (sens > 0 ? 20 : 100) + sens * 0.2 * k;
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
    // au moment où la caméra passe en altitude, les cœurs qui entrent dans la liste (arbres à plus de 69 m) sont encore rétractés
    // (pente du regard comptée depuis le centre de couronne le plus bas : un jeune arbre d'échelle 0,55)
    const loin = LISTES.coeur - LISTES.marge - LISTES.pas, bas = piedFeuillage(0.55) + CARTE_LOIN.centre * 0.55;
    expect(fondus(loin, (LISTES.altitude[1] - bas) / loin).retrait).toBe(1);
    expect(listes(200, { carte: true, coeur: false }, true)).toEqual({ carte: true, coeur: true });
  });

  it('la clarté des couronnes pleines rejoint celle des images après le fondu des feuilles proches et avant le relais', () => {
    // en deçà du fondu des cartes de feuilles (34 m), un arbre garde son ton ; quand le cœur commence à rentrer, il a celui de l'image
    expect(CARTE_LOIN.clair).toBeGreaterThanOrEqual(FONDU[1]); expect(CARTE_LOIN.pousse[1]).toBeLessThanOrEqual(CARTE_LOIN.retrait[0]);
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

  it('l\'atlas pèse moins du tiers du demi-mégaoctet accordé', () => { expect(ATLAS.startsWith('data:image/webp;base64,')).toBe(true); expect(ATLAS.length).toBeLessThan(500_000 / 3); });
});
