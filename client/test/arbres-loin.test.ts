// T141 — arbres lointains en images : les listes changent là où rien ne se voit, la carte et le cœur plein ne manquent
// jamais ensemble, la clarté des couronnes pleines rejoint celle des images avant le relais, la géométrie tient dans son image.
// matFeuillage peint ses images sur une toile : page factice
import './faux-page';
import { describe, expect, it } from 'vitest';
import { auSol, COQUE, ECRAN, ETROIT, eventail, fondus, LISTES, listes, niveau, type Listes, type Niveau } from '../src/decor/arbres-loin';
import { TREES } from '../src/decor/arbres';
import { ATLAS, CADRE, ECRANS, ENVELOPPES } from '../src/decor/arbres-loin-data';
import { CARTE_LOIN, eclairerFeuillage, matFeuillage, piedFeuillage } from '../src/decor/feuillage';
import * as THREE from 'three';
import { BAL_TOP } from '@shared/balloon';
import { foot } from '../src/tuning';

describe('arbres lointains en images (T141)', () => {
  it('un aller-retour de 20 cm autour du seuil ne change pas la liste des cœurs', () => {
    for (const depart of [LISTES.coeur - 9, LISTES.coeur + 9]) {
      let e: Listes = listes(depart, { coeur: true }, 0); const vus = new Set<boolean>();
      e = listes(LISTES.coeur - 0.2 * Math.sign(LISTES.coeur - depart), e, 0);
      for (let k = 0; k < 20; k++) { e = listes(LISTES.coeur + (k % 2 ? -0.2 : 0.2), e, 0); vus.add(e.coeur); }
      expect(vus.size, `seuil abordé depuis ${depart}`).toBe(1);
    }
  });

  it('une seule bascule par sens, en marchant par pas de 20 cm', () => {
    let e: Listes = { coeur: true }, coeurs = 0;
    for (let d = 5; d <= 60; d += 0.2) { const s = listes(d, e, 0); if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([coeurs, e.coeur]).toEqual([1, false]);
    for (let d = 60; d >= 5; d -= 0.2) { const s = listes(d, e, 0); if (s.coeur !== e.coeur) coeurs++; e = s; }
    expect([coeurs, e.coeur]).toEqual([2, true]);
  });

  it('T233 : caméra au ras du sol, aucun cœur plein n\'a de taille, pour aucun arbre de la place : aucun n\'est listé', () => {
    const centre = (sc: number) => piedFeuillage(sc) + CARTE_LOIN.centre * sc, bas = Math.min(...TREES.map(t => centre(t.sc)));
    // la plus haute caméra « au sol », au plus près de chaque arbre (1 m : le plancher de la distance dans le shader)
    for (const t of TREES) expect(fondus((LISTES.sol[1] - centre(t.sc)) / 1), `arbre d'échelle ${t.sc.toFixed(2)}`).toEqual({ carte: 1, retrait: 1 });
    // témoin : 2 m plus haut, le cœur du plus petit arbre reviendrait déjà à 5 m
    expect(fondus((LISTES.sol[1] + 2 - bas) / 5).retrait).toBeLessThan(1);
    // monter et redescendre : une bascule par sens, aucune dans un aller-retour de 20 cm autour de chaque seuil
    const suite = (ys: number[], b = true) => ys.map(y => b = auSol(y, b));
    expect(suite([2.9, 4.4, 4.6, 4.3, 4.1, 3.9, 4.4])).toEqual([true, true, false, false, false, true, true]);
    for (const seuil of LISTES.sol) for (const depart of [true, false]) {
      const v = suite(Array.from({ length: 21 }, (_, k) => seuil + (k % 2 ? -0.2 : 0.2)), depart); expect(new Set(v.slice(1)).size, `seuil ${seuil}`).toBe(1); }
  });

  it('vu de haut, le cœur est revenu quand l\'image s\'efface ; jamais ni l\'un ni l\'autre', () => {
    expect(CARTE_LOIN.penteCoeur[1]).toBeLessThanOrEqual(CARTE_LOIN.penteCarte[0]);
    for (let e = -0.5; e <= 1; e += 0.01) { const f = fondus(e); expect(Math.max(f.carte, 1 - f.retrait)).toBe(1); }
    expect(fondus(0)).toEqual({ carte: 1, retrait: 1 }); expect(fondus(CARTE_LOIN.penteCarte[1])).toEqual({ carte: 0, retrait: 0 });
    // caméra entre le sol et le ballon : un cœur lointain hors de la liste (arbre à plus de 36 m) est encore rétracté
    // (pente du regard comptée depuis le centre de couronne le plus bas : un jeune arbre d'échelle 0,55)
    const loin = LISTES.coeur - LISTES.marge - LISTES.pas, bas = piedFeuillage(0.55) + CARTE_LOIN.centre * 0.55;
    expect(fondus((LISTES.altitude[1] - bas) / loin).retrait).toBe(1);
    expect(listes(200, { coeur: false }, 2)).toEqual({ coeur: true });
  });

  it('au ballon, un cœur est listé là où il revient, et pas au-delà (B354, T212)', () => {
    // la plus haute caméra du ballon, comme jeu/rendu.ts : à hauteur, plus la montée suivie (BAL_TOP) et le cadrage du ballon tenu
    const haut = foot.camHeight + BAL_TOP * 1.05 + 0.5, bas = piedFeuillage(0.55) + CARTE_LOIN.centre * 0.55, sans: Listes = { coeur: false };
    expect(haut).toBeGreaterThan(13); expect(niveau(haut, 0)).toBe(1); expect(niveau(haut, 1)).toBe(1);
    // un arbre laissé hors de la liste, au plus près où il peut l'être : son cœur est rétracté en entier, il ne manque pas
    const absent = LISTES.ballon - LISTES.marge - LISTES.pas;
    expect(fondus((haut - bas) / absent).retrait).toBe(1); expect(listes(200, { coeur: true }, 1).coeur).toBe(false);
    // à 45 m, hors de la liste du sol, il revient déjà : il doit y être (témoin : au niveau du sol il n'y serait pas)
    expect(fondus((haut - bas) / 45).retrait).toBeLessThan(1); expect(listes(45, sans, 1).coeur).toBe(true); expect(listes(45, sans, 0).coeur).toBe(false);
  });

  it('au-dessus du ballon tous les cœurs sont listés ; monter et redescendre ne fait pas clignoter le niveau', () => {
    const suite = (ys: number[]) => { let n: Niveau = 0; return ys.map(y => n = niveau(y, n)); };
    expect(suite([2.9, 9, 10, 9, 8, 7, 9])).toEqual([0, 0, 1, 1, 1, 0, 0]); expect(suite([10, 14, 15, 13, 11, 7])).toEqual([1, 1, 2, 2, 1, 0]);
    // au passage au-dessus, les cœurs qui entrent dans la liste sont encore rétractés
    const absent = LISTES.ballon - LISTES.marge - LISTES.pas, bas = piedFeuillage(0.55) + CARTE_LOIN.centre * 0.55;
    expect(fondus((LISTES.tres[1] - bas) / absent).retrait).toBe(1);
  });

  it('la nuit, les couronnes pleines ne sont pas éclaircies au loin ; le jour, elles le sont', () => {
    const sh = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' }, m = matFeuillage(), blanc = new THREE.Color(1, 1, 1);
    m.opaque.onBeforeCompile(sh as never, null as never);
    eclairerFeuillage(blanc, blanc, blanc, true); expect(sh.uniforms.uGainLoin.value).toBe(0);
    eclairerFeuillage(blanc, blanc, blanc); expect(sh.uniforms.uGainLoin.value).toBeGreaterThan(0);
  });

  it('la clarté de T141 est rejointe au loin, sur plus de 10 m ; de près l\'image garde son ton', () => {
    expect(CARTE_LOIN.clair[0]).toBeGreaterThanOrEqual(24); expect(CARTE_LOIN.clair[1]).toBeGreaterThan(CARTE_LOIN.clair[0] + 10);
  });

  it('géométrie : 24 triangles par arbre, chaque enveloppe dans son image, en éventail autour du centre', () => {
    const g = eventail(ENVELOPPES); expect(g.index!.count / 3).toBe(24); expect(ENVELOPPES.length).toBe(4);
    let bord = 0;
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
      const e = ECRANS[v]; for (let k = 0; k < e.length; k += 2) bord -= (e[k] * e[(k + 3) % e.length] - e[(k + 2) % e.length] * e[k + 1]) / 2;
      bord += aire; expect(aire, `arbre ${v}`).toBeGreaterThan(40);
    });
    // ce que paie l'alpha : l'enveloppe moins sa coque opaque, sur les quatre arbres. 78,7 m² pour les images de T141 ; celles de
    // T392, aux silhouettes plus découpées, ne doivent pas coûter plus (77 m² ; 90 avec la coque à douze sommets de T233)
    expect(bord).toBeLessThan(78.7); expect(bord).toBeGreaterThan(50);
  });

  it('T233 : la coque opaque tient dans la découpe de son image, devant elle, pointe vers la caméra, et en couvre plus de la moitié', () => {
    const g = eventail(ECRANS, 1), z = g.getAttribute('position'); expect(g.index!.count / 3).toBe(16); expect(ECRANS.length).toBe(4);
    // le bord devant l'image (elle est à 0,4 m derrière l'axe) : tout l'intérieur de l'image est rejeté par la profondeur ; seule la pointe avance
    expect(ECRAN.recul).toBeLessThan(0.4 - 0.05); expect(ECRAN.recul).toBeGreaterThan(0);
    expect(z.getZ(0)).toBe(1); for (let k = 1; k < z.count; k++) expect(z.getZ(k)).toBe(0);
    expect(eventail(ENVELOPPES).getAttribute('position').getZ(0)).toBe(0);
    expect(COQUE.bombe).toBeGreaterThan(1); expect(COQUE.serre.part).toBeGreaterThan(0.03); expect(COQUE.serre.part).toBeLessThan(0.1); expect(COQUE.serre.de).toBeGreaterThanOrEqual(20);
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
      // assez grand pour ne laisser à l'alpha que le pourtour : 30,9 à 38,2 m² (T212, six sommets : 23,8 à 32,1 m², échoue)
      expect(aire(e), `arbre ${v}`).toBeGreaterThan(0.55 * aire(ENVELOPPES[v])); expect(aire(e)).toBeGreaterThan(30);
    });
  });

  it('l\'atlas pèse moins du tiers du demi-mégaoctet accordé', () => { expect(ATLAS.startsWith('data:image/webp;base64,')).toBe(true); expect(ATLAS.length).toBeLessThan(500_000 / 3); });
});
