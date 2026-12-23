// T141 (essai) — arbres lointains en images : l'adresse choisit l'essai, les listes changent là où rien ne se voit, la carte
// et le cœur plein ne manquent jamais ensemble, la géométrie tient dans son budget et dans son image.
import { describe, expect, it } from 'vitest';
import { eventail, fondus, LISTES, listes, modeArbres, type Listes } from '../src/decor/arbres-loin';
import { ATLAS, CADRE, CONTOURS, ENVELOPPES } from '../src/decor/arbres-loin-data';
import { CARTE_LOIN, piedFeuillage } from '../src/decor/feuillage';

describe('arbres lointains en images (T141)', () => {
  it('sans paramètre, ou avec une valeur inconnue, les arbres d\'aujourd\'hui', () => {
    expect(modeArbres('')).toBe(null); expect(modeArbres('?arbres=')).toBe(null); expect(modeArbres('?arbres=c')).toBe(null); expect(modeArbres('?hd=0')).toBe(null);
    expect(modeArbres('?arbres=a')).toBe('a'); expect(modeArbres('?hd=0&arbres=b')).toBe('b');
  });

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

  it('géométrie : 64 triangles opaques (B), 12 à alpha testé (A), chaque contour dans son image et dans son enveloppe', () => {
    const tri = (g: ReturnType<typeof eventail>) => g.index!.count / 3;
    expect(tri(eventail(CONTOURS))).toBe(64); expect(tri(eventail(ENVELOPPES))).toBe(12); expect(CONTOURS.length).toBe(4); expect(ENVELOPPES.length).toBe(4);
    CONTOURS.forEach((c, v) => {
      const env = ENVELOPPES[v]; let avant = -Infinity, tour = 0;
      for (let k = 0; k < c.length; k += 2) {
        const x = c[k], y = c[k + 1];
        expect(x).toBeGreaterThan(CADRE.x0 + 0.1); expect(x).toBeLessThan(CADRE.x0 + CADRE.cote - 0.1); expect(y).toBeGreaterThan(CADRE.y0); expect(y).toBeLessThan(CADRE.y0 + CADRE.cote - 0.1);
        // en éventail autour du centre : l'angle ne fait que croître (un seul tour), sinon des triangles se recouvrent
        let a = Math.atan2(y - CADRE.cy, x); while (a < avant - 1e-9) { a += 2 * Math.PI; } tour += avant === -Infinity ? 0 : a - avant; avant = a;
        // dans l'enveloppe convexe à 12 côtés (sens trigonométrique) : la carte de l'essai A contient toute la découpe
        for (let j = 0; j < env.length; j += 2) { const x0 = env[j], y0 = env[j + 1], x1 = env[(j + 2) % env.length], y1 = env[(j + 3) % env.length];
          expect((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0), `arbre ${v}, sommet ${k / 2}`).toBeGreaterThan(-0.05); }
      }
      expect(tour).toBeLessThan(2 * Math.PI);
    });
  });

  it('l\'atlas pèse moins du tiers du demi-mégaoctet accordé', () => { expect(ATLAS.startsWith('data:image/webp;base64,')).toBe(true); expect(ATLAS.length).toBeLessThan(500_000 / 3); });
});
