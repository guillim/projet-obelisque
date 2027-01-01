// T854 : la vue de la rue La Fayette que dessine `opera` barrait la place Diaghilev quand `garnier` était ouvert : un pan de 45 m, traversé en marchant.
// Ses triangles du côté de `garnier` sont rangés à la fin (`limite.rendre`, clé `garnier/voisin`) et le moteur ne les dessine plus, `garnier` montré.
// Le vrai moteur et le vrai catalogue (`lieu/chaine-reelle.mjs`, un triangle par bout) ; la géométrie, sur le vrai paquet.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { makeWalker } from '@shared/walker';
import { ZONES } from '@shared/zones';
import { GARDE } from '../src/zones/annexes';
import { viserZones } from '../src/zones/zones';
import { aller, B, dessine, paquetDe, pieces, rang, rester, vues } from './lieu/chaine-reelle.mjs';
import { mursDansLaRue, mursDe } from './lieu/murs-voisins.mjs';

const VUE = 'loin-fayette-volumes', NOM = `zone-opera-${VUE}`, CLE = 'garnier' + GARDE;
const BOULEVARD = [287.4, 1095.1], SEUIL = [300, 1048.8], TOUR = [314.8, 987.3];
/** T1351 : un lieu posé range sous `<lieu>/voisin` les triangles de ses pièces, même dans une vue qu'il efface tout entière une fois montré (`fayette`). Ce bout-là
 *  ne change rien à l'image : il est dessiné avec le reste, puis caché avec tout. Tout autre bout compte. */
const inerte = k => k.endsWith(GARDE) && ZONES[rang(k.slice(0, -GARDE.length))].remplace.includes(NOM);
const bouts = () => paquetDe('opera').mailles.find(q => q.nom === VUE).coupes;
/** Triangles dessinés de la vue réduite : 2 entière, 1 sans le bout rendu à `garnier`, 0 cachée. */
const dessines = () => { const o = pieces('opera', VUE); if (!o.length || !dessine(NOM)) return 0; const g = o[0].geometry; const inertes = bouts().filter(c => inerte(c[0])).length; return Math.min(g.drawRange.count, g.index.count) / 3 - inertes; };
/** À chaque image : la vue est entière sans `garnier`, coupée avec lui, cachée avec `fayette`. Compte les images de chaque cas et les fautes. */
function sonder() {
  const n = { seul: 0, avec: 0, fautes: [] };
  B.voir = s => {
    const v = vues(); if (!v.includes('opera')) return;
    const g = v.includes('garnier'), attendu = v.includes('fayette') ? 0 : g ? 1 : 2; n[g ? 'avec' : 'seul']++;
    if (dessines() !== attendu) n.fautes.push([Math.round(s.x), Math.round(s.y), v.join(), dessines()]);
  };
  return n;
}
/** Tout rendre, puis charger `nom` autour du joueur posé en (x, y), comme une partie reprise là. */
async function poser(nom, x, y) {
  B.voir = null; B.force = true; await rester(makeWalker(-60, -100, 0), 0.3); B.force = false; B.ici = -1; expect(vues()).toEqual([]);
  const s = makeWalker(x, y, 0); viserZones(rang(nom), -1); const n = sonder(); await rester(s, 4); viserZones(-1, -1); expect(vues()).toContain(nom); return { s, n };
}

describe('T854 : place Diaghilev, la vue de la rue La Fayette', () => {
  it('du boulevard au tour et retour : entière avant, coupée tant que `garnier` est là, dans la même image', async () => {
    const { s, n } = await poser('opera', 240, 1083);
    await aller(s, [BOULEVARD], 6); expect(n.seul).toBeGreaterThan(60);
    await aller(s, [SEUIL, TOUR], 6); expect(n.avec).toBeGreaterThan(60);
    await aller(s, [SEUIL, BOULEVARD, [200, 1065], [120, 1040]], 6); await rester(s, 3);
    expect(n.fautes).toEqual([]);
  }, 120000);
  it('dans l\'autre ordre : la partie reprend dans le tour, le boulevard s\'ouvre après', async () => {
    const { s, n } = await poser('garnier', ...TOUR);
    await aller(s, [SEUIL, BOULEVARD], 6); await rester(s, 2);
    expect(n.avec).toBeGreaterThan(60); expect(n.fautes).toEqual([]);
  }, 120000);

  it('le paquet : le bout rendu est le pan de la place, le reste de la rue La Fayette garde ses triangles', async () => {
    const m = paquetDe('opera').mailles.find(q => q.nom === VUE); expect(m.coupes.map(c => c[0]).filter(k => !inerte(k))).toEqual([CLE]); expect(inerte(CLE)).toBe(false);
    const O = await mursDe(ZONES[rang('opera')]), G = await mursDe(ZONES[rang('garnier')]), vue = O.murs.filter(w => w.nom === VUE), rendu = vue.filter(w => w.voisin === 'garnier');
    expect(mursDansLaRue(O, G)).toEqual({});
    // témoin : sans la clé, le même pan barre la place, et rien d'autre
    const sans = mursDansLaRue({ ...O, murs: O.murs.map(w => ({ ...w, voisin: w.voisin === 'garnier' ? '' : w.voisin })) }, G);
    expect(Object.keys(sans)).toEqual([VUE]); expect(sans[VUE].points).toBeGreaterThan(200);
    // le pan : un seul front, de (425 ; 1058) à (458 ; 1093) ; au-delà, la vue lointaine reste
    for (const { s } of rendu) for (const [x, y] of [[s[0], s[1]], [s[2], s[3]]]) { expect(x).toBeGreaterThan(425); expect(x).toBeLessThan(458); expect(y).toBeGreaterThan(1058); expect(y).toBeLessThan(1093.1); }
    expect(m.coupes.find(c => c[0] === CLE)[1] / m.tri).toBeLessThan(0.15); expect(vue.length - rendu.length).toBeGreaterThan(rendu.length);
  });
  it('T890 : au coin de la rue Halévy, la vue ne redouble plus l\'immeuble que `opera` dessine', async () => {
    const O = await mursDe(ZONES[rang('opera')]);
    const coin = (oui) => O.murs.filter(w => (w.nom === VUE) === oui && [[w.s[0], w.s[1]], [w.s[2], w.s[3]]].every(([x, y]) => x > 445 && x < 456 && y > 1096 && y < 1115)).length;
    // témoin : `opera` y a bien ses propres façades
    expect(coin(false)).toBeGreaterThan(0); expect(coin(true)).toBe(0);
  });
});
