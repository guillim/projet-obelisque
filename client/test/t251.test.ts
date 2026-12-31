// T251 — ce qui se dresse entre la caméra et le joueur s'efface (decor/efface.ts) ; la fumée des explosions et des épaves
// (explosion.ts) : moins de bouffées, plus grandes, sans dépasser la surface transparente d'avant, plafonnée quand plusieurs
// épaves brûlent, jamais dessinée sous le dessus de la voiture d'où elle sort.
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_CAM, foot } from '../src/tuning';
// canevas factice : rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }), createElementNS: () => ({ style: {}, getContext: ctx2d, addEventListener() {}, removeEventListener() {} }) };
const { EFFACE, EFFACE_FRAG, EFFACE_VERT, effacable, partEffacee } = await import('../src/decor/efface');
const { vcFlat } = await import('../src/decor/outils');
const { vcMetal } = await import('../src/ornements');
const { Decor } = await import('../src/decor/contexte');
const { EFFACE_FUT, reverberes } = await import('../src/decor/reverberes');
const { LUM } = await import('../src/personnages/materiaux');
const { groundSmooth } = await import('@shared/world');

// Caméra du jeu à pied : celle de src/tuning.ts ; le joueur à l'origine, la caméra vers les z positifs
const CAM = { x: 0, y: foot.camHeight, z: foot.camDist }, MOI = { x: 0, y: 0, z: 0 }, CORPS: [number, number] = [0.3, 0.3], [R, H] = EFFACE_FUT.reverbere;
const fut = (x: number, z: number) => partEffacee(CAM, MOI, CORPS, { x, z }, R, H);

describe('T251 — un fût entre la caméra et le joueur', () => {
  it('s\'efface en entier dans l\'axe, à mi-chemin comme contre la caméra', () => {
    expect(fut(0, 3)).toBe(1); expect(fut(0, 5)).toBe(1); expect(fut(0.2, 1.6)).toBe(1);
    // contre la caméra, la barre sombre s'efface même à côté de la ligne de visée
    expect(fut(0.6, 4.5)).toBe(1);
  });
  it('reste entier à côté du joueur, derrière lui, loin de l\'axe, et contre lui', () => {
    expect(fut(0.6, 0)).toBe(0); expect(fut(0, -2)).toBe(0); expect(fut(-0.7, 0.2)).toBe(0);
    // T256 : le cône est plus large devant la caméra (un fût à 0,9 m de l'axe restait une barre pleine à 30 px du joueur)
    expect(fut(2.3, 3)).toBe(0); expect(fut(2.3, 4.5)).toBe(0);
    // le joueur collé au fût (0,5 m devant lui) : le fût reste
    expect(fut(0, 0.5)).toBeLessThan(0.1);
  });
  it('revient et s\'en va sans saut : par pas de 2 cm, de côté et en profondeur', () => {
    let pire = 0;
    for (const z of [1, 1.5, 3, 4.5, 5.5]) for (let x = -2.5; x < 2.5; x += 0.02) pire = Math.max(pire, Math.abs(fut(x + 0.02, z) - fut(x, z)));
    for (const x of [0, 0.3, 0.6]) for (let z = -1; z < 7; z += 0.02) pire = Math.max(pire, Math.abs(fut(x, z + 0.02) - fut(x, z)));
    expect(pire).toBeLessThan(0.13);
    // et il passe bien par des valeurs intermédiaires (trame partielle)
    expect(fut(1.6, 3)).toBeGreaterThan(0.05); expect(fut(1.6, 3)).toBeLessThan(0.95);
  });
  it('ne s\'efface pas vu du ballon, ni couché, et la voiture a sa longueur', () => {
    expect(partEffacee({ x: 0, y: 13.9, z: 7 }, { x: 0, y: 10, z: 0 }, CORPS, { x: 0, z: 3 }, R, H)).toBe(0);
    expect(partEffacee(CAM, MOI, CORPS, { x: 0, z: 3 }, 0.13, 3.8, 0)).toBe(0);
    const auto = (x: number, z: number) => partEffacee({ x: 0, y: DEFAULT_CAM.height, z: DEFAULT_CAM.dist }, MOI, [0.95, 2.3], { x, z }, R, H);
    expect(auto(0, 5)).toBe(1); expect(auto(1.2, 2)).toBe(0); expect(auto(0, 2.3)).toBe(0);
  });
  it('le shader est écrit avec les mêmes réglages, et rejette des pixels sans transparence', () => {
    for (const v of [EFFACE.bord, EFFACE.rampe, EFFACE.rampeLoin, EFFACE.pres, EFFACE.fin, EFFACE.haut, EFFACE.plein, EFFACE.cam[0], EFFACE.cam[1], EFFACE.bordCam, EFFACE.rampeCam]) expect(EFFACE_VERT).toContain(v.toFixed(3));
    expect(EFFACE_VERT).toContain('instanceMatrix[ 3 ]'); expect(EFFACE_FRAG).toContain('trame < vEfface ) discard');
  });
  it('variante à part : ancres trouvées en Lambert et en standard, programme et nom distincts, matériau d\'origine intact', () => {
    for (const [mat, lib] of [[vcFlat, THREE.ShaderLib.lambert], [vcMetal, THREE.ShaderLib.standard]] as const) {
      const v = effacable(mat, 0.2, 5), sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
      v.onBeforeCompile(sh as never, null as never);
      expect(sh.vertexShader).toContain('vEfface = uEffaceS.w'); expect(sh.fragmentShader).toContain('discard');
      expect(sh.uniforms.uEffaceO.value.toArray()).toEqual([0.2, 5]);
      expect(v.customProgramCacheKey()).not.toBe(mat.customProgramCacheKey()); expect(v.name).not.toBe('vcFlat'); expect(v.transparent).toBe(false);
      const nu = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
      mat.onBeforeCompile(nu as never, null as never); expect(nu.vertexShader + nu.fragmentShader).not.toContain('Efface');
    }
  });
  it('posée sur le niveau proche des réverbères, candélabres et colonnes rostrales, pas sur le lointain ; et sur les feux tricolores', async () => {
    const d = new Decor(new THREE.Scene(), null as never); reverberes(d);
    const im = d.scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    // T390 : le niveau lointain est dans le maillage des ornements, de matière ordinaire
    expect(im.length).toBe(3); expect((d.scene.getObjectByName('ornements') as THREE.Mesh).material).toBe(vcMetal);
    for (const m of im) {
      const proche = m.material as THREE.Material; expect(proche).not.toBe(vcMetal); expect(proche.customProgramCacheKey()).toContain('|efface');
    }
    expect((await import('../src/decor/mobilier.ts?raw')).default).toContain('propMat = [vcSmooth, effacable(vcFlat, EFFACE_FEU[0], EFFACE_FEU[1]), vcSmooth, vcSmooth, vcFlat]');
  });
});

describe('T251 — fumée des explosions et des épaves', () => {
  // tirages fixes : `buildExplosions` retient Math.random à sa construction
  const fixe = () => { let g = 12345; return vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647); };
  const PAS = 13;
  const monte = async () => { const espion = fixe(), { buildExplosions, BOOM, PLAFOND, FUMEE_EPAVE } = await import('../src/explosion'), scene = new THREE.Scene(), fx = buildExplosions(scene);
    const m = scene.getObjectByName('explosions') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, data = (m.geometry.attributes.aVie as THREE.InterleavedBufferAttribute).data.array as Float32Array;
    return { espion, fx, m, data, BOOM, PLAFOND, FUMEE_EPAVE }; };
  /** n épaves brûlent pendant s secondes ; moyenne des bouffées de fumée en vie sur la dernière seconde. */
  const colonnes = async (n: number, s = 9) => { const { espion, fx, data } = await monte(); let now = 1e5, somme = 0, k = 0;
    for (let i = 0; i < s * 60; i++) { now += 1000 / 60; for (let c = 0; c < n; c++) fx.epave(c, c * 9, 0, 0, 0, true, 5, now); fx.update(now); if (i >= (s - 1) * 60) { somme += fx.stats(now).fumee; k++; } }
    espion.mockRestore(); return { fumee: somme / k, data }; };

  it('une explosion : moins de bouffées, plus grandes, et pas plus de surface transparente dans le temps qu\'avant', async () => {
    const { espion, fx, data, BOOM } = await monte(); fx.boom(0, 0, 1e5); fx.update(1e5); espion.mockRestore();
    // surface d'un carré intégrée sur sa vie : taille² × durée × moyenne du carré de sa croissance (fumée et poussière : 0,5 + 1,5 √âge ;
    // boule de feu : 0,5 + 0,9 âge^0,3 depuis T1225, 0,35 + 0,85 âge^0,35 avant), les lois du vertex shader
    const G = { fumee: 0.25 + 1 + 1.125, feu: 0.25 + 0.9 / 1.3 + 0.81 / 1.6 }, G0 = 0.1225 + 0.595 / 1.35 + 0.7225 / 1.7;
    let surface = 0, fumee = 0, feu = 0, tailleFumee = 0;
    for (let o = 0; o < data.length; o += 4 * PAS) { const genre = data[o + 10], vie = data[o + 7], t = data[o + 8]; if (data[o] < -1e5 || genre < -0.5 || genre > 1.5) continue;
      surface += t * t * vie * (genre < 0.5 ? G.feu : G.fumee); if (genre === 0) feu++; else if (genre === 1) { fumee++; tailleFumee += t; } }
    expect(fumee).toBe(BOOM.fumee); expect(feu).toBe(BOOM.feu); expect(fumee).toBeLessThan(9); expect(feu).toBeLessThan(22);
    // avant T251 : 9 fumées de 2 à 3,1 m sur 3 à 4,6 s, 22 boules de 2,5 à 4,2 m sur 0,95 à 1,7 s, 14 poussières de 1,3 à 1,9 m sur 1,2 à 1,9 s
    const e2 = (a: number, b: number) => (a + b / 2) ** 2 + b * b / 12;
    const avant = 9 * e2(2, 1.1) * 3.8 * G.fumee + 22 * e2(2.5, 1.7) * 1.325 * G0 + 14 * e2(1.3, 0.6) * 1.55 * G.fumee;
    expect(tailleFumee / fumee).toBeGreaterThan(2.55 * 1.15);
    expect(surface).toBeLessThan(avant);
  });
  it('plusieurs épaves se partagent la fumée de PLAFOND colonnes ; deux épaves ont chacune la leur', async () => {
    const une = (await colonnes(1)).fumee, deux = (await colonnes(2)).fumee, six = (await colonnes(6)).fumee, { PLAFOND, FUMEE_EPAVE } = await monte();
    // une colonne : cadence × durée moyenne
    expect(une).toBeGreaterThan(FUMEE_EPAVE.cadence * (FUMEE_EPAVE.vie[0] + FUMEE_EPAVE.vie[1] / 2) * 0.85);
    expect(deux).toBeGreaterThan(1.8 * une);
    expect(six).toBeLessThan(PLAFOND * une * 1.12); expect(six).toBeGreaterThan(PLAFOND * une * 0.88);
    // moins de bouffées par colonne qu'avant T251 (5,9 par seconde sur 3,6 s)
    expect(une).toBeLessThan(5.9 * 3.6 * 0.8);
  });
  it('la fumée d\'une épave ne se dessine pas sous le dessus de la voiture ; celle d\'une explosion fond vers le sol', async () => {
    const { data } = await colonnes(1, 3); let n = 0;
    for (let o = 0; o < data.length; o += 4 * PAS) { if (data[o] < -1e5 || data[o + 10] !== 1) continue; n++;
      // plancher : plus haut qu'un capot (1 m), sous le point de naissance
      expect(data[o + 12]).toBeGreaterThan(1); expect(data[o + 12]).toBeLessThan(data[o + 1]); }
    expect(n).toBeGreaterThan(5);
    const { espion, fx, data: d2 } = await monte(); fx.boom(-40, -60, 1e5); espion.mockRestore(); let b = 0;
    for (let o = 0; o < d2.length; o += 4 * PAS) if (d2[o] > -1e5 && d2[o + 10] === 1) { b++; expect(d2[o + 12]).toBeCloseTo(groundSmooth(d2[o], -d2[o + 2]), 5); }
    expect(b).toBeGreaterThan(0);
  });
  it('éclairée par les lumières de la scène (jour, nuit, Noël), couchée par le vent, sans arête au plancher', async () => {
    const { m } = await monte(), u = m.material.uniforms, v = m.material.vertexShader, f = m.material.fragmentShader;
    expect(u.uSun).toBe(LUM.uSun); expect(u.uSky).toBe(LUM.uSky); expect(u.uGround).toBe(LUM.uGround);
    expect(f).toContain('uSky * ( 0.5 + 0.5 * ciel ) + uGround'); expect(f).toContain('smoothstep( 0.0, 1.0, vFond.x )');
    expect(v).toMatch(/tv = \( t - k \) \* \( 1\.0 \+ 0\.\d+ \* t \)/); expect(v).toContain('uVent.x * tv');
    // une seule texture de volutes, 256 × 256, et un bord de carré sans densité (pas de carré visible)
    const vol = u.vol.value as THREE.DataTexture, px = vol.image.data as Uint8Array; expect(vol.image.width).toBe(256); expect(vol.image.height).toBe(256);
    let bord = 0; for (let i = 0; i < 256; i++) for (const [x, y] of [[i, 0], [i, 127], [i, 128], [i, 255], [0, i], [127, i], [128, i], [255, i]]) bord = Math.max(bord, px[(y * 256 + x) * 4 + 3]);
    expect(bord).toBe(0);
  });
});
