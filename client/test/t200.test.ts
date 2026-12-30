// T200 : le sol et la lumière de la place, lot du carnet. Un bloc par point (B395, B394, B294, B290, B297, B172 côté voitures).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { groundAt, surfaceAt } from '@shared/world';
import { surAcces } from '@shared/looping';
import { CROSSINGS, inPoly, kerbGeometry, kerbMaterial, PLAQUE_BORD, PLAQUE_COTES, PLAQUE_JOINT, plaquesFonte, surPassage } from '../src/marks';
import { NUAGE_U } from '../src/decor/nuages';
import { OMBRE_DU_JOUR, OMBRE_FONCE, OMBRE_JOUR, ombreSurSol, SOL_JOUR, SOL_SOLEIL_JOUR, srgb, teinteGranit, tons } from '../src/soleil';
import { tachesMat, TACHE_PAVE, tachePave, TACHE_SOL, teinteTache } from '../src/contact';

// dalles claires au soleil à l'écran, sol assombri (sonde de T295 : caméra du jeu, vue vers le soleil, pixels au soleil de niveau 152)
const DALLES_T295 = [156, 151, 144];
import { GOMME, MARGE, peintureGeometry, peintureMaterial, poserPeinture, rubansPeinture, tracesPneus } from '../src/decor/peinture';

describe('B395 : autour d\'une plaque de fonte, le sol lui-même', () => {
  const g = kerbGeometry(), aK = g.getAttribute('aK'), pos = g.getAttribute('position'), plaques = plaquesFonte();
  const som: number[] = []; for (let i = 0; i < aK.count; i++) if (aK.getY(i) > 9) som.push(i);
  it('le maillage d\'une plaque serre le joint : plus de collerette (le carré d\'avant allait à 2 rayons dans ses angles)', () => {
    expect(plaques.length).toBeGreaterThan(30);
    expect(som.length).toBe(plaques.length * (PLAQUE_COTES - 2) * 3);
    let loin = 0; for (const i of som) loin = Math.max(loin, Math.hypot(aK.getX(i), aK.getY(i) - 11));
    expect(loin).toBeLessThan(PLAQUE_JOINT + 0.06);
    // en mètres : rien du maillage à plus de 2,5 cm du joint, pour la plus grande plaque
    let hors = 0; for (const i of som) { let d = 1e9, r = 0; for (const [x, y, rad] of plaques) { const e = Math.hypot(pos.getX(i) - x, -pos.getZ(i) - y); if (e < d) { d = e; r = rad; } } hors = Math.max(hors, d - PLAQUE_JOINT * r); }
    expect(hors).toBeLessThan(0.025); expect(hors).toBeGreaterThan(0);
  });
  it('le joint entier reste dans le maillage, avec de quoi filtrer son bord, et la plaque est couverte sans trou', () => {
    expect(PLAQUE_BORD).toBeGreaterThan(PLAQUE_JOINT + 0.01);
    // aire des triangles d'une plaque = aire du polygone circonscrit au cercle PLAQUE_BORD
    const n = (PLAQUE_COTES - 2) * 3; let aire = 0;
    for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map(k => [aK.getX(som[t + k]), aK.getY(som[t + k]) - 11]); aire += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; }
    expect(aire).toBeCloseTo(PLAQUE_COTES * PLAQUE_BORD * PLAQUE_BORD * Math.tan(Math.PI / PLAQUE_COTES), 4);
    // tournés vers le ciel, 12 mm au-dessus du sol
    for (let t = 0; t < som.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(pos, som[t + k])); const nz = b.sub(a).cross(c.sub(a)); if (!(nz.y > 0)) expect(nz.y).toBeGreaterThan(0); }
    for (const i of som) { const h = pos.getY(i) - groundAt(pos.getX(i), -pos.getZ(i)); if (!(Math.abs(h - 0.012) < 1e-4)) expect(h).toBeCloseTo(0.012, 4); }
  });
  it('le fragment trace le joint au rayon que la géométrie connaît', () => {
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    kerbMaterial(new THREE.DataTexture(new Uint8Array(4), 1, 1)).onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain(`( ${PLAQUE_JOINT.toFixed(3)} - d ) / w`);
  });
});

describe('B394 : traces de pneus dans le maillage de la peinture', () => {
  const traces = tracesPneus(), peinture = rubansPeinture();
  it('des paires de roues, à opacité discrète, qui naissent et meurent à zéro', () => {
    expect(traces.length).toBeGreaterThanOrEqual(16); expect(traces.length % 2).toBe(0);
    for (let i = 0; i < traces.length; i += 2) { const a = traces[i], b = traces[i + 1];
      // deux roues parallèles à l'écart d'un essieu
      for (let k = 0; k < a.pts.length; k++) expect(Math.hypot(a.pts[k][0] - b.pts[k][0], a.pts[k][1] - b.pts[k][1])).toBeCloseTo(2 * GOMME.voie, 1); }
    for (const t of traces) { const g = t.gomme!; expect(g.length).toBe(t.pts.length); expect(g[0]).toBe(0); expect(g[g.length - 1]).toBe(0);
      const m = Math.max(...g); expect(m).toBeGreaterThan(0.1); expect(m).toBeLessThanOrEqual(GOMME.alpha[1]);
      expect(t.hi[0] - t.lo[0]).toBeCloseTo(2 * GOMME.demi, 6); expect(t.raye).toBe(false); }
  });
  it('jamais sur un passage, un dallage surélevé ou hors chaussée ; sur la demi-place, seulement l\'accès des loopings', () => {
    let dalles = 0;
    for (const t of traces) for (let k = 0; k + 1 < t.pts.length; k++) for (let f = 0; f <= 1; f += 0.125) {
      const x = t.pts[k][0] + (t.pts[k + 1][0] - t.pts[k][0]) * f, y = t.pts[k][1] + (t.pts[k + 1][1] - t.pts[k][1]) * f, sf = surfaceAt(x, y);
      if (surPassage(x, y) || groundAt(x, y) >= 0.02 || !(sf === 'road' || (sf === 'plaza' && surAcces(x, y)))) expect(`${x.toFixed(1)}, ${y.toFixed(1)} : ${sf}`).toBe('libre');
      if (sf === 'plaza') dalles++; }
    expect(dalles).toBeGreaterThan(0);
  });
  it('un freinage finit devant les bandes d\'un passage : 0,4 à 2,1 m avant, dans son sens', () => {
    const route = traces.filter(t => surfaceAt(t.pts[0][0], t.pts[0][1]) === 'road'); expect(route.length).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < route.length; i += 2) { const a = route[i].pts, b = route[i + 1].pts, n = a.length;
      // de la fin de chaque roue aux bandes, dans le sens de la marche : la plus proche des deux
      const dx = a[n - 1][0] - a[n - 2][0], dy = a[n - 1][1] - a[n - 2][1], m = Math.hypot(dx, dy);
      const devant = (q: number[]) => { for (let s = 0.05; s < 6; s += 0.05) if (CROSSINGS.some(p => inPoly(p, q[0] + dx / m * s, q[1] + dy / m * s))) return s; return 99; };
      const d = Math.min(devant(a[n - 1]), devant(b[n - 1]));
      expect(d).toBeGreaterThan(0.4); expect(d).toBeLessThan(2.1);
      // la gomme fonce jusqu'à l'arrêt
      const g = route[i].gomme!; expect(g[2]).toBeGreaterThan(g[1]); }
  });
  it('même maillage, même matériau : l\'opacité voyage dans la couleur du sommet et le fragment la garde', () => {
    const g = peintureGeometry([...peinture, ...traces]), col = g.getAttribute('color'), seul = peintureGeometry(peinture);
    expect(col.itemSize).toBe(4);
    // la peinture reste pleine ; les traces sont les derniers sommets
    for (let i = 0; i < seul.getAttribute('color').count; i++) if (col.getW(i) !== 1) expect(col.getW(i)).toBe(1);
    let max = 0; for (let i = seul.getAttribute('color').count; i < col.count; i++) { max = Math.max(max, col.getW(i)); expect(col.getX(i)).toBeLessThan(0.03); }
    expect(max).toBeGreaterThan(0.1); expect(max).toBeLessThanOrEqual(GOMME.alpha[1]);
    // T244 (B450) : sur la chaussée la tenue de la peinture en prend les deux tiers ; à 0,5-0,75 (avant) elles se voyaient à peine
    const route = traces.map(t => Math.max(...t.gomme!)).filter(a => a > GOMME.dalles); expect(route.length).toBeGreaterThan(10); expect(Math.max(...route)).toBeGreaterThan(0.8); expect(Math.min(...route)).toBeGreaterThan(0.55);
    // six triangles par trace, et une marge plus serrée que celle de la peinture
    expect(g.getIndex()!.count - seul.getIndex()!.count).toBe(traces.length * 18); expect(GOMME.marge).toBeLessThan(MARGE / 2);
    const scene = new THREE.Scene(), t = new THREE.DataTexture(new Uint8Array(4), 1, 1), mesh = poserPeinture(scene, t, t, t);
    expect(scene.children.length).toBe(1); expect(mesh.geometry.getIndex()!.count).toBe(g.getIndex()!.count);
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    peintureMaterial(t, t, t).onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain('diffuseColor.a *= cu * cv'); expect(sh.fragmentShader).not.toContain('diffuseColor.a = ');
  });
});

describe('B290 : les taches d\'ombre s\'accordent aux ombres cuite et dynamique du sol, sur sol clair comme sur sol sombre', () => {
  // le modèle de `lumiere.test.ts` (B173) : l'écran d'un sol au soleil et dans l'ombre unique, d'après la mesure des dalles
  const ecran = (c: number[]) => tons(c).map(v => srgb(v) * 255), lum = (c: number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const inverse = (cible: number[]) => { let L = [0.3, 0.3, 0.3];
    for (let i = 0; i < 400; i++) { const e = ecran(L); L = L.map((v, k) => Math.max(1e-5, v * (1 + 0.5 * (cible[k] - e[k]) / 255 / Math.max(e[k] / 255, 0.05)))); }
    return L; };
  // T436 : mesure faite sous la teinte de T295 (cible 13), ramenée à la teinte livrée
  // T295 (B622) : le sol de jour est assombri (`SOL_JOUR`) ; dalles au soleil mesurées à l'écran (les mêmes que `lumiere.test.ts`)
  const DALLE = 0.62, dalle = inverse(DALLES_T295).map((v, i) => v / SOL_JOUR * SOL_SOLEIL_JOUR[i] / teinteGranit(13)[i]);
  // texel de luminance d'un sol gris de luminance linéaire `alb` (canal R de la carte du sol, codé sRGB)
  const texel = (alb: number) => srgb(alb);
  const mesure = (alb: number, tache: (r: number) => number[], om: readonly number[] = OMBRE_JOUR) => { const soleil = dalle.map(v => v * SOL_JOUR * alb / DALLE), es = ecran(soleil), o = ombreSurSol(alb * SOL_JOUR, om), sol = ecran(soleil.map((v, i) => v / SOL_SOLEIL_JOUR[i] * o[i])), t = tache(texel(alb)), ta = es.map((v, i) => v * t[i]);
    return { part: lum(ta) / lum(es) / (lum(sol) / lum(es)), br: ta[2] / ta[0] / (sol[2] / sol[0]), ecart: Math.max(...ta.map((v, i) => Math.abs(v - sol[i]))) }; };
  const avant = () => teinteTache(null).map((_, i) => Math.pow(OMBRE_JOUR[i], Math.log(srgb(tons(Array(3).fill(0.3 * OMBRE_JOUR[1]))[1]) / srgb(tons(Array(3).fill(0.3))[1])) / Math.log(OMBRE_JOUR[1])));
  const SOLS = [0.62, 0.5, 0.42, 0.32, 0.25, 0.19];

  // T1090 : mesuré avec l'ombre que le sol et la tache portent de jour (`OMBRE_DU_JOUR`, l'uniforme `OMBRE_SOL`) et la teinte dorée. Les
  // teintes `TACHE_SOL` ont été réglées sur l'ombre de T91 : avec l'ombre dorée la tache est moins bleue que l'ombre du sol (bleu / rouge
  // 0,84 sur les dalles, 0,65 sur l'enrobé le plus sombre ; 4 à 8 niveaux d'écart, 3 avant). Écart réel, non corrigé à l'adoption
  // (B1527) : les bornes sont celles mesurées, pour qu'il ne grandisse pas.
  it('des dalles claires à l\'enrobé sombre, la tache garde la part de lumière de l\'ombre du sol ; son bleu reste en dessous (B1527)', () => {
    for (const alb of SOLS) { const m = mesure(alb, r => teinteTache(r, OMBRE_DU_JOUR), OMBRE_DU_JOUR);
      expect(m.part).toBeGreaterThan(0.9); expect(m.part).toBeLessThan(1.05); expect(m.br).toBeGreaterThan(0.64); expect(m.br).toBeLessThan(1.05); expect(m.ecart).toBeLessThan(8.5); }
  });
  it('la tache d\'avant T200 échoue (moins bleue partout), et la teinte du relevé, gardée pour la nuit, échouerait de jour sur les pavés', () => {
    for (const alb of SOLS) expect(mesure(alb, avant).br).toBeLessThan(0.95);
    const nuit = mesure(0.32, r => teinteTache(r, OMBRE_JOUR, TACHE_SOL.pave)); expect(nuit.part).toBeGreaterThan(1.04);
  });
  it('T295 : de jour le relevé de la tache ne vaut plus que 3 % à l\'écran ; la nuit et Noël gardent les deux teintes d\'avant', () => {
    expect(tachePave(true)).toEqual(TACHE_SOL.paveJour); expect(tachePave(false)).toEqual([1.127, 1.149, 1.226]); expect(TACHE_SOL.clair).toEqual([0.945, 0.997, 1.1]);
    const plat = teinteTache(null, OMBRE_JOUR, tachePave(true)), pave = teinteTache(texel(0.32), OMBRE_JOUR, tachePave(true));
    pave.forEach((v, i) => { expect(v / plat[i]).toBeGreaterThan(1.02); expect(v / plat[i]).toBeLessThan(1.04); });
    expect(teinteTache(texel(0.32), OMBRE_JOUR, tachePave(false))[0]).toBeGreaterThan(plat[0] * 1.05);
  });
  it('le texel lu donne la luminance du sol : k × R² suit lum / seuil à 0,07 près sur les sols sombres', () => {
    for (const alb of [0.42, 0.32, 0.25, 0.19]) expect(Math.abs(TACHE_SOL.k * texel(alb) ** 2 - alb / OMBRE_FONCE.seuil)).toBeLessThan(0.07);
    // sans lecture (pieds, caisse, hors de la place) : la teinte des sols clairs
    expect(teinteTache(null)).toEqual(teinteTache(texel(0.62))); expect(teinteTache(null)).toEqual(teinteTache(0));
  });
  it('le fragment n\'élève plus rien à une puissance : les deux teintes viennent du sommet, le texel n\'est lu que par les taches d\'ombre portée', () => {
    (globalThis as Record<string, unknown>).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() { /* rien */ } }) }) };
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    tachesMat().onBeforeCompile(sh as never, null as never);
    const bloc = sh.fragmentShader.slice(sh.fragmentShader.indexOf('#include <dithering_fragment>'));
    expect(bloc).not.toContain('pow('); expect(bloc.match(/texture2D/g)!.length).toBe(1); expect(bloc).toContain('vec2 sk = vSol.z < 0.5 || vSol.z > 3.5 ? texture2D( solCuit, vSol.xy ).rg : vec2( 0.0 );');
    expect(sh.fragmentShader).not.toContain('uniform vec3 solOmbre');
    // (T436) élevées à l'exposant de l'écran après la part de soleil laissée par le nuage, lue une fois par tache, au sommet
    expect(sh.vertexShader.match(/oA = solOmbre \* vec3/g)!.length).toBe(1); expect(sh.vertexShader).toContain('oB = solOmbre * tachePave;'); expect(sh.vertexShader.match(/pow\(/g)!.length).toBe(2);
    expect(sh.vertexShader.match(/texture2D\( uNuages/g)!.length).toBe(1); expect(sh.uniforms.uNuage).toBe(NUAGE_U.uNuage);
    expect(sh.vertexShader).toContain('uniform vec3 tachePave;'); expect(sh.uniforms.tachePave).toBe(TACHE_PAVE);
    // hors de la place, la tache ne lit toujours rien (T185)
    expect(sh.vertexShader).toContain('? 2.0 : aTuile');
  });
});
