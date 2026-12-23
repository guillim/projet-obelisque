// T145 (B325) : rien de fin n'est traversé à pleine vitesse, et un frôlement reste un frôlement.
import { describe, expect, it } from 'vitest';
import { carVsProps, DEFAULT_CAR, ecartV, F1_CAR, IDLE_INPUT, makeCar, MOTO_CAR, rayonV, stepCar, type CarConfig, type CarState } from '@shared/car';
import { makeProps, STATICS, staticGap, WORLD, type StaticShape } from '@shared/world';

const DT = 1 / 60;
const VEHICULES: [string, CarConfig, boolean][] = [['voiture', DEFAULT_CAR, false], ['monoplace', F1_CAR, false], ['moto', MOTO_CAR, true]];

const mince = (s: StaticShape) => (s.kind === 'circle' ? s.r : Math.min(s.hw, s.hh)) <= 0.35;
/** Enfoncement (m) des cercles avant, arrière et milieu (objets fins) de la voiture dans un objet, posée en (x, y, h). */
function dedans(s: CarState, x: number, y: number, h: number, sh: StaticShape): number {
  let m = -9;
  for (const o of [ecartV(s), -ecartV(s), 0]) if (o !== 0 || mince(sh)) m = Math.max(m, rayonV(s) - staticGap(sh, x + Math.cos(h) * o, y + Math.sin(h) * o));
  return m;
}

/** Lance la voiture tout droit à pleine vitesse à côté de sh (cap h, écart latéral e, phase ph dans le pas) ; renvoie le plus grand
 *  enfoncement rencontré sur le trajet, interpolé entre les pas, le plus fort choc, et l'écart à la ligne droite. */
function passe(cfg: CarConfig, fin: boolean, sh: StaticShape, h: number, e: number, ph: number, ): { max: number; choc: number; devie: number; essai: boolean } {
  const v = cfg.maxSpeed, c = Math.cos(h), n = Math.sin(h);
  const long = sh.kind === 'circle' ? sh.r : Math.abs(c) * sh.hw + Math.abs(n) * sh.hh, recul = long + 5 + ph * v * DT;
  const s = makeCar(sh.x - c * recul - n * e, sh.y - n * recul + c * e, h, fin);
  s.vx = c * v; s.vy = n * v;
  // départ hors de la place ou dans un autre objet : essai sans objet
  const libre = [ecartV(s), -ecartV(s), 0].every(o => { const px = s.x + c * o, py = s.y + n * o;
    return Math.abs(px) < WORLD.halfW - rayonV(s) && Math.abs(py) < WORLD.halfH - rayonV(s) && STATICS.every(q => staticGap(q, px, py) >= rayonV(s)); });
  if (!libre) return { max: -9, choc: 0, devie: 0, essai: false };
  let max = -9, choc = 0, devie = 0;
  for (let k = 0; k < 200 && (s.x - sh.x) * c + (s.y - sh.y) * n < long + 3; k++) {
    const x = s.x, y = s.y, a = s.h;
    stepCar(s, IDLE_INPUT, cfg, DT); choc = Math.max(choc, s.hit);
    for (let i = 1; i <= 40; i++) max = Math.max(max, dedans(s, x + (s.x - x) * i / 40, y + (s.y - y) * i / 40, a + (s.h - a) * i / 40, sh));
    devie = Math.max(devie, Math.abs((s.y - sh.y) * c - (s.x - sh.x) * n - e));
    if (s.hit > 3) break;
  }
  return { max, choc, devie, essai: true };
}

/** Un exemplaire de chaque famille d'objets fins (les cabines mises à part : elles se touchent). */
const FINS = [...new Map(STATICS.filter(mince).map(s => [s.tag, s])).values()];

describe('solides fins à pleine vitesse (B325)', () => {
  for (const tag of ['mat', 'balpost']) it(`moto désaxée contre ${tag} : aucun passage au travers`, () => {
    const sh = STATICS.find(s => s.tag === tag)!; if (sh.kind !== 'circle') throw new Error();
    let traverse = 0, total = 0;
    for (let i = -10; i <= 10; i++) for (let j = 0; j < 21; j++) {
      const r = passe(MOTO_CAR, true, sh, Math.PI / 2, i / 10 * (0.42 + sh.r - 0.02), j / 21);
      total++; if (r.choc === 0 && r.max > 0.04) traverse++;
    }
    expect(total).toBe(441); expect(traverse).toBe(0);
  });
});

describe('frôlements et mobilier', () => {
  for (const [nom, cfg, fin] of VEHICULES) it(`${nom} : chaque famille d'objets fins, huit caps, désaxée et de biais`, () => {
    const mauvais: string[] = [], essais = new Map<string, number>();
    for (const sh of FINS) for (let d = 0; d < 8; d++) for (let i = -8; i <= 8; i++) for (let j = 0; j < 3; j++) {
      const h = d * Math.PI / 4, demi = sh.kind === 'circle' ? sh.r : Math.abs(Math.sin(h)) * sh.hw + Math.abs(Math.cos(h)) * sh.hh;
      const e = i / 8 * ((fin ? 0.42 : 1) + demi - 0.03), r = passe(cfg, fin, sh, h, e, j / 3);
      if (r.essai) essais.set(sh.tag, (essais.get(sh.tag) ?? 0) + 1);
      if (r.max > 0.05) mauvais.push(`${sh.tag} cap ${d} écart ${e.toFixed(2)} : ${r.max.toFixed(2)} (choc ${r.choc.toFixed(1)})`);
    }
    expect(mauvais.slice(0, 8)).toEqual([]); expect(mauvais.length).toBe(0);
    expect(FINS.filter(s => (essais.get(s.tag) ?? 0) < 50).map(s => s.tag)).toEqual([]);
  });
  it('à côté, rien : 3 cm de jeu ne font aucun choc, 3 cm de recouvrement ne font qu\'un choc léger', () => {
    const sh = STATICS.find(s => s.tag === 'balpost')!; if (sh.kind !== 'circle') throw new Error();
    for (const [, cfg, fin] of VEHICULES) for (let j = 0; j < 20; j++) for (const sens of [-1, 1]) {
      const bord = (fin ? 0.42 : 1) + sh.r;
      const loin = passe(cfg, fin, sh, Math.PI / 2, sens * (bord + 0.03), j / 20);
      expect(loin.choc).toBe(0); expect(loin.devie).toBeLessThan(1e-6);
      const r = passe(cfg, fin, sh, Math.PI / 2, sens * (bord - 0.03), j / 20);
      // repoussée d'au moins quelques millimètres, sans choc fort
      expect(r.devie).toBeGreaterThan(0.0001); expect(r.choc).toBeLessThan(cfg.maxSpeed / 2);
    }
  });
  it('en travers (glissade), un poteau n\'entre pas entre les deux roues', () => {
    const sh = STATICS.find(s => s.tag === 'balpost')!;
    for (const [, cfg, fin] of VEHICULES) {
      const s = makeCar(sh.x - 3, sh.y, Math.PI / 2, fin); s.vx = 12;
      for (let k = 0; k < 60; k++) { stepCar(s, IDLE_INPUT, cfg, DT); expect(s.x).toBeLessThan(sh.x); }
    }
  });
  it('en travers, aux trois vitesses, droite ou de biais : blocs de pierre, muret du camion, bout de balustrade', () => {
    const cas = [...STATICS.filter(s => s.tag === 'bloc'), STATICS.find(s => s.tag === 'truck' && s.kind === 'box' && s.hw === 0.2)!,
      STATICS.find(s => s.tag === 'balpost')!];
    const restes: string[] = []; let essais = 0;
    for (const sh of cas) for (const [nom, cfg0, fin] of VEHICULES) for (const v of [12, 25, cfg0.maxSpeed]) for (const e of [0, 0.05]) for (const biais of [0, 0.2]) for (const sens of [-1, 1]) {
      // sans adhérence ni frottement : la voiture glisse de travers jusqu'à l'objet
      const cfg = { ...cfg0, grip: 0, gripHandbrake: 0, slideGrip: 0, drag: 0, rolling: 0, handbrakeDrag: 0 };
      const demi = sh.kind === 'circle' ? sh.r : sh.hh, s = makeCar(sh.x + e, sh.y - sens * (demi + 4), biais, fin); s.vy = sens * v;
      // départ dans un voisin : essai sans objet
      if (STATICS.some(q => staticGap(q, s.x, s.y) < ecartV(s) + rayonV(s))) continue;
      essais++;
      let pres = 9;
      for (let k = 0; k < 120; k++) { stepCar(s, IDLE_INPUT, cfg, DT); pres = Math.min(pres, staticGap(sh, s.x, s.y)); }
      // le milieu de la voiture n'approche pas l'objet de plus près que son rayon (à la tolérance près)
      if (pres < rayonV(s) - 0.06) restes.push(`${sh.tag} ${sh.x},${sh.y} ${nom} v ${v.toFixed(0)} écart ${e} biais ${biais} sens ${sens} : ${pres.toFixed(2)}`);
    }
    expect(essais).toBeGreaterThan(100);
    expect(restes.slice(0, 6)).toEqual([]); expect(restes.length).toBe(0);
  });
  for (const [nom, cfg, fin] of VEHICULES) it(`${nom} : potelets, bornes et barrières renversés au passage, jamais de loin`, () => {
    const props = makeProps(), bord = (fin ? 0.42 : 1);
    for (const kind of [...new Set(props.map(p => p.kind))]) {
      const q = props.find(p => p.kind === kind)!;
      // barrière : son segment est le long de (dx, dy), on arrive en travers
      const h = q.l > 0 ? Math.atan2(q.dy, q.dx) + Math.PI / 2 : Math.PI / 2, c = Math.cos(h), n = Math.sin(h);
      for (let j = 0; j < 20; j++) for (const [e, attendu] of [[0, 1], [bord + q.r + (q.l > 0 ? q.l : 0) - 0.04, 1], [bord + q.r + q.l + 0.03, 0]]) {
        const seul = [{ ...q, down: false }], v = cfg.maxSpeed, recul = 6 + j / 20 * v * DT;
        const s = makeCar(q.x - c * recul - n * e, q.y - n * recul + c * e, h, fin); s.vx = c * v; s.vy = n * v;
        let fois = 0;
        for (let k = 0; k < 40 && !fois && (s.x - q.x) * c + (s.y - q.y) * n < 4; k++) {
          // hors de stepCar, ligne droite : le mobilier seul est en cause, pas le décor autour
          s.ax = s.x; s.ay = s.y; s.x += s.vx * DT; s.y += s.vy * DT;
          carVsProps(s, cfg, seul, () => { fois++; });
        }
        expect(fois, `${kind} écart ${e.toFixed(2)} phase ${j}`).toBe(attendu);
      }
    }
  });
  it('une voiture replacée ne renverse rien entre les deux positions', () => {
    const q = makeProps()[0], s = makeCar(q.x + 20, q.y, 0); s.ax = q.x - 20; s.ay = q.y; s.vx = 30;
    carVsProps(s, DEFAULT_CAR, [{ ...q }], () => { throw new Error('renversé'); });
  });
});
