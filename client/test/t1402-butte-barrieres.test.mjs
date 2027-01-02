// T1402 : au bord des murs de soutènement de la Butte, l'appareil reste au-dessus du sol du joueur, où qu'il regarde. T1403 : ce qui sépare sans fermer
// (potelets, barrières, haies, balustrades des lieux) se passe d'un bond, le relief compris ; jamais le vide, ni un bassin.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { charger } from './lieu/monde.mjs';
import * as W from '@shared/world';
import { solidesLevriers, TRIBUNES } from '@shared/levriers';
import { makeBody } from '@shared/peds';
import { makeWalker, stepWalker } from '@shared/walker';
import { AUCUN, formesPres, libreAuSol, makeGrimpe, stepEscalade } from '@shared/escalade';
import { cadrePied, foot } from '../src/tuning';
import { creerRegard, poserRegard, viseeRelief } from '../src/jeu/regard';

const e = { voitures: [], cars: [], props: [], gens: [] }, DT = 1 / 60, paquets = {}, NOMS = ['butte', 'clichy', 'tuileries'], LUS = [...NOMS, 'esplanade'];
let ouvert = '';
const ouvrir = nom => { const { sim } = paquets[nom], n = W.STATICS.length; W.ouvrirZone({ nom, aire: sim.aire, solides: sim.solides, trottoirs: [], relief: sim.relief }, -2); ouvert = nom; return W.STATICS.slice(n); };
beforeAll(async () => { for (const n of LUS) paquets[n] = (await charger(n)).paquet; });
afterEach(() => { if (ouvert) W.fermerZone(ouvert, -2); ouvert = ''; });
const forme = s => formesPres(s.x, s.y, e).find(f => f.x === s.x && f.y === s.y);

/** Pousse un marcheur droit vers le solide, des deux côtés où il y a la place. Un essai : passé ou non, et l'écart de sol (m). */
function pousser(s) {
  const f = forme(s), a = f.hw <= f.hh ? [f.c, f.s] : [-f.s, f.c], essais = [];
  for (const k of [1, -1]) {
    const d = Math.min(f.hw, f.hh) + 1.1, mx = a[0] * k, my = a[1] * k, x = s.x - mx * d, y = s.y - my * d; if (!libreAuSol(x, y, e)) continue;
    const g = makeGrimpe(), p = makeBody(makeWalker(x, y, 0)); let geste = false;
    for (let i = 0; i < 120; i++) {
      if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
      if (!stepEscalade(g, p, mx, my, foot, e, false, DT)) { if (geste) break; stepWalker(p.st, mx, my, foot, [], DT); }
      if (g.mv !== AUCUN) geste = true;
    }
    essais.push({ passe: geste && (p.st.x - s.x) * mx + (p.st.y - s.y) * my > 0, chute: Math.abs(W.groundAt(p.st.x, p.st.y) - W.groundAt(x, y)), alt: p.fly.alt });
  }
  return essais;
}
const tout = (nom, tags) => ouvrir(nom).filter(s => tags.includes(s.tag) && forme(s)?.cl === 'fin').flatMap(pousser);

describe('T1403 : enjamber dans les lieux', () => {
  it('à la Butte, parapets, murets et barrières se passent partout, sans jamais tomber d\'une terrasse', () => {
    const q = tout('butte', ['zone-parapet', 'zone-muret', 'zone-barriere']); expect(q.length).toBeGreaterThan(150);
    expect(q.filter(r => !r.passe)).toEqual([]); expect(Math.max(...q.map(r => r.chute))).toBeLessThan(1.6); expect(q.every(r => r.alt === 0)).toBe(true);
  });
  it('au-dessus du grand mur (9 m de vide), rien ne se franchit', () => {
    ouvrir('butte');
    for (const [x, y] of [[457, 2712], [471, 2720], [485, 2728], [500, 2737]]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, g = makeGrimpe(), p = makeBody(makeWalker(x, y, a)); let z = W.groundAt(x, y);
      for (let i = 0; i < 150; i++) { if (p.lock > 0) p.lock = Math.max(0, p.lock - DT); if (!stepEscalade(g, p, Math.cos(a), Math.sin(a), foot, e, false, DT)) stepWalker(p.st, Math.cos(a), Math.sin(a), foot, [], DT); const n = W.groundAt(p.st.x, p.st.y); expect(Math.abs(n - z), `${x} ${y} cap ${k}`).toBeLessThan(1.5); z = n; }
    }
  });
  it('sur sol plat, arceaux et murets des Tuileries, corbeilles et potelets de Clichy', () => {
    const t = tout('tuileries', ['zone-arceaux', 'zone-muret']); expect(t.length).toBeGreaterThan(200); expect(t.filter(r => !r.passe)).toEqual([]); W.fermerZone('tuileries', -2);
    const c = tout('clichy', ['zone-potelet', 'zone-corbeille']); expect(c.filter(r => r.passe).length).toBeGreaterThan(80);
  });
  it('aux Invalides, les lices des lévriers se passent dans les deux sens, sauf devant une tribune ; guichet et tribunes bloquent', () => {
    ouvrir('esplanade'); W.fermerZone('esplanade', -2); const { sim } = paquets.esplanade, S = solidesLevriers();
    W.ouvrirZone({ nom: 'esplanade', aire: sim.aire, solides: [...sim.solides, ...S], trottoirs: [], relief: sim.relief }, -2); ouvert = 'esplanade';
    const lices = S.filter(s => s.tag === 'zone-lice'), basse = lices.filter(s => s.z < 0.8), haute = lices.filter(s => s.z > 0.8); expect(lices.every(s => forme(s).cl === 'fin')).toBe(true);
    const b = basse.flatMap(pousser), h = haute.flatMap(pousser); console.info(`lice basse ${b.filter(r => r.passe).length}/${b.length}, haute ${h.filter(r => r.passe).length}/${h.length}`);
    expect(b.length).toBeGreaterThan(20); expect(b.filter(r => !r.passe)).toEqual([]); expect(h.filter(r => r.passe).length).toBeGreaterThan(10);
    for (const s of S) if (s.tag !== 'zone-lice') expect(forme(s).cl).toBe('non'); expect(S.length - lices.length).toBe(3 + TRIBUNES.length);
  });
  it('ni façade, ni arbre, ni bassin, ni réverbère', () => {
    for (const nom of NOMS) { const s = ouvrir(nom).filter(o => /facade|arbre|bassin|fosse|tremie|lampe|reverbere|mur$/.test(o.tag)); expect(s.length).toBeGreaterThan(0); for (const o of s) expect(forme(o)?.cl ?? 'non', o.tag).toBe('non'); W.fermerZone(nom, -2); ouvert = ''; }
  });
});

/** Hauteur de l'appareil au-dessus des pieds, au calcul du jeu (rendu.ts), yeux levés de `a` ; `visee` : la règle du point visé. */
function haut(x, y, h, a, visee) {
  const r = creerRegard(); r.a = a; const c = cadrePied(0, 0, 0), cx = Math.cos(h), cy = Math.sin(h), sol = W.reliefEn(x, y);
  const cam = new THREE.Vector3(x - cx * c.recul + c.cote * cy, c.haut + sol, -(y - cy * c.recul - c.cote * cx)), v = new THREE.Vector3(x + cx * 2 + c.cote * cy, c.vise + sol * 0.4 + 0.6 * visee(sol, W.reliefEn(x + cx * 2, y + cy * 2)), -(y + cy * 2 - c.cote * cx));
  poserRegard(r, cam, v, x, y, Math.max(W.groundAt(cam.x, -cam.z), sol), false, DT); return { cam: cam.y - sol, vise: v.y - sol };
}
describe('T1402 : la caméra au bord d\'une terrasse', () => {
  it('face au vide de 9 m, le point visé reste près du joueur ; sans la règle, il part 4 m sous ses pieds (témoin)', () => {
    ouvrir('butte'); const P = [[457, 2712], [471, 2720], [485, 2728], [500, 2737]], h = 7 * Math.PI / 4;
    for (const [x, y] of P) { const q = haut(x, y, h, 0, viseeRelief); expect(q.vise).toBeGreaterThan(-0.3); expect(q.cam).toBeGreaterThan(0.5); expect(haut(x, y, h, 0, (_, d) => d).vise).toBeLessThan(-3.5); }
    for (const [x, y] of P) for (const a of [foot.lookHaut, 0, -foot.lookBas]) for (let k = 0; k < 8; k++) expect(haut(x, y, k * Math.PI / 4, a, viseeRelief).cam).toBeGreaterThan(0.3);
  });
  it('en pente douce (escaliers et pelouses), rien ne change', () => { for (const d of [-1.6, -0.5, 0, 0.7, 1.6]) expect(viseeRelief(30, 30 + d)).toBe(30 + d); });
});
