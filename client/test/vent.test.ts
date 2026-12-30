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

  // §12 : un haut-parleur de téléphone ne rend presque rien sous 200 Hz. Le contexte factice garde le graphe tel que vent.ts le monte
  // (gains, filtres, branchements, modulations) ; la puissance de chaque source de bruit blanc (aplatie jusqu'à sa vitesse × Nyquist)
  // passe par ses filtres, aux formules des biquads de Web Audio (RBJ ; Q en dB pour passe-bas et passe-haut).
  it('au moins 60 % de l\'énergie au-dessus de 200 Hz, rafale nulle, moyenne et pleine', () => {
    const SR = 48000;
    type N = { genre: string; out: N[]; gain?: P; type?: string; frequency?: P; Q?: P; playbackRate?: P };
    type P = { value: number; mods: N[] };
    const param = (v = 0): P & Record<string, unknown> => { const p = { value: v, mods: [] as N[],
      setValueAtTime(x: number) { p.value = x; }, linearRampToValueAtTime(x: number) { p.value = x; }, exponentialRampToValueAtTime(x: number) { p.value = x; },
      setTargetAtTime(x: number) { p.value = x; }, cancelScheduledValues() {} }; return p; };
    const noeud = (genre: string, o: object = {}): N => {
      const x = { genre, out: [] as N[], start() {}, stop() {}, disconnect() {}, onended: null,
        connect(d: N | P) { if ('mods' in d) d.mods.push(x as unknown as N); else x.out.push(d); return d; }, ...o };
      return x as unknown as N;
    };
    const dest = noeud('dest'), sources: N[] = [];
    const ctx = { currentTime: 0, sampleRate: SR, destination: dest, createGain: () => noeud('gain', { gain: param(1) }), createOscillator: () => noeud('osc', { frequency: param() }),
      createBiquadFilter: () => noeud('filtre', { type: 'lowpass', frequency: param(350), Q: param(1) }), createDelay: () => noeud('passe', { delayTime: param() }),
      createStereoPanner: () => noeud('passe', { pan: param() }),
      createBufferSource: () => { const s = noeud('source', { buffer: null, loop: false, playbackRate: param(1) }); sources.push(s); return s; } };
    const son = { ctx: ctx as unknown as BaseAudioContext, bruit: {} as AudioBuffer };
    // |H|² d'un biquad à la fréquence f
    const h2 = (n: N, f: number) => {
      const w0 = 2 * Math.PI * n.frequency!.value / SR, c = Math.cos(w0), q = n.Q!.value, al = n.type === 'bandpass' ? Math.sin(w0) / (2 * q) : Math.sin(w0) / (2 * 10 ** (q / 20));
      const b = n.type === 'lowpass' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : n.type === 'highpass' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al], a = [1 + al, -2 * c, 1 - al];
      const w = 2 * Math.PI * f / SR, ev = (k: number[]) => { const re = k[0] + k[1] * Math.cos(w) + k[2] * Math.cos(2 * w), im = -k[1] * Math.sin(w) - k[2] * Math.sin(2 * w); return re * re + im * im; };
      return ev(b) / ev(a);
    };
    // carré moyen d'un gain : sa valeur, plus la moitié du carré de chaque modulation sinusoïdale (oscillateur d'amplitude 1 → gains)
    const ampli = (n: N): number => n.genre === 'osc' ? 1 : n.genre === 'gain' ? n.gain!.value * Math.max(0, ...n.gain!.mods.map(ampli)) : 0;
    const carre = (n: N) => n.gain!.value ** 2 + n.gain!.mods.reduce((s, m) => s + ampli(m) ** 2 / 2, 0);
    const chemins = (n: N, pris: N[]): N[][] => n === dest ? [pris] : n.out.flatMap(d => chemins(d, [...pris, d]));
    const energie = () => {
      let bas = 0, tout = 0;
      for (const s of sources) {
        const haut = Math.min(SR / 2, s.playbackRate!.value * SR / 2);
        for (const ch of chemins(s, [])) {
          const g = ch.filter(n => n.genre === 'gain').reduce((k, n) => k * carre(n), 1), F = ch.filter(n => n.genre === 'filtre');
          for (let f = 5; f < haut; f += 10) { const e = g * F.reduce((k, n) => k * h2(n, f), 1) / haut; tout += e; if (f < 200) bas += e; }
        }
      }
      return 1 - bas / tout;
    };
    let t = 0;
    for (const r of [0, 0.5, 1]) {
      for (let i = 0; i < 30; i++) { t += 1 / 60; ctx.currentTime = t; majVent(1, r, 5, son); }
      expect(sources.length).toBe(3); const k = energie();
      expect(k, `rafale ${r} : ${(k * 100).toFixed(1)} % au-dessus de 200 Hz`).toBeGreaterThanOrEqual(0.6);
    }
    majVent(1, 0.5, VENT.portee + 1, son);
  });
});
