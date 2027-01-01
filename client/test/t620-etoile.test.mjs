// T620 : la place de l'Étoile se raccorde à ses avenues. Onze avenues filent hors du cadre entre deux rangs de façades au lieu de finir sur
// un mur, l'axe ouest porte des tours au fond, quatorze hôtels des Maréchaux font l'anneau, l'Arc a sa crête de palmettes.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// centre de l'Arc (docs/details-arc.md) ; cadre du relevé dans le jeu (fiche : `paquet.releve.cadre`)
const CX = -2124.7, CY = -3.5;
const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/etoile/fiche.json', import.meta.url), 'utf8')), ST = fiche.paquet.style, CADRE = fiche.paquet.releve.cadre;
// T1299 : sans l'annexe de l'avenue de Wagram, dont le bout fermé n'est ôté qu'avec elle
const lu = charger('etoile', false).then(({ paquet: P }) => {
  const tris = re => {
    const r = [];
    for (const m of P.mailles.filter(m => re.test(m.nom))) { const p = m.att.position.a; for (let i = 0; i + 2 < m.idx.length; i += 3) r.push([0, 1, 2].map(k => { const j = m.idx[i + k]; return { x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1] }; })); }
    return r;
  };
  return { murs: tris(/etoile-murs/), volumes: tris(/etoile-(volumes\d|fonds)$/) };
});
const hors = q => q.x < CADRE[0] || q.x > CADRE[1] || q.y < CADRE[2] || q.y > CADRE[3];
// le long d'une avenue de cap c (degrés du jeu, vu de l'Arc) : s le long de son axe, d en travers
const axe = c => { const a = c * Math.PI / 180, u = [Math.cos(a), Math.sin(a)]; return q => ({ s: (q.x - CX) * u[0] + (q.y - CY) * u[1], d: (q.y - CY) * u[0] - (q.x - CX) * u[1], z: q.z }); };
// le plus long rang de façades parallèle à l'axe, d'un côté : sommets hors du cadre rangés par mètre d'écart à l'axe (deux grilles décalées)
const rang = (S, cote) => Math.max(0, ...[0, 0.5].flatMap(dec => {
  const B = new Map();
  for (const q of S) if (q.d * cote > 6) { const k = Math.round(q.d + dec), b = B.get(k) ?? [Infinity, -Infinity]; b[0] = Math.min(b[0], q.s); b[1] = Math.max(b[1], q.s); B.set(k, b); }
  return [...B.values()].map(b => b[1] - b[0]);
}));
const traverse = T => Math.min(...T.map(q => q.d)) < -6 && Math.max(...T.map(q => q.d)) > 6;

describe("T620 : le raccord de la place de l'Étoile", () => {
  it('les onze avenues de la place, sans les Champs-Élysées que le lieu voisin dessine', () => {
    expect(ST.avenues.map(a => a[0])).toEqual([33, 58, 90, 122, 147, 180, 213, 238, 270, 302, 327]);
  });
  for (const [cap, long] of ST.avenues) it(`l'avenue de cap ${cap}° file sur ${long} m entre deux rangs, rien ne la barre avant son fond`, async () => {
    const { murs, volumes } = await lu, A = axe(cap), loin = murs.flat().filter(hors).map(A).filter(q => q.s > 0);
    expect(rang(loin, 1)).toBeGreaterThan(long - 1); expect(rang(loin, -1)).toBeGreaterThan(long - 1);
    // aucune façade ne passe d'un côté à l'autre de l'axe, des hôtels au bout des rangs
    expect(murs.map(T => T.map(A)).filter(T => T.every(q => q.s > 140 && q.s < 140 + long) && traverse(T))).toHaveLength(0);
    // le fond (une masse d'arbres debout en travers) existe, et il est après les rangs
    const fond = volumes.map(T => T.map(A)).filter(T => T.every(q => q.s > 140) && traverse(T) && Math.max(...T.map(q => q.z)) - Math.min(...T.map(q => q.z)) > 8);
    expect(fond.length).toBeGreaterThan(0); expect(Math.min(...fond.flat().map(q => q.s))).toBeGreaterThan(140 + long);
  });
  it("au fond de l'axe ouest, huit tours des deux côtés, plus loin que les rangs et plus hautes qu'eux", async () => {
    const { murs, volumes } = await lu, A = axe(180), bout = Math.max(...murs.flat().filter(hors).map(A).filter(q => Math.abs(q.d) < 60).map(q => q.s));
    const hauts = volumes.flat().map(A).filter(q => q.z > 60);
    // chaque tour a son faîte et les deux bords de son bandeau : huit hauteurs de faîte au moins, toutes différentes
    expect(new Set(hauts.map(q => Math.round(q.z))).size).toBeGreaterThanOrEqual(8); expect(Math.max(...hauts.map(q => q.z))).toBeGreaterThan(130); expect(Math.min(...hauts.map(q => q.s))).toBeGreaterThan(bout);
    expect(hauts.some(q => q.d > 20)).toBe(true); expect(hauts.some(q => q.d < -20)).toBe(true);
    // les autres avenues n'en ont pas
    expect(volumes.flat().filter(q => q.z > 60 && q.x > CX)).toHaveLength(0);
  });
  // les quatorze hôtels des Maréchaux : depuis T627 sur l'atlas des façades, contrôlés par t627-hotels.test.mjs
  it("la crête de l'Arc : 72 palmettes, pointe à 50,04 m, et le passage du saut libre au milieu des quatre côtés (T1283)", async () => {
    const { volumes } = await lu, P = volumes.flat().filter(q => Math.hypot(q.x - CX, q.y - CY) < 26 && q.z > 49.9 && q.z < 50.1), libre = P.filter(q => Math.min(Math.abs(q.x - CX), Math.abs(q.y - CY)) < 2.25);
    expect(new Set(P.map(q => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`)).size).toBe(72); expect(libre).toHaveLength(0); expect(Math.max(...P.map(q => q.z))).toBeCloseTo(50.04, 2);
  });
  // T702 : 1 800 000 avant les 92 arbres du bord de l'anneau ; le budget du lieu est de 2 097 152.
  // T702, étape 2 : 1 820 000 avant les fronts en relief ; accord du propriétaire, 29 déc. (20 % de plus au plus, sans passer le budget commun)
  // T1283 : 1 920 000 avant la terrasse, les toits et l'horizon vus du haut de l'Arc (+70 000 octets)
  // T1341 : 1 990 000 avant la saleté des façades (+4 788 octets, le même prix que partout) ; le budget commun de 2 097 152 ne bouge pas
  // T1294 : 1 995 000 avant le bloc central, les arbres des avenues et le Bois
  it('le paquet garde la place du raccord : 2 008 000 octets au plus', () => {
    expect(statSync(new URL(`../public/zones/etoile-v${fiche.paquet.version}.txt`, import.meta.url)).size).toBeLessThanOrEqual(2008000);
  });
});
