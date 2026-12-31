// T123 : détails de la place réelle (lot du backlog). B139 : lanternon de l'horloge sur le comble de l'Hôtel de la Marine.
// B25 : armoire de l'enclos de l'obélisque, mâts des projecteurs LED, barrières Vauban rangées (solides, hors des passages).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { LANTERNON, lanternonGeo } from '../src/decor/lanternon';
import { ARMOIRE, armoireParts, matLedParts, pileEmprise, pileVaubanParts } from '../src/decor/details';
import { colored } from '../src/decor/outils';
import { HERAS_HALF, HERAS_LINES, LANES, laneDist, MATS_LED, PED_ZONES, PILE, pileEp, SOLIDS, staticGap, STATICS, surfaceAt, VAUBAN_PILES, WORLD } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { AUCUN, CLASSES, GRIMPER, makeGrimpe, stepEscalade, type Entour } from '@shared/escalade';
import { makeBody } from '@shared/peds';

/** Sommets d'une géométrie à couleurs de sommets dont la couleur passe le filtre : [x, y, z][]. */
function sommets(g: THREE.BufferGeometry, f: (r: number, v: number, b: number) => boolean): number[][] {
  const p = g.attributes.position, c = g.attributes.color, out: number[][] = [];
  for (let i = 0; i < p.count; i++) if (f(c.getX(i), c.getY(i), c.getZ(i))) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return out;
}
const etendue = (s: number[][], a: number) => [Math.min(...s.map(v => v[a])), Math.max(...s.map(v => v[a]))];

describe('lanternon de l\'horloge de la Marine (T123, B139)', () => {
  const g = lanternonGeo(); g.computeBoundingBox();
  const bb = g.boundingBox!;
  it('posé sur le faîte du comble du palais est, dans son emprise, sous le drapeau', () => {
    const [x0, x1] = OSM_REF.north.eastPalace, zF = -OSM_REF.north.facadeY;
    // comble de palais.ts : boîte de 90 × 4 × 14 m centrée à 23,6 m de haut, 11 m derrière le plan de façade
    expect(LANTERNON.x).toBeCloseTo((x0 + x1) / 2, 6);
    expect(LANTERNON.y).toBeGreaterThan(25.5); expect(LANTERNON.y).toBeLessThanOrEqual(25.6);
    expect(bb.min.y).toBeCloseTo(0, 6);
    expect(LANTERNON.z + bb.max.z).toBeLessThan(zF - 4); expect(LANTERNON.z + bb.min.z).toBeGreaterThan(zF - 18);
    // drapeau de `drapeaux` (palais.ts) : mât de 8 m au même pied, étoffe de 2,4 m sous la pomme → son bas à 5,5 m du faîte
    expect(bb.max.y).toBeLessThan(5.5 - 0.3);
    expect(bb.max.y).toBeGreaterThan(4);
  });
  it('le cadran blanc regarde la place, devant le corps de pierre, aiguilles sombres par-dessus', () => {
    const blanc = sommets(g, (r, v, b) => Math.min(r, v, b) > 0.8), sombre = sommets(g, (r, v, b) => Math.max(r, v, b) < 0.04);
    expect(blanc.length).toBeGreaterThan(0);
    const [bx0, bx1] = etendue(blanc, 0), [by0, by1] = etendue(blanc, 1), [bz0, bz1] = etendue(blanc, 2);
    expect(bx1 - bx0).toBeCloseTo(2 * LANTERNON.cadran, 1); expect(by1 - by0).toBeCloseTo(2 * LANTERNON.cadran, 1);
    // +z = vers la place (rendu en (x, 0, -y), la place au sud de la façade) ; le corps de pierre s'arrête à z = 0,95
    expect(bz0).toBeGreaterThan(0.95);
    // aiguilles et index (six boîtes, 18 sommets chacune sur leur face avant) : devant l'émail ; le cercle sombre : derrière lui, plus large
    const devant = sombre.filter(v => v[2] > bz1);
    expect(devant.length).toBe(6 * 18);
    expect(etendue(sombre, 0)[1]).toBeGreaterThan(bx1);
    for (const v of devant) expect(Math.hypot(v[0], v[1] - (by0 + by1) / 2)).toBeLessThan(LANTERNON.cadran);
  });
  it('petite aiguille entre 5 et 6, grande sur 7 (17 h 35)', () => {
    expect(LANTERNON.heure).toEqual([17, 35]);
    // sommets sombres devant l'émail, en (rayon, minutes du cadran) ; les quatre index sont sur les axes, à 4 minutes près
    const yc = 1.72, pol = sommets(g, (r, v, b) => Math.max(r, v, b) < 0.04).filter(v => v[2] > 1.03)
      .map(v => [Math.hypot(v[0], v[1] - yc), ((Math.atan2(v[0], v[1] - yc) / (2 * Math.PI) + 1) % 1) * 60]);
    const horsAxes = pol.filter(([, m]) => Math.abs((m + 7.5) % 15 - 7.5) > 1.3);
    // grande aiguille : les sommets les plus loin du centre hors des axes
    const grande = horsAxes.filter(([r]) => r > 0.6);
    expect(grande.length).toBeGreaterThan(0);
    for (const [, m] of grande) { expect(m).toBeGreaterThan(34); expect(m).toBeLessThan(36); }
    // petite aiguille : sa pointe à 0,42 m, entre 5 (25 min) et 6 (30 min), plus près de 6
    const petite = horsAxes.filter(([r, m]) => r > 0.4 && r < 0.45 && Math.abs(m - 35) > 2);
    expect(petite.length).toBeGreaterThan(0);
    for (const [, m] of petite) { expect(m).toBeGreaterThan(26.5); expect(m).toBeLessThan(29.5); }
  });
  it('budget : moins de 500 triangles', () => {
    expect(g.attributes.position.count / 3).toBeLessThanOrEqual(500);
    console.log('lanternon', g.attributes.position.count / 3, 'triangles, hauteur', bb.max.y.toFixed(2));
  });
});

const DT = 1 / 60;
const dansZone = (x: number, y: number, m: number) => PED_ZONES.some(([x0, x1, y0, y1]) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m);
/** Marche tout droit `n` pas depuis (x, y) dans la direction (mx, my) ; rend la position finale et la plus petite distance au point (cx, cy). */
function marche(x: number, y: number, mx: number, my: number, n: number, cx: number, cy: number) {
  const w = makeWalker(x, y, Math.atan2(my, mx)); let dmin = 1e9;
  for (let i = 0; i < n; i++) { stepWalker(w, mx, my, DEFAULT_WALKER, [], DT); dmin = Math.min(dmin, Math.hypot(w.x - cx, w.y - cy)); }
  return { x: w.x, y: w.y, dmin };
}

describe('détails de la place réelle (T123, B25)', () => {
  it('ajoutés à la suite dans STATICS : cinq mâts, deux piles, puis la terrasse du serveur ; rien d\'autre n\'est décalé', () => {
    expect(MATS_LED.length).toBe(5); expect(VAUBAN_PILES.length).toBe(2);
    // T856b : la terrasse (guéridon, chaise) vient après ; les mâts et les piles gardent leur rang, juste après les trottinettes
    expect(STATICS.slice(-10).map(s => s.tag)).toEqual(['scooter', 'mat', 'mat', 'mat', 'mat', 'mat', 'pile', 'pile', 'gueridon', 'chaise']);
    expect(STATICS.filter(s => s.tag === 'mat' || s.tag === 'pile').length).toBe(7);
    expect(STATICS.filter(s => s.tag === 'gueridon' || s.tag === 'chaise').length).toBe(2);
    expect(SOLIDS.filter(s => s.tag === 'mat').every(s => s.z === 8.2)).toBe(true);
    expect(SOLIDS.filter(s => s.tag === 'pile').every(s => s.z === 1.15)).toBe(true);
  });
  it('mâts : aux trémies du tunnel, hors chaussée, loin des files et des zones de promenade', () => {
    // positions écrites dans `MATS_LED` : gardées telles quelles (le placement du mobilier ne les déplace pas)
    const voulu = [[-103.85, -118], [-103.85, -127], [-103.85, -136], [-22, -150], [24, -150]];
    MATS_LED.forEach((f, i) => {
      expect(f.x).toBe(voulu[i][0]); expect(f.y).toBe(voulu[i][1]);
      expect(surfaceAt(f.x, f.y)).not.toBe('road');
      expect(Math.min(...LANES.map(l => laneDist(l, f.x, f.y)))).toBeGreaterThan(3);
      expect(dansZone(f.x, f.y, 1)).toBe(false);
      expect(Math.abs(f.x)).toBeLessThan(WORLD.halfW - 0.12); expect(Math.abs(f.y)).toBeLessThan(WORLD.halfH - 0.12);
    });
    // aucun dans l'axe de l'obélisque vers le pont (la vue du palais de l'autre rive reste dégagée)
    for (const f of MATS_LED) expect(Math.abs(f.x)).toBeGreaterThan(15);
  });
  it('un marcheur bute sur un mât (témoin 4 m plus loin : il passe)', () => {
    const f = MATS_LED[0], face = marche(f.x + 3.5, f.y, -1, 0, 120, f.x, f.y), temoin = marche(f.x + 3.5, f.y - 4, -1, 0, 120, f.x, f.y - 4);
    expect(face.dmin).toBeGreaterThanOrEqual(0.12 + WALKER_R - 0.02);
    expect(temoin.dmin).toBeLessThan(0.1);
  });
  it('piles de barrières : contre la clôture des Tuileries, dans leur boîte de collision, hors des passages', () => {
    const cloture = HERAS_LINES[0][0] - HERAS_HALF, zone15 = PED_ZONES[15];
    for (const [x, y, n] of VAUBAN_PILES) {
      const [dl, de] = pileEmprise(n), ep = pileEp(n);
      // le maillage tient dans la boîte solide, à 10 cm près (le long de y : longueur ; selon x : épaisseur)
      expect(dl).toBeLessThanOrEqual(PILE.long); expect(de).toBeLessThanOrEqual(ep);
      expect(dl).toBeGreaterThan(PILE.long - 0.1); expect(de).toBeGreaterThan(ep - 0.1);
      // adossée à la clôture sans la traverser : moins de 10 cm de jour, aucun marcheur ne s'y glisse
      expect(cloture - (x + ep)).toBeGreaterThanOrEqual(0); expect(cloture - (x + ep)).toBeLessThan(0.1);
      // sur le trottoir est, loin des files ; au moins 3,5 m libres entre la zone de promenade 15 et la pile
      for (const dy of [-PILE.long, 0, PILE.long]) expect(surfaceAt(x - ep, y + dy)).not.toBe('road');
      expect(Math.min(...LANES.map(l => laneDist(l, x, y)))).toBeGreaterThan(6);
      expect(dansZone(x, y, PILE.long + 1)).toBe(false);
      expect(x - ep - zone15[1]).toBeGreaterThan(3.5);
      // ne recouvre aucun autre solide (la clôture est tangente)
      for (const s of STATICS) { if (s.tag === 'pile') continue;
        const hw = s.kind === 'circle' ? s.r : s.hw, hh = s.kind === 'circle' ? s.r : s.hh;
        expect(Math.abs(s.x - x) >= hw + ep || Math.abs(s.y - y) >= hh + PILE.long, `${s.tag} (${s.x}, ${s.y})`).toBe(true); }
    }
  });
  it('un marcheur bute sur la face de la pile (témoin sans pile : il va jusqu\'à la clôture)', () => {
    const [x, y, n] = VAUBAN_PILES[0], cloture = HERAS_LINES[0][0] - HERAS_HALF;
    const face = marche(x - 5, y, 1, 0, 180, x, y), temoin = marche(x - 5, y + 6, 1, 0, 180, x, y + 6);
    expect(face.x).toBeCloseTo(x - pileEp(n) - WALKER_R, 1);
    expect(temoin.x).toBeCloseTo(cloture - WALKER_R, 1);
    expect(temoin.x - face.x).toBeGreaterThan(0.9);
  });
  it('armoire de l\'obélisque : sur la plateforme haute, entre le piédestal et le bord, dans le solide de l\'obélisque', () => {
    const g = colored(armoireParts()); g.computeBoundingBox(); const b = g.boundingBox!, ob = STATICS[0];
    expect(ob.tag).toBe('obelisk');
    // posée sur la plateforme : 1 m au-dessus de la chaussée, soit 0,9 m au-dessus de la dalle du terre-plein (0,1 m) où `pose` la place
    expect(b.min.y).toBeCloseTo(0.9, 6); expect(b.max.y - b.min.y).toBeGreaterThan(1.2); expect(b.max.y - b.min.y).toBeLessThan(1.4);
    const dx = b.max.x, dz = b.max.z;
    // plateforme haute de 8 m de côté, piédestal de 4,1 m (monuments.ts)
    expect(ARMOIRE[0] + dx).toBeLessThan(4.0); expect(ARMOIRE[1] + dz).toBeLessThan(4.0);
    expect(ARMOIRE[1] - dz).toBeGreaterThan(2.05 + 0.5);
    if (ob.kind === 'box') { expect(ARMOIRE[0] + dx).toBeLessThan(ob.hw); expect(ARMOIRE[1] + dz).toBeLessThan(ob.hh); }
  });
  it('budget : triangles ajoutés au maillage du mobilier fixe', () => {
    const tri = (p: ReturnType<typeof armoireParts>) => colored(p).attributes.position.count / 3;
    const total = tri(armoireParts()) + MATS_LED.length * tri(matLedParts()) + VAUBAN_PILES.reduce((a, [, , n]) => a + tri(pileVaubanParts(n)), 0);
    console.log('B25 triangles : armoire', tri(armoireParts()), 'mât', tri(matLedParts()), 'piles', VAUBAN_PILES.map(([, , n]) => tri(pileVaubanParts(n))).join(' + '), 'total', total);
    expect(total).toBeLessThanOrEqual(2200);
  });
});

// Comme le pas du jeu (escalade.test.ts) : l'escalade d'abord, sinon la marche
function pousse(x: number, y: number, mx: number, my: number, s: number, chaque?: (x: number, y: number, z: number) => void) {
  const e: Entour = { voitures: [], cars: [], props: [], gens: [] }, g = makeGrimpe(), p = makeBody(makeWalker(x, y, Math.atan2(my, mx))), gestes: number[] = [];
  for (let i = 0; i < Math.round(s / DT); i++) {
    const avant = g.mv;
    if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
    if (!stepEscalade(g, p, mx, my, DEFAULT_WALKER, e, false, DT)) stepWalker(p.st, mx, my, DEFAULT_WALKER, [], DT);
    if (g.mv !== avant && g.mv !== AUCUN) gestes.push(g.mv);
    chaque?.(p.st.x, p.st.y, p.fly.alt);
  }
  return { x: p.st.x, y: p.st.y, z: p.fly.alt, gestes, enCours: g.mv !== AUCUN };
}
// enfoncé de plus de 8 cm dans un solide (la marche seule en laisse jusqu'à 5)
const enfonce = (x: number, y: number) => STATICS.find(o => staticGap(o, x, y) < WALKER_R - 0.08)?.tag;

describe('paquets de barrières : franchis comme leurs voisines (T123, revue)', () => {
  const ouest = HERAS_LINES[0][0] - HERAS_HALF, est = HERAS_LINES[0][0] + HERAS_HALF;
  it('classe « fin », 1,15 m ; les mâts restent bloquants', () => {
    expect(CLASSES.pile).toBe('fin'); expect(CLASSES.mat).toBeUndefined();
    expect(SOLIDS.filter(s => s.tag === 'pile').every(s => s.z === 1.15)).toBe(true);
  });
  for (const [x, y, n] of VAUBAN_PILES) {
    const ep = pileEp(n);
    it(`paquet de ${n} : de la place, un seul geste par-dessus le paquet et la clôture, les pieds au-dessus des deux`, () => {
      let surPile = 99, surCloture = 99;
      const a = pousse(x - ep - 2.5, y, 1, 0, 3, (px, _py, z) => { if (Math.abs(px - x) < ep) surPile = Math.min(surPile, z); if (px > ouest && px < est) surCloture = Math.min(surCloture, z); });
      expect(a.gestes).toEqual([GRIMPER]); expect(a.enCours).toBe(false);
      expect(a.x).toBeGreaterThan(est + WALKER_R - 0.02); expect(a.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-9);
      expect(surPile).toBeGreaterThan(1.15); expect(surCloture).toBeGreaterThan(2);
      expect(a.z).toBe(0); expect(enfonce(a.x, a.y)).toBeUndefined();
    });
    it(`paquet de ${n} : de derrière la clôture, un seul geste par-dessus la clôture et le paquet`, () => {
      const a = pousse(est + WALKER_R + 0.3, y, -1, 0, 3);
      expect(a.gestes).toEqual([GRIMPER]); expect(a.enCours).toBe(false);
      expect(a.x).toBeLessThan(x - ep - WALKER_R + 0.02);
      expect(a.z).toBe(0); expect(enfonce(a.x, a.y)).toBeUndefined();
    });
    it(`paquet de ${n} : personne ne retombe entre le paquet et la clôture, d'aucun côté ni en biais ; par un bout, il bloque`, () => {
      // (3,7 s et non 4 : parti de derrière la clôture, il atteint sinon une balustrade de la place, à 4 s pile depuis T246)
      // de face et en biais, des deux côtés, tout le long du paquet et au-delà de ses bouts
      for (const cote of [-1, 1]) for (const biais of [-0.5, 0, 0.5]) for (let dy = -PILE.long - 0.6; dy <= PILE.long + 0.6; dy += 0.3) {
        const l = Math.hypot(1, biais), x0 = cote < 0 ? x - ep - 2 : est + WALKER_R + 0.3;
        const a = pousse(x0, y + dy, -cote / l, biais / l, 3.7, (px, py, z) => {
          // au sol, jamais dans la fente (entre la face est du paquet et la face ouest de la clôture, sur la longueur du paquet)
          if (z === 0 && Math.abs(py - y) < PILE.long) expect(px < x + ep - 0.05 || px > ouest + 0.05, `fente : ${px.toFixed(2)}, ${py.toFixed(2)}`).toBe(true);
        });
        expect(a.enCours).toBe(false); expect(a.z).toBe(0);
        expect(enfonce(a.x, a.y), `parti de ${x0.toFixed(1)}, ${(y + dy).toFixed(1)}, biais ${biais}`).toBeUndefined();
      }
      // par le bout sud, vers le nord : 2,5 m de barrières à franchir en long, aucun geste, arrêté contre le bout
      const b = pousse(x, y - PILE.long - 2, 0, 1, 3);
      expect(b.gestes).toEqual([]); expect(b.y).toBeCloseTo(y - PILE.long - WALKER_R, 1); expect(enfonce(b.x, b.y)).toBeUndefined();
    });
  }
});
