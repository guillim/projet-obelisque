// Corps en mouvement (T124), sans navigateur : le rendu des personnages posé image par image sur le banc de test/banc-pose.ts.
// B310 : la foulée d'une personne arrêtée reste aux pieds côte à côte ; B316 : début du coup de batte, main gauche ; B263 : cap dessiné
// d'une prise au sol lancée en plein demi-tour et d'une personne téléportée. T124_MESURE=1 affiche les mesures.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, joueur, retard, type Banc, type Image } from './banc-pose';
import { B } from '../src/personnages/squelette';
import { BATTE_IMPACT } from '@shared/dommages';
import type { Pose } from '../src/people';

const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), CAP = 66;
let b: Banc;
beforeAll(async () => { b = await banc(4); }, 60000);
const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T124_MESURE;
const note = (k: string, v: number) => { if (MESURE) console.log(`T124 ${k} : ${v.toFixed(4)}`); return v; };

describe('B310 : foulée à l\'arrêt', () => {
  it('60 personnes arrêtées (debout depuis le début, ou après 3 s de marche) : la foulée reste aux pieds côte à côte', () => {
    const { P } = b; let rnd = 12345, tournent = 0; const al = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, repos = new Set<string>();
    for (let c = 0; c < 60; c++) {
      P.hide(0); P.look(0, 1, 0x808080); P.debug(0, 0);
      let x = (al() - 0.5) * 300, y = (al() - 0.5) * 300, v = 0, t = 100 + c * 50; const h = al() * 6.28, vu = new Set<string>();
      for (let k = 0; k < 60 * 14; k++) {
        v += Math.max(-4 / 60, Math.min(4 / 60, (c % 2 === 0 && k > 30 && k < 200 ? 1.4 : 0) - v));
        x += v * Math.cos(h) / 60; y += v * Math.sin(h) / 60; t += 1 / 60;
        P.pose(0, { x, y, h, phase: 0, speed: v }, t);
        if (k >= 600) vu.add(P.foulee(0).toFixed(6));
      }
      if (vu.size > 1) tournent++; else repos.add([...vu][0]);
    }
    P.hide(0);
    // avant T124 : 39 des 60 tournaient encore 10 s après l'arrêt
    expect(note('B310 foulees qui tournent sur 60', tournent)).toBe(0);
    for (const r of repos) expect(['0.250000', '0.750000']).toContain(r);
  });
});

describe('B316 : début du coup de batte', () => {
  const TI = BATTE_IMPACT, SEUIL_D = 1.8, SEUIL_G = 3.3;
  // plus grand déplacement par image de la main gauche (0) ou droite (1) par rapport au bassin, entre deux instants du coup lancé à t0
  const pic = (l: Image[], q: number, t0: number, t1: number) => { let m = 0; for (let k = 1; k < l.length; k++) if (l[k].t > t0 && l[k].t <= t1) m = Math.max(m, Math.hypot(...l[k].main[q].map((x, a) => x - l[k - 1].main[q][a]))); return m; };
  const coup = (v: number) => (t: number): Partial<Pose> => t > 2 ? { batte: true, batteT: t - 2, batteV: v, maintien: 0 } : { batte: true, maintien: 0 };
  const AVANT: Record<string, (t: number) => { mx: number; gel?: boolean }> = { debout: () => ({ mx: 0 }), marche: t => t < 2 ? { mx: 0.25 } : { mx: 0, gel: true }, sprint: t => t < 1.9 ? { mx: 1 } : t < 2 ? { mx: 0 } : { mx: 0, gel: true } };
  for (const hz of [120, 60]) for (const v of [0, 1]) it(`${hz} Hz, coup ${v ? 'de haut' : 'à plat'} : la main gauche ne saute pas à la première image, quoi que fît le bras`, () => {
    let milieu = 0;
    for (const nom in AVANT) { const l = joueur(b, 0, 1, hz, 3, AVANT[nom], coup(v));
      if (nom === 'debout') milieu = note(`B316 ${hz} v${v} milieu`, pic(l, 0, 2.06, 2 + TI));
      // avant T124, en marchant : 0,255 m à plat et 0,250 de haut à 120 Hz, pour 0,135 et 0,308 au milieu du coup
      expect(note(`B316 ${hz} v${v} debut ${nom}`, pic(l, 0, 2 - 1e-6, 2.06))).toBeLessThan(0.95 * milieu); }
  });
  it('coup de haut à 120 Hz : pendant l\'armé les mains ne filent pas au milieu de l\'intervalle', () => {
    const l = joueur(b, 0, 1, 120, 3, AVANT.debout, coup(1)), arme = l.filter(x => x.t > 2 - 1e-6 && x.t <= 2 + TI * 0.55 + 1e-6);
    const rapport = (q: number) => { let chemin = 0, p = 0; for (let k = 1; k < arme.length; k++) { const d = Math.hypot(...arme[k].main[q].map((x, a) => x - arme[k - 1].main[q][a])); chemin += d; p = Math.max(p, d); } return p / (chemin / (arme.length - 1)); };
    // plus grand déplacement par image rapporté à la moyenne de l'armé : un lissage régulier donne 1,5 ; mesuré 1,45 à droite et 2,65 à gauche
    // (la main gauche rejoint le manche pendant l'armé), 2,21 et 4,15 avant T124
    expect(note('B316 arme pic / moyenne, main droite', rapport(1))).toBeLessThan(SEUIL_D);
    expect(note('B316 arme pic / moyenne, main gauche', rapport(0))).toBeLessThan(SEUIL_G);
  });
  it('au contact (0,24 s) le bras gauche est celui de la clé, quoi que fît le bras avant le coup', () => {
    const { P, J } = b, dir = (v: number, vit: number) => { P.hide(0); P.look(0, 1, 0x808080); P.debug(0, 0.1); let t = 900;
      for (let k = 0; k < 120; k++) { t += 1 / 60; P.pose(0, { x: 3, y: 3, h: 0, phase: 0, speed: vit, batte: true, maintien: 0 }, t); }
      // le coup, posé jusqu'à l'instant exact du contact
      for (const bt of [0.06, 0.12, 0.18, TI]) { t += 0.06; P.probe(0); P.pose(0, { x: 3, y: 3, h: 0, phase: 0, speed: vit, batte: true, batteT: bt, batteV: v, maintien: 0 }, t); }
      const d = [0, 1, 2].map(a => J[B.hand_l * 3 + a] - J[B.lowerarm_l * 3 + a]), n = Math.hypot(...d); P.hide(0); return d.map(x => x / n); };
    for (const v of [0, 1]) { const a = dir(v, 0), c = dir(v, 1.4);
      expect(note(`B316 contact v${v} ecart de direction de l'avant-bras gauche`, Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]))).toBeLessThan(1e-4); }
  });
});

describe('B263 : cap dessiné', () => {
  for (const hz of [120, 60]) for (const act of [8, 9]) it(`${hz} Hz : une prise au sol (${act === 8 ? 'auteur' : 'personne prise'}) lancée 0,25 s après un demi-tour au sprint ne fait plus pivoter le corps d'un bloc`, () => {
    const d = 0.25, l = joueur(b, 0, 1, hz, 3.2, t => t < 2 ? { mx: 1 } : t < 2 + d ? { mx: -1 } : { mx: 0, gel: true }, t => t > 2 + d ? { act, actT: t - 2 - d, ax: 26, ay: 40, ah: Math.PI } : {});
    const k = l.findIndex(x => x.t > 2 + d + 1e-6); let pas = 0; for (let j = k; j < l.length; j++) pas = Math.max(pas, Math.abs(tour(l[j].rh - l[j - 1].rh)));
    // la scène a bien un retard au début de la prise (1,1 rad), sans quoi le test ne prouverait rien
    expect(note(`B263 prise ${act} ${hz} retard avant`, retard(l[k - 1]))).toBeGreaterThan(0.8);
    // 20 rad/s au plus (régime des gestes), sur l'image la plus longue du banc (1/hz + 2 ms) ; avant T124 : tout le retard en une image
    expect(note(`B263 prise ${act} ${hz} plus grand pas du cap (rad)`, pas)).toBeLessThan(20 * (1 / hz + 0.002) * 1.02);
    // rejoint quand la racine imposée prend tout le poids (0,12 s), et jusqu'à la fin
    expect(note(`B263 prise ${act} ${hz} retard a 0,12 s`, Math.max(...l.filter(x => x.t >= 2 + d + 0.12).map(retard)))).toBeLessThan(0.02);
  });
  it('prise au sol lancée debout, sans retard : le cap dessiné est celui de la simulation à chaque image', () => {
    const l = joueur(b, 0, 1, 120, 3.2, t => t < 2 ? { mx: 0 } : { mx: 0, gel: true }, t => t > 2 ? { act: 8, actT: t - 2, ax: 26, ay: 40, ah: 1 } : {});
    expect(Math.max(...l.filter(x => x.t > 2).map(retard))).toBeLessThan(1e-9);
  });
  it('personne téléportée : face à son nouveau cap dès la première image ; déplacée de moins de 1,5 m, elle tourne comme avant', () => {
    const { P, J } = b, arrive = (D: number) => { P.hide(0); P.look(0, 1, 0x808080); let t = 300, e0 = 0, n = 0;
      for (let k = 0; k < 240; k++) { t += 1 / 120; const tp = k >= 120; P.probe(0); P.pose(0, { x: tp ? 5 + D : 5, y: 5, h: tp ? 2.5 : 0, phase: 0, speed: 0 }, t);
        const e = Math.abs(tour(2.5 - J[CAP])); if (k === 120) e0 = e; if (tp && e > 0.01) n++; }
      P.hide(0); return [e0, n / 120]; };
    const loin = arrive(55), juste = arrive(1.7), pres = arrive(1.3), sur = arrive(0);
    note('B263 teleporte 55 m, retard a la premiere image', loin[0]); note('B263 deplace de 1,3 m, duree du tour (s)', pres[1]);
    expect(loin[0]).toBeLessThan(1e-6); expect(loin[1]).toBe(0); expect(juste[0]).toBeLessThan(1e-6);
    // de part et d'autre du seuil (1,5 m) : en deçà, le même tour que sur place
    expect(pres[0]).toBeGreaterThan(2); expect(pres[1]).toBe(sur[1]); expect(sur[1]).toBeGreaterThan(0.15);
  });
});
