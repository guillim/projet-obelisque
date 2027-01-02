// T1441, expérience éteinte par défaut, `?pellicule` dans l'adresse : une passe plein écran « pellicule ». La scène est dessinée en lumière
// linéaire dans une cible demi-flottante à 4 échantillons, puis une seule composition pose le halo lumineux, la courbe de tons du jeu
// (`glslTons`), une vignette et un grain. Sans le drapeau rien d'ici ne sert : ni cible, ni programme, ni texte de nuanceur changé.
//
// Le jeu a été réglé à l'écran, après sa courbe de tons : ce qui s'y mêlait en couleurs d'écran (brume, horizon peint, lueurs
// additives, taches d'ombre, reflet des flaques) est ramené ici en lumière de scène par l'inverse de la courbe (`scene`).
import './elague';
import * as THREE from 'three';
import { glslTons, TONS } from './soleil';

export const PELLICULE = typeof location !== 'undefined' && /[?&]pellicule(?:=1)?(?:&|$)/.test(location.search);

/** Réglages à l'œil ; le jour et la nuit se distinguent à l'exposition, comme dans `glslTons`. Seuil et genou : luminance exposée. */
export const PELLICULE_REGLAGE = { halo: { jour: 0.05, nuit: 1 }, seuil: { jour: 1.15, nuit: 0.38 }, genou: 0.3, plafond: 6, etale: 0.85, chaud: [1.08, 0.98, 0.84], vignette: 0.16, grain: 0.014, niveaux: 4, echantillons: 4 };

const LUMA = [0.3, 0.59, 0.11], f = (v: number): string => v.toFixed(5), v3 = (a: readonly number[]): string => `vec3( ${a.map(f).join(', ')} )`;
const borne = (v: number): number => Math.min(1, Math.max(0, v));
/** L'inverse de `tons` : couleur linéaire de l'écran → lumière linéaire de la scène, à l'exposition `expo`. Le blanc d'écran, atteint à
 *  l'infini seulement, est borné. Jumelle du GLSL `scene` ci-dessous. */
export function inverse(y: readonly number[], expo: number): number[] {
  const j = borne(expo * 2 - 1), jd = borne(expo * 4 - 4), k = TONS.contrasteNuit + (TONS.contraste - TONS.contrasteNuit) * j;
  let n = [...y], lf = 0;
  for (let i = 0; i < 3; i++) { lf = n[0] * LUMA[0] + n[1] * LUMA[1] + n[2] * LUMA[2]; const t = borne(lf / TONS.plein);
    n = y.map((v, c) => { const fr = TONS.froid[c] + (TONS.dore.froid[c] - TONS.froid[c]) * jd, ch = TONS.chaud[c] + (TONS.dore.chaud[c] - TONS.chaud[c]) * jd; return v / (1 - j + j * (fr + (ch - fr) * t)); }); }
  lf = n[0] * LUMA[0] + n[1] * LUMA[1] + n[2] * LUMA[2];
  let fa = 1;
  for (let i = 0; i < 8; i++) { const l = lf / fa, q = Math.max(1 - l / TONS.genou, 0); fa = Math.sqrt(fa * (1 - k + k * Math.sqrt(l + TONS.pied * q * q))); }
  n = n.map(v => v / fa);
  const np = Math.min(Math.max(...n), 0.98), d = 1 - 0.76;
  if (np > 0.76) { const pic = d * d / (1 - np) - d + 0.76, g = 1 - 1 / (0.15 * (pic - np) + 1); n = n.map(v => Math.max(Math.min(v, np) - np * g, 0) / (1 - g) * pic / np); }
  const bas = Math.min(...n), pied = bas < 0.04 ? 0.4 * Math.sqrt(Math.max(bas, 0)) - bas : 0.04;
  return n.map(v => (v + pied) / expo);
}
const D = TONS.dore;
/** `scene( y )` : la même chose par pixel, pour les seuls matériaux qui peignent une couleur d'écran (`toneMapped: false`) et les flaques. */
const INVERSE_GLSL = `vec3 scene( vec3 y ) {
	float e = toneMappingExposure, j = clamp( e * 2.0 - 1.0, 0.0, 1.0 ), jd = clamp( e * 4.0 - 4.0, 0.0, 1.0 ), k = mix( ${f(TONS.contrasteNuit)}, ${f(TONS.contraste)}, j ), lf = 0.0, fa = 1.0;
	vec3 n = y, fr = mix( ${v3(TONS.froid)}, ${v3(D.froid)}, jd ), ch = mix( ${v3(TONS.chaud)}, ${v3(D.chaud)}, jd );
	for ( int i = 0; i < 3; i ++ ) { lf = dot( n, ${v3(LUMA)} ); n = y / mix( vec3( 1.0 ), mix( fr, ch, clamp( lf * ${f(1 / TONS.plein)}, 0.0, 1.0 ) ), j ); }
	lf = dot( n, ${v3(LUMA)} );
	for ( int i = 0; i < 8; i ++ ) { float l = lf / fa, q = max( 1.0 - l * ${f(1 / TONS.genou)}, 0.0 ); fa = sqrt( fa * ( 1.0 - k + k * sqrt( l + ${f(TONS.pied)} * q * q ) ) ); }
	n /= fa;
	float np = min( max( n.r, max( n.g, n.b ) ), 0.98 );
	if ( np > 0.76 ) { float pic = 0.0576 / ( 1.0 - np ) + 0.52, g = 1.0 - 1.0 / ( 0.15 * ( pic - np ) + 1.0 ); n = max( min( n, vec3( np ) ) - np * g, vec3( 0.0 ) ) / ( 1.0 - g ) * pic / np; }
	float bas = min( n.r, min( n.g, n.b ) );
	return ( n + ( bas < 0.04 ? 0.4 * sqrt( max( bas, 0.0 ) ) - bas : 0.04 ) ) / e;
}`;
/** La vraie courbe, sous un autre nom : dans les matériaux `CustomToneMapping` ne fait alors plus rien. */
export const COURBE_GLSL = glslTons().replace('CustomToneMapping', 'courbe');
export const TONS_NEUTRES = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/** Texte à lire à la place de `avant` quand le drapeau est mis ; `avant` au caractère près sinon. */
export const siPellicule = (avant: string, apres: string): string => PELLICULE ? apres : avant;
/** La brume se mêlait à l'écran ; en lumière de scène la même part donnerait un voile laiteux : elle est ramenée par l'exposant de la courbe. */
export const voileLineaire = (k: string): string => siPellicule(k, `pow( ${k}, fogNear < 0.0 ? 1.47 : 2.1 )`);

let cible: THREE.WebGLRenderTarget | null = null, niveaux: THREE.WebGLRenderTarget[] = [];
let quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, plan: THREE.Scene, oeil: THREE.Camera, reduit: THREE.ShaderMaterial, monte: THREE.ShaderMaterial, compose: THREE.ShaderMaterial;
const taille = new THREE.Vector2(), brume = new THREE.Color();
let image = 0;

/** À appeler avant la compilation du premier nuanceur et la création de la scène. La cible reste posée : tout ce que le préchauffage compile
 *  et dessine l'est ainsi pour elle. `isXRRenderTarget` : seul moyen, dans Three.js 0.187, de garder dans une cible la marque
 *  `TONE_MAPPING` et l'uniforme d'exposition, à quoi les nuanceurs reconnaissent une couleur de scène d'une couleur d'écran, et la nuit du jour. */
export function preparerPellicule(renderer: THREE.WebGLRenderer): void {
  const blocs = THREE.ShaderChunk as unknown as Record<string, string>;
  blocs.colorspace_pars_fragment += `\n#ifndef TONE_MAPPING\nuniform float toneMappingExposure;\n#endif\n${INVERSE_GLSL}`;
  // Mélange additif : la part `a` d'une couleur d'écran valait environ a² une fois en lumière de scène
  blocs.colorspace_fragment = `#ifndef TONE_MAPPING\n\tgl_FragColor.rgb = scene( max( gl_FragColor.rgb, vec3( 0.0 ) ) );\n#endif\n#ifdef PELLICULE_LUEUR\n\tgl_FragColor.rgb *= gl_FragColor.a;\n#endif\n${blocs.colorspace_fragment}`;
  const poser = THREE.Material.prototype.setValues;
  THREE.Material.prototype.setValues = function (v) { poser.call(this, v); if (v?.blending === THREE.AdditiveBlending) this.defines = { ...this.defines, PELLICULE_LUEUR: '' }; };

  const flottant = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), type = flottant ? THREE.HalfFloatType : THREE.UnsignedByteType;
  if (!flottant) console.warn('pellicule : cible demi-flottante refusée, RGBA8');
  cible = new THREE.WebGLRenderTarget(4, 4, { type, samples: PELLICULE_REGLAGE.echantillons, colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: false, depthBuffer: true, stencilBuffer: false, resolveDepthBuffer: false });
  (cible as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  niveaux = Array.from({ length: PELLICULE_REGLAGE.niveaux }, () => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, generateMipmaps: false }));

  const R = PELLICULE_REGLAGE, sommet = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
  const passe = (name: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, toneMapped = false): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({ name, vertexShader: sommet, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped });
  // quatre lectures entre les texels ; au premier niveau (la scène, réduite quatre fois), seuil doux et moyenne qui calme les points isolés
  reduit = passe('pellicule-reduit', `uniform sampler2D tA; uniform vec2 uPas; uniform vec3 uSeuil; varying vec2 vUv;
vec4 lire( vec2 d ) { vec3 c = texture2D( tA, vUv + d * uPas ).rgb; if ( uSeuil.z <= 0.0 ) return vec4( c, 1.0 );
	c = min( max( c, vec3( 0.0 ) ) * uSeuil.z, vec3( ${f(R.plafond)} ) ); float l = max( c.r, max( c.g, c.b ) ), g = clamp( l - uSeuil.x + uSeuil.y, 0.0, 2.0 * uSeuil.y );
	c *= max( g * g / ( 4.0 * uSeuil.y ), l - uSeuil.x ) / max( l, 1e-4 ); float p = 1.0 / ( 1.0 + l ); return vec4( c * p, p ); }
void main() { vec4 s = lire( vec2( -1.0 ) ) + lire( vec2( 1.0, -1.0 ) ) + lire( vec2( -1.0, 1.0 ) ) + lire( vec2( 1.0 ) ); gl_FragColor = vec4( s.rgb / s.a, 1.0 ); }`,
  { tA: { value: null }, uPas: { value: new THREE.Vector2() }, uSeuil: { value: new THREE.Vector3() } });
  monte = passe('pellicule-monte', `uniform sampler2D tA; uniform vec2 uPas; varying vec2 vUv;
void main() { gl_FragColor = vec4( ( texture2D( tA, vUv - uPas ).rgb + texture2D( tA, vUv + uPas ).rgb + texture2D( tA, vUv + vec2( uPas.x, -uPas.y ) ).rgb + texture2D( tA, vUv + vec2( -uPas.x, uPas.y ) ).rgb ) * ${f(R.etale / 4)}, 1.0 ); }`,
  { tA: { value: null }, uPas: { value: new THREE.Vector2() } });
  monte.transparent = true; monte.blending = THREE.CustomBlending; monte.blendSrc = monte.blendDst = THREE.OneFactor;
  compose = passe('pellicule', `uniform sampler2D tScene; uniform sampler2D tHalo; uniform float uHalo; uniform float uImage; uniform float uFormat; varying vec2 vUv;
${COURBE_GLSL}
void main() {
	vec2 p = vUv - 0.5; p.x *= mix( 1.0, uFormat, 0.35 );
	vec3 c = max( texture2D( tScene, vUv ).rgb, vec3( 0.0 ) ) + texture2D( tHalo, vUv ).rgb * ${v3(R.chaud)} * ( uHalo / toneMappingExposure );
	c = sRGBTransferOETF( vec4( courbe( c ), 1.0 ) ).rgb;
	c *= 1.0 - ${f(R.vignette)} * smoothstep( 0.12, 0.75, dot( p, p ) * 2.0 );
	vec3 q = fract( gl_FragCoord.xyx * 0.1031 + uImage ); q += dot( q, q.yzx + 33.33 ); float l = dot( c, ${v3(LUMA)} );
	gl_FragColor = vec4( c + ( fract( ( q.x + q.y ) * q.z ) - 0.5 ) * ${f(2 * R.grain)} * ( 1.0 - 0.6 * l ), 1.0 );
}`, { tScene: { value: null }, tHalo: { value: null }, uHalo: { value: 0 }, uImage: { value: 0 }, uFormat: { value: 1 } }, true);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  quad = new THREE.Mesh(geo, compose); quad.frustumCulled = false; plan = new THREE.Scene(); plan.add(quad); plan.matrixWorldAutoUpdate = false; oeil = new THREE.Camera();
  accorder(renderer);
}

/** La cible et ses réductions à la taille de la toile (elle change avec la finesse), puis la cible posée. */
function accorder(renderer: THREE.WebGLRenderer): void {
  renderer.getDrawingBufferSize(taille); const { x, y } = taille;
  if (cible!.width !== x || cible!.height !== y) { cible!.setSize(x, y);
    for (let i = 0; i < niveaux.length; i++) niveaux[i].setSize(Math.max(1, x >> i + 2), Math.max(1, y >> i + 2)); }
  renderer.setRenderTarget(cible);
}
function passer(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, vers: THREE.WebGLRenderTarget | null): void { quad.material = m; renderer.setRenderTarget(vers); renderer.render(plan, oeil); }

/** L'image du jeu : `renderer.render` tout court sans le drapeau. */
export function tracer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  if (!cible) { renderer.render(scene, camera); return; }
  const R = PELLICULE_REGLAGE, expo = renderer.toneMappingExposure, fog = scene.fog, j = borne(expo * 2 - 1), auto = renderer.info.autoReset, net = renderer.autoClear;
  accorder(renderer);
  // la couleur de la brume est une couleur d'écran : ramenée en lumière de scène le temps de l'image
  if (fog) { brume.copy(fog.color); const c = inverse([brume.r, brume.g, brume.b], expo); fog.color.setRGB(c[0], c[1], c[2]); }
  try { renderer.render(scene, camera); } finally { if (fog) fog.color.copy(brume); }
  // les passes s'ajoutent au compte d'appels de la scène, sans le remettre à zéro
  renderer.info.autoReset = false; renderer.autoClear = false;
  for (let i = 0; i < niveaux.length; i++) { const de = i ? niveaux[i - 1] : cible; reduit.uniforms.tA.value = de.texture; reduit.uniforms.uPas.value.set(1 / de.width, 1 / de.height).multiplyScalar(i ? 0.5 : 1);
    reduit.uniforms.uSeuil.value.set(R.seuil.nuit + (R.seuil.jour - R.seuil.nuit) * j, R.genou, i ? 0 : expo); passer(renderer, reduit, niveaux[i]); }
  for (let i = niveaux.length - 1; i > 0; i--) { monte.uniforms.tA.value = niveaux[i].texture; monte.uniforms.uPas.value.set(0.5 / niveaux[i].width, 0.5 / niveaux[i].height); passer(renderer, monte, niveaux[i - 1]); }
  const u = compose.uniforms; u.tScene.value = cible.texture; u.tHalo.value = niveaux[0].texture; u.uHalo.value = R.halo.nuit + (R.halo.jour - R.halo.nuit) * j; u.uImage.value = (image = (image + 1) % 64) * 0.618; u.uFormat.value = taille.x / taille.y;
  passer(renderer, compose, null);
  renderer.info.autoReset = auto; renderer.autoClear = net; renderer.setRenderTarget(cible);
}
/** Lobe chaud de la brume en lumière de scène : rapport des deux couleurs d'écran une fois ramenées (jour seulement). */
export const rapportScene = (a: readonly number[], b: readonly number[]): number[] => { const x = inverse(a, TONS.expo), y = inverse(b, TONS.expo); return x.map((v, i) => v / y[i] - 1); };
