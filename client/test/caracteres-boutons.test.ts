// Les vrais boutons jusqu'aux personnages (T856e) : la roue des émoticônes (jeu/emoticones.ts) et le klaxon (jeu/hud.ts) remplissent ce
// que leur conduite lit (`Entree`). Tout le reste de la page est remplacé par du vide.
import { describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ roue: null as null | ((e: number) => void), ecoutes: new Map<string, () => void>() }));
vi.mock('../src/emotes', () => ({ buildEmotes: () => ({ atlas: null, show: () => {}, update: () => {} }), initEmoteWheel: (_a: unknown, choisit: (e: number) => void) => { page.roue = choisit; return {}; } }));
vi.mock('../src/net', () => ({ net: { id: 1, online: false }, sendEmote: () => {}, claim: () => {}, revenir: () => {}, sendState: () => {} }));
vi.mock('../src/jeu/monde', () => ({
  el: (id: string) => ({ addEventListener: (type: string, f: () => void) => { page.ecoutes.set(`${id} ${type}`, f); } }),
  camera: {}, cars: [], meBody: {}, PED_AMB: 36, PED_N: 0, peds: [], pedSt: [], people: {}, promo: [], scene: {}, shown: () => false, SLOT_ME: 0, SLOT_PED: 0, walker: { x: 0, y: 0 }, lap: {}, sx0: 0, sy0: 0,
}));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, leaveCarTo: () => {} }));
vi.mock('../src/jeu/calins', () => ({ PEDK: (i: number) => i, pedOfHug: () => -1, remoteVisuals: new Map(), hugged: new Map(), JOUEUR: '', lulled: () => false, lullFrom: '', PASSANT: '' }));
vi.mock('../src/jeu/etat', () => ({ nowMs: 5000, started: true }));
vi.mock('../src/jeu/emus', () => ({ marquer: () => {} }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/pas', () => ({ coinBest: null, coinCount: 0, coinDoneAt: 0, coinT0: 0 }));
vi.mock('../src/jeu/actions', () => ({ hudActions: () => {} }));
vi.mock('../src/jeu/looping', () => ({ hudLooping: () => {} }));
vi.mock('../src/jeu/records', () => ({ absolu: () => null, neuf: {} }));
vi.mock('../src/jeu/langue', () => ({ LANGUE: 'fr', t: (k: string) => k }));

import { E_HELLO } from '@shared/emote';
import { entree } from '../src/jeu/caracteres';
import '../src/jeu/emoticones';
import '../src/jeu/hud';

describe('les vrais boutons', () => {
  it('👋 choisi dans la roue : les personnages le voient', () => {
    entree.emote = -1; page.roue!(E_HELLO); expect(entree.emote).toBe(E_HELLO);
  });
  it('le bouton du klaxon : le taxi l\'entend', () => {
    entree.klaxon = 0; page.ecoutes.get('horn pointerdown')!(); expect(entree.klaxon).toBe(1);
  });
});
