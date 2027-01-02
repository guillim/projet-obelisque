// T1495 : les promeneurs choisissent leurs mouvements capturés (personnages/choix.ts). Un trajet de promeneur mené par shared/walker.ts, avec ses
// vraies accélérations (7 m/s², cap tourné sur place à 5 rad/s), posé par le vrai code de pose sur les corps du paquet. Les os sont lus image par
// image, à 60 et 120 Hz (deux images par pas), horloge décalée de ±2 ms. T1495_MESURE=1 affiche sans juger. Aucun navigateur.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { makePeds, stepPeds } from '@shared/peds';
import { makeWalker, stepWalker } from '@shared/walker';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { glisse } from './banc-mouvements';
import type { Pose } from '../src/personnages/couche';
import { armer, preparer, marcheChoisie, RETARD_MAX, type Jeu, type Piste } from '../src/personnages/choix';
import { lireBanque } from '../src/personnages/mouvements';
import { PROFILE_COUNT } from '../src/personnages/rendu';
import { refusReseau } from '../src/personnages/paquet';
import { fichierPaquet } from './paquet-commite';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T1495_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T1495 ' + a.join(' ') + '\n'); };
const N = 10, SUIVIS = { mains: [9, 13], pieds: [16, 20], tete: [5] }, rad = Math.PI / 180;
let b: Banc, J: [Jeu, Jeu];
/** « h » ou « f » : le sexe du corps posé, lu sur le nom de son modèle dans le paquet, pas sur ses clips */
const sexe = (i: number): string => { return (JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string }[] }).modeles[b.P.gabarit(i)!.pf - PROFILE_COUNT].nom[0]; };
beforeAll(async () => {
  b = await banc(N); await chargerPaquet(b);
  const K = lireBanque(readFileSync(new URL('../public/tex/m2-mouvements.txt', import.meta.url), 'utf8') as string); J = [preparer(K, 'h'), preparer(K, 'f')];
});
afterEach(() => armer(null));

/** [durée (s), vitesse voulue (m/s), direction (degrés)] ; vitesse 0 : il s'arrête et se tourne sur place vers cette direction */
type Ordre = [number, number, number];
const TRAJET: Ordre[] = [[2, 0, 0], [5, 1.4, 0], [5, 0, 0], [4, 1.4, 60], [4, 0, 60], [5, 0, 150], [4, 1.3, 150], [5, 0, 150], [4, 1.5, -90], [6, 0, 90], [4, 1.35, 90], [4, 1.35, 20], [4, 0, 20], [4, 1.4, 200], [5, 0, 200]];
interface Image { t: number; /** clip joué, « marche » (la sienne) ou « libre » */ m: string; os: number[][]; rel: number[][]; x: number; y: number; h: number; sx: number; sy: number; v: number }
function joue(i: number, hz: number, ordres: Ordre[], o: { sans?: boolean; cle?: number; pose?: (t: number) => Partial<Pose> } = {}): Image[] {
  const s = makeWalker(20, 40, 0), out: Image[] = [], par = hz / 60; let t = 0, f = 0; b.P.hide(i); b.P.probe(i);
  for (const [dur, v, a] of ordres) for (let k = 0; k < dur * hz; k++, f++) {
    if (f % par === 0) { if (v) stepWalker(s, Math.cos(a * rad), Math.sin(a * rad), { speed: v, accel: 7 }, [], 1 / 60); else { stepWalker(s, 0, 0, { speed: 1, accel: 7 }, [], 1 / 60); if (Math.hypot(s.vx, s.vy) < 0.05) { const e = Math.atan2(Math.sin(a * rad - s.h), Math.cos(a * rad - s.h)); s.h += Math.max(-5 / 60, Math.min(5 / 60, e)); } } }
    t += 1 / hz + (f % 3 - 1) * 0.002; const sp = Math.hypot(s.vx, s.vy), q: Pose = { x: s.x, y: s.y, h: s.h, phase: 0, speed: sp, cle: o.cle, ...(o.sans ? {} : { choix: 1 }), ...o.pose?.(t) };
    b.P.pose(i, q, 1000 + i * 100 + t); const J = b.J, c = Math.cos(J[66]), n = Math.sin(J[66]), os = Array.from({ length: 22 }, (_, p) => [q.x + J[p * 3] * c + J[p * 3 + 2] * n, J[p * 3 + 1], -q.y - J[p * 3] * n + J[p * 3 + 2] * c]);
    out.push({ t, m: q.mvt?.nom ?? (q.marche ? 'marche' : 'libre'), os, rel: os.map(p => p.map((w, j) => w - os[0][j])), x: q.x, y: q.y, h: J[66], sx: s.x, sy: s.y, v: sp });
  }
  return out;
}
const loin = (a: number[], q: number[]) => Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]);
function sauts(E: Image[], os: number[]): { max: number; ou: string } {
  let max = 0, ou = ''; for (let k = 1; k < E.length; k++) { const d = 100 * Math.max(...os.map(q => loin(E[k].rel[q], E[k - 1].rel[q]))); if (d > max) { max = d; ou = `${E[k - 1].m}>${E[k].m} ${E[k].t.toFixed(2)}`; } } return { max, ou };
}
const suite = (E: Image[]) => { const l: string[] = []; let d = 0; E.forEach((e, k) => { if (k === E.length - 1 || e.m !== E[k + 1].m) { l.push(`${e.m} ${(e.t - d).toFixed(2)}`); d = e.t; } }); return l.join(', '); };

describe('mouvements choisis (T1495)', () => {
  it('le trajet : chaque état joue son clip, du sexe du corps, et deux attentes de suite ne sont pas la même', () => {
    armer(J);
    for (const i of [0, 1, 2, 3]) { const E = joue(i, 60, TRAJET), noms = E.map(e => e.m).filter((m, k, l) => m !== l[k - 1]); const x = sexe(i); dire(i, 'modèle', b.P.gabarit(i)!.pf, suite(E));
      expect(noms.filter(m => m !== 'marche' && m !== 'libre').every(m => m.startsWith(x + '_'))).toBe(true);
      for (const re of [/_depart(_m)?$/, /_depart60/, /_depart120/, /_depart180/, /_arret/, /_virage90_g/, /_virage180/, /_attente/, /^marche$/]) expect(noms.some(m => re.test(m)), `${i} ${re}`).toBe(true);
      const att = noms.filter(m => /_attente/.test(m)); expect(new Set(att).size).toBeGreaterThan(2); att.forEach((m, k) => expect(k && m === att[k - 1] && noms[noms.indexOf(m) + 1] === m).toBeFalsy()); }
    expect(new Set([0, 1, 2, 3].map(sexe)).size).toBe(2);
  });
  it('pieds : un pied posé glisse de moins de 5 cm, 4 mm en moyenne au plus, à 60 et 120 Hz ; le même trajet dont la racine dérive glisse', () => {
    const lot = (sans: boolean, derive = 0) => { const v: number[] = [], r: number[] = []; for (const i of MESURE ? [0, 1, 2, 3, 4, 5] : [0, 1, 3]) for (const hz of [60, 120]) { armer(sans ? null : J); const E = joue(i, hz, TRAJET, { sans }); for (const e of E) for (const o of e.os) o[0] += derive * e.t; glisse(E, hz, 2.5).tous.forEach(q => v.push(q[0])); glisse(E, hz).tous.forEach(q => r.push(q[0])); }
      dire(sans ? 'avant' : 'après', 'dérive', derive, 'appuis', v.length, 'moyen', (v.reduce((a, x) => a + x, 0) / v.length).toFixed(2), '> 2 cm', v.filter(x => x > 2).length, 'max', Math.max(...v).toFixed(1), '; pieds qui rasent le sol (> 4 cm)', r.filter(x => x > 4).length); return { moyen: v.reduce((a, x) => a + x, 0) / v.length, max: Math.max(...v), rase: r.filter(x => x > 4).length / r.length }; };
    const a = lot(false), av = lot(true), t = lot(false, 0.2); if (MESURE) return;
    expect(a.moyen).toBeLessThan(0.4); expect(a.max).toBeLessThan(5); expect(a.max).toBeLessThan(av.max + 1); expect(a.rase).toBeLessThan(av.rase + 0.02); expect(t.moyen).toBeGreaterThan(1.5);
  });
  // départ coupé, arrêt coupé, virage coupé, demi-tour en marchant, course : chacun interrompu au milieu de son clip
  const COUPES: Ordre[] = [[1, 0, 0], [0.3, 1.4, 0], [1.5, 0, 0], [0.6, 1.4, 180], [1, 0, 180], [2, 1.4, 180], [0.4, 0, 180], [2, 1.4, 180], [0.4, 0, 180], [2, 1.4, 20], [2, 1.4, 200], [2, 0, 200], [0.8, 0, 20], [2, 1.2, -60], [1, 0, -60], [1.2, 0, 30], [1.5, 0, -150], [2, 1.3, -150], [2, 0, -150]];
  const COURSE: Ordre[] = [...COUPES, [2, 3.6, -150], [1, 1.3, -150], [2, 0, -150]];
  it('raccords : ni main, ni pied, ni tête ne saute plus qu\'aujourd\'hui (à 1 cm près), même interrompus ; sans raccord, tout saute', () => {
    const pire = (sans: boolean, T: Ordre[], is: number[]) => { const S: Record<string, number> = { mains: 0, pieds: 0, tete: 0 }, ou: Record<string, string> = {}; for (const i of is) for (const hz of [60, 120]) { const E = joue(i, hz, T, { sans }); for (const [n, os] of Object.entries(SUIVIS)) { const s = sauts(E, os); if (s.max * hz / 60 > S[n]) { S[n] = s.max * hz / 60; ou[n] = `${i}/${hz} ${s.ou}`; } } } dire(sans ? 'avant' : 'après', JSON.stringify(S), JSON.stringify(ou)); return S; };
    for (const T of [TRAJET, COUPES]) { const is = MESURE ? [0, 1, 2, 3, 4, 5] : [0, 1, 3]; armer(J); const a = pire(false, T, is); armer(null); const av = pire(true, T, is); if (!MESURE) for (const n of Object.keys(SUIVIS)) expect(a[n], n).toBeLessThan(av[n] + 1); }
    // se mettre à courir depuis l'arrêt (les promeneurs ne courent pas) : 23 cm par image au pied contre 19 aujourd'hui, limite connue
    armer(J); const c = pire(false, COURSE, [3, 5]); if (!MESURE) expect(c.pieds).toBeLessThan(25);
    // témoin : tous les clips sous le même rang, le raccord n'en voit aucun changer
    const M = J.map(j => { const r = (p: Piste): Piste => ({ ...p, m: { ...p.m, rang: 0 } }); return { ...j, departs: j.departs.map(r), tournants: j.tournants.map(t => t.map(r)), arrets: j.arrets.map(r), virages: j.virages.map(t => t.map(r)), attentes: j.attentes.map(m => ({ ...m, rang: 0 })) } as Jeu; }) as [Jeu, Jeu];
    armer(J); const a = pire(false, TRAJET, [0]); armer(M); expect(pire(false, TRAJET, [0]).mains).toBeGreaterThan(a.mains * 1.5);
  });
  it('le corps suit la trace de la simulation : jamais à côté, jamais devant, au plus RETARD_MAX derrière, et rien à l\'arrêt', () => {
    armer(J);
    for (const T of [TRAJET, COUPES]) for (const hz of [60, 120]) { const E = joue(0, hz, T); let cote = 0, loinMax = 0, repos = 0; const tr = E.map(e => [e.sx, e.sy]);
      E.forEach((e, k) => { let m = 9; for (let j = Math.max(0, k - 3 * hz); j <= k; j++) m = Math.min(m, Math.hypot(tr[j][0] - e.x, tr[j][1] - e.y)); cote = Math.max(cote, m); const d = Math.hypot(e.x - e.sx, e.y - e.sy); loinMax = Math.max(loinMax, d); if (k > 2 * hz && E.slice(k - 2 * hz, k + 1).every(q => q.v < 0.05)) repos = Math.max(repos, d); });
      dire(hz, 'écart à la trace', cote.toFixed(3), 'retard', loinMax.toFixed(3), 'après 2 s d\'arrêt', repos.toFixed(3)); expect(cote).toBeLessThan(0.03); expect(loinMax).toBeLessThan(RETARD_MAX + 0.06); expect(loinMax).toBeGreaterThan(0.25); expect(repos).toBeLessThan(0.01); }
  });
  it('le même choix pour la même personne, des marches variées, à une vitesse que leur clip peut tenir', () => {
    armer(J); const A = joue(0, 60, TRAJET, { cle: 5 }), B = joue(0, 60, TRAJET, { cle: 5 }); expect(B.map(e => e.m)).toEqual(A.map(e => e.m)); expect(B[900].os).toEqual(A[900].os);
    for (const j of J) { const t = Array.from({ length: 36 }, (_, c) => marcheChoisie(j, c, 1.4 / 0.92)); expect(new Set(t).size).toBeGreaterThan(2); for (const v of [1.1, 1.4, 1.7]) for (let c = 0; c < 36; c++) { const r = v / 0.92 / j.marches[marcheChoisie(j, c, v / 0.92)].speed; expect(r).toBeGreaterThan(0.7); expect(r).toBeLessThan(1.46); } }
  });
  it('sans la banque : exactement l\'allure d\'aujourd\'hui ; avec elle, non', () => {
    const T = TRAJET.slice(0, 6); armer(null); const a = joue(3, 60, T, { sans: true }), n = joue(3, 60, T); expect(n.map(e => e.os)).toEqual(a.map(e => e.os)); expect(n.every(e => e.m === 'libre')).toBe(true);
    armer(J); expect(joue(3, 60, T, { sans: true }).map(e => e.os)).toEqual(a.map(e => e.os)); expect(joue(3, 60, T).map(e => e.os)).not.toEqual(a.map(e => e.os));
  });
  it('autre chose prend le corps : le clip s\'efface, le retard est rendu en une demi-seconde', () => {
    armer(J); for (const de of [2.3, 5, 7.3, 9]) { const E = joue(0, 60, TRAJET, { pose: t => (t > de ? { parle: true } : {}) }), ap = E.filter(e => e.t > de); expect(ap.every(e => e.m === 'libre')).toBe(true); expect(Math.max(...ap.filter(e => e.t > de + 0.5).map(e => Math.hypot(e.x - e.sx, e.y - e.sy)))).toBeLessThan(0.02); }
  });
  it('tout contre le joueur (Pose.choix), le corps est là où la simulation le tient : au départ, à l\'arrêt, et si le joueur arrive au milieu d\'un clip', () => {
    armer(J); const ecart = (e: Image) => Math.hypot(e.x - e.sx, e.y - e.sy);
    for (const c of [0, 0.25, 0.45]) for (const i of [0, 1]) { const E = joue(i, 60, TRAJET, { pose: () => ({ choix: c }) }), m = Math.max(...E.map(ecart)); dire('choix', c, 'retard au plus', m.toFixed(3)); expect(m).toBeLessThan(0.05 + 0.3 * c); expect(E.some(e => /_depart|_arret/.test(e.m))).toBe(false); }
    let pris = 0; for (const de of [2.2, 2.5, 2.8, 3.2, 7.1, 7.3]) { const E = joue(0, 60, TRAJET.slice(0, 3), { pose: t => ({ choix: Math.max(0, Math.min(1, 1 - (t - de) / 0.2)) }) }), a = E.filter(e => e.t > de + 0.8).map(ecart); pris = Math.max(pris, ...E.filter(e => Math.abs(e.t - de) < 0.1).map(ecart)); dire('joueur à', de, 'retard ensuite', Math.max(...a).toFixed(3)); expect(Math.max(...a)).toBeLessThan(0.05); }
    expect(pris).toBeGreaterThan(0.25);
  });
  it('un câlin au plus fort du retard : le corps rejoint sa place sans bond', () => {
    armer(J); let bas = 0, pied = 0; for (const i of [0, 1]) for (let de = 2.33; de < 7.6; de += MESURE ? 0.23 : 0.69) { const E = joue(i, 60, [[2, 0, 0], [de - 2, 1.4, 0], [1.5, 0, 0]], { pose: t => ({ hug: t > de, near: true }) }); E.forEach((e, k) => { if (k && e.t > de && e.t < de + 0.5) { bas = Math.max(bas, 100 * loin(e.os[0], E[k - 1].os[0])); pied = Math.max(pied, ...[16, 20].map(o => 100 * loin(e.os[o], E[k - 1].os[o]))); } }); const z = E[E.length - 1]; expect(Math.hypot(z.x - z.sx, z.y - z.sy)).toBeLessThan(0.01); }
    dire('câlin : bassin', bas.toFixed(1), 'pied', pied.toFixed(1)); expect(bas).toBeLessThan(7); expect(pied).toBeLessThan(18);
  });
  it('une personne qui vient d\'apparaître, ou déplacée au loin, attend déjà avec un clip, prise en cours de route', () => {
    armer(J); const vus = new Set<string>(); for (const cle of [1, 2, 3, 4, 5, 6]) { joue(0, 60, [[1, 0, 0]], { cle: 99 }); b.P.hide(0); let libre = 0; const deb: number[] = [];
      for (let k = 0; k < 60; k++) { const q: Pose = { x: 200 + cle * 30 + (k > 30 ? 50 : 0), y: 40, h: 0, phase: 0, speed: 0, cle, choix: 1 }; b.P.pose(0, q, 5000 + cle * 10 + k / 60); if (q.mvt) vus.add(q.mvt.nom); else libre++; if (k === 0 || k === 31) deb.push(q.mvtT ?? 0); }
      dire('fraîche', cle, 'sans clip', libre, 'instants', deb.map(x => x.toFixed(1)).join(' ')); if (libre === 0) expect(Math.min(...deb)).toBeGreaterThan(0.05); }
    expect(vus.size).toBeGreaterThan(2);
  });
  it('ni page ouverte en fichier ni économie de données ne demandent la banque', () => {
    const avec = (protocol: string, saveData: boolean, search = '') => { vi.stubGlobal('location', { protocol, search }); vi.stubGlobal('navigator', { connection: { saveData } }); const r = refusReseau(); vi.unstubAllGlobals(); return r; };
    expect(avec('https:', false)).toBe(''); expect(avec('https:', true)).toBe('économie de données'); expect(avec('file:', false)).toBe('page locale'); expect(avec('file:', false, '?hdbase=http://x/')).toBe('');
    // sa seule demande est derrière ce refus
    const src = readFileSync(new URL('../src/jeu/mouvements.ts', import.meta.url), 'utf8') as string; expect(src).toMatch(/!== 'actuel' && !refusReseau\(\)\) quandLance\(\)/); expect(src.match(/quandLance\(\)/g)!.length).toBe(2);
  });
  it('au téléphone, une crêpe à la main : les mêmes clips aux jambes, la main garde son objet, rien ne saute', () => {
    for (const tient of [{ tel: true }, { hold: true }] as Partial<Pose>[]) { armer(J); const sans = joue(0, 60, TRAJET), E = joue(0, 60, TRAJET, { pose: () => tient }); armer(null); const av = joue(0, 60, TRAJET, { sans: true, pose: () => tient });
      expect(E.map(e => e.m)).toEqual(sans.map(e => e.m)); const ecart = Math.max(...E.map((e, k) => loin(e.rel[13], sans[k].rel[13]))), m = [sauts(E, SUIVIS.mains), sauts(av, SUIVIS.mains)], p = [sauts(E, SUIVIS.pieds), sauts(av, SUIVIS.pieds)];
      dire(JSON.stringify(tient), 'main déplacée', ecart.toFixed(2), 'mains', JSON.stringify(m), 'pieds', JSON.stringify(p)); expect(ecart).toBeGreaterThan(0.15); expect(m[0].max).toBeLessThan(m[1].max + 1); expect(p[0].max).toBeLessThan(p[1].max + 1); }
  });
  it('en attente, même après un virage, les pieds reviennent côte à côte : ni croisés, ni l\'un loin devant l\'autre', () => {
    armer(J); const O: number[] = [], A: number[] = []; for (let i = 0; i < 6; i++) { const E = joue(i, 60, TRAJET); let d = 0; E.forEach((e, k) => { if (k && e.m !== E[k - 1].m) d = e.t; if (!e.m.includes('_attente') || e.m.endsWith('_pas') || e.t - d < 1.2) return;
      const X = e.rel[16][0] - e.rel[20][0], Y = e.rel[20][2] - e.rel[16][2]; O.push(Y * Math.cos(e.h) - X * Math.sin(e.h)); A.push(Math.abs(X * Math.cos(e.h) + Y * Math.sin(e.h))); }); }
    dire('chevilles en attente (m) : écart de côté au moins', Math.min(...O).toFixed(3), ', d\'avant en arrière au plus', Math.max(...A).toFixed(3)); expect(O.length).toBeGreaterThan(3000); expect(Math.min(...O)).toBeGreaterThan(0.08); expect(Math.max(...A)).toBeLessThan(0.28);
  });
  it('une vitesse qui hésite autour d\'un seuil ne fait pas battre l\'état', () => {
    armer(J); for (const v of [0.3, 0.45, 2.3]) { const T: Ordre[] = [[1, 0, 0], ...Array.from({ length: 40 }, (_, k): Ordre => [0.1, v + (k % 2 ? 0.05 : -0.05), 0])], E = joue(0, 60, T), n = E.filter((e, k) => k && e.t > 1.5 && e.m !== E[k - 1].m).length; dire('vitesse', v, 'changements', n, suite(E)); expect(n).toBeLessThan(6); }
  });
  it('les vrais promeneurs, une minute : ce qu\'ils jouent', () => {
    armer(J); const P = makePeds(36), T: Record<string, number> = {}, q: Pose[] = []; for (let i = 0; i < N; i++) { b.P.hide(i); }
    for (let k = 0; k < 3600; k++) { stepPeds(P, [], 1 / 60); for (let i = 0; i < N; i++) { const p = P[i], o: Pose = q[i] = { x: p.st.x, y: p.st.y, h: p.st.h, phase: p.phase, speed: p.amp, ...(p.enf ? {} : { choix: 1 }) }; b.P.pose(i, o, 9000 + k / 60); const m = o.mvt ? o.mvt.nom.replace(/^._(depart|arret|virage|attente).*/, '$1') : o.marche ? 'marche' : 'libre'; T[m] = (T[m] ?? 0) + 1; } }
    dire(JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, (v / 36 / N).toFixed(1) + ' %'])))); for (const m of ['depart', 'arret', 'marche', 'attente']) expect(T[m], m).toBeGreaterThan(0);
  });
});
