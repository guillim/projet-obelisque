// Selfie depuis la roue des émoticônes (T129, B120), sans navigateur. La pose : la couche personnages/selfie.ts jouée image par image
// sur le banc de test/banc-pose.ts, à 120 et 60 Hz (deux poses par pas de simulation à 120 Hz), horloge décalée de ±2 ms, sur trois
// profils, avec les étapes de la règle pure shared/emote.ts. Les seuils viennent de la même scène : le même coup de poing ou la même
// chute sans selfie. `T129_MESURE=1` écrit les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { ACT_CROSS } from '../src/personnages/gestes';
import { selfieBoitier, selfieEtape, EMOTE_MS, SELFIE_BAISSE, SELFIE_LEVE, SELFIE_RANGE } from '@shared/emote';

// os de la sonde : main droite, main gauche, tête (le bassin est l'os 0) ; le marcheur du banc avance vers +x
const MD = 13, MG = 9, TETE = 5;
type M = ReturnType<typeof marcheur>;
type Vue = { d: number[]; av: number[]; haut: number[]; g: number[]; mains: number; pieds: number };
let b: Banc; const S: Record<string, Vue> = {}, PF = [0, 4, 7], HZ = [120, 60];

/** Joue `sec` secondes image par image. Rend, par image, la distance du poignet droit à l'os de la tête, son avancée devant le bassin,
 *  sa hauteur au-dessus de lui, la hauteur de la main gauche, et le plus grand déplacement par image des mains et des pieds. */
function joue(m: M, nom: string, hz: number, sec: number, v: number, o: (t: number) => Partial<Pose>): Vue {
  const J = b.J, r: Vue = { d: [], av: [], haut: [], g: [], mains: 0, pieds: 0 }, N = Math.round(sec * hz);
  for (const k of Object.keys(m.sauts)) delete m.sauts[k];
  for (let k = 0; k < N; k++) {
    m.pas('x', 1, v, 4, o(k / hz));
    r.d.push(Math.hypot(J[MD * 3] - J[TETE * 3], J[MD * 3 + 1] - J[TETE * 3 + 1], J[MD * 3 + 2] - J[TETE * 3 + 2]));
    r.av.push(J[MD * 3] - J[0]); r.haut.push(J[MD * 3 + 1] - J[1]); r.g.push(J[MG * 3 + 1] - J[1]);
  }
  r.mains = m.sauts['x mains'] ?? 0; r.pieds = m.sauts['x pieds'] ?? 0; if (nom) S[nom] = r; return r;
}
const rien = (): Partial<Pose> => ({ maintien: 10 });
const selfie = (t: number): Partial<Pose> => ({ selfie: selfieEtape(t), maintien: 10 });
const coup = (t: number): Partial<Pose> => t < 0.7 ? { act: ACT_CROSS, actT: t, maintien: 10 } : rien();
const chute = (t: number): Partial<Pose> => ({ tilt: Math.min(1, t * 4) });
/** Instant où le geste coupe le selfie : bras levé depuis 0,9 s. */
const T_COUPE = SELFIE_LEVE + 0.9;

beforeAll(async () => {
  b = await banc(8);
  for (const hz of HZ) for (const pf of PF) {
    const m = marcheur(b, pf % 8, pf, hz), c = ` ${hz} p${pf}`;
    joue(m, 'repos' + c, hz, 2, 0, rien);
    joue(m, 'poing' + c, hz, 1.6, 0, coup);
    joue(m, 'selfie' + c, hz, EMOTE_MS / 1000 + 1.2, 0, selfie);
    joue(m, 'selfie puis poing' + c, hz, T_COUPE + 1.6, 0, t => t < T_COUPE ? selfie(t) : coup(t - T_COUPE)); joue(m, '', hz, 1, 0, rien);
    joue(m, 'chute' + c, hz, 1.2, 0, chute); joue(m, '', hz, 2.5, 0, rien);
    joue(m, 'selfie puis chute' + c, hz, T_COUPE + 1.2, 0, t => t < T_COUPE ? selfie(t) : chute(t - T_COUPE)); joue(m, '', hz, 2.5, 0, rien);
    joue(m, '', hz, 2, 1.4, () => ({})); joue(m, 'marche' + c, hz, 3.5, 1.4, () => ({}));
    joue(m, 'marche selfie' + c, hz, 3.5, 1.4, t => ({ selfie: selfieEtape(t) }));
    joue(m, '', hz, 2, 0, rien);
  }
  if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T129_MESURE) for (const [k, r] of Object.entries(S)) console.log(k.padEnd(26), 'd', Math.min(...r.d).toFixed(3), 'haut', Math.max(...r.haut).toFixed(3), 'mains', r.mains.toFixed(4), 'pieds', r.pieds.toFixed(4));
}, 240_000);

const cas = (f: (c: string, hz: number, pf: number) => void) => { for (const hz of HZ) for (const pf of PF) f(` ${hz} p${pf}`, hz, pf); };

describe('règle du selfie (shared/emote.ts)', () => {
  it('téléphone en main, bras levé, téléphone en main, rien ; le boîtier paraît après le départ du bras et part après son retour', () => {
    expect(selfieEtape(-0.01)).toBe(0); expect(selfieEtape(0)).toBe(1); expect(selfieEtape(SELFIE_LEVE)).toBe(2);
    expect(selfieEtape(SELFIE_BAISSE - 0.01)).toBe(2); expect(selfieEtape(SELFIE_BAISSE)).toBe(1); expect(selfieEtape(SELFIE_RANGE)).toBe(0);
    expect(SELFIE_BAISSE - SELFIE_LEVE).toBeGreaterThan(2); expect(SELFIE_RANGE).toBeLessThan(EMOTE_MS / 1000);
    expect(selfieBoitier(0)).toBe(false); expect(selfieBoitier(SELFIE_LEVE)).toBe(true); expect(selfieBoitier(SELFIE_RANGE)).toBe(true); expect(selfieBoitier(EMOTE_MS / 1000)).toBe(false);
  });
});

describe('pose du selfie du joueur (T129, B120)', () => {
  it('la main droite monte devant, au moins à hauteur de la tête, la gauche reste en bas ; tout redescend', () => cas((c, hz) => {
    const r = S['selfie' + c], q = S['repos' + c], k = Math.round(1.5 * hz), fin = r.haut.length - 1, bas = q.haut[q.haut.length - 1];
    expect(r.haut[k] - bas, c).toBeGreaterThan(0.6); expect(r.av[k], c).toBeGreaterThan(0.24);
    expect(r.g[k] - q.g[q.g.length - 1], c).toBeLessThan(0.03);
    expect(Math.abs(r.haut[fin] - bas), c).toBeLessThan(0.02);
    // téléphone en main d'abord : à SELFIE_LEVE la main n'est pas encore à mi-hauteur
    expect(r.haut[Math.round(SELFIE_LEVE * hz)] - bas, c).toBeLessThan((r.haut[k] - bas) / 2);
  }));
  it('la main ne saute pas : toute la prise sous le tiers du même coup de poing, les pieds comme debout', () => cas(c => {
    expect(S['selfie' + c].mains, c).toBeLessThan(S['poing' + c].mains / 3);
    expect(S['selfie' + c].pieds, c).toBeLessThan(S['repos' + c].pieds + 0.002);
  }));
  it('coupé par un coup de poing : le bras a lâché au contact (0,2 s), pas plus de saut que le coup seul', () => cas((c, hz) => {
    const a = S['selfie puis poing' + c], p = S['poing' + c], ka = Math.round((T_COUPE + 0.2) * hz), kp = Math.round(0.2 * hz);
    expect(Math.hypot(a.av[ka] - p.av[kp], a.haut[ka] - p.haut[kp]), c).toBeLessThan(0.04);
    expect(a.mains, c).toBeLessThan(p.mains * 1.15 + 0.002);
  }));
  it('coupé par une chute : pas plus de saut que la même chute sans selfie', () => cas(c => {
    expect(S['selfie puis chute' + c].mains, c).toBeLessThan(S['chute' + c].mains * 1.15 + 0.002);
  }));
  it('pose fraîche (revue T129) : cachée 2 s bras levé puis posée sans selfie, la main est en bas dès la première image ; posée une fois par seconde, le bras est levé', () => {
    const P = b.P, J = b.J, i = 1; P.hide(i); P.look(i, 0, 0x808080);
    let t = 9000; const pose = (q: Partial<Pose>) => { P.probe(i); P.pose(i, { x: 3, y: 0, h: 0, phase: 0, speed: 0, maintien: 10, ...q }, t); return J[MD * 3 + 1] - J[1]; };
    let y = 0; for (let k = 0; k < 120; k++) { t += 1 / 60; y = pose({}); } const repos = y;
    for (let k = 0; k < 120; k++) { t += 1 / 60; y = pose({ selfie: 2 }); } const leve = y;
    expect(leve - repos).toBeGreaterThan(0.6);
    // montée en voiture bras levé (people.hide), le selfie est fini quand elle reparaît
    P.hide(i); t += 2; expect(Math.abs(pose({}) - repos)).toBeLessThan(0.02);
    for (let k = 0; k < 30; k++) { t += 1 / 60; expect(Math.abs(pose({}) - repos), `image ${k}`).toBeLessThan(0.02); }
    // une pose par seconde (le pas de plusieurs tests de rendu) : le bras demandé levé l'est dès la première
    for (let k = 0; k < 3; k++) { t += 1; expect(pose({ selfie: 2 }) - repos, `pose ${k}`).toBeGreaterThan(0.6); }
    t += 1; expect(Math.abs(pose({}) - repos)).toBeLessThan(0.02);
  });
  it('en marchant : le bras se lève aussi, les pieds sont ceux de la marche', () => cas((c, hz) => {
    const r = S['marche selfie' + c], m = S['marche' + c], k = Math.round(1.5 * hz);
    expect(r.haut[k] - Math.max(...m.haut), c).toBeGreaterThan(0.45);
    expect(r.pieds, c).toBeLessThan(m.pieds * 1.15);
  }));
});
