// L'Assaut (T1461) : l'image finale, à un seul endroit pour le décor, le ciel, les soldats, les armes et les effets.
// Courbe de film puis étalonnage retenu (ombres froides, hautes lumières neutres). Aucun import : tools/assaut/ et les tests le lisent aussi.
// Emploi : `uniforms: { ...IMAGE }`, `${GLSL_IMAGE}` avant `main`, `${SORTIE_IMAGE}` à la fin de `main` à la place de tonemapping_fragment et colorspace_fragment.
// La couleur entre linéaire et sort prête pour l'écran : ni courbe de Three.js ni conversion sRVB après elle.
type V3 = readonly [number, number, number];

/** Étalonnage : exposition de base, contraste (part de courbe en S), saturation, teinte des ombres et des hautes lumières (à l'écran). */
export const ETALON = { expo: 0.92, contraste: 0.34, saturation: 1, ombres: [0.965, 1, 1.045] as V3, clairs: [1.035, 1, 0.94] as V3 };
/** Lumières linéaires de la cour : soleil presque blanc, ombre remplie par le ciel, renvoi de la pierre pâle. Cuites dans le paquet : recuire après un changement. */
export const LUMIERES = { soleil: [2.5, 2.2, 1.78] as V3, ciel: [0.4, 0.5, 0.66] as V3, renvoi: [0.36, 0.33, 0.28] as V3 };
/** Part de ces lumières reçue par un soldat : plus sombre que la pierre, il se détache à 40 m. */
export const SOLDAT = 0.52;
/** Uniforme partagé par référence. `uExpoAs` : l'œil qui s'habitue (le décor le règle à chaque image : plus haut à l'ombre, plus bas en plein soleil). */
export const IMAGE: { uExpoAs: { value: number } } = { uExpoAs: { value: 1 } };

const f = (v: number): string => v.toFixed(4), v3 = (v: V3): string => `vec3(${v.map(f).join(', ')})`;
/** `imageAs(c)` : linéaire vers écran, sans puissance (la courbe contient déjà le gamma). */
export const GLSL_IMAGE = /* glsl */`
uniform float uExpoAs;
vec3 imageAs(vec3 c) {
  c = max(c * (uExpoAs * ${f(ETALON.expo)}) - .004, 0.);
  c = (c * (6.2 * c + .5)) / (c * (6.2 * c + 1.7) + .06);
  c = mix(c, c * c * (3. - 2. * c), ${f(ETALON.contraste)});
  float l = dot(c, vec3(.299, .587, .114));
  return mix(vec3(l), c, ${f(ETALON.saturation)}) * mix(${v3(ETALON.ombres)}, ${v3(ETALON.clairs)}, l);
}`;
export const SORTIE_IMAGE = 'gl_FragColor.rgb = imageAs(gl_FragColor.rgb);';

/** La même courbe côté calcul, pour une couleur posée après elle (brouillard de Three.js, affichage). */
export function versEcran([r, g, b]: V3, expo = 1): [number, number, number] {
  const q = [r, g, b].map(v => { const c = Math.max(v * expo * ETALON.expo - 0.004, 0), e = (c * (6.2 * c + 0.5)) / (c * (6.2 * c + 1.7) + 0.06); return e + (e * e * (3 - 2 * e) - e) * ETALON.contraste; }), l = q[0] * 0.299 + q[1] * 0.587 + q[2] * 0.114;
  return q.map((c, k) => (l + (c - l) * ETALON.saturation) * (ETALON.ombres[k] + (ETALON.clairs[k] - ETALON.ombres[k]) * l)) as [number, number, number];
}
