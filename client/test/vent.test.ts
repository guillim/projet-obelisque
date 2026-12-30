// Le vent de la tempête du campement (vent.ts) : des voix tenues, créées à l'entrée à portée ; ensuite aucun nœud (pas même pour les
// claquements) ; tout arrêté et débranché à la sortie. Contexte audio factice qui compte les nœuds (modèle : techno.test.ts).
import { describe, expect, it } from 'vitest';
import { majVent, ventSouffle, VENT } from '../src/vent';

function faux() {
  const n = { noeuds: 0, departs: 0, arrets: 0, debranches: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const tous: { onended: null | (() => void) }[] = [];
  const noeud = (o: object = {}) => { n.noeuds++; const x = { connect: (d: unknown) => d, disconnect: () => { n.debranches++; }, start: () => { n.departs++; }, stop: () => { n.arrets++; }, onended: null as null | (() => void), ...o }; tous.push(x); return x; };
  const ctx = { currentTime: 0, destination: {}, createGain: () => noeud({ gain: param() }), createOscillator: () => noeud({ frequency: param() }),
    createBiquadFilter: () => noeud({ type: 'lowpass', frequency: param(), Q: param() }), createBufferSource: () => noeud({ buffer: null, loop: false, playbackRate: param() }),
    createDelay: () => noeud({ delayTime: param() }), createStereoPanner: () => noeud({ pan: param() }) };
  return { n, ctx, son: { ctx: ctx as unknown as BaseAudioContext, bruit: {} as AudioBuffer }, fins: () => { for (const x of tous) { const f = x.onended; x.onended = null; f?.(); } } };
}

describe('le vent de la tempête', () => {
  it('rien hors de portée ; des voix tenues à l\'entrée, aucun nœud ensuite, même en claquant ; tout débranché à la sortie, deux fois de suite', () => {
    const f = faux(); let t = 0;
    const jouer = (s: number, w: (t: number) => number, d: number) => { for (let i = 0; i < s * 60; i++) { t += 1 / 60; f.ctx.currentTime = t; majVent(w(t), 0.5 + 0.5 * Math.sin(t * 2), d, f.son); } };
    jouer(3, () => 0.5, VENT.portee + 5); expect(f.n.noeuds).toBe(0); expect(ventSouffle()).toBe(false);
    for (let tour = 0; tour < 2; tour++) {
      const avant = f.n.noeuds;
      jouer(0.1, () => 1, 5); const crees = f.n.noeuds - avant; expect(crees).toBeGreaterThan(10); expect(ventSouffle()).toBe(true);
      jouer(20, t => 0.65 + 0.35 * Math.sin(t), 5);   // rafales (le vent ne tombe pas à zéro) : des claquements, mais aucun nœud
      expect(f.n.noeuds - avant).toBe(crees);
      jouer(0.1, () => 1, VENT.portee + 1); expect(ventSouffle()).toBe(false);
      f.fins(); expect(f.n.debranches).toBeGreaterThanOrEqual(f.n.noeuds - 0);
      expect(f.n.arrets).toBe(f.n.departs);
    }
  });
});
