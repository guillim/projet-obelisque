// T116 : sons des corps. Faux contexte audio (aucun son ici : seuls les déclenchements et les gains programmés sont vérifiés),
// guet sur des scènes écrites, puis sur le corps réellement posé (banc-pose) : le son part quand le pied dessiné touche.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { banc } from './banc-pose';
import { knockPed, makeBody, stepKnocked } from '@shared/peds';
import { makeWalker } from '@shared/walker';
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
    // l'enrobé porte moins : son gain est relevé
    expect(toutes().sort((x, y) => x - y)).toEqual([c.PAS_VOL * 1.25, c.CHUTE_VOL, (c.PAS_VOL + c.PAS_COURSE) * 1.25]);
    expect(c.CHUTE_VOL).toBeLessThan(0.5);
  });
  it('T1400 : au match, tout ce que fait entendre audio.ts se tait à sa sortie, et revient ; coupé avant le déblocage aussi', async () => {
    const { a } = await ouvrir(); a.couperVille(true); a.unlockAudio();
    const dehors = a.sonCommun()!.ctx.destination, directs = () => noeuds.filter(n => n.vers.includes(dehors)), n0 = directs().length, avant = noeuds.length;
    // un klaxon crée des nœuds, aucun branché droit dehors : il passe par la sortie commune
    a.honk(); expect(noeuds.length).toBeGreaterThan(avant); expect(directs().length).toBe(n0);
    const sortie = directs().filter(d => noeuds.slice(avant).some(n => n.vers.includes(d))); expect(sortie.length).toBe(1);
    const v = [sortie[0].gain.value]; for (const on of [false, true, false]) { a.couperVille(on); v.push(sortie[0].gain.value); } expect(v).toEqual([0, 1, 0, 1]);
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
    for (let k = 660; k < 860; k++) { g.debut(1 / 60, 0, 0); g.voir(0, 659 * 1.4 / 60, 0, (k / 66) % 1, 0, true, false, true); g.fin(); }
    expect(pas.length).toBeLessThanOrEqual(n + 1);
  });
  it('seuls les deux plus proches se font entendre, moins fort, et personne au-delà de la portée', () => {
    const { g, pas } = ecoute();
    marche(g, [{ i: 1, y: 9 }, { i: 2, y: 3 }, { i: 3, y: 6 }, { i: 4, y: 40 }], 660);
    const vols = [...new Set(pas.map(p => p[1].toFixed(2)))].sort();
    expect(vols).toEqual([(0.9 * (1 - 6 / 12)).toFixed(2), (0.9 * (1 - 3 / 12)).toFixed(2)]);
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
  it('quelqu\'un qu\'on découvre déjà couché ne sonne pas', () => {
    const { g, chutes } = ecoute();
    for (let k = 0; k < 30; k++) { g.debut(1 / 60, 0, 0); g.voir(0, 0, 0, 0, 1.57, true, false, true); g.fin(); }
    expect(chutes).toEqual([]);
  });
  it('renversé par une voiture : le choc s\'entend à l\'arrivée au sol, pas en l\'air', () => {
    for (const [hz, vx] of [[60, 0], [60, 6], [120, 6], [60, 14]]) {
      const p = makeBody(makeWalker(0, 40, 0)); let k = 0, leve = -1, sol = -1; const sons: number[] = [];
      const g = creerGuet(1, { pas: () => {}, chute: () => sons.push(k) });
      for (; k < hz * 2; k++) {
        if (k === 10) knockPed(p, vx, 0);
        if (k >= 10 && k % (hz / 60) === 0) stepKnocked(p, 1 / 60);
        if (p.z > 0.1) leve = k;
        if (sol < 0 && leve >= 0 && p.z === 0) sol = k;
        g.debut(1 / hz, p.st.x, p.st.y); g.voir(0, p.st.x, p.st.y, 0, p.tilt, p.z < 0.05, false, true); g.fin();
      }
      expect(sol).toBeGreaterThan(10);
      expect(sons.length).toBe(1);
      // à l'image où il retombe (à une image près : le seuil de 5 cm)
      expect(Math.abs(sons[0] - sol) / hz).toBeLessThan(0.035);
    }
  });
  it('en l\'air ou à terre, les pieds ne sonnent pas', () => {
    const { g, pas } = ecoute();
    for (let k = 0; k < 300; k++) { g.debut(1 / 60, 0, 0); g.voir(0, k * 0.02, 0, (k / 66) % 1, 0, false, false, true); g.voir(1, k * 0.02, 1, (k / 66) % 1, 1.5, true, false, false); g.fin(); }
    expect(pas).toEqual([]);
  });
});

/** Une personne réellement posée (banc-pose), menée à la vitesse voulue(t) : la simulation avance à 60 Hz, l'écran à hz ; le guet
 *  reçoit la place de la simulation, comme dans le jeu. Rend les instants des pas, la foulée dessinée déroulée et les pieds. */
async function marcheur(hz: number, pf: number, voulue: (t: number) => number, duree: number) {
  const { P, J } = await banc(1);
  const dits: number[] = [], temps: number[] = [], us: number[] = [], bouge: boolean[] = [], bas: [number[], number[]] = [[], []];
  let t = 0, x = 0, v = 0, xs = 0, x0 = 0, p0 = 0, u = 0;
  const g = creerGuet(1, { pas: () => dits.push(t), chute: () => {} }), par = hz / 60;
  P.hide(0); P.look(0, pf, 0x808080);
  for (let k = 0; k < duree * hz; k++) {
    t = k / hz;
    if (k % par === 0) { x0 = xs; v += Math.max(-20 / 60, Math.min(20 / 60, voulue(t) - v)); xs += v / 60; }
    x = x0 + (xs - x0) * (k % par + 1) / par;
    P.probe(0); P.pose(0, { x, y: 0, h: 0, phase: 0, speed: v }, 100 + t);
    const f = P.foulee(0); if (k) u += (f - p0 + 1.5) % 1 - 0.5; p0 = f;
    g.debut(1 / hz, xs, 0); g.voir(0, xs, 0, f, 0, true, false, true); g.fin();
    temps.push(t); us.push(u); bouge.push(v > 0);
    // cheville et avant du pied, de chaque côté (mêmes os que banc-pose)
    bas[0].push(Math.min(J[16 * 3 + 1], J[17 * 3 + 1])); bas[1].push(Math.min(J[20 * 3 + 1], J[21 * 3 + 1]));
  }
  /** Demi-foulées dessinées entre deux instants. */
  const foulees = (a: number, b: number) => 2 * (us[Math.round(b * hz)] - us[Math.round(a * hz)]);
  return { dits, temps, bas, bouge, foulees };
}
const ecarts = (l: number[]) => l.slice(1).map((d, i) => d - l[i]);
const entre = (l: number[], a: number, b: number) => l.filter(d => d >= a && d < b);

describe('accord avec les pieds dessinés (banc-pose)', () => {
  it('chaque pose de pied dessinée a son pas, à moins de 30 ms, à la marche comme en courant', async () => {
    let pire = 0;
    for (const v of [1.4, 3, 6]) for (const pf of [0, 3]) {
      const m = await marcheur(60, pf, () => v, 7), poses: number[] = [];
      for (const h of m.bas) {
        const fin = h.slice(90), lo = Math.min(...fin), seuil = lo + Math.max(0.02, (Math.max(...fin) - lo) * 0.2);   // T1121 : à mi-vol, la pointe d'une vraie marche redescend à 25 % de la levée
        let leve = false;
        h.forEach((y, k) => { if (k < 90) return; if (y > seuil) leve = true; else if (leve) { leve = false; poses.push(m.temps[k]); } });
      }
      const vus = entre(poses, 1.6, 6.9);
      expect(vus.length).toBeGreaterThan(6);
      expect(Math.abs(entre(m.dits, 1.6, 6.9).length - vus.length)).toBeLessThanOrEqual(1);
      for (const d of vus) pire = Math.max(pire, Math.min(...m.dits.map(e => Math.abs(e - d))));
    }
    console.log('écart le plus grand entre pied posé et pas entendu (ms)', Math.round(pire * 1000));
    expect(pire).toBeLessThan(0.03);
  });
  it('à allure tenue, de 1,2 à 6 m/s à 60 et 120 Hz : un pas par demi-foulée, jamais deux de suite', async () => {
    let court = 9;
    for (const hz of [60, 120]) for (const v of [1.2, 1.5, 1.65, 1.8, 1.9, 2, 2.1, 2.2, 3, 4.5, 6]) {
      const m = await marcheur(hz, 0, () => v, 8), dits = entre(m.dits, 2, 7.9);
      expect(Math.abs(dits.length - m.foulees(2, 7.9)), `${v} m/s ${hz} Hz`).toBeLessThanOrEqual(1);
      court = Math.min(court, ...ecarts(dits));
    }
    console.log('intervalle le plus court à allure tenue (ms)', Math.round(court * 1000));
    expect(court).toBeGreaterThan(0.2);
  });
  it('changements d\'allure, arrêts et départs : autant de pas que de demi-foulées dessinées, un au plus après l\'arrêt', async () => {
    let court = 9;
    const allures: [string, (t: number) => number][] = [
      ['marche-course', t => t % 4 < 2 ? 1.4 : 6], ['marche-trot', t => t % 3 < 1.5 ? 1.4 : 2.4], ['autour de 1,9', t => 1.9 + 0.3 * Math.sin(5 * t)],
      ['arrêts en marchant', t => t % 3 < 2 ? 1.4 : 0], ['arrêts en courant', t => t % 3 < 2 ? 5 : 0],
    ];
    for (const hz of [60, 120]) for (const [nom, f] of allures) {
      const m = await marcheur(hz, 0, f, 13), quoi = `${nom} ${hz} Hz`;
      // les intervalles où la personne avance, du départ à l'arrêt de la simulation
      const marches: number[][] = [];
      m.bouge.forEach((b, k) => { if (b && !m.bouge[k - 1]) marches.push([k / hz, 12.99]); else if (!b && m.bouge[k - 1]) marches[marches.length - 1][1] = k / hz; });
      let comptes = 0;
      marches.forEach(([a, b], i) => {
        const dits = entre(m.dits, a, b), apres = entre(m.dits, b, i + 1 < marches.length ? marches[i + 1][0] : 13);
        // ni pas perdu, ni pas en trop (un d'écart aux deux bouts), et le pied en l'air à l'arrêt se pose au plus une fois
        expect(Math.abs(dits.length - m.foulees(a, b)), `${quoi} de ${a} à ${b} s`).toBeLessThanOrEqual(1);
        expect(apres.length, `${quoi} après ${b} s`).toBeLessThanOrEqual(1);
        if (apres.length) expect(apres[0] - b).toBeLessThan(0.35);
        comptes += dits.length + apres.length;
      });
      expect(comptes, quoi).toBe(m.dits.length);
      court = Math.min(court, ...ecarts(m.dits));
    }
    console.log('intervalle le plus court avec changements d\'allure (ms)', Math.round(court * 1000));
    expect(court).toBeGreaterThan(0.15);
  });
});
