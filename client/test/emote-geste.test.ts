// Geste du corps avec une émoticône (T119, B28), sans navigateur : le rendu des personnages posé image par image sur le banc de
// test/banc-pose.ts, à 120 et 60 Hz (deux poses par pas de simulation à 120 Hz), horloge décalée de ±2 ms. `T119_MESURE=1` écrit les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { E_DANCE, E_HEART, E_HELLO } from '@shared/emote';
import { SALUT_S, DANSE_S } from '../src/personnages/emote';
import { ACT_JAB } from '../src/personnages/gestes';

// os de la sonde : mains gauche et droite, tête (le bassin est l'os 0)
const MG = 9, MD = 13, TETE = 5, PIEDS = [16, 20];
type Vue = { mains: number; pieds: number; hautD: number; hautG: number; bassin: number; glisse: number; glisse95: number; trajet: number };
let b: Banc; const S: Record<string, Vue> = {};

/** Joue `sec` secondes image par image et relève : plus grand déplacement par image des mains et des pieds (repère du bassin), plus
 *  grande hauteur de chaque main par rapport à l'os de la tête, course verticale du bassin ; glissement des pieds comme test/anim.mjs :
 *  vitesse horizontale (m/s) d'une cheville à moins de 1,2 cm de sa hauteur d'appui aux deux images (moyenne, 95e centile), et le plus
 *  long trajet horizontal (m) d'un pied en appui sur la séquence (personne sur place : le repère du corps est celui du monde). */
function joue(m: ReturnType<typeof marcheur>, nom: string, hz: number, sec: number, v: number, o: (t: number) => Partial<Pose>, acc = 4): Vue {
  const J = b.J, r: Vue = { mains: 0, pieds: 0, hautD: -9, hautG: -9, bassin: 0, glisse: 0, glisse95: 0, trajet: 0 }; let y0 = 9, y1 = -9;
  const F: number[][][] = [[], []];
  for (const k of Object.keys(m.sauts)) delete m.sauts[k];
  for (let k = 0; k < sec * hz; k++) {
    m.pas('x', 1, v, acc, () => o(k / hz));
    y0 = Math.min(y0, J[1]); y1 = Math.max(y1, J[1]); r.bassin = y1 - y0;
    PIEDS.forEach((p, j) => F[j].push([J[p * 3], J[p * 3 + 1], J[p * 3 + 2]]));
    r.hautD = Math.max(r.hautD, J[MD * 3 + 1] - J[TETE * 3 + 1]); r.hautG = Math.max(r.hautG, J[MG * 3 + 1] - J[TETE * 3 + 1]);
  }
  const sp: number[] = [];
  for (const f of F) {
    const bas = Math.min(...f.map(p => p[1])); let tr = 0;
    for (let k = 1; k < f.length; k++) if (f[k][1] < bas + 0.012 && f[k - 1][1] < bas + 0.012) { const d = Math.hypot(f[k][0] - f[k - 1][0], f[k][2] - f[k - 1][2]); sp.push(d * hz); tr += d; }
    r.trajet = Math.max(r.trajet, tr);
  }
  if (sp.length) { sp.sort((a, c) => a - c); r.glisse = sp.reduce((a, c) => a + c, 0) / sp.length; r.glisse95 = sp[Math.floor(sp.length * 0.95)]; }
  r.mains = m.sauts['x mains'] ?? 0; r.pieds = m.sauts['x pieds'] ?? 0; S[nom] = r; return r;
}
const salut = (t: number): Partial<Pose> => ({ emo: E_HELLO, emoT: t }), danse = (t: number): Partial<Pose> => ({ emo: E_DANCE, emoT: t }), rien = (): Partial<Pose> => ({});

beforeAll(async () => {
  b = await banc(8);
  for (const hz of [120, 60]) for (const pf of [0, 4, 7]) {
    const m = marcheur(b, pf % 8, pf, hz), c = ` ${hz} p${pf}`;
    joue(m, 'repos' + c, hz, 2, 0, rien);
    joue(m, 'salut' + c, hz, SALUT_S + 0.6, 0, salut);
    joue(m, 'coeur' + c, hz, 2, 0, t => ({ emo: E_HEART, emoT: t }));                                  // témoin : une émoticône sans geste
    joue(m, 'salut coupe' + c, hz, 1.6, 0, t => t < 0.6 ? salut(t) : {});                               // la bulle disparaît d'un coup
    joue(m, 'poing' + c, hz, 1.6, 0, t => t < 0.7 ? { act: ACT_JAB, actT: t } : {});
    joue(m, 'salut puis poing' + c, hz, 2.4, 0, t => t < 0.7 ? salut(t) : t < 1.4 ? { act: ACT_JAB, actT: t - 0.7, emo: E_HELLO, emoT: t } : salut(t));
    joue(m, 'salut relance' + c, hz, 3.4, 0, t => salut(t < 1.05 ? t : t - 1.05));                      // même émoticône une seconde plus tard
    joue(m, 'salut crepe' + c, hz, SALUT_S + 0.6, 0, t => ({ ...salut(t), hold: true }));
    joue(m, '', hz, 1.5, 0, rien);
    joue(m, '', hz, 1.5, 0, () => ({ tel: true }));
    joue(m, 'salut telephone' + c, hz, SALUT_S + 0.6, 0, t => ({ ...salut(t), tel: true }));
    joue(m, 'danse telephone' + c, hz, DANSE_S + 0.8, 0, t => ({ ...danse(t), tel: true }));
    joue(m, '', hz, 1.5, 0, rien);
    joue(m, 'danse' + c, hz, DANSE_S + 0.8, 0, danse);
    joue(m, 'apres danse' + c, hz, 1, 0, rien);
    joue(m, 'depart' + c, hz, 1.5, 1.4, rien); joue(m, 'marche' + c, hz, 2, 1.4, rien);
    joue(m, 'marche salut' + c, hz, SALUT_S + 0.6, 1.4, salut);
    joue(m, 'marche danse' + c, hz, 2, 1.4, danse);
    joue(m, '', hz, 2, 0, rien);
    joue(m, 'danse puis depart' + c, hz, 2.5, 0, danse, 4); S['danse puis depart' + c] = joue(m, 'danse puis depart' + c, hz, 1.5, 1.4, t => danse(t + 2.5));
    b.P.hide(pf % 8);
  }
  if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T119_MESURE) for (const k of Object.keys(S).sort()) if (k) console.log(k.padEnd(28), Object.entries(S[k]).map(([n, x]) => `${n} ${(x * 100).toFixed(1)}`).join('  '), 'cm');
}, 120000);

const cas = (f: (c: string) => void) => { for (const hz of [120, 60]) for (const pf of [0, 4, 7]) f(` ${hz} p${pf}`); };

describe('geste du corps avec une émoticône (T119, B28)', () => {
  it('bonjour : la main droite monte au-dessus de la tête, la gauche reste en bas, les pieds ne bougent pas ; une émoticône sans geste ne lève rien', () => {
    cas(c => {
      expect(S['salut' + c].hautD).toBeGreaterThan(0.03); expect(S['salut' + c].hautG).toBeLessThan(-0.5);
      expect(S['coeur' + c].hautD).toBeLessThan(-0.3); expect(S['repos' + c].hautD).toBeLessThan(-0.3);
      expect(S['salut' + c].pieds).toBeLessThan(S['repos' + c].pieds + 0.002);
    });
  });
  it('bonjour, une crêpe dans la main droite : c\'est la main gauche qui salue', () => {
    cas(c => { expect(S['salut crepe' + c].hautG).toBeGreaterThan(0.03); expect(S['salut crepe' + c].hautD).toBeLessThan(-0.2); });
  });
  it('bonjour, le téléphone dans la main droite (T125) : la gauche salue, la droite garde l\'écran devant la poitrine ; ni salut ni danse ne font sauter une main', () => {
    cas(c => {
      expect(S['salut telephone' + c].hautG).toBeGreaterThan(0.03); expect(S['salut telephone' + c].hautD).toBeLessThan(-0.1);
      expect(S['salut telephone' + c].mains).toBeLessThan(S['poing' + c].mains / 2);
      expect(S['danse telephone' + c].mains).toBeLessThan(S['poing' + c].mains / 2);
    });
  });
  it('bonjour image par image : la main ne saute pas, ni à l\'entrée, ni à la sortie, ni coupée net, ni relancée, ni sous un coup de poing', () => {
    cas(c => {
      const poing = S['poing' + c].mains;
      // moins de la moitié du saut par image du coup de poing mesuré sur la même personne, et la vitesse du poids est bornée par PENTE
      for (const n of ['salut', 'salut coupe', 'salut relance', 'salut crepe', 'marche salut']) expect(S[n + c].mains, n + c).toBeLessThan(poing * 0.45);
      expect(S['salut puis poing' + c].mains).toBeLessThan(poing * 1.35);
    });
  });
  it('bonjour en marchant : les jambes sont celles de la marche', () => {
    cas(c => { expect(Math.abs(S['marche salut' + c].pieds - S['marche' + c].pieds)).toBeLessThan(0.004); expect(S['marche salut' + c].hautD).toBeGreaterThan(0.03); });
  });
  it('danse : tout le corps danse sur place, puis revient à l\'attente sans saut', () => {
    cas(c => {
      // le bassin rebondit et les mains bougent, bien plus qu'à l'attente (la boucle du pack garde les pieds près du sol)
      expect(S['danse' + c].bassin).toBeGreaterThan(S['repos' + c].bassin + 0.03); expect(S['danse' + c].mains).toBeGreaterThan(S['repos' + c].mains * 5);
      expect(S['danse' + c].mains).toBeLessThan(S['poing' + c].mains * 0.75); expect(S['danse' + c].pieds).toBeLessThan(S['depart' + c].pieds * 1.5);
      // pieds tenus au sol : sous les plafonds de glissement de test/anim.mjs (0,07 m/s en moyenne, 0,2 au 95e centile), et moins de 6 cm de trajet en 3,8 s
      // (jambes données au clip : 0,09 à 0,11 m/s en moyenne et 21 à 36 cm, revue T119)
      expect(S['danse' + c].glisse, 'glisse' + c).toBeLessThan(0.07); expect(S['danse' + c].glisse95, 'glisse95' + c).toBeLessThan(0.2); expect(S['danse' + c].trajet, 'trajet' + c).toBeLessThan(0.06);
      expect(S['apres danse' + c].pieds).toBeLessThan(S['repos' + c].pieds + 0.002); expect(S['apres danse' + c].mains).toBeLessThan(S['repos' + c].mains + 0.004);
    });
  });
  it('danse en marchant : rien ne change à la marche ; danse coupée par un départ : pas plus de saut qu\'un départ ordinaire', () => {
    cas(c => {
      expect(Math.abs(S['marche danse' + c].pieds - S['marche' + c].pieds)).toBeLessThan(0.004); expect(Math.abs(S['marche danse' + c].mains - S['marche' + c].mains)).toBeLessThan(0.004);
      expect(S['danse puis depart' + c].pieds).toBeLessThan(S['depart' + c].pieds * 1.5); expect(S['danse puis depart' + c].mains).toBeLessThan(S['poing' + c].mains * 0.75);
    });
  });
});
