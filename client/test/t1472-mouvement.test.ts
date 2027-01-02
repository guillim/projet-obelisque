// T1472 (essai `?mouvement`) : sans le drapeau, rien n'est demandé au réseau ni changé ; avec lui, le bon clip capturé joue au départ, dans un
// virage, à l'arrêt et pendant l'attente, sans saut des mains ni des pieds, même interrompu, et le corps dessiné reste près de la simulation.
// @ts-expect-error module Node, absent des types du client
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ARRET, ATTENTE, DEMI_TOUR, DEPART, RIEN, VIRAGE, creerMouvement } from '../src/personnages/mouvement';
import type { Ctx } from '../src/personnages/couche';

// T1472_MESURE=<fichier> : y écrit les chiffres
const MESURE = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.T1472_MESURE;
const TEXTE = fs.readFileSync('public/tex/mouvement-v1.txt', 'utf8'), NOM = { [RIEN]: '', [DEPART]: 'départ', [ARRET]: 'arrêt', [VIRAGE]: 'virage', [DEMI_TOUR]: 'demi-tour', [ATTENTE]: 'attente' } as Record<number, string>;
const V = 1.5, BASSIN = 0, MAINS = [9, 13], PIEDS = [16, 20], CAP = 66;
type Ordre = [jusqua: number, vx: number, vy: number];
interface Image { t: number; os: number[]; ecart: number; mains: number; pieds: number; cap: number }

/** Le rendu des personnages neuf, avec ou sans le drapeau ; `demandes` : ce qu'il a demandé au réseau. */
async function corps(search: string, present = true) {
  vi.resetModules();
  const demandes: string[] = [];
  vi.stubGlobal('location', { search, hash: '', href: '' });
  vi.stubGlobal('fetch', (u: string) => { demandes.push(u); return Promise.resolve({ ok: present, status: present ? 200 : 404, text: () => Promise.resolve(TEXTE) }); });
  const { banc } = await import('./banc-pose'), b = await banc(3);
  await new Promise(r => setTimeout(r, 20));
  return { b, demandes };
}

/** Une personne suit `ordres` (vitesse visée jusqu'à tel instant, accélération `acc` en m/s²), posée hz / 60 fois par pas de simulation. */
function joue({ b }: Awaited<ReturnType<typeof corps>>, pf: number, hz: number, acc: number, ordres: Ordre[]): Image[] {
  const { P, J } = b, i = 1, par = hz / 60, out: Image[] = [];
  P.hide(i); P.look(i, pf, 0xffffff); P.probe(i);
  let x = 3, y = 0, h = 0, vx = 0, vy = 0, px = x, py = y, ph = h, prev: number[][] | null = null;
  for (let f = 0; f < ordres[ordres.length - 1][0] * hz; f++) {
    if (f % par === 0) {
      px = x; py = y; ph = h; const o = ordres.find(u => f / hz < u[0])!, ax = o[1] - vx, ay = o[2] - vy, d = Math.hypot(ax, ay), m = Math.min(d, acc / 60);
      if (d > 0) { vx += ax / d * m; vy += ay / d * m; }
      x += vx / 60; y += vy / 60;
      if (Math.hypot(vx, vy) > 0.4) { const a = Math.atan2(vy, vx) - h; h += Math.atan2(Math.sin(a), Math.cos(a)) * 14 / 60; }
    }
    const al = (f % par + 1) / par;
    P.pose(i, { x: px + (x - px) * al, y: py + (y - py) * al, h: ph + (h - ph) * al, phase: 0, speed: Math.hypot(vx, vy), sobre: true }, 100 + (f + 1) / hz);
    const c = Math.cos(J[CAP]), s = Math.sin(J[CAP]), monde = (o: number) => [J[o * 3] * c + J[o * 3 + 2] * s, J[o * 3 + 1], J[o * 3 + 2] * c - J[o * 3] * s], bas = monde(BASSIN);
    const cur = [...MAINS, ...PIEDS].map(o => monde(o).map((v, k) => v - bas[k])), saut = (q: number) => prev ? Math.hypot(...cur[q].map((v, k) => v - prev![q][k])) : 0;
    out.push({ t: (f + 1) / hz, os: Array.from(J), ecart: Math.hypot(bas[0], bas[2]), mains: Math.max(saut(0), saut(1)) * hz, pieds: Math.max(saut(2), saut(3)) * hz, cap: J[CAP] });
    prev = cur;
  }
  return out;
}
const max = (r: Image[], k: 'ecart' | 'mains' | 'pieds') => Math.max(...r.map(u => u[k]));
/** Les clips choisis, dans l'ordre, par la sélection seule (sans corps) pour une vitesse `v(t)` et une direction `dir(t)`. */
async function choisis(v: (t: number) => number, dir: (t: number) => number, sec: number): Promise<string[]> {
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, text: () => Promise.resolve(TEXTE) }));
  const m = creerMouvement(1, [false], Array.from({ length: 22 }, () => new THREE.Vector3())), q = { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, c = { i: 0, pf: 0, q, dt: 1 / 60, fresh: true, sp: 0, hipH: 0.95, ex: 1, rh: 0, mvt: 0, capMvt: NaN } as unknown as Ctx, out: string[] = [];
  await new Promise(r => setTimeout(r, 0));
  let ph = 0;
  for (let f = 0; f < sec * 60; f++) {
    const t = f / 60; q.speed = v(t); q.h = dir(t); q.x += q.speed * Math.cos(q.h) / 60; q.y += q.speed * Math.sin(q.h) / 60;
    c.sp += (q.speed - c.sp) * 0.15; m.avance(c, ph); ph = m.pas(0) ? m.phase(0, 0) : (ph + q.speed / 60 / 1.4) % 1;
    c.rh = Number.isNaN(c.capMvt) ? c.rh + Math.atan2(Math.sin(q.h - c.rh), Math.cos(q.h - c.rh)) * 0.2 : c.capMvt; m.decale.run(c); c.fresh = false;
    if (NOM[m.g[0]] !== out[out.length - 1]) out.push(NOM[m.g[0]]);
  }
  return out;
}
const SUITE: Ordre[] = [[1, 0, 0], [4, V, 0], [7, 0, V], [9, 0, 0]];
afterEach(() => { vi.unstubAllGlobals(); });

describe('mouvements capturés (T1472)', () => {
  it('sans le drapeau : aucune demande au réseau ; fichier absent : même corps, au bit près, que sans le drapeau', async () => {
    const eteint = await corps(''), a = joue(eteint, 0, 60, 7, SUITE);
    expect(eteint.demandes.filter(u => u.includes('mouvement'))).toEqual([]);
    const muet = vi.spyOn(console, 'warn').mockImplementation(() => undefined), sans = await corps('?mouvement', false), b = joue(sans, 0, 60, 7, SUITE); muet.mockRestore();
    expect(sans.demandes).toEqual(['tex/mouvement-v1.txt']);
    expect(b.map(u => u.os)).toEqual(a.map(u => u.os));
    const avec = joue(await corps('?mouvement'), 0, 60, 7, SUITE);
    expect(avec.some((u, k) => u.os.some((x, j) => x !== a[k].os[j]))).toBe(true);
  }, 60000);

  it('la sélection : départ, virage, arrêt, attente, dans cet ordre', async () => {
    const v = (t: number) => t > 1 && t < 7 ? V : 0;
    expect(await choisis(v, t => t < 4 ? 0 : Math.PI / 2, 10)).toEqual(['', 'départ', '', 'virage', '', 'arrêt', 'attente']);
    expect(await choisis(v, t => t < 4 ? 0 : -Math.PI / 2, 10)).toEqual(['', 'départ', '', 'virage', '', 'arrêt', 'attente']);
    expect(await choisis(v, t => t < 4 ? 0 : Math.PI, 10)).toEqual(['', 'départ', '', 'demi-tour', '', 'arrêt', 'attente']);
    // l'attente ne joue qu'une fois, puis le maintien de la personne revient
    expect((await choisis(v, () => 0, 24)).slice(-2)).toEqual(['attente', '']);
  });

  it('la sélection ne bat pas : léger changement de direction, course et vitesse qui tremble au seuil', async () => {
    expect(await choisis(() => V, t => 0.3 * Math.sin(t * 2), 8)).toEqual(['']);
    expect(await choisis(t => t > 1 ? 4 : 0, t => t < 4 ? 0 : 1.6, 6)).not.toContain('virage');
    for (const seuil of [0.25, 0.4, 2.1, 2.4]) {
      const r = await choisis(t => t < 1 ? 0 : t < 3 ? V : seuil + (Math.floor(t * 30) % 2 ? 0.02 : -0.02), () => 0, 8);
      expect(r.length, `seuil ${seuil} : ${r.join(' > ')}`).toBeLessThanOrEqual(6);
    }
  });

  // « repart » et « coupe » : arrêt interrompu par un départ, départ interrompu par un arrêt, virage interrompu par un arrêt
  const CAS: Record<string, Ordre[]> = { suite: SUITE, demi: [[1, 0, 0], [3, V, 0], [5, -V, 0], [6, 0, 0]], coupe: [[1, 0, 0], [1.25, V, 0], [2, 0, 0], [4, V, 0], [4.2, 0, 0], [4.4, V, 0], [6, 0, -V], [6.3, 0, V], [6.5, 0, 0], [8, 0, 0]] };
  it.each(['suite', 'demi', 'coupe'])('aucun saut, à 60 et 120 images par seconde, homme et femme : %s', async nom => {
    const avant = await corps(''), ref: Record<string, Image[]> = {};
    for (const pf of [0, 2]) for (const hz of [60, 120]) ref[`${pf} ${hz}`] = joue(avant, pf, hz, 7, CAS[nom]);
    const apres = await corps('?mouvement');
    for (const pf of [0, 2]) for (const hz of [60, 120]) {
      const r = joue(apres, pf, hz, 7, CAS[nom]), a = ref[`${pf} ${hz}`], de = `${nom} profil ${pf}, ${hz} Hz`;
      if (MESURE) fs.appendFileSync(MESURE, `${de} : mains ${max(a, 'mains').toFixed(2)} > ${max(r, 'mains').toFixed(2)} m/s, pieds ${max(a, 'pieds').toFixed(2)} > ${max(r, 'pieds').toFixed(2)}, ecart ${max(a, 'ecart').toFixed(3)} > ${max(r, 'ecart').toFixed(3)} m\n`);
      expect(max(r, 'mains'), de + ' mains').toBeLessThan(6.5);
      expect(max(r, 'pieds'), de + ' pieds').toBeLessThan(7);
      expect(max(r, 'ecart'), de + ' écart').toBeLessThan(0.29);
    }
  }, 60000);
});
