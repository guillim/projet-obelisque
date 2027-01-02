// T1431 : lâcher un maintien au premier pas (étape BRAS de maintiens.ts) ne crée aucun itérateur. Le compilateur optimisant de V8 est
// coupé pour ce fichier, comme dans arc-pierre-alloc : une fois le code chaud, l'itérateur d'un `for…of` disparaît et la jauge ne le
// voit plus, alors que le jeu le paie tant que le code ne l'est pas.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
const v8 = await import(/* @vite-ignore */ 'node:v8' as string) as { setFlagsFromString(drapeau: string): void };
import { banc, type Banc } from './banc-pose';
import { objets } from './jauge-alloc';
import type { Pose } from '../src/people';

v8.setFlagsFromString('--no-turbofan'); v8.setFlagsFromString('--no-maglev');
afterAll(() => { v8.setFlagsFromString('--turbofan'); });

let b: Banc, T = 0;
beforeAll(async () => { b = await banc(1); });
// un cycle : deux secondes arrêté dans le maintien, puis une demi-seconde de marche pendant laquelle les bras le lâchent
const CYCLE = 150, ARRET = 120;
const marcheur = (maintien: number): (() => void) => {
  const q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, maintien } as Pose; let n = 0;
  T += 100;
  return () => { const marche = n % CYCLE >= ARRET; q.speed = marche ? 1.4 : 0; if (marche) q.x += q.speed / 60; T += 1 / 60; n++; b.P.pose(0, q, T); };
};

describe('T1431 : les bras lâchent un maintien sans rien créer', () => {
  it('mains sur les hanches, puis le premier pas : aucun itérateur', () => {
    // témoin : l'étape BRAS travaille bien (huit os par image du lâcher), ce qu'elle ne fait pas en appui simple (rang 0)
    const melanges = (maintien: number): number => {
      const f = marcheur(maintien), espion = vi.spyOn(THREE.Quaternion.prototype, 'slerp');
      for (let i = 0; i < 2 * CYCLE; i++) f();
      const appels = espion.mock.calls.length; espion.mockRestore(); return appels;
    };
    expect(melanges(7) - melanges(0)).toBeGreaterThan(8 * 40);
    const r = objets(marcheur(7), 2 * CYCLE, 2 * CYCLE);
    for (const nom of ['next', 'values']) expect(r.par.get(nom) ?? 0, `${nom} : ${r.ou}`).toBeLessThan(0.01);
  });
});
