// Feuillage des arbres d'alignement (T80). Une couronne est un amas de lobes ; chaque lobe a un cœur opaque (qui masque ce qui est
// derrière lui, sans rien coûter au remplissage) et un « halo » : une couronne de feuilles tournée vers la caméra, à alpha testé,
// dont seul le pourtour dépasse du cœur. Le contour est donc déchiqueté et troué de ciel, l'intérieur reste opaque.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SH } from '../soleil';
import { VENT, ventBloc } from '../saison';
import { rng } from './outils';

type Lobe = [x: number, y: number, z: number, R: number];
/** Près (≤ 36 m) : 8 lobes, chacun son cœur (20 triangles) et son halo en anneau (16). Même encombrement qu'avant (4,5 à 12,5 m). */
const PRES: Lobe[] = [[0.2, 10.0, 0, 2.5], [2.4, 7.9, 0.8, 2.5], [-2.2, 8.2, 1.4, 2.4], [-0.8, 7.6, -2.5, 2.5], [1.5, 8.5, -1.9, 2.2], [-2.7, 6.5, -0.7, 1.8], [2.3, 6.3, -1.3, 1.8], [0.3, 6.5, 2.5, 1.9]];
/** Loin : un seul cœur (20 triangles) et 3 halos pleins (6 triangles chacun) : le sommet et deux flancs opposés (4 halos coûtaient
 *  un quart de remplissage en plus pour un contour à peine plus bosselé). */
const LOIN: Lobe[] = [[0.1, 9.6, 0, 3.0], [2.1, 7.3, 1.3, 3.1], [-2.3, 7.5, -0.9, 3.1]];
const COEUR_LOIN: Lobe[] = [[0, 8.0, 0, 3.9]];
const CENTRE = 7.4, HALO = 1.3, TROU = 0.64;   // hauteur du centre de la couronne ; rayons extérieur et intérieur du halo, en rayons de lobe
const h3 = (x: number, y: number, z: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
/** Teinte d'un point du feuillage (linéaire) : dessous de la couronne et dessous de chaque lobe sombres, sommets clairs. */
function teinte(y: number, dyLobe: number, ton: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, (y - 4.8) / 6.4)), l = Math.min(1, Math.max(0, (dyLobe + 0.7) / 1.3));
  const k = (0.6 + 0.4 * t * (2 - t)) * (0.6 + 0.4 * l * l * (3 - 2 * l)) * ton;
  return [0.2 * k, 0.31 * k, 0.07 * k];
}
const ton = (li: number) => 0.86 + 0.26 * h3(li, 1, 2);

/** Cœurs opaques : un icosaèdre bosselé par lobe (20 triangles), normales mêlées entre le lobe et la couronne entière. */
export function coeurs(loin = false): THREE.BufferGeometry {
  const c0 = new THREE.Vector3(0, CENTRE, 0), v = new THREE.Vector3(), nl = new THREE.Vector3(), nc = new THREE.Vector3();
  return mergeGeometries((loin ? COEUR_LOIN : PRES).map(([cx, cy, cz, R], li) => {
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); nl.copy(v).normalize();
      // bosses : le même déplacement pour les sommets confondus (positions arrondies), sinon le volume s'ouvrirait
      const k = 0.9 * (1 - 0.12 * h3(Math.round(v.x * 50) + li * 7, Math.round(v.y * 50), Math.round(v.z * 50)));
      const dy = v.y * k; v.multiplyScalar(R * k); if (loin) v.y *= 0.92;
      v.x += cx; v.y += cy; v.z += cz; p.setXYZ(i, v.x, v.y, v.z);
      nc.copy(v).sub(c0).normalize(); nl.lerp(nc, 0.4).normalize(); n.setXYZ(i, nl.x, nl.y, nl.z);
      col.set(teinte(v.y, loin ? (v.y - 8) / 3.4 : dy, loin ? 1 : ton(li)), i * 3);
      uv.setXY(i, uv.getX(i) * R * 0.9, uv.getY(i) * R * 0.5);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }))!;
}

/** Halos : par lobe, un octogone tourné vers la caméra par le vertex shader (anneau de 16 triangles près, le cœur du lobe en
 *  bouche le trou ; plein de 6 triangles loin). `position` : le centre du lobe pour tous ses sommets ; `normal` détourné :
 *  (écart à droite, écart en haut, rayon du lobe), en mètres. */
export function halos(loin = false): THREE.BufferGeometry {
  const N = 8, pos: number[] = [], off: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  (loin ? LOIN : PRES).forEach(([cx, cy, cz, R], li) => {
    const b = pos.length / 3, rot = h3(li, 5, loin ? 3 : 0) * 6.283, tr = h3(li, 9, 4) * 6.283, mir = h3(li, 2, 8) < 0.5 ? -1 : 1;
    for (const rad of loin ? [HALO] : [TROU, HALO]) for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, ox = Math.cos(a + rot) * rad * R, oy = Math.sin(a + rot) * rad * R;
      pos.push(cx, cy, cz); off.push(ox, oy, R); col.push(...teinte(cy + oy, oy / R, ton(li)));
      uv.push(0.5 + 0.5 * rad / HALO * Math.cos(a + tr) * mir, 0.5 + 0.5 * rad / HALO * Math.sin(a + tr));
    }
    if (loin) for (let i = 1; i < N - 1; i++) idx.push(b, b + i, b + i + 1);
    else for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(b + i, b + N + i, b + N + j, b + i, b + N + j, b + j); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(off, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); return g;
}

/** Texture du feuillage (512 px, RGBA). Couleur, répétable : petites feuilles claires, moyennes et sombres sur des creux d'ombre
 *  (grain fin : une feuille ≈ 12 px ≈ 18 cm sur un halo), multipliée par la couleur du sommet ; les cœurs ne lisent qu'elle.
 *  Alpha : la découpe d'un halo, pleine au centre, bord bosselé fait de feuilles pointues, troué de ciel près du bord. Les deux
 *  sont peintes à part puis réunies, pour que la couleur existe aussi sous l'alpha nul (sinon liseré noir au filtrage). */
export function texFeuilles(): THREE.DataTexture {
  const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true })!; };
  const feuille = (g: CanvasRenderingContext2D, x: number, y: number, a: number, L: number) => {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.62, L, 0); g.quadraticCurveTo(0, L * 0.62, -L, 0); g.fill(); g.restore(); };
  const c = mk(), r = rng(93); c.fillStyle = '#5a644c'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, a = r() * 6.283, L = 5 + r() * 4, k = r(), m = 0.5 + 0.5 * Math.sin(x * 0.0245 + 1.3) * Math.sin(y * 0.0368 + 0.4);
    // masses : des plages de ~1 m où les feuilles claires dominent, d'autres où l'ombre gagne
    c.fillStyle = k < 0.12 + 0.22 * m ? '#e4e9c6' : k < 0.72 ? '#b6c29c' : '#77845f';
    for (const dx of x < 12 ? [0, S] : x > S - 12 ? [0, -S] : [0]) for (const dy of y < 12 ? [0, S] : y > S - 12 ? [0, -S] : [0]) feuille(c, x + dx, y + dy, a, L); }
  const m = mk(), q = rng(41), ph = [q() * 6.3, q() * 6.3, q() * 6.3];
  const bord = (a: number) => S / 2 * (0.66 + 0.07 * Math.sin(a * 2 + ph[0]) + 0.06 * Math.sin(a * 3 + ph[1]) + 0.04 * Math.sin(a * 5 + ph[2])) / HALO * 1.38;
  m.fillStyle = '#000'; m.fillRect(0, 0, S, S); m.fillStyle = '#fff';
  m.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.283, b = bord(a) * 0.93; m.lineTo(S / 2 + Math.cos(a) * b, S / 2 + Math.sin(a) * b); } m.fill();
  // feuilles du bord : serrées sur le contour, quelques rameaux qui s'en échappent
  for (let i = 0; i < 1500; i++) { const a = q() * 6.283, e = q(), d = Math.min(S / 2 * 0.955, bord(a) * (0.9 + 0.2 * e * e + (i % 9 ? 0 : 0.12 * q())));
    feuille(m, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a + (q() - 0.5) * 2.4, 6 + q() * 5); }
  // trous de ciel entre les rameaux, plus nombreux vers le bord
  m.fillStyle = '#000';
  for (let i = 0; i < 150; i++) { const a = q() * 6.283, d = bord(a) * (0.7 + 0.32 * Math.sqrt(q())); feuille(m, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, q() * 6.283, 3 + q() * 5); }
  const C = c.getImageData(0, 0, S, S).data, M = m.getImageData(0, 0, S, S).data, px = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S * 4; i += 4) { px[i] = C[i]; px[i + 1] = C[i + 1]; px[i + 2] = C[i + 2]; px[i + 3] = M[i]; }
  c.canvas.width = c.canvas.height = m.canvas.width = m.canvas.height = 0;
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** Matériaux du feuillage : celui des cœurs (opaque) et celui des halos, tous deux éclairés par sommet (le soleil ne bouge pas :
 *  soleil et ciel de `ciel.ts` recalculés dans le vertex shader, comme le ferait un matériau Lambert, puis un fragment réduit à
 *  texture × couleur ; c'est ce qui paie le remplissage des halos). Le vertex shader des halos pose chaque sommet dans le plan qui
 *  passe par le centre de son lobe face à la caméra (repère tiré de la direction lobe → caméra : tourner la caméra sur place ne
 *  bouge rien), lui donne la normale de la boule du lobe vue de face (le halo s'éclaire comme le cœur qu'il prolonge), puis applique le
 *  vent de T49. `ht` : lumière qui traverse les feuilles du pourtour de la couronne (pas celui de chaque lobe : des anneaux
 *  clairs se dessinaient), forte à contre-jour. Alpha testé avec « alpha to coverage » : le bord est lissé par le MSAA du
 *  contexte, sans tri ni mélange. */
export function matFeuillage(): { coeur: THREE.MeshBasicMaterial; halo: THREE.MeshBasicMaterial } {
  const map = texFeuilles(), f = (v: number) => v.toFixed(4);
  const n = Math.hypot(SH.dx * SH.k, 1, SH.dy * SH.k), sol = `vec3( ${f(-SH.dx * SH.k / n)}, ${f(1 / n)}, ${f(SH.dy * SH.k / n)} )`;
  // soleil #ffe9c8 × 2,7 et hémisphère #d0dcf2 / #a8946e × 0,5 (linéaire), divisés par π : les valeurs de `ciel.ts`
  // une feuille laisse passer la lumière : la face tournée à l'opposé du soleil en reçoit un tiers, jaunie (sinon le contre-jour est noir)
  const lum = (nm: string) => `( vec3( 0.8594, 0.6996, 0.4968 ) * max( dot( ${nm}, ${sol} ), 0.0 ) + vec3( 0.30, 0.26, 0.10 ) * max( -dot( ${nm}, ${sol} ), 0.0 ) + mix( vec3( 0.0624, 0.0471, 0.0248 ), vec3( 0.1004, 0.1140, 0.1413 ), 0.5 + 0.5 * ${nm}.y ) )`;
  const coeur = new THREE.MeshBasicMaterial({ map, vertexColors: true });
  coeur.onBeforeCompile = sh => {
    sh.uniforms.uVent = VENT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVent;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	vec3 hn = normal;
	#ifdef USE_INSTANCING
	  hn = mat3( instanceMatrix ) * hn;
	#endif
	hn = normalize( hn ); vColor.rgb *= ${lum('hn')};
` + ventBloc(4.6, 8, 0.42, 0.07, 0.12, 1, 0.02));
  };
  coeur.customProgramCacheKey = () => 't80-coeurs';
  const halo = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true });
  halo.onBeforeCompile = sh => {
    sh.uniforms.uVent = VENT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVent;')
      .replace('#include <project_vertex>', `
	vec4 hc = vec4( position, 1.0 ); vec3 hk3 = position - vec3( 0.0, ${f(CENTRE)}, 0.0 ); float hs = 1.0, ha = 0.0;
	#ifdef USE_INSTANCING
	  hc = instanceMatrix * hc; hk3 = mat3( instanceMatrix ) * hk3; hs = length( instanceMatrix[1].xyz );
	  ha = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.2832;
	#endif
	vec3 hw = ( modelMatrix * hc ).xyz, hv = normalize( cameraPosition - hw );
	vec3 hr = normalize( vec3( hv.z, 0.0, -hv.x ) ), hu = cross( hv, hr );
	vec2 ho = vec2( cos( ha ) * normal.x - sin( ha ) * normal.y, sin( ha ) * normal.x + cos( ha ) * normal.y );
	vec3 hd = ( hr * ho.x + hu * ho.y ) / normal.z;
	float hq = length( ho ) / normal.z;
	vec3 hp = position + vec3( ho.x, ho.y, 0.0 );
	vec4 mvPosition = viewMatrix * vec4( hw + hd * normal.z * hs + hv * ( fract( position.y * 7.31 ) - 0.5 ) * 0.3, 1.0 );
	vec3 hn = normalize( mix( normalize( hd / max( hq, 1.0 ) + hv * sqrt( max( 0.0, 1.0 - hq * hq ) ) ), normalize( hk3 ), 0.4 ) ), hx = hk3 - hv * dot( hk3, hv );
	float hb = max( 0.0, dot( -hv, ${sol} ) );
	float ht = smoothstep( 0.85, 1.3, hq ) * smoothstep( 0.0, 0.8, dot( normalize( hd ), normalize( hx + hd * 0.6 ) ) ) * ( 0.15 + 0.6 * hb * hb );
	vColor.rgb *= ${lum('hn')} + ht * vec3( 1.15, 1.05, 0.5 );
	gl_Position = projectionMatrix * mvPosition;
` + ventBloc(4.6, 8, 0.42, 0.07, 0.12, 1, 0, 'hp'));
  };
  halo.customProgramCacheKey = () => 't80-halos';
  return { coeur, halo };
}
