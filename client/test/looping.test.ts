// Looping (shared/looping.ts) et moto de course : règles, sans rendu.
import { describe, expect, it } from 'vitest';
import { carVsCircle, collideCars, DEFAULT_CAR, F1_CAR, makeCar, MOTO_CAR, stepCar, type CarConfig } from '@shared/car';
import { approche, centre, entre, G, guide, LOOP, LOOP_DEMI, LOOP_PANNEAUX, LOOP_PIEDS, LOOP_V, LOOP_V_SCOOTER, stepTour, surAcces, surLooping, voie, type Issue, type PoseTour, type Tour } from '@shared/looping';
import { SCOOTER } from '@shared/glisse';
import { addAmbient } from '@shared/ambiance';
import { makeCrowd } from '@shared/concert';
import { CAR_SPAWNS, COINS, MOTO_SLOT } from '@shared/proto';
import { carVsProps } from '@shared/car';
import { LANES, makeProps, PARKED, PED_ZONES, STATICS, surfaceAt } from '@shared/world';

const DT = 1 / 60;
/** Une voiture lancée à v (m/s) vers la porte, de 20 m, pied au plancher ou non ; ce qui lui arrive. */
function essai(cfg: CarConfig, v: number, dir: 1 | -1, dx = 0, dh = 0, gaz = 0, fin = false, vmin = LOOP_V) {
  const h = dir * Math.PI / 2 + dh, s = makeCar(voie(0) + dx, centre(dir, 0) - dir * 20, h, fin); s.vx = Math.cos(h) * v; s.vy = Math.sin(h) * v; s.vf = v;
  let t: Tour | null = null, issue: Issue = 0, zmax = 0, saut = 0, vin = 0, n = 0, sommets = 0, plat = 0; const pose: PoseTour = { z: 0, p: 0, l: 0 };
  while (!issue && n++ < 3000) {
    const x0 = s.x, y0 = s.y, z0 = pose.z;
    if (t) issue = stepTour(t, s, pose, DT);
    else { const py = s.y; guide(s, DT); stepCar(s, { steer: 0, throttle: gaz, brake: 0, handbrake: false }, cfg, DT); t = entre(s, py, vmin); if (t) vin = t.v; }
    if (z0 < 2 * LOOP.r - 0.5 && pose.z >= 2 * LOOP.r - 0.5) sommets++; if (t && t.plat >= 0) plat++;
    zmax = Math.max(zmax, pose.z); saut = Math.max(saut, Math.hypot(s.x - x0, s.y - y0, pose.z - z0));
  }
  return { issue, s, zmax, saut, vin, pose, n, sommets, plat };
}

describe('looping', () => {
  it('la vitesse minimale est celle de la physique (√5gR), entre 65 et 80 km/h', () => { expect(LOOP_V).toBeCloseTo(Math.sqrt(5 * G * LOOP.r), 6); expect(LOOP_V * 3.6).toBeGreaterThan(65); expect(LOOP_V * 3.6).toBeLessThan(80); });
  it('au-dessus : les deux boucles à la suite, le plat entre elles, et la sortie de l\'autre côté, avec son élan, dans les deux sens et pour les trois sortes d\'engins', () => {
    for (const [cfg, fin] of [[DEFAULT_CAR, false], [F1_CAR, false], [MOTO_CAR, true]] as const) for (const dir of [1, -1] as const) {
      const r = essai(cfg, 24, dir, 0, 0, 0, fin); expect(r.vin).toBeGreaterThan(LOOP_V); expect(r.issue).toBe(1); expect(r.zmax).toBeGreaterThan(2 * LOOP.r - 0.1);
      expect(r.s.x).toBeCloseTo(voie(0), 1); expect((r.s.y - centre(dir, 1)) * dir).toBeGreaterThanOrEqual(0); expect(r.sommets).toBe(2); expect(r.plat).toBeGreaterThan(30); expect(r.n * DT).toBeGreaterThan(5); expect(r.s.vf).toBeCloseTo(r.vin, 0); expect(Math.sign(r.s.vy)).toBe(dir); expect(r.pose.z).toBe(0);
    }
  });
  it('en dessous : on n\'en ressort jamais ; très lentement on redescend en arrière sans mal, sinon on tombe et on s\'écrase au pied', () => {
    const vus = new Set<number>();
    for (let v = 3; v < 26; v += 0.5) for (const dir of [1, -1] as const) {
      const r = essai(DEFAULT_CAR, v, dir); if (!r.vin) continue; vus.add(r.issue);
      expect(r.issue === 1, `${v} m/s`).toBe(r.vin > LOOP_V + 0.05 || (r.issue === 1 && r.vin > LOOP_V - 0.15));
      if (r.issue === 2) { expect(r.zmax).toBeLessThan(LOOP.r + 0.01); expect(r.vin).toBeLessThan(Math.sqrt(2 * G * LOOP.r) + 0.1); }
      if (r.issue === 3) { expect(r.pose.z).toBe(0); expect(Math.abs(r.s.y - centre(dir, 0))).toBeLessThan(2); expect(Math.hypot(r.s.vx, r.s.vy)).toBe(0); }
    }
    expect([...vus].sort()).toEqual([1, 2, 3]);
  });
  it('scooter des neiges : 50 km/h au compteur suffisent, dans les deux sens ; la moto, elle, tombe à cette vitesse ; il y arrive sur sa lancée', () => {
    expect(Math.round(LOOP_V_SCOOTER * 3.6)).toBe(49); expect(SCOOTER.maxSpeed).toBeGreaterThan(LOOP_V_SCOOTER + 5);
    for (const dir of [1, -1] as const) for (const v of [14.6, 17, 24]) { const r = essai(SCOOTER, v, dir, 0, 0, 1, true, LOOP_V_SCOOTER); expect(r.issue, `${v}`).toBe(1); expect(r.sommets).toBe(2); expect(r.zmax).toBeGreaterThan(2 * LOOP.r - 0.1); }
    expect(essai(SCOOTER, 11, 1, 0, 0, 0, true, LOOP_V_SCOOTER).issue).not.toBe(1); expect(essai(MOTO_CAR, 16, 1, 0, 0, 0, true).issue).not.toBe(1);
  });
  it('affichage à l\'approche : la distance dans l\'axe et dans le bon sens, rien sinon', () => {
    const s = makeCar(voie(0), centre(1, 0) - 30, Math.PI / 2, true); s.vf = 10; expect(approche(s)).toBeCloseTo(30, 1); s.vf = 0; expect(approche(s)).toBe(-1); s.vf = 10; s.x += 9; expect(approche(s)).toBe(-1); s.x -= 9; s.h = -Math.PI / 2; expect(approche(s)).toBe(-1);
  });
  it('trajectoire continue : jamais plus d\'un pas de vitesse d\'une image à l\'autre, chute comprise', () => {
    for (const v of [9, 14, 18, 21, 30, 62]) { const r = essai(DEFAULT_CAR, v, 1); expect(r.saut, `${v}`).toBeLessThan(Math.max(v, 22) * DT * 1.6); }
  });
  it('l\'approche pardonne : 1,5 m à côté ou 6° de travers, on est ramené dans l\'axe ; en biais ou loin de l\'axe, on n\'entre pas', () => {
    for (const dir of [1, -1] as const) for (const dx of [-1.5, 1.5]) expect(essai(DEFAULT_CAR, 24, dir, dx).issue).toBe(1);
    for (const dh of [-0.1, 0.1]) expect(essai(DEFAULT_CAR, 24, 1, 0, dh).issue).toBe(1);
    const s = makeCar(voie(0), centre(1, 0) + 0.1, Math.PI / 2 + 0.6); s.vf = 24; expect(entre(s, centre(1, 0) - 0.3)).toBeNull();
    const l = makeCar(voie(0) - 2, centre(1, 0) + 0.1, Math.PI / 2); l.vf = 24; expect(entre(l, centre(1, 0) - 0.3)).toBeNull();
    const a = makeCar(voie(0), centre(1, 0) - 5, Math.PI / 2); a.vf = -8; a.vy = -8; const x = a.x + 1; a.x = x; guide(a, DT); expect(a.x).toBe(x);   // marche arrière : rien
  });
  it('place libre : au sol piéton, hors des files, du mobilier, des pièces, des voitures, des zones de promenade et de la foule d\'ambiance', () => {
    for (const n of [0, 1]) for (let y = LOOP.y - LOOP_DEMI; y <= LOOP.y + LOOP_DEMI; y += 1) for (const x of [voie(n) - 1.4, voie(n) + 1.4]) expect(surfaceAt(x, y)).toBe('plaza');
    for (const [x, y] of LOOP_PIEDS) expect(surfaceAt(x, y)).toBe('plaza');
    for (const l of LANES) for (let i = 0; i < l.n; i++) expect(surLooping(l.x[i], l.y[i], 1.5)).toBe(false);
    for (const q of [...makeProps(), ...PARKED]) expect(surLooping(q.x, q.y, 0.5)).toBe(false);
    for (const c of CAR_SPAWNS) expect(surLooping(c[0], c[1], 2)).toBe(false);
    for (const [x, y] of COINS) { const a = Math.abs(y - LOOP.y); if (a < LOOP_DEMI && a > LOOP.e / 2 - LOOP.r) expect(Math.abs(x - voie(0))).toBeGreaterThan(2); }   // une pièce est à côté de la voie, pas dessus
    for (const [x0, x1, y0, y1] of PED_ZONES) expect(x1 < LOOP.x - 4.2 || x0 > LOOP.x + 4.2 || y1 < LOOP.y - LOOP_DEMI || y0 > LOOP.y + LOOP_DEMI).toBe(true);
    const c = addAmbient(makeCrowd(), makeProps()); for (let i = c.n0; i < c.n; i++) expect(surLooping(c.hx[i], c.hy[i], 0.3)).toBe(false);
    expect(STATICS.filter(s => surLooping(s.x, s.y, 0) && !['looping', 'bequille', 'panneau'].includes(s.tag))).toEqual([]);
    expect(STATICS.filter(s => s.tag === 'bequille').length).toBe(8); expect(LOOP_PANNEAUX.length).toBe(2);
  });
  it('la seconde boucle se prend aussi seule, en y venant par le côté du plat', () => {
    const s = makeCar(voie(1), centre(1, 1) + 0.1, Math.PI / 2); s.vf = 24; const t = entre(s, centre(1, 1) - 0.3); expect(t?.n).toBe(1);
  });
  it('on y arrive, et on s\'y élance de 60 m des deux côtés, sans rien heurter : ni borne, ni barrière, ni obstacle fixe', () => {
    const props = makeProps();
    for (const q of props) if (q.kind === 2) expect(surAcces(q.x, q.y)).toBe(false);
    const roule = (pts: [number, number][]) => { for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], d = Math.hypot(x1 - x0, y1 - y0), h = Math.atan2(y1 - y0, x1 - x0);
      for (let u = 0; u <= d; u += 0.4) { const s = makeCar(x0 + (x1 - x0) * u / d, y0 + (y1 - y0) * u / d, h); s.vx = Math.cos(h) * 20; s.vy = Math.sin(h) * 20; s.vf = 20; const n = [s.x, s.y].map(v => v.toFixed(0)).join(' ');
        carVsProps(s, DEFAULT_CAR, props, i => { throw new Error(`objet ${props[i].kind} en ${n}`); }); const v = { ...s }; stepCar(v, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT); expect(v.hit, n).toBe(0); } } };
    const X = voie(0);
    roule([[X, 14], [X, centre(-1, 0) + 1]]); roule([[X, -138], [X, centre(1, 0) - 1]]);             // les deux élans
    roule([[40, 2], [84, 0], [X, -14]]); roule([[42, -90], [62, -98], [84, -110], [X, -116]]);   // depuis le milieu de la place ; depuis le sud
  });
});

describe('moto de course', () => {
  it('garée au départ, hors du décor, loin des autres ; plus vive que tout le reste, moins bonne au freinage que la monoplace', () => {
    const [x, y] = CAR_SPAWNS[MOTO_SLOT]; CAR_SPAWNS.forEach((c, i) => { if (i !== MOTO_SLOT) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(5); });
    const plein = (cfg: CarConfig, n: number) => { const s = makeCar(0, -90, Math.PI / 2); for (let k = 0; k < n; k++) stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, cfg, DT); return s.vf; };
    expect(plein(MOTO_CAR, 90)).toBeGreaterThan(plein(DEFAULT_CAR, 90) * 1.5); expect(plein(MOTO_CAR, 90)).toBeGreaterThan(plein(F1_CAR, 90)); expect(MOTO_CAR.brake).toBeLessThan(F1_CAR.brake);
  });
  it('étroite : elle passe entre deux obstacles où une voiture se cogne, et se fait toucher de plus près', () => {
    const m = makeCar(0, 0, 0, true), v = makeCar(0, 0, 0); m.vx = v.vx = 10;
    expect(carVsCircle({ ...v }, DEFAULT_CAR, 0.5, 1, 0.3, false)).toBeGreaterThanOrEqual(0); expect(carVsCircle({ ...m }, MOTO_CAR, 0.5, 1, 0.3, false)).toBeLessThan(0);
    const ecart = (fin: boolean) => { const a = makeCar(0, 0, 0, fin), b = makeCar(0, 1.6, 0); collideCars(a, b, DEFAULT_CAR); return b.y - a.y; };
    expect(ecart(true)).toBeCloseTo(1.6, 6); expect(ecart(false)).toBeGreaterThan(1.6);
  });
});
