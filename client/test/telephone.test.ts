// Téléphone en main (T125, B4), sans navigateur. La règle (qui, quand) est une fonction pure de shared/ ; la pose est jouée image par
// image sur le banc de test/banc-pose.ts, à 120 et 60 Hz (deux poses par pas de simulation à 120 Hz), horloge décalée de ±2 ms.
// `T125_MESURE=1` écrit les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { telCreneau, telPose, telVu, TEL_CASE, TEL_MIN, TEL_PLUS, TEL_PART, TEL_SORT, TEL_RANGE } from '@shared/comportements/telephone';
import { ACT_JAB } from '../src/personnages/gestes';
import { B } from '../src/personnages/squelette';

// os de la sonde : mains gauche et droite, tête (le bassin est l'os 0) ; le marcheur du banc avance vers +x
const MG = 9, MD = 13, TETE = 5;
type Vue = { mains: number; pieds: number; avD: number; hD: number; hG: number; avT: number; course: number };
let b: Banc; const S: Record<string, Vue> = {};

/** Joue `sec` secondes image par image : plus grand déplacement par image des mains et des pieds (repère du bassin) ; sur la dernière
 *  seconde, moyennes de l'avancée de la main droite et de la tête devant le bassin, de la hauteur de chaque main par rapport à l'os
 *  de la tête, et course avant-arrière de la main droite. */
function joue(m: ReturnType<typeof marcheur>, nom: string, hz: number, sec: number, v: number, o: (t: number) => Partial<Pose>): Vue {
  const J = b.J, r: Vue = { mains: 0, pieds: 0, avD: 0, hD: 0, hG: 0, avT: 0, course: 0 }, N = Math.round(sec * hz); let k1 = 0, x0 = 9, x1 = -9;
  for (const k of Object.keys(m.sauts)) delete m.sauts[k];
  for (let k = 0; k < N; k++) {
    m.pas('x', 1, v, 4, () => o(k / hz));
    if (k < N - hz) continue;
    const x = J[MD * 3] - J[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); k1++;
    r.avD += x; r.avT += J[TETE * 3] - J[0]; r.hD += J[MD * 3 + 1] - J[TETE * 3 + 1]; r.hG += J[MG * 3 + 1] - J[TETE * 3 + 1];
  }
  r.avD /= k1; r.avT /= k1; r.hD /= k1; r.hG /= k1; r.course = x1 - x0;
  r.mains = m.sauts['x mains'] ?? 0; r.pieds = m.sauts['x pieds'] ?? 0; S[nom] = r; return r;
}
const tel = (): Partial<Pose> => ({ tel: true }), rien = (): Partial<Pose> => ({});
// à l'arrêt, le maintien simple est imposé (rang 10) : sinon un maintien à bras tiré au sort déplace la main du témoin
const telA = (): Partial<Pose> => ({ tel: true, maintien: 10 }), rienA = (): Partial<Pose> => ({ maintien: 10 });

beforeAll(async () => {
  b = await banc(8);
  for (const hz of [120, 60]) for (const pf of [0, 4, 7]) {
    const m = marcheur(b, pf % 8, pf, hz), c = ` ${hz} p${pf}`;
    joue(m, 'repos' + c, hz, 2, 0, rienA);
    joue(m, 'tel' + c, hz, 2.5, 0, telA);
    joue(m, 'tel range' + c, hz, 1.5, 0, rienA);
    joue(m, 'poing' + c, hz, 1.6, 0, t => t < 0.7 ? { act: ACT_JAB, actT: t } : {});
    joue(m, 'tel coupe' + c, hz, 1.6, 0, t => t < 0.15 ? tel() : {});                                   // rangé alors que le bras monte encore
    joue(m, 'tel puis poing' + c, hz, 3, 0, t => t < 1.2 ? tel() : t < 1.9 ? { tel: true, act: ACT_JAB, actT: t - 1.2 } : tel());
    joue(m, 'tel puis chute' + c, hz, 1.4, 0, t => t < 1 ? tel() : { tel: true, tilt: Math.min(1, (t - 1) * 4) });
    joue(m, '', hz, 2.5, 0, rien);
    joue(m, 'chute' + c, hz, 1.4, 0, t => t < 1 ? {} : { tilt: Math.min(1, (t - 1) * 4) });                // témoin : la même chute sans téléphone
    joue(m, '', hz, 2.5, 0, rien);
    joue(m, 'depart' + c, hz, 1.5, 1.4, rien); joue(m, 'marche' + c, hz, 2, 1.4, rien);
    joue(m, 'marche tel' + c, hz, 2.5, 1.4, tel);
    joue(m, 'arret tel' + c, hz, 1.5, 0, tel);
    joue(m, 'depart tel' + c, hz, 1.5, 1.4, tel);
    joue(m, '', hz, 2, 6.2, rien); joue(m, 'course' + c, hz, 2, 6.2, rien);
    joue(m, 'course tel' + c, hz, 2, 6.2, tel);
    b.P.hide(pf % 8);
  }
  if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T125_MESURE) for (const k of Object.keys(S).sort()) if (k) console.log(k.padEnd(26), Object.entries(S[k]).map(([n, x]) => `${n} ${(x * 100).toFixed(1)}`).join('  '), 'cm');
}, 120000);

const cas = (f: (c: string) => void) => { for (const hz of [120, 60]) for (const pf of [0, 4, 7]) f(` ${hz} p${pf}`); };

describe('téléphone en main : la règle (T125, B4)', () => {
  it('fonction pure : même réponse pour le même rang et la même heure, créneau dans sa case, durée de 9 à 19 s', () => {
    let n = 0;
    for (let i = 0; i < 36; i++) for (let t = 0; t < 600; t += 0.5) {
      const k = telCreneau(i, t); expect(telPose(i, t)).toBe(telPose(i, t)); if (!k) continue; n++;
      expect(k.b - k.a).toBeGreaterThanOrEqual(TEL_MIN); expect(k.b - k.a).toBeLessThanOrEqual(TEL_MIN + TEL_PLUS);
      // le même créneau est rendu d'un bout à l'autre de sa case, et il y tient, rangement compris
      const k2 = telCreneau(i, k.a + 0.01), k3 = telCreneau(i, k.b + TEL_RANGE - 0.01);
      expect(k2?.a).toBe(k.a); expect(k3?.a).toBe(k.a);
    }
    expect(n).toBeGreaterThan(0);
  });
  it('à tout instant quelques promeneurs sur 36 regardent leur téléphone, jamais la moitié ; chacun le sort au fil de dix minutes, pas tous ensemble', () => {
    const attendu = 36 * TEL_PART * (TEL_MIN + TEL_PLUS / 2) / TEL_CASE; let somme = 0, pas = 0, max = 0; const vus = new Set<number>();
    for (let t = 0; t < 600; t += 1) {
      let n = 0; for (let i = 0; i < 36; i++) if (telPose(i, t)) { n++; vus.add(i); }
      somme += n; pas++; max = Math.max(max, n);
    }
    // part attendue : part des cases × durée moyenne / durée de la case (5,8 personnes sur 36)
    expect(somme / pas).toBeGreaterThan(attendu * 0.7); expect(somme / pas).toBeLessThan(attendu * 1.3);
    expect(max).toBeLessThan(18); expect(vus.size).toBeGreaterThanOrEqual(33);
  });
  it('le boîtier apparaît après le début du geste et disparaît après sa fin', () => {
    const i = 5; let k = null as ReturnType<typeof telCreneau>; for (let t = 0; t < 600 && !k; t += 1) k = telCreneau(i, t);
    expect(k).not.toBeNull(); const { a, b: fin } = k!;
    expect(telPose(i, a - 0.01)).toBe(false); expect(telPose(i, a + 0.01)).toBe(true); expect(telVu(i, a + 0.01)).toBe(false);
    expect(telVu(i, a + TEL_SORT + 0.01)).toBe(true); expect(telPose(i, fin + 0.01)).toBe(false);
    expect(telVu(i, fin + 0.01)).toBe(true); expect(telVu(i, fin + TEL_RANGE + 0.01)).toBe(false);
  });
});

describe('téléphone en main : la pose (T125, B4)', () => {
  it('à l\'arrêt : la main droite devant la poitrine, sous le menton ; la gauche reste en bas ; la tête penche vers l\'écran ; les pieds ne bougent pas', () => {
    cas(c => {
      const t = S['tel' + c], r = S['repos' + c];
      expect(t.avD, 'avancée' + c).toBeGreaterThan(0.14); expect(t.avD).toBeLessThan(0.36); expect(t.avD - r.avD).toBeGreaterThan(0.15);
      expect(t.hD, 'hauteur' + c).toBeGreaterThan(-0.42); expect(t.hD).toBeLessThan(-0.16); expect(r.hD).toBeLessThan(-0.55);
      expect(t.hG).toBeLessThan(-0.5); expect(t.avT - r.avT, 'tête' + c).toBeGreaterThan(0.012);
      expect(t.pieds).toBeLessThan(r.pieds + 0.002);
      // rangé : tout revient comme avant
      expect(Math.abs(S['tel range' + c].hD - r.hD)).toBeLessThan(0.01); expect(Math.abs(S['tel range' + c].avD - r.avD)).toBeLessThan(0.01);
    });
  });
  it('en marchant : la main reste devant la poitrine au lieu de balancer, les jambes sont celles de la marche', () => {
    cas(c => {
      const t = S['marche tel' + c], r = S['marche' + c];
      expect(t.avD).toBeGreaterThan(0.17); expect(t.hD).toBeGreaterThan(-0.42); expect(t.course).toBeLessThan(r.course * 0.4);
      expect(t.pieds).toBeLessThan(r.pieds * 1.05 + 0.001);
    });
  });
  it('en courant : rien, le bras court', () => {
    cas(c => { const t = S['course tel' + c], r = S['course' + c]; // la main balance comme sans téléphone (course avant-arrière sur une seconde ; tenue devant la poitrine elle ferait dix fois moins)
      expect(t.course).toBeGreaterThan(r.course * 0.9); expect(t.course).toBeGreaterThan(S['marche tel' + c].course * 5); });
  });
  it('image par image : la main ne saute pas à la sortie, au rangement, coupée net, à l\'arrêt, au départ, ni sous un coup de poing ou une chute', () => {
    cas(c => {
      const poing = S['poing' + c].mains;
      // le poids va à vitesse bornée : moins du tiers du saut par image du coup de poing mesuré sur la même personne
      for (const n of ['tel', 'tel range', 'tel coupe', 'marche tel', 'arret tel', 'depart tel']) expect(S[n + c].mains, n + c).toBeLessThan(poing * 0.33);
      // coupé par un coup de poing ou une chute : pas plus que le même coup et la même chute sans téléphone, à 15 % près
      expect(S['tel puis poing' + c].mains).toBeLessThan(poing * 1.15); expect(S['tel puis chute' + c].mains).toBeLessThan(S['chute' + c].mains * 1.15);
    });
  });
});

// Revue de T125 : un coup de poing donné téléphone sorti arrivait à 1,1 à 4,3 cm de sa place au contact (0,2 s).
describe('téléphone en main : un coup de poing arrive à sa place', () => {
  it('au contact (0,2 s), la main qui frappe est à moins de 1 cm de celle du même coup sans téléphone', () => {
    const J = b.J; let pire = 0;
    for (const hz of [120, 60]) for (const pf of [0, 4, 7]) {
      const m = marcheur(b, pf % 8, pf, hz), main = (avant: Partial<Pose>) => {
        for (let k = 0; k < 3 * hz; k++) m.pas('', 1, 0, 4, { ...avant, maintien: 10 });
        for (let k = 0; k < Math.round(0.2 * hz); k++) m.pas('', 1, 0, 4, { ...avant, maintien: 10, act: ACT_JAB, actT: (k + 1) / hz });
        const r = [MG, MD].map(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
        for (let k = 0; k < 2 * hz; k++) m.pas('', 1, 0, 4, { maintien: 10 });
        return r;
      };
      const sans = main({}), avec = main({ tel: true });
      // ce qui reste vient du raccord commun à tous les gestes coupés (raccord.ts), pas du téléphone
      for (let q = 0; q < 2; q++) { const e = Math.hypot(avec[q][0] - sans[q][0], avec[q][1] - sans[q][1], avec[q][2] - sans[q][2]); pire = Math.max(pire, e); expect(e, `${hz} Hz profil ${pf} main ${q}`).toBeLessThan(0.01); }
    }
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T125_MESURE) console.log('contact pire', pire.toFixed(4));
  });
});

// Demandé à la reprise de T125 : la main contre la poitrine sur les profils larges. Sur les dix profils, le poignet droit (os) par
// rapport à l'avant de la poitrine du gabarit de calin.ts (`xf`, mesuré sur le maillage au repos de chaque modèle), à l'arrêt et en marchant ;
// le tronc posé recule ou avance avec le maintien, donc poignet et poitrine sont pris par rapport à l'os du haut du dos (spine_03).
describe('téléphone en main : la main reste devant la poitrine sur les dix profils', () => {
  it('le poignet est à plus de 5 cm devant la poitrine du modèle, à l\'arrêt comme en marchant', () => {
    let pire = 9; const DOS = B.spine_03, J = b.J, MES = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T125_MESURE;
    for (let pf = 0; pf < 10; pf++) {
      const m = marcheur(b, pf % 8, pf, 60), G = b.P.gabarit(pf % 8)!, g = G.g, xf = g[9], r: number[] = [];
      // avant du tronc à la hauteur h : le plus avancé de la poitrine (xf) et de la section elliptique entre taille (g[0..3]) et omoplates (g[4..7])
      const avant = (h: number) => { const t = Math.max(0, Math.min(1.2, (h - g[0]) / (g[4] - g[0]))); return Math.max(xf, g[1] + (g[5] - g[1]) * t + g[2] + (g[6] - g[2]) * t); };
      for (const v of [0, 1.4]) {
        let min = 9; for (let k = 0; k < 240; k++) { m.pas('', 1, v, 4, v ? { tel: true } : { tel: true, maintien: 10 }); if (k >= 150) min = Math.min(min, J[MD * 3] - J[DOS * 3] + G.R[DOS * 3] - avant(J[MD * 3 + 1] - J[DOS * 3 + 1] + G.R[DOS * 3 + 1])); }
        r.push(min); pire = Math.min(pire, min); if (!MES) expect(min, `profil ${pf} à ${v} m/s`).toBeGreaterThan(0.05);
      }
      if (MES) console.log('poitrine p' + pf, 'pf', G.pf, 'xf', xf.toFixed(3), 'arrêt', r[0].toFixed(3), 'marche', r[1].toFixed(3));
      for (let k = 0; k < 120; k++) m.pas('', 1, 0, 4, { maintien: 10 });
    }
  });
});
