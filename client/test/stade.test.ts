// Stade de biathlon des Tuileries enneigées (shared/stade.ts) : relief, tracés, épreuves, adversaires ; sans rendu.
import { describe, expect, it } from 'vitest';
import { arbreGene, ADVERSAIRES, AIRE_STADE, ANNEAU, aspiration, avancer, BUTTES, chemin, coureur, DEMI, ecart, EPREUVES, finirTir, frotte, grille, hauteur, mettreEnPiste, pente, poserRival, pression, projeter, relief, rival, S_TIR, SOL, stepRival, sur, tapis, TIR, TRACES, voler, type Coureur, type Epreuve, type Rival, type Saut } from '@shared/stade';
import { STAND } from '@shared/noel';
import { poserRelief } from '@shared/world';
import { OSM_TREES } from '@shared/map-data';
import * as THREE from 'three';
import { banc } from './banc-pose';
import { flottement } from '@shared/biathlon';

const DT = 1 / 60, hasard = (g: number) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
const dedans = (x: number, y: number, m = 0) => AIRE_STADE.some(([a, b, w, h]) => Math.abs(x - a) <= w - m && Math.abs(y - b) <= h - m);

describe('relief et tracés', () => {
  it('trois tracés différents, fermés, dans l’aire, sans virage impossible, à l’écart du couloir de tir et de l’anneau', () => {
    expect(TRACES.map(t => Math.round(t.L / 10) * 10)).toEqual([...new Set(TRACES.map(t => Math.round(t.L / 10) * 10))]);
    for (const t of TRACES) { expect(t.L).toBeGreaterThan(280); expect(t.L).toBeLessThan(520);
      for (let s = 0; s < t.L; s += 2) { const p = sur(t, s), q = sur(t, s + 2), k = Math.abs(Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h))) / 2;
        expect(dedans(p.x, p.y, 2), `${t.nom} ${p.x.toFixed(0)},${p.y.toFixed(0)}`).toBe(true); expect(k, `${t.nom} ${p.x.toFixed(0)},${p.y.toFixed(0)}`).toBeLessThan(0.2);
        expect(p.x > tapis(0) - 3 && p.x < tapis(7) + 3 && p.y > TIR.y0 - 2 && p.y < TIR.y1 + 4).toBe(false); expect(Math.hypot((p.x - 191) / 14.5, (p.y + 39.5) / 9.5)).toBeGreaterThan(1); } }
    expect(ANNEAU.L).toBeGreaterThan(45); expect(ANNEAU.L).toBeLessThan(62); expect(TIR.y1 - TIR.y0).toBe(STAND.y1 - STAND.y0);
  });
  it('des montées et des descentes sur chaque tracé, plat au stand, nul au bord de l’aire, continu', () => {
    for (const t of TRACES) { let haut = 0, bas = 9, m = 0, d = 0; for (let s = 0; s < t.L; s++) { const p = sur(t, s), z = hauteur(p.x, p.y), k = pente(p.x, p.y, p.h); haut = Math.max(haut, z); bas = Math.min(bas, z); m = Math.max(m, k); d = Math.min(d, k); }
      expect(haut - bas).toBeGreaterThan(t === TRACES[1] ? 3 : 4); expect(m).toBeGreaterThan(0.1); expect(d).toBeLessThan(-0.1); expect(m).toBeLessThan(0.45); }
    for (let x = 175; x < 208; x += 3) for (let y = -46; y < 20; y += 3) expect(hauteur(x, y)).toBe(SOL);
    for (const [x, y, r] of BUTTES) expect(dedans(x, y, Math.min(r, 14))).toBe(true);
    for (let x = 126; x < 262; x += 0.7) expect(Math.abs(hauteur(x + 0.1, x - 170) - hauteur(x, x - 170))).toBeLessThan(0.08);
  });
  it('projection : l’abscisse suit la piste, l’écart dit de quel côté ; couper par le milieu ne fait pas avancer', () => {
    const t = TRACES[0]; let s = 0; for (let q = 0; q < t.L * 1.5; q += 3) { const p = sur(t, q); s = projeter(t, p.x - Math.sin(p.h) * 2, p.y + Math.cos(p.h) * 2, s); expect(Math.abs(s - q)).toBeLessThan(1); expect(ecart.d).toBeCloseTo(2, 0); }
    expect(projeter(t, 150, 60, 100)).toBeLessThanOrEqual(114);
  });
});
describe('glisse en relief', () => {
  it('la montée freine, la descente lance, le schuss et l’aspiration font gagner, la poudreuse coûte', () => {
    expect(relief(8, 0.12, 0, 0, 0)).toBeLessThan(-0.5); expect(relief(8, -0.12, 0, 0, 0)).toBeGreaterThan(0.5); expect(relief(12, -0.12, 1, 0, 0)).toBeGreaterThan(relief(12, -0.12, 0, 0, 0) + 0.8);
    expect(relief(11, 0, 0, 1, 0)).toBeGreaterThan(1); expect(relief(9, 0, 0, 0, 1)).toBeLessThan(-4); expect(relief(9, 0, 0, 0, 0)).toBeCloseTo(0, 9); expect(frotte(0)).toBeCloseTo(0.4, 9);
    expect(aspiration(3, 0)).toBe(1); expect(aspiration(3, 2)).toBe(0); expect(aspiration(-1, 0)).toBe(0); expect(aspiration(12, 0)).toBe(0); expect(aspiration(7, 0)).toBeLessThan(aspiration(4, 0));
  });
  it('les bosses font décoller à pleine vitesse, pas au pas ; on retombe toujours sur la neige', () => {
    const vol = (v: number) => { const q: Saut = { z: hauteur(262, -7.4), vz: 0, air: 0 }; let haut = 0, n = 0; for (let x = 262; x < 302; x += v * DT) { const z = hauteur(x, -7.4), d = (hauteur(x + v * DT, -7.4) - z) / DT; voler(q, z, d, DT); haut = Math.max(haut, q.z - z); if (q.air > 0) n++; expect(q.z).toBeGreaterThanOrEqual(z - 1e-9); } return { haut, n }; };
    expect(vol(4).haut).toBeLessThan(0.05); expect(vol(13).haut).toBeGreaterThan(0.15); expect(vol(13).haut).toBeLessThan(1.6);
  });
});
/** Un coureur d'essai qui suit la piste à vitesse constante et manque ce qu'on lui dit. */
function courir(e: Epreuve, v: number, manque: number): Coureur {
  const c = coureur(); mettreEnPiste(c, 0); let n = 0;
  while (c.ph !== 'fini' && n++ < 60 * 900) { c.t += DT; if (c.ph === 'tir') { c.t += 15; finirTir(c, e, manque); } else avancer(c, e, (c.ph === 'anneau' ? c.a : c.s) + v * DT); } return c;
}
describe('épreuves', () => {
  it('sprint, individuelle, mass start : tours, tirs et pénalités de chacune', () => {
    for (const e of EPREUVES) { const c = courir(e, 9, 0), f = courir(e, 9, 1); expect(c.ph).toBe('fini'); expect(c.tirs).toBe(e.tirs.length); expect(c.passages.length).toBe(e.tours); expect(c.total).toBeGreaterThan(100); expect(c.total).toBeLessThan(330);
      const cout = f.total - c.total; if (e.faute) expect(cout).toBeCloseTo(e.faute * e.tirs.length, 0); else { expect(cout / e.tirs.length).toBeGreaterThan(3); expect(cout / e.tirs.length).toBeLessThan(8); } expect(f.fautes).toBe(e.tirs.length); }
    expect(new Set(EPREUVES.map(e => e.trace)).size).toBe(3); expect(EPREUVES[2].coureurs).toBe(8); expect(EPREUVES[2].tirs).toEqual([1, 1, 2, 2]);
  });
  it('le tir s’ouvre après un tour, pas au départ ; le classement avance avec la piste', () => {
    const e = EPREUVES[0], c = coureur(); mettreEnPiste(c, 2); expect(c.s).toBe(-2); expect(avancer(c, e, S_TIR + 1)).toBe(''); const a = chemin(c, e); let ev = ''; for (let s = S_TIR + 1; !ev; s += 0.2) ev = avancer(c, e, s); expect(ev).toBe('tour'); expect(chemin(c, e)).toBeGreaterThan(a); ev = ''; for (let s = c.s; !ev; s += 0.2) ev = avancer(c, e, s); expect(ev).toBe('tir');
  });
});
/** Une mass start entière entre adversaires ; `n` : ma place tenue par personne. */
function massStart(g: number) {
  const e = EPREUVES[2], R: Rival[] = ADVERSAIRES.map((_, i) => rival(i)), T = hasard(g); R.forEach((r, k) => { const q = grille(k < 1 ? k : k + 1); mettreEnPiste(r, q.recul); r.d = q.d; poserRival(r, e); });
  const V = R.map(r => ({ ph: r.ph, m: 0, d: 0, v: 0 })); let n = 0, saut = 0, contact = 0, aspire = 0, tirs = 0, meneurs = new Set<number>(), vmax = 0, dehors = 0; const vus = new Set<string>();
  while (R.some(r => r.ph !== 'fini') && n++ < 60 * 600) {
    R.forEach((r, k) => { V[k].ph = r.ph; V[k].m = chemin(r, e); V[k].d = r.d; V[k].v = r.v; });
    let tete = 0; R.forEach((r, k) => { const x = r.x, y = r.y; if (V[k].m > V[tete].m) tete = k; const ev = stepRival(r, e, V, k, T, DT); if (ev === 'touche' || ev === 'loupe') tirs++; if (ev) vus.add(ev); saut = Math.max(saut, Math.hypot(r.x - x, r.y - y)); if (r.aspi > 0.3) aspire++; vmax = Math.max(vmax, r.v); if (!dedans(r.x, r.y)) dehors++; }); meneurs.add(tete);
    for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) if (R[i].ph === 'ski' && R[j].ph === 'ski' && Math.hypot(R[i].x - R[j].x, R[i].y - R[j].y) < 0.45) contact++;
  }
  return { R, n, saut, contact, aspire, tirs, meneurs: meneurs.size, vmax, vus, dehors };
}
describe('mass start', () => {
  it('sept adversaires finissent, vingt balles chacun, sans téléportation, avec de l’aspiration et des changements de tête', () => {
    const gagnants = new Set<string>();
    for (const g of [7, 99, 1234, 777, 31]) { const m = massStart(g), T = m.R.map(r => r.total).sort((a, b) => a - b); gagnants.add(m.R.find(r => r.total === T[0])!.p.nom);
      expect(m.R.every(r => r.ph === 'fini')).toBe(true); expect(m.tirs).toBe(140); expect(m.dehors).toBe(0); expect(m.saut).toBeLessThan(0.6); expect(m.aspire).toBeGreaterThan(200); expect(m.meneurs).toBeGreaterThan(1); expect(m.vmax).toBeLessThan(17); expect(m.contact / m.n).toBeLessThan(0.35);
      expect(T[0]).toBeGreaterThan(170); expect(T[0]).toBeLessThan(330); expect(T[6] - T[0]).toBeLessThan(75); if (g === 7) console.log(m.R.map(r => `${r.p.nom} ${r.total.toFixed(1)} (${r.fautes})`).join(', '), 'vmax', m.vmax.toFixed(1), 'contact', m.contact, 'saut', m.saut.toFixed(2)); }
    expect(gagnants.size).toBeGreaterThan(1);
  });
  it('pression : au dernier tir seulement, si quelqu’un est là, et de balle en balle ; moitié moins juste avant', () => {
    const e = EPREUVES[2], v = (m: number, ph = 'ski' as const) => ({ ph, m, d: 0, v: 0 }), duel = [v(1200), v(1210)], seul = [v(1200), v(1290)];
    expect(pression(e, 3, 5, duel, 0)).toBeCloseTo(0.6, 5); expect(pression(e, 3, 1, duel, 0)).toBeCloseTo(1, 5); expect(pression(e, 2, 1, duel, 0)).toBeCloseTo(0.5, 5);
    expect(pression(e, 1, 1, duel, 0)).toBe(0); expect(pression(e, 3, 1, seul, 0)).toBe(0); expect(pression(EPREUVES[0], 1, 1, duel, 0)).toBe(0);
    expect(pression(e, 3, 1, [v(1200), { ...v(1205), ph: 'fini' as const }], 0)).toBe(0);
  });
  it('la pression élargit le flottement de la carabine, debout comme couché', () => {
    for (const p of [1, 2] as const) { let calme = 0, duel = 0; for (let t = 0; t < 20; t += DT) { const a = flottement(t, 130, p), b = flottement(t, 130, p, [0, 0], 1); calme = Math.max(calme, Math.hypot(a[0], a[1])); duel = Math.max(duel, Math.hypot(b[0], b[1])); } expect(duel / calme).toBeGreaterThan(1.6); expect(duel / calme).toBeLessThan(2.5); }
  });
  it('même tirage, même course', () => { const a = massStart(5), b = massStart(5); expect(a.R.map(r => r.total)).toEqual(b.R.map(r => r.total)); });
  it('la grille : huit places distinctes derrière la ligne', () => { const s = new Set<string>(); for (let k = 0; k < 8; k++) { const q = grille(k); expect(q.recul).toBeGreaterThan(0); expect(Math.abs(q.d)).toBeLessThan(DEMI); s.add(q.recul + ',' + q.d); } expect(s.size).toBe(8); });
});

describe('en haut des buttes (Paul, 26 déc. : « le personnage devient un peu invisible »)', () => {
  it('le corps est dessiné comme en bas', async () => {
    const b = await banc(1), cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 500); b.P.look(0, 0, 0x808080);
    // ce qui part à l'écran : les corps proches et lointains (les ombres au sol restent même quand le corps n'y est pas)
    const corps = (x: number, y: number, t: number) => { const z = hauteur(x, y); cam.position.set(x - 4.7, z + 2.4, -y); cam.lookAt(x + 2, z + 1.5, -y); cam.updateMatrixWorld(); b.P.pose(0, { x, y, h: 0, phase: 0, speed: 0 }, t); b.P.commit(x, y, cam);
      let n = 0; b.S.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.visible && m.geometry.attributes.aBi) n += m.count; }); return n; };
    poserRelief(hauteur); try { const bas = corps(170, -10, 1); expect(bas).toBeGreaterThan(0); BUTTES.slice(0, 2).forEach(([x, y, , h], i) => { expect(hauteur(x, y)).toBeGreaterThan(h); expect(corps(x, y, 2 + i), `butte ${x}, ${y}`).toBe(bas); }); } finally { poserRelief(null); }
  });
  it('aucun arbre du jardin sur une piste, ni sa couronne devant la caméra d’une butte', () => {
    const gene = OSM_TREES.filter(([x, y]) => arbreGene(x, y)); expect(gene.length).toBeGreaterThan(0);
    for (const [x, y] of OSM_TREES) if (!arbreGene(x, y)) for (const t of TRACES) for (let s = 0; s < t.L; s++) { const p = sur(t, s); if (Math.hypot(p.x - x, p.y - y) < 3) throw new Error(`arbre en ${x}, ${y} sur ${t.nom}`); }
  });
});
