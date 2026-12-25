// T98 (B220) : le vrai bouton CÂLIN (jeu/calins.ts, hug()) refuse tant que je me relève, comme un promeneur, sans dépenser le délai.
import { describe, expect, it, vi } from 'vitest';
import { makeBody } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { setNearPlayer } from '../src/jeu/etat';

const M = vi.hoisted(() => ({}) as Record<string, any>);
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
vi.mock('../src/jeu/voiture', () => ({ driving: 0, mode: 'foot', myState: () => ({}) }));
vi.mock('../src/jeu/coups', () => ({ bodyOf: (k: number) => (k >= 0 ? M.peds[k] : M.meBody), K_ME: -2, keyOfHug: (id: number) => (id <= -1000 ? -1000 - id : -2), NOBODY: -9 }));
vi.mock('../src/jeu/plaquage', () => ({ canAct: () => true, knockKey: rien }));
vi.mock('../src/jeu/pnj', () => ({ NPC_BLEND: 0.3 }));
vi.mock('../src/jeu/escalade', () => ({ garde: rien, niveauDistant: () => true, pasDe: () => undefined }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/foule', () => ({ promote: () => -1 }));
vi.mock('../src/input', () => ({ releaseAll: rien }));
vi.mock('../src/audio', () => ({ thud: rien, whoosh: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1, roster: new Map() }, sendBalloon: rien, sendHug: rien, sendNpc: rien, sendState: rien }));

import { hug, hugCd, hugPair } from '../src/jeu/calins';

describe('B220 : pas de câlin pendant que je me relève', () => {
  it('refusé à tilt 1, accepté debout', () => {
    const me = makeBody(makeWalker(0, 0, 0)), p = makeBody(makeWalker(0.8, 0, Math.PI));
    Object.assign(M, { meBody: me, walker: me.st, peds: [p], promo: [], PED_AMB: 1, PED_N: 1, minds: [{ fr: 0, mode: 0, pers: { caractere: 0, souvenirs: [] } }] });
    setNearPlayer(-1000);
    me.tilt = 1; hug();
    expect(hugPair.size).toBe(0);
    expect(hugCd).toBe(0);
    me.tilt = 0; setNearPlayer(-1000); hug();
    expect(hugPair.get(1)).toBe(-1000);
  });
});
