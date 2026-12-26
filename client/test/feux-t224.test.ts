// T224 (B315) — la lumière d'une épave qui brûle : au sol sans creux, sur les personnes de tous les niveaux, sans éclair ni reste ; et
// la tôle qui rougeoie aussi sur la monoplace et la moto.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
// canevas factice : rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }), createElementNS: () => ({ style: {}, getContext: ctx2d, addEventListener() {}, removeEventListener() {} }) };
const { buildFleet, ROUGE_EPAVE } = await import('../src/cars');
const { buildExplosions } = await import('../src/explosion');
const { FEUX, FEUX_FORCE, FEUX_GLSL, FEUX_N, FEUX_PORTEE, feuVivant, feuxImage, vacille } = await import('../src/personnages/feux');
const { ombreRecue, crowdMat } = await import('../src/personnages/materiaux');

const { banc } = await import('./banc-pose'); const { buildConcertView } = await import('../src/concert'); const { makeCrowd } = await import('@shared/concert');
const { groundAt, KERB_H } = await import('@shared/world'); const { srgb, TONS, tons } = await import('../src/soleil'); const { objets } = await import('./jauge-alloc');

type Sh = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
const nu = (l: { vertexShader: string; fragmentShader: string }): Sh => ({ uniforms: {}, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader });
type V = number[]; type F = (...a: never[]) => unknown;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mix = (a: number | V, b: number | V, t: number): number | V => typeof a === 'number' ? a + ((b as number) - a) * t : a.map((v, i) => v + ((b as V)[i] - v) * t);
const GL = { clamp, mix, min: Math.min, max: Math.max, pow: Math.pow, abs: Math.abs, sqrt: Math.sqrt, step: (e: number, x: number) => x < e ? 0 : 1, smoothstep: (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
  vec2: (...a: V) => a, vec3: (...a: (number | V)[]) => a.flat(), vec4: (...a: (number | V)[]) => a.flat(), dot: (a: V, b: V) => a.reduce((s, v, i) => s + v * b[i], 0), length: (a: V) => Math.hypot(...a), inversesqrt: (v: number) => 1 / Math.sqrt(v) };
/** Exécute du GLSL traduit en JavaScript : `noms` et `vals`, les variables du nuanceur. */
const lance = (js: string, vars: Record<string, unknown>): unknown => new Function(...Object.keys(GL), ...Object.keys(vars), js)(...Object.values(GL) as F[], ...Object.values(vars));

const PAS = 13;
type Lueur = { t: number; vie: number; m: number; x: number; y: number; z: number; haut: number; genre: number; v: number };
/** Lueurs au sol vivantes à l'instant t (toutes les familles d'une lueur), lues dans le tampon de la carte graphique. */
const lueurs = (scene: THREE.Scene, t: number, genre = 4): Lueur[] => { const g = (scene.getObjectByName('explosions') as THREE.Mesh).geometry, D = (g.attributes.aGenre as THREE.InterleavedBufferAttribute).data.array as Float32Array, out: Lueur[] = [];
  for (let o = 0; o < D.length; o += PAS * 4) if (D[o + 10] === genre) { const l = { t: t - D[o + 6], vie: D[o + 7], m: D[o + 8], x: D[o], z: D[o + 1], y: -D[o + 2], haut: D[o + 12], genre, v: D[o + 11] }; if (l.t >= 0 && l.t < l.vie) out.push(l); } return out; };
const VS = ((S: THREE.Scene) => { buildExplosions(S); return (S.getObjectByName('explosions') as THREE.Mesh).material as THREE.ShaderMaterial; })(new THREE.Scene()).vertexShader;
/** Force et couleur d'une lueur, par les lignes du nuanceur de sommets. */
const eclat = (l: Lueur, uT: number, expo: number): { force: number; c: V } => {
  const js = VS.slice(VS.indexOf('float feuS ='), VS.indexOf('vec3 g = aPos')).split('\n').map(q => q.trim()).filter(q => !q.startsWith('//')).join('\n').replace('float feuS', 'let feuS').replace(/vEtat\.x = feuS;/, '').replace('vEtat.z *=', 'const force = v *').replace('vSol =', 'const c =').replace(/aGenre\.x/g, 'genre').replace(/aVie\.y/g, 'vie');
  return lance(js + '; return { force, c };', { genre: l.genre, vie: l.vie, t: l.t, age: l.t / l.vie, v: l.v, uT, vacille, toneMappingExposure: expo }) as { force: number; c: V }; };
/** Où le nuanceur dessine le point `p` du sol (x, hauteur, −y), caméra en `cam`. */
const dessine = (p: V, cam: V, haut: number): V => { const k = /g \+= \( cameraPosition - g \) \* ([^;]+);/.exec(VS)![1].replace('aGenre.z', 'haut').replace(/aPos\.y/g, 'sol').replace(/cameraPosition\.y/g, 'camY'), f = lance('return ' + k, { haut, sol: p[1], camY: cam[1] }) as number; return p.map((v, i) => v + (cam[i] - v) * f); };

describe('lueur au sol (B315)', () => {
  it('à 120 et à 20 images par seconde : une seule lueur, sans creux ni saut, qui suit l\'épave qui glisse', () => {
    for (const hz of [120, 20]) { const scene = new THREE.Scene(), fx = buildExplosions(scene); let avant = 0, x = 10;
      for (let k = 0; k < 6 * hz; k++) { const now = 1000 + k * 1000 / hz, v = k > 4 * hz ? 4 : 0; x += v / hz; fx.epave(3, x, 5, 0, 0, true, 10, now); fx.update(now);
        const l = lueurs(scene, k / hz + 1e-6), f = l.length ? eclat(l[0], k / hz, TONS.expoNuit).force / vacille(k / hz) : 0; expect(l.length, `image ${k}`).toBe(1);
        expect(Math.abs(f - avant)).toBeLessThan(2.05 / hz); avant = f; if (k > 0.55 * hz) expect(f).toBeGreaterThan(0.999); expect(Math.abs(l[0].x - (x + 1.35))).toBeLessThan(1e-3); } }
  });
  it('elle s\'éteint avec les flammes : éteinte 0,5 s après la dernière image où l\'épave brûle, sans saut, comme la lumière sur les personnes', () => {
    // épave remplacée, compte corrigé par le serveur (la voiture n'est plus qu'abîmée), ou plus montrée du tout ; témoin : elle brûle encore
    for (const cas of ['remplacee', 'corrigee', 'perdue', 'temoin']) { const scene = new THREE.Scene(), fx = buildExplosions(scene); let avant = 1, now = 1000; const bas: number[] = [];
      for (let k = 0; k < 480; k++, now += 1000 / 120) { const s = k / 120, brule = s < 2; if (brule || cas === 'temoin') fx.epave(3, 10, 5, 0, 0, true, 10, now); else if (cas === 'corrigee') fx.epave(3, 10, 5, 0, 0, false, 10, now); if (k === 240 && cas === 'remplacee') fx.oublie(3); fx.update(now);
        const l = lueurs(scene, s), f = l.length ? eclat(l[0], s, TONS.expoNuit).force / vacille(s) : 0; if (s > 1.99) { expect(Math.abs(f - avant), `${cas} ${s}`).toBeLessThan(0.02); avant = f; } if (s > 2.5) bas.push(f); }
      if (cas === 'temoin') expect(Math.min(...bas)).toBeGreaterThan(0.99); else { expect(Math.max(...bas)).toBe(0); expect(FEUX.uFeuxN.value).toBe(0); } }
  });
  it('au bord d\'un trottoir elle passe au-dessus du dallage et de la bordure, au même endroit de l\'écran ; en terrain plat elle reste au ras du sol', () => {
    const pose = (x: number, y: number, h: number, modele = 0) => { const scene = new THREE.Scene(), fx = buildExplosions(scene); fx.epave(3, x, y, h, modele, true, 10, 1000); fx.update(1000); return lueurs(scene, 0)[0]; };
    let leve = 0; for (const h of [-0.6, 0.9, 2.6, 4.2]) { const l = pose(-78, -100, h); let marche = false;
      for (let a = 0; a < 6.28; a += 0.2) for (let r = 0; r < l.m / 2; r += 0.4) { const gx = l.x + r * Math.cos(a), gy = l.y + r * Math.sin(a); marche ||= groundAt(gx, gy) > 0;
        for (const cam of [[gx + 6, 2.9, -gy], [gx - 3, 1.2, -gy + 9], [gx, 9, -gy + 1]]) { const p = [gx, l.z, -gy], d = dessine(p, cam, l.haut);
          // sur le rayon qui va de la caméra au point du sol : rien ne bouge à l'écran
          const u = p.map((v, i) => v - cam[i]), w = d.map((v, i) => v - cam[i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; expect(Math.hypot(...c)).toBeLessThan(1e-6);
          if (groundAt(gx, gy) > 0) expect(d[1]).toBeGreaterThan(KERB_H + 0.01); expect(d[1]).toBeLessThan(0.15); } }
      expect(marche).toBe(true); leve++; }
    expect(leve).toBe(4); expect(pose(20, -30, 0.6).haut).toBeLessThan(0.07); expect(pose(20, -30, 0.6, 3).haut).toBeLessThan(0.07);
  });
  it('poussée jusqu\'au bord, sa hauteur suit ; l\'éclair d\'une explosion aussi passe au-dessus du trottoir', () => {
    const scene = new THREE.Scene(), fx = buildExplosions(scene); let y = -60, bas = 0, haut = 0; for (let k = 0; k < 600; k++) { const now = 1000 + k * 1000 / 60; y -= 5 / 60; fx.epave(3, -62, y, 1.57, 0, true, 10, now); fx.update(now);
      const l = lueurs(scene, k / 60 + 1e-6)[0]; let marche = false; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) if (Math.hypot(i, j) < 9) marche ||= groundAt(l.x + i / 9 * 4.5, l.y + j / 9 * 4.5) > 0; if (marche) { expect(l.haut, `y ${y}`).toBeGreaterThan(KERB_H); haut++; } else bas++; }
    expect(haut).toBeGreaterThan(20); expect(bas).toBeGreaterThan(20);
    fx.boom(-78, -100, 11000); fx.update(11000); expect(lueurs(scene, 10, 3)[0].haut).toBeGreaterThan(KERB_H);
  });
  it('en plein soleil : une teinte chaude légère, sans blanc, et l\'ombre de la voiture n\'est pas rose ; la nuit ne change pas', () => {
    const l: Lueur = { t: 5, vie: 1e4, m: 10, x: 0, y: 0, z: 0, haut: 0.06, genre: 4, v: 1 }, FS = ((S: THREE.Scene) => { buildExplosions(S); return ((S.getObjectByName('explosions') as THREE.Mesh).material as THREE.ShaderMaterial).fragmentShader; })(new THREE.Scene());
    const plein = Number(/a = p \* p \* ([\d.]+) \* vEtat\.z; c = vSol;/.exec(FS)![1]), ajoute = (expo: number) => { let m = [0, 0, 0]; for (let k = 0; k < 600; k++) { const e = eclat(l, k / 60, expo), q = tons(e.c, expo).map(v => 255 * srgb(v) * plein * e.force); if (q[0] > m[0]) m = q; } return m; };
    // au plus fort de la lueur : dalle au soleil et ombre mesurées (lumiere.md)
    const j = ajoute(TONS.expo), dalle = [185, 177, 170].map((v, i) => v + j[i]), ombre = [55, 60, 72].map((v, i) => v + j[i]);
    expect(j[0]).toBeGreaterThan(8); expect(j[0]).toBeGreaterThan(j[2] + 5); expect(Math.max(...dalle)).toBeLessThan(215); expect(ombre[0] - ombre[1]).toBeLessThan(6); expect(ombre[1]).toBeGreaterThan(ombre[2] - 6);
    const n = eclat(l, 0, TONS.expoNuit); expect(n.c).toEqual([1, 0.36, 0.07]); expect(n.force).toBeCloseTo(1, 6); expect(ajoute(TONS.expoNuit)[0]).toBeGreaterThan(100);
    // l'éclair bref d'une explosion garde sa force de jour
    expect(eclat({ ...l, genre: 3, t: 0.1, vie: 1 }, 0, TONS.expo)).toEqual(eclat({ ...l, genre: 3, t: 0.1, vie: 1 }, 0, TONS.expoNuit));
  });
  it('au dernier cran de la garde et de 35 à 50 m, elle peint moitié moins de surface, sans saut', () => {
    const scene = new THREE.Scene(), fx = buildExplosions(scene); let k = 0, avant = 100; const image = (d: number) => { const now = 1000 + k * 1000 / 60; fx.epave(3, 10, 5, 0, 0, true, d, now); fx.update(now); const a = lueurs(scene, k++ / 60 + 1e-6)[0].m ** 2; expect(Math.abs(a - avant)).toBeLessThan(3.4); return avant = a; };
    const reste = (d: number) => { for (let i = 0; i < 40; i++) image(d); return avant; };
    expect(reste(10)).toBeCloseTo(100, 3); fx.sobre(true); expect(reste(10)).toBeCloseTo(50, 3); fx.sobre(false); expect(reste(10)).toBeCloseTo(100, 3); expect(reste(42.5)).toBeCloseTo(75, 3); expect(reste(60)).toBeCloseTo(50, 3);
  });
  it('vacillement doux : ±17 % au plus, jamais plus de 3 % d\'une image à l\'autre à 60 images par seconde', () => {
    let lo = 9, hi = 0, saut = 0; for (let k = 0; k < 6000; k++) { const v = vacille(k / 60); lo = Math.min(lo, v); hi = Math.max(hi, v); saut = Math.max(saut, Math.abs(v - vacille((k + 1) / 60))); }
    expect(lo).toBeGreaterThan(0.82); expect(hi).toBeLessThan(1.18); expect(hi - lo).toBeGreaterThan(0.2); expect(saut).toBeLessThan(0.032);
  });
});

describe('lumière sur les personnes (B315)', () => {
  /** Lumière reçue au point p, normale n, par le GLSL entier (boucle, portée, sortie), avec l'uniforme du moment. */
  const recu = (p: V, n: V, feux = FEUX.uFeux.value.map(v => [v.x, v.y, v.z, v.w]), nb = FEUX.uFeuxN.value): number => {
    const js = FEUX_GLSL.slice(FEUX_GLSL.indexOf('float e = 0.0;', FEUX_GLSL.indexOf('vec3 feuRecu(')), FEUX_GLSL.lastIndexOf('}')).replace('float e', 'let e').replace('int i', 'let i').replace('vec3 d = uFeux[ i ].xyz - p;', 'const d = [0, 1, 2].map(q => uFeux[i][q] - p[q]);').replace('float r2', 'const r2').replace(/uFeux\[ i \]\.w/g, 'uFeux[i][3]').replace(/return vec3\([^)]*\) \* e;/, 'return e;');
    return lance(js, { p, n, uFeux: feux, uFeuxN: nb }) as number; };
  it('les feux montent en une demi-seconde, s\'éteignent quand l\'épave part, quatre au plus, rien sans épave', () => {
    const fx = buildExplosions(new THREE.Scene()); fx.update(0); fx.update(50000); for (let k = 0; k < 9; k++) fx.update(60000 + k * 100); fx.update(60984); expect(FEUX.uFeuxN.value).toBe(0);
    let t = 61000, avant = 0; const image = (n: number) => { for (let c = 0; c < n; c++) fx.epave(c, c * 5, 0, 0, 0, true, 10, t); fx.update(t); t += 1000 / 60; };
    for (let k = 0; k < 60; k++) { image(1); const w = FEUX.uFeuxN.value ? FEUX.uFeux.value[0].w : 0; expect(Math.abs(w - avant)).toBeLessThan(FEUX_FORCE * 0.08); avant = w; }
    expect(FEUX.uFeuxN.value).toBe(1); expect(avant).toBeGreaterThan(FEUX_FORCE * 0.8); expect(FEUX.uFeux.value[0].x).toBeCloseTo(1.35, 2);
    for (let k = 0; k < 60; k++) image(7); expect(FEUX.uFeuxN.value).toBe(FEUX_N);
    for (let k = 0; k < 60; k++) image(0); expect(FEUX.uFeuxN.value).toBe(0);
  });
  it('sept épaves : les quatre plus proches du joueur éclairent, dans n\'importe quel ordre ; une place change de main sans saut, sans hésiter et sans rien allouer', () => {
    let t = 1000, jx = -12; const X = [60, 0, 50, 10, 40, 20, 30], N = [0, 1, 0], image = () => { t += 1 / 60; for (let c = 0; c < 7; c++) feuVivant(c, X[c], 0, 1, Math.abs(X[c] - jx), t); feuxImage(t); };
    const allumes = () => FEUX.uFeux.value.slice(0, FEUX.uFeuxN.value).filter(v => v.w > FEUX_FORCE * 0.8).map(v => v.x).sort((a, b) => a - b);
    for (let k = 0; k < 60; k++) image(); expect(allumes()).toEqual([0, 10, 20, 30]);
    // le joueur traverse : la lumière en sept points fixes ne saute jamais, quatre feux au plus
    const lu = () => X.map(x => recu([x, 0, 1], N)); let avant = lu(); const pic = Math.max(...avant);
    for (let k = 0; k < 1200; k++) { jx += 5 / 60; image(); const l = lu(); expect(FEUX.uFeuxN.value).toBeLessThanOrEqual(FEUX_N); l.forEach((v, i) => expect(Math.abs(v - avant[i])).toBeLessThan(pic * 0.09)); avant = l; }
    expect(allumes()).toEqual([30, 40, 50, 60]);
    // hésitation : ±0,2 m autour du point où la quatrième et la cinquième sont à égale distance, rien ne change
    jx = 30; for (let k = 0; k < 90; k++) image(); const tenus = allumes(); expect(tenus.length).toBe(FEUX_N); for (let k = 0; k < 600; k++) { jx = 30 + 0.2 * Math.sin(k / 20); image(); expect(allumes()).toEqual(tenus); }
    expect(objets(image).parAppel).toBeLessThan(1); for (let k = 0; k < 60; k++) feuxImage(t += 1 / 60); expect(FEUX.uFeuxN.value).toBe(0);
  });
  it('la boucle du nuanceur s\'arrête au dernier feu vivant : une place éteinte garde ses anciennes valeurs et n\'éclaire pas', () => {
    const f = [[0, 1, 0, 24], [2, 1, 0, 24], [0, 1, 2, 24], [2, 1, 2, 24]], p = [1, 1, 1], n = [0, 1, 0], un = recu(p, n, f, 1);
    expect(recu(p, n, f, 0)).toBe(0); expect(un).toBeGreaterThan(0.5); for (const k of [2, 3, 4]) expect(recu(p, n, f, k)).toBeCloseTo(k * un, 6);
  });
  it('la formule du nuanceur, exécutée : forte à côté, éteinte à la portée, sans marche ; plus forte de face que de dos', () => {
    const feu = FEUX_GLSL.slice(FEUX_GLSL.indexOf('vec3 feuRecu(')), corps = /e \+= ([^;]+);/.exec(feu)![1], att = /k = (max[^;]+);/.exec(feu)![1];
    const f = new Function('r2', 'cosinus', `const max = Math.max, k = ${att}; return ${corps.replace('uFeux[ i ].w', String(FEUX_FORCE)).replace('dot( n, d ) * inversesqrt( r2 + 1e-4 )', 'cosinus')};`) as (r2: number, c: number) => number;
    expect(f(4, 1)).toBeGreaterThan(1); expect(f(4, 1)).toBeGreaterThan(2 * f(4, -1)); expect(f(FEUX_PORTEE ** 2, 1)).toBeLessThan(1e-3); expect(f(400, 1)).toBe(0);
    for (let r = 1; r < 12; r += 0.05) expect(f(r * r, 1)).toBeGreaterThanOrEqual(f((r + 0.05) ** 2, 1));
  });
  it('reçue par les corps proches et la foule, au sommet : le pixel n\'a qu\'une addition déjà payée', () => {
    const pres = nu(THREE.ShaderLib.standard); ombreRecue(pres);
    expect(pres.vertexShader).toContain('vFeu = feuRecu( transformed, objectNormal ) + lampeRecue( transformed, objectNormal );'); expect(pres.uniforms.uFeux).toBe(FEUX.uFeux); expect(pres.uniforms.uFeuxN).toBe(FEUX.uFeuxN);
    expect(pres.fragmentShader).toContain('getAmbientLightIrradiance( vFeu )'); expect(pres.fragmentShader).not.toContain('getAmbientLightIrradiance( ambientLightColor )'); expect(pres.fragmentShader).not.toContain('uFeux');
    const f = nu(THREE.ShaderLib.basic); crowdMat(new THREE.DataTexture(new Float32Array(4), 1, 1), [0.2, 0.2, 0.1], new THREE.Scene(), new THREE.Vector2(), new THREE.Vector3()).onBeforeCompile(f as never, null as never);
    expect(f.vertexShader).toContain('vLit += ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI;'); expect(f.uniforms.uFeux).toBe(FEUX.uFeux); expect(f.fragmentShader).not.toContain('uFeux');
  });
  it('reçue aussi par les silhouettes lointaines et les objets portés', async () => {
    const b = await banc(5), c = makeCrowd(); buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 4);
    const lu = (nom: string, l: { vertexShader: string; fragmentShader: string }) => { const sh = nu(l); ((b.S.getObjectByName(nom) as THREE.Mesh).material as THREE.Material).onBeforeCompile(sh as never, null as never); expect(sh.uniforms.uFeux).toBe(FEUX.uFeux); expect(sh.uniforms.uFeuxN).toBe(FEUX.uFeuxN); expect(sh.vertexShader).toContain(FEUX_GLSL); return sh; };
    expect(lu('foule-silhouettes', THREE.ShaderLib.basic).vertexShader).toContain('vLit += ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI;');
    const o = lu('accessoires-sac', THREE.ShaderLib.standard); expect(o.vertexShader).toContain('vFeu = feuRecu( ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz, normalize( mat3( instanceMatrix ) * objectNormal ) ) + lampeRecue( ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz, normalize( mat3( instanceMatrix ) * objectNormal ) );'); expect(o.fragmentShader).toContain('getAmbientLightIrradiance( vFeu )');
  });
});

describe('tôle qui rougeoie sur la monoplace et la moto (B315)', () => {
  it('chaque modèle porte son rouge, et le nuanceur en tire ses propres foyers', () => {
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const m = (scene.children as THREE.Mesh[]).map(o => o.material as THREE.Material).find(x => x.name === 'f1-laque')!, sh = nu(THREE.ShaderLib.standard); m.onBeforeCompile(sh as never, null as never);
    const src = /bool moto = ([^,]+), course = ([^;]+);\s*vec4 vf = ([^;]+);/.exec(sh.fragmentShader)!; expect(src).not.toBeNull();
    const f = new Function('vColor', 'vec4', `const moto = ${src[1]}, course = ${src[2]}; return ${src[3]};`) as (c: { r: number }, v: (...a: number[]) => number[]) => number[], de = (k: number) => f({ r: ROUGE_EPAVE[k] }, (...a) => a);
    expect(de(0)).toEqual(de(1)); expect(de(0)[0]).toBeGreaterThan(1);
    // moteur derrière le pilote sur la monoplace, au milieu sur la moto
    expect(de(2)[0]).toBeLessThan(-0.8); expect(Math.abs(de(3)[0])).toBeLessThan(0.3); for (const k of [0, 1, 2, 3]) expect(ROUGE_EPAVE[k]).toBeLessThan(0);
  });
  it('la flotte pose sur chaque épave le rouge de son modèle, à chaque niveau de détail, et sa peinture à une voiture entière', () => {
    const scene = new THREE.Scene(), f = buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]), cam = new THREE.PerspectiveCamera(60, 2, 0.5, 1500);
    // rouges des teintes d'instance dessinées, voiture i seule à d mètres de la caméra
    const rouges = (i: number, d: number): number[] => { cam.position.set(0, 2, 0); cam.lookAt(d, 0.5, 0); cam.updateMatrixWorld(); for (let k = 0; k < 4; k++) f.set(k, k === i ? d : 5000 + k * 50, 0, 0); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
      const out: number[] = []; for (const o of scene.children as THREE.InstancedMesh[]) if (o.isInstancedMesh && o.instanceColor && o.instanceMatrix) for (let k = 0; k < o.count; k++) if (Math.abs(o.instanceMatrix.array[k * 16 + 12] - d) < 3) out.push(o.instanceColor.array[k * 3]); return out; };
    for (const i of [0, 1, 2, 3]) for (const d of [8, 45, 90]) { f.boum(i, null, 0); f.degats(i, 0); expect(Math.min(...rouges(i, d))).toBeGreaterThanOrEqual(0); f.boum(i, null, 2); const r = rouges(i, d).filter(v => v < 0); expect(r.length, `modèle ${i} à ${d} m`).toBeGreaterThan(0); for (const v of r) expect(v).toBeCloseTo(ROUGE_EPAVE[i], 6); }
    expect(new Set(ROUGE_EPAVE).size).toBe(3);
  });
});
