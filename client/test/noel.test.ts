// Monde de Noël : la glisse, les patineurs, le traîneau, la patinoire et le tir (shared/glisse.ts, noel.ts, biathlon.ts).
import { describe, expect, it } from 'vitest';
import { avancerGlisse, cap, elan, foulee, GLISSES, PATINS, SKIS, stepFoulee, taper, type Equip } from '@shared/glisse';
import { ARRET, ATTELAGE, CANNES, cerclesNoel, CHALETS, depart, depuisArret, ENTREES, HALTE, LANTERNES, occupe, PATINOIRE, patineur, RENNES, SAPIN, surGlace, traineau, TRAINEAU_T } from '@shared/noel';
import { AVANCE, chercher, epaule, feu, flottement, manquees, PLAQUE_R, plaqueSous, pouls, RECHARGE, REPOS, tir, versPlaque, viser } from '@shared/biathlon';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { CABINES, devantPorte, GIVREE, presPorte, SECRETE } from '@shared/passage';
import { groundAt, poserGlace, SLAB_H, STATICS } from '@shared/world';

const DT = 1 / 60, gl = (e: Equip) => GLISSES[e as 1 | 2];
describe('glisse', () => {
  for (const e of [PATINS, SKIS] as Equip[]) it(`${e === 1 ? 'patins' : 'skis'} : élan, glisse lâchée, virage, freinage`, () => {
    const s = makeWalker(0, 0, 0), { vmax, g } = gl(e); for (let i = 0; i < 360; i++) avancerGlisse(s, 1, 0, vmax, g, DT);
    expect(s.vx).toBeGreaterThan(e === PATINS ? 8 : 4); expect(s.vx).toBeLessThanOrEqual(vmax);
    const x0 = s.x, v0 = s.vx; for (let i = 0; i < 60; i++) avancerGlisse(s, 0, 0, vmax, g, DT);
    expect(s.x - x0).toBeGreaterThan(v0 * 0.85); expect(s.vx).toBeLessThan(v0);                   // elle continue sur son élan
    const v1 = Math.hypot(s.vx, s.vy); for (let i = 0; i < 90; i++) avancerGlisse(s, 0, 1, vmax, g, DT);
    expect(Math.abs(cap(s.h - Math.PI / 2))).toBeLessThan(0.05); expect(Math.hypot(s.vx, s.vy)).toBeGreaterThan(v1 * 0.75); expect(Math.abs(s.vx)).toBeLessThan(0.8);
    let f = 0, n = 0; while (Math.hypot(s.vx, s.vy) > 1.2 && n++ < 200) f = Math.max(f, avancerGlisse(s, 0, -1, vmax, g, DT)); expect(n).toBeLessThan(85); expect(f).toBeGreaterThan(e === PATINS ? 0.9 : 0.7);
  });
  it('à skis, pousser au rythme va bien plus vite que marteler ou que le joystick seul', () => {
    const { vmax, g } = gl(SKIS), va = (mode: 'rythme' | 'martele' | 'rien') => { const s = makeWalker(0, 0, 0), f = foulee(); let d = 0; for (let i = 0; i < 60 * 30; i++) { stepFoulee(f, 1, DT); if (mode === 'rythme' ? f.s >= 0.8 && !f.suivante : mode === 'martele' && i % 9 === 0) { const q = taper(f); s.vx += elan(f, q, s.vx); } const x = s.x; avancerGlisse(s, 1, 0, vmax, g, DT); if (i > 600) d += s.x - x; } return d / 20; };
    const [r, m, n] = [va('rythme'), va('martele'), va('rien')]; expect(r).toBeGreaterThan(9); expect(r).toBeLessThan(13); expect(m).toBeLessThan(r * 0.75); expect(n).toBeLessThan(6); expect(m).toBeGreaterThan(n); });
  it('chaque tape change de jambe ; une tape de trop ne donne rien', () => { const f = foulee(); expect(taper(f)).toBe(1); const c = f.cote; expect(taper(f)).toBeLessThan(0.2); expect(taper(f)).toBe(0); for (let i = 0; i < 45; i++) stepFoulee(f, 0, DT); expect(f.cote).not.toBe(c); for (let i = 0; i < 90; i++) stepFoulee(f, 0, DT); expect(f.s).toBe(1); expect(f.force).toBe(0); });
  it('sans pousser, elle ne prend jamais de vitesse', () => { const { vmax, g } = gl(1); for (let k = 0; k < 24; k++) { const s = makeWalker(0, 0, 0); s.vx = 7 * Math.cos(k / 4); s.vy = 7 * Math.sin(k / 4); for (let i = 0; i < 60; i++) { const v = Math.hypot(s.vx, s.vy); avancerGlisse(s, 0, 0, vmax, g, DT); expect(Math.hypot(s.vx, s.vy)).toBeLessThanOrEqual(v + 1e-9); } } });
  it('un mur arrête un patineur lancé', () => { const m = STATICS.find(s => s.kind === 'circle' && s.r > 1 && Math.abs(s.x) < 60)! as { x: number; y: number; r: number }; const s = makeWalker(m.x - m.r - 6, m.y, 0), { vmax, g } = gl(1); s.vx = vmax; for (let i = 0; i < 120; i++) { stepWalker(s, 1, 0, { speed: vmax, accel: 0, glisse: g }, [], DT); expect(Math.hypot(s.x - m.x, s.y - m.y)).toBeGreaterThan(m.r + WALKER_R - 0.02); } });
});
const libre = (x: number, y: number, r: number, l: { x: number; y: number; r: number }[] = []) => STATICS.every(s => s.kind === 'circle' ? Math.hypot(s.x - x, s.y - y) > s.r + r : Math.abs(s.x - x) > s.hw + r || Math.abs(s.y - y) > s.hh + r) && l.every(c => Math.hypot(c.x - x, c.y - y) > c.r + r);
describe('la place de Noël', () => {
  it('sapin, chalets et bonshommes posés sur du libre', () => { for (const c of cerclesNoel()) expect([c.x, c.y, libre(c.x, c.y, c.r)]).toEqual([c.x, c.y, true]); expect(CHALETS.length).toBe(5); });
  it('la glace : seuls l’obélisque et des réverbères la percent, et elle est de niveau partout', () => {
    for (const c of STATICS) if (surGlace(c.x, c.y, -0.5)) expect([c.x, c.y, c.kind === 'circle' && c.r < 0.6 || Math.hypot(c.x, c.y) < 6]).toEqual([c.x, c.y, true]);
    const pts: [number, number][] = []; for (let x = -21; x <= 21; x += 1.5) for (let y = -31; y <= 31; y += 1.5) if (surGlace(x, y) && Math.max(Math.abs(x), Math.abs(y)) > 6.5) pts.push([x, y]);
    const avant = pts.map(([x, y]) => groundAt(x, y)); expect(new Set(avant).size).toBeGreaterThan(1); poserGlace(surGlace); expect(pts.every(([x, y]) => groundAt(x, y) === SLAB_H)).toBe(true); poserGlace(null); expect(pts.map(([x, y]) => groundAt(x, y))).toEqual(avant); });
  it('on y entre : cinq passages de 2 m entre les cannes, et le chemin des lanternes est dégagé', () => {
    const C = cerclesNoel(); expect(CANNES.length).toBe(16); expect(ENTREES.length).toBe(5);
    for (const a of ENTREES) for (let d = -2; d <= 2.5; d += 0.5) { const x = Math.cos(a) * (PATINOIRE.rx + d), y = Math.sin(a) * (PATINOIRE.ry + d); expect([a, d, libre(x, y, 1, C)]).toEqual([a, d, true]); }
    for (let i = 0; i < LANTERNES.length - 2; i += 2) for (let k = 0; k < 1; k += 0.2) { const m = (q: number, z: 0 | 1) => (LANTERNES[q][z] + LANTERNES[q + 1][z]) / 2, x = m(i, 0) + (m(i + 2, 0) - m(i, 0)) * k, y = m(i, 1) + (m(i + 2, 1) - m(i, 1)) * k; expect([x, y, libre(x, y, 0.8, C)]).toEqual([x, y, true]); } });
  it('la piste du traîneau est vide', () => { const C = cerclesNoel(); for (let y = -8; y <= 4; y += 0.5) for (const x of [-1.2, 0, 1.2, 2.6]) expect([x, y, libre(HALTE.x + x, y, 0.5, C)]).toEqual([x, y, true]); expect(occupe(HALTE.x, HALTE.y)).toBe(true); });
  it('deux cabines, deux portes bien séparées', () => { const a = devantPorte(CABINES[GIVREE], 0.66); expect(presPorte(a.x, a.y, GIVREE)).toBe(true); expect(presPorte(a.x, a.y, SECRETE)).toBe(false); });
  it('les patineurs avancent, restent sur la glace et tournent', () => {
    const C = cerclesNoel(); for (let i = 0; i < 36; i++) { const a = depart(i), s = makeWalker(a.x, a.y, a.h); expect([i, libre(s.x, s.y, 0.3, C)]).toEqual([i, true]); let d = 0, tour = 0, coince = 0; for (let k = 0; k < 60 * 40; k++) { const p = patineur(i, k * DT, s), dx = p.x - s.x, dy = p.y - s.y, l = Math.hypot(dx, dy) || 1, x = s.x, y = s.y, m = p.v > 0 ? 1 : 0;
      stepWalker(s, dx / l * m, dy / l * m, { speed: Math.max(1, p.v), accel: 7, glisse: GLISSES[1].g }, [], DT); s.h += p.vrille * DT; tour += p.vrille * DT; const v = Math.hypot(s.x - x, s.y - y); d += v; if (m && v < 0.2 * DT) coince++; }
      expect([i, d > 20, Math.abs(s.x) < 70 && Math.abs(s.y) < 60, coince < 600]).toEqual([i, true, true, true]); if (i === 7) expect(tour).toBeGreaterThan(60); } });
  it('le traîneau vole en boucle au-dessus de tout, puis se pose à sa halte, sans à-coup', () => {
    const a = traineau(0), b = traineau(TRAINEAU_T); expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-6); let bas = 99, pose = 0, v0 = -1;
    for (let t = 0; t < TRAINEAU_T; t += 0.1) { const p = traineau(t), q = traineau(t + 0.1), v = Math.hypot(q.x - p.x, q.y - p.y) / 0.1, u = depuisArret(t); expect(v).toBeLessThan(16); expect(p.z).toBeGreaterThan(-0.01); if (v0 >= 0) expect([t, Math.abs(v - v0) < 0.8]).toEqual([t, true]); v0 = v;
      if (u < ARRET - 0.1) { pose++; expect(Math.hypot(p.x - HALTE.x, p.y - HALTE.y, p.z, p.allure)).toBeLessThan(1e-9); } else if (u > ARRET + 7 && u < TRAINEAU_T - 7) { bas = Math.min(bas, p.z); expect(v).toBeGreaterThan(5); }
      if (Math.hypot(p.x - SAPIN.x, p.y - SAPIN.y) < 5) expect(p.z).toBeGreaterThan(SAPIN.z + 2); if (surGlace(p.x, p.y)) expect(p.z).toBeGreaterThan(5.5);
      for (let r = 1; r <= RENNES / 2; r++) { const n = traineau(t, 1.6 + r * ATTELAGE); expect(Math.abs(Math.hypot(n.x - p.x, n.y - p.y) - 1.6 - r * ATTELAGE)).toBeLessThan(1.3); } }
    expect(pose).toBeGreaterThan(170); expect(bas).toBeGreaterThan(5.5); expect(bas).toBeLessThan(12);
  });
});
describe('tir du biathlon', () => {
  const vise = (p: 1 | 2, b: number, ecart = 0) => { const w = tir(); epaule(w, p); for (let k = 0; k < 5; k++) { while (w.cd > 0) viser(w, 0, 0, DT); viser(w, 0, 0, 0.5); const [a, e] = versPlaque(k, p), f = flottement(w.t, b, p); w.az = a - f[0] + ecart; w.el = e - f[1]; w.recul = 0; expect(feu(w, b)).toBe(ecart ? -1 : k); expect(feu(w, b)).toBe(-2); } return w; };
  it('bien visées, les cinq plaques tombent ; à côté, aucune', () => { for (const p of [1, 2] as const) { expect(manquees(vise(p, 90))).toBe(0); expect(manquees(vise(p, 90, PLAQUE_R[p] * 1.2 / 32))).toBe(5); } });
  it('essoufflé, la carabine bouge bien plus que reposé ; couché moins que debout', () => { const amp = (b: number, p: 1 | 2) => { let m = 0; for (let t = 0; t < 30; t += 0.02) m = Math.max(m, Math.hypot(...flottement(t, b, p))); return m * 32; };
    expect(amp(178, 2)).toBeGreaterThan(2 * amp(95, 2)); expect(amp(178, 1)).toBeLessThan(amp(178, 2)); expect(amp(95, 1)).toBeLessThan(PLAQUE_R[1]); expect(amp(178, 2)).toBeGreaterThan(PLAQUE_R[2]); expect(amp(178, 2)).toBeLessThan(0.6); });
  it('couché, viser est bien plus facile que debout : amené près d\'une plaque et lâché, à tout pouls, presque chaque balle touche', () => {
    const part = (p: 1 | 2, b: number) => { let ok = 0; for (let i = 0; i < 60; i++) { const w = tir(); epaule(w, p); w.t = i * 0.37; const k = i % 5, [a, e] = versPlaque(k, p), r = i * 2.4; w.az = a + Math.cos(r) * 0.18 / 32; w.el = e + Math.sin(r) * 0.18 / 32; for (let n = 0; n < 60; n++) viser(w, 0, 0, DT); if (feu(w, b) === k) ok++; } return ok / 60; };
    expect(part(1, 95)).toBe(1); expect(part(1, 150)).toBeGreaterThan(0.95); expect(part(1, 178)).toBeGreaterThan(0.8); expect(part(2, 150)).toBeLessThan(0.6); });
  it('la visée part en dehors des plaques, d\'un côté ou de l\'autre, et rien ne l\'y attire', () => {
    for (const p of [1, 2] as const) for (const c of [-1, 1] as const) {
      const w = tir(); epaule(w, p, c); const bout = versPlaque(c < 0 ? 0 : 4, p)[0]; expect((w.az - bout) * c * 32).toBeGreaterThan(0.25); expect(chercher(w)).toBe(-c);
      const x = w.az; for (let i = 0; i < 120; i++) viser(w, 0, 0, DT); expect(w.az).toBe(x); expect(plaqueSous(w, w.az, w.el, PLAQUE_R[p])).toBe(-1);
      w.el = versPlaque(2, p)[1]; let n = 0; while (plaqueSous(w, w.az, w.el, 0.225) !== (c < 0 ? 0 : 4) && n++ < 300) viser(w, -c * 0.02 * DT, 0, DT); expect(n).toBeLessThan(90); expect(chercher(w)).toBe(0);
    } });
  it('couché, le pouce emmène la carabine d\'une plaque à la suivante ; une plaque tombée ne la retient plus', () => {
    const w = tir(); epaule(w, 1); w.az = versPlaque(1, 1)[0]; w.el = versPlaque(1, 1)[1]; let n = 0; while (plaqueSous(w, w.az, w.el, 0.05) !== 2 && n++ < 300) viser(w, 0.02 * DT, 0, DT); expect(n).toBeLessThan(80);
    w.touche[2] = true; const x = w.az; for (let i = 0; i < 30; i++) viser(w, 0, 0, DT); expect(w.az).toBe(x); });
  it('la gâchette se reprend vite : cinq balles en moins de deux secondes, recul fini avant la suivante', () => {
    const w = tir(); epaule(w, 2); let t = 0; while (w.balles) { if (feu(w, 90) !== -2) { expect(w.recul).toBe(1); } viser(w, 0, 0, DT); t += DT; if (w.cd === 0) expect(w.recul).toBe(0); } expect(t).toBeLessThan(2); expect(AVANCE).toBeLessThan(RECHARGE); });
  it('la petite cible du couché est nettement plus petite que celle du debout', () => { expect(PLAQUE_R[1] / PLAQUE_R[2]).toBeLessThan(0.6); });
  it('le pouls monte à l\'effort et redescend au repos', () => { let b = REPOS; for (let i = 0; i < 60 * 30; i++) b = pouls(b, 1, DT); expect(b).toBeGreaterThan(170); for (let i = 0; i < 60 * 12; i++) b = pouls(b, 0, DT); expect(b).toBeLessThan(115); });
});
