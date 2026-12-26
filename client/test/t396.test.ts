// T396 — ce qui touche le sol : ombre qui part des chaussures, pneus posés, poussière en voile, objet ouvert d'un bloc devant le joueur.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BIAIS, ecartOmbre, JOUR, OMBRE_FOND, OUVERT, SH } from '../src/soleil';
import { alphaCaisse, CAISSE_FORCE, CAISSE_MARGE, TACHE } from '../src/contact';
import { buildFleet, CAR_MODELS } from '../src/cars';
import { buildF1 } from '../src/cars-f1';
import { DEVANT, emporte, etatDevant, objetDevant, objetsOuvrants, partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { caisseCamion } from '../src/decor/camion-caisse';
import { foot } from '../src/tuning';
import { TRUCK } from '@shared/camion';
import { STAGE } from '@shared/concert';
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const { buildEffects, LUMIERE_JOUR } = await import('../src/effects');
const { buildExplosions, VOILE } = await import('../src/explosion');
const CIEL = (await import('../src/decor/ciel.ts?raw')).default as string, RENDU = (await import('../src/jeu/rendu.ts?raw')).default as string;

describe('l\'ombre portée part des chaussures', () => {
  it('à moins de 7 cm du pied, contre plus de 25 cm avec les décalages d\'avant ; la lumière prend bien ces valeurs', () => {
    expect(ecartOmbre()).toBeLessThan(0.07); expect(ecartOmbre({ fond: -0.0015, normale: 0.03 })).toBeGreaterThan(0.25);
    // pas nuls : les barrières Vauban sont dans la carte et la reçoivent
    expect(BIAIS.fond).toBeLessThan(0); expect(BIAIS.normale).toBeGreaterThan(0);
    expect(CIEL).toContain('sun.shadow.bias = BIAIS.fond; sun.shadow.normalBias = BIAIS.normale;'); expect(CIEL).toContain('sc.near = 1; sc.far = 1 + OMBRE_FOND;'); expect(OMBRE_FOND).toBe(159);
  });
});

describe('les voitures sont posées', () => {
  const specs = [CAR_MODELS[0], CAR_MODELS[1], buildF1().spec];
  it('chaque pneu des trois voitures est dans une tache pleine ; ni essieu ni voie loin de la place peinte', () => {
    for (const s of specs) { const hl = (s.xF - s.xR) / 2 + CAISSE_MARGE, hw = Math.max(...s.hw.map(q => q[1])) + CAISSE_MARGE, cx = (s.xF + s.xR) / 2;
      const a = (x: number, y: number) => alphaCaisse((x - cx) / hl, y / hw);
      for (const ax of [s.axF, s.axR]) for (const sg of [-1, 1]) {
        expect(a(ax, sg * s.wz)).toBeGreaterThan(0.97);
        // au ras du flanc et derrière le pneu, là où l'œil le voit toucher ; un mètre plus loin sur le côté, rien
        expect(a(ax, sg * (s.wz + s.tw / 2))).toBeGreaterThan(0.85); expect(a(ax, sg * (s.wz + 1))).toBe(0); }
      // sous le porte-à-faux, entre pneu et pare-chocs : sombre ; à 40 cm de la caisse : plus rien
      expect(a((s.axR + s.xR) / 2, 0)).toBeGreaterThan(0.7); expect(a(s.xR - 0.45, 0)).toBeLessThan(0.02); }
  });
  it('la tache de caisse assombrit nettement plus que l\'ombre portée où elle se pose', () => { expect(CAISSE_FORCE).toBeGreaterThan(2); });
  const flotte = (modele: number) => { const scene = new THREE.Scene(), f = buildFleet(scene, [modele], [0xffffff]), cam = new THREE.PerspectiveCamera(55, 2, 0.3, 900), im = scene.getObjectByName('ombres-voitures') as THREE.InstancedMesh, tu = im.geometry.getAttribute('aTuile').array, m = new THREE.Matrix4();
    const voir = () => { f.set(0, 0, -30, 0); cam.position.set(-6, 3, 30); cam.lookAt(0, 0.8, 30); cam.updateMatrixWorld(true); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
      return Array.from({ length: im.count }, (_, k) => { im.getMatrixAt(k, m); const e = m.elements; return { t: tu[k], x: e[12], l: Math.hypot(e[0], e[2]) }; }).filter(q => q.t === TACHE.CAISSE || q.t === TACHE.PIEDS); };
    return { f, voir }; };
  it('la moto : une tache par pneu, dans son axe ; celle de la roue levée se referme', () => {
    const { f, voir } = flotte(3), pneus = () => voir().filter(q => q.l < 1.01);
    expect(voir().some(q => q.t === TACHE.CAISSE)).toBe(false); expect(pneus().map(q => Math.sign(q.x)).sort()).toEqual([-1, 1]);
    f.cabre(0, 0.5); const p = pneus(); expect(p.find(q => q.x > 0)!.l).toBe(0); expect(p.find(q => q.x < 0)!.l).toBeCloseTo(1, 5);
  });
  it('une voiture projetée en l\'air n\'assombrit plus le sol, et le retrouve en retombant', () => {
    const { f, voir } = flotte(0), l0 = voir()[0].l, saut = (z: number) => f.boum(0, { z, rx: 0, rz: 0, cx: 0, cz: 0, tonneau: false } as never, 0);
    saut(0.75); expect(voir()[0].l).toBeCloseTo(l0 / 2, 4); saut(2); expect(voir()).toEqual([]); saut(0); expect(voir()[0].l).toBeCloseTo(l0, 5);
  });
});

describe('la poussière d\'un choc est un voile', () => {
  it('plus large, plus basse et plus légère qu\'avant, pour moins de surface × opacité', () => {
    let g = 12345; const espion = vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647);
    const scene = new THREE.Scene(), fx = buildExplosions(scene), m = scene.getObjectByName('explosions') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, d = (m.geometry.attributes.aVie as THREE.InterleavedBufferAttribute).data.array;
    fx.contact(0, 0, 1e5, 2, 1, 0); espion.mockRestore();
    const [a, b] = VOILE.ouvre, G = (a * a + 4 * a * b / 3 + b * b / 2) * VOILE.plat; let aire = 0, couvre = 0, n = 0, large = 0;
    for (let o = 0; o < d.length; o += 4 * 13) if (d[o] > -1e5 && Math.abs(d[o + 10] - 1.4) < 1e-5) { const s = d[o + 8] ** 2 * d[o + 7] * G; aire += s; couvre += s * d[o + 11]; n++; large += d[o + 8] * (a + b); }
    // avant : 16 bouffées de 0,95 à 1,3 m, 1,3 à 1,8 s, force 0,6 à 0,8, ouverture 0,5 + 1,5 √âge en carré
    const avant = 16 * (1.125 ** 2 + 0.35 ** 2 / 12) * 1.55 * 2.375;
    expect(n).toBe(12); expect(aire).toBeLessThan(avant); expect(couvre).toBeLessThan(0.7 * avant * 0.7); expect(large / n).toBeGreaterThan(1.3 * 1.125 * 2); expect(VOILE.plat).toBeLessThan(0.6);
    // les deux lois du nuanceur
    expect(m.material.vertexShader).toContain(`aGenre.x > 1.35 ? ${a.toFixed(2)} + ${b.toFixed(2)} * sqrt( age )`); expect(m.material.vertexShader).toContain(`q.y *= ${VOILE.plat.toFixed(2)};`);
  });
  it('fumée des pneus : la teinte d\'avant de jour, la lumière de la scène ailleurs ; elle fond dans le sol', () => {
    const scene = new THREE.Scene(); buildEffects(scene); const mat = (scene.getObjectByName('t49-particules') as THREE.Mesh).material as THREE.ShaderMaterial, v = mat.vertexShader;
    const [, ks, kc, n] = /uSun \* ([\d.]+) \* nu \+ uSky \* ([\d.]+) \) \* ([\d.]+)/.exec(v)!.map(Number), lum = (hex: number, i: number) => { const c = new THREE.Color(hex); return (0.3 * c.r + 0.59 * c.g + 0.11 * c.b) * i; };
    expect((ks * lum(JOUR.soleil, JOUR.soleilI) + kc * lum(JOUR.ciel, JOUR.hemiI)) * n).toBeCloseTo(1, 3); expect(n).toBeCloseTo(1 / LUMIERE_JOUR, 3);
    expect(v).toContain('aCol.rgb * lum'); expect(mat.uniforms.uSun).toBeDefined(); expect(mat.fragmentShader).toContain('smoothstep( 0.0, 1.0, vUv.z )');
  });
});

describe('B623 — l\'objet ouvert devant le joueur part d\'un bloc', () => {
  const L = 1334, H = 594, camera = new THREE.PerspectiveCamera(60, L / H, 0.5, 1600), p = new THREE.Vector3();
  const image = (x: number, y: number, h: number, n = 40) => { camera.position.set(x - foot.camDist * Math.cos(h), foot.camHeight, -(y - foot.camDist * Math.sin(h))); camera.lookAt(x + 2 * Math.cos(h), 1.5, -(y + 2 * Math.sin(h))); camera.updateMatrixWorld();
    viserSujet(x, 0, -y, 0.3, 0.3); for (let i = 0; i < n; i++) regarderDevant(camera, 1 / 60, L, H); return etatDevant(); };
  /** Part rejetée d'un point du monde (simulation), au pixel et à la profondeur où il se dessine. */
  const part = (x: number, y: number, z: number) => { p.set(x, z, -y).applyMatrix4(camera.matrixWorldInverse); const d = -p.z; p.applyMatrix4(camera.projectionMatrix); return partDevant((p.x + 1) / 2 * L, (p.y + 1) / 2 * H, d); };
  const loin = () => image(0, -30, 0);
  const camion = objetsOuvrants()[0];
  it('la boîte du camion couvre toute sa caisse, auvent, rétroviseurs et enseigne compris', () => {
    const c = caisseCamion().geo; c.computeBoundingBox(); const b = c.boundingBox!;
    expect(b.min.x).toBeGreaterThan(camion.x - camion.hw); expect(b.max.x).toBeLessThan(camion.x + camion.hw);
    expect(-b.max.z).toBeGreaterThan(camion.y - camion.hh); expect(-b.min.z).toBeLessThan(camion.y + camion.hh); expect(b.max.y).toBeLessThan(camion.z);
  });
  it('au comptoir, dos au camion : tout le camion et son ombre posée partent, même derrière le dos du joueur ; pas le décor autour', () => {
    loin(); const e = image(50.2, -39.5, Math.PI); expect(e.envahi).toBe(true); expect(e.objet).toBe(camion); expect(e.large).toBe(1);
    for (const [x, y, z] of [[51.5, -40, 1.5], [50.3, -40.8, 2.6], [51.2, -42.9, 1.8], [50.45, -38, 0.02]]) expect(part(x, y, z), `${x} ${y} ${z}`).toBe(1);
    // derrière le dos du joueur, hors de la boîte : gardé. Le cas témoin : l'ancienne règle, qui coupe à la profondeur, gardait l'auvent.
    expect(part(47, -40, 1)).toBe(0); p.set(50.3, 2.6, 40.8).applyMatrix4(camera.matrixWorldInverse); const dos = foot.camDist; expect(-p.z).toBeGreaterThan(dos * 0.75);
  });
  it('le vendeur part et revient avec lui, pas la file ; l\'ombre cuite aussi, en fondu', () => {
    loin(); expect(emporte(52.5, -39, TRUCK.floor)).toBe(false); expect(OUVERT.ombre.value.z).toBe(0);
    image(50.2, -39.5, Math.PI, 5); expect(OUVERT.ombre.value.z).toBeGreaterThan(0); expect(OUVERT.ombre.value.z).toBeLessThan(1);
    image(50.2, -39.5, Math.PI); expect(emporte(52.5, -39, TRUCK.floor)).toBe(true); expect(emporte(50.4, -39, 0)).toBe(false); expect(OUVERT.ombre.value.z).toBe(1);
    // l'ombre va de la boîte à son image, à l'opposé du soleil
    expect(OUVERT.ombre.value.x * camion.hw).toBeCloseTo(SH.dx * SH.k * camion.z, 5); expect(OUVERT.ombre.value.y * camion.hh).toBeCloseTo(-SH.dy * SH.k * camion.z, 5);
    expect(RENDU).toContain('emporte(p.st.x, p.st.y, truckFloor(p.st.x, p.st.y))');
    loin(); expect(emporte(52.5, -39, TRUCK.floor)).toBe(false); expect(OUVERT.ombre.value.z).toBe(0); expect(etatDevant().objet).toBe(null);
  });
  it('passer d\'un objet à l\'autre sans refermer ; monté sur la scène, elle ne s\'ouvre pas sous les pieds', () => {
    image(50.2, -39.5, Math.PI); const e = image(STAGE.x, STAGE.y + STAGE.hh + 0.6, Math.PI / 2); expect(e.objet).toBe(objetsOuvrants()[1]);
    expect(objetDevant({ x: STAGE.x, y: STAGE.y - 4, z: 3 }, { x: STAGE.x, y: STAGE.y, z: 1.2 })).toBe(null);
    image(STAGE.x, STAGE.y, Math.PI / 2, 1); expect(etatDevant().objet).toBe(null);
  });
  it('autour du seuil, à 20 cm près, pas de clignotement', () => {
    let bascules = 0, avant = false; loin();
    for (let i = 0; i <= 60; i++) { const e = image(50.2 - i * 0.02, -39.5, Math.PI, 1); if (e.envahi !== avant) { bascules++; avant = e.envahi; } }
    for (let i = 60; i >= 0; i--) { const e = image(50.2 - i * 0.02, -39.5, Math.PI, 1); if (e.envahi !== avant) { bascules++; avant = e.envahi; } }
    expect(bascules).toBeLessThanOrEqual(3); expect(DEVANT.envahi[0]).toBeGreaterThan(DEVANT.envahi[1]);
  });
});
