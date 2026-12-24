// T244 (B450) — la gomme d'une glissade ou d'un freinage appuyé, sans navigateur : rubans continus qui s'effacent, réserve fixe présente dès le
// chargement. Les lignes du nuanceur sont lancées, pas relues.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { groundAt, surfaceAt } from '@shared/world';
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { buildEffects, TRACE } = await import('../src/effects');

const DT = 1 / 60;
function banc() {
  const scene = new THREE.Scene(), fx = buildEffects(scene), m = scene.getObjectByName('t244-traces') as THREE.Mesh, g = m.geometry as THREE.InstancedBufferGeometry, D = () => (g.attributes.aA as THREE.InterleavedBufferAttribute).data.array;
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>' }; (m.material as THREE.Material).onBeforeCompile(sh as never, null as never);
  const seg = () => { const o = []; for (let i = 0; i < g.instanceCount; i++) o.push([...D().slice(i * 14, i * 14 + 14)]); return o; };
  /** Opacité et place d'un coin, par les lignes du nuanceur. */
  const coin = (s: number[], bout: number, bord: number) => { const [a, b] = [s.slice(0, 4), s.slice(4, 8)], P = bout ? b : a, op = s[10 + bout];
    const h = new Function('sol', 'return ' + /bord_x, ([^,]*),/.exec(sh.vertexShader.replace(/vec3 transformed = vec3\( [^,]*,/, 'bord_x,'))![1])({ x: s[8 + bout], y: op }) as number;
    const ligne = /vGomme = vec2\( ([\s\S]*), position\.z \);/.exec(sh.vertexShader)![1];
    const alpha = new Function('sol', 'aD', 'uT', 'uTete', 'clamp', 'return ' + ligne)({ y: op }, { x: s[12], y: s[13] }, sh.uniforms.uT.value, sh.uniforms.uTete.value, (x: number, l: number, u: number) => Math.min(u, Math.max(l, x))) as number;
    return { alpha, x: P[0] + P[2] * bord * TRACE.demi, y: -(P[1] + P[3] * bord * TRACE.demi), h }; };
  return { scene, fx, m, g, seg, coin };
}
/** Une voiture qui glisse sur un cercle ; `lat` : vitesse de travers. */
function roule(b: ReturnType<typeof banc>, t0: number, s: number, x0: number, y0: number, lat = 6, cle = 0, fin = false) { let t = t0, x = x0, y = y0, h = 1.2; const n = Math.round(s / DT);
  for (let i = 0; i < n; i++) { h += 0.8 * DT; const vx = 12 * Math.cos(h) - lat * Math.sin(h), vy = 12 * Math.sin(h) + lat * Math.cos(h); x += vx * DT; y += vy * DT; t += DT * 1000; b.fx.car(cle, { x, y, h, vx, vy, fin }, DT, t); b.fx.update(t); }
  return { t, x, y, h }; }

describe('T244, B450 : traces de gomme en jeu', () => {
  it('présentes dès le chargement, jamais dessinées tant que rien n\'a glissé, une seule passe', () => {
    const b = banc(); expect(b.m).toBeDefined(); expect(b.g.instanceCount).toBe(0); expect((b.m.material as THREE.Material).forceSinglePass).toBe(true); expect(Object.keys(b.g.attributes).length).toBeLessThanOrEqual(5);
    roule(b, 1000, 1.5, -40, -40, 0); expect(b.g.instanceCount).toBe(0);
  });
  it('rubans continus : chaque segment part des deux coins où finit le précédent, le début est en fondu', () => {
    const b = banc(); roule(b, 1000, 1.2, -40, -40); const s = b.seg(); expect(s.length).toBeGreaterThan(20); expect(surfaceAt(-40, -40)).toBe('road');
    for (const roue of [0, 1]) { const r = s.filter((_, i) => i % 2 === roue); expect(b.coin(r[0], 0, 1).alpha).toBe(0); expect(b.coin(r[3], 0, 1).alpha).toBeGreaterThan(0.25);
      for (let i = 1; i < r.length; i++) for (const bord of [-1, 1]) { const p = b.coin(r[i - 1], 1, bord), q = b.coin(r[i], 0, bord); expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1e-5); expect(Math.abs(p.alpha - q.alpha)).toBeLessThan(1e-3); } }
  });
  it('la trace finit en fondu quand la glissade cesse, et la suivante ne la rejoint pas', () => {
    const b = banc(), f = roule(b, 1000, 0.8, -40, -40), g = roule(b, f.t, 0.5, f.x, f.y, 0), s = b.seg(), n = s.length; expect(b.coin(s[n - 1], 1, 0).alpha).toBe(0); expect(b.coin(s[n - 1], 0, 0).alpha).toBeGreaterThan(0.2);
    roule(b, g.t, 0.5, g.x, g.y); expect(b.coin(b.seg()[n], 0, 0).alpha).toBe(0);
  });
  it('elle s\'efface avec l\'âge, sans saut, puis n\'est plus dessinée', () => {
    const b = banc(), f = roule(b, 1000, 0.8, -40, -40), s = b.seg()[10]; const a0 = b.coin(s, 0, 0).alpha; let avant = a0, dessinees = 0;
    for (let t = f.t; t < f.t + (TRACE.vie + 1) * 1000; t += 100) { b.fx.update(t); const a = b.coin(s, 0, 0).alpha; expect(a).toBeLessThanOrEqual(avant + 1e-9); expect(avant - a).toBeLessThan(0.02); avant = a; if (b.g.instanceCount) dessinees++;
      if (t < f.t + (TRACE.vie - TRACE.fondu - 1) * 1000) expect(a).toBeCloseTo(a0, 6); }
    expect(avant).toBe(0); expect(b.g.instanceCount).toBe(0); expect(dessinees).toBeGreaterThan(200);
  });
  it('réserve pleine : la plus vieille est déjà effacée quand sa place est reprise', () => {
    const b = banc(); let t = 1000, x = -40, y = -40, h = 0, reprises = 0;
    // 15 s de glissade d'un trait, sur un cercle : deux fois la réserve
    for (let i = 0; i < 900; i++) { const av = b.seg(), al = av.map(s => Math.max(b.coin(s, 0, 0).alpha, b.coin(s, 1, 0).alpha)); h += 0.8 * DT; const vx = 12 * Math.cos(h) - 6 * Math.sin(h), vy = 12 * Math.sin(h) + 6 * Math.cos(h); x += vx * DT; y += vy * DT; t += DT * 1000;
      b.fx.car(0, { x, y, h, vx, vy }, DT, t); b.fx.update(t); const ap = b.seg(); for (let q = 0; q < av.length; q++) if (ap[q][13] !== av[q][13]) { reprises++; expect(al[q]).toBeLessThan(0.02); } }
    expect(reprises).toBeGreaterThan(100); expect(b.g.instanceCount).toBe(TRACE.n);
  });
  it('sur les dalles : posée dessus et plus pâle ; une bordure coupe la trace', () => {
    const b = banc(); roule(b, 1000, 0.8, 60, -30); const s = b.seg(); expect(s.length).toBeGreaterThan(10);
    for (const q of s) { expect(q[8]).toBeCloseTo(groundAt(q[0], -q[1]), 5); expect(b.coin(q, 0, 0).h - groundAt(q[0], -q[1])).toBeCloseTo(0.03, 5); expect(Math.max(q[10], q[11])).toBeLessThanOrEqual(TRACE.dalles + 1e-6); expect(Math.abs(q[8] - q[9])).toBeLessThan(0.02); }
    // de la chaussée au trottoir est, de travers
    const c = banc(); let x = 20, t = 1000, marche = 0; for (; x < 60; x += 0.3) { t += DT * 1000; c.fx.car(0, { x, y: -30, h: 1.57, vx: 18, vy: 0 }, DT, t); c.fx.update(t); } const r = c.seg();
    for (const q of r) { expect(Math.abs(q[8] - q[9])).toBeLessThan(0.02); if (q[8] > 0.05) marche++; } expect(marche).toBeGreaterThan(0); expect(r.length - marche).toBeGreaterThan(0);
  });
  it('voiture replacée : aucun ruban tiré d\'un lieu à l\'autre ; moto : une seule trace', () => {
    const b = banc(), f = roule(b, 1000, 0.5, -40, -40); roule(b, f.t, 0.5, -20, 60); for (const q of b.seg()) expect(Math.hypot(q[0] - q[4], q[1] - q[5])).toBeLessThan(3.1);
    const m = banc(); roule(m, 1000, 0.8, -40, -40, 6, 0, true); const s = m.seg(); expect(s.length).toBeGreaterThan(8); for (let i = 1; i < s.length; i++) expect(Math.hypot(s[i][0] - s[i - 1][4], s[i][1] - s[i - 1][5])).toBeLessThan(1e-5);
  });
});
