// T678 : aucune voiture garée dans la largeur d'une porte. `garer` range des voitures le long de toute bordure de trottoir parallèle à la rue
// du lieu ; le trottoir ouest de la place de la Madeleine, d'un seul tenant, en alignait six en travers du débouché du boulevard Malesherbes
// (`madeleine` v6 : la voiture du joueur s'arrêtait en (-56,5 ; 509,5)). Vrais paquets, vraie règle de stationnement, toutes les portes du
// catalogue : celle de chaque lieu depuis son parent et chaque lien.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { garer, passagesPeints } from '@shared/comportements/vie-zones';
import { PARKED_R } from '@shared/world';
import { boiteAire, dansZone, nomPaquet, PLACE, PORTES, ZONES } from '@shared/zones';

/** Devant et derrière le plan d'une porte, la profondeur (m) où une voiture en travers barre le passage : deux longueurs de voiture. */
const PROFONDEUR = 10;
/** Une voiture garée le long de la rue qui passe la porte fait moins de 20° avec sa normale ; au-delà elle est en travers. */
const LE_LONG = Math.cos(20 * Math.PI / 180);
/** Le plan de la porte porte une barrière : aucun rond de voiture à moins de 0,3 m d'elle. */
const BARRIERE = PARKED_R + 0.3;

const PAQUETS = {};
for (const z of ZONES) if (!z.pietons) PAQUETS[z.nom] = lirePaquet(await decompresser(deBase64(readFileSync(new URL(`../public/zones/${nomPaquet(z)}`, import.meta.url), 'utf8'))), z);
const garees = (nom, trottoirs) => { const p = PAQUETS[nom]; return p ? garer({ ...p.sim, solides: [...p.sim.solides], trottoirs: trottoirs ?? p.sim.trottoirs }, p.vie, ZONES.find(z => z.nom === nom), passagesPeints(p.mailles)) : []; };
const GAREES = Object.fromEntries(Object.keys(PAQUETS).map(n => [n, garees(n)]));
const nomDe = k => (k < 0 ? 'place' : ZONES[k].nom);

/** Largeur de la porte : le long de son plan, de part et d'autre de son point, tant que l'on est dans l'aire de `a` 1,5 m avant et dans celle de `b` 1,5 m après. */
function ouverture(p) {
  const A = p.a < 0 ? null : ZONES[p.a].aire.map(boiteAire), B = ZONES[p.b].aire.map(boiteAire), tx = -p.ny, ty = p.nx;
  const dans = (b, x, y) => (b ? dansZone(x, y, 0, b) : Math.abs(x) <= PLACE.halfW && Math.abs(y) <= PLACE.halfH);
  const ouvert = s => dans(A, p.x + tx * s - p.nx * 1.5, p.y + ty * s - p.ny * 1.5) && dans(B, p.x + tx * s + p.nx * 1.5, p.y + ty * s + p.ny * 1.5);
  let s0 = 0, s1 = 0; while (s0 > -150 && ouvert(s0 - 0.25)) s0 -= 0.25; while (s1 < 150 && ouvert(s1 + 0.25)) s1 += 0.25;
  return [s0, s1];
}
/** Les voitures de `liste` dans la largeur de la porte `p` : en travers à moins de PROFONDEUR de son plan, ou touchant sa barrière.
 *  T684 : à une porte où l'on ne passe qu'à pied (`lazare`, dans la façade de la gare), seule la barrière compte : la rue devant reste garée. */
function barrent(p, liste) {
  const [s0, s1] = ouverture(p), tx = -p.ny, ty = p.nx, out = [], aPied = ZONES[p.b].pietons;
  for (const g of liste) {
    let pres = Infinity;
    for (const c of g.ronds) { const s = (c.x - p.x) * tx + (c.y - p.y) * ty; if (s > s0 - PARKED_R && s < s1 + PARKED_R) pres = Math.min(pres, Math.abs((c.x - p.x) * p.nx + (c.y - p.y) * p.ny)); }
    const long = Math.abs(Math.cos(g.h) * p.nx + Math.sin(g.h) * p.ny);
    if (pres < BARRIERE || (!aPied && pres < PROFONDEUR && long < LE_LONG)) out.push(`${g.cle} (${g.x.toFixed(1)} ; ${g.y.toFixed(1)}) à ${pres.toFixed(1)} m du plan${long < LE_LONG ? ', en travers' : ''}`);
  }
  return out;
}

describe('T678 : aucune voiture garée dans la largeur d\'une porte', () => {
  it('toutes les portes et tous les liens du catalogue, sans exception', () => {
    let avec = 0;
    for (const p of PORTES) {
      // Zone autonome éloignée de la place (ex. gare desservie par train, sans débouché routier sur la Concorde)
      if (p.a < 0 && (Math.abs(p.x) > PLACE.halfW + 10 || Math.abs(p.y) > PLACE.halfH + 10)) continue;
      const [s0, s1] = ouverture(p), noms = [nomDe(p.a), nomDe(p.b)], l = noms.flatMap(n => barrent(p, GAREES[n] ?? []));
      expect(s1 - s0, `${noms.join(' → ')} : largeur de la porte`).toBeGreaterThan(2.5);
      expect(l, `${noms.join(' → ')}${p.nom ? ' (' + p.nom + ')' : ''}, porte en (${p.x} ; ${p.y})`).toEqual([]);
      if (noms.some(k => GAREES[k]?.length)) avec++;
    }
    // la règle a de quoi juger : des voitures garées d'un côté au moins de plus de la moitié des portes
    expect(avec).toBeGreaterThan(PORTES.length / 2);
  });
  it('témoin : le trottoir ouest de la place de la Madeleine d\'un seul tenant, comme en v6, barre le débouché du boulevard', () => {
    const p = PORTES.find(q => nomDe(q.a) === 'madeleine' && nomDe(q.b) === 'malesherbes'), T = PAQUETS.madeleine.sim.trottoirs;
    // les deux morceaux que le débouché sépare : ceux que le plan de la porte traverse et qui s'arrêtent à 0,5 m d'un bord de l'ouverture
    const [s0, s1] = ouverture(p), bas = q => Math.min(...q.map(c => c[1])), haut = q => Math.max(...q.map(c => c[1]));
    const coupes = T.filter(q => Math.min(...q.map(c => c[0])) < p.x && Math.max(...q.map(c => c[0])) > p.x && (Math.abs(haut(q) - (p.y - s1)) < 0.5 || Math.abs(bas(q) - (p.y - s0)) < 0.5));
    const ys = coupes.flatMap(q => q.map(c => c[1])).sort((a, b) => a - b);
    expect(coupes.length).toBe(2);
    const xs = coupes.flatMap(q => q.map(c => c[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), entier = [[x0, ys[0]], [x1, ys[0]], [x1, ys[ys.length - 1]], [x0, ys[ys.length - 1]]];
    const avant = barrent(p, garees('madeleine', [...T.filter(q => !coupes.includes(q)), entier]));
    expect(avant.length).toBeGreaterThanOrEqual(4); expect(avant.every(l => l.endsWith('en travers'))).toBe(true);
    expect(barrent(p, GAREES.madeleine)).toEqual([]);
  });
  it('les voitures de la place de la Madeleine restent garées de part et d\'autre du débouché, chacune avec sa sortie', () => {
    const p = PORTES.find(q => nomDe(q.a) === 'madeleine' && nomDe(q.b) === 'malesherbes'), [s0, s1] = ouverture(p);
    const ouest = GAREES.madeleine.filter(g => Math.abs(g.x - p.x) < 8);
    expect(ouest.filter(g => g.y < p.y - s1).length).toBeGreaterThanOrEqual(2); expect(ouest.filter(g => g.y > p.y - s0).length).toBeGreaterThanOrEqual(5);
    expect(ouest.filter(g => g.y > p.y - s1 - 3.3 && g.y < p.y - s0 + 3.3)).toEqual([]);
  });
});
