// T1494 : la banque de mouvements capturés (client/public/tex/m2-mouvements.txt). Chaque clip est joué par le vrai code de pose sur les sept
// corps du paquet, et son index est comparé à ce qu'il fait. T1494_MESURE=1 affiche sans juger. Aucun navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { brasDans, glisse, type Posee } from './banc-mouvements';
import type { Pose } from '../src/personnages/couche';
import { FS } from '../src/personnages/squelette';
import { enchainer, lireBanque, lireMouvement, PAS, poserSequence, suivre, type Banque, type Mouvement, type Sequence, type Trace } from '../src/personnages/mouvements';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T1494_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T1494 ' + a.join(' ') + '\n'); };
// les sept corps demandés (h4 ne l'est pas) ; un promeneur reçoit le sien d'après sa place : on prend la première place qui le porte
const CORPS = ['h1', 'h2', 'h3', 'h5', 'f1', 'f2', 'f3'];
let b: Banc, B: Banque, clips: Mouvement[], octets = 0; const PLACES = 10, place = new Map<string, number>();
beforeAll(async () => {
  b = await banc(PLACES); await chargerPaquet(b);
  const man = JSON.parse(readFileSync(new URL('../public/tex/p4-manifeste.txt', import.meta.url), 'utf8')) as { modeles: { nom: string }[] };
  for (let i = 0; i < PLACES; i++) { b.P.look(i, i, 0x808080); const nom = man.modeles[b.P.gabarit(i)!.pf - 10]?.nom; if (CORPS.includes(nom) && !place.has(nom)) place.set(nom, i); }
  expect([...place.keys()].sort()).toEqual([...CORPS].sort());
  const texte = readFileSync(new URL('../public/tex/m2-mouvements.txt', import.meta.url), 'utf8') as string; octets = texte.length; B = lireBanque(texte); clips = Object.values(B);
});

/** Le clip dans la suite où le jeu le jouera : un départ va vers la marche neutre, un arrêt en vient (en miroir : une marche en miroir), une marche tourne
 *  cinq fois, une attente deux. Rend la suite et les instants du clip à juger (marche : les tours 2 à 4 ; le premier vient de la pose debout). */
function suiteDe(m: Mouvement, avant?: Mouvement): { S: Sequence; de: number; a: number } {
  const marche = (e: 'debut' | 'fin'): Mouvement => { const n = B[m.sexe + '_marche']; return m[e].phase! > 0.25 && m[e].phase! < 0.75 ? miroirDe(n) : n; };
  const l: [Mouvement, number][] = m.famille === 'arret' ? [[marche('debut'), 2], [m, 1]] : m.famille === 'depart' ? [[m, 1], [marche('fin'), 1]] : [[m, m.famille === 'marche' ? 5 : m.boucle ? 2 : 1]];
  if (avant) l.unshift([avant, 1]);
  const suite = enchainer(l), T = suite[suite.length - 1].t1, vide = (): Trace => ({ m, t: 0, x: 0, y: 0, h: 0 }), ici = suite.find(q => q.m === m)!;
  return { S: { suite, T, fin: suivre(suite, T, 1, vide()), tr: vide(), av: vide() }, de: ici.t0 + (m.famille === 'marche' ? m.dur : 0), a: ici.t1 - (m.famille === 'marche' ? m.dur : 0) };
}
/** La marche une demi-foulée plus tard, comme T1495 l'enchaînera : mêmes images, décalées d'une demi-boucle. */
function miroirDe(m: Mouvement): Mouvement {
  const r = new Float32Array(PAS), data = new Float32Array(m.data.length), N = m.n - 1, tour = [0, 1, 2].map(k => m.data[N * PAS + FS + k] - m.data[FS + k]);
  for (let k = 0; k <= N; k++) { const t = k / N + 0.5, u = t > 1 ? t - 1 : t; lireMouvement(m, u * m.dur, 0, PAS, r); if (t > 1) for (let j = 0; j < 3; j++) r[FS + j] += tour[j]; data.set(r, k * PAS); }
  const x = [0, 1, 2].map(j => data[FS + j]); for (let k = 0; k <= N; k++) for (let j = 0; j < 3; j++) data[k * PAS + FS + j] -= x[j];
  return { ...m, rang: 900 + m.rang, data };
}
function joue(i: number, S: Sequence, hz: number, debut: number, fin: number, vue?: (e: Posee) => void): Posee[] {
  const out: Posee[] = [], g = b.P.gabarit(i)!, hanche = g.R[1] * g.ech[0]; b.P.hide(i); b.P.probe(i);
  for (let k = Math.round(debut * hz); k < fin * hz; k++) {
    const t = k / hz + (k % 3 - 1) * 0.002, q: Pose = { x: 0, y: 0, h: 0, phase: 0, speed: 0 };
    poserSequence(S, t, hanche, false, q); q.y += i * 20; b.P.pose(i, q, (base += 0) + t);
    const J = b.J, c = Math.cos(J[66]), s = Math.sin(J[66]), e = { t, m: S.tr.m.nom, os: Array.from({ length: 22 }, (_, p) => [q.x + J[p * 3] * c + J[p * 3 + 2] * s, J[p * 3 + 1], -q.y - J[p * 3] * s + J[p * 3 + 2] * c]) };
    out.push(e); vue?.(e);
  }
  base += 60; return out;
}
let base = 100;
// BRUT : les captures glissent d'elles-mêmes jusqu'à 7,5 cm dans deux demi-tours ; posées par le jeu, 4,2 cm au plus
// BRAS_CONNUS : clips où une main entre encore un peu dans la hanche (cm, arrondi au-dessus de la mesure) ; tous les autres restent sous BORNE_BRAS
const BRAS_CONNUS: Record<string, number> = { h_depart: 1.5, h_depart_m: 2, h_depart180_g: 0.6, h_depart180_d: 2.3, f_marche: 0.7, f_marche_souple: 1.6, f_marche_pressee: 0.8,
  f_virage90_d: 0.8, f_virage180_g: 1.8, f_depart60_g: 0.7, f_attente_longue: 0.6 };
// A_COUP : 1,98 au plus dans la banque, 3,99 au moins avec une image fausse. TROP : 4,6 % au plus, 5,8 % au moins avec une racine fausse de 10 %
const BORNE_BRAS = 0.5, BRUT = 8, A_COUP = 2.5, TROP = 0.05, borneRaccord = (plein: number): number => plein * 1.15 + 0.25;
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
/** Les os du clip sur le corps i, données seules (sans la tenue des pieds ni les raccords du jeu) : x, hauteur, z en mètres ; `racine` : avec le chemin au sol. */
function osDe(m: Mouvement, i: number): (t: number, racine?: boolean) => number[][] {
  const g = b.P.gabarit(i)!, hanche = g.R[1] * g.ech[0], r = new Float32Array(PAS), v = new THREE.Vector3(), q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0);
  return (t, racine = true) => { lireMouvement(m, t, 0, PAS, r); const P: THREE.Vector3[] = [], x = racine ? r[FS] * hanche : 0, z = racine ? r[FS + 1] * hanche : 0;
    for (let o = 0; o < 22; o++) { const p = PARENT[o]; if (p < 0) { P.push(new THREE.Vector3(r[88], r[89], r[90]).multiplyScalar(hanche)); continue; }
      P.push(v.set(g.R[o * 3] - g.R[p * 3], g.R[o * 3 + 1] - g.R[p * 3 + 1], g.R[o * 3 + 2] - g.R[p * 3 + 2]).applyQuaternion(q.set(r[p * 4], r[p * 4 + 1], r[p * 4 + 2], r[p * 4 + 3]).normalize()).add(P[p]).clone()); }
    return P.map(w => { w.applyAxisAngle(haut, r[FS + 2]); return [w.x + x, w.y, w.z + z]; }); };
}
/** Pendant chaque appui écrit dans l'index, écart (cm) du
 *  point d'appui (le point de la semelle qui bouge le moins entre la cheville et l'avant du pied : on pivote dessus), à l'endroit où il s'est posé, sur le corps i. Les 0,05 s des bords, où le pied se pose ou se lève, ne comptent pas. */
function brut(m: Mouvement, i: number): { max: number; ou: string } {
  const os = osDe(m, i); let max = 0, ou = '';
  const pieds = (t: number, l: number[]): number[][] => { const P = os(t); return l.map(o => [P[o][0], P[o][2]]); };
  m.appuis.forEach((l, c) => l.forEach(([d, f]) => { let s = 0, x = 0, z = 0, av: number[][] | null = null;
    for (let t = d + 0.05; t <= f - 0.05; t += 1 / 60) { const ici = pieds(t, c ? [20, 21] : [16, 17]); if (av) { const [A, B] = ici.map((p, k) => [p[0] - av![k][0], p[1] - av![k][1]]), D = [B[0] - A[0], B[1] - A[1]], u = Math.max(0, Math.min(1, -(A[0] * D[0] + A[1] * D[1]) / (D[0] ** 2 + D[1] ** 2 || 1))), e = [A[0] + D[0] * u, A[1] + D[1] * u]; x += e[0]; z += e[1]; s = Math.max(s, 100 * Math.hypot(x, z)); } av = ici; }
    if (s > max) { max = s; ou = `${c ? 'droit' : 'gauche'} ${d} à ${f} s`; } }));
  return { max, ou };
}
/** Le chemin de la racine contre celui que disent les pieds, sans l'index, sur h1 (semelle plate) : à chaque instant où un pied est à plat (cheville et avant du
 *  pied à moins de 2 cm de leur plus bas), ce dont il avance est du chemin en trop. Rend cette part, signée le long du trajet. */
function enTrop(m: Mouvement): number {
  const i = place.get('h1')!, g = b.P.gabarit(i)!, hanche = g.R[1] * g.ech[0], os = osDe(m, i), E: number[][][] = [], R = new Float32Array(PAS); for (let t = 0; t <= m.dur; t += 1 / 60) E.push(os(t));
  const bas = E[0].map((_, o) => Math.min(...E.map(e => e[o][1]))), lu = (k: number) => { lireMouvement(m, k / 60, FS, PAS, R); return [R[FS] * hanche, R[FS + 1] * hanche]; }; let s = 0, l = 0;
  for (let k = 1; k < E.length; k++) { const a = lu(k - 1), z = lu(k), d = [z[0] - a[0], z[1] - a[1]], n = Math.hypot(...d), haut = [[16, 17], [20, 21]].map(p => Math.max(...p.map(o => E[k][o][1] - bas[o]))), c = haut[0] < haut[1] ? 16 : 20; if (n < 1e-4 || Math.min(...haut) > 0.02) continue;
    const av = [0, 2].map(x => (E[k][c][x] - E[k - 1][c][x] + E[k][c + 1][x] - E[k - 1][c + 1][x]) / 2); l += n; s += (av[0] * d[0] + av[1] * d[1]) / n; }
  return s / l;
}
/** À-coup d'une boucle, image par image des données (15 par seconde), en rond : écart (cm) de chaque os au milieu de ses deux voisines. Rend, pour l'os le
 *  plus en faute, le pire des cinq images du raccord et le pire du reste du tour. */
function aCoup(m: Mouvement, i: number): { ici: number; plein: number; exces: number; os: number } {
  const N = m.n - 1, os = osDe(m, i), E = Array.from({ length: N }, (_, k) => os(k * m.dur / N, false)); let r = { ici: 0, plein: 0, exces: -1, os: 0 };
  for (let o = 0; o < 22; o++) { let ici = 0, plein = 0;
    for (let k = 0; k < N; k++) { const a = E[(k + N - 1) % N][o], z = E[(k + 1) % N][o], v = 100 * Math.hypot(...E[k][o].map((x, c) => x - (a[c] + z[c]) / 2)); if (k < 2 || k >= N - 3) ici = Math.max(ici, v); else plein = Math.max(plein, v); }
    if (ici / (plein + 0.5) > r.exces) r = { ici, plein, exces: ici / (plein + 0.5), os: o }; }
  return r;
}
/** Plus grand chemin d'un os autour du bassin en une image (cm, 60 par seconde), autour du raccord d'une boucle (deux images de données, 8 des 60) et dans le reste. */
function raccordDe(m: Mouvement, i: number): { ici: number; plein: number } {
  const tour = m.famille === 'marche' ? 2 : 1, E = joue(i, suiteDe(m).S, 60, -0.5, m.dur * (tour + 0.5)), rel = E.map(e => e.os.map(p => p.map((v, c) => v - e.os[0][c])));
  const au = E.findIndex(e => e.t >= m.dur * tour); let ici = 0, plein = 0;
  for (let k = E.findIndex(e => e.t >= m.dur * (tour - 0.5)); k < E.length; k++) { const v = 100 * Math.max(...rel[k].map((p, o) => Math.hypot(...p.map((x, c) => x - rel[k - 1][o][c])))); if (Math.abs(k - au) < 8) ici = Math.max(ici, v); else plein = Math.max(plein, v); }
  return { ici, plein };
}

describe('banque de mouvements capturés (T1494)', () => {
  it('contenu : chaque famille, chez l\'homme et chez la femme, et un fichier de 250 Ko au plus', () => {
    dire(octets, 'octets,', clips.length, 'mouvements');
    for (const s of ['h', 'f']) { const de = (f: string) => clips.filter(m => m.sexe === s && m.famille === f).map(m => m.nom);
      dire(s, ['depart', 'arret', 'marche', 'virage', 'attente'].map(f => `${f} ${de(f).length}`).join(', '));
      for (const n of ['depart', 'depart_m', 'arret', 'arret_m', ...['g', 'd'].flatMap(c => ['virage90_', 'virage180_', 'depart60_', 'depart120_', 'depart180_'].map(v => v + c))]) expect(B, n).toHaveProperty(`${s}_${n}`);
      // 23 clips par sexe, plus le miroir du départ et celui de l'arrêt
      expect(['depart', 'arret', 'marche', 'virage', 'attente'].map(f => de(f).length)).toEqual([8, 2, 6, 4, 5]);
      for (const n of de('attente')) { expect(B[n].dur, n).toBeGreaterThan(5); expect(B[n].dur, n).toBeLessThan(10); } }
    expect(clips.filter(m => !m.nom.endsWith('_m')).length).toBe(46); expect(octets).toBeLessThan(250_000);
  });
  it('index : durée, racine, vitesse, appuis et extrémités disent ce que fait le clip', () => {
    for (const m of clips) {
      const r = new Float32Array(PAS), lu = (t: number) => { lireMouvement(m, t, FS, PAS, r); return [r[FS], -r[FS + 1], r[FS + 2]]; }, a = lu(0), z = lu(m.dur);
      expect(a.map(Math.abs).every(v => v < 1e-3), m.nom).toBe(true); [0, 1].forEach(k => expect(z[k] - a[k], m.nom).toBeCloseTo(m.avance[k], 2)); expect(z[2] * 180 / Math.PI, m.nom).toBeCloseTo(m.tourne, 0);
      expect(Math.hypot(...m.avance) / m.dur, m.nom).toBeCloseTo(m.vit[1], 1); expect(m.appuis.every(l => l.length > 0 && l.every(([d, f]) => d <= f && f <= m.dur + 0.01)), m.nom).toBe(true);
      // toujours un pied au sol, et la phase du bout dit lequel : 0, le droit ; 0,5, le gauche
      for (let t = 0; t < m.dur; t += 0.02) expect(m.appuis.some(l => l.some(([d, f]) => t >= d - 0.1 && t <= f + 0.1)), `${m.nom} à ${t.toFixed(2)} s`).toBe(true);
      for (const [e, t] of [[m.debut, 0], [m.fin, m.dur]] as const) if (e.pose === 'marche') { const droit = Math.cos(2 * Math.PI * e.phase!) > 0; expect(Math.abs(Math.cos(2 * Math.PI * e.phase!)), m.nom).toBeGreaterThan(0.8); expect(m.appuis[droit ? 1 : 0].some(([d, f]) => t >= d - 0.05 && t <= f + 0.05), m.nom).toBe(true); }
    }
  });
  it('miroirs : l\'autre pied, le même chemin', () => {
    for (const s of ['h', 'f']) for (const n of ['depart', 'arret']) { const m = B[`${s}_${n}`], x = B[`${s}_${n}_m`]; expect(x.appuis).toEqual([m.appuis[1], m.appuis[0]]); expect(x.avance).toEqual([m.avance[0], -m.avance[1]]);
      // sur un corps symétrique, à chaque image des données, chaque os du miroir est à la place de son vis-à-vis
      const i = place.get(s + '1')!, [A, M] = [m, x].map(c => osDe(c, i)); let e = 0;
      for (let k = 0; k < m.n; k++) { const t = k * m.dur / (m.n - 1), p = A(t), q = M(t); p.forEach((v, o) => { const w = q[o >= 6 && o <= 9 ? o + 4 : o >= 10 && o <= 13 ? o - 4 : o >= 14 && o <= 17 ? o + 4 : o >= 18 ? o - 4 : o]; e = Math.max(e, Math.hypot(v[0] - w[0], v[1] - w[1], v[2] + w[2])); }); }
      dire('miroir', x.nom, (100 * e).toFixed(2), 'cm'); if (!MESURE) expect(e, x.nom).toBeLessThan(0.01); }
  });
  it('pieds : un pied posé ne glisse pas de plus de 5 cm, sur les sept corps', () => {
    const max: Record<string, string> = {}; let pire = 0, somme = 0, nb = 0;
    for (const nom of CORPS) for (const m of clips) { const { S, de, a } = suiteDe(m), E = joue(place.get(nom)!, S, 60, -0.5, a + 0.3).filter(e => e.t >= de - 1e-3 && e.t <= a), g = glisse(E, 60);
      if (!MESURE) { expect(g.nb, `${m.nom} sur ${nom}`).toBeGreaterThan(0); expect(g.max, `${m.nom} sur ${nom}, ${g.ou}`).toBeLessThan(5); }
      (max[m.nom] ??= ''); max[m.nom] += ` ${nom} ${g.max.toFixed(1)}${g.max > 2 ? ` (${g.ou})` : ''}`; pire = Math.max(pire, g.max); if (g.nb) { somme += g.moyen * g.nb; nb += g.nb; } }
    for (const [n, t] of Object.entries(max)) dire('glisse', n.padEnd(20), t); dire('glisse au plus', pire.toFixed(2), 'moyenne', (somme / nb).toFixed(2), 'appuis', nb);
  });
  it('données : pendant ses appuis écrits dans l\'index, un pied ne glisse pas de plus de 8 cm, sans l\'aide du jeu', () => {
    let pire = 0; for (const m of clips) { const l = CORPS.map(nom => ({ nom, ...brut(m, place.get(nom)!) })), x = l.reduce((a, e) => (e.max > a.max ? e : a)); pire = Math.max(pire, x.max); dire('données', m.nom.padEnd(20), x.max.toFixed(1), x.nom, x.ou); if (!MESURE) expect(x.max, `${m.nom} sur ${x.nom}, pied ${x.ou}`).toBeLessThan(BRUT); }
    dire('données, au plus', pire.toFixed(2));
  });
  it('racine : elle avance comme les pieds à plat le disent, à 5 % près ; fausse de 10 %, elle se voit (marches, départs droits, arrêts)', () => {
    const fois = (m: Mouvement, f: number): Mouvement => { const data = m.data.slice(); for (let o = FS; o < data.length; o += PAS) { data[o] *= f; data[o + 1] *= f; } return { ...m, data }; };
    for (const m of clips.filter(c => c.famille === 'marche' || (c.famille !== 'attente' && c.tourne === 0))) { const [v, plus, moins] = [1, 1.1, 0.9].map(f => enTrop(fois(m, f))); dire('racine', m.nom.padEnd(20), ...[v, plus, moins].map(x => (100 * x).toFixed(1) + ' %'));
      if (!MESURE) { expect(Math.abs(v), m.nom).toBeLessThan(TROP); expect(plus, m.nom).toBeGreaterThan(TROP); expect(moins, m.nom).toBeLessThan(-TROP); } }
  });
  it('témoins : un chemin faux glisse, une boucle mal fermée saute, un bras d\'homme entre dans un corps de femme', () => {
    const i = place.get('f2')!, m = B.f_marche, faux = (f: (d: Float32Array) => void): Mouvement => { const data = m.data.slice(); f(data); return { ...m, rang: 950, data }; };
    const loin = brut(faux(d => { for (let o = FS; o < d.length; o += PAS) d[o] *= 1.3; }), i).max;
    const casse = faux(d => { for (let k = 0; k < FS; k++) d[d.length - PAS + k] = d[6 * PAS + k]; }), r = raccordDe(casse, i);
    const h = suiteDe(B.h_marche_flaneur), dans = brasDans(b, i); let p = 0; joue(i, h.S, 30, h.de, h.de + B.h_marche_flaneur.dur, () => { p = Math.max(p, ...dans()); });
    dire('témoins', loin.toFixed(1), 'cm de glisse ;', r.ici.toFixed(1), 'contre', r.plein.toFixed(1), 'cm par image au raccord ;', p.toFixed(1), 'cm dans le corps');
    expect(loin).toBeGreaterThan(1.5 * BRUT); expect(r.ici).toBeGreaterThan(borneRaccord(r.plein)); expect(p).toBeGreaterThan(4 * BORNE_BRAS);
  });
  it('boucles : aucune image fausse près du raccord, et une image fausse se voit', () => {
    const tourner = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 9), q = new THREE.Quaternion();
    for (const m of clips.filter(c => c.boucle)) { const N = m.n - 1, data = m.data.slice(), o = (N - 1) * PAS;
      // marche : l'avant-dernière image prend la pose d'il y a deux images ; attente : elle a le tronc, la tête et les bras tournés de 20°
      if (m.famille === 'marche') data.copyWithin(o, (N - 3) * PAS, (N - 3) * PAS + FS); else for (let k = 1; k < 14; k++) q.fromArray(data, o + k * 4).premultiply(tourner).toArray(data, o + k * 4);
      for (const nom of ['h1', 'f1']) { const [v, f] = [m, { ...m, data }].map(c => aCoup(c, place.get(nom)!)); dire('à-coup', m.nom.padEnd(20), nom, v.exces.toFixed(2), 'image fausse', f.exces.toFixed(2));
        if (!MESURE) { expect(v.exces, `${m.nom} sur ${nom}, os ${v.os}`).toBeLessThan(A_COUP); expect(f.exces, `${m.nom} sur ${nom}, image fausse`).toBeGreaterThan(A_COUP); } } }
  });
  it('boucles : la pose se referme, jouée par le jeu, sur les sept corps', () => {
    let fer = 0, saut = 0;
    for (const m of clips.filter(c => c.boucle)) { const N = (m.n - 1) * PAS; for (let k = 0; k < FS; k++) expect(Math.abs(m.data[k]) - Math.abs(m.data[N + k]), m.nom).toBeCloseTo(0, 4);
      if (m.famille === 'attente') expect(Math.hypot(...m.avance)).toBeLessThan(1e-3);
      for (const nom of CORPS) { const { ici, plein } = raccordDe(m, place.get(nom)!); fer = Math.max(fer, ici); saut = Math.max(saut, ici - plein); if (!MESURE) expect(ici, `${m.nom} sur ${nom}`).toBeLessThan(borneRaccord(plein)); } }
    dire('au raccord d\'une boucle', fer.toFixed(2), 'cm par image au plus, dépassement du reste de la boucle', saut.toFixed(2));
  });
  it('bras : les mains et les avant-bras n\'entrent pas dans le corps, chaque clip sur les corps de son sexe', () => {
    // chaque image à 30 Hz. Un départ et un virage sont joués deux fois : après une attente, puis depuis la pose du jeu (ses 0,4 premières
    // secondes sont alors cette pose-là, pas le clip) ; une attente est jugée à son second tour, loin de la pose d'où l'on vient
    const t0 = Date.now(); let nb = 0;
    for (const nom of CORPS) { const i = place.get(nom)!, dans = brasDans(b, i); for (const m of clips) { if (m.sexe !== nom[0]) continue; let f = 0, ou = 0; const c2 = [0, 0];
      for (const apres of m.famille === 'depart' || m.famille === 'virage' ? [true, false] : [false]) { const s = suiteDe(m, apres ? B[m.sexe + '_attente_appui'] : undefined), tot = !apres && (m.famille === 'depart' || m.famille === 'virage') ? 0.4 : 0, de = s.de + (m.famille === 'attente' ? m.dur : 0), a = m.famille === 'marche' ? de + m.dur : s.a;
      joue(i, s.S, 30, de - 1, a, e => { if (e.t < de + tot || e.t > a) return; nb++; const d = dans(), p = Math.max(...d); d.forEach((v, c) => { c2[c] = Math.max(c2[c], v); }); if (p > f) { f = p; ou = e.t - de; } }); }
      if (f > 0.3) dire('bras', m.nom.padEnd(20), nom, 'gauche', c2[0].toFixed(2), 'droit', c2[1].toFixed(2), 'cm, au pire à', ou.toFixed(2), 's'); if (!MESURE) expect(f, `${m.nom} sur ${nom}, ${ou.toFixed(2)} s`).toBeLessThan(BRAS_CONNUS[m.nom] ?? BORNE_BRAS); } }
    dire('bras :', nb, 'images,', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }, 600_000);
});
