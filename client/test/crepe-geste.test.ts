// Bouchée de la crêpe et geste du vendeur (T125, B38), sans navigateur : la couche personnages/crepe.ts jouée image par image sur le
// banc de test/banc-pose.ts, à 120 et 60 Hz (deux poses par pas de simulation à 120 Hz), horloge décalée de ±2 ms, sur trois profils.
// Les seuils viennent de la même scène : la main qui tient sans mordre, le même coup de poing ou la même chute sans le geste.
// `T125_MESURE=1` écrit les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { ACT_JAB } from '../src/personnages/gestes';
import { PERIODE, BOUCHE } from '../src/personnages/crepe';

// os de la sonde : main droite, tête (le bassin est l'os 0) ; le marcheur du banc avance vers +x
const MD = 13, TETE = 5;
type M = ReturnType<typeof marcheur>;
type Vue = { d: number[]; av: number[]; haut: number[]; mains: number; pieds: number };
let b: Banc; const S: Record<string, Vue> = {}, PF = [0, 4, 7], HZ = [120, 60];

/** Joue `sec` secondes image par image ; `o` reçoit le temps et la distance main-tête de l'image d'avant (pour couper un geste à un
 *  moment précis). Rend, par image, la distance du poignet droit à l'os de la tête, son avancée devant le bassin et sa hauteur
 *  au-dessus de lui, et le plus grand déplacement par image des mains et des pieds (repère du bassin). */
function joue(m: M, nom: string, hz: number, sec: number, v: number, o: (t: number, d: number) => Partial<Pose>): Vue {
  const J = b.J, r: Vue = { d: [], av: [], haut: [], mains: 0, pieds: 0 }, N = Math.round(sec * hz); let d = 9;
  for (const k of Object.keys(m.sauts)) delete m.sauts[k];
  for (let k = 0; k < N; k++) {
    m.pas('x', 1, v, 4, o(k / hz, d));
    d = Math.hypot(J[MD * 3] - J[TETE * 3], J[MD * 3 + 1] - J[TETE * 3 + 1], J[MD * 3 + 2] - J[TETE * 3 + 2]);
    r.d.push(d); r.av.push(J[MD * 3] - J[0]); r.haut.push(J[MD * 3 + 1] - J[1]);
  }
  r.mains = m.sauts['x mains'] ?? 0; r.pieds = m.sauts['x pieds'] ?? 0; if (nom) S[nom] = r; return r;
}
const moy = (a: number[], de: number, n: number) => a.slice(de, de + n).reduce((x, y) => x + y, 0) / n;
/** Les bouchées d'une prise : pour chaque passage sous le milieu entre la main basse et la main à la bouche, sa durée (s). */
function bouchees(r: Vue, hz: number): { seuil: number; bas: number; haut: number; durees: number[] } {
  const u = r.d.slice(hz), bas = Math.max(...u), haut = Math.min(...u), seuil = (bas + haut) / 2, durees: number[] = [];
  for (let k = 1, deb = -1; k < u.length; k++) { if (u[k] < seuil && u[k - 1] >= seuil) deb = k; if (u[k] >= seuil && u[k - 1] < seuil && deb >= 0) { durees.push((k - deb) / hz); deb = -1; } }
  return { seuil, bas, haut, durees };
}
// à l'arrêt, le maintien simple est imposé (rang 10) : sinon un maintien à bras tiré au sort déplace la main du témoin
const tient = (): Partial<Pose> => ({ hold: true, maintien: 10 }), rien = (): Partial<Pose> => ({ maintien: 10 }), libre = (): Partial<Pose> => ({});

beforeAll(async () => {
  b = await banc(8);
  for (const hz of HZ) for (const pf of PF) {
    const m = marcheur(b, pf % 8, pf, hz), c = ` ${hz} p${pf}`;
    joue(m, 'repos' + c, hz, 2, 0, rien);
    joue(m, 'poing' + c, hz, 1.6, 0, t => t < 0.7 ? { act: ACT_JAB, actT: t, maintien: 10 } : rien());
    joue(m, 'sans' + c, hz, PERIODE + 1, 0, rien);
    const r = joue(m, 'tient' + c, hz, 2 * PERIODE + 1, 0, tient), q = bouchees(r, hz);
    // témoins : le même coup de poing et la même chute, crêpe en main, hors d'une bouchée (2 s après la fin de l'une)
    const apres = (f: (t: number) => Partial<Pose>) => { let t0 = -1, vu = false; return (t: number, d: number): Partial<Pose> => { if (t0 < 0 && d < q.seuil) vu = true; if (t0 < 0 && vu && d > q.bas - 0.02) t0 = t + 2; return t0 >= 0 && t >= t0 ? { hold: true, maintien: 10, ...f(t - t0) } : tient(); }; };
    // coupés : le même geste lancé quand la main est à mi-chemin de la bouche
    const pendant = (f: (t: number) => Partial<Pose>) => { let t0 = -1, haut = true; return (t: number, d: number): Partial<Pose> => { if (t0 < 0 && d > q.bas - 0.02) haut = false; if (t0 < 0 && !haut && d < q.seuil) t0 = t; return t0 >= 0 ? { hold: true, maintien: 10, ...f(t - t0) } : tient(); }; };
    const coup = (t: number): Partial<Pose> => t < 0.7 ? { act: ACT_JAB, actT: t } : {}, chute = (t: number): Partial<Pose> => ({ tilt: Math.min(1, t * 4) });
    joue(m, 'tient puis poing' + c, hz, 2 * PERIODE + 4, 0, apres(coup)); joue(m, '', hz, 1, 0, tient);
    joue(m, 'mord puis poing' + c, hz, 2 * PERIODE + 2, 0, pendant(coup)); joue(m, '', hz, 1, 0, tient);
    joue(m, 'tient puis chute' + c, hz, 2 * PERIODE + 4, 0, apres(chute)); joue(m, '', hz, 2.5, 0, rien);
    joue(m, 'mord puis chute' + c, hz, 2 * PERIODE + 2, 0, pendant(chute)); joue(m, '', hz, 2.5, 0, rien);
    // le vendeur
    joue(m, 'sert' + c, hz, 1.2, 0, () => ({ sert: true, maintien: 10 })); joue(m, 'sert fin' + c, hz, 1.5, 0, rien);
    joue(m, 'sert coupe' + c, hz, 1.5, 0, t => t < 0.2 ? { sert: true, maintien: 10 } : rien());
    joue(m, 'sert puis poing' + c, hz, 2.5, 0, t => t < 0.25 ? { sert: true, maintien: 10 } : t < 0.95 ? { sert: true, maintien: 10, act: ACT_JAB, actT: t - 0.25 } : rien());
    joue(m, 'a terre' + c, hz, 1.2, 0, () => ({ tilt: 1 })); joue(m, '', hz, 2.5, 0, rien);
    joue(m, 'sert a terre' + c, hz, 1.2, 0, () => ({ sert: true, tilt: 1 })); joue(m, '', hz, 2.5, 0, rien);
    // en marchant, en courant
    joue(m, '', hz, 2, 1.4, libre); joue(m, 'marche' + c, hz, 3, 1.4, libre);
    joue(m, 'marche tient' + c, hz, 2 * PERIODE + 1, 1.4, () => ({ hold: true }));
    joue(m, '', hz, 2, 4.5, () => ({ hold: true })); joue(m, 'course tient' + c, hz, PERIODE + 1, 4.5, () => ({ hold: true }));
    joue(m, '', hz, 2, 0, rien);
  }
  if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T125_MESURE) for (const [k, r] of Object.entries(S)) { const u = r.d.slice(60); console.log(k.padEnd(26), 'd', Math.min(...u).toFixed(3), Math.max(...u).toFixed(3), 'av', Math.max(...r.av).toFixed(3), 'mains', r.mains.toFixed(4), 'pieds', r.pieds.toFixed(4)); }
}, 240_000);

const cas = (f: (c: string, hz: number, pf: number) => void) => { for (const hz of HZ) for (const pf of PF) f(` ${hz} p${pf}`, hz, pf); };

describe('bouchée de la crêpe (T125, B38)', () => {
  it('crêpe en main, la main monte à la bouche à chaque période et redescend ; sans crêpe elle ne monte jamais', () => cas((c, hz) => {
    const q = bouchees(S['tient' + c], hz);
    expect(q.haut, c).toBeLessThan(0.78 * q.bas); expect(q.bas - q.haut, c).toBeGreaterThan(0.12);
    expect(q.durees.length, c).toBeGreaterThanOrEqual(2); expect(q.durees.length, c).toBeLessThanOrEqual(3);
    for (const d of q.durees) { expect(d, c).toBeGreaterThan(BOUCHE * 0.6); expect(d, c).toBeLessThan(BOUCHE + 0.5); }
    expect(Math.min(...S['sans' + c].d), c).toBeGreaterThan(q.bas);
  }));
  it('la main ne saute pas : entrée, sortie, toute la bouchée sous le tiers du même coup de poing', () => cas(c => {
    expect(S['tient' + c].mains, c).toBeLessThan(S['poing' + c].mains / 3);
    expect(S['tient' + c].pieds, c).toBeLessThan(S['repos' + c].pieds + 0.002);
  }));
  it('coupée à mi-chemin par un coup de poing ou une chute : pas plus que le même geste crêpe en main, hors bouchée', () => cas(c => {
    expect(S['mord puis poing' + c].mains, c).toBeLessThan(S['tient puis poing' + c].mains * 1.15 + 0.002);
    expect(S['mord puis chute' + c].mains, c).toBeLessThan(S['tient puis chute' + c].mains * 1.15 + 0.002);
    // le geste a bien été lancé pendant la montée : la main n'arrive pas à la bouche
    expect(Math.min(...S['mord puis chute' + c].d.slice(-Math.round(S['mord puis chute' + c].d.length / 3))), c).toBeGreaterThan(bouchees(S['tient' + c], 60).seuil);
  }));
  it('en marchant on mord aussi, les pieds comme sans crêpe ; en courant, non', () => cas((c, hz) => {
    const q = bouchees(S['marche tient' + c], hz), a = bouchees(S['tient' + c], hz);
    expect(q.haut, c).toBeLessThan(0.8 * q.bas); expect(q.durees.length, c).toBeGreaterThanOrEqual(1);
    expect(S['marche tient' + c].pieds, c).toBeLessThan(S['marche' + c].pieds * 1.15);
    expect(Math.min(...S['course tient' + c].d), c).toBeGreaterThan(a.seuil);
  }));
});

describe('geste du vendeur (T125, B38)', () => {
  it('le bras se tend devant lui à hauteur de poitrine, puis revient', () => cas((c, hz) => {
    const r = S['sert' + c], f = S['sert fin' + c], repos = moy(S['repos' + c].av, hz, hz), n = r.av.length;
    expect(r.av[n - 1] - repos, c).toBeGreaterThan(0.3); expect(r.av[n - 1], c).toBeGreaterThan(0.35);
    expect(r.haut[n - 1], c).toBeGreaterThan(0.2); expect(r.haut[n - 1], c).toBeLessThan(0.5);
    expect(Math.abs(moy(f.av, f.av.length - hz / 2, hz / 2) - repos), c).toBeLessThan(0.02);
  }));
  it('la main ne saute pas : tendu, rendu, coupé à 0,2 s sous le tiers du même coup de poing ; un coup de poing qui le coupe, pas plus que seul', () => cas(c => {
    const p = S['poing' + c].mains;
    expect(S['sert' + c].mains, c).toBeLessThan(p / 3); expect(S['sert fin' + c].mains, c).toBeLessThan(p / 3); expect(S['sert coupe' + c].mains, c).toBeLessThan(p / 3);
    expect(S['sert puis poing' + c].mains, c).toBeLessThan(p * 1.15);
  }));
  it('à terre, il ne tend rien : la main est où elle est sans le geste', () => cas(c => {
    const a = S['sert a terre' + c], t = S['a terre' + c], n = a.av.length - 1;
    expect(Math.hypot(a.av[n] - t.av[n], a.haut[n] - t.haut[n]), c).toBeLessThan(0.01);
  }));
});
