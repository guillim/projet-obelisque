// T1161 : la tenue en tissu et les mèches des joueurs. Fichiers livrés, mélange des plis selon la pose, qui les porte.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { tenueDe } from './tenue-commitee';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';
import { bordsTenue, poidsTenue, suivrePoids } from '../src/personnages/tenue-heros';
import { mechesHeros } from '../src/personnages/coiffe-heros';
import { duvet } from '../src/personnages/meches';
import { lireGeo, type Proche } from '../src/personnages/proches';
import { B } from '../src/personnages/squelette';

// @ts-expect-error variable de Node, absente des types du client
const mesure = !!process.env.T1161_MESURE;
const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; joueurs: number[]; fichiers: { geo: { taille: number } } }[] };
const corps = (nom: string): Proche => { const m = MAN.modeles.find(x => x.nom === nom)!; return lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer); };
const OS = ['pelvis', 'spine_03', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r'].map(n => B[n]);

describe.each(['h1', 'f1'])('tenue de %s', nom => {
  const t = tenueDe(nom)!, m = corps(nom);
  it('fichier : maillage sain, budget tenu, poids d’os et normales unitaires', () => {
    expect(t.idx.length / 3).toBeLessThan(4200); expect(Math.max(...t.idx)).toBe(t.n - 1);
    for (let i = 0; i < t.n; i++) { expect(t.bw[i * 4] + t.bw[i * 4 + 1] + t.bw[i * 4 + 2] + t.bw[i * 4 + 3]).toBeCloseTo(1, 5);
      for (let k = 0; k < 6; k++) { const q = (i * 6 + k) * 8; expect(Math.hypot(t.plis[q + 4], t.plis[q + 5], t.plis[q + 6])).toBeCloseTo(1, 1); expect(Math.hypot(t.plis[q], t.plis[q + 1], t.plis[q + 2])).toBeLessThan(0.3); } }
  });
  it('sur une pose simulée, ses plis seuls ; entre deux poses, un mélange continu de somme 1', () => {
    const poids = poidsTenue(t, m.joints), mats = (e: number[]) => { const a = new Float32Array(22 * 12); OS.forEach((o, j) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) a[o * 12 + r * 4 + c] = e[j * 9 + r * 3 + c]; }); return a; };
    const lire = (e: number[]) => { const w = new Float32Array(24); poids(mats(e), 0, w, 0); return w; };
    [0, 1, 2, 3, 4].forEach(k => { const w = lire(t.exemples[k]); for (let q = 0; q < 4; q++) expect(w[q * 6 + k], `pose ${k}, côté ${q}`).toBeGreaterThan(0.95); });
    let avant = lire(t.exemples[1]), saut = 0;
    for (let i = 1; i <= 60; i++) { const w = lire(t.exemples[1].map((x, j) => x + (t.exemples[2][j] - x) * i / 60));
      for (let q = 0; q < 4; q++) { let s = 0; for (let k = 0; k < 6; k++) { s += w[q * 6 + k]; saut = Math.max(saut, Math.abs(w[q * 6 + k] - avant[q * 6 + k])); } expect(s).toBeCloseTo(1, 5); } avant = w; }
    expect(saut).toBeLessThan(0.15);
  });
  it('chaque bord du tissu est reconnu : col, poignets, ourlet, bas du pantalon', () => {
    const b = bordsTenue(t); for (let c = 0; c < 4; c++) { let n = 0; for (let i = 0; i < t.n; i++) if (b[i * 4 + c] < 0.001) n++; expect(n, `bord ${c}`).toBeGreaterThan(10); }
  });
  it('mèches : dans la liste découpée, tenues par la tête, aucune plus bas que le cou', () => {
    const rang = MAN.modeles.findIndex(x => x.nom === nom), d = duvet(m, rang), r = mechesHeros(d, rang)!, n0 = d.pos.length / 3, n = r.mod.pos.length / 3, c = r.mod.listes.findIndex(l => l.coupe);
    expect(n).toBeGreaterThan(n0 + 500); expect(r.mod.listes[c].idx[0].length).toBeGreaterThan(d.listes[c].idx[0].length); expect(r.mod.listes[c].idx[1]).toBe(d.listes[c].idx[1]);
    for (let i = 0; i < n; i++) { expect(r.mod.uv[i * 2] > 1.5).toBe(i >= n0); if (i >= n0) { expect(r.mod.bi[i * 4]).toBe(B.head); expect(r.mod.pos[i * 3 + 1]).toBeGreaterThan(m.joints[B.neck_01].y); expect(Number.isFinite(r.mod.nrm[i * 3])).toBe(true); } }
  });
});

describe('les plis en mouvement', () => {
  it.each([['h1', 0], ['f1', 2]] as const)('%s : départ, virage, arrêt, course, demi-tour, à 120 Hz : aucun pli ne saute', async (nom, prof) => {
    const bc = await banc(1); await chargerPaquet(bc, false, true); const t = tenueDe(nom)!, poids = poidsTenue(t, corps(nom).joints), M = new THREE.Matrix4(), R = new THREE.Vector3(), a = new Float32Array(22 * 12), w = new Float32Array(24), memo = new Float32Array(48); let pret = false;
    const lire = () => { for (let b = 0; b < 22; b++) { bc.P.os(0, b, M, R); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a[b * 12 + r * 4 + c] = M.elements[c * 4 + r]; } poids(a, 0, w, 0); if (!pret) { memo.set(w); memo.set(w, 24); pret = true; } else suivrePoids(memo, 0, w, 0, 1 / 120); return memo.slice(24); };
    bc.P.look(0, prof, 0x808080, 1); bc.P.commit(0, 5); let T = 1000, x = 0, y = 0, h = 0, v = 0, avant: Float32Array | null = null; const pire: Record<string, number> = {};
    const film = (quoi: string, sec: number, cible: number, tourne = 0) => { for (let f = 0; f < sec * 120; f++) { v += Math.max(-8 / 120, Math.min(8 / 120, cible - v)); h += tourne / 120; x += Math.cos(h) * v / 120; y += Math.sin(h) * v / 120; T += 1 / 120; bc.P.pose(0, { x, y, h, phase: 0, speed: v }, T); const q = lire();
      // déplacement propre des plis en une image : somme des poids changés × écart de chaque jeu (un sommet sur sept)
      if (avant) for (let i = 0; i < t.n; i += 7) { const o = (t.bas[i] ? 12 : 0) + (t.base[i * 3 + 2] > 0 ? 6 : 0), d = [0, 0, 0]; for (let k = 0; k < 6; k++) for (let c = 0; c < 3; c++) d[c] += (q[o + k] - avant[o + k]) * t.plis[(i * 6 + k) * 8 + c]; pire[quoi] = Math.max(pire[quoi] ?? 0, Math.hypot(d[0], d[1], d[2])); }
      avant = q; } };
    film('pose', 1, 0); film('départ', 1.5, 1.45); film('virage', 1.2, 1.45, 1.7); film('arrêt', 1.5, 0); film('course', 2, 6.2); film('demi-tour', 0.4, 6.2, 7.8); film('arrêt de course', 1.5, 0);
    if (mesure) console.log(nom, Object.entries(pire).map(([k, d]) => `${k} ${(d * 1000).toFixed(1)} mm`).join(' | '));
    for (const [k, d] of Object.entries(pire)) expect(d, k).toBeLessThan(0.008);
  }, 60000);
});

describe('qui la porte', () => {
  const N = 24; let bc: Banc; beforeAll(async () => { bc = await banc(N); await chargerPaquet(bc, false, true); }, 120000);
  const maillages = () => bc.S.children.filter(o => /^tenue-/.test(o.name)) as THREE.InstancedMesh[];
  // `qui` personnes serrées à `d` m de la caméra ; combien portent la tenue, et sur quels corps elles sont dessinées
  const image = (d: number, genre: number, qui: number) => { for (let i = 0; i < N; i++) { bc.P.hide(i); bc.P.look(i, 0, 0xe0603a, genre); } let T = 5;
    for (let f = 0; f < 40; f++) { T += 1 / 60; for (let i = 0; i < qui; i++) bc.P.pose(i, { x: 0, y: i * 0.1, h: 0, phase: 0, speed: 0 }, T); bc.P.commit(d, 0); }
    return { portees: maillages().reduce((n, m) => n + (m.visible ? m.count : 0), 0), modeles: Array.from({ length: qui }, (_, i) => bc.P.proches(i).tenue.split('/')[0]) }; };
  it('un joueur vu de près, et lui seul : ni un promeneur du même corps, ni un joueur éloigné ; un maillage par corps de joueur', () => {
    expect(maillages().length).toBe(2); const j = image(5, 1, 1); expect(j.portees).toBe(1);
    const p = image(5, 0, N); expect(p.modeles, 'un promeneur a le corps du joueur').toContain(j.modeles[0]); expect(p.portees).toBe(0);
    expect(image(40, 1, 1).portees).toBe(0);
  });
  it('les mèches ne sont dessinées que si quelqu’un de ce corps les porte', () => {
    const large = () => Math.max(...bc.S.children.filter(o => /^proche-\d+-0-coupe/.test(o.name) && (o as THREE.InstancedMesh).count).map(o => { const g = (o as THREE.InstancedMesh).geometry, u = g.getAttribute('uv'); let m = 0; for (let k = 0; k < g.drawRange.count; k++) m = Math.max(m, u.getX(g.index!.getX(k))); return m; }));
    image(5, 1, 1); expect(large()).toBeGreaterThan(2); image(5, 0, N); expect(large()).toBeLessThan(1.5);
  });
  it('à plusieurs, le joueur suivi et le plus proche des autres seulement ; la relève se fait en fondu, sans aller-retour autour du seuil', () => {
    expect(image(5, 1, 6).portees).toBe(2);
    // le joueur 0 s'éloigne et revient de 0,2 m autour des 8 m où il perd le tissu : son habit ne change qu'une fois
    for (let i = 0; i < N; i++) bc.P.hide(i); bc.P.look(0, 0, 0xe0603a, 1); let T = 50, avant = -1, sens = 0, dernier = 0, saut = 0; const m = maillages();
    const pas = (d: number) => { T += 1 / 60; bc.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, T); bc.P.commit(d, 0); const q = m.find(o => o.visible), r = q ? (q.geometry.getAttribute('aRang') as THREE.InstancedBufferAttribute).getX(0) % 1 : 0.95, part = 1 - r / 0.95;
      if (avant >= 0) { saut = Math.max(saut, Math.abs(part - avant)); const dir = Math.sign(+(part - avant).toFixed(4)); if (dir && dir !== dernier) { sens++; dernier = dir; } } avant = part; };
    for (let f = 0; f < 60; f++) pas(7); expect(avant).toBeCloseTo(1, 3);
    for (let f = 0; f < 240; f++) pas(9.5 + 0.2 * Math.sin(f / 6)); expect(avant).toBeCloseTo(0, 3); expect(sens).toBe(1);
    for (let f = 0; f < 240; f++) pas(8 + 0.2 * Math.sin(f / 6)); expect(sens).toBe(2); expect(avant).toBeCloseTo(1, 3);
    expect(saut).toBeLessThan(0.05);
  });
});
