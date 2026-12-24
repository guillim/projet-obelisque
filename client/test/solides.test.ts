// T117 : boîtes tournées des pavillons (B33), vol bas au ballon contre voitures et personnes (B34), débris (B141).
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BAL_BODY, BAL_PUSH, driftFlight, FLY_DOWN, makeFlight } from '@shared/balloon';
import { addAmbient } from '@shared/ambiance';
import { makeCrowd } from '@shared/concert';
import { COINS, spawnPoint } from '@shared/proto';
import { makeCar, type CarState, DEFAULT_CAR, stepCar, rayonV, ecartV } from '@shared/car';
import { duoClearance } from '@shared/duo';
import { knockPed, makeBody, stepPeds } from '@shared/peds';
import { voituresSurCorps } from '@shared/contacts';
import { AUCUN, libreAuSol, makeGrimpe, stepEscalade as stepGrimpe, type Entour } from '@shared/escalade';
import { collideStatics, makeWalker, sightBlocked, stepWalker, WALKER_R } from '@shared/walker';
import { BALLOON_SPOTS, boxU, boxV, groundSmooth, makeProps, PARKED, staticGap, STATICS, turnX, turnY, type BoxShape } from '@shared/world';
import { buildDebris } from '../src/debris';

const pavs = STATICS.filter(s => s.tag === 'pavilion') as BoxShape[];
/** Point donné dans le repère du maillage d'un pavillon (tourné vers l'obélisque, demi-côté 3,5 m), ramené au monde. */
const maille = (p: BoxShape, u: number, v: number): [number, number] => { const h = Math.atan2(-p.y, -p.x); return [p.x + u * Math.cos(h) - v * Math.sin(h), p.y + u * Math.sin(h) + v * Math.cos(h)]; };
/** Distance d'un point au carré du maillage, mesurée sans le code du jeu (0 : dedans). */
const jeu = (p: BoxShape, x: number, y: number) => { const h = Math.atan2(-p.y, -p.x), u = (x - p.x) * Math.cos(h) + (y - p.y) * Math.sin(h), v = (y - p.y) * Math.cos(h) - (x - p.x) * Math.sin(h); return Math.hypot(Math.max(0, Math.abs(u) - 3.5), Math.max(0, Math.abs(v) - 3.5)); };
const COINS_M: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const marche = { speed: 4, accel: 20 };

describe('B33 : l’emprise des pavillons suit leur maillage tourné', () => {
  it('huit boîtes tournées ; un piéton qui vise un coin est arrêté au coin, sans rester coincé', () => {
    expect(pavs.length).toBe(8);
    for (const p of pavs) for (const [a, b] of COINS_M) {
      const [x, y] = maille(p, a * 6.5, b * 6.5), w = makeWalker(x, y, 0);
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      let pire = Infinity;
      for (let n = 0; n < 240; n++) { stepWalker(w, dx / d, dy / d, marche, [], 1 / 60); pire = Math.min(pire, jeu(p, w.x, w.y)); }
      expect(pire).toBeGreaterThan(WALKER_R - 0.02);
      const bx = w.x, by = w.y;
      for (let n = 0; n < 60; n++) stepWalker(w, -dx / d, -dy / d, marche, [], 1 / 60);
      expect(Math.hypot(w.x - bx, w.y - by)).toBeGreaterThan(2);
    }
  });
  it('l’ancien coin droit, hors du maillage, est libre ; la vue est coupée au coin tourné', () => {
    for (const p of pavs) {
      for (const [a, b] of COINS_M) {
        const x = p.x + a * 3.4, y = p.y + b * 3.4;
        if (jeu(p, x, y) < 0.6) continue;
        const w = makeWalker(x, y, 0); collideStatics(w);
        expect([w.x, w.y]).toEqual([x, y]);
      }
      // segment qui rase le coin du maillage, 0,3 m en dedans
      const [x0, y0] = maille(p, 5, 1.4), [x1, y1] = maille(p, 1.4, 5);
      expect(sightBlocked(x0, y0, x1, y1)).toBe(true);
      expect(duoClearance(...maille(p, 3.3, 3.3), 1, 0, ...maille(p, 3.3, 3.3), { a0: 0, a1x: 0.1, a1z: 0, b: 0.2 } as never, [], [])).toBeLessThan(0);
    }
  });
  it('une voiture lancée sur un coin n’entre pas dans le maillage', () => {
    for (const p of pavs) for (const [a, b] of COINS_M) {
      const [x, y] = maille(p, a * 8, b * 8), [cx, cy] = maille(p, a * 3, b * 3), h = Math.atan2(cy - y, cx - x), s = makeCar(x, y, h);
      s.vx = Math.cos(h) * 8; s.vy = Math.sin(h) * 8;
      let pire = Infinity;
      for (let n = 0; n < 90; n++) {
        stepCar(s, { steer: 0, throttle: 0.5, brake: 0, handbrake: false }, DEFAULT_CAR, 1 / 60);
        for (const o of [-ecartV(s), ecartV(s)]) pire = Math.min(pire, jeu(p, s.x + Math.cos(s.h) * o, s.y + Math.sin(s.h) * o) - rayonV(s));
      }
      expect(pire).toBeGreaterThan(-0.15);
    }
  });
  it('au ballon, plus bas que le toit, le coin tourné repousse sans saut', () => {
    for (const p of pavs) {
      const [x, y] = maille(p, 3.3, 3.3), s = makeWalker(x, y, 0), f = { ...makeFlight(), ph: FLY_DOWN, alt: 3 };
      for (let n = 0; n < 60; n++) { const px = s.x, py = s.y; driftFlight(f, s, 0, 0, 1 / 60); expect(Math.hypot(s.x - px, s.y - py)).toBeLessThanOrEqual(BAL_PUSH + 0.03); }
      expect(jeu(p, s.x, s.y)).toBeGreaterThan(WALKER_R - 0.02);
    }
  });
  it('rien n’est posé dans un coin tourné : mobilier, voitures garées, pièces, départs, ballons, foule d’ambiance', () => {
    const points: [number, number, number][] = [
      ...makeProps().map((q): [number, number, number] => [q.x, q.y, q.r]),
      ...STATICS.filter(s => s.tag !== 'pavilion').map((s): [number, number, number] => [s.x, s.y, s.kind === 'circle' ? s.r : 0]),
      ...COINS.map(([x, y]): [number, number, number] => [x, y, 0.5]),
      ...BALLOON_SPOTS.map(([x, y]): [number, number, number] => [x, y, 0.5]),
      ...Array.from({ length: 18 }, (_, i): [number, number, number] => [...spawnPoint(i).slice(0, 2) as [number, number], 1]),
      ...PARKED.map((c): [number, number, number] => [c.x, c.y, 2]),
    ];
    expect(points.filter(([x, y, r]) => pavs.some(p => jeu(p, x, y) < r)).length).toBe(0);
    const foule = addAmbient(makeCrowd(), makeProps());
    for (let i = foule.n0; i < foule.n; i++) for (const p of pavs) expect(jeu(p, foule.hx[i], foule.hy[i])).toBeGreaterThan(0.3);
  });
  it('aux coins qui touchent une balustrade, on ne traverse rien et l’on repart', () => {
    for (const p of pavs) for (let k = 0; k < 16; k++) {
      const a = k / 16 * 6.2832, x = p.x + 7.5 * Math.cos(a), y = p.y + 7.5 * Math.sin(a), w = makeWalker(x, y, 0);
      collideStatics(w);
      let pire = Infinity;
      const va = (dx: number, dy: number) => { for (let n = 0; n < 120; n++) { stepWalker(w, dx, dy, marche, [], 1 / 60); pire = Math.min(pire, ...STATICS.filter(q => Math.abs(q.x - w.x) < 30 && Math.abs(q.y - w.y) < 30).map(q => staticGap(q, w.x, w.y))); } };
      va(-Math.cos(a), -Math.sin(a));
      const bx = w.x, by = w.y;
      va(Math.cos(a), Math.sin(a));
      expect(pire).toBeGreaterThan(WALKER_R - 0.2);
      expect(Math.hypot(w.x - bx, w.y - by)).toBeGreaterThan(0.5);
    }
  });
  it('une voiture qui s’engage près d’un pavillon en ressort toujours en marche arrière', () => {
    const plein = (gaz: number, frein: number) => ({ steer: 0, throttle: gaz, brake: frein, handbrake: false }), coinces: string[] = [];
    let essais = 0;
    const essai = (p: BoxShape, a: number, cote: number, v: number) => {
      const x = p.x + 14 * Math.cos(a), y = p.y + 14 * Math.sin(a), h = Math.atan2(p.y + Math.cos(a) * cote - y, p.x - Math.sin(a) * cote - x), s = makeCar(x, y, h);
      // départs libres seulement
      stepCar(s, { steer: 0, throttle: 0, brake: 0, handbrake: true }, DEFAULT_CAR, 1 / 60);
      if (Math.hypot(s.x - x, s.y - y) > 0.01) return;
      essais++;
      s.vx = Math.cos(h) * v; s.vy = Math.sin(h) * v;
      for (let n = 0; n < 240; n++) stepCar(s, plein(1, 0), DEFAULT_CAR, 1 / 60);
      const bx = s.x, by = s.y;
      let loin = 0;
      for (let n = 0; n < 240 && loin < 3; n++) { stepCar(s, plein(0, 1), DEFAULT_CAR, 1 / 60); loin = Math.max(loin, Math.hypot(s.x - bx, s.y - by)); }
      // arrêtée plus tôt par un candélabre derrière elle : elle a reculé d'au moins un mètre, et repart en avant
      if (loin >= 1 && loin < 3) {
        const ax = s.x, ay = s.y;
        for (let n = 0; n < 480 && loin < 3; n++) { stepCar(s, plein(n < 60 ? 0 : 1, 0), DEFAULT_CAR, 1 / 60); loin = Math.max(loin, Math.hypot(s.x - ax, s.y - ay)); }
      }
      if (loin < 3) coinces.push(`${p.x.toFixed(0)},${p.y.toFixed(0)} a${a.toFixed(2)} côté ${cote} à ${v} m/s : ${bx.toFixed(1)},${by.toFixed(1)}`);
    };
    for (const p of pavs) for (let k = 0; k < 24; k++) for (const cote of [-3, 0, 3]) essai(p, k / 24 * 2 * Math.PI, cote, 12);
    // l'encoignure du pavillon nord-ouest, entre la balustrade et le candélabre
    const no = pavs.find(p => Math.hypot(p.x + 67, p.y - 121) < 2)!;
    for (const v of [4, 12, 25]) essai(no, 11 / 48 * 2 * Math.PI, -3, v);
    expect(essais).toBeGreaterThan(500);
    expect(coinces).toEqual([]);
  }, 120_000);
  it('escalade : un pavillon tourné ne se grimpe pas, on s’arrête à sa face ; la place libre suit le coin tourné', () => {
    const vide: Entour = { voitures: [], cars: [], props: [], gens: [] };
    for (const p of pavs) {
      expect(libreAuSol(...maille(p, 3.3, 3.3), vide)).toBe(false);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, y] = maille(p, a * 4.8, b * 4.8);
        if (!libreAuSol(x, y, vide)) continue;
        const h = Math.atan2(p.y - y, p.x - x), corps = makeBody(makeWalker(x, y, h)), g = makeGrimpe();
        for (let n = 0; n < 90; n++) {
          if (stepGrimpe(g, corps, Math.cos(h), Math.sin(h), marche, vide, false, 1 / 60)) break;
          stepWalker(corps.st, Math.cos(h), Math.sin(h), marche, [], 1 / 60);
        }
        expect(g.mv).toBe(AUCUN);
        expect(jeu(p, corps.st.x, corps.st.y)).toBeGreaterThan(WALKER_R - 0.02);
      }
    }
  });
  it('un corps projeté vers un coin tourné, ou poussé couché contre lui par une voiture, n’y entre pas ; il se relève dehors', () => {
    let touches = 0;
    for (const p of pavs) for (const [a, b] of COINS_M) {
      const [x, y] = maille(p, a * 4.2, b * 4.2);
      if (!libreAuSol(x, y, { voitures: [], cars: [], props: [], gens: [] })) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy), corps = makeBody(makeWalker(x, y, 0)); corps.zone = 0;
      knockPed(corps, dx / d * 14, dy / d * 14);
      expect(corps.down).toBeGreaterThan(0);
      const s = makeCar(x - dx / d * 4, y - dy / d * 4, Math.atan2(dy, dx));
      for (let n = 0; n < 12 * 60; n++) {
        stepPeds([corps], [], 1 / 60);
        // une voiture au pas, l'accélérateur tenu, vient sur le corps couché
        if (n > 60 && n < 200) { s.vx = dx / d * 1.4; s.vy = dy / d * 1.4; s.x += s.vx / 60; s.y += s.vy / 60; voituresSurCorps(corps, [s], undefined, 1 / 60, () => { touches++; }); }
        expect(jeu(p, corps.st.x, corps.st.y)).toBeGreaterThan(WALKER_R - 0.06);
      }
      expect(corps.down).toBe(0);
    }
    expect(touches).toBeGreaterThan(0);
  });
  it('les repères de boîte sont l’inverse l’un de l’autre', () => {
    for (const p of pavs) { const u = boxU(p, p.x + 1, p.y + 2), v = boxV(p, p.x + 1, p.y + 2); expect(turnX(p, u, v)).toBeCloseTo(1, 9); expect(turnY(p, u, v)).toBeCloseTo(2, 9); }
  });
});

// Terrain libre de la place
const X = 40, Y = 40;
const flanc = (s: CarState, x: number, y: number) => { const t = Math.max(-ecartV(s), Math.min(ecartV(s), x - s.x)); return Math.hypot(x - s.x - t, y - s.y) - (rayonV(s) - 0.05 + WALKER_R); };

describe('B34 : au ballon, sous 1,2 m, ni voiture ni personne ne se traverse', () => {
  const vole = (cars: CarState[], autres: [number, number][], x: number, y: number) => {
    const p = makeBody(makeWalker(x, y, 0)); p.fly.ph = FLY_DOWN; p.fly.alt = 2.5;
    p.zone = 0;
    const q = autres.map(([a, b]) => { const o = makeBody(makeWalker(a, b, 0)); o.wait = 1e9; return o; });
    const tous = [p, ...q];
    let saut = 0;
    for (let n = 0; n < 4 * 60 && p.fly.ph !== 0; n++) {
      const px = p.st.x, py = p.st.y;
      // l'autre reste immobile : on ne fait avancer que le corps en vol
      q.forEach((o, i) => { o.st.x = autres[i][0]; o.st.y = autres[i][1]; });
      stepPeds(tous, [], 1 / 60, undefined, undefined, undefined, cars);
      saut = Math.max(saut, Math.hypot(p.st.x - px, p.st.y - py));
    }
    return { p, saut };
  };
  it('au-dessus d’une voiture : il glisse à côté avant de se poser, sans saut', () => {
    // au flanc, pile au milieu, et près d'un bout
    for (const [dx, dy] of [[0, 0.4], [0, 0], [1.3, 0]]) {
      const s = makeCar(X, Y, 0), { p, saut } = vole([s], [], X + dx, Y + dy);
      expect(p.fly.ph).toBe(0);
      expect(flanc(s, p.st.x, p.st.y)).toBeGreaterThan(-0.05);
      expect(saut).toBeLessThan(0.12);
    }
  });
  it('au-dessus d’une personne : il se pose à côté, sans saut', () => {
    // témoin : seul, il se pose en ce point ; la personne est mise juste là
    const seul = vole([], [], X, Y).p.st, x = seul.x + 0.1, y = seul.y;
    const { p, saut } = vole([], [[x, y]], X, Y);
    expect(Math.hypot(p.st.x - x, p.st.y - y)).toBeGreaterThan(BAL_BODY - 0.05);
    expect(saut).toBeLessThan(0.12);
  });
});

describe('B141 : les débris ne passent ni les murs minces, ni les voitures, ni les personnes', () => {
  const mur = STATICS.find(s => s.tag === 'balustrade' && s.kind === 'box' && s.hw < s.hh && s.hh > 6) as BoxShape;
  const jets = (x: number, y: number, nx: number, corps?: [number, number, number]) => {
    let g = 7;
    const hasard = vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647);
    const d = buildDebris(new THREE.Scene());
    if (corps) d.obstacles(ajoute => ajoute(...corps));
    for (let k = 0; k < 2; k++) d.jet(x, y, nx, 0, nx * 12, 0, 30, 3, [0xff0000, 0x00ff00], 1000 + k);
    hasard.mockRestore();
    return d.stats(1001).repos;
  };
  it('jet de près contre une balustrade : tous les débris restent de ce côté', () => {
    const r = jets(mur.x - mur.hw - 0.8, mur.y, 1);
    expect(r.length).toBeGreaterThan(150);
    expect(r.filter(([x, y]) => x > mur.x - mur.hw && Math.abs(y - mur.y) < mur.hh).length).toBe(0);
  });
  it('point de choc pris dans le mur : les débris ressortent du côté le plus proche', () => {
    const r = jets(mur.x - mur.hw + 0.1, mur.y, 1);
    expect(r.filter(([x, y]) => x > mur.x - mur.hw && Math.abs(y - mur.y) < mur.hh).length).toBe(0);
  });
  it('une personne ou une voiture à 1,5 m : rien derrière elle ; témoin sans elle : des débris y vont', () => {
    const derriere = (r: [number, number, number][]) => r.filter(([x, y]) => Math.hypot(x - X, y - Y) > 2.8 && Math.abs(Math.atan2(y - Y, x - X) - Math.PI / 4) < 0.1).length;
    expect(derriere(jets(X, Y, 1))).toBeGreaterThan(3);
    expect(derriere(jets(X, Y, 1, [X + 1.2, Y + 1.2, 0.7]))).toBe(0);
  });
  it('la roue d’une épave (T126) s’arrête devant une personne et devant le mur ; témoins : elle va plus loin', () => {
    // sans jet avant elle : la roue relève elle-même ce qui l'entoure, elle ne garde pas le décor du choc d'avant
    const roue = (x: number, y: number, nx: number, corps?: [number, number, number]) => {
      const hasard = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      const d = buildDebris(new THREE.Scene());
      if (corps) d.obstacles(ajoute => ajoute(...corps));
      expect(d.roue(x, y, nx, 0, 0, 0, 0.33, 1000)).toBe(true);
      hasard.mockRestore();
      return d.stats(1000).repos[0];
    };
    expect(roue(X, Y, 1)[0]).toBeGreaterThan(X + 5);
    const devant = roue(X, Y, 1, [X + 3, Y, 0.36]);
    expect(devant[0]).toBeLessThan(X + 3 - 0.36); expect(devant[0]).toBeGreaterThan(X + 1);
    const pied = roue(mur.x - mur.hw - 2, mur.y, 1);
    expect(pied[0]).toBeLessThan(mur.x - mur.hw);
  });
});

describe('B141 : une personne ou une voiture qui passe écarte les débris posés', () => {
  const mur = STATICS.find(s => s.tag === 'balustrade' && s.kind === 'box' && s.hw < s.hh && s.hh > 6) as BoxShape;
  /** Un jet de débris en (x, y), laissé se poser ; `t` : 8 s après. */
  function pose(x: number, y: number) {
    let g = 7;
    const hasard = vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647);
    const scene = new THREE.Scene(), d = buildDebris(scene);
    d.update(1000); d.jet(x, y, 1, 0, 0, 0, 30, 3, [0xff0000, 0x00ff00], 1000); d.roue(x, y, 0, 1, 0, 0, 0.33, 1000);
    hasard.mockRestore();
    d.update(9000);
    return { d, scene, t: 9000 };
  }
  const dans = (r: [number, number, number][], x: number, y: number, rayon: number) => r.filter(([a, b]) => Math.hypot(a - x, b - y) < rayon).length;
  const passe = (d: ReturnType<typeof buildDebris>, t: number, x: number, y: number, vx: number, vy: number, e = 0, r = 0.45, n = 60) => {
    for (let k = 0; k < n; k++) { d.nouveauPas(t + k * 16); d.pousse(x, y, Math.atan2(vy, vx), e, r, vx, vy, t + k * 16); }
  };
  /** Le plus gros tas : un point de repos, le plus entouré. */
  const tas = (r: [number, number, number][]) => r.reduce((m, p) => (dans(r, p[0], p[1], 0.45) > dans(r, m[0], m[1], 0.45) ? p : m));

  it('à pied et en voiture : plus aucun débris sous celui qui passe ; témoins : immobile ou loin, ils restent', () => {
    for (const [e, r, v] of [[0, 0.45, 3], [1.3, 1, 8]]) {
      const { d, t } = pose(X, Y), avant = d.stats(t).repos, [x, y] = tas(avant);
      expect(dans(avant, x, y, r)).toBeGreaterThan(3);
      passe(d, t, x + 30, y, v, 0, e, r);
      expect(d.stats(t).repos).toEqual(avant);
      passe(d, t, x, y, v, 0, e, r);
      const apres = d.stats(t).repos;
      expect(apres.length).toBe(avant.length);
      expect(dans(apres, x, y, r)).toBe(0);
      // ils se reposent : un second passage au même endroit ne change plus rien
      passe(d, t + 3000, x, y, v, 0, e, r);
      expect(d.stats(t).repos).toEqual(apres);
    }
  });
  it('au plus huit débris par pas', () => {
    const { d, t } = pose(X, Y), avant = d.stats(t).repos, [x, y] = tas(avant);
    passe(d, t, x, y, 3, 0, 3, 3, 1);
    const bouges = d.stats(t).repos.filter((p, i) => p[0] !== avant[i][0] || p[1] !== avant[i][1]).length;
    expect(bouges).toBeGreaterThan(0); expect(bouges).toBeLessThanOrEqual(8);
  });
  it('contre une balustrade : aucun débris poussé ne la traverse ; témoin sans elle : ils vont plus loin', () => {
    const bord = mur.x - mur.hw, au = (m: number) => {
      const { d, t } = pose(m - 0.5, mur.y);
      // on marche vers le mur, en balayant le tas
      for (let k = 0; k <= 40; k++) for (let j = -6; j <= 6; j++) passe(d, t + k * 100, m - 3 + k * 0.07, mur.y + j * 0.3, 3, 0, 0, 0.45, 1);
      return d.stats(t + 5000).repos.filter(([, y]) => Math.abs(y - mur.y) < 2.5);
    };
    const pres = au(bord);
    expect(pres.length).toBeGreaterThan(50);
    expect(pres.filter(([x]) => x > bord).length).toBe(0);
    expect(au(X).filter(([x]) => x > X + 0.3).length).toBeGreaterThan(5);
  });
  it('dix débris coincés contre un mur ne privent pas les autres : tous les libres finissent écartés', () => {
    // dix débris couverts ne peuvent aller nulle part : une cage de corps autour de chacun
    const { d, t } = pose(X, Y), avant = d.stats(t).repos, [x, y] = tas(avant);
    const couverts = avant.filter(([a, b]) => Math.hypot(a - x, b - y) < 2.9);
    const coinces = couverts.slice(0, 10), pris = (p: [number, number, number]) => coinces.some(c => c[0] === p[0] && c[1] === p[1]);
    d.obstacles(ajoute => { for (const [a, b] of coinces) for (let k = 0; k < 12; k++) ajoute(a + 0.2 * Math.cos(k * Math.PI / 6), b + 0.2 * Math.sin(k * Math.PI / 6), 0.09); });
    const libres = couverts.filter(p => !pris(p) && coinces.every(c => Math.hypot(p[0] - c[0], p[1] - c[1]) > 0.32));
    expect(coinces.length).toBe(10); expect(libres.length).toBeGreaterThan(2);
    passe(d, t, x, y, 3, 0, 0, 3, 200);
    const reste = d.stats(t).repos;
    expect(coinces.filter(p => reste.some(q => q[0] === p[0] && q[1] === p[1])).length).toBeGreaterThanOrEqual(8);
    // (ancien parcours : 18 sur 18 restaient ; quelques-uns ont une cage en travers de leur chemin)
    const restes = libres.filter(p => reste.some(q => q[0] === p[0] && q[1] === p[1])).length;
    expect(restes).toBeLessThan(libres.length / 3);
  });
  it('poussé, un débris disparaît à son heure, pas plus tard', () => {
    const { d, t } = pose(X, Y), temoin = pose(X, Y).d; let fin = t; while (temoin.stats(fin).repos.length && fin < 1e6) fin += 250;
    expect(fin).toBeLessThan(1e6); const [x, y] = tas(d.stats(fin - 2000).repos); passe(d, fin - 2000, x, y, 3, 0, 0, 3);
    expect(d.stats(fin - 500).repos.length).toBe(temoin.stats(fin - 500).repos.length); expect(d.stats(fin).repos.length).toBe(0);
  });
  it('au bord d’un trottoir : poussé vers la chaussée, un débris ne franchit pas la marche ; il va ailleurs ou reste', () => {
    // un bord franc : même sol sur 1 m d'un côté, un autre de l'autre côté, rien de fixe autour
    let bx = 0, by = 0; for (let y = -100; y < 100 && !bx; y += 3) for (let x = -90; x < 90 && !bx; x += 0.25) {
      if (Math.abs(groundSmooth(x - 0.7, y) - groundSmooth(x + 0.7, y)) > 0.08 && [-3, -1.5].every(k => groundSmooth(x + k, y) === groundSmooth(x - 0.7, y)) && STATICS.every(o => staticGap(o, x, y) > 5)) { bx = x; by = y; }
    }
    expect(bx).not.toBe(0);
    const { d, t } = pose(bx - 0.9, by), avant = d.stats(t).repos; let bouges = 0;
    for (let k = 0; k <= 30; k++) for (let j = -8; j <= 8; j++) passe(d, t + k * 100, bx - 3 + k * 0.15, by + j * 0.3, 3, 0, 0, 0.45, 1);
    d.stats(t + 5000).repos.forEach(([x, y], i) => { const [x0, y0] = avant[i]; if (x === x0 && y === y0) return; bouges++; expect(Math.abs(groundSmooth(x, y) - groundSmooth(x0, y0)), `débris ${i}`).toBeLessThan(0.05); });
    expect(bouges).toBeGreaterThan(10);
  });
  it('voiture qui pivote sur place (vitesse nulle) : elle écarte aussi, sans rien perdre en route', () => {
    const { d, t } = pose(X, Y), avant = d.stats(t).repos, [x, y] = tas(avant);
    for (let k = 0; k < 90; k++) { d.nouveauPas(t + k * 16); d.pousse(x, y, k * 0.07, 1.3, 1, 0, 0, t + k * 16); }
    const apres = d.stats(t).repos;
    expect(apres.every(p => Number.isFinite(p[0] + p[1]))).toBe(true); expect(dans(avant, x, y, 1)).toBeGreaterThan(3); expect(dans(apres, x, y, 1)).toBe(0);
  });
  it('sans à-coup : poussé, un débris repart de sa place et de son orientation de repos (formules du shader)', () => {
    const { d, scene, t } = pose(X, Y);
    const rx = (a: number) => new THREE.Matrix4().makeRotationX(a), ry = (a: number) => new THREE.Matrix4().makeRotationY(a), rz = (a: number) => new THREE.Matrix4().makeRotationZ(a);
    const lire = (nom: string) => { const g = (scene.getObjectByName(nom) as THREE.Mesh).geometry; return { d: (g.getAttribute('aPos') as THREE.InterleavedBufferAttribute).data.array as Float32Array, copies: nom === 'debris-eclats' ? 3 : 1 }; };
    let essayes = 0;
    for (const nom of ['debris-eclats', 'debris-pieces']) {
      const { d: a, copies } = lire(nom), avant = a.slice();
      const repos = d.stats(t).repos;
      for (const [x, y] of repos) { d.nouveauPas(t); d.pousse(x, y, 0, 0, 0.3, 3, 1, t); }
      for (let o = 0; o < a.length; o += 17 * copies) {
        const mode = a[o + 11]; if (mode < 3 || avant[o + 11] >= 3) continue;
        const gr = avant[o + 9], dt = (t - 1000) / 1000 - avant[o + 6];
        // orientation de repos selon le shader, avant et après
        let r0: THREE.Matrix4;
        if (avant[o + 11] === 0) r0 = ry(gr * 40 + 6).multiply(rx(3.14159 * (Math.floor(1.5 + gr * 2.5) + 2)));
        else if (avant[o + 11] === 1) r0 = ry(gr * 40 + 1.5 * (1 - Math.exp(-1.6 * avant[o + 13])) / 1.6);
        else {
          const s = Math.hypot(avant[o + 3], avant[o + 5]) * (1 - Math.exp(-0.55 * dt)) / 0.55, cb = Math.abs((gr - 0.5) * 0.16) < 0.01 ? 0.01 : (gr - 0.5) * 0.16;
          r0 = ry(-Math.atan2(avant[o + 5], avant[o + 3]) - cb * s).multiply(rx(-Math.PI / 2)).multiply(rz(-s / (0.2 * avant[o + 8])));
        }
        const r1 = mode === 5 ? ry(a[o + 4]).multiply(rx(-1.5708)).multiply(rz(a[o + 1])) : ry(a[o + 4]).multiply(rx(mode === 4 ? 3.14159 : 0));
        for (let k = 0; k < 16; k++) expect(Math.abs(r0.elements[k] - r1.elements[k]), `${nom} mode ${avant[o + 11]}`).toBeLessThan(2e-3);
        essayes++;
      }
    }
    expect(essayes).toBeGreaterThan(100);
  });
});

describe('B141 : le jeu fait passer tout le monde sur les débris', () => {
  it('à chaque pas : moi, les voitures, la circulation, les autres joueurs et les promeneurs', () => {
    const src = Object.values(import.meta.glob('../src/jeu/explosions.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;
    expect(src).toMatch(/export function stepEpaves\(\): void \{\n  ecarterDebris\(\);/);
    const corps = src.slice(src.indexOf('function ecarterDebris'), src.indexOf('const FUME_DE'));
    // debout en hauteur : rien ; voiture qui pivote : ses bouts comptent ; rien d’alloué par débris poussé
    for (const alt of ['walker.vy, meBody.fly.alt)', 'r.fy)', 'peds[i].fly.alt)', 'c.yawRate)']) expect(corps).toContain(alt);
    expect(src).toMatch(/if \(!enHauteur\(s\) && vx \* vx/); expect(src).toMatch(/if \(alt <= MEME_H && /); expect(src.slice(src.indexOf('debris.obstacles('), src.indexOf('const BOUGE_V'))).not.toMatch(/=> \{[\s\S]*=> /);
    for (const qui of ['walker.x', 'cars[i]', 'ai[i].st', 'remotes[i]', 'pedSt[i]']) expect(corps).toContain(qui);
  });
});
