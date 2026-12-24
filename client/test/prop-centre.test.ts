// B298 : un pas qui finit exactement au centre d'une borne ou d'un accessoire ne laisse jamais le corps dedans.
import { describe, expect, it } from 'vitest';
import { makePeds, stepPeds, BODY_R, type Ped } from '@shared/peds';
import { makeProps, pushFromProps, propNearest, type Prop } from '@shared/world';
import { beginKick, beginPunch } from '@shared/actor';
import { kickStep } from '@shared/kick';
import { punchStep } from '@shared/punch';
import { stepPied } from '@shared/escalade';
import { DEFAULT_WALKER } from '@shared/walker';

const DT = 1 / 60;
const libre = (p: Ped) => { Object.assign(p, { wait: 9, down: 0, stag: 0 }); return p; };
const borne = (x: number, y: number, l = 0, h = 0): Prop => ({ ...makeProps().find(p => p.kind === 2)!, x, y, l, h });
const ecart = (q: Prop, s: { x: number; y: number }) => { const n = { x: 0, y: 0 }; propNearest(q, s.x, s.y, n); return Math.hypot(s.x - n.x, s.y - n.y); };

describe('B298 : pas qui finit au centre d\'un obstacle', () => {
  // recul du coup de pied (cible devant, trop près) et pas en avant du poing
  const gestes = [
    { nom: 'recul du pied', tx: 0.6, fin: kickStep(0, 30, 0.6, 30), begin: beginKick },
    { nom: 'avance du poing', tx: 1.7, fin: punchStep(0, 30, 1.7, 30), begin: beginPunch },
  ];
  for (const g of gestes) for (const moi of [false, true]) it(`${g.nom}, ${moi ? 'joueur' : 'promeneur'} : il sort du côté d'où il vient`, () => {
    expect(Math.abs(g.fin.x)).toBeGreaterThan(0.1);
    const q = borne(g.fin.x, g.fin.y), p = libre(makePeds(1)[0]), rad = moi ? 0.42 : BODY_R;
    Object.assign(p.st, { x: 0, y: 30, vx: 0, vy: 0, h: 0 }); g.begin(p, g.tx, 30);
    const h = { conduit: false, percute() {}, repousse() {}, vol() {}, gele: false };
    for (let i = 0; i < 40; i++) {
      p.wait = 9;
      if (moi) stepPied(p, false, 0, 0, DEFAULT_WALKER, [], [q], h, DT); else stepPeds([p], [], DT, undefined, [q]);
    }
    expect(ecart(q, p.st)).toBeGreaterThan(q.r + rad - 0.01);
    expect(Math.sign(p.st.x - q.x)).toBe(Math.sign(0 - q.x));
  });
  it('sans départ connu : à rebours de la vitesse, sinon dans le dos ; obstacle allongé : par le travers', () => {
    const q = borne(5, 5), v = { x: 5, y: 5, vx: 2, vy: 0, h: 0 }, dos = { x: 5, y: 5, h: Math.PI / 2 };
    pushFromProps([q], v, 0.4); expect(v.x).toBeCloseTo(5 - q.r - 0.4, 6); expect(v.vx).toBe(2);
    pushFromProps([q], dos, 0.4); expect(dos.y).toBeCloseTo(5 - q.r - 0.4, 6);
    const barre = borne(0, 0, 1, 0), s = { x: 0.5, y: 0, h: 0 };
    pushFromProps([barre], s, 0.4); expect(ecart(barre, s)).toBeCloseTo(barre.r + 0.4, 6);
  });
});
