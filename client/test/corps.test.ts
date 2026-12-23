// Corps en mouvement (T124), sans navigateur : le rendu des personnages posé image par image sur le banc de test/banc-pose.ts.
// B310 : la foulée d'une personne arrêtée reste aux pieds côte à côte ; B316 : début du coup de batte, main gauche ; B263 : cap dessiné
// d'une prise au sol lancée en plein demi-tour et d'une personne téléportée. T124_MESURE=1 affiche les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, joueur, retard, type Banc, type Image } from './banc-pose';
import { B } from '../src/personnages/squelette';
import { BATTE_IMPACT } from '@shared/dommages';
import type { Pose } from '../src/people';

const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), CAP = 66, R: Record<string, number> = {};
let b: Banc;
beforeAll(async () => { b = await banc(4); }, 60000);
const note = (k: string, v: number) => { R[k] = v; if (process.env.T124_MESURE) console.log(`T124 ${k} : ${v.toFixed(4)}`); return v; };

describe('B310 : foulée à l\'arrêt', () => {
  it('60 personnes arrêtées (debout depuis le début, ou après 3 s de marche) : la foulée reste aux pieds côte à côte', () => {
    const { P } = b; let rnd = 12345, tournent = 0; const al = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, repos = new Set<string>();
    for (let c = 0; c < 60; c++) {
      P.hide(0); P.look(0, 1, 0x808080); P.debug(0, 0);
      let x = (al() - 0.5) * 300, y = (al() - 0.5) * 300, v = 0, t = 100 + c * 50; const h = al() * 6.28, vu = new Set<string>();
      for (let k = 0; k < 60 * 14; k++) {
        v += Math.max(-4 / 60, Math.min(4 / 60, (c % 2 === 0 && k > 30 && k < 200 ? 1.4 : 0) - v));
        x += v * Math.cos(h) / 60; y += v * Math.sin(h) / 60; t += 1 / 60;
        P.pose(0, { x, y, h, phase: 0, speed: v }, t);
        if (k >= 600) vu.add(P.foulee(0).toFixed(6));
      }
      if (vu.size > 1) tournent++; else repos.add([...vu][0]);
    }
    P.hide(0);
    // avant T124 : 39 des 60 tournaient encore 10 s après l'arrêt
    expect(note('B310 foulees qui tournent sur 60', tournent)).toBe(0);
    for (const r of repos) expect(['0.250000', '0.750000']).toContain(r);
  });
});
