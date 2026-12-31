// La grande tente du bain de gong (shared/tente.ts) : sa place, hors de tout ce qui vit la nuit, et la foule de jour inchangée ;
// son solide, posé et retiré sans rien laisser ; l'entrée qu'on atteint à pied ; les étapes de la séquence d'entrée, dans l'ordre.
import { describe, expect, it } from 'vitest';
import { ALLUMEURS, BOUCLES, cerclesFestival, PIECES_FESTIVAL, procheRoute, surBoucle, longueurBoucle, VELOS, LONGUEUR_ROUTE } from '@shared/festival';
import { surPiste, PISTE_L, posElephant, ELEPHANTS } from '@shared/playa';
import { staticGap, BALLOON_SPOTS, LANES, laneDist, SOLIDS, STATICS, surfaceAt } from '@shared/world';
import { STAGE } from '@shared/concert';
import { CAR_SPAWNS } from '@shared/proto';
import { CABINES } from '@shared/passage';
import { CUBE, CUBE_DEMI } from '@shared/cube';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { foot } from '../src/tuning';
import { ARRET, DEBUT_EVEIL, DUREE_ENTREE, devantEntree, ENGAGE_TENTE, ETAPES_TENTE, etapeTente, horsTente, poserTente, presEntree, rangTente, SAUTABLE, SCENE, sousTente, TENTE, versMonde } from '@shared/festival-tente';

const T = TENTE;
describe('la grande tente : sa place', () => {
  it('sur la place pavée, hors de tout solide du décor', () => {
    for (let a = 0; a < 16; a++) expect(surfaceAt(T.x + Math.cos(a) * T.r, T.y + Math.sin(a) * T.r)).toBe('plaza');
    for (const s of STATICS) if (s.tag !== 'tente') expect(staticGap(s, T.x, T.y) - T.r).toBeGreaterThan(2 * WALKER_R + 0.2);
  });
  it('hors des voies, du concert, des ballons, des départs, des cabines, des pièces, du cube et de la piste des éléphants', () => {
    for (const l of LANES) expect(laneDist(l, T.x, T.y) - T.r).toBeGreaterThan(2.5);
    expect(Math.hypot(T.x - STAGE.x, T.y - STAGE.y)).toBeGreaterThan(25);
    for (const [x, y] of BALLOON_SPOTS) expect(Math.hypot(T.x - x, T.y - y)).toBeGreaterThan(T.r + 4);
    for (const s of CAR_SPAWNS) expect(Math.hypot(T.x - s[0], T.y - s[1])).toBeGreaterThan(T.r + 5);
    for (const k of CABINES) expect(Math.hypot(T.x - k.x, T.y - k.y)).toBeGreaterThan(30);
    for (const c of cerclesFestival()) expect(Math.hypot(T.x - c.x, T.y - c.y) - c.r - T.r).toBeGreaterThan(1.5);
    expect(Math.max(Math.abs(T.x - CUBE.x), Math.abs(T.y - CUBE.y)) - CUBE_DEMI - T.r).toBeGreaterThan(1.5);
    for (let s = 0; s < PISTE_L; s += 1) { const p = posElephant(ELEPHANTS[0], s / 6.8); expect(Math.hypot(p.x - T.x, p.y - T.y)).toBeGreaterThan(T.r + 2); }
    for (let i = 0; i < 400; i++) { const a = i * 2.39996, r = T.r * Math.sqrt(i / 400); expect(surPiste(T.x + Math.cos(a) * r, T.y + Math.sin(a) * r)).toBe(false); }
  });
  it('hors des boucles des vélos et du chemin des allumeurs', () => {
    for (let b = 0; b < BOUCLES.length; b++) for (let s = 0; s < longueurBoucle(b); s += 0.5) { const p = surBoucle(b, s); expect(Math.hypot(p.x - T.x, p.y - T.y)).toBeGreaterThan(T.r + 1.5); }
    expect(VELOS.length).toBeGreaterThan(0);
    for (let i = 0; i < 300; i++) { const a = i * 2.39996, r = T.r * Math.sqrt(i / 300); expect(procheRoute(T.x + Math.cos(a) * r, T.y + Math.sin(a) * r).d).toBeGreaterThan(ALLUMEURS.portee); }
    expect(LONGUEUR_ROUTE).toBeGreaterThan(0);
  });
  it('la foule de jour ne change pas : la tente n\'est pas une pièce du festival', () => {
    expect(PIECES_FESTIVAL.some(p => Math.hypot(p.x - T.x, p.y - T.y) < T.r)).toBe(false);
    expect(cerclesFestival().some(c => Math.hypot(c.x - T.x, c.y - T.y) < T.r)).toBe(false);
    // la foule de nuit, elle, ne passe pas sous la toile
    expect(sousTente(T.x, T.y)).toBe(true); expect(sousTente(T.x + T.r + 0.3, T.y)).toBe(true); expect(sousTente(T.x + T.r + 1, T.y)).toBe(false);
  });
});

describe('la grande tente : solide et entrée', () => {
  it('posé et retiré, dix fois, sans rien laisser', () => {
    const n0 = STATICS.length, s0 = SOLIDS.length;
    for (let i = 0; i < 10; i++) { poserTente(true); poserTente(true); expect(STATICS.filter(s => s.tag === 'tente').length).toBe(1); poserTente(false); poserTente(false); }
    expect(STATICS.length).toBe(n0); expect(SOLIDS.length).toBe(s0);
  });
  it('on arrive à pied devant l\'entrée, en venant de la pieuvre ; on contourne la toile sans y entrer', () => {
    poserTente(true);
    try {
      const but = devantEntree(ARRET), w = makeWalker(but.x + 9, but.y + 6, 0); let pire = Infinity;
      for (let i = 0; i < 600 && !presEntree(w.x, w.y); i++) { const dx = but.x - w.x, dy = but.y - w.y, l = Math.hypot(dx, dy) || 1; stepWalker(w, dx / l, dy / l, foot, [], 1 / 60); pire = Math.min(pire, Math.hypot(w.x - T.x, w.y - T.y) - T.r - WALKER_R); }
      expect(presEntree(w.x, w.y)).toBe(true); expect(pire).toBeGreaterThan(-0.05);
    } finally { poserTente(false); }
  });
  it('qui est sous la toile quand la nuit arrive est posé dehors, au bord', () => {
    const o = { x: 0, y: 0 };
    expect(horsTente(T.x + 3, T.y - 2, 0.4, o)).toBe(true); expect(Math.hypot(o.x - T.x, o.y - T.y)).toBeCloseTo(T.r + 0.4, 5);
    expect(horsTente(T.x + 30, T.y, 0.4, o)).toBe(false);
  });
});

describe('la grande tente : la séquence', () => {
  it('neuf étapes dans l\'ordre, 19,6 s, puis le bain sans fin', () => {
    expect(ETAPES_TENTE.map(e => e[0])).toEqual(['approche', 'ouvre', 'entre', 'noir', 'photo', 'eveil', 'frappe', 'glisse', 'couche']);
    expect(DUREE_ENTREE).toBeCloseTo(19.6, 6);
    let r = -1; const o = { e: 'approche' as ReturnType<typeof etapeTente>['e'], k: 0 };
    for (let t = 0; t < DUREE_ENTREE + 30; t += 1 / 60) { const n = rangTente(etapeTente(t, o).e); expect(n).toBeGreaterThanOrEqual(r); r = n; }
    expect(etapeTente(DUREE_ENTREE + 100).e).toBe('bain');
    expect(rangTente(ENGAGE_TENTE)).toBe(2); expect(rangTente(SAUTABLE)).toBe(4);
    expect(DEBUT_EVEIL).toBeCloseTo(0.6 + 0.9 + 1.1 + 0.8 + 2.6, 6);
  });
  it('la scène de la photo tient dans la tente : chaque objet à plus de 0,5 m de la toile', () => {
    const pts: [number, number][] = [[SCENE.gong.a, SCENE.gong.b], [SCENE.gong2.a, SCENE.gong2.b], [SCENE.matelas.a, SCENE.matelas.b], ...SCENE.dormeurs, [SCENE.joueur.a, SCENE.joueur.b], [SCENE.camera.a, SCENE.camera.b]];
    for (const [a, b] of pts) { const p = versMonde(a, b); expect(Math.hypot(p.x - T.x, p.y - T.y)).toBeLessThan(T.r - 0.5); }
    const h = versMonde(SCENE.hublot.a, SCENE.hublot.b); expect(Math.abs(Math.hypot(h.x - T.x, h.y - T.y) - T.r)).toBeLessThan(0.3);
  });
});
