// Usure et saison de la place (T16 D-5 ; été depuis T36) : patine des guérites et des balustrades (croûtes noires, coulures, mousse),
// arbres en feuilles, tags abstraits, drapeaux tricolores animés (grues et horizon de la ville : lointain.ts, T40).
// Artifices de fluidité : la salissure est lue dans une petite texture de motif (256 × 128, période 6 m) placée par la position
// dans le shader, la quantité par objet passe par un attribut (instancié pour les guérites) ; les arbres ont un bois léger et des
// couronnes opaques à deux niveaux de détail (aucune carte à alpha) ; drapeaux et mâts tiennent en un draw call, la houle des drapeaux est dans le vertex shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneShader } from './pierre';

type G = CanvasRenderingContext2D;
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w: number, h: number, draw: (g: G, w: number, h: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Patine : croûtes noires, coulures sous les couronnements, mousse et algues au pied ----------

// Motif de salissure précalculé, période 6 × 6 m, sans couture (revue de D-5 : plus de rideaux de sinus réguliers).
// R = champ de croûte : bruit fractal périodique étiré à la verticale (taches et traînées irrégulières) ;
// G = longueur des coulures, B = leur force : ~70 coulures de largeur, longueur et force tirées au hasard, qui se recouvrent,
// et dont la force varie le long de la coulure (bruit), pour qu'aucune ne soit une bande régulière.
let grimeTex: THREE.DataTexture | null = null;
function grimeMap(): THREE.DataTexture {
  if (grimeTex) return grimeTex;
  const W = 256, H = 128, d = new Uint8Array(W * H * 4), r = rng(13);
  // bruit de valeur périodique (grille gx × gy qui se referme), lissé
  const lattice = (gx: number, gy: number) => { const v = Array.from({ length: gx * gy }, () => r());
    return (u: number, w: number) => { const x = u * gx, y = w * gy, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (i: number, j: number) => v[((j % gy + gy) % gy) * gx + ((i % gx) + gx) % gx];
      return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; }; };
  // champ de croûte en traînées verticales : bruit fin en x presque constant en y (colonnes de ruissellement), modulé par un
  // bruit large (zones plus ou moins encrassées) ; aucune tache ronde
  const cols = [lattice(40, 1), lattice(90, 2), lattice(180, 3)], wide = lattice(6, 2), ampc = [0.5, 0.32, 0.18];
  const len = new Float32Array(W), str = new Float32Array(W);
  for (let k = 0; k < 70; k++) {
    const cx = r() * W, wd = 0.8 + Math.pow(r(), 2) * 6, L = Math.pow(r(), 1.6), S = 0.35 + r() * 0.65;
    for (let dx = -Math.ceil(wd * 2); dx <= Math.ceil(wd * 2); dx++) { const x = ((Math.round(cx) + dx) % W + W) % W, pr = Math.exp(-(dx * dx) / (wd * wd));
      if (pr * S > str[x]) { str[x] = pr * S; len[x] = L * (0.7 + 0.3 * pr); } }
  }
  const along = lattice(64, 12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H; let n = 0; for (let o = 0; o < 3; o++) n += cols[o](u, v) * ampc[o];
    n = n * (0.55 + 0.6 * wide(u, v)) - 0.08;
    const i = (y * W + x) * 4;
    d[i] = Math.round(Math.min(1, Math.max(0, (n - 0.5) * 1.8 + 0.5)) * 255);
    d[i + 1] = Math.round(len[x] * 255);
    d[i + 2] = Math.round(Math.min(1, str[x] * (0.55 + 0.7 * along(u, v))) * 255); d[i + 3] = 255;
  }
  grimeTex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); grimeTex.wrapS = grimeTex.wrapT = THREE.RepeatWrapping;
  grimeTex.magFilter = THREE.LinearFilter; grimeTex.minFilter = THREE.LinearMipmapLinearFilter; grimeTex.generateMipmaps = true; grimeTex.needsUpdate = true;
  return grimeTex;
}

/**
 * Matériau de pierre patinée. La géométrie porte `aSoot` (vec2 : quantité de salissure 0…1, graine) par sommet ou par instance.
 * `tops` : hauteurs (repère de l'objet) des dessous de corniches d'où partent les coulures ; `foot` : hauteur de la mousse au pied.
 * Pierre noircie (s élevé) : croûte noire dans les parties abritées (sous les corniches) et en taches, pierre grise délavée
 * ailleurs, et les coulures de pluie y sont PLUS CLAIRES (l'eau lave la suie). Pierre propre : coulures grises légères.
 * Revue T7 : sous la patine, la pierre de taille (teinte par bloc, joints d'appareil, `pierre.ts`) sauf sur la peinture et les
 * vitres ; occlusion ambiante calculée sur la hauteur (pied du mur, bande sous le premier dessous de corniche `tops[0]`).
 */
export function grimeMaterial(params: THREE.MeshLambertMaterialParameters, tops: number[], foot: number, key: string): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial(params);
  const T = tops.map(t => t.toFixed(3));
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSoot;\nvarying vec2 vSoot;\nvarying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSoot = aSoot; vLoc = position;');
    sh.uniforms.grimeMap = { value: grimeMap() };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSoot;\nvarying vec3 vLoc;\nuniform sampler2D grimeMap;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	{ float hz = vLoc.x + vLoc.z + vSoot.y * 17.0, y = vLoc.y, s = vSoot.x;
	  vec3 gm = texture2D( grimeMap, vec2( hz, y ) / 6.0 ).rgb;
	  // coulures sous chaque couronnement (longueur et force par colonne) et zone abritée juste dessous
	  float drip = 0.0, shel = 0.0;
	  ${T.map(t => `drip = max( drip, smoothstep( ${t} - 0.15 - gm.g * 2.8, ${t} - 0.05, y ) * step( y, ${t} ) ); shel = max( shel, smoothstep( ${t} - 1.1, ${t} - 0.1, y ) * step( y, ${t} ) );`).join('\n\t  ')}
	  drip *= gm.b;
	  float crust = smoothstep( 0.3, 0.7, gm.r + 0.45 * shel - 0.3 * drip ), sc = smoothstep( 0.35, 0.85, s );
	  float feet = smoothstep( ${foot.toFixed(3)}, 0.0, y );
	  float painted = step( 0.75, min( vColor.r, min( vColor.g, vColor.b ) ) );      // peinture blanche des portes : peu salie
	  vec3 base = diffuseColor.rgb, washed = mix( base, vec3( dot( base, vec3( 0.3, 0.59, 0.11 ) ) ), 0.7 ) * 0.6;
	  vec3 sooty = mix( washed, vec3( 0.04, 0.038, 0.036 ), crust * 0.94 * sc );          // croûte noire : pierre noircie seulement
	  sooty = mix( sooty, washed * 1.25, drip * 0.85 );                              // l'eau lave la suie : coulures claires
	  vec3 clean = base * ( 1.0 - 0.4 * drip - 0.08 * gm.r * shel );                 // pierre propre : coulures grises légères
	  vec3 c = mix( clean, sooty, s );
	  c = mix( c, base * ( 1.0 - 0.3 * s ), painted * 0.85 );
	  diffuseColor.rgb = mix( c, c * vec3( 0.55, 0.66, 0.42 ), feet * ( 0.25 + 0.55 * s ) * gm.r );
	  diffuseColor.rgb *= ( 0.78 + 0.22 * smoothstep( 0.0, 0.5, y ) ) * ( 1.0 - 0.22 * smoothstep( ${T[0]} - 0.45, ${T[0]} - 0.02, y ) * step( y, ${T[0]} ) ); }`);
    stoneShader(sh, '1.0', 'box', 0, 'vColor.r > 0.2 && min( vColor.r, min( vColor.g, vColor.b ) ) < 0.75');
  };
  m.customProgramCacheKey = () => 'grime-' + key;
  return m;
}
/** Pose l'attribut de salissure, constant sur toute la géométrie. */
export function setSoot(g: THREE.BufferGeometry, soot: number, seed: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = soot; a[i * 2 + 1] = seed; }
  g.setAttribute('aSoot', new THREE.BufferAttribute(a, 2)); return g;
}

/** Balustres en vase entre deux tablettes, peints sur une texture à alpha (4 balustres par 1,2 m), ombrés comme des fûts ronds. */
export function balusterTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const x = i * 32 + 16, gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      gr.addColorStop(0, '#9c8f74'); gr.addColorStop(0.35, '#eadcbc'); gr.addColorStop(0.6, '#d9c9a5'); gr.addColorStop(1, '#8c7f66');
      g.fillStyle = gr; g.beginPath();
      // profil : plinthe, panse basse, col, chapiteau
      const P: [number, number][] = [[7, 64], [7, 59], [5, 57], [8.5, 44], [8.5, 37], [3.5, 20], [3.2, 14], [6, 11], [7, 7], [7, 0]];
      P.forEach(([r, y], k) => k ? g.lineTo(x + r, y) : g.moveTo(x + r, y));
      for (let k = P.length - 1; k >= 0; k--) g.lineTo(x - P[k][0], P[k][1]);
      g.closePath(); g.fill();
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/**
 * Balustres d'une travée : un plan dans l'axe de la balustrade, texture répétée tous les 1,2 m. (Deux plans à 14 cm en D-5 :
 * le second doublait le remplissage alpha pour un relief à peine visible ; revue de coût.)
 * Repère : la travée court le long de x, de -len/2 à len/2, entre y0 et y1.
 */
export function balusterPanels(len: number, y0: number, y1: number): THREE.BufferGeometry {
  const p = new THREE.PlaneGeometry(len, y1 - y0).translate(0, (y0 + y1) / 2, 0), uv = p.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 1.2);
  return p;
}

// ---------- Arbres d'été (T36) : tronc et trois charpentières en bois, feuillage en couronne opaque ----------
// Le bois ne garde que ce qui dépasse sous la couronne (~24 triangles) ; le feuillage est un volume opaque éclairé par le soleil :
// pas de carte à alpha (leur remplissage coûtait cher en décembre), une texture de feuilles et l'ombre du cœur par sommet.

function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, sides: number): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1, true).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
  return g;
}
/** Platane : tronc et 3 charpentières droites qui entrent dans la couronne. Couleur par sommet selon la hauteur : pied sombre
 *  et verdi, écorce gris-brun, bois plus sombre vers le haut (à l'ombre du feuillage). */
export function treeWood(): THREE.BufferGeometry {
  const r = rng(77), parts: THREE.BufferGeometry[] = [];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const top = V(0.08, 3.2, 0);
  parts.push(limb(V(0, 0, 0), top, 0.3, 0.2, 5));
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + 0.4 + r() * 0.5, d = 2.2 + r() * 1.0;
    parts.push(limb(top, V(top.x + Math.cos(a) * d, top.y + 3.4 + r() * 1.2, top.z + Math.sin(a) * d), 0.15, 0.06, 3));
  }
  return mergeGeometries(parts.map(g => {
    g.deleteAttribute('uv'); const p = g.attributes.position, arr = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y < 1.2 ? 0.62 + 0.38 * y / 1.2 : Math.max(0.4, 1 - (y - 1.2) * 0.1);
      arr[i * 3] = 0.2 * k; arr[i * 3 + 1] = 0.185 * k * (y < 0.8 ? 1.06 : 1); arr[i * 3 + 2] = 0.15 * k; }   // linéaire : écorce gris-brun #7c766b
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }))!;
}
/** Couronne d'été : feuillage opaque. De près, 5 lobes bosselés (icosaèdres subdivisés une fois, 80 triangles chacun) ; `far` : un
 *  seul ellipsoïde bosselé de 48 triangles, de même encombrement (4,5 à 12,5 m de haut, ~9 m de large). Normales mêlées entre le
 *  lobe et la couronne entière (le volume se lit d'un bloc sous le soleil) ; couleur par sommet : dessous et cœur sombres, haut clair. */
export function leafCrown(far = false): THREE.BufferGeometry {
  const lobes: [number, number, number, number][] = far ? [[0, 8.2, 0, 4.4]] : [[0.2, 9.7, 0, 2.9], [2.2, 7.7, 0.7, 2.8], [-2.0, 8.0, 1.3, 2.7], [-0.7, 7.5, -2.3, 2.8], [1.3, 8.2, -1.7, 2.5]];
  const h3 = (x: number, y: number, z: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
  const c0 = new THREE.Vector3(0, 7.4, 0), v = new THREE.Vector3(), nl = new THREE.Vector3(), nc = new THREE.Vector3();
  return mergeGeometries(lobes.map(([cx, cy, cz, R], li) => {
    const g: THREE.BufferGeometry = far ? new THREE.SphereGeometry(1, 8, 4) : new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(p.count * 3), tone = 0.92 + 0.16 * h3(li, 1, 2);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); nl.copy(v).normalize();
      // bosses : le même déplacement pour les sommets confondus (positions arrondies), sinon le volume s'ouvrirait
      const k = 1 + (h3(Math.round(v.x * 50) + li * 7, Math.round(v.y * 50), Math.round(v.z * 50)) - 0.5) * (far ? 0.2 : 0.36);
      v.multiplyScalar(R * k); v.y *= 0.86; if (v.y < -R * 0.5) v.y = -R * 0.5 + (v.y + R * 0.5) * 0.35;   // dessous aplati
      v.x += cx; v.y += cy; v.z += cz; p.setXYZ(i, v.x, v.y, v.z);
      nc.copy(v).sub(c0).normalize(); nl.lerp(nc, 0.45).normalize(); n.setXYZ(i, nl.x, nl.y, nl.z);
      const t = Math.min(1, Math.max(0, (v.y - 4.8) / 6.4)), ao = (0.5 + 0.5 * t * (2 - t)) * tone;
      col[i * 3] = 0.23 * ao; col[i * 3 + 1] = 0.4 * ao; col[i * 3 + 2] = 0.08 * ao;                       // linéaire : vert de platane en été
      uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }))!;
}
/** Feuillage (128 px, répété) : amas de feuilles claires et jaunies sur des creux sombres ; multiplié par la couleur du sommet. */
export function crownTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c8d2ba'; g.fillRect(0, 0, w, h);
    const r = rng(93);
    for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, a = r() * 3.14, rx = 3 + r() * 5, ry = rx * (0.45 + r() * 0.25), k = r();
      g.fillStyle = k < 0.45 ? `rgba(36,54,30,${0.35 + r() * 0.35})` : k < 0.8 ? `rgba(255,255,236,${0.3 + r() * 0.4})` : `rgba(216,230,150,${0.4 + r() * 0.3})`;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, 7); g.fill(); } }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- Vent (T49) ----------

/** Horloge du vent (s), partagée par tous les feuillages : la scène l'avance une fois par image, rien n'est calculé par arbre. */
export const VENT = { value: 0 };
/** Fait bouger un feuillage dans le vent, tout dans le vertex shader. Le vent souffle vers l'est (+x, comme les drapeaux) : des
 *  rafales traversent la place d'ouest en est (11 s, ~125 m), chaque arbre s'y balance à son rythme (phase tirée de la position
 *  de l'instance), les masses de feuilles frémissent et scintillent. Le déplacement est posé en repère du monde après la
 *  matrice d'instance (même sens pour tous, quelle que soit la rotation de l'arbre) et ne dépend que de la hauteur locale pour
 *  la houle : les deux niveaux de détail bougent ensemble. `y0`, `dy` : hauteur locale où le mouvement commence et étendue ;
 *  `houle`, `fremit` : amplitudes en mètres ; `scint` : variation de teinte ; `vite` : cadence (herbe : plus nerveuse) ;
 *  `uvf` : glissement de la texture de feuilles sur le volume (les feuilles remuent sans que la masse se déforme). */
export function ventFeuillage(mat: THREE.Material, cle: string, y0: number, dy: number, houle: number, fremit: number, scint = 0, vite = 1, uvf = 0): void {
  const f = (v: number) => v.toFixed(4);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uVent = VENT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVent;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	{
	#ifdef USE_INSTANCING
	  vec2 wp = instanceMatrix[3].xz;
	#else
	  vec2 wp = vec2( 0.0 );
	#endif
	  float hk = clamp( ( position.y - ${f(y0)} ) / ${f(dy)}, 0.0, 1.0 ), tv = uVent * ${f(vite)};
	  float raf = 0.5 + 0.5 * sin( uVent * 0.57 - wp.x * 0.05 + wp.y * 0.021 );
	  float bal = sin( tv * 1.25 + wp.x * 0.37 + wp.y * 0.53 ), bal2 = sin( tv * 0.83 + wp.x * 0.61 - wp.y * 0.29 );
	  float fr = sin( tv * 3.1 + position.x * 1.7 + position.z * 2.1 + position.y * 1.3 + wp.x * 1.3 ), fr2 = sin( tv * 2.3 - position.x * 1.1 + position.z * 1.9 + wp.y * 1.7 );
	  float pl = hk * ( 0.4 + 0.6 * hk ), fm = ${f(fremit)} * ( 0.35 + 0.65 * raf ) * hk;
	  vec3 dv = vec3( pl * ${f(houle)} * ( 0.25 + raf * ( 0.55 + 0.4 * bal ) ) + fm * fr, fm * 0.7 * fr2, pl * ${f(houle)} * 0.4 * bal2 + fm * fr2 );
	  mvPosition.xyz += mat3( viewMatrix ) * dv; gl_Position = projectionMatrix * mvPosition;
	#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	  vColor.rgb *= 1.0 + ${f(scint)} * hk * ( fr + 0.6 * fr2 ) * ( 0.4 + 0.6 * raf );
	#endif
	#ifdef USE_MAP
	  vMapUv += ${f(uvf)} * ( 0.4 + 0.6 * raf ) * vec2( fr, fr2 );
	#endif
	}`);
  };
  mat.customProgramCacheKey = () => cle;
}

// ---------- Herbes folles ----------

/** Touffe d'herbe folle (64 px) : brins effilés depuis le pied (bas de l'image), verts et secs, une rosette de pissenlit. */
export function tuftTexture(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    const r = rng(83); g.lineCap = 'round';
    for (let k = 0; k < 26; k++) {
      const x = 32 + (r() - 0.5) * 18, lean = (r() - 0.5) * 1.6, h = 22 + r() * 38, dry = r() < 0.3;
      g.strokeStyle = dry ? ['#9c9058', '#86774a'][k % 2] : ['#4f6a2c', '#5e7a34', '#41592a', '#6d8040'][k % 4]; g.lineWidth = 1.4 + r() * 1.4;
      g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * h * 0.3, 64 - h * 0.6, x + lean * h * 0.6, 64 - h); g.stroke();
    }
    g.fillStyle = '#3f5a26'; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.beginPath(); g.ellipse(32 + Math.cos(a) * 7, 60, 7, 2.2, a, 0, 7); g.fill(); }
  });
}

// ---------- Tags : gribouillis abstraits, illisibles (aucune lettre, aucun nom) ----------

/** Atlas 256 × 128 de quatre tags (2 × 2), volontairement abstraits (revue de D-5 : l'un ressemblait à « MW ») : amas de bulles,
 *  forme molle cernée, spirales, éclaboussure ; aucun trait qui enchaîne des jambages comme une lettre. Couleurs de bombe ordinaires. */
export function tagTexture(): THREE.CanvasTexture {
  return canvasTex(256, 128, (g) => {
    g.clearRect(0, 0, 256, 128); g.lineCap = g.lineJoin = 'round';
    const cols: [string, string][] = [['#1a1a1e', '#0b0b0d'], ['#c4c6cc', '#18181c'], ['#b0262a', '#2a0f10'], ['#2d4f9a', '#0d1428']];
    const blob = (cx: number, cy: number, rx: number, ry: number, r: () => number) => { g.beginPath();
      for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2, q = 0.75 + r() * 0.4, x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q; k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); };
    const drips = (ox: number, oy: number, fill: string, r: () => number) => { g.strokeStyle = fill; g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { const dx = ox + 24 + r() * 80, y0 = oy + 40 + r() * 8; g.beginPath(); g.moveTo(dx, y0); g.lineTo(dx, y0 + 6 + r() * 12); g.stroke(); } };
    cols.forEach(([fill, edge], i) => {
      const ox = (i % 2) * 128, oy = Math.floor(i / 2) * 64, r = rng(31 + i * 7);
      if (i === 0) {                         // amas de bulles noires, reflets clairs
        for (let k = 0; k < 7; k++) { const cx = ox + 22 + k * 13 + r() * 6, cy = oy + 30 + (r() - 0.5) * 14, rr = 8 + r() * 8;
          g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); g.fillStyle = 'rgba(220,220,225,0.7)'; g.beginPath(); g.arc(cx - rr * 0.35, cy - rr * 0.35, rr * 0.18, 0, 7); g.fill(); }
      } else if (i === 1) {                  // forme molle argentée cernée de noir, deux spirales dedans
        blob(ox + 64, oy + 30, 48, 20, r); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 4; g.stroke();
        for (const cx of [ox + 44, ox + 84]) { g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.42, rr = 1 + k * 0.32; k ? g.lineTo(cx + Math.cos(a) * rr, oy + 30 + Math.sin(a) * rr * 0.7) : g.moveTo(cx, oy + 30); } g.stroke(); }
      } else if (i === 2) {                  // spirales rouges cernées
        for (const [cx, cy, n] of [[ox + 34, oy + 30, 46], [ox + 82, oy + 28, 38]] as const) for (const [lw, c] of [[7, edge], [3.5, fill]] as const) {
          g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (let k = 0; k < n; k++) { const a = k * 0.36, rr = 1.5 + k * 0.48; k ? g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8) : g.moveTo(cx, cy); } g.stroke(); }
      } else {                               // ovales bleus superposés et éclaboussure
        for (let k = 0; k < 3; k++) { blob(ox + 34 + k * 26, oy + 30 + (r() - 0.5) * 8, 18, 13, r); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 3; g.stroke(); }
        g.fillStyle = edge; for (let k = 0; k < 18; k++) { const a = r() * 7, d = 26 + r() * 18; g.beginPath(); g.arc(ox + 64 + Math.cos(a) * d * 1.6, oy + 30 + Math.sin(a) * d * 0.55, 0.8 + r() * 1.6, 0, 7); g.fill(); }
      }
      drips(ox, oy, fill, r);
    });
  });
}
/** Un quad de tag : centre, normale (vers l'extérieur du mur), largeur, case de l'atlas. */
export function tagQuad(c: THREE.Vector3, n: THREE.Vector3, w: number, cell: number): THREE.BufferGeometry {
  const p = new THREE.PlaneGeometry(w, w * 0.5), uv = p.attributes.uv, u0 = (cell % 2) * 0.5, v0 = cell < 2 ? 0.5 : 0;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
  p.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(c.x + n.x * 0.012, c.y, c.z + n.z * 0.012);
  return p;
}

// ---------- Drapeaux tricolores (seul le drapeau national ; aucun autre emblème) ----------

/** Drapeaux et mâts en un maillage : [x, y bas du mât, z, hauteur du mât, largeur du drapeau]. Les drapeaux flottent vers +x (vent d'ouest). */
export function flags(specs: [number, number, number, number, number][]): { mesh: THREE.Mesh; update(t: number): void } {
  const parts: THREE.BufferGeometry[] = [], col = new THREE.Color();
  const paint = (g: THREE.BufferGeometry, c: number, wave: (x: number) => number) => {
    const n = g.attributes.position.count, cc = new Float32Array(n * 3), wv = new Float32Array(n);
    col.setHex(c); for (let i = 0; i < n; i++) { cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b; wv[i] = wave(g.attributes.position.getX(i)); }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setAttribute('aWave', new THREE.BufferAttribute(wv, 1)); g.deleteAttribute('uv'); parts.push(g);
  };
  for (const [x, y, z, h, w] of specs) {
    paint(new THREE.CylinderGeometry(w * 0.018, w * 0.025, h, 6).translate(x, y + h / 2, z), 0xd8d8d4, () => 0);
    paint(new THREE.SphereGeometry(w * 0.04, 6, 4).translate(x, y + h, z), 0xc9a54a, () => 0);
    const fh = w * 2 / 3, s = w / 3;
    [0x1b2f86, 0xf3f3f0, 0xd5121e].forEach((c, k) => paint(new THREE.PlaneGeometry(s, fh, 3, 4).translate(x + s * (k + 0.5), y + h - fh / 2 - w * 0.03, z), c, px => (px - x) / w));
  }
  const geo = mergeGeometries(parts)!;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uT = { value: 0 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWave;\nuniform float uT;\nvarying float vFold;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	{ float ph = aWave * 7.0 - uT * 4.2 + position.y * 0.6;
	  transformed.z += sin( ph ) * 0.11 * aWave * ( 1.0 + aWave ) * ( 1.0 + 0.3 * sin( uT * 0.7 ) );
	  transformed.y -= aWave * aWave * 0.08;
	  vFold = aWave > 0.0 ? 0.82 + 0.18 * cos( ph ) : 1.0; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vFold;');
  };
  mat.customProgramCacheKey = () => 'flags';
  const mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false;
  return { mesh, update(t) { uT.value = t; } };
}

