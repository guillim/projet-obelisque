// T120 (B197) : quelqu'un de la foule qui prend un corps complet près de la caméra reprend son maintien à l'endroit de la boucle
// où le corps de foule le laisse (Pose.maintienT), au lieu de l'endroit que donne l'horloge de la pose ; et qui sort de la foule
// sous un coup garde l'endroit de sa foulée. Même code de pose que le jeu (banc-pose.ts), sans navigateur.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { maintienDe } from '../src/personnages/foule';
import type { Pose } from '../src/personnages/couche';

const HAND = [9, 13], PARLE = maintienDe(4), ATTENTE = maintienDe(3);
let b: Banc;
beforeAll(async () => { b = await banc(2); });
const mains = (J: Float32Array) => HAND.flatMap(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
const ecart = (a: number[], c: number[]) => Math.max(...[0, 3].map(q => Math.hypot(a[q] - c[q], a[q + 1] - c[q + 1], a[q + 2] - c[q + 2])));
const debout = (o: Partial<Pose>): Pose => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, loin: true, ...o });
/** Mains (par rapport au bassin) de quelqu'un qui entre à l'instant t de l'horloge de la pose. */
function entre(t: number, o: Partial<Pose>): number[] {
  const { P, J } = b; P.look(0, 0, 0x808080); P.entree(0); P.probe(0); P.pose(0, debout(o), t);
  return mains(J);
}

describe('maintien repris où le corps de foule le laisse (B197)', () => {
  it('à l\'entrée, la pose ne dépend que de l\'endroit de la boucle, pas de l\'horloge de la pose', () => {
    let lu = 0, horloge = 0;
    for (const f of [0.05, 0.3, 0.55, 0.8]) {
      const a = entre(100, { maintien: PARLE, maintienT: f }), c = entre(137.3, { maintien: PARLE, maintienT: f });
      expect(ecart(a, c)).toBeLessThan(1e-4);
      lu = Math.max(lu, ecart(a, entre(100, { maintien: PARLE, maintienT: f + 0.21 })));
    }
    // témoin : sans l'endroit imposé, la même entrée à deux instants donne deux poses (le défaut de B197)
    for (const t of [100, 101.7, 103.1]) horloge = Math.max(horloge, ecart(entre(t, { maintien: PARLE }), entre(t + 37.3, { maintien: PARLE })));
    console.log(`B197 : mains selon l'endroit de la boucle ${(100 * lu).toFixed(1)} cm, selon l'horloge sans lui ${(100 * horloge).toFixed(1)} cm`);
    expect(lu).toBeGreaterThan(0.03);
    expect(horloge).toBeGreaterThan(0.03);
  });

  it('entrer au milieu de la boucle donne la pose de qui y était déjà', () => {
    const { P, J } = b, T = 5.2;
    for (const f1 of [0.3, 0.75]) {
      P.look(0, 0, 0x808080); P.entree(0); P.probe(0);
      let t = 200; const u0 = f1 - 3 / T;
      for (let k = 0; k <= 360; k++, t += 1 / 120) P.pose(0, debout({ maintien: PARLE, maintienT: (u0 + k / 120 / T + 1) % 1 }), t);
      const suivi = mains(J);
      expect(ecart(suivi, entre(t, { maintien: PARLE, maintienT: f1 }))).toBeLessThan(0.005);
    }
  });

  it('un changement de maintien dont la boucle change de durée ne fait pas sauter la boucle quittée', () => {
    const { P, J } = b;
    // parle (boucle de 5,2 s) puis attente (6,5 s) : l'endroit imposé saute de dph au changement, comme dans shared/ambiance.ts
    const saut = (hz: number, dph: number): number => {
      P.look(0, 0, 0x808080); P.entree(0); P.probe(0);
      let t = 300, m = 0, prev: number[] | null = null;
      for (let k = 0; k < 4 * hz; k++, t += 1 / hz) {
        const parle = k < 2 * hz, s = k / hz;
        P.pose(0, debout({ maintien: parle ? PARLE : ATTENTE, maintienT: parle ? (0.2 + s / 5.2) % 1 : (0.2 + dph + s / 6.5) % 1 }), t);
        const cur = mains(J); if (prev && k >= 2 * hz - 2) m = Math.max(m, ecart(cur, prev)); prev = cur;
      }
      return m;
    };
    for (const hz of [60, 120]) {
      const temoin = saut(hz, 0), avec = Math.max(saut(hz, 0.37), saut(hz, 0.61));
      console.log(`B197 : passage parle → attente à ${hz} Hz, ${(100 * temoin).toFixed(2)} cm par image sans saut de boucle, ${(100 * avec).toFixed(2)} avec`);
      expect(avec).toBeLessThan(temoin * 1.25 + 0.002);
    }
  });

  it('qui sort de la foule garde l\'endroit de sa foulée', () => {
    const { P } = b;
    P.look(0, 0, 0x808080); P.look(1, 1, 0x808080); P.entree(0, 0.37);
    let t = 400; for (let k = 0; k < 90; k++, t += 1 / 60) P.pose(0, { x: 0, y: k * 1.3 / 60, h: Math.PI / 2, phase: 0, speed: 1.3, loin: true }, t);
    const f = P.foulee(0); P.entree(1, f); P.pose(1, { x: 0, y: 2, h: Math.PI / 2, phase: 0, speed: 1.3 }, t);
    expect(Math.abs(P.foulee(1) - f)).toBeLessThan(1e-6);
    expect(Math.abs(f - 0.37)).toBeGreaterThan(0.05);
    // le fil du jeu : promote() donne à la place de promeneur la foulée lue par concertView.pas, et concert.ts l'endroit de la boucle
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    expect(src('../src/jeu/foule.ts')).toMatch(/people\.entree\(SLOT_PED \+ p, concertView\.pas\(i\)\)/);
    // trois endroits posent quelqu'un de la foule : ambiance, public, et public qui sort (specPose, T242)
    expect(src('../src/concert.ts').match(/maintienT = phArret\(i, t\)/g)?.length).toBe(3);
  });
});
