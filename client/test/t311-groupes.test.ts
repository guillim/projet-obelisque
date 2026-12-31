// T351, suite de t311-cas-banc.ts (T768) : les groupes qui vont au concert.
import { describe, expect, it } from 'vitest';
import { epingle } from '@shared/comportements/caracteres/postes';
import { auPublic, K_CONCERT, makeGoals, stepGoals } from '@shared/but';
import { makeMind } from '@shared/npc';
import { STAGE, STAGE_FRONT } from '@shared/concert';
import { knockPed } from '@shared/peds';
import { c, walker, G, H, M, dort, graine, jusqua, loinDesSpectateurs, pas, raz } from './t311-banc';

// T351 : les groupes entiers, les promeneurs venus de loin, le retour d'un interrompu et le calme
const L = 18, S = [19, 20], TRIO = [L, ...S];
/** Le trio 18, 19, 20 posé au nord du public, seul à pouvoir prendre un but ; true dès qu'il part au concert. */
function partir(n = 4, preparer: () => void = () => {}): boolean {
  raz(); graine(n); G.cd.fill(1e9);
  TRIO.forEach((i, k) => { const p = M.peds[i]; p.zone = 3; p.wait = 0; Object.assign(p.st, { x: 68 + k * 0.8, y: -45, vx: 0, vy: 0 }); p.tx = p.st.x; p.ty = p.st.y; Object.assign(M.minds[i], makeMind(i)); });
  preparer();
  for (let k = 0; k < 600; k++) { if (M.peds[L].wait > 0) M.peds[L].wait = 0; G.cd[L] = 0; pas(); if (G.kind[L] === K_CONCERT) { G.cd[L] = 1e9; return true; }
    G.kind[L] = 0; }
  return false;
}
const ecartMax = () => Math.max(...S.map(j => Math.hypot(M.pedSt[j].x - M.pedSt[L].x, M.pedSt[j].y - M.pedSt[L].y)));
/** Jusqu'à la fin de la sortie : écart le plus grand au meneur, durée où tous dansent ensemble, place des voisins pendant ce temps. */
function suivre(max = 200): { loin: number; ensemble: number; voisin: number; fini: boolean } {
  let loin = 0, ensemble = 0, voisin = 9;
  for (let k = 0; k < max * 60; k++) {
    pas(); loin = Math.max(loin, ecartMax());
    if (TRIO.every(i => auPublic(G, i))) { ensemble += M.DT; if (ensemble > 3) for (const j of S) voisin = Math.min(voisin, Math.hypot(M.pedSt[j].x - M.pedSt[L].x, M.pedSt[j].y - M.pedSt[L].y)); }
    if (G.kind[L] !== K_CONCERT) return { loin, ensemble, voisin, fini: true };
  }
  return { loin, ensemble, voisin, fini: false };
}
/** Le premier promeneur ordinaire, seul (T932 : un rang en dur peut être pris par un personnage à caractère). */
const seul = (): number => M.peds.findIndex((p, k) => k < M.PED_AMB && k !== 8 && p.grp < 0 && !epingle(k));
describe('les groupes, les lointains et le retour (T351)', () => {
  it('un trio part, danse côte à côte, et repart ensemble', () => {
    expect(partir()).toBe(true);
    const r = suivre();
    expect(r.fini).toBe(true); expect(r.ensemble).toBeGreaterThan(20); expect(r.loin).toBeLessThan(3); expect(r.voisin).toBeGreaterThan(0.5); expect(ecartMax()).toBeLessThan(2.5);
    for (const j of S) expect(auPublic(G, j)).toBe(false);
  });
  it('un suiveur renversé en chemin : le meneur l\'attend, le groupe arrive entier', () => {
    expect(partir()).toBe(true);
    dort(4); knockPed(M.peds[19], 0, 0);
    const avant = { x: M.pedSt[L].x, y: M.pedSt[L].y };
    dort(2.5);
    expect(M.peds[19].down + M.peds[19].tilt).toBeGreaterThan(0);
    expect(G.kind[L]).toBe(K_CONCERT); expect(Math.hypot(M.pedSt[L].x - avant.x, M.pedSt[L].y - avant.y)).toBeLessThan(1.2);
    const r = suivre();
    expect(r.ensemble).toBeGreaterThan(10); expect(r.loin).toBeLessThan(6);
  });
  it('un ami qui me suit n\'est pas emmené : le groupe ne part pas ; pris en route, il reste avec moi et les autres renoncent', () => {
    const ami = () => { walker.x = 68; walker.y = -40; H.suivi = { x: 68, y: -40, h: 0, v: 0, car: false }; M.minds[19].fr = 100; };
    expect(partir(4, ami)).toBe(false); H.suivi = null;
    expect(partir()).toBe(true);
    dort(3); ami(); dort(1);
    expect(M.minds[19].fr).toBeGreaterThan(0); expect(G.kind[L] === K_CONCERT && G.t[L] > 0).toBe(false);
    expect(M.pedGo[19]).not.toBeNull();
  });
  it('interrompu dans le public, il rentre en le contournant ; sans cette règle il le traverse', () => {
    const essai = (regle: boolean) => {
      const i = seul(), p = M.peds[i]; raz(); graine(5); G.cd.fill(1e9);
      const a = 1.15, x = STAGE.x + Math.sin(a) * 8.9, y = STAGE_FRONT + Math.cos(a) * 8.9;
      p.zone = 13; Object.assign(p.st, { x, y, vx: 0, vy: 0 }); G.kind[i] = K_CONCERT; G.ph[i] = 1; G.t[i] = 30; G.ex[i] = 44; G.ey[i] = -68; G.x[i] = x; G.y[i] = y; G.lim[i] = 200;
      pas(); p.stag = 0.5; pas();
      expect(G.kind[i]).not.toBe(K_CONCERT);
      let pire = 9, k = 0;
      for (; k < 90 * 60 && p.st.x > 50; k++) { if (!regle) { G.ret[i] = 0; p.tx = 44; p.ty = -68; p.wait = 0; } pas(); pire = Math.min(pire, loinDesSpectateurs(i)); }
      return { pire, arrive: p.st.x <= 50 };
    };
    const avec = essai(true), sans = essai(false);
    expect(avec.arrive).toBe(true); expect(avec.pire).toBeGreaterThan(0.55); expect(sans.pire).toBeLessThan(0.3);
  });
  it('un ami dans le groupe, le meneur renversé : il rentre quand même en contournant le public, les autres suivent, l\'ami reste avec moi', () => {
    let fige = 0, seul = 0, contre = 9, essais = 0;
    for (let n = 0; n < 12; n++) {
      H.suivi = null; walker.x = -60; walker.y = -100;
      if (!partir(n + 1) || jusqua(() => TRIO.every(i => auPublic(G, i)), 120) < 0) continue;
      essais++; dort(3);
      // le suiveur 19 devient mon ami (je me tiens derrière le public), puis le meneur est renversé
      walker.x = 68; walker.y = -40; H.suivi = { x: 68, y: -40, h: 0, v: 0, car: false }; M.minds[19].fr = 100;
      // chez lui de l'autre côté du public : le retour doit le contourner
      const ex = 44, ey = -68; G.ex[L] = ex; G.ey[L] = ey; M.peds[L].zone = 13;
      knockPed(M.peds[L], 0, 0);
      let rentre = false;
      for (let k = 0; k < 60 * 60 && !rentre; k++) { pas(); if (M.peds[L].down <= 0 && M.peds[L].tilt === 0) contre = Math.min(contre, loinDesSpectateurs(L)); rentre = Math.hypot(M.pedSt[L].x - ex, M.pedSt[L].y - ey) < 3; }
      if (!rentre) fige++;
      // l'autre suiveur est rentré avec lui, l'ami non
      dort(5);
      if (Math.hypot(M.pedSt[20].x - M.pedSt[L].x, M.pedSt[20].y - M.pedSt[L].y) > 4) seul++;
      expect(Math.hypot(M.pedSt[19].x - walker.x, M.pedSt[19].y - walker.y)).toBeLessThan(5);
      M.minds[19].fr = 0;
    }
    H.suivi = null;
    expect(essais).toBeGreaterThan(8); expect(fige).toBe(0); expect(seul).toBe(0); expect(contre).toBeGreaterThan(0.3);
  });
  it('de plus de 70 m aussi, on y vient, par moments', () => {
    const i = seul(), p = M.peds[i], buts = makeGoals(M.PED_AMB), go = new Array(M.PED_N).fill(null); raz(); buts.public = c;
    Object.assign(p.st, { x: 40, y: 40 }); p.zone = 13;
    let parti = 0;
    for (let t = 0; t < 600; t++) { buts.cd.fill(1e9); buts.cd[i] = 0; stepGoals(buts, M.peds, M.PED_AMB, go.fill(null), [], M.DT); if (buts.kind[i] === K_CONCERT) { parti++; expect(buts.loin[i]).toBe(1); buts.kind[i] = 0; } }
    expect(parti).toBeGreaterThan(5); expect(parti).toBeLessThan(200);
  });
  it('promeneurs calmés : personne ne part, et qui est en route rentre', () => {
    expect(partir()).toBe(true); dort(3);
    for (const m of M.minds) m.calm = true;
    dort(1); expect(G.t[L]).toBe(0);
    const r = suivre(); expect(r.fini).toBe(true); expect(r.ensemble).toBe(0);
    expect(partir(4, () => { for (const m of M.minds) m.calm = true; })).toBe(false);
    for (const m of M.minds) m.calm = false;
  });
});
