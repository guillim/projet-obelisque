import { staticGap } from '@shared/world';
import { turnX, turnY } from '@shared/world';
// T56a : escalade (shared/escalade.ts). Chaque refus a son témoin : le même geste réussit sans ce qui l'empêche.
import { describe, expect, it } from 'vitest';
import { AUCUN, appui, APPUI, DESCENDRE, formesPres, GRIMPER, libreAuSol, makeGrimpe, PROFILS, stepEscalade, type Entour, type Grimpe } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { makeWalker, stepWalker, DEFAULT_WALKER, WALKER_R } from '../../shared/walker';
import { BALUSTRADES, CHANTIERS, makeProps, PARKED, pushFromProps, STATICS, STONE_BLOCKS, WORLD } from '../../shared/world';
import { STAGE } from '../../shared/concert';
import { makeCar } from '../../shared/car';
import * as det from '../../shared/maths';
import { BAL_REACH_Z } from '../../shared/balloon';

const DT = 1 / 60;
// Enfoncé de plus de 8 cm dans un objet fixe (la marche seule en laisse jusqu'à 5 entre deux objets trop serrés)
const enfonce = (x: number, y: number) => STATICS.find(o => staticGap(o, x, y) < WALKER_R - 0.08)?.tag;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
interface Essai { g: Grimpe; p: Ped; e: Entour; gestes: number[]; zMax: number }
function essai(x: number, y: number, h: number, e = vide()): Essai { return { g: makeGrimpe(), p: makeBody(makeWalker(x, y, h)), e, gestes: [], zMax: 0 }; }
// Comme pas.ts : l'escalade, sinon la marche et le mobilier
function marche(a: Essai, mx: number, my: number, s: number, chaque?: (i: number) => void): Essai {
  for (let i = 0; i < Math.round(s / DT); i++) {
    const avant = a.g.mv;
    if (a.p.lock > 0) a.p.lock = Math.max(0, a.p.lock - DT);
    if (!stepEscalade(a.g, a.p, mx, my, DEFAULT_WALKER, a.e, false, DT) && a.p.stag <= 0 && a.p.down <= 0) { stepWalker(a.p.st, mx, my, DEFAULT_WALKER, a.e.cars, DT); pushFromProps(a.e.props as never, a.p.st, WALKER_R); }
    if (a.g.mv !== avant && a.g.mv !== AUCUN) a.gestes.push(a.g.mv);
    a.zMax = Math.max(a.zMax, a.p.fly.alt);
    chaque?.(i);
  }
  return a;
}
// Pousse jusqu'à la fin du premier geste, puis lâche le stick (sinon on continue jusqu'au rebord d'en face et on saute)
function monte(a: Essai, mx: number, my: number, s: number): Essai {
  let fini = false;
  for (let i = 0; i < Math.round(s / DT); i++) { const avant = a.g.mv; marche(a, fini ? 0 : mx, fini ? 0 : my, DT); if (avant !== AUCUN && a.g.mv === AUCUN) fini = true; }
  return a;
}
const heras = () => essai(102.8, 90, 0);
const scene = () => essai(STAGE.x - STAGE.hw - 2, STAGE.y, 0);
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 2, b.y, vide()) && libreAuSol(b.x + 2, b.y, vide()))!;
const bloc = STONE_BLOCKS[0];

describe('chaque classe', () => {
  it('par-dessus une ligne Heras (2 m) : de l\'autre côté, les pieds au-dessus de la clôture', () => {
    let zAuDessus = 99;
    const a = heras();
    marche(a, 1, 0, 2.5, () => { if (Math.abs(a.p.st.x - 104.8) < 0.3) zAuDessus = Math.min(zAuDessus, a.p.fly.alt); });
    expect(a.gestes).toEqual([GRIMPER]);
    expect(a.p.st.x).toBeGreaterThan(104.8 + 0.35 + WALKER_R - 0.02);
    expect(zAuDessus).toBeGreaterThan(2);
    expect(a.p.fly.alt).toBe(0);
  });
  it('appui par-dessus une balustrade', () => {
    const a = marche(essai(bal.x - 2, bal.y, 0), 1, 0, 1.2);
    expect(a.gestes).toEqual([APPUI]);
    expect(a.p.st.x).toBeGreaterThan(bal.x + bal.hw + WALKER_R - 0.02);
  });
  it('une borne en courant : enjambée sans arrêt', () => {
    const props = makeProps(), k = props.findIndex(q => q.kind === 2 && libreAuSol(q.x - 4, q.y, vide({ props })) && libreAuSol(q.x + 2, q.y, vide({ props })));
    const q = props[k], a = essai(q.x - 4, q.y, 0, vide({ props }));
    let lent = 99;
    // jusqu'à 0,8 m derrière : la rangée suivante est à 0,88 m
    marche(a, 1, 0, 0.95, i => { if (i > 20 && a.p.st.x < q.x + 0.8) lent = Math.min(lent, a.p.st.vx); });
    expect(a.gestes).toHaveLength(1);
    expect(a.p.st.x).toBeGreaterThan(q.x + q.r + WALKER_R);
    expect(lent).toBeGreaterThan(3);
  });
  it('monter sur un bloc de pierre, puis en redescendre en poussant au bord', () => {
    const a = monte(essai(bloc[0], bloc[1] - 2, Math.PI / 2), 0, 1, 1.2);
    expect(a.gestes).toEqual([APPUI]);
    expect(a.p.fly.alt).toBeCloseTo(0.6, 5);
    marche(a, 0, -1, 1.5);
    expect(a.gestes).toEqual([APPUI, DESCENDRE]);
    expect(a.p.fly.alt).toBe(0);
    expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
  });
  it('le socle de l\'obélisque bloque, des quatre côtés et en biais (une grille à pointes ceint sa première marche)', () => {
    for (const [x, y, mx, my] of [[-7, 1, 1, 0], [7, -1, -1, 0], [1, -7, 0, 1], [-1, 7, 0, -1], [-7, -2, det.cos(0.4), det.sin(0.4)]]) {
      const a = marche(essai(x, y, 0), mx, my, 4);
      expect(a.gestes).toEqual([]);
      expect(a.p.fly.alt).toBe(0);
      expect(Math.max(Math.abs(a.p.st.x), Math.abs(a.p.st.y))).toBeGreaterThan(4.7 + WALKER_R - 0.02);
    }
  });
  it('monter sur la scène (à sa hauteur dessinée), y marcher sans tomber au simple contact du bord', () => {
    const a = monte(scene(), 1, 0, 2.2);
    expect(a.gestes).toEqual([APPUI]);
    expect(a.p.fly.alt).toBe(STAGE.z);
    marche(a, 0, -1, 0.15);
    expect(a.p.fly.alt).toBe(STAGE.z);
  });
  it('monter sur le toit d\'une voiture garée ; il faut deux mains (> BAL_REACH_Z : hors de portée)', () => {
    const c = PARKED[0], nx = -det.sin(c.h), ny = det.cos(c.h), e = vide();
    const cote = libreAuSol(c.x + nx * 2.4, c.y + ny * 2.4, e) ? 1 : -1;
    const a = monte(essai(c.x + nx * 2.4 * cote - det.cos(c.h) * 0.6, c.y + ny * 2.4 * cote - det.sin(c.h) * 0.6, 0, e), -nx * cote, -ny * cote, 2);
    expect(a.gestes).toEqual([GRIMPER]);
    expect(a.p.fly.alt).toBe(PROFILS[1][1][2]);
    expect(a.p.fly.alt).toBeGreaterThan(BAL_REACH_Z + 0.2);
  });
});

describe('refus', () => {
  const reste = (a: Essai) => { expect(a.gestes).toEqual([]); expect(a.zMax).toBe(0); };
  it('frôler, ou longer une clôture : rien', () => {
    reste(marche(essai(104.8 - 0.35 - WALKER_R, 80, 0), 0, 1, 3));
    reste(marche(essai(102.8, 80, 0), det.cos(1), det.sin(1), 3));
  });
  it('un contact de moins de 0,2 s : rien (témoin : 0,4 s)', () => {
    const x = 104.8 - 0.35 - WALKER_R;
    reste(marche(essai(x, 90, 0), 1, 0, 0.15));
    expect(marche(essai(x, 90, 0), 1, 0, 0.4).gestes).toEqual([GRIMPER]);
  });
  it('quelqu\'un, ou une voiture, de l\'autre côté : refusé', () => {
    reste(marche(essai(102.8, 90, 0, vide({ gens: [{ x: 105.7, y: 90 }] })), 1, 0, 2));
    reste(marche(essai(102.8, 90, 0, vide({ cars: [makeCar(105.8, 90, Math.PI / 2)] })), 1, 0, 2));
  });
  it('pas de place dessus (deux personnes sur la scène) : refusé', () => {
    const gens = [0.55, 0.9, 1.3].map(d => ({ x: STAGE.x - STAGE.hw + d - 0.2, y: STAGE.y }));
    reste(marche(essai(STAGE.x - STAGE.hw - 2, STAGE.y, 0, vide({ gens })), 1, 0, 2));
  });
  it('fermetures du bord, chantier, fontaine, pavillon : bloquants', () => {
    reste(marche(essai(104, 0, 0), 1, 0, 2));
    const [, x1, y0, y1] = CHANTIERS[0];
    reste(marche(essai(x1 + 2, (y0 + y1) / 2, Math.PI), -1, 0, 2));
    for (const tag of ['fountain', 'pavilion']) {
      const o = STATICS.find(s => s.tag === tag)!, r = o.kind === 'circle' ? o.r : o.hw;
      reste(marche(essai(o.x - r - 1.5, o.y, 0), 1, 0, 2));
    }
  });
  it('une voiture qui roule n\'est pas escaladée (témoin : arrêtée)', () => {
    const c = makeCar(40, 0, 0), e = vide({ voitures: [{ st: c, model: 0 }], cars: [c] });
    expect(monte(essai(40, -2.5, 0, e), 0, 1, 2).gestes).toEqual([GRIMPER]);
    c.vx = 1;
    reste(marche(essai(40, -2.5, 0, e), 0, 1, 2));
  });
});

describe('interruptions : retour au sol, hors de tout solide', () => {
  const auSol = (a: Essai) => { expect(a.g.mv).toBe(AUCUN); expect(a.p.fly.alt).toBe(0); expect(a.p.z).toBe(0); expect(a.p.lock).toBe(0); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true); };
  // jusqu'à la fin de la sortie (au plus 1,5 s), jamais plus de 0,2 m par pas
  function sort(a: Essai): void {
    let n = 0;
    do {
      const x = a.p.st.x, y = a.p.st.y;
      stepEscalade(a.g, a.p, 0, 0, DEFAULT_WALKER, a.e, false, DT);
      expect(det.hypot(a.p.st.x - x, a.p.st.y - y)).toBeLessThanOrEqual(0.2);
    } while (a.g.sortie && ++n < 90);
    expect(a.g.sortie).toBe(false);
  }
  it('coup reçu en plein geste, à tous les moments', () => {
    for (let t = 0.25; t < 1.4; t += 0.05) {
      const a = marche(heras(), 1, 0, t);
      a.p.stag = 0.4;
      // le corps ressort par petits pas, puis la hauteur qu'il avait devient sa chute
      const haut = a.p.fly.alt;
      sort(a);
      expect(a.p.z).toBeCloseTo(haut, 5);
      a.p.z = 0; a.p.stag = 0;
      auSol(a);
    }
  });
  it('la voiture sous les pieds démarre : on retombe, renversé si elle va vite', () => {
    for (const v of [0.8, 6]) {
      const c = makeCar(40, 0, 0), e = vide({ voitures: [{ st: c, model: 0 }], cars: [c] });
      const a = monte(essai(40, -2.5, 0, e), 0, 1, 2);
      expect(a.p.fly.alt).toBeGreaterThan(1.5);
      c.vx = v;
      sort(a);
      expect(a.p.fly.alt).toBe(0);
      expect(a.p.z).toBeGreaterThan(1.5);
      expect(a.p.down > 0).toBe(v > 1.6);
      expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
    }
  });
  it('corps téléporté (voiture quittée) : plus de hauteur', () => {
    const a = monte(scene(), 1, 0, 2.2);
    a.p.st.x = 0; a.p.st.y = 30;
    marche(a, 0, 0, DT);
    expect(a.p.fly.alt).toBe(0);
  });
});

describe('balayage de toute la carte', () => {
  // Chaque objet fixe (un sur trois dans les familles nombreuses), depuis 8 côtés
  const props = makeProps();
  function balaie(): { trace: string; montes: Set<string>; fautes: string[] } {
    const vus = new Map<string, number>(), fautes: string[] = [], montes = new Set<string>();
    let trace = '';
    for (const o of STATICS) {
      const n = vus.get(o.tag) ?? 0; vus.set(o.tag, n + 1);
      if (n % 3 || n > 18) continue;
      const rx = o.kind === 'circle' ? o.r : o.hw, ry = o.kind === 'circle' ? o.r : o.hh;
      for (let k = 0; k < 8; k++) {
        const c = det.cos(k * Math.PI / 4), s = det.sin(k * Math.PI / 4);
        // un pavillon est tourné : on l'aborde face à face, dans son repère
        const t = o.kind === 'box' && o.ca !== undefined ? o : null, u = c * (rx + 1.2), v = s * (ry + 1.2), dc = t ? turnX(t, c, s) : c, ds = t ? turnY(t, c, s) : s;
        const x = o.x + (t ? turnX(t, u, v) : u), y = o.y + (t ? turnY(t, u, v) : v), e = vide({ props });
        if (!libreAuSol(x, y, e)) continue;
        const a = essai(x, y, 0, e);
        marche(a, -dc, -ds, 2.5, i => {
          const p = a.p.st;
          if (Math.abs(p.x) > WORLD.halfW - WALKER_R + 1e-6 || Math.abs(p.y) > WORLD.halfH - WALKER_R + 1e-6) fautes.push(`${o.tag} ${k} hors carte`);
          if (a.g.mv !== AUCUN) return;
          const fs = formesPres(p.x, p.y, e), z = a.p.fly.alt;
          if (z > 0 ? Math.abs(appui(fs, p.x, p.y, z) - z) > 1e-6 : i % 6 === 0 && enfonce(p.x, p.y)) fautes.push(`${o.tag} ${k} pas ${i} z ${z} (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
        });
        if (a.gestes.length) montes.add(o.tag);
        trace += `${a.p.st.x},${a.p.st.y},${a.p.fly.alt};`;
      }
    }
    return { trace, montes, fautes };
  }
  it('jamais dans un solide, en l\'air sans appui ni hors carte ; deux fois le même résultat', () => {
    const a = balaie();
    expect(a.fautes.slice(0, 8)).toEqual([]);
    expect([...a.montes].sort()).toEqual(expect.arrayContaining(['balustrade', 'bloc', 'heras', 'rack']));
    for (const tag of ['obelisk', 'fountain', 'chantier', 'tranchee', 'metro', 'pavilion', 'truck']) expect(a.montes.has(tag), tag).toBe(false);
    expect(balaie().trace).toBe(a.trace);
  });
});
