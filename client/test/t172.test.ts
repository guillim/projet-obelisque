// T172 — lot du backlog de la place. B282, B296 : pierre et lumière de la ville lointaine, sols lointains la nuit (en bas). B307 : les figures des fontaines sont en bronze patiné mat (classe de matière `PATINE`),
// vert-de-gris sur les dessus dégagés, brun sombre dans les creux et les dessous ; elles ne sont plus dessinées en métal.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BRONZE_FIG, GOLD, MAT, SCULPT } from '../src/ornements';
import { PATINE, PATINE_PART, VERT_DE_GRIS, patine } from '../src/sculpture';
import { buildFleet } from '../src/cars';
import { basculerNuit, eclairer, NUIT } from '../src/decor/nuit';
import { NOEL } from '../src/decor/noel';
import { BLANC, buildLointain, CLAIR, FEUILLAGE_LOIN, lointainNuit, lumiereCuite, LUM_T36, OMBRE_T36, RIVE, SOL_LOIN, SOL_LOIN_NUIT, SOL_UV, V_SOL_SEUIL } from '../src/lointain';
import { JOUR, OMBRE_CENTRE, OMBRE_JOUR, SH, T36 } from '../src/soleil';

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
// canevas factice pour les textures du lointain et de la flotte : rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

describe('B307 : bronze patiné des figures des fontaines', () => {
  it('la classe de matière est mate : peu de métal, rugosité au-dessus de 0,6 dans `vcMetal`', () => {
    expect(MAT.patine).toBe(PATINE);
    expect(PATINE).toBeLessThan(0.3); expect(PATINE).toBeGreaterThan(MAT.paint);
    // rugosité lue par `vcMetal` : mix(0.84, 0.17, alpha)
    expect(0.84 + (0.17 - 0.84) * PATINE).toBeGreaterThan(0.6);
    expect(0.84 + (0.17 - 0.84) * MAT.bronze).toBeLessThan(0.6);
  });
  it('la patine : vert-de-gris sur un dessus dégagé, bronze nu dessous, creux plus sombres', () => {
    const c = new THREE.Color(BRONZE_FIG), haut = [0, 0, 0, 0], bas = [0, 0, 0, 0], creux = [0, 0, 0, 0];
    patine(c, 1, 1, haut); patine(c, -1, 1, bas); patine(c, 1, 0, creux);
    expect(haut[3]).toBe(PATINE);
    // dessus dégagé : la part annoncée de vert-de-gris, à 1e-6 près
    expect(haut[1]).toBeCloseTo(c.g + (VERT_DE_GRIS.g - c.g) * PATINE_PART, 6);
    expect(haut[1]).toBeGreaterThan(haut[0] * 1.3);
    // dessous dégagé : la couleur du bronze, sans vert
    expect(bas[0]).toBeCloseTo(c.r, 6); expect(bas[1]).toBeCloseTo(c.g, 6); expect(bas[2]).toBeCloseTo(c.b, 6);
    expect(lum(haut[0], haut[1], haut[2])).toBeGreaterThan(2 * lum(bas[0], bas[1], bas[2]));
    expect(lum(creux[0], creux[1], creux[2])).toBeLessThan(0.6 * lum(haut[0], haut[1], haut[2]));
  });
  for (const nom of ['tritonFar', 'nereidFar', 'basinFar'] as const) it(`${nom} : corps en bronze patiné, dessus plus clairs et plus verts que les dessous, or intact`, () => {
    const g = SCULPT[nom](), C = g.getAttribute('color'), N = g.getAttribute('normal'), or = new THREE.Color(GOLD);
    let n = 0, metal = 0, dores = 0; const H = [0, 0, 0, 0], B = [0, 0, 0, 0];
    for (let v = 0; v < C.count; v++) { const a = C.getW(v);
      if (Math.abs(a - MAT.bronze) < 1e-6) metal++;
      if (a === MAT.gold && Math.abs(C.getX(v) / C.getY(v) - or.r / or.g) < 1e-3) dores++;
      if (Math.abs(a - PATINE) > 1e-6) continue;
      n++; const T = N.getY(v) > 0.7 ? H : N.getY(v) < -0.3 ? B : null;
      if (T) { T[0] += C.getX(v); T[1] += C.getY(v); T[2] += C.getZ(v); T[3]++; } }
    // avant T172 : tout le corps en métal à 0,5 (aucun sommet patiné)
    expect(metal).toBe(0); expect(n).toBeGreaterThan(40); expect(dores).toBeGreaterThan(10);
    expect(H[3]).toBeGreaterThan(3); expect(B[3]).toBeGreaterThan(8);
    const lh = lum(H[0], H[1], H[2]) / H[3], lb = lum(B[0], B[1], B[2]) / B[3];
    expect(lh).toBeGreaterThan(1.8 * lb);
    // dessus : vert devant le rouge ; dessous : brun, le bleu reste derrière le rouge
    expect(H[1]).toBeGreaterThan(H[0] * 1.2); expect(B[2]).toBeLessThan(B[0]);
  });
});

describe('B282 : la ville lointaine suit la pierre et la lumière de la place', () => {
  it('pierre des monuments lointains et du palais de la rive : gris pâle chaud, plus sable', () => {
    // part de rouge que le bleu n'a pas : 0,36 et 0,24 avant T172
    expect((CLAIR[0] - CLAIR[2]) / CLAIR[0]).toBeLessThan(0.2); expect((RIVE[0] - RIVE[2]) / RIVE[0]).toBeLessThan(0.16);
    for (const c of [CLAIR, RIVE]) { expect(c[0]).toBeGreaterThanOrEqual(c[1]); expect(c[1]).toBeGreaterThan(c[2]); }
    // T788 : la rive prend le ton du palais de `bourbon`, mesuré à l'écran porte ouverte
    expect(CLAIR[0]).toBeGreaterThan(0.7); expect(RIVE[0]).toBeGreaterThan(0.35); expect(RIVE[0]).toBeLessThan(0.5);
  });
  it('lumière cuite : le soleil de T91 et la part d\'ombre de `OMBRE_JOUR`, canal par canal', () => {
    const lum = lumiereCuite(SH), dessous = lum(0, -1, 0), dessus = lum(0, 1, 0), el = Math.atan(1 / SH.k);
    for (let k = 0; k < 3; k++) {
      // face tournée vers le sol : rien que le rebond du sol
      expect(dessous[k]).toBeCloseTo(LUM_T36.sol[k] * OMBRE_JOUR[k] / OMBRE_T36[k], 9);
      // face tournée vers le ciel : le ciel, plus le soleil à sa hauteur
      expect(dessus[k] - LUM_T36.ciel[k] * OMBRE_JOUR[k] / OMBRE_T36[k]).toBeCloseTo(LUM_T36.soleil[k] * Math.sin(el) * JOUR.soleilI / T36.soleilI, 9);
    }
    // plus de contraste qu'à T36 : le soleil monte, l'ombre descend
    expect(JOUR.soleilI / T36.soleilI).toBeGreaterThan(1.1); for (let k = 0; k < 3; k++) expect(OMBRE_JOUR[k] / OMBRE_T36[k]).toBeLessThan(0.85);
  });
});

describe('B296 : sols lointains la nuit', () => {
  it('teinte bleue et sombre la nuit, neutre de jour, avec les massifs', () => {
    lointainNuit(true);
    expect(SOL_LOIN.value.toArray()).toEqual([...SOL_LOIN_NUIT]); expect(FEUILLAGE_LOIN.value.z).toBeGreaterThan(1);
    expect(SOL_LOIN_NUIT[2] / SOL_LOIN_NUIT[0]).toBeGreaterThan(2.5);
    expect(lum(SOL_LOIN_NUIT[0], SOL_LOIN_NUIT[1], SOL_LOIN_NUIT[2])).toBeLessThan(0.75);
    lointainNuit(false);
    expect(SOL_LOIN.value.toArray()).toEqual([1, 1, 1]); expect(FEUILLAGE_LOIN.value.toArray()).toEqual([1, 1, 1]);
  });
  it('les sols ont leur point de la bande blanche, au-dessus du seuil du nuanceur ; les murs blancs restent dessous', () => {
    expect(SOL_UV[1]).toBeGreaterThan(V_SOL_SEUIL + 0.004); expect(BLANC[1]).toBeLessThan(V_SOL_SEUIL - 0.004); expect(SOL_UV[1]).toBeLessThan(0.99);
    expect(SOL_UV[0]).toBe(BLANC[0]);
  });
});

describe('B296 : le lointain construit et la bascule de nuit', () => {
  const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, 160, -160);
  const ville = scene.getObjectByName('lointain-ville') as THREE.Mesh;
  it('les sols du maillage portent le point de la bande blanche que la nuit teinte', () => {
    const P = ville.geometry.getAttribute('position'), U = ville.geometry.getAttribute('uv'); let sols = 0, rue = 0;
    for (let v = 0; v < P.count; v++) { if (Math.abs(U.getY(v) - SOL_UV[1]) > 1e-4) continue;
      sols++;
      // la chaussée au pied du temple (rue Royale prolongée) : x de -70 à 70, y de 474 à 610
      if (Math.abs(P.getX(v)) <= 70.01 && -P.getZ(v) >= 473.99 && -P.getZ(v) <= 610.01 && P.getY(v) < 0.2) rue++; }
    expect(rue).toBeGreaterThanOrEqual(8); expect(sols).toBeGreaterThan(100);
  });
  it('le nuanceur de sommets multiplie ces sols par `uSolNuit`, branché sur `SOL_LOIN`', () => {
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    (ville.material as THREE.Material).onBeforeCompile(s as never, null as never);
    expect(s.uniforms.uSolNuit).toBe(SOL_LOIN);
    expect(s.vertexShader).toMatch(/uniform vec3 [^;]*\buSolNuit\b/);
    expect(s.vertexShader).toContain(`else if ( uv.y > ${V_SOL_SEUIL.toFixed(3)} ) vColor.rgb *= uSolNuit;`);
  });
  it('`basculerNuit` passe la teinte aux sols lointains', () => {
    const s = new THREE.Scene(); s.add(new THREE.DirectionalLight());
    // retour au jour depuis une teinte de nuit : sans l'appel à `lointainNuit`, elle resterait
    lointainNuit(true);
    basculerNuit(s, { toneMappingExposure: 1 } as THREE.WebGLRenderer, false);
    expect(SOL_LOIN.value.toArray()).toEqual([1, 1, 1]); expect(FEUILLAGE_LOIN.value.toArray()).toEqual([1, 1, 1]);
  });
  it('chaque monde du soir a sa teinte : bleu sombre la nuit du festival, neige claire à Noël ; le jour la rend neutre (T170)', () => {
    const s = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer, sol = () => SOL_LOIN.value.toArray(), feu = () => FEUILLAGE_LOIN.value.toArray(); s.add(new THREE.DirectionalLight());
    eclairer(s, rendu, NOEL); const neige = sol(), givre = feu();
    // le sol sable multiplié par la teinte n'est plus chaud ; massifs et sols plus clairs que de jour comme de nuit
    expect(neige).toEqual([...NOEL.lointain!.sol]); expect(givre).toEqual([...NOEL.lointain!.feuillage]); expect(neige[2] / neige[0]).toBeGreaterThan(4);
    for (let k = 0; k < 3; k++) { expect(neige[k]).toBeGreaterThan(1); expect(givre[k]).toBeGreaterThan(1); }
    eclairer(s, rendu, NUIT); expect(sol()).toEqual([...SOL_LOIN_NUIT]); expect(feu()[2]).toBeLessThan(givre[2]);
    eclairer(s, rendu, NOEL); eclairer(s, rendu, null); expect(sol()).toEqual([1, 1, 1]); expect(feu()).toEqual([1, 1, 1]);
  });
});

describe('B363 : pas de tache étirée sous une voiture garée', () => {
  it('une voiture partagée a son contact et sa tache d\'ombre, une garée son contact seul', () => {
    const taches = (stillFrom: number) => {
      const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 0], [0xffffff, 0xffffff], stillFrom, stillFrom);
      const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 6, 0); cam.lookAt(15, 0, 0); cam.updateMatrixWorld(true);
      flotte.set(0, 15, 3, 0); flotte.set(1, 15, -3, 0);
      scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
      return (scene.getObjectByName('ombres-voitures') as THREE.InstancedMesh).count;
    };
    // ombre dynamique coupée : toute voiture est sans ombre portée par la carte, donc candidate à la tache étirée
    OMBRE_CENTRE.on = false;
    // témoin : sans voiture garée, deux taches par voiture
    expect(taches(2)).toBe(4);
    expect(taches(1)).toBe(3);
  });
});
