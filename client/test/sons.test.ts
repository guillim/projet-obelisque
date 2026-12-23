// T116 : sons des corps. Faux contexte audio (aucun son ici : seuls les déclenchements et les gains programmés sont vérifiés),
// guet sur des scènes écrites, puis sur le corps réellement posé (banc-pose) : le son part quand le pied dessiné touche.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { banc } from './banc-pose';
import { creerGuet, type Sorties } from '../src/guet';

interface Evenement { quoi: string; v: number; t: number }
class Param {
  ev: Evenement[] = [];
  private x = 0;
  set value(v: number) { this.x = v; }
  get value() { return this.x; }
  setValueAtTime(v: number, t: number) { this.ev.push({ quoi: 'set', v, t }); }
  linearRampToValueAtTime(v: number, t: number) { this.ev.push({ quoi: 'lin', v, t }); }
  exponentialRampToValueAtTime(v: number, t: number) { this.ev.push({ quoi: 'exp', v, t }); }
  setTargetAtTime(v: number, t: number) { this.ev.push({ quoi: 'vers', v, t }); }
  cancelScheduledValues(t: number) { this.ev.push({ quoi: 'annule', v: 0, t }); }
}
let noeuds: Noeud[] = [];
class Noeud {
  gain = new Param(); frequency = new Param(); Q = new Param();
  buffer: unknown; loop = false; type = ''; vers: unknown[] = [];
  constructor(public genre: string) { noeuds.push(this); }
  connect<T>(n: T): T { this.vers.push(n); return n; }
  start() {}
  stop() {}
}
class Contexte {
  currentTime = 10; sampleRate = 100; destination = {};
  createGain() { return new Noeud('gain'); }
  createBiquadFilter() { return new Noeud('filtre'); }
  createOscillator() { return new Noeud('osc'); }
  createBufferSource() { return new Noeud('source'); }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  resume() { return Promise.resolve(); }
}
const gains = () => noeuds.filter(n => n.genre === 'gain');
const cretes = (n: Noeud) => n.gain.ev.filter(e => e.quoi === 'lin').map(e => e.v);
const toutes = () => gains().flatMap(cretes);

describe('voix (audio-corps.ts, ouvert par audio.ts)', () => {
  beforeEach(() => { noeuds = []; vi.resetModules(); (globalThis as unknown as { window: unknown }).window = { AudioContext: Contexte }; });
  const ouvrir = async () => { const a = await import('../src/audio'), c = await import('../src/audio-corps'); return { a, c }; };

  it('rien avant le déblocage du son, et aucun nœud créé en jouant', async () => {
    const { a, c } = await ouvrir();
    c.pasSon('road', 1, 0); c.chuteSon(1); c.murmure(1);
    expect(noeuds.length).toBe(0);
    a.unlockAudio();
    expect(c.corpsPret()).toBe(true);
    const n = noeuds.length;
    for (let i = 0; i < 200; i++) { c.pasSon('walk', 1, 1); c.chuteSon(1); c.murmure(Math.random()); }
    expect(noeuds.length).toBe(n);
    // les voix de pas et de chute, et elles seules, ont sonné
    expect(gains().filter(g => cretes(g).length).length).toBe(c.VOIX_PAS + c.VOIX_CHUTE);
  });
  it('volumes sous le choc sourd (0,5), plus forts en courant, nuls trop loin', async () => {
    const { a, c } = await ouvrir(); a.unlockAudio();
    c.pasSon('road', 0.04, 0); c.chuteSon(-1);
    expect(toutes()).toEqual([]);
    c.pasSon('road', 1, 0); c.pasSon('road', 3, 1); c.chuteSon(7);
    expect(toutes().sort((x, y) => x - y)).toEqual([c.PAS_VOL, c.PAS_VOL + c.PAS_COURSE, c.CHUTE_VOL]);
    expect(c.CHUTE_VOL).toBeLessThan(0.5);
  });
  it('le timbre suit le sol', async () => {
    const { a, c } = await ouvrir(); a.unlockAudio();
    const hz = () => noeuds.filter(n => n.genre === 'filtre').flatMap(n => n.frequency.ev).filter(e => e.quoi === 'set').map(e => e.v);
    c.pasSon('road', 1, 0); const route = hz()[0];
    c.pasSon('island', 1, 0); const dalle = Math.max(...hz());
    expect(dalle).toBeGreaterThan(route * 1.8);
  });
  it('la rumeur monte avec le niveau et le mute du jeu fait tout taire', async () => {
    const { a, c } = await ouvrir(); a.unlockAudio();
    const vise = () => gains().flatMap(g => g.gain.ev.filter(e => e.quoi === 'vers')).map(e => e.v);
    c.murmure(0.5); c.murmure(3);
    expect(vise()).toEqual([c.RUMEUR_VOL * 0.5, c.RUMEUR_VOL]);
    c.pasSon('road', 1, 0); c.chuteSon(1);
    a.muteAudio();
    const coupes = gains().filter(g => g.gain.ev.some(e => e.quoi === 'annule') && g.gain.ev.slice(-1)[0].v === 0 && g.gain.ev.slice(-1)[0].quoi === 'set');
    expect(coupes.length).toBe(c.VOIX_PAS + c.VOIX_CHUTE + 1);
  });
});

function ecoute() {
  const pas: number[][] = [], chutes: number[] = [];
  const s: Sorties = { pas: (x, _y, vol) => pas.push([x, vol]), chute: v => chutes.push(v) };
  return { g: creerGuet(16, s), pas, chutes };
}
/** n images à 60 Hz d'une personne (place i) qui marche à 1,4 m/s à partir de x, à y mètres de l'écouteur. */
function marche(g: ReturnType<typeof creerGuet>, gens: { i: number; y: number; moi?: boolean }[], n: number, depuis = 0, x0 = 0) {
  for (let k = depuis; k < depuis + n; k++) {
    g.debut(1 / 60, x0 + k * 1.4 / 60, 0);
    for (const p of gens) g.voir(p.i, x0 + k * 1.4 / 60, p.y, (k / 66) % 1, 0, true, false, !!p.moi);
    g.fin();
  }
}

describe('guet (guet.ts)', () => {
  it('deux pas par foulée pour moi, rien à l\'arrêt', () => {
    const { g, pas } = ecoute();
    marche(g, [{ i: 0, y: 0, moi: true }], 660);
    expect(pas.length).toBeGreaterThanOrEqual(19); expect(pas.length).toBeLessThanOrEqual(20);
    const n = pas.length;
    for (let k = 0; k < 200; k++) { g.debut(1 / 60, 0, 0); g.voir(0, 15, 0, (k / 66) % 1, 0, true, false, true); g.fin(); }
    expect(pas.length).toBeLessThanOrEqual(n + 1);
  });
  it('seuls les deux plus proches se font entendre, moins fort, et personne au-delà de la portée', () => {
    const { g, pas } = ecoute();
    marche(g, [{ i: 1, y: 9 }, { i: 2, y: 3 }, { i: 3, y: 6 }, { i: 4, y: 40 }], 660);
    const vols = [...new Set(pas.map(p => p[1].toFixed(2)))].sort();
    expect(vols).toEqual([(0.6 * (1 - 6 / 12)).toFixed(2), (0.6 * (1 - 3 / 12)).toFixed(2)]);
    expect(pas.length).toBeLessThanOrEqual(40);
    const loin = ecoute(); marche(loin.g, [{ i: 1, y: 13 }], 660);
    expect(loin.pas).toEqual([]);
  });
  it('ni téléportation, ni pause, ni réapparition ne sonnent', () => {
    const { g, pas, chutes } = ecoute();
    for (let k = 0; k < 120; k++) {
      // saut de 30 m à chaque image, puis images séparées d'une seconde, puis une image sur deux cachée
      g.debut(1 / 60, k * 30, 0); g.voir(0, k * 30, 0, (k / 7) % 1, k % 2 ? 1.5 : 0, true, false, true); g.fin();
      g.debut(1, 0, 0); g.voir(1, k * 0.5, 0, (k / 7) % 1, k % 2 ? 1.5 : 0, true, false, true); g.fin();
    }
    for (let k = 0; k < 120; k++) { g.debut(1 / 60, 0, 0); if (k % 2) g.voir(2, k * 0.02, 0, (k / 7) % 1, k % 4 === 1 ? 1.5 : 0, true, false, true); g.fin(); }
    expect(pas).toEqual([]); expect(chutes).toEqual([]);
  });
  it('une chute sonne une fois, la même pour tous, atténuée par la distance ; pas celle d\'une prise au sol', () => {
    const { g, chutes } = ecoute();
    const img = (tilt: number, muet = false) => { g.debut(1 / 60, 0, 0); g.voir(0, 0, 0, 0, tilt, true, muet, true); g.voir(1, 10, 0, 0, tilt, true, muet, false); g.fin(); };
    img(0);
    // il tombe, le cap du couchage tremble autour du seuil, il reste à terre
    for (const t of [0.3, 0.9, 1.3, 1.15, 1.25, 1.57, 1.57, 1, 0.7, 1.4]) img(t);
    expect(chutes).toEqual([1, 1 - 10 / 25]);
    img(0.2); img(1.4);
    expect(chutes.length).toBe(4);
    img(0); img(1.57, true); img(1.57); img(1.57);
    expect(chutes.length).toBe(4);
  });
  it('en l\'air ou à terre, les pieds ne sonnent pas', () => {
    const { g, pas } = ecoute();
    for (let k = 0; k < 300; k++) { g.debut(1 / 60, 0, 0); g.voir(0, k * 0.02, 0, (k / 66) % 1, 0, false, false, true); g.voir(1, k * 0.02, 1, (k / 66) % 1, 1.5, true, false, false); g.fin(); }
    expect(pas).toEqual([]);
  });
});

describe('accord avec les pieds dessinés (banc-pose)', () => {
  it('chaque pose de pied dessinée a son pas, à moins de 70 ms, à la marche comme en courant', async () => {
    const { P, J } = await banc(1);
    let pire = 0;
    for (const v of [1.4, 3, 6]) for (const pf of [0, 3]) {
      const dits: number[] = []; let t = 0;
      const g = creerGuet(1, { pas: () => dits.push(t), chute: () => {} });
      P.hide(0); P.look(0, pf, 0x808080);
      const bas: [number[], number[]] = [[], []], temps: number[] = [];
      for (let k = 0; k < 420; k++) {
        t = k / 60; const x = v * t;
        P.probe(0); P.pose(0, { x, y: 0, h: 0, phase: 0, speed: v }, 100 + v * 50 + t);
        g.debut(1 / 60, x, 0); g.voir(0, x, 0, P.foulee(0), 0, true, false, true); g.fin();
        // cheville et avant du pied, de chaque côté (mêmes os que banc-pose)
        if (k >= 90) { temps.push(t); bas[0].push(Math.min(J[16 * 3 + 1], J[17 * 3 + 1])); bas[1].push(Math.min(J[20 * 3 + 1], J[21 * 3 + 1])); }
      }
      const poses: number[] = [];
      for (const h of bas) {
        const lo = Math.min(...h), seuil = lo + Math.max(0.02, (Math.max(...h) - lo) * 0.25);
        let leve = false;
        h.forEach((y, k) => { if (y > seuil) leve = true; else if (leve) { leve = false; poses.push(temps[k]); } });
      }
      const entendus = dits.filter(d => d > 1.6 && d < 6.9), vus = poses.filter(d => d > 1.6 && d < 6.9);
      expect(vus.length).toBeGreaterThan(6);
      expect(Math.abs(entendus.length - vus.length)).toBeLessThanOrEqual(1);
      for (const d of vus) pire = Math.max(pire, Math.min(...entendus.map(e => Math.abs(e - d))));
    }
    console.log('écart le plus grand entre pied posé et pas entendu (ms)', Math.round(pire * 1000));
    expect(pire).toBeLessThan(0.07);
  }, 30000);
});
