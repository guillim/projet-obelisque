import { describe, expect, it } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar, type CarInput } from '@shared/car';
import { makeLap, stepLap } from '@shared/lap';
import { boxU, boxV, staticGap, isClosure, WORLD } from '@shared/world';

const DT = 1 / 60;
const inp = (o: Partial<CarInput> = {}): CarInput => ({ steer: 0, throttle: 0, brake: 0, handbrake: false, ...o });

describe('voiture', () => {
  it('accélère en ligne droite jusqu\'à la vitesse max sans la dépasser', () => {
    const s = makeCar(-97, -168, Math.PI / 2);
    let t100 = -1;
    for (let i = 0; i < 60 * 8; i++) { stepCar(s, inp({ throttle: 1 }), DEFAULT_CAR, DT); if (t100 < 0 && s.vf * 3.6 >= 100) t100 = i * DT; }
    expect(s.vf).toBeGreaterThan(DEFAULT_CAR.maxSpeed * 0.85);
    expect(s.vf).toBeLessThanOrEqual(DEFAULT_CAR.maxSpeed + 0.01);
    expect(Math.abs(s.x + 97)).toBeLessThan(0.01);
    expect(t100).toBeGreaterThan(2); expect(t100).toBeLessThan(6);
  });
  it('freine puis recule', () => {
    const s = makeCar(-97, -100, Math.PI / 2); s.vy = 25; s.vf = 25;
    let d = 0; for (let i = 0; i < 600 && s.vf > 0.01; i++) { stepCar(s, inp({ brake: 1 }), DEFAULT_CAR, DT); d = s.y + 100; }
    expect(d).toBeGreaterThan(8); expect(d).toBeLessThan(25);
    for (let i = 0; i < 240; i++) stepCar(s, inp({ brake: 1 }), DEFAULT_CAR, DT);
    expect(s.vf).toBeLessThan(-3); expect(s.vf).toBeGreaterThanOrEqual(-DEFAULT_CAR.maxReverse - 0.01);
  });
  it('tourne à gauche avec un braquage positif', () => {
    const s = makeCar(-60, -140, 0); s.vx = 12;
    for (let i = 0; i < 60; i++) stepCar(s, inp({ steer: 1, throttle: 0.5 }), DEFAULT_CAR, DT);
    expect(s.h).toBeGreaterThan(0.5); expect(s.y).toBeGreaterThan(-140);
  });
  it('dérape davantage au frein à main', () => {
    // T39 : départ sur la chaussée ouest dégagée (l'ancien, sur le trottoir sud, butait sur une voiture garée le long de la bordure)
    const run = (handbrake: boolean) => { const s = makeCar(-38, -70, Math.PI / 2); s.vy = 24; let m = 0;
      for (let i = 0; i < 90; i++) { stepCar(s, inp({ steer: 1, handbrake }), DEFAULT_CAR, DT); m = Math.max(m, Math.abs(s.slip)); } return m; };
    expect(run(true)).toBeGreaterThan(run(false) * 1.8);
  });
  it('ne traverse ni l\'obélisque ni les limites, et reste finie', () => {
    const s = makeCar(50, 0, Math.PI);
    for (let i = 0; i < 600; i++) { stepCar(s, inp({ throttle: 1 }), DEFAULT_CAR, DT); expect(Math.hypot(s.x, s.y)).toBeGreaterThan(3.9); }
    const b = makeCar(60, -140, 0);
    for (let i = 0; i < 900; i++) stepCar(b, inp({ throttle: 1, steer: 0.1 }), DEFAULT_CAR, DT);
    expect(Math.abs(b.x)).toBeLessThanOrEqual(WORLD.halfW); expect(Math.abs(b.y)).toBeLessThanOrEqual(WORLD.halfH);
    expect(Number.isFinite(b.x + b.y + b.h + b.vx + b.vy)).toBe(true);
  });
  it('est déterministe', () => {
    const run = () => { const s = makeCar(38, -40, 1.57); for (let i = 0; i < 1000; i++) stepCar(s, inp({ throttle: 1, steer: Math.sin(i / 37), handbrake: i % 200 > 170 }), DEFAULT_CAR, DT); return JSON.stringify(s); };
    expect(run()).toBe(run());
  });
});

describe('tour chronométré', () => {
  it('compte un tour complet et ignore un aller-retour sur la ligne', () => {
    const l = makeLap(); const R = 40; let px = R, py = -1;
    const go = (a: number) => { const x = R * Math.cos(a), y = R * Math.sin(a); stepLap(l, px, py, x, y, DT); px = x; py = y; };
    for (let a = -0.02; a < 0.1; a += 0.01) go(a);
    expect(l.running).toBe(true);
    for (let a = 0.1; a > -0.1; a -= 0.01) go(a);
    for (let a = -0.1; a < 0.1; a += 0.01) go(a);
    expect(l.best).toBeNull();
    for (let a = 0.1; a < Math.PI * 2 + 0.1; a += 0.01) go(a);
    expect(l.best).not.toBeNull(); expect(l.best!).toBeGreaterThan(5);
  });
});

import { collideCars } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';

describe('à pied', () => {
  it('atteint sa vitesse de course et s\'arrête net', () => {
    const w = makeWalker(60, 0, 0);
    for (let i = 0; i < 60; i++) stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT);
    expect(Math.hypot(w.vx, w.vy)).toBeCloseTo(DEFAULT_WALKER.speed, 1);
    for (let i = 0; i < 30; i++) stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT);
    expect(Math.hypot(w.vx, w.vy)).toBeLessThan(0.01);
  });
  it('ne traverse ni la fontaine, ni l\'obélisque, ni une voiture', () => {
    const [fx, fy, fr] = OSM_FOUNTAINS[0], w = makeWalker(fx, 30, Math.PI / 2);
    for (let i = 0; i < 600; i++) { stepWalker(w, 0, 1, DEFAULT_WALKER, [], DT); expect(Math.hypot(w.x - fx, w.y - fy)).toBeGreaterThan(fr); }
    expect(w.y).toBeGreaterThan(50);
    const o = makeWalker(20, 0.3, Math.PI);
    for (let i = 0; i < 600; i++) { stepWalker(o, -1, 0, DEFAULT_WALKER, [], DT); expect(Math.max(Math.abs(o.x), Math.abs(o.y))).toBeGreaterThan(4.2); }
    const car = makeCar(70, 0, Math.PI / 2), p = makeWalker(60, 0, 0);
    for (let i = 0; i < 300; i++) { stepWalker(p, 1, 0, DEFAULT_WALKER, [car], DT); expect(Math.hypot(p.x - 70, p.y)).toBeGreaterThan(1.2); }
  });
});

describe('chocs entre voitures', () => {
  it('sépare les voitures et transmet de l\'élan', () => {
    const a = makeCar(-30, -140, 0), b = makeCar(-10, -140, 0); a.vx = 20;
    for (let i = 0; i < 120; i++) { stepCar(a, inp({ throttle: 1 }), DEFAULT_CAR, DT); stepCar(b, inp({ handbrake: true }), DEFAULT_CAR, DT); collideCars(a, b, DEFAULT_CAR); }
    expect(b.x).toBeGreaterThan(-9); expect(b.x - a.x).toBeGreaterThan(4.4);
  });
});

import { makeTraffic, restoreAi, stepTraffic } from '@shared/traffic';
import { abscisseApres } from '@shared/world';
import { laneLength, LANES, surfaceSansSorties, surfaceAt, PED_ZONES, laneDist, ISLAND, BLOCKS, START_LINE } from '@shared/world';
import { OSM_FOUNTAINS, OSM_PAVILIONS } from '@shared/map-data';
import { CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';

describe('circulation', () => {
  it('roule sans se rentrer dedans et reste sur la chaussée', () => {
    const cars = makeTraffic(12); let moving = 0;
    expect(new Set(cars.map(c => c.lane)).size).toBe(LANES.length);
    for (let i = 0; i < 60 * 60; i++) {
      stepTraffic(cars, [], DT);
      // Jamais en contact (deux files côte à côte : 3 m d'axe à axe) ; sur une même boucle, jamais à moins de 4,6 m à la file
      if (i % 30 === 0) for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
        expect(Math.hypot(cars[a].st.x - cars[b].st.x, cars[a].st.y - cars[b].st.y)).toBeGreaterThan(2.4);
        if (cars[a].lane === cars[b].lane) { const L = laneLength(LANES[cars[a].lane]), d = ((cars[a].s - cars[b].s) % L + L) % L; expect(Math.min(d, L - d)).toBeGreaterThan(4.6); }
      }
    }
    for (const c of cars) {
      if (c.v > 5) moving++;
      if (inWorld(c.st.x, c.st.y)) expect(surfaceAt(c.st.x, c.st.y)).toBe('road');
      // hors de l'aire de jeu, elles sont sur les rues de passage (trafic.test.ts)
      if (inWorld(c.st.x, c.st.y)) expect(c.st.x).toBeLessThan(20);
    }
    expect(moving).toBeGreaterThan(6);   // les autres ralentissent dans un virage
  });
  it('s\'arrête devant un obstacle puis repart', () => {
    const cars = makeTraffic(2).filter(c => c.lane === 0), c = cars[0];
    restoreAi(cars, 0, abscisseApres(0, 50));   // en ligne droite, rue Royale
    for (let i = 0; i < 120; i++) stepTraffic(cars, [], DT);
    const ob = { x: c.st.x + Math.cos(c.st.h) * 18, y: c.st.y + Math.sin(c.st.h) * 18 };
    for (let i = 0; i < 300; i++) stepTraffic(cars, [ob], DT);
    expect(c.v).toBeLessThan(0.2); expect(Math.hypot(ob.x - c.st.x, ob.y - c.st.y)).toBeGreaterThan(5);
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT);
    expect(c.v).toBeGreaterThan(3); expect(laneLength(LANES[0])).toBeGreaterThan(300);
  });
});

describe('plan de circulation réel (T15)', () => {
  it('les voies automatiques ne passent jamais sur la demi-place piétonne ni hors de la chaussée, et ne se croisent pas', () => {
    const bad: string[] = [];
    LANES.forEach((l, k) => {
      for (let i = 0; i < l.n; i++) {
        const nx = -Math.sin(l.h[i]), ny = Math.cos(l.h[i]);
        for (const d of [-1.1, 0, 1.1]) {   // axe et flancs d'une voiture (1,9 m de large, plus une marge)
          const x = l.x[i] + nx * d, y = l.y[i] + ny * d, s = surfaceAt(x, y);
          if (s === 'plaza' || (Math.abs(y) < WORLD.halfH && s !== 'road')) bad.push(`voie ${k} sur ${s} (${x.toFixed(1)}, ${y.toFixed(1)})`);
        }
      }
      for (let i = 0; i < l.n; i += 2) for (let j = k + 1; j < LANES.length; j++) {
        const d = laneDist(LANES[j], l.x[i], l.y[i]); if (d < 2.6) bad.push(`voies ${k} et ${j} à ${d.toFixed(1)} m (${l.x[i].toFixed(1)}, ${l.y[i].toFixed(1)})`);
      }
    });
    expect(bad).toEqual([]);
    // La demi-place est bien piétonne et couvre la moitié est, du sud au nord
    for (const [x, y] of [[40, 0], [30, -110], [95, 120], [60, -136], [25, 90]]) expect(surfaceAt(x, y)).toBe('plaza');
    // (au nord du carrefour Saint-Honoré, les voies tournent dans la rue transversale, T194)
    for (const l of LANES) for (let i = 0; i < l.n; i++) if (l.y[i] < 340) expect(l.x[i]).toBeLessThan(15);
  });
  it('les voitures automatiques ralentissent dans les virages serrés', () => {
    const l = LANES[0]; let slow = 0, fast = 0;
    for (let i = 0; i < l.n; i++) { if (l.vmax[i] < 6) slow++; if (l.vmax[i] > 10) fast++; }
    expect(slow).toBeGreaterThan(20); expect(fast).toBeGreaterThan(l.n / 3);
  });
});

import { makePeds, stepPeds } from '@shared/peds';
describe('promeneurs', () => {
  it('marchent, restent hors de la chaussée et s\'écartent d\'un joueur', () => {
    const peds = makePeds(36); let moved = 0; const x0 = peds.map(p => p.st.x);
    for (let i = 0; i < 60 * 40; i++) stepPeds(peds, [], DT);
    peds.forEach((p, i) => { if (Math.abs(p.st.x - x0[i]) > 1) moved++;
      expect(surfaceAt(p.st.x, p.st.y)).not.toBe('road'); expect(Number.isFinite(p.st.x + p.st.y)).toBe(true); });
    expect(moved).toBeGreaterThan(20);
    const p = peds[0], me = { x: p.st.x + 0.6, y: p.st.y, fast: false }, d0 = Math.hypot(p.st.x - me.x, p.st.y - me.y);
    for (let i = 0; i < 60; i++) stepPeds(peds, [me], DT);
    expect(Math.hypot(p.st.x - me.x, p.st.y - me.y)).toBeGreaterThan(d0);
  });
});

import { carVsCircle } from '@shared/car';
import { knockPed, stepKnocked, makeBody } from '@shared/peds';
import { groundSmooth, groundAt as gAt } from '@shared/world';
import { STATICS, makeProps, EDGE_LAMPS, SCENERY_LAMPS, inWorld, METRO, MORRIS_COLS, SHELTERS, BUS_POLE_LIST, BINS, RACKS, CAMERAS, PLAZA, pushFromProps } from '@shared/world';
import { PARIS_BORNES } from '@shared/furniture-data';
import { OSM_LAMPS } from '@shared/map-data';
describe('chocs', () => {
  it('un promeneur percuté est projeté, retombe, reste au sol puis se relève', () => {
    const p = makeBody(makeWalker(-40, -140, 0)); knockPed(p, 15, 0);
    let maxZ = 0, t = 0; while (stepKnocked(p, DT) && t < 20) { maxZ = Math.max(maxZ, p.z); t += DT; }
    expect(maxZ).toBeGreaterThan(0.8); expect(maxZ).toBeLessThan(3); expect(p.st.x + 40).toBeGreaterThan(6); expect(p.st.x + 40).toBeLessThan(40);
    expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(9); expect(p.z).toBe(0); expect(p.tilt).toBeCloseTo(Math.PI / 2);
  });
  it('tout le mobilier visible a un volume de collision', () => {
    expect(STATICS.filter(s => s.tag === 'edgelamp').length).toBe(EDGE_LAMPS.length);
    for (const [tag, list, min] of [['metro', METRO, 3], ['morris', MORRIS_COLS, 2], ['shelter', SHELTERS, 1], ['buspole', BUS_POLE_LIST, 3], ['bin', BINS, 3], ['rack', RACKS, 2], ['camera', CAMERAS, 3]] as const) {
      expect(STATICS.filter(s => s.tag === tag).length).toBe(list.length); expect(list.length).toBeGreaterThanOrEqual(min); }
    expect(STATICS.some(s => s.tag === 'bench' || s.tag === 'kiosk')).toBe(false);   // bancs et kiosques inventés retirés (T16 D-3)
    // index de mobilier partagé par le réseau : le serveur accepte les index 0..400
    expect(makeProps().length).toBeGreaterThan(200); expect(makeProps().length).toBeLessThan(400);
  });
  it('hauteur de rendu lissée : on monte une bordure sur une rampe, sans marche de 10 cm', () => {
    let prev = groundSmooth(25, 20), maxStep = 0;
    for (let x = 25; x > 5; x -= 0.05) { const g = groundSmooth(x, 20); maxStep = Math.max(maxStep, Math.abs(g - prev)); prev = g; }
    expect(gAt(25, 20)).toBe(0); expect(gAt(5, 20)).toBeGreaterThan(0.09); expect(groundSmooth(5, 20)).toBeCloseTo(gAt(5, 20)); expect(maxStep).toBeLessThan(0.03);
  });
  it('une colonne Morris arrête une voiture ; un potelet et une borne arrêtent une voiture lente ; un piéton contourne une borne', () => {
    const { x: kx, y: ky } = MORRIS_COLS[0], c = makeCar(kx - 12, ky, 0);
    for (let i = 0; i < 400; i++) stepCar(c, inp({ throttle: 1 }), DEFAULT_CAR, DT);
    expect(c.x).toBeLessThan(kx - 0.68);
    const props = makeProps(), b = props.find(p => p.kind === 2)!, w = { x: b.x + 0.05, y: b.y };
    pushFromProps(props, w, 0.42); expect(Math.hypot(w.x - b.x, w.y - b.y)).toBeGreaterThan(0.51);
    const s2 = makeCar(b.x + 6, b.y, Math.PI); s2.vx = -3;
    for (let i = 0; i < 240; i++) { stepCar(s2, inp({ throttle: 0.15 }), DEFAULT_CAR, DT); carVsCircle(s2, DEFAULT_CAR, b.x, b.y, b.r, true); }
    expect(s2.x).toBeGreaterThan(b.x + 1.0);
    const q = makeProps()[0], s = makeCar(q.x + 6, q.y, Math.PI); s.vx = -3;
    for (let i = 0; i < 240; i++) { stepCar(s, inp({ throttle: 0.15 }), DEFAULT_CAR, DT); carVsCircle(s, DEFAULT_CAR, q.x, q.y, q.r, true); }
    expect(s.x).toBeGreaterThan(q.x + 1.0);
  });
});

describe('carte réelle (OpenStreetMap)', () => {
  const clear = (x: number, y: number, m: number) => STATICS.every(s => s.kind === 'circle' ? staticGap(s, x, y) > m : Math.abs(boxU(s, x, y)) > s.hw + m || Math.abs(boxV(s, x, y)) > s.hh + m);
  it('a les dimensions relevées : terre-plein, fontaines, pavillons, huit anciens fossés', () => {
    expect(ISLAND.hw * 2).toBeGreaterThan(29); expect(ISLAND.hw * 2).toBeLessThan(32); expect(ISLAND.hh * 2).toBeGreaterThan(155); expect(ISLAND.hh * 2).toBeLessThan(160);
    expect(OSM_FOUNTAINS[0][1] - OSM_FOUNTAINS[1][1]).toBeGreaterThan(125); expect(OSM_FOUNTAINS[0][1] - OSM_FOUNTAINS[1][1]).toBeLessThan(130);
    expect(OSM_PAVILIONS.length).toBe(8); expect(BLOCKS.length).toBe(8);
    expect(surfaceAt(0, 40)).toBe('island'); expect(surfaceAt(70, 50)).toBe('block'); expect(surfaceAt(38, 0)).toBe('plaza'); expect(surfaceAt(-38, 0)).toBe('road'); expect(surfaceAt(-60, 168)).toBe('walk'); expect(surfaceAt(0, 168)).toBe('road');
  });
  it('voitures garées, points d\'apparition et pièces : hors des files, hors des obstacles, dans les limites', () => {
    for (const [x, y] of CAR_SPAWNS) { expect(['road', 'plaza']).toContain(surfaceAt(x, y)); expect(clear(x, y, 1.5)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(4.5); }
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(clear(x, y, 0.6)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(3); }
    expect(COINS.length).toBe(14);
    for (const [x, y] of COINS) { expect(clear(x, y, 1.2)).toBe(true); expect(Math.abs(x)).toBeLessThan(WORLD.halfW - 2); expect(Math.abs(y)).toBeLessThan(WORLD.halfH - 2); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(2.5); }
  });
  // T501 : les bouts des trottoirs de l'est touchent la chaussée des sorties ; les zones restent celles d'avant pour que chaque promeneur garde ses buts
  it('zones de promenade hors chaussée ; mobilier fixe et feux hors des files ; ligne de départ sur la chaussée', () => {
    for (const [x0, x1, y0, y1] of PED_ZONES) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]) expect(surfaceSansSorties(x, y)).not.toBe('road');
    // sauf l'îlot et les lisses des barrières levantes de la rue Royale (T33a), posés entre et sur les files par construction (ouvertures.test.ts)
    const sig = makeProps().filter(p => p.kind === 1); expect(sig.length).toBeGreaterThanOrEqual(6);
    for (const s of STATICS) if (s.tag !== 'ouv-ilot' && s.tag !== 'ouv-lisse') for (const l of LANES) expect(laneDist(l, s.x, s.y)).toBeGreaterThan(s.kind === 'circle' ? s.r + 1.6 : s.tag === 'ouv-separateur' ? 1.5 : 2);
    for (const p of sig) for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(3);
    for (let x = START_LINE.x0 + 1; x < START_LINE.x1 - 1; x += 2) expect(['road', 'plaza']).toContain(surfaceAt(x, 0));
  });
  // Les trois tests suivants empêchent le retour des défauts relevés à la relecture de T6 : mobilier posé sur la chaussée,
  // volumes de collision hors de l'aire de jeu, potelets hors du terre-plein peint, interstice derrière les bancs.
  const ring = (x: number, y: number, r: number): [number, number][] => [[x, y], [x + r, y], [x - r, y], [x, y + r], [x, y - r]];
  it('aucun mobilier solide (candélabres, colonnes, feux, potelets, bancs, kiosques, balustrades) sur la chaussée ni hors de l\'aire de jeu', () => {
    const bad: string[] = [];
    const check = (tag: string, pts: [number, number][], x: number, y: number, ex: number, ey: number) => {
      if (Math.abs(x) + ex > WORLD.halfW || Math.abs(y) + ey > WORLD.halfH) bad.push(`${tag} hors limites (${x}, ${y})`);
      else if (pts.some(([px, py]) => surfaceAt(px, py) === 'road')) bad.push(`${tag} sur la chaussée (${x}, ${y})`);
    };
    for (const s of STATICS) {
      if (s.tag === 'garee') continue;   // voitures garées (T39) : sur la chaussée par construction, contre une bordure et hors des files (densite.test.ts)
      if (isClosure(s.tag)) continue;   // fermetures des ouvertures (T33a) : en travers de la chaussée par construction, vérifiées dans ouvertures.test.ts
      if (s.tag === 'borne-grille') continue;   // T280 : bornes en travers du portail des Tuileries, sur le seuil pavé
      // Candélabre : c'est le pied du fût (10 cm) qui doit être sur le trottoir ; le reste : toute l'emprise.
      if (s.kind === 'circle') check(s.tag, ring(s.x, s.y, s.tag === 'edgelamp' ? 0.1 : s.r), s.x, s.y, s.r, s.r);
      else check(s.tag, [[s.x, s.y], [s.x - s.hw, s.y - s.hh], [s.x + s.hw, s.y - s.hh], [s.x - s.hw, s.y + s.hh], [s.x + s.hw, s.y + s.hh]], s.x, s.y, s.hw, s.hh);
    }
    for (const p of makeProps()) check(['potelet', 'feu', 'borne', 'borne haute', 'barrière Vauban'][p.kind], [-1, 0, 1].flatMap(t => ring(p.x + Math.cos(p.h) * p.l * t, p.y + Math.sin(p.h) * p.l * t, p.r)), p.x, p.y, p.r + p.l, p.r + p.l);
    expect(bad).toEqual([]);
    for (const [x, y] of EDGE_LAMPS) expect(surfaceAt(x, y)).not.toBe('road');
    expect(EDGE_LAMPS.length).toBeGreaterThan(170);
  });
  it('potelets blancs au bord de la demi-place côté chaussée ; bornes réelles ; feux sur une bordure, loin des voitures garées', () => {
    const props = makeProps(), post = props.filter(p => p.kind === 0), bor = props.filter(p => p.kind === 2), sig = props.filter(p => p.kind === 1);
    const nearRoad = (x: number, y: number, r: number) => { for (let k = 0; k < 16; k++) if (surfaceAt(x + Math.cos(k * Math.PI / 8) * r, y + Math.sin(k * Math.PI / 8) * r) === 'road') return true; return false; };
    expect(post.length).toBeGreaterThan(40);
    for (const p of post) { expect(surfaceAt(p.x, p.y)).toBe('plaza'); expect(nearRoad(p.x, p.y, 1.5)).toBe(true); }
    expect(post.some(p => p.x < -20)).toBe(true); expect(post.some(p => p.y > 130)).toBe(true);
    // ~165 bornes du plan de voirie (24 de moins depuis que l'accès au looping est dégagé, surAcces) : chacune à moins de 5 cm d'un relevé 
    expect(bor.length).toBeGreaterThan(155);
    for (const p of bor) expect(PARIS_BORNES.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 0.05)).toBe(true);
    expect(PLAZA.length).toBeGreaterThan(10);
    for (const p of sig) {
      for (const [cx, cy] of CAR_SPAWNS) expect(Math.hypot(p.x - cx, p.y - cy)).toBeGreaterThan(4);
      for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(1.5); }
      // Sur une bordure : de la chaussée à moins de 2 m (un feu au milieu d'un trottoir ne sert à rien).
      let near = false; for (let k = 0; k < 16; k++) if (surfaceAt(p.x + Math.cos(k * Math.PI / 8) * 2, p.y + Math.sin(k * Math.PI / 8) * 2) === 'road') near = true;
      expect(near).toBe(true);
    }
    for (const p of props) expect(clear(p.x, p.y, p.r + 0.1)).toBe(true);
  });
  it('candélabres hors de l\'aire de jeu : décor sans collision ; mobilier fixe hors des zones de promenade', () => {
    for (const [x, y] of SCENERY_LAMPS) { expect(Math.abs(x) > WORLD.halfW || Math.abs(y) > WORLD.halfH).toBe(true); expect(STATICS.some(s => Math.hypot(s.x - x, s.y - y) < 0.5)).toBe(false); }
    for (const [x, y] of EDGE_LAMPS) expect(inWorld(x, y, 0.3)).toBe(true);
    expect(EDGE_LAMPS.length + SCENERY_LAMPS.length).toBeLessThanOrEqual(OSM_LAMPS.length);
    // Aucun objet fixe plus large qu'une borne ne déborde sur une zone de promenade (un promeneur y viserait l'intérieur)
    for (const s of STATICS) { if (!['metro', 'morris', 'shelter', 'rack'].includes(s.tag)) continue; const hw = s.kind === 'box' ? s.hw : s.r, hh = s.kind === 'box' ? s.hh : s.r;
      for (const [x0, x1, y0, y1] of PED_ZONES) expect(s.x + hw < x0 || s.x - hw > x1 || s.y + hh < y0 || s.y - hh > y1).toBe(true); }
  });
});

import { countPunch, floorPed, landPunch, pickPunchTarget, punchable, punchStep, PUNCH_CD, PUNCH_IMPACT, PUNCH_PUSH, PUNCH_REACH, PUNCH_STEP, staggerPed, stepStagger } from '@shared/punch';
describe('coup de poing', () => {
  it('ne touche qu\'une cible à portée, devant soi, la plus proche', () => {
    const list = [{ x: 1.6, y: 0 }, { x: 1.2, y: 0.3 }, { x: -1, y: 0 }, { x: 0.3, y: 1.0 }];
    expect(pickPunchTarget(0, 0, 0, list)).toBe(1);                         // 1,24 m devant (la première est à 1,6 m, hors de portée)
    expect(pickPunchTarget(0, 0, Math.PI, list)).toBe(2);                   // derrière moi si je me retourne
    expect(pickPunchTarget(0, 0, Math.PI / 2, list)).toBe(3);               // à 73° de l'axe sinon : hors du cône
    expect(pickPunchTarget(0, 0, -Math.PI / 2, list)).toBe(-1);
    expect(pickPunchTarget(0, 0, 0, list, i => i === 1)).toBe(-1);         // seule cible devant écartée (déjà au sol)
    expect(PUNCH_REACH).toBe(1.4); expect(PUNCH_CD).toBe(0.8);
  });
  it('titube au premier et au deuxième coup, tombe au troisième en moins de 3 s ; la série repart après 3 s', () => {
    const c = { n: 0, t: -1e9 };
    expect([countPunch(c, 10), countPunch(c, 11), countPunch(c, 12.5)]).toEqual([1, 1, 2]);
    expect([countPunch(c, 13.4), countPunch(c, 14.3)]).toEqual([1, 1]);    // après une chute, la série recommence
    expect(countPunch(c, 17.5)).toBe(1);                                    // plus de 3 s après le précédent : premier coup
    expect([countPunch(c, 18), countPunch(c, 21.2)]).toEqual([1, 1]);      // 3,2 s d'écart : la série repart
  });
  it('les 3 s se comptent depuis le premier coup de la série : coups à 0, 2,9 et 5,8 s ne font pas tomber', () => {
    const c = { n: 0, t: -1e9 };
    expect([countPunch(c, 100), countPunch(c, 102.9), countPunch(c, 105.8)]).toEqual([1, 1, 1]);
  });
  it('un attaquant qui ne fait que se tourner fait tomber la cible en trois coups en moins de 3 s (pas vers la cible compris)', () => {
    const a = makeWalker(-40, -140, 0.4), p = makeBody(makeWalker(-39.1, -140, Math.PI)); let t = 0, next = 0, hit = -1, dx = 0, dy = 0, floored = -1;
    expect(PUNCH_PUSH).toBe(1.1);
    while (t < 3 && floored < 0) {
      if (t >= next && p.down === 0) {                                         // appui : cible devant à portée, je me tourne vers elle et fais un pas
        const h = Math.atan2(p.st.y - a.y, p.st.x - a.x); a.h = h;
        expect(pickPunchTarget(a.x, a.y, a.h, [p.st], undefined, PUNCH_REACH + PUNCH_STEP)).toBe(0);
        const g = punchStep(a.x, a.y, p.st.x, p.st.y); a.x = g.x; a.y = g.y; dx = Math.cos(h); dy = Math.sin(h); hit = t + PUNCH_IMPACT; next = t + PUNCH_CD;
      }
      if (hit >= 0 && t >= hit) { hit = -1; if (countPunch(p.pc, t) === 2) { floorPed(p, dx, dy); floored = t; } else staggerPed(p, dx, dy); }
      if (p.down > 0) stepKnocked(p, DT); else if (p.stag > 0) stepStagger(p, [], DT);
      t += DT;
    }
    expect(floored).toBeGreaterThan(0); expect(floored).toBeLessThan(3);
  });
  it('mêmes effets quel que soit le corps : joueur, promeneur', () => {
    const me = makeBody(makeWalker(-40, -140, 0)), ped = makePeds(1)[0]; ped.st.x = -40; ped.st.y = -140; ped.st.h = 0;
    for (const t of [0, 0.8, 1.6]) {
      const a = landPunch(me, 1, 0, t), b = landPunch(ped, 1, 0, t); expect(a).toBe(b);
      for (let n = 0; n < 48; n++) { if (me.down > 0) { stepKnocked(me, DT); stepKnocked(ped, DT); } else { stepStagger(me, [], DT); stepStagger(ped, [], DT); } }
      expect(me.st.x).toBeCloseTo(ped.st.x, 6); expect(me.down).toBeCloseTo(ped.down, 6); expect(punchable(me)).toBe(punchable(ped));
    }
    expect(me.down).toBeGreaterThan(0);
  });
  it('une chute ne traverse pas le décor : poussé vers l\'obélisque, le corps au sol s\'y arrête', () => {
    const p = makeBody(makeWalker(-6.4, 0, 0)); floorPed(p, 1, 0); let n = 0;
    while (stepKnocked(p, DT) && n < 600) { n++; expect(p.st.x).toBeLessThan(-5.1); }
    const q = makeBody(makeWalker(-7, 0, 0)); knockPed(q, 12, 0); n = 0;   // choc de voiture
    while (stepKnocked(q, DT) && n < 900) { n++; expect(q.st.x).toBeLessThan(-5.1); }
  });
  it('la cible recule d\'environ 1,5 m sans se retourner, puis tombe et se relève au troisième coup', () => {
    const p = makeBody(makeWalker(-40, -140, 0)); p.st.h = Math.PI / 2; staggerPed(p, 1, 0);
    expect(Math.cos(p.st.h)).toBeCloseTo(-1, 5);
    let n = 0; while (stepStagger(p, [], DT) && n < 600) n++;
    expect(Math.abs(p.st.x + 40 - PUNCH_PUSH)).toBeLessThan(0.12); expect(Math.abs(p.st.y + 140)).toBeLessThan(1e-6);
    expect(Math.cos(p.st.h)).toBeCloseTo(-1, 5); expect(n * DT).toBeLessThan(1.2);
    floorPed(p, 1, 0); let down = 0; n = 0;
    while (stepKnocked(p, DT) && n < 1200) { n++; if (p.tilt > 1.5) down++; }
    expect(p.z).toBe(0); expect(down * DT).toBeGreaterThan(2.5); expect(n * DT).toBeLessThan(5);
    expect(p.st.x + 40 - PUNCH_PUSH).toBeGreaterThan(0.2); expect(p.st.x + 40 - PUNCH_PUSH).toBeLessThan(1.2);
  });
  it('ne fait pas traverser le décor : une cible poussée contre l\'obélisque s\'y arrête', () => {
    const p = makeBody(makeWalker(-6.2, 0, 0)); staggerPed(p, 1, 0);
    let n = 0; while (stepStagger(p, [], DT) && n < 600) { n++; expect(p.st.x).toBeLessThan(-5.1); }
    expect(p.st.x).toBeGreaterThan(-5.2);
  });
});

import { grabPoint, pickTakeTarget, recordTake, TAKE_HOLD_NET, shielded, takeable, takeAllowed, takeDownPed, TAKE_CD, TAKE_DOWN, TAKE_HOLD, TAKE_IMMUNE, TAKE_REACH, TAKE_RISE } from '@shared/takedown';
describe('plaquage', () => {
  it('portée de 1,3 m devant soi, la plus proche ; l\'attaquant s\'avance jusqu\'à la distance de saisie', () => {
    const list = [{ x: 1.35, y: 0 }, { x: 1.2, y: 0.2 }, { x: -1, y: 0 }];
    expect(TAKE_REACH).toBe(1.3);
    expect(pickTakeTarget(0, 0, 0, list)).toBe(1);                         // 1,22 m ; la première (1,35 m) est hors de portée
    expect(pickTakeTarget(0, 0, 0, [list[0]])).toBe(-1);
    expect(pickTakeTarget(0, 0, Math.PI, list)).toBe(2);
    expect(pickTakeTarget(0, 0, Math.PI / 2, list)).toBe(-1);               // personne devant
    const g = grabPoint(0, 0, 1.2, 0); expect(g.x).toBeCloseTo(1.2 - TAKE_HOLD, 6); expect(grabPoint(0, 0, 0.6, 0).x).toBe(0);
  });
  it('délai de 5 s pour l\'attaquant, immunité de la cible après le plaquage, portée vérifiée par le serveur', () => {
    const a = { x: 0, y: 0, takeCd: 0, safe: 0 }, b = { x: 1.2, y: 0, takeCd: 0, safe: 0 }, c = { x: 0, y: 1.2, takeCd: 0, safe: 0 };
    expect(takeAllowed(a, b, 100)).toBe(true); recordTake(a, b, 100);
    expect(TAKE_CD).toBe(5);
    expect(takeAllowed(a, c, 103)).toBe(false);                             // délai de l'attaquant
    expect(takeAllowed(a, c, 100 + TAKE_HOLD_NET + 4.5)).toBe(false);       // B131 : délai compté depuis la fin de la prise
    expect(takeAllowed(a, c, 100 + TAKE_HOLD_NET + 4.7)).toBe(true);        // marge réseau : 4,6 s côté serveur
    expect(takeAllowed(c, b, 104.5)).toBe(false);                           // b vient d'être plaqué : immunisé (au sol 3 s, relevé 1 s, immunité 1 s)
    expect(takeAllowed(c, b, 100 + TAKE_DOWN + TAKE_RISE + TAKE_IMMUNE + 0.1)).toBe(true);
    expect(takeAllowed(c, { x: 3, y: 1.2, takeCd: 0, safe: 0 }, 200)).toBe(false);   // trop loin, même avec la marge réseau
  });
  it('la cible face à l\'attaquant reste 3 s au sol, se relève, puis est 1 s à l\'abri des coups et des plaquages', () => {
    const o = makeBody(makeWalker(-6.2, 0, 0)); takeDownPed(o, 1, 0); let m = 0; while (stepKnocked(o, DT) && m < 600) { m++; expect(o.st.x).toBeLessThan(-5.1); }   // pas à travers l'obélisque
    const p = makeBody(makeWalker(-40, -140, 1)); expect(takeable(p)).toBe(true);
    takeDownPed(p, 1, 0); expect(Math.cos(p.st.h)).toBeCloseTo(-1, 5); expect(shielded(p)).toBe(true); expect(takeable(p)).toBe(false);
    let n = 0, down = 0; while (stepKnocked(p, DT) && n < 1200) { n++; if (p.tilt > 1.5) down++; }
    expect(down * DT).toBeGreaterThan(TAKE_DOWN - 0.2); expect(n * DT).toBeLessThan(TAKE_DOWN + 0.5);
    expect(p.st.x + 40).toBeGreaterThan(0.05); expect(p.st.x + 40).toBeLessThan(0.6);   // petite glissade, pas de vol plané
    expect(p.tk).toBe(0); expect(p.safe).toBeCloseTo(TAKE_RISE + TAKE_IMMUNE, 6); expect(shielded(p)).toBe(true);
    // Promeneur : l'immunité s'écoule avec le temps
    const peds = makePeds(1); takeDownPed(peds[0], 0, 1); let t = 0;
    while (t < 30 && (peds[0].down > 0 || peds[0].safe > 0)) { stepPeds(peds, [], DT); t += DT; if (peds[0].down === 0 && t < TAKE_DOWN + TAKE_RISE + 1) expect(shielded(peds[0])).toBe(true); }
    expect(t).toBeGreaterThan(TAKE_DOWN + TAKE_RISE + TAKE_IMMUNE - 0.3); expect(t).toBeLessThan(TAKE_DOWN + TAKE_RISE + TAKE_IMMUNE + 1);
    expect(takeable(peds[0]) || peds[0].tilt > 0.3).toBe(true);
  });
});

describe('marquages et bordures (T16 D-2)', () => {
  it('les passages piétons gardés sont sur la chaussée, aucune voie automatique ne monte sur un dallage surélevé', async () => {
    const { CROSSINGS, RAISED } = await import('../src/marks');
    const { groundAt, DIR_ISLETS, SLAB_H } = await import('@shared/world');
    expect(CROSSINGS.length).toBeGreaterThanOrEqual(12);
    for (const p of CROSSINGS) { const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length; expect(surfaceAt(cx, cy)).not.toBe('plaza'); }
    // T501 : les deux trottoirs de l'est sont coupés en deux par les sorties
    expect(RAISED.length).toBe(1 + BLOCKS.length + 3 + DIR_ISLETS.length + 6);
    const bad: string[] = [];
    LANES.forEach((l, k) => { for (let i = 0; i < l.n; i++) for (const d of [-1.1, 0, 1.1]) {
      const x = l.x[i] - Math.sin(l.h[i]) * d, y = l.y[i] + Math.cos(l.h[i]) * d;
      if (Math.abs(y) < WORLD.halfH && groundAt(x, y) > 0) bad.push(`voie ${k} (${x.toFixed(1)}, ${y.toFixed(1)})`); } });
    expect(bad).toEqual([]);
    expect(groundAt(0, 40)).toBe(SLAB_H); expect(groundAt(-38, 0)).toBe(0); expect(groundAt(38, 0)).toBe(0); expect(groundAt(-60, 168)).toBe(SLAB_H);
  });
});

import { BALUSTRADES, BALUSTRADE_GAPS } from '@shared/world';
import { OSM_BALUSTRADES } from '@shared/map-data';
describe('balustrades (T16 D-5)', () => {
  it('les sections manquantes sont des passages : aucune boîte solide ne couvre un trou', () => {
    expect(BALUSTRADES.length).toBe(OSM_BALUSTRADES.length + BALUSTRADE_GAPS.length);
    for (const [k, a, b] of BALUSTRADE_GAPS) {
      const [x0, y0, x1, y1] = OSM_BALUSTRADES[k], ns = Math.abs(y1 - y0) > Math.abs(x1 - x0), m = (a + b) / 2;
      const px = ns ? (x0 + x1) / 2 : m, py = ns ? m : (y0 + y1) / 2;
      expect(STATICS.filter(s => s.kind === 'box' && Math.abs(px - s.x) < s.hw && Math.abs(py - s.y) < s.hh)).toEqual([]);
    }
  });
});

// ---------- Couches temporaires (T16 D-6) ----------
import { CHANTIERS, HERAS_LINES, TRENCH, STONE_BLOCKS, TEMP_TAGS, VAUBAN_AT, VAUBAN_HALF, BALLOON_SPOTS } from '@shared/world';
import { CAR_SPAWNS as SPAWNS6, COINS as COINS6, spawnPoint as spawn6 } from '@shared/proto';
import { carVsProps, CAR_CIRCLE_OFF, CAR_CIRCLE_R } from '@shared/car';
import { TRENCH_J } from '@shared/world';
import { WALKER_R as WR6 } from '@shared/walker';
describe('couches temporaires (T16 D-6)', () => {
  const temp = STATICS.filter(s => TEMP_TAGS.includes(s.tag)) as Extract<(typeof STATICS)[number], { kind: 'box' }>[];
  it('chantiers, clôtures, tranchée et blocs : solides, hors chaussée, loin des files, des zones de promenade et des points de jeu', () => {
    expect(CHANTIERS.length).toBe(5); expect(HERAS_LINES.length).toBe(2); expect(TRENCH).not.toBeNull(); expect(STONE_BLOCKS.length).toBe(4);
    expect(temp.length).toBe(CHANTIERS.length + HERAS_LINES.length + 1 + STONE_BLOCKS.length);
    const pts: [number, number][] = [...SPAWNS6.map(c => [c[0], c[1]] as [number, number]), ...Array.from({ length: 18 }, (_, i) => spawn6(i).slice(0, 2) as [number, number]), ...COINS6, ...BALLOON_SPOTS];
    for (const s of temp) {
      expect(s.kind).toBe('box');
      for (let x = s.x - s.hw; x <= s.x + s.hw + 1e-6; x += Math.max(0.25, s.hw / 8)) for (let y = s.y - s.hh; y <= s.y + s.hh + 1e-6; y += Math.max(0.25, s.hh / 8)) {
        expect(surfaceAt(x, y)).not.toBe('road');
        for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(2.5);
      }
      if (s.tag !== 'bloc') for (const [x0, x1, y0, y1] of PED_ZONES) expect(s.x + s.hw < x0 || s.x - s.hw > x1 || s.y + s.hh < y0 || s.y - s.hh > y1).toBe(true);
      for (const [px, py] of pts) expect(Math.abs(px - s.x) > s.hw + 2 || Math.abs(py - s.y) > s.hh + 2).toBe(true);
    }
  });
  it('le couloir du Tour autour du terre-plein reste libre (demi-place est et bouts du terre-plein)', () => {
    // boucle de 4 m de large : x = ±25 le long du terre-plein, y = ±95 aux deux bouts
    const loop: [number, number][] = [];
    for (let y = -95; y <= 95; y += 1) loop.push([25, y], [-25, y]);
    for (let x = -25; x <= 25; x += 1) loop.push([x, 95], [x, -95]);
    for (const [x, y] of loop) for (const s of temp) expect(Math.abs(x - s.x) > s.hw + 2 || Math.abs(y - s.y) > s.hh + 2).toBe(true);
  });
  it('un candélabre dans une emprise est à l\'intérieur, jamais sous la clôture ; aucun objet fixe ne coupe la tranchée', () => {
    for (const [x0, x1, y0, y1] of CHANTIERS) for (const [x, y] of EDGE_LAMPS) {
      const inside = x > x0 + 0.6 && x < x1 - 0.6 && y > y0 + 0.6 && y < y1 - 0.6, outside = x < x0 - 0.6 || x > x1 + 0.6 || y < y0 - 0.6 || y > y1 + 0.6;
      expect(inside || outside).toBe(true);
    }
    const t = TRENCH!;
    for (const s of STATICS) { if (s.tag === 'tranchee') continue; const hw = s.kind === 'box' ? s.hw : s.r, hh = s.kind === 'box' ? s.hh : s.r;
      expect(s.x + hw < t.x0 - 0.3 || s.x - hw > t.x1 + 0.3 || s.y + hh < t.y0 - 0.3 || s.y - hh > t.y1 + 0.3).toBe(true); }
  });
  it('barrières Vauban : toutes reprises, en fin de liste (index des autres objets inchangés), hors chaussée sur toute leur longueur', () => {
    const props = makeProps(), v = props.filter(p => p.kind === 4), first = props.findIndex(p => p.kind === 4);
    expect(v.length).toBe(VAUBAN_AT.length); expect(v.length).toBeGreaterThanOrEqual(10);
    // T325 : seuls les deux-roues garés (famille 5) viennent après elles
    expect(props.slice(first, first + v.length).every(p => p.kind === 4)).toBe(true); expect(props.slice(first + v.length).every(p => p.kind === 5)).toBe(true); expect(props.length).toBeLessThan(400);
    for (const p of v) { expect(p.l).toBe(VAUBAN_HALF);
      for (const t of [-1, -0.5, 0, 0.5, 1]) { const x = p.x + Math.cos(p.h) * p.l * t, y = p.y + Math.sin(p.h) * p.l * t;
        expect(surfaceAt(x, y)).not.toBe('road'); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(2.6); } }
  });
  it('une barrière arrête un piéton sur toute sa longueur, une voiture lente ; une voiture rapide la renverse', () => {
    // barrière du nord de la demi-place, abordée par le nord (côté dégagé) : n pointe vers la barrière
    const props = makeProps(), i = props.findIndex(p => p.kind === 4 && Math.abs(p.x - 34.7) < 0.5), b = props[i], ux = Math.cos(b.h), uy = Math.sin(b.h), nx = Math.sin(b.h), ny = -Math.cos(b.h);
    // piéton posé contre la barrière près de son extrémité (à 0,9 m du centre) : repoussé à rayon + 0,2 m de l'axe
    const w = { x: b.x + ux * 0.9 - nx * 0.1, y: b.y + uy * 0.9 - ny * 0.1 };
    pushFromProps(props, w, 0.42); expect(-((w.x - b.x) * nx + (w.y - b.y) * ny)).toBeGreaterThan(0.42 + b.r - 0.01);
    // voiture lente perpendiculaire, visant un bout de la barrière : arrêtée sans la renverser
    const c = makeCar(b.x + ux * 0.8 - nx * 6, b.y + uy * 0.8 - ny * 6, Math.atan2(ny, nx)); c.vx = nx * 2.5; c.vy = ny * 2.5;
    let knocked = false;
    for (let k = 0; k < 240; k++) { stepCar(c, inp({ throttle: 0.15 }), DEFAULT_CAR, DT); carVsProps(c, DEFAULT_CAR, props, () => { knocked = true; }); }
    expect(knocked).toBe(false); expect((c.x - b.x) * nx + (c.y - b.y) * ny).toBeLessThan(-0.5);
    const f = makeCar(b.x - nx * 8, b.y - ny * 8, Math.atan2(ny, nx)); f.vx = nx * 14; f.vy = ny * 14; f.vf = 14;
    for (let k = 0; k < 60 && !knocked; k++) { stepCar(f, inp({ throttle: 1 }), DEFAULT_CAR, DT); carVsProps(f, DEFAULT_CAR, props, () => { knocked = true; }); }
    expect(knocked).toBe(true);
  });
  it('tranchée : un piéton et une voiture poussés contre chaque côté s\'arrêtent devant le béton des glissières', () => {
    const t = TRENCH!, J = TRENCH_J;
    // [départ x, y, direction de poussée x, y, coordonnée du bord extérieur du béton le long de la poussée]
    const sides: [number, number, number, number, number][] = [
      [-65, t.y1 + 6, 0, -1, t.y1 + J], [-65, t.y0 - 5, 0, 1, t.y0 - J], [t.x1 + 7, -159, -1, 0, t.x1 + J], [t.x0 - 7, -159, 1, 0, t.x0 - J]];
    for (const [sx, sy, dx, dy, edge] of sides) {
      const w = makeWalker(sx, sy, Math.atan2(dy, dx));
      for (let k = 0; k < 240; k++) stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT);
      const out = -((w.x * dx + w.y * dy) - edge * (dx + dy));   // distance du centre au béton, côté extérieur
      expect(out).toBeGreaterThan(WR6 - 0.02); expect(out).toBeLessThan(WR6 + 0.3);
      const c = makeCar(sx - dx * 3, sy - dy * 3, Math.atan2(dy, dx));
      for (let k = 0; k < 300; k++) stepCar(c, inp({ throttle: 0.6 }), DEFAULT_CAR, DT);
      const fx = c.x + Math.cos(c.h) * CAR_CIRCLE_OFF, fy = c.y + Math.sin(c.h) * CAR_CIRCLE_OFF;
      expect(-((fx * dx + fy * dy) - edge * (dx + dy))).toBeGreaterThan(CAR_CIRCLE_R - 0.05);
    }
  });
});

import { CHOKE_S, CHOKE_WAIT_S, chokeOpen, DUO_CTRL, DUO_DIMS, DUO_END_MS, DUO_END_PRESS_MS, DUO_PRESS_MAX_MS, DUO_PRESS_MIN_MS, DUO_SEQ, DUO_SOL, duoAim, duoAtkPos, duoClearance, duoEndAt, duoFits, duoFreeAt, duoTgtPos, duoTime } from '@shared/duo';
import { ANIM } from '../src/anim-data';
describe('prise au sol à deux : la place nécessaire (T28)', () => {
  const D = DUO_DIMS;   // = ANIM.prise (vérifié plus bas)
  const at = (x: number, y: number, h: number, sx = x - Math.cos(h) * 1.2, sy = y - Math.sin(h) * 1.2) => [x, y, Math.cos(h), Math.sin(h), sx, sy, D] as const;
  // un point dans le repère de la prise (X le long de l'attaque, Z à droite) → monde, pour poser un obstacle précisément
  const w = (x: number, y: number, h: number, X: number, Z: number) => ({ x: x + Math.cos(h) * X + Math.sin(h) * Z, y: y + Math.sin(h) * X - Math.cos(h) * Z });
  const X0 = 60, Y0 = 0;   // terrain dégagé (zone piétonne à l'est)
  it('en terrain dégagé : place suffisante, avec au moins 0,1 m de jeu', () => {
    for (const h of [0, 1, 2.5, -2]) { const g = at(X0, Y0, h); expect(duoClearance(...g, [], [])).toBeGreaterThanOrEqual(0.1); expect(duoFits(...g, [], [])).toBe(true); }
  });
  it('un potelet ou un lampadaire, même un peu à côté des corps, refuse (et ne laisse pas de trou entre les points)', () => {
    for (const [X, Z] of [[0.4, 0], [D.b + 0.3, 0.1], [D.b, -0.55], [0.3, 0.95], [-0.4, 0.9], [1.4, 0.8], [0, 1.5]]) {
      const q = { ...w(X0, Y0, 0, X, Z), r: 0.12 };
      expect(duoFits(...at(X0, Y0, 0), [], [q]), `obstacle en (${X}, ${Z})`).toBe(false);
    }
    expect(duoFits(...at(X0, Y0, 0), [], [{ ...w(X0, Y0, 0, 0.7, 3), r: 0.12 }])).toBe(true);   // loin : accepté
  });
  it('une voiture en travers juste derrière la cible refuse ; plus loin, accepte', () => {
    const car = (X: number, Z: number) => { const p = w(X0, Y0, 0, X, Z); return { x: p.x, y: p.y, h: Math.PI / 2 }; };
    expect(duoFits(...at(X0, Y0, 0), [car(D.b + 1.4, 0)], [])).toBe(false);
    expect(duoFits(...at(X0, Y0, 0), [car(0.5, -1.4)], [])).toBe(false);
    expect(duoFits(...at(X0, Y0, 0), [car(0, 7)], [])).toBe(true);
  });
  it('les cercles et boîtes du décor (fontaine, mur) comptent comme tout le reste', () => {
    const circle = STATICS.find(s => s.kind === 'circle' && s.r > 1.5)!, box = STATICS.find(s => s.kind === 'box' && s.hw > 1)!;
    if (circle.kind !== 'circle' || box.kind !== 'box') throw new Error('décor');
    // la tête de la cible à 0,3 m du bord de l'obstacle : refusé ; à 8 m : plus de contact avec lui (à 6 m de la fontaine, le bras qui tape touche un autre décor)
    const near = (sh: typeof circle | typeof box, gap: number) => { const r = sh.kind === 'circle' ? sh.r : sh.hw; return [sh.x - r - gap - D.b - 0.9, sh.y, 0] as const; };
    for (const sh of [circle, box]) {
      const [x, y] = near(sh, 0.3); expect(duoFits(...at(x, y, 0), [], []), `${sh.tag} contre la tête`).toBe(false);
      const [x2, y2] = near(sh, 8); expect(duoFits(...at(x2, y2, 0), [], []), `${sh.tag} à 8 m : acceptée`).toBe(true);
    }
  });
  it('la limite de la carte : refusé près du bord, accepté plus loin', () => {
    expect(duoFits(...at(WORLD.halfW - 1.2, 0, 0), [], [])).toBe(false);
    expect(duoFits(...at(WORLD.halfW - 4, 0, 0), [], [])).toBe(true);
    expect(duoFits(...at(0, WORLD.halfH - 1.2, Math.PI / 2), [], [])).toBe(false);
  });
});

// Le serveur juge la prise au sol à deux sans connaître les clips : ses constantes doivent suivre les clips (si on les retouche, ce test échoue)
describe('prise au sol en ligne : constantes du serveur et clips', () => {
  const P = ANIM.prise, ms = (f: number) => f / P.fps * 1000;
  it('place : mêmes dimensions que les clips', () => {
    expect(DUO_DIMS).toEqual({ a0: P.a0, a1x: P.a1[0], a1z: P.a1[1], b: P.b });
  });
  it('durées : fin sans étranglement, fin après la pression, fenêtre de pression', () => {
    expect(Math.abs(DUO_END_MS - (ms(P.ctrl) + CHOKE_WAIT_S * 1000 + ms(P.fin - P.lache)))).toBeLessThan(1);
    expect(Math.abs(DUO_END_PRESS_MS - (ms(P.serre - P.ctrl) + CHOKE_S * 1000 + ms(P.fin - P.tape)))).toBeLessThan(1);
    expect(DUO_PRESS_MIN_MS).toBeLessThanOrEqual(ms(P.sol));
    expect(DUO_PRESS_MAX_MS).toBeGreaterThanOrEqual(ms(P.ctrl) + CHOKE_WAIT_S * 1000);
    expect(DUO_PRESS_MAX_MS).toBeLessThan(ms(P.ctrl) + CHOKE_WAIT_S * 1000 + 500);
  });
});

describe('prise au sol à deux : séquence commune (T28)', () => {
  const P = ANIM.prise;
  it('les repères de la séquence partagée suivent les clips', () => {
    for (const k of ['fps', 'sol', 'ctrl', 'serre', 'tape', 'lache', 'libre', 'fin', 'a0', 'ra', 'b'] as const) expect(DUO_SEQ[k], k).toBe(P[k]);
    expect([...DUO_SEQ.a1]).toEqual(P.a1); expect([...DUO_SEQ.taps]).toEqual(P.taps); expect([...DUO_SEQ.tap]).toEqual(P.tap);
  });
  it('temps dans le clip : attente au sol, puis relevé ; avec étranglement, la tenue dure CHOKE_S', () => {
    expect(duoTime(DUO_CTRL + 1, -1)).toBeCloseTo(DUO_CTRL);
    expect(duoTime(DUO_CTRL + CHOKE_WAIT_S + 0.5, -1)).toBeCloseTo(P.lache / P.fps + 0.5);
    const pe = DUO_SOL + 0.2;
    expect(duoTime(DUO_CTRL + 0.01, pe)).toBeGreaterThan(DUO_CTRL);
    expect(duoTime(DUO_CTRL + (P.serre - P.ctrl) / P.fps + CHOKE_S + 0.1, pe)).toBeCloseTo(P.tape / P.fps + 0.1);
    expect(duoFreeAt(-1)).toBeLessThan(duoEndAt(-1)); expect(duoFreeAt(pe)).toBeLessThan(duoEndAt(pe)); expect(duoEndAt(pe)).toBeGreaterThan(duoEndAt(-1));
    expect(chokeOpen(DUO_SOL - 0.05)).toBe(false); expect(chokeOpen(DUO_SOL + 0.1)).toBe(true); expect(chokeOpen(DUO_CTRL + CHOKE_WAIT_S + 0.01)).toBe(false);
  });
  it('ancrage : dans l\'axe en terrain dégagé ; refusé quand rien ne passe', () => {
    const a = duoAim(58.8, 0, 60, 0, 2, [], [])!;
    expect(a).not.toBeNull(); expect(a.h).toBeCloseTo(0); expect(a.ox).toBe(60);
    expect(duoAim(WORLD.halfW - 1.4, 0, WORLD.halfW - 0.4, 0, 0, [], [])).toBeNull();
  });
  it('positions : l\'auteur part d\'où il est, la cible glisse de 0,79 m dans l\'axe', () => {
    const a = duoAim(58.8, 0, 60, 0, 2, [], [])!;
    expect(duoAtkPos(a, 0)).toEqual([58.8, 0]);
    const [bx, by] = duoTgtPos(a, 1); expect(bx - 60).toBeCloseTo(P.b); expect(by).toBeCloseTo(0);
  });
});
