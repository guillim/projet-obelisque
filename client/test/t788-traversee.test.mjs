// T788 : franchir la porte nord de `bourbon`, de la place au pont et retour, à pied en marchant (jamais posé par `setWalker`),
// en voiture, et avec la vie du lieu. Le paquet publié est ouvert comme le jeu l'ouvre.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';
import { fermerZone, makeProps, ouvrirZone, PONT, PORTE_MIN, pushFromProps, STATICS, staticGap, stepClosures } from '@shared/world';
import { dansAire, dansZone } from '@shared/zones';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { DEFAULT_CAR, ecartV, makeCar, rayonV, stepCar } from '@shared/car';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { LANES } from '@shared/world';
import { dansTour, voieTournee } from '@shared/demi-tour';
import { peupler } from '@shared/comportements/vie-zones';
import { degage, placeLibre, zoneAbsente } from '../src/jeu/lieu-memoire';

const DT = 1 / 60;
let q, gens;
const ouvrir = () => { ouvrirZone(q.paquet.sim, q.cat.porte); for (let i = 0; i < 270; i++) stepClosures([], DT); };
const fermer = () => { fermerZone(q.cat.nom, q.cat.porte); for (let i = 0; i < 270; i++) stepClosures([], DT); };
beforeAll(async () => {
  q = await charger('bourbon', true, process.env.T788_PAQUET && { fichier: process.env.T788_PAQUET, version: 8 });
  gens = peupler(q.paquet.sim, q.paquet.vie, q.cat).liste;
  ouvrir();
}, 60_000);
afterAll(fermer);

// ---- à pied ----
/** Plus court chemin d'un corps sur une grille d'un demi-mètre (huit voisins), à l'écart des solides et dans l'aire. */
function chemin(a, b) {
  const P = 0.5, X0 = -285, Y0 = -470, L = 740, H = 960, vu = new Int32Array(L * H).fill(-2), libre = new Int8Array(L * H);
  const c = ([x, y]) => Math.round((y - Y0) / P) * L + Math.round((x - X0) / P), pt = k => [X0 + (k % L) * P, Y0 + Math.floor(k / L) * P];
  const ok = k => { if (!libre[k]) { const [x, y] = pt(k); libre[k] = dansAire(x, y, WALKER_R + 0.05) && degage(x, y) ? 1 : -1; } return libre[k] > 0; };
  const d = c(a), f = c(b), file = [d]; vu[d] = -1;
  for (let i = 0; i < file.length && vu[f] === -2; i++) for (const v of [1, -1, L, -L, L + 1, L - 1, 1 - L, -L - 1]) { const k = file[i] + v; if (k >= 0 && k < L * H && vu[k] === -2 && ok(k)) { vu[k] = file[i]; file.push(k); } }
  if (vu[f] === -2) return null;
  const r = []; for (let k = f; k >= 0; k = vu[k]) r.push(pt(k));
  return r.reverse();
}
/** Le marcheur du jeu suit le chemin, manette à fond vers le point à 1,5 m devant lui. Rend null arrivé, sinon où il s'arrête. */
function suivre(w, C, props) {
  let i = 0, mieux = 0, depuis = 0;
  for (let k = 0; k < 60 * 600; k++) {
    while (i < C.length - 1 && Math.hypot(C[i][0] - w.x, C[i][1] - w.y) < 1.5) i++;
    const dx = C[i][0] - w.x, dy = C[i][1] - w.y, n = Math.hypot(dx, dy);
    if (i === C.length - 1 && n < 0.6) return null;
    stepWalker(w, dx / n, dy / n, DEFAULT_WALKER, [], DT); pushFromProps(props, w, WALKER_R);
    if (i > mieux) { mieux = i; depuis = k; } else if (k - depuis > 180) return `arrêté en (${w.x.toFixed(1)} ; ${w.y.toFixed(1)}), vers (${C[i]})`;
  }
  return 'trop long';
}
const ETAPES = [['obélisque', 0, -15], ['porte', 1, -173], ['trottoir ouest', -14, -260], ['chaussée', 0, -285], ['trottoir est', 14, -310], ['quai devant le palais', 0, -368], ['bout est', 68.5, -425], ['bout ouest', -255, -446], ['retour sur le pont', 0, -240], ['obélisque', 0, -15]];

describe('T788 : à pied de la place au palais', () => {
  it('aller et retour en marchant, par les deux trottoirs, les deux bouts du quai, sans rester accroché', () => {
    const props = makeProps(), w = makeWalker(ETAPES[0][1], ETAPES[0][2], -Math.PI / 2);
    for (let i = 1; i < ETAPES.length; i++) {
      const [nom, x, y] = ETAPES[i], C = chemin([w.x, w.y], [x, y]);
      expect(C, `pas de chemin vers ${nom}`).not.toBeNull();
      expect(suivre(w, C, props), nom).toBeNull();
      expect(Math.hypot(w.x - x, w.y - y), nom).toBeLessThan(1.2);
    }
  }, 120_000);

  it('poussé vers la Seine depuis le pont, il reste sur le tablier', () => {
    let sorti = [];
    for (let y = -185; y >= -335; y -= 5) for (const s of [-1, 1]) {
      const C = [s * 14, y]; if (!degage(C[0], C[1])) continue;
      const w = makeWalker(C[0], C[1], 0); for (let i = 0; i < 360; i++) stepWalker(w, s, 0, DEFAULT_WALKER, [], DT);
      if (Math.abs(w.x) > 17.9 - WALKER_R + 0.02) sorti.push([y, w.x]);
    }
    expect(sorti).toEqual([]);
  });
});

// ---- B1246 : les deux trottoirs ----
const droit = (w, dy, n) => { let saut = 0; for (let i = 0; i < n; i++) { const x = w.x, y = w.y; stepWalker(w, 0, dy, DEFAULT_WALKER, [], DT); saut = Math.max(saut, Math.hypot(w.x - x, w.y - y)); } return saut; };
const CLOS = () => STATICS.filter(o => o.tag === 'ouv-pont' || o.tag === 'ouv-lisse' && Math.abs(o.y + 170.3) < 2 && Math.abs(Math.abs(o.x) - 20) < 10);
describe('B1246 : les trottoirs du pont', () => {
  it('porte ouverte, aller et retour à pied sur chacun, sans détour ni accroc', () => {
    for (const x of [-16.7, -14.85, -12.95, -11, -9.1, 9.1, 11, 12.95, 14.85, 16.7]) {
      const w = makeWalker(x, -160, -Math.PI / 2);
      droit(w, -1, 420); expect(w.y, `aller à ${x}`).toBeLessThan(-178); expect(Math.abs(w.x - x)).toBeLessThan(0.05);
      droit(w, 1, 420); expect(w.y, `retour à ${x}`).toBeGreaterThan(-162); expect(Math.abs(w.x - x)).toBeLessThan(0.05);
    }
  });

  it('les clôtures rangées sont hors du pont, hors de la promenade du quai, et arrêtent un corps', () => {
    const b = CLOS(); expect(b).toHaveLength(2);
    for (const o of b) { expect(Math.abs(o.x) - o.hw).toBeGreaterThanOrEqual(19); expect(o.y + o.hh).toBeLessThan(-170.3); expect(o.y - o.hh).toBeCloseTo(-172, 6); }
    for (const x of [-25, 25]) { const w = makeWalker(x, -166, 0); droit(w, -1, 300); expect(w.y).toBeCloseTo(-170.4 + WALKER_R, 1); }
  });

  it('porte fermée, on bute sur les deux trottoirs', () => {
    fermer();
    try { for (const x of [-16.7, -12, -8, 8, 12, 16.7]) { const w = makeWalker(x, -160, 0); droit(w, -1, 420); expect(w.y, `à ${x}`).toBeCloseTo(-168.6 + WALKER_R, 1); } } finally { ouvrir(); }
  });

  it('refermée sur quelqu\'un : il ressort côté place, poussé et non téléporté ; interrompue, elle repart d\'où elle est', () => {
    const coince = [], sauts = [];
    try {
      for (const x of [-18.4, -15, -9, 7.3, 12, 18.4, 21, 28]) for (const y of [-169, -170.2, -171.4]) {
        ouvrir(); if (STATICS.some(o => staticGap(o, x, y) < WALKER_R)) continue;
        const w = makeWalker(x, y, 0); let saut = 0; fermerZone(q.cat.nom, q.cat.porte);
        for (let i = 0; i < 330; i++) { stepClosures([], DT); saut = Math.max(saut, droit(w, 0, 1)); }
        if (STATICS.some(o => staticGap(o, w.x, w.y) < WALKER_R - 0.02) || Math.abs(w.x) < 19 && w.y < -168.7) coince.push([x, y, +w.x.toFixed(2), +w.y.toFixed(2)]);
        if (saut > 0.35) sauts.push([x, y, +saut.toFixed(2)]);
      }
      // à mi-course, la porte se rouvre
      ouvrir(); fermerZone(q.cat.nom, q.cat.porte); for (let i = 0; i < 100; i++) stepClosures([], DT);
      const l = PONT.levee; expect(l).toBeGreaterThan(0.2); expect(l).toBeLessThan(0.8);
      PORTE_MIN[q.cat.porte] = 1; stepClosures([], DT); expect(Math.abs(PONT.levee - l)).toBeLessThan(0.01); PORTE_MIN[q.cat.porte] = 0;
    } finally { ouvrir(); }
    expect(coince).toEqual([]); expect(sauts).toEqual([]); expect(CLOS()).toHaveLength(2);
  });
});

// ---- en voiture ----
const cercles = c => [-1, 0, 1].map(o => [c.x + Math.cos(c.h) * o * ecartV(c), c.y + Math.sin(c.h) * o * ecartV(c)]);
describe('T788 : la porte est à pied', () => {
  it('une voiture lancée droit dans l\'ouverture bute sur les bornes dessinées, avant le bord de la place', () => {
    const passe = [];
    for (const moto of [false, true]) for (let x = -17; x <= 17; x += 0.25) {
      const c = makeCar(x, -150, -Math.PI / 2); if (moto) c.fin = true;
      for (let i = 0; i < 600; i++) { stepCar(c, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); }
      // sans les bornes, son nez atteint le bord invisible de la place, à -172
      const nez = Math.min(...cercles(c).map(p => p[1])) - rayonV(c);
      if (nez < -170.9) passe.push([moto ? 'moto' : 'voiture', x, +nez.toFixed(2)]);
    }
    expect(passe).toEqual([]);
  });

  it('un corps passe entre deux bornes, à tous les intervalles', () => {
    for (const x of [-7.45, -4.95, -2.65, -0.9, 0.9, 2.65, 4.95, 7.45]) {
      const w = makeWalker(x, -166, -Math.PI / 2); for (let i = 0; i < 240; i++) stepWalker(w, 0, -1, DEFAULT_WALKER, [], DT);
      expect(w.y, `intervalle à ${x}`).toBeLessThan(-175);
    }
  });

  it('les voitures automatiques passent entre leurs deux bornes sans en toucher une', () => {
    const bornes = q.paquet.sim.solides.filter(o => o.tag === 'zone-borne' && o.y === -170.8); expect(bornes).toHaveLength(18);
    const t = makeTraffic(14); let pres = 0, mini = 99;
    for (let k = 0; k < 60 * 120; k++) {
      stepTraffic(t, [], DT, [], true, true);
      for (const { st } of t) if (Math.abs(st.y + 170.8) < 3) for (const o of bornes) {
        const dx = o.x - st.x, dy = o.y - st.y, u = dx * Math.cos(st.h) + dy * Math.sin(st.h), v = dy * Math.cos(st.h) - dx * Math.sin(st.h);
        if (Math.abs(u) < 2.25) { pres++; mini = Math.min(mini, Math.abs(v) - o.r - 0.95); }
      }
    }
    expect(pres).toBeGreaterThan(100); expect(mini).toBeGreaterThan(0.05);
  });
});

// ---- la vie ----
describe('T788 : ceux du pont', () => {
  it('les promeneurs du lieu marchent dans l\'aire, hors des solides', () => {
    const boites = q.paquet.sim.aire, dehors = [];
    for (const p of gens) if (p.kind === 1) for (let s = 0; s <= p.len; s += 0.25) {
      const x = p.x + p.ux * s, y = p.y + p.uy * s;
      if (!dansZone(x, y, 0, boites) || STATICS.some(o => staticGap(o, x, y) < 0.25)) { dehors.push([+x.toFixed(1), +y.toFixed(1)]); break; }
    }
    expect(gens.filter(p => p.kind === 1).length).toBeGreaterThan(10);
    expect(dehors).toEqual([]);
  });

  it('marcher dans le flanc d\'une voiture en plein demi-tour : on bute dessus, sans la traverser', () => {
    const voie = voieTournee(LANES[0], 0);
    let i = 0; while (!(LANES[0].saut[i] && LANES[0].y[i] < -250)) i++;
    const milieu = (i + 0.5) * LANES[0].L / LANES[0].n;
    let touches = 0, mini = 99;
    for (const d of [-8, -4, 0, 4, 8]) for (const cote of [-1, 1]) {
      const t = makeTraffic(14).slice(0, 1), c = t[0]; c.s = milieu - 30;
      stepTraffic(t, [], DT, [], true, true);
      while (c.s < milieu + d - 6) stepTraffic(t, [], DT, [], true, true);
      let w = null;
      for (let k = 0; k < 60 * 12; k++) {
        stepTraffic(t, [], DT, w ? [w] : [], true, true);
        const st = c.st;
        if (!w) { if (!dansTour(0, c.s % voie.L)) continue; w = makeWalker(st.x - Math.sin(st.h) * cote * 3, st.y + Math.cos(st.h) * cote * 3, 0); }
        const dx = st.x - w.x, dy = st.y - w.y, n = Math.hypot(dx, dy) || 1;
        stepWalker(w, dx / n, dy / n, DEFAULT_WALKER, [st], DT);
        const jeu = Math.min(...cercles(st).map(p => Math.hypot(w.x - p[0], w.y - p[1]))) - rayonV(st) - WALKER_R;
        mini = Math.min(mini, jeu); if (jeu < 0.05) touches++;
        expect(dansAire(w.x, w.y)).toBe(true);
      }
    }
    expect(touches).toBeGreaterThan(100); expect(mini).toBeGreaterThan(-0.06);
  });

  it('rechargé au milieu du pont : la place retenue attend le lieu, puis le rend', () => {
    const l = { x: 8, y: -260, h: 1 };
    expect(zoneAbsente(l)).toBe(false);
    const r = placeLibre(l, []); expect(r && Math.hypot(r.x - l.x, r.y - l.y)).toBeLessThan(2);
    fermer();
    try { expect(zoneAbsente(l)).toBe(true); expect(placeLibre(l, [])).toBeNull(); } finally { ouvrir(); }
  });
});
