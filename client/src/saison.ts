// Usure et saison de la place (T16 D-5) : patine des guérites et des balustrades (croûtes noires, coulures, mousse), arbres nus
// de décembre, tags abstraits, drapeaux tricolores animés, grue et grande roue en silhouettes sur l'horizon.
// Artifices de fluidité : la salissure est lue dans une petite texture de motif (256 × 128, période 6 m) placée par la position
// dans le shader, la quantité par objet passe par un attribut (instancié pour les guérites) ; les arbres ont un bois léger à deux
// niveaux de détail et leurs ramilles sur une carte tournée vers la caméra, à alpha testé ; roue, grues et horizon de la ville
// partagent un atlas et un draw call ; drapeaux et mâts tiennent en un draw call, la houle des drapeaux est dans le vertex shader.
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

// ---------- Arbres de décembre : quelques charpentières effilées en bois, la masse des ramilles sur une carte ----------
// Revue de D-5 (coût) : le bois à 136 triangles × 380 arbres coûtait plus que tout le reste de D-5. Le bois ne garde que le tronc
// et 4 charpentières coudées, fines et effilées (~56 triangles de près, ~24 au loin) ; les branches et les ramilles sont peintes
// sur une seule carte tournée vers la caméra (un quart de remplissage en moins que deux cartes croisées, et pas de carte vue par la tranche).

function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, sides: number): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1, true).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
  return g;
}
/** Platane taillé sans feuilles : tronc et 4 charpentières coudées (2 segments) ; `far` : tronc et 3 charpentières droites.
 *  Couleur par sommet selon la hauteur : pied sombre et verdi, écorce gris-brun, bois plus sombre et plus fin vers le haut. */
export function bareTreeWood(far = false): THREE.BufferGeometry {
  const r = rng(77), parts: THREE.BufferGeometry[] = [];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const top = V(0.08, 3.2, 0);
  parts.push(limb(V(0, 0, 0), top, 0.3, 0.2, far ? 3 : 4));
  const n = far ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n + 0.4 + r() * 0.5, spread = 1.2 + r() * 0.7;
    const mid = V(top.x + Math.cos(a) * spread, top.y + 2.1 + r() * 0.8, top.z + Math.sin(a) * spread);
    const end = V(mid.x + Math.cos(a) * (1.0 + r() * 0.6), mid.y + 1.3 + r() * 0.7, mid.z + Math.sin(a) * (1.0 + r() * 0.6));
    if (far) parts.push(limb(top, end, 0.14, 0.04, 3));
    else parts.push(limb(top, mid, 0.14, 0.09, 3), limb(mid, end, 0.09, 0.025, 3));
  }
  return mergeGeometries(parts.map(g => {
    g.deleteAttribute('uv'); const p = g.attributes.position, arr = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y < 1.2 ? 0.62 + 0.38 * y / 1.2 : Math.max(0.5, 1 - (y - 1.2) * 0.07);
      arr[i * 3] = 0.2 * k; arr[i * 3 + 1] = 0.185 * k * (y < 0.8 ? 1.06 : 1); arr[i * 3 + 2] = 0.15 * k; }   // linéaire : écorce gris-brun #7c766b
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }))!;
}
/** Carte des ramilles : octogone (au lieu d'un rectangle : 17 % de pixels vides de moins) de 9 × 8,6 m, de 4 à 12,6 m de haut.
 *  Elle est tournée vers la caméra dans le vertex shader (voir `twigMaterial`). */
export function twigCards(): THREE.BufferGeometry {
  const W = 9, H = 8.6, y0 = 4.0, pts: [number, number][] = [];
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; pts.push([Math.cos(a) / Math.cos(Math.PI / 8) * 0.5, Math.sin(a) / Math.cos(Math.PI / 8) * 0.5]); }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const [u, v] of pts) { const cu = Math.max(-0.5, Math.min(0.5, u)), cv = Math.max(-0.5, Math.min(0.5, v)); pos.push(cu * W, y0 + (cv + 0.5) * H, 0); uv.push(cu + 0.5, cv + 0.5); }
  for (let k = 1; k < 7; k++) idx.push(0, k, k + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Atlas de deux couronnes (512 × 256) : charpentières qui se ramifient depuis le bas de la carte en branches puis en ramilles
 *  fines et denses, gris-brun foncé, couronne en ellipse un peu aplatie ; de rares feuilles rousses encore accrochées. */
export function twigTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    for (let v = 0; v < 2; v++) {
      const r = rng(9 + v * 31), ox = v * 256, cw = 256, tips: [number, number][] = [];
      const br = (x: number, y: number, a: number, len: number, wd: number, d: number) => {
        const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len;
        const c = Math.round(58 + d * 4 + r() * 10);
        g.strokeStyle = `rgb(${c},${c - 4},${c - 9})`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * len * 0.35, (y + y2) / 2 + (r() - 0.5) * len * 0.15, x2, y2); g.stroke();
        const ex = (x2 - ox - cw / 2) / (cw * 0.49), ey = (y2 - h * 0.47) / (h * 0.47);
        if (d >= 7 || ex * ex + ey * ey > 1) { tips.push([x2, y2]); return; }
        const nb = d < 3 ? 2 + (r() < 0.5 ? 1 : 0) : 2;
        for (let k = 0; k < nb; k++) br(x2, y2, a + (k - (nb - 1) / 2) * (0.42 + r() * 0.35) + (r() - 0.5) * 0.35, len * (0.68 + r() * 0.14), Math.max(0.55, wd * 0.62), d + 1);
      };
      for (const [x, a] of [[0.44, 2.05], [0.5, 1.6], [0.56, 1.1], [0.47, 1.35], [0.53, 1.8]] as const) br(ox + cw * x, h, a + (r() - 0.5) * 0.25, h * 0.19, 3, 0);
      for (const [x, y] of tips) if (r() < 0.012) { g.fillStyle = r() < 0.5 ? '#7d5229' : '#8f6d35'; g.fillRect(x - 1.5, y - 1, 3, 2.5); }
    }
  });
  t.anisotropy = 4; return t;
}
/** Matériau des ramilles : carte tournée vers la caméra autour de la verticale (cylindrique), une des deux couronnes de l'atlas
 *  et un miroir selon l'instance ; alpha testé, relevé avec le niveau de mipmap pour que les ramilles ne fondent pas au loin. */
export function twigMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map, alphaTest: 0.32, side: THREE.DoubleSide, color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
	{ float iv = mod( float( gl_InstanceID ), 4.0 ); vMapUv.x = ( iv >= 2.0 ? 1.0 - vMapUv.x : vMapUv.x ) * 0.5 + 0.5 * mod( iv, 2.0 ); }`)
      .replace('#include <project_vertex>', `
	vec4 ip = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec2 dc = normalize( cameraPosition.xz - ip.xz + vec2( 1e-4, 0.0 ) );
	float ks = length( instanceMatrix[ 0 ].xyz ), ky = length( instanceMatrix[ 1 ].xyz );
	vec4 mvPosition = viewMatrix * vec4( ip.xyz + vec3( dc.y, 0.0, - dc.x ) * transformed.x * ks + vec3( 0.0, transformed.y * ky, 0.0 ), 1.0 );
	gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
	{ vec2 dx = dFdx( vMapUv * 256.0 ), dy = dFdy( vMapUv * 256.0 );
	  float lod = 0.5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) );
	  diffuseColor.a *= 1.0 + max( lod, 0.0 ) * 0.35; }
	#include <alphatest_fragment>`);
  };
  m.customProgramCacheKey = () => 'twigs';
  return m;
}

// ---------- Feuilles mortes ----------

/** Atlas 128 × 64 : à gauche une feuille de platane simplifiée (lobes pointus, pétiole), brun-roux à beige (la teinte varie par
 *  instance) ; à droite une touffe d'herbe folle (brins vert olive et secs, une rosette de pissenlit). */
export function leafTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 64, (g) => {
    g.clearRect(0, 0, 128, 64);
    const gr = g.createLinearGradient(10, 10, 54, 54); gr.addColorStop(0, '#a86f34'); gr.addColorStop(0.6, '#8a5428'); gr.addColorStop(1, '#6e4522');
    g.fillStyle = gr; g.beginPath();
    const P: [number, number][] = [[32, 4], [38, 18], [52, 12], [46, 28], [60, 34], [44, 40], [40, 54], [32, 46], [24, 54], [20, 40], [4, 34], [18, 28], [12, 12], [26, 18]];
    P.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(70,44,22,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(32, 62); g.lineTo(32, 10); g.moveTo(32, 36); g.lineTo(48, 18); g.moveTo(32, 36); g.lineTo(16, 18); g.stroke();
    // touffe : brins effilés depuis le pied (bas de la case), quelques uns secs et couchés
    const r = rng(83); g.lineCap = 'round';
    for (let k = 0; k < 26; k++) {
      const x = 96 + (r() - 0.5) * 18, lean = (r() - 0.5) * 1.6, h = 22 + r() * 38, dry = r() < 0.3;
      g.strokeStyle = dry ? ['#9c9058', '#86774a'][k % 2] : ['#4f6a2c', '#5e7a34', '#41592a', '#6d8040'][k % 4]; g.lineWidth = 1.4 + r() * 1.4;
      g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * h * 0.3, 64 - h * 0.6, x + lean * h * 0.6, 64 - h); g.stroke();
    }
    g.fillStyle = '#3f5a26'; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.beginPath(); g.ellipse(96 + Math.cos(a) * 7, 60, 7, 2.2, a, 0, 7); g.fill(); }
  });
  return t;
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

// ---------- Silhouettes de l'horizon : grande roue des Tuileries (Noël 2026) et grues à tour ----------

/** Atlas 1024 × 512 : en haut à gauche la grande roue et la grue (512 × 256, couleurs déjà voilées : le matériau n'a pas de
 *  brouillard), en bas l'horizon de la ville (1024 × 256) : immeubles à combles et cheminées, quelques dômes et clochers,
 *  en deux plans de brume, le pied fondu dans la couleur de la brume. */
export function skylineTexture(haze: number): THREE.CanvasTexture {
  return canvasTex(1024, 512, (g) => {
    g.clearRect(0, 0, 1024, 512);
    // Grande roue : jante double, 32 rayons, nacelles, pylônes en A
    const cx = 128, cy = 112, R = 100;
    g.strokeStyle = g.fillStyle = 'rgba(104,108,118,0.95)';
    g.lineWidth = 2.2; for (const rr of [R, R - 5]) { g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); }
    g.lineWidth = 0.9; for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2 + 0.1, x = cx + Math.cos(a) * (R + 3), y = cy + Math.sin(a) * (R + 3); g.fillRect(x - 3, y, 6, 6.5); }
    g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
    g.lineWidth = 3.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + s * 56, 254); g.stroke(); }
    g.fillRect(cx - 70, 248, 140, 8);
    // Grue à tour : mât en treillis, flèche longue, contre-flèche et lest, cabine, câble et crochet
    const ox = 256 + 70, top = 46;
    g.strokeStyle = g.fillStyle = 'rgba(108,110,116,0.95)';
    g.lineWidth = 1.6; g.strokeRect(ox - 5, top, 10, 256 - top);
    g.lineWidth = 0.8; for (let y = top; y < 256; y += 10) { g.beginPath(); g.moveTo(ox - 5, y); g.lineTo(ox + 5, y + 10); g.moveTo(ox + 5, y); g.lineTo(ox - 5, y + 10); g.stroke(); }
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox - 48, top); g.lineTo(ox + 170, top); g.moveTo(ox - 48, top + 7); g.lineTo(ox + 170, top + 5); g.stroke();
    g.lineWidth = 0.7; for (let x = ox - 46; x < ox + 168; x += 8) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 4, top + 6); g.lineTo(x + 8, top); g.stroke(); }
    g.lineWidth = 1; g.beginPath(); g.moveTo(ox, top - 22); g.lineTo(ox + 120, top); g.moveTo(ox, top - 22); g.lineTo(ox - 44, top); g.stroke();
    g.fillRect(ox - 3, top - 22, 6, 22); g.fillRect(ox - 46, top + 6, 18, 12); g.fillRect(ox + 4, top + 6, 9, 9);
    g.lineWidth = 0.7; g.beginPath(); g.moveTo(ox + 96, top + 6); g.lineTo(ox + 96, top + 90); g.stroke(); g.fillRect(ox + 93, top + 90, 6, 5);
    // Horizon de la ville : 256 px pour 80 m de haut (0,31 m par pixel), bas de la bande = sol
    const Y0 = 512, px = 256 / 80, r = rng(404);
    const hz = new THREE.Color(haze), mix = (hex: number, k: number) => { const c = new THREE.Color(hex).lerp(hz, k); return `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`; };
    for (const [far, base] of [[0.68, 0x8a93a1], [0.5, 0x858c96]] as const) {
      g.fillStyle = mix(base, far);
      for (let x = 0; x < 1024;) {
        const bw = 14 + r() * 46, hgt = (far > 0.6 ? 26 : 18) + r() * 12;   // immeubles de 6–7 étages, plus hauts au fond
        g.fillRect(x, Y0 - hgt * px, bw + 1, hgt * px);
        g.beginPath(); g.moveTo(x, Y0 - hgt * px); g.lineTo(x + 3, Y0 - (hgt + 3.5) * px); g.lineTo(x + bw - 3, Y0 - (hgt + 3.5) * px); g.lineTo(x + bw + 1, Y0 - hgt * px); g.fill();   // combles
        for (let k = 0; k < bw / 9; k++) g.fillRect(x + 3 + r() * (bw - 6), Y0 - (hgt + 3.5 + 1 + r() * 1.2) * px, 2, (1.5 + r()) * px);                            // cheminées
        const sp = r();
        if (sp < 0.05) { const dw = 10 + r() * 8, dy = Y0 - (hgt + 12) * px; g.beginPath(); g.ellipse(x + bw / 2, dy, dw * px / 2, dw * px * 0.6, 0, Math.PI, 0); g.fill();
          g.fillRect(x + bw / 2 - dw * px / 2, dy, dw * px, 9 * px); g.fillRect(x + bw / 2 - 1, dy - dw * px * 0.6 - 5 * px, 2, 5 * px); }                                 // dôme sur tambour
        else if (sp < 0.09) { const sh = 18 + r() * 22; g.beginPath(); g.moveTo(x + bw / 2 - 2.5 * px, Y0 - hgt * px); g.lineTo(x + bw / 2, Y0 - (hgt + sh) * px); g.lineTo(x + bw / 2 + 2.5 * px, Y0 - hgt * px); g.fill(); }   // clocher
        x += bw + (far > 0.6 && r() < 0.15 ? 6 + r() * 20 : 0);   // trouées au fond seulement
      }
    }
    // fenêtres à peine marquées sur le premier plan, puis pied fondu dans la brume
    g.fillStyle = mix(0x5f6672, 0.55); for (let k = 0; k < 900; k++) g.fillRect(r() * 1024, Y0 - (3 + r() * 14) * px, 1.5, 2);
    const fd = g.createLinearGradient(0, Y0 - 16 * px, 0, Y0); fd.addColorStop(0, mix(haze, 1) .replace('rgb', 'rgba').replace(')', ',0)')); fd.addColorStop(1, mix(haze, 1));
    g.fillStyle = fd; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, Y0 - 16 * px, 1024, 16 * px); g.globalCompositeOperation = 'source-over';
  });
}
/** Quads des silhouettes : [x, z (repère de rendu), largeur, hauteur, case 0 roue / 1 grue, miroir]. Chacun fait face au centre de la place. */
export function skylineGeo(items: [number, number, number, number, number, boolean][]): THREE.BufferGeometry {
  return mergeGeometries(items.map(([x, z, w, h, cell, flip]) => {
    const p = new THREE.PlaneGeometry(w, h), uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const u = flip ? 1 - uv.getX(i) : uv.getX(i); uv.setXY(i, cell * 0.25 + u * 0.25, 0.5 + uv.getY(i) * 0.5); }
    return p.translate(0, h / 2, 0).rotateY(Math.atan2(-x, -z)).translate(x, 0, z);
  }))!;
}
/** Anneau de l'horizon de la ville (rayon R, hauteur H ≤ 80 m ; la bande peinte fait 80 m sur 256 px) : 24 pans, la bande de 1024 px
 *  couvre 3 pans, une fois sur deux en miroir. Avec H = 75 m, le haut de l'anneau reste à 15 px sous la roue et la grue : leurs
 *  pieds ne bavent pas en traits flottants dans le ciel par le filtrage des mipmaps. */
export function cityRing(R: number, H: number): THREE.BufferGeometry {
  const N = 24, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k < N; k++) {
    const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, rep = Math.floor(k / 3), u0 = (k % 3) / 3, u1 = u0 + 1 / 3, m = rep % 2 === 1;
    const b = pos.length / 3;
    for (const [a, u] of [[a0, u0], [a1, u1]] as const) for (const y of [0, H]) { pos.push(Math.cos(a) * R, y, Math.sin(a) * R); uv.push(m ? 1 - u : u, y ? H / 80 * 0.5 : 0); }
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
