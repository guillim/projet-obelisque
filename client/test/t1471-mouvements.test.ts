// T1471 : la suite de mouvements capturés (départ, marche, arrêt, virage), jouée sur les corps du paquet par le vrai code de pose. Les os
// posés sont lus image par image, à 60 et 120 Hz, horloge décalée de ±2 ms. T1471_MESURE=1 affiche sans juger. Aucun navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import type * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import type { Pose } from '../src/personnages/couche';
import { peau, profondeur, type Corps } from './peau-calin';
import { lireBanque, poserSequence, sequence, suivre, type Banque, type Bout, type Mouvement, type Sequence } from '../src/personnages/mouvements';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T1471_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T1471 ' + a.join(' ') + '\n'); };
const N = 9, MOI = 8, BRAS = new Set([7, 8, 9, 11, 12, 13]), SUIVIS = { mains: [9, 13], pieds: [16, 20], tete: [5] };
// plus grand déplacement permis au changement de mouvement, cm par image à 60 Hz : celui d'un pas normal du clip (le pied lancé va à 4,5 m/s)
const BORNE: Record<string, number> = { mains: 3.5, pieds: 7.5, tete: 1 };
let b: Banc, B4: Banque, S: Sequence, suite: Bout[], T = 0, octets = 0;
beforeAll(async () => {
  b = await banc(N); await chargerPaquet(b); b.P.look(MOI, 0, 0x808080, 1);
  const texte = readFileSync(new URL('../public/tex/m1-h1-mouvements.txt', import.meta.url), 'utf8') as string; octets = texte.length; B4 = lireBanque(texte); S = sequence(B4); ({ suite, T } = S);
});

interface Image { t: number; m: string; /** os dans le monde (x, hauteur, z) */ os: number[][]; /** os autour du bassin, axes du monde */ rel: number[][]; x: number; y: number; h: number; /** cap dessiné − cap demandé, rad */ retard: number }
/** La séquence posée comme le jeu la pose (poserSequence) sur la personne i, 1 s debout avant, 1,5 s après ; `coupe` : s où tout s'arrête
 *  (interrompue, debout sur place) ; `actuel` : le témoin ; `vue` : à chaque image posée. */
function joue(i: number, hz: number, o: { coupe?: number; actuel?: boolean; change?: (m: Mouvement) => Mouvement; vue?: (e: Image) => void } = {}): Image[] {
  const fin = o.coupe ?? T, out: Image[] = [];
  b.P.hide(i); const g = b.P.gabarit(i)!, hanche = g.R[1] * g.ech[0]; b.P.probe(i);
  for (let k = 0; k < (fin + 2.5) * hz; k++) {
    const t = k / hz - 1 + (k % 3 - 1) * 0.002, on = t >= 0 && t < fin, q: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0 };
    poserSequence(S, o.coupe === undefined ? t : Math.min(t, fin), hanche, !!o.actuel, q);
    if (o.coupe !== undefined && !on) { q.speed = 0; q.mvt = undefined; }
    if (q.mvt && o.change) q.mvt = o.change(q.mvt);
    const m = on ? S.tr.m.nom : 'debout'; q.y += i * 20; b.P.pose(i, q, 100 + i * 50 + t);
    const J = b.J, c = Math.cos(J[66]), s = Math.sin(J[66]), os = Array.from({ length: 22 }, (_, p) => [q.x + J[p * 3] * c + J[p * 3 + 2] * s, J[p * 3 + 1], -q.y - J[p * 3] * s + J[p * 3 + 2] * c]);
    const e = { t, m: o.actuel && on ? 'témoin' : m, os, rel: os.map(p => p.map((v, a) => v - os[0][a])), x: q.x, y: q.y, h: J[66], retard: Math.abs(Math.atan2(Math.sin(J[66] - q.h), Math.cos(J[66] - q.h))) }; out.push(e); o.vue?.(e);
  }
  return out;
}
const loin = (a: number[], q: number[]) => Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]);
/** Plus grand déplacement d'une image à l'autre (cm), autour du bassin : pendant les mouvements, et dans les deux images qui suivent un changement. */
function sauts(E: Image[], os: number[]): { plein: number; change: number; ou: string } {
  let plein = 0, change = 0, ou = '', dep = 9;
  for (let k = 1; k < E.length; k++) { if (E[k].m !== E[k - 1].m) dep = 0; else dep++; const d = 100 * Math.max(...os.map(q => loin(E[k].rel[q], E[k - 1].rel[q]))); if (dep < 2) { if (d > change) { change = d; ou = E[k - 1].m + '>' + E[k].m; } } else plein = Math.max(plein, d); }
  return { plein, change, ou };
}
/** Chemin parcouru au sol (cm) par le point d'appui de chaque pied posé : tant que sa cheville ou l'avant du pied reste à moins de 1 cm de sa
 *  hauteur posée pendant 0,12 s au moins (un pied lancé qui frôle le sol n'est pas un appui) ; les 2 images du bord ne comptent pas. */
function glisse(E: Image[], hz: number): { nb: number; moyen: number; max: number; ou: string } {
  const os = [16, 17, 20, 21], bas = os.map(q => Math.min(...E.map(e => e.os[q][1]))), v: number[] = []; let ou = '', max = 0;
  for (const p of [0, 2]) { const pose = E.map(e => [p, p + 1].some(a => e.os[os[a]][1] < bas[a] + 0.01));
    for (let k = 0; k < E.length; k++) { if (!pose[k]) continue; let z = k; while (z + 1 < E.length && pose[z + 1]) z++;
      if (z - k >= 0.12 * hz) { let m = 0; for (let j = k + 3; j < z - 1; j++) m += 100 * Math.min(...[p, p + 1].map(a => Math.hypot(E[j].os[os[a]][0] - E[j - 1].os[os[a]][0], E[j].os[os[a]][2] - E[j - 1].os[os[a]][2]))); v.push(m); if (m > max) { max = m; ou = `${E[k].m} ${E[k].t.toFixed(2)} a ${E[z].t.toFixed(2)}`; } }
      k = z; } }
  return { nb: v.length, moyen: v.reduce((a, x) => a + x, 0) / v.length, max, ou };
}

describe('mouvements capturés (T1471)', () => {
  it('le trajet : 20 s, trois côtés à angle droit, chaque mouvement part de là où finit le précédent', () => {
    dire('durée', T.toFixed(3), suite.map(q => `${q.m.nom} ${q.t0.toFixed(2)} (${q.x.toFixed(2)}, ${q.y.toFixed(2)}, ${(q.h * 180 / Math.PI).toFixed(0)}°)`).join(' ; '));
    expect(T).toBeGreaterThan(19.5); expect(T).toBeLessThan(20.5); expect(suite[10].h).toBeCloseTo(Math.PI, 2);
    const tr = (t: number) => ({ ...suivre(suite, t, 1, { m: B4.depart, t: 0, x: 0, y: 0, h: 0 }) }); let d = 0, a = 0;
    for (let t = 0; t < T; t += 1 / 120) { const p = tr(t), q = tr(t + 1 / 120); d = Math.max(d, Math.hypot(q.x - p.x, q.y - p.y) * 120); a = Math.max(a, Math.abs(q.h - p.h) * 120); }
    dire('racine : au plus', d.toFixed(2), 'hanche/s et', a.toFixed(2), 'rad/s'); expect(d).toBeLessThan(2.2); expect(a).toBeLessThan(4);
  });
  it('pieds : le pied posé ne glisse pas, à 60 et 120 Hz', () => {
    for (const i of MESURE ? [MOI, 0, 1, 2, 3, 4, 5, 6, 7] : [MOI, 3, 5, 6]) for (const hz of [60, 120]) { const E = joue(i, hz), g = glisse(E, hz), a = glisse(joue(i, hz, { actuel: true }), hz);
      if (!MESURE) { expect(g.nb).toBeGreaterThan(35); expect(g.moyen).toBeLessThan(0.3); expect(g.max).toBeLessThan(2.2); }
      dire('cap en retard de', Math.max(...E.map(e => e.retard)).toFixed(3));
      dire('corps', i, 'modèle', b.P.gabarit(i)!.pf, hz, 'Hz', 'chemin des appuis', g.nb, g.moyen.toFixed(2), 'max', g.max.toFixed(1), g.ou, '; allure actuelle', a.nb, a.moyen.toFixed(2), a.max.toFixed(1), a.ou); }
  });
  it('raccords : rien ne saute, ni aux changements, ni interrompu, et la même suite sans raccord saute', () => {
    for (const i of [MOI, 3]) for (const hz of [60, 120]) for (const coupe of [undefined, 0.5, 2.3, 6.3]) { const E = joue(i, hz, { coupe });
      for (const [nom, os] of Object.entries(SUIVIS)) { const s = sauts(E, os); if (!MESURE) { expect(s.change, `${nom}, corps ${i}, ${hz} Hz, coupe ${coupe}, ${s.ou}`).toBeLessThan(BORNE[nom] * 60 / hz + 0.6); expect(s.plein).toBeLessThan((nom === 'pieds' ? 9 : nom === 'mains' ? 4.5 : 1.5) * 60 / hz + 0.5); } dire('corps', i, hz, 'Hz coupe', coupe, nom, 'en mouvement', s.plein.toFixed(2), 'au changement', s.change.toFixed(2), s.ou); } }
    // témoin : la même suite, tous ses mouvements sous la même clé (le raccord n'en voit aucun changer)
    const A = joue(MOI, 120), E = joue(MOI, 120, { change: m => ({ ...m, rang: 0 }) }), m = [A, E].map(q => sauts(q, SUIVIS.mains).change), t = [A, E].map(q => sauts(q, SUIVIS.tete).change);
    dire('avec puis sans raccord : mains', m.map(v => v.toFixed(2)), 'tête', t.map(v => v.toFixed(2)));
    expect(m[0]).toBeLessThan(m[1] / 2); expect(t[0]).toBeLessThan(t[1] / 2);
  });
  it('le corps suit le cap qu\'un mouvement lui impose (liste `geste` de cap.ts), même plus vite qu\'un virage de marche', () => {
    const retard = (mvt: boolean): number => { let d = 0; b.P.hide(1); b.P.probe(1); for (let k = 0; k < 60; k++) { const h = 17 * Math.max(0, k - 30) / 60, q: Pose = { x: 0, y: 0, h, phase: 0, speed: 0 }; if (mvt) { q.mvt = B4.virage; q.mvtT = k / 60; } b.P.pose(1, q, 900 + (mvt ? 0 : 10) + k / 60); d = Math.max(d, Math.abs(Math.atan2(Math.sin(b.J[66] - h), Math.cos(b.J[66] - h)))); } return d; };
    const a = retard(true), sans = retard(false); dire('cap imposé à 17 rad/s : retard', a.toFixed(2), 'sans mouvement', sans.toFixed(2)); expect(a).toBeLessThan(sans / 2);
  });
  it('les mains et les avant-bras ne traversent pas le corps (h1, h2, h5, h3 ; clips d\'homme : les femmes n\'y passent pas)', () => {
    for (const i of MESURE ? [MOI, 1, 2, 3, 4, 5, 6, 7] : [MOI, 2, 4, 6]) { const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), ma: number[] = [], tri: number[] = [], vus = new Set<string>();
      for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
      b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return; const x = me.geometry.index!.array, D = me.geometry.drawRange, fin = Math.min(x.length, D.start + D.count); for (let k = D.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
      for (let s = 0; s < nv; s++) if ([8, 9, 12, 13].includes(dom[s])) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 40)).join(); if (!vus.has(k)) { vus.add(k); ma.push(s); } }
      const C = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), i, m: new Float32Array(pos.length) } as unknown as Corps; let f = 0, ou = '', lu = 0;
      joue(i, 30, { coupe: suite[4].t1, vue: e => { if (e.t < 0 || e.m === 'debout' || Math.round(e.t * 30) % 2) return; lu++; peau(C, b.J, 0, 0, 0); for (const v of ma) { const p = profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]; if (p > f) { f = p; ou = `${e.m} ${e.t.toFixed(2)}`; } } } });
      dire('corps', i, lu, 'images, mains et avant-bras dans le corps', (f * 100).toFixed(2), 'cm', ou);
      if (!MESURE) { expect(lu).toBeGreaterThan(60); expect(f * 100).toBeLessThan(0.5); } }
  });
  it('témoin (allure d\'aujourd\'hui) : la racine ne saute ni aux départs, ni aux virages, ni d\'un tour à l\'autre, et le fichier reste léger', () => {
    const q: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, lu = (t: number) => { poserSequence(S, t, 1, true, q); return { x: q.x, y: q.y, h: q.h, v: q.speed }; };
    let d = 0, v = 0, a = 0; for (let t = -0.5; t < T + 1.5; t += 1 / 120) { const p = lu(t), n = lu(t + 1 / 120); d = Math.max(d, Math.hypot(n.x - p.x, n.y - p.y) * 120); v = Math.max(v, n.v); a = Math.max(a, Math.abs(Math.atan2(Math.sin(n.h - p.h), Math.cos(n.h - p.h)))); }
    dire('témoin : racine', d.toFixed(2), 'hanche/s, vitesse donnée', v.toFixed(2), 'cap', a.toFixed(3), 'rad par image');
    expect(d).toBeGreaterThan(1); expect(d).toBeLessThan(v * 1.02); expect(a).toBeLessThan(0.2);
    // le jeu repart de S.fin : même place, même cap
    const z = lu(T + 4), o = lu(0); expect(Math.hypot(z.x - S.fin.x, z.y - S.fin.y)).toBeLessThan(0.005); expect(Math.cos(z.h - S.fin.h - o.h)).toBeGreaterThan(0.9999);
    expect(octets).toBeGreaterThan(5000); expect(octets).toBeLessThan(12500);
  });
});
