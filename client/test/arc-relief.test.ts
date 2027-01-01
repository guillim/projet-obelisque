// T1383 : sur les sculptures de l'Arc, le corps épouse la pierre. Toute l'escalade est jouée sans navigateur par le vrai chemin du jeu
// (jeu/arc-vue.ts : ma pose, marques des prises) sur de vrais os, contre la pierre du vrai maillage.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ARC, FACES, VOIES, type EntreeGrimpe } from '@shared/arc';
import { bon, hasard, naif, pied, type PiloteGrimpe } from './arc-robot';
import { chargerPaquet } from './banc-tenue';
import { lirePierre, type Pierre } from './arc-pierre';
import { B } from '../src/personnages/squelette';
import { GENRE_JOUEUR } from '../src/personnages/rendu';
import { DOIGTS, POIGNET } from '../src/personnages/grimpeur';
import { avancePierre, priseDessinee } from '../src/jeu/arc-pierre';
import type { Pose } from '../src/people';

const h = await vi.hoisted(async () => {
  const pages = new Map<string, any>(), g = globalThis as any;
  const element = (): any => { const o: (() => void)[] = []; return { id: '', style: { setProperty() {} }, innerHTML: '', textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, append() {}, addEventListener(n: string, f: () => void) { if (n === 'pointerdown') o.push(f); }, appuyer() { for (const f of o) (f as any)({ preventDefault() {} }); }, querySelector: () => element(), width: 0, height: 0,
    getContext: () => new Proxy({ createImageData: (w: number, e: number) => ({ width: w, height: e, data: new Uint8ClampedArray(w * e * 4) }) } as Record<string, unknown>, { get: (q, k: string) => q[k] ?? (() => undefined), set: () => true }) }; };
  g.document = { createElement: element, createElementNS: element, head: { append() {} }, body: { append(e: any) { pages.set(e.id, e); }, classList: { toggle() {} } }, getElementById: (i: string) => pages.get(i) ?? element(), addEventListener() {}, hidden: false };
  g.addEventListener = () => {}; g.innerHeight = 390; g.innerWidth = 844; g.localStorage = { getItem: () => null, setItem() {} };
  return { pages, stick: { x: 0, y: 0 }, jeu: { cap: 0 }, monde: {} as any };
});
vi.mock('../src/jeu/monde', async () => {
  const T = await import('three'), { makeBody } = await import('@shared/peds'), { makeWalker } = await import('@shared/walker'), { banc: monter } = await import('./banc-pose'), moi = makeBody(makeWalker(0, 0, 0)), b = await monter(6);
  return Object.assign(h.monde, { banc: b, DT: 1 / 60, SLOT_ME: 0, meBody: moi, walker: moi.st, wPrev: { x: 0, y: 0, h: 0 }, camera: new T.PerspectiveCamera(60, 2.16, 0.5, 1600), scene: b.S, people: b.P, fade: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, fx: { puff() {} } });
});
vi.mock('../src/jeu/etat', () => ({ enSaut: false, get footYaw() { return h.jeu.cap; }, nowMs: 0, setAbri() {}, setVerrou() {}, setFootYaw: (v: number) => { h.jeu.cap = v; } }));
vi.mock('../src/audio-arc', () => ({ claqueVoile() {}, coeurArc() {}, elanArc() {}, enfileSac() {}, finSonArc() {}, glisseArc() {}, mainPierre() {}, pierreFriable() {}, sonArc() {}, tasDeToile() {}, touchArc() {} }));
vi.mock('../src/jeu/records', () => ({ noterJeu: () => 'perso', envois: { relancer() {} }, liberer() {}, occupeTant() {} }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: () => ({ maj() {}, fermer() {} }) }));
vi.mock('../src/jeu/batte', () => ({ batteEnMain: () => false, lacheBatte() {} }));
vi.mock('../src/jeu/neige-butte-vue', () => ({ libre: () => true }));
vi.mock('../src/jeu/police', () => ({ figePolice: () => false, policeTient: () => false }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot' }));
vi.mock('../src/jeu/langue', () => ({ bloc: (x: string) => x, t: (k: string) => k }));
vi.mock('../src/jeu/icones', () => ({ icone: () => '' }));
vi.mock('../src/input', () => ({ look: { dx: 0, dy: 0, active: false }, readStick: () => h.stick, touchesTenues: () => false }));

const V = await import('../src/jeu/arc-vue'), { arc } = await import('../src/jeu/arc');
let pierre: Pierre;
beforeAll(async () => { await chargerPaquet(h.monde.banc); pierre = await lirePierre(); for (let i = 0; i < 4; i++) h.monde.people.look(i, i, 0x808080, GENRE_JOUEUR); });

/** Le corps en capsules : os, os suivant (ou -1), rayon. */
const PARTIES: [string, number, number, number][] = [['bassin', B.pelvis, B.spine_01, 0.1], ['ventre', B.spine_01, B.spine_03, 0.1], ['buste', B.spine_03, B.neck_01, 0.1], ['tete', B.neck_01, B.head, 0.08],
  ...(['l', 'r'] as const).flatMap(c => [['bras', B[`upperarm_${c}`], B[`lowerarm_${c}`], 0.04], ['avant-bras', B[`lowerarm_${c}`], B[`hand_${c}`], 0.03], ['cuisse', B[`thigh_${c}`], B[`calf_${c}`], 0.06], ['mollet', B[`calf_${c}`], B[`foot_${c}`], 0.04]] as [string, number, number, number][])];
const m4 = new THREE.Matrix4(), r = new THREE.Vector3(), corps = (): THREE.Vector3[] => Array.from({ length: 22 }, () => new THREE.Vector3()), CONTACT = Math.hypot(DOIGTS, POIGNET);
/** Os du personnage `i` dans le repère de la face : (le long, au-dehors, hauteur). */
function lireOs(i: number, voie: number, o: THREE.Vector3[]): void {
  const f = FACES[VOIES[voie].face];
  for (let b = 0; b < 22; b++) { h.monde.people.os(i, b, m4, r); r.applyMatrix4(m4); const x = r.x - ARC.x, y = -r.z - ARC.y; o[b].set(x * f.tx + y * f.ty, x * f.nx + y * f.ny - f.fond, r.y); }
}
/** Ce que le corps enfonce de plus profond dans la vraie pierre (m). */
function enfonce(voie: number, o: THREE.Vector3[], note?: (nom: string, c: number) => void): number {
  let m = -9; for (const [nom, a, b, ra] of PARTIES) for (let k = 0; k <= 4; k++) { r.copy(o[a]).lerp(o[b], k / 4); const c = pierre(voie, r.x, r.z) + ra - r.y; note?.(nom, c); if (c > m) m = c; } return m;
}
interface Releve { groupe: number[]; ailleurs: number[]; loin: number[]; oeil: number; tenues: number[]; enGeste: number[]; bassin: number; membres: number; gestes: Set<string>; durees: number[]; pire: string; saut: string; bond: string; pireLoin: string; pireTenue: string }
const q = { x: 0, y: 0, h: 0, phase: 0, speed: 0 } as Pose, ql = { x: 0, y: 0, h: 0, phase: 0, speed: 0 } as Pose;
let T = 100;
/** Monte `voies` avec chaque pilote, à `hz` images par seconde, par le chemin du jeu, et relève tout à chaque image. */
function jouer(voies: number[], pilotes: (() => PiloteGrimpe)[], hz: number): Releve {
  const R: Releve = { groupe: [], ailleurs: [], loin: [], oeil: -9, tenues: [], enGeste: [], bassin: 0, membres: 0, gestes: new Set(), durees: [], pire: '', saut: '', bond: '', pireLoin: '', pireTenue: '' }, loin = V.loinArc(), e: EntreeGrimpe = { x: 0, y: 0, saut: false, lacher: false }; let pg = -9, pm = 0, pl = -9, pt = 0.05;
  for (const voie of voies) for (const creer of pilotes) {
    const pil = creer(); if (arc.etape !== 'non') V.quitterArc(); T += 20; h.monde.people.hide(0); h.monde.people.hide(1);
    Object.assign(h.monde.walker, pied(voie), { vx: 0, vy: 0 }); h.monde.meBody.down = 0; V.pasVueArc();
    // la caméra ordinaire, derrière lui : sans cela, la prise en main (T1388, 3 s au plus) part de là où finissait la montée d'avant
    const f = FACES[VOIES[voie].face], w0 = h.monde.walker, cam = h.monde.camera; cam.position.set(w0.x + f.nx * 4.5, 2.2, -(w0.y + f.ny * 4.5)); cam.lookAt(w0.x, 1.4, -w0.y);
    V.usageEscalader.prend(); V.pasVueArc();
    const pas = Math.max(1, 60 / hz), images = Math.max(1, hz / 60); let t = 0, n = 0, A = corps(), B2 = corps();
    while (arc.etape === 'grimpe' && t < 200) {
      for (let p = 0; p < pas && arc.etape === 'grimpe'; p++) { pil(arc.g!, e); h.stick.x = e.x; h.stick.y = e.y; if (e.saut) h.pages.get('arc-prise').appuyer(); if (e.lacher) { e.lacher = false; h.pages.get('arc-bas').appuyer(); } V.pasVueArc(); t += 1 / 60; }
      if (arc.etape !== 'grimpe') break;
      for (let a = 1; a <= images; a++) {
        const g = arc.g!, w = h.monde.walker, l = Object.assign(ql, { x: w.x, y: w.y, h: w.h, lift: h.monde.meBody.fly.alt, phase: 0, speed: 0, arc: undefined }); T += 1 / hz;
        const p = V.poserArc(Object.assign(q, { phase: 0, speed: 0 }), a / images); h.monde.people.pose(0, p, T);
        V.imageArc(T, 1 / hz); const c = h.monde.camera.position, cx = c.x - ARC.x, cy = -c.z - ARC.y; R.oeil = Math.max(R.oeil, pierre(voie, cx * f.tx + cy * f.ty, c.y) - (cx * f.nx + cy * f.ny - f.fond));
        R.gestes.add(g.geste); if (!p.arc) { n = 0; continue; }
        [A, B2] = [B2, A]; lireOs(0, voie, B2); const z = B2[0].z, m = enfonce(voie, B2); (voie < 4 && z > 6.5 && z < 17.7 ? R.groupe : R.ailleurs).push(m);
        if (voie < 4 && z > 6.5 && z < 17.7 && m > pg) { pg = m; R.pire = `${voie} ${g.geste} ${g.de}>${g.vers} k ${g.k.toFixed(2)} z ${z.toFixed(1)}`; }
        if (n++ > 0) {
          const db = A[0].distanceTo(B2[0]); if (db > R.bassin) { R.bassin = db; R.bond = `${voie} ${g.geste} ${g.de}>${g.vers} k ${g.k.toFixed(2)} z ${z.toFixed(1)}`; } for (const b of BOUTS) { const d = r.copy(B2[b]).sub(B2[0]).sub(A[b]).add(A[0]).length(); if (d > pm) { pm = d; R.membres = d; R.saut = `${voie} ${g.geste} ${g.de}>${g.vers} k ${g.k.toFixed(2)} z ${z.toFixed(1)} os ${b}`; } }
        }
        if (g.geste === 'main' || g.geste === 'saut' || g.geste === 'tient') for (const [b, o] of [[B.hand_l, 0], [B.hand_r, 3]]) { const M = p.arc.mains, x = M[o] - ARC.x, y = M[o + 1] - ARC.y; r.set(x * f.tx + y * f.ty, x * f.nx + y * f.ny - f.fond, M[o + 2]); { const c = Math.abs(B2[b].distanceTo(r) - CONTACT), l = g.geste === 'tient' && g.tPrise > 0.25 ? R.tenues : R.enGeste; if (l === R.tenues && c > pt) { pt = c; R.pireTenue = `${voie} ${g.de} z ${z.toFixed(1)}`; } l.push(c); } }
        if (voie < 4 && a === images && (g.geste === 'main' || g.geste === 'saut' || g.geste === 'tient')) { V.poserLoin(loin, l, 1, h.monde.meBody.fly.alt, T); h.monde.people.pose(1, l, T); if (t > 1.5 && z > 6.5 && z < 17.7) { lireOs(1, voie, LOIN); const c = enfonce(voie, LOIN); if (c > pl) { pl = c; let nom = ''; enfonce(voie, LOIN, (x, y) => { if (y === c) nom = x; }); R.pireLoin = `${nom} ${voie} ${g.geste} ${g.de}>${g.vers} k ${g.k.toFixed(2)} z ${z.toFixed(1)}`; } R.loin.push(c); } }
      }
    }
    R.durees.push(t);
  }
  for (const l of [R.groupe, R.ailleurs, R.loin, R.tenues, R.enGeste]) l.sort((a, b) => a - b); return R;
}
const LOIN = corps(), BOUTS = [B.hand_l, B.hand_r, B.foot_l, B.foot_r], GROUPES = [0, 1, 2, 3], TOUTES = [0, 1, 2, 3, 4, 5, 6, 7], part = (l: number[], k: number): number => l[Math.min(l.length - 1, Math.floor(l.length * k))], bout = (l: number[]): number => l[l.length - 1];
/** Brouillon : vers le haut de travers, des sauts n'importe quand, jusqu'à glisser et tomber ; puis lâche dès qu'il peut. */
const brouillon = (graine: number) => (): PiloteGrimpe => { const al = hasard(graine); let k = 0; return (g, e) => { if (k-- > 0) { e.saut = false; return; } k = 8 + al() * 30; const a = (al() * 2 - 1) * 1.9; e.x = Math.sin(a); e.y = Math.cos(a); e.saut = al() < 0.6; e.lacher = g.t > 30 && al() < 0.5; }; };
/** Monte `s` secondes puis redescend jusqu'au sol et lâche. */
const redescend = (s: number) => (): PiloteGrimpe => (g, e) => { e.x = 0; e.saut = false; e.y = g.t < s ? 1 : -1; e.lacher = g.t > s && g.geste === 'tient'; };
/** Part des images où le corps entre de plus de 5 cm. */
const dedans = (l: number[]): number => l.filter(x => x > 0.05).length / l.length;

describe('T1383 : le grimpeur épouse la pierre', () => {
  // [ips, bassin, membres] : le plus grand pas d'une image à l'autre, en mètres ; la chute de la règle elle-même fait 0,29 m à 60 ips
  for (const [hz, pasBassin, pasMembres] of [[30, 0.6, 0.8], [60, 0.3, 0.5]]) it(`monte, saute, tombe et redescend hors des sculptures, mains sur les prises, sans à-coup (${hz} ips)`, () => {
    const sages = jouer(hz === 60 ? TOUTES : GROUPES, [() => naif(3, 0.45), () => bon(2)], hz), autres = jouer(GROUPES, [brouillon(7), brouillon(99), redescend(9), redescend(17)], hz);
    for (const g of ['approche', 'tient', 'main', 'retablit', 'repos', 'saut', 'glisse', 'tombe']) expect(sages.gestes.has(g) || autres.gestes.has(g), g).toBe(true);
    for (const [R, max, tenue] of [[sages, 0.17, 0.08], [autres, 0.36, 0.35]] as const) {
      // ancien code : 1,12 et 1,40 m au pire, 0,64 m une image sur vingt, 55 à 62 % des images dans la pierre
      expect(R.groupe.length).toBeGreaterThan(1000); expect(bout(R.groupe), R.pire).toBeLessThan(max); expect(part(R.groupe, 0.95)).toBeLessThan(0.04); expect(dedans(R.groupe)).toBeLessThan(0.04); expect(bout(R.ailleurs)).toBeLessThan(0.55);
      // un autre joueur, dessiné d'après sa seule place : 0,92 à 1,30 m avant
      expect(part(R.loin, 0.95)).toBeLessThan(0.08); expect(bout(R.loin), R.pireLoin).toBeLessThan(0.75);
      // la prise 25 de la voie 0, sous un surplomb, est seule à dépasser 10 cm : ses mains restent à 33 cm
      expect(bout(R.tenues), R.pireTenue).toBeLessThan(tenue); expect(part(R.tenues, 0.9)).toBeLessThan(0.1); expect(part(R.enGeste, 0.95)).toBeLessThan(0.15);
      expect(R.bassin, R.bond).toBeLessThan(pasBassin); expect(R.membres, R.saut).toBeLessThan(pasMembres); expect(R.oeil).toBeLessThan(-4);
    }
    if (hz === 60) expect(Math.max(...sages.durees)).toBeLessThan(45);
  }, 300000);
  it('pose les marques sur la pierre', () => {
    const o = new Float64Array(6); let n = 0, avant = 0, loin = 0;
    VOIES.forEach((v, j) => v.prises.forEach((p, i) => { if (p.genre === 'rebord' || p.levre || p.plafond) return; priseDessinee(j, i, o); const f = FACES[v.face], x = o[0] - ARC.x, y = o[1] - ARC.y, s = x * f.tx + y * f.ty, d = x * f.nx + y * f.ny - f.fond; n++;
      let a0 = 0, a1 = 0; for (const a of [-0.15, 0, 0.15]) for (const b of [-0.08, 0, 0.08]) { a0 = Math.max(a0, Math.abs(p.d - pierre(j, p.s + a, p.z + b))); a1 = Math.max(a1, Math.abs(d + avancePierre(j, i, a, b) - pierre(j, s + a, o[2] + b))); }
      if (a0 > 0.15) avant++; if (a1 > 0.15) loin++; expect(a1, `${j} ${i}`).toBeLessThan(0.28); }));
    // plaques droites de la règle : 36 marques à plus de 15 cm de la pierre
    expect(n).toBe(772); expect(avant).toBeGreaterThan(30); expect(loin).toBeLessThan(4);
  });
});
