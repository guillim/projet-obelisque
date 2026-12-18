// Usure et saison de la place (T16 D-5) : patine des guérites et des balustrades (croûtes noires, coulures, mousse), arbres nus
// de décembre, tags abstraits, drapeaux tricolores animés, grue et grande roue en silhouettes sur l'horizon.
// Artifices de fluidité : la salissure est calculée dans le shader à partir de la position (aucune texture), la quantité par objet
// passe par un attribut (instancié pour les guérites) ; les ramilles des arbres sont des cartes croisées à alpha testé, les
// lointains des quads plats d'une seule texture ; drapeaux et mâts tiennent en un draw call, la houle des drapeaux est dans le vertex shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type G = CanvasRenderingContext2D;
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w: number, h: number, draw: (g: G, w: number, h: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Patine : croûtes noires, coulures sous les couronnements, mousse et algues au pied ----------

// Motif de salissure précalculé (une lecture de texture au lieu d'une douzaine de sinus et de hachages par pixel, revue de coût
// de D-5) : R = lavis vertical de suie, G = longueur des coulures par colonne, B = force des coulures. Période 6 × 6 m, sans couture.
let grimeTex: THREE.DataTexture | null = null;
function grimeMap(): THREE.DataTexture {
  if (grimeTex) return grimeTex;
  const W = 256, H = 128, d = new Uint8Array(W * H * 4), r = rng(13), TAU = Math.PI * 2;
  const c1 = Array.from({ length: 14 }, () => r()), c2 = Array.from({ length: 34 }, () => { const v = r(); return Math.min(1, Math.max(0, (v - 0.35) / 0.55)) * (0.6 + 0.4 * r()); });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    const st = (0.5 + 0.3 * Math.sin(TAU * 9 * u + 2 * Math.sin(TAU * 2 * u)) + 0.2 * Math.sin(TAU * 23 * u + 3 * Math.sin(TAU * u)) * (0.5 + 0.5 * Math.sin(TAU * (3 * v + 5 * u))))
      * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(TAU * (2 * v + 0.5 * Math.sin(TAU * 3 * u)))));
    const i = (y * W + x) * 4; d[i] = Math.round(Math.min(1, Math.max(0, st)) * 255); d[i + 1] = Math.round(c1[Math.floor(u * 14)] * 255); d[i + 2] = Math.round(c2[Math.floor(u * 34)] * 255); d[i + 3] = 255;
  }
  grimeTex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); grimeTex.wrapS = grimeTex.wrapT = THREE.RepeatWrapping;
  grimeTex.magFilter = THREE.LinearFilter; grimeTex.minFilter = THREE.LinearMipmapLinearFilter; grimeTex.generateMipmaps = true; grimeTex.needsUpdate = true;
  return grimeTex;
}

/**
 * Matériau de pierre patinée. La géométrie porte `aSoot` (vec2 : quantité de salissure 0…1, graine) par sommet ou par instance.
 * `tops` : hauteurs (repère de l'objet) des dessous de corniches d'où partent les coulures ; `foot` : hauteur de la mousse au pied.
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
	  // coulures : bandes verticales de largeur et de longueur variables sous chaque couronnement
	  float drip = 0.0;
	  ${T.map(t => `drip = max( drip, smoothstep( ${t} - 0.25 - gm.g * 2.4, ${t}, y ) * step( y, ${t} ) );`).join('\n\t  ')}
	  drip *= gm.b;
	  // lavis vertical de suie, comme l'eau de pluie qui ruisselle
	  float bl = gm.r, crust = smoothstep( 0.2, 0.75, bl );
	  float feet = smoothstep( ${foot.toFixed(3)}, 0.0, y );
	  // peinture blanche (portes) : peu salie, sauf le bas écaillé
	  float painted = step( 0.75, min( vColor.r, min( vColor.g, vColor.b ) ) );
	  float k = s * ( 0.46 + 0.3 * crust + 0.4 * drip ) + ( 1.0 - s ) * ( 0.06 * crust + 0.14 * drip );
	  k = clamp( k * ( 1.0 - 0.8 * painted ), 0.0, 0.9 );
	  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), s * 0.75 );   // la suie grise la pierre
	  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.072, 0.068 ), k );
	  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.55, 0.66, 0.42 ), feet * ( 0.25 + 0.55 * s ) * bl ); }`);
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
 * Balustres d'une travée : deux plans parallèles (avant, arrière) à 0,1 m l'un de l'autre, texture répétée tous les 1,2 m.
 * Repère : la travée court le long de x, de -len/2 à len/2, entre y0 et y1.
 */
export function balusterPanels(len: number, y0: number, y1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [-0.07, 0.07]) {
    const p = new THREE.PlaneGeometry(len, y1 - y0).translate(0, (y0 + y1) / 2, z), uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 1.2);
    parts.push(p);
  }
  return mergeGeometries(parts)!;
}

// ---------- Arbres de décembre : bois en cylindres, ramilles en cartes croisées ----------

function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 4, 1, true).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
  return g;
}
/** Platane ou marronnier taillé, sans feuilles : tronc, 4 charpentières coudées, 8 branches (~140 triangles). */
export function bareTreeWood(): THREE.BufferGeometry {
  const r = rng(77), parts: [THREE.BufferGeometry, number][] = [];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const top = V(0.1, 3.3, 0);
  parts.push([limb(V(0, 0, 0), top, 0.34, 0.27), 0x8c8778]);          // écorce de platane, claire et marbrée
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4 + r() * 0.5, spread = 1.1 + r() * 0.8;
    const mid = V(top.x + Math.cos(a) * spread, top.y + 2.2 + r() * 0.8, top.z + Math.sin(a) * spread);
    const end = V(mid.x + Math.cos(a) * (0.8 + r() * 0.8), mid.y + 2.4 + r() * 1.2, mid.z + Math.sin(a) * (0.8 + r() * 0.8));
    parts.push([limb(top, mid, 0.2, 0.15), 0x6c675e], [limb(mid, end, 0.15, 0.07), 0x5a564f]);
    for (const s of [-1, 1]) {
      const b = a + s * (0.6 + r() * 0.4), from = s < 0 ? mid : mid.clone().lerp(end, 0.5);
      parts.push([limb(from, V(from.x + Math.cos(b) * (1.6 + r()), from.y + 1.4 + r() * 1.4, from.z + Math.sin(b) * (1.6 + r())), 0.08, 0.035), 0x4f4b46]);
    }
  }
  const col = new THREE.Color();
  return mergeGeometries(parts.map(([g, c]) => {
    g.deleteAttribute('uv'); col.setHex(c); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r * (0.9 + 0.1 * Math.sin(i)); arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }))!;
}
/** Deux cartes verticales croisées qui portent les ramilles de la couronne (de 4,4 à 12,4 m, 9 m de large). Deux et non trois :
 *  les cartes à alpha testé se recouvrent dans les alignements, et leur coût de remplissage est le premier poste de D-5. */
export function twigCards(): THREE.BufferGeometry {
  return mergeGeometries([0, 1].map(i => new THREE.PlaneGeometry(9, 8).translate(0, 8.4, 0).rotateY(i * Math.PI / 2 + 0.4)))!;
}
/** Ramilles fines qui se ramifient depuis le bas de la carte, quelques feuilles rousses restées accrochées. */
export function twigTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    const r = rng(9), tips: [number, number][] = [];
    const br = (x: number, y: number, a: number, len: number, wd: number, d: number) => {
      const x2 = x + Math.cos(a) * len, y2 = y - Math.sin(a) * len;
      g.strokeStyle = d > 3 ? '#5f5a54' : '#57534d'; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * len * 0.3, (y + y2) / 2, x2, y2); g.stroke();
      // couronne en ellipse : on n'y pousse pas au-delà
      const ex = (x2 - w / 2) / (w * 0.5), ey = (y2 - h * 0.48) / (h * 0.5);
      if (d >= 6 || ex * ex + ey * ey > 1) { tips.push([x2, y2]); return; }
      const n = d < 2 ? 3 : 2;
      for (let k = 0; k < n; k++) br(x2, y2, a + (k - (n - 1) / 2) * (0.5 + r() * 0.35) + (r() - 0.5) * 0.3, len * (0.7 + r() * 0.12), Math.max(0.8, wd * 0.66), d + 1);
    };
    for (const [x, a] of [[0.42, 1.95], [0.5, 1.55], [0.58, 1.2], [0.48, 1.35]] as const) br(w * x, h, a + (r() - 0.5) * 0.2, h * 0.2, 2.4, 0);
    // quelques feuilles mortes encore accrochées aux extrémités
    for (const [x, y] of tips) if (r() < 0.025) { g.fillStyle = r() < 0.5 ? '#8a5a2c' : '#9c7a3a'; g.fillRect(x - 1.5, y - 1, 3, 2.5); }
  });
  t.anisotropy = 4; return t;
}
/** Matériau des ramilles : alpha testé, et alpha relevé selon le niveau de mipmap pour que les ramilles ne fondent pas au loin. */
export function twigMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map, alphaTest: 0.32, side: THREE.DoubleSide, color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
	{ vec2 dx = dFdx( vMapUv * 256.0 ), dy = dFdy( vMapUv * 256.0 );
	  float lod = 0.5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) );
	  diffuseColor.a *= 1.0 + max( lod, 0.0 ) * 0.3; }
	#include <alphatest_fragment>`);
  };
  m.customProgramCacheKey = () => 'twigs';
  return m;
}

// ---------- Feuilles mortes ----------

/** Feuille de platane simplifiée (lobes pointus, pétiole), brun-roux à beige, une seule par texture (la teinte varie par instance). */
export function leafTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    const gr = g.createLinearGradient(10, 10, 54, 54); gr.addColorStop(0, '#a86f34'); gr.addColorStop(0.6, '#8a5428'); gr.addColorStop(1, '#6e4522');
    g.fillStyle = gr; g.beginPath();
    const P: [number, number][] = [[32, 4], [38, 18], [52, 12], [46, 28], [60, 34], [44, 40], [40, 54], [32, 46], [24, 54], [20, 40], [4, 34], [18, 28], [12, 12], [26, 18]];
    P.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(70,44,22,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(32, 62); g.lineTo(32, 10); g.moveTo(32, 36); g.lineTo(48, 18); g.moveTo(32, 36); g.lineTo(16, 18); g.stroke();
  });
  return t;
}

// ---------- Tags : gribouillis abstraits, illisibles (aucune lettre, aucun nom) ----------

/** Atlas 256 × 128 de quatre tags (2 × 2) : boucles et traits enchaînés, contour sombre, couleurs de bombe ordinaires. */
export function tagTexture(): THREE.CanvasTexture {
  return canvasTex(256, 128, (g) => {
    g.clearRect(0, 0, 256, 128); g.lineCap = g.lineJoin = 'round';
    const cols: [string, string][] = [['#111114', '#111114'], ['#c8c8cc', '#1a1a1e'], ['#b0262a', '#2a0f10'], ['#2d4f9a', '#0d1428']];
    cols.forEach(([fill, edge], i) => {
      const ox = (i % 2) * 128, oy = Math.floor(i / 2) * 64, r = rng(31 + i * 7), pts: [number, number][] = [];
      let x = ox + 14, y = oy + 34;
      for (let k = 0; k < 9; k++) { pts.push([x, y]); x += 9 + r() * 6; y = oy + 18 + r() * 30; }
      for (const [lw, c] of [[i === 0 ? 4 : 9, edge], [i === 0 ? 4 : 5, fill]] as const) {
        g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(...pts[0]);
        for (let k = 1; k < pts.length; k++) { const [px, py] = pts[k - 1], [qx, qy] = pts[k]; g.bezierCurveTo(px + 10, py - 22, qx - 10, qy + 22, qx, qy); }
        g.stroke();
      }
      // trait de soulignement en boucle et coulure de peinture
      g.strokeStyle = fill; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ox + 10, oy + 56); g.quadraticCurveTo(ox + 64, oy + 46, ox + 118, oy + 54); g.stroke();
      g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const dx = ox + 20 + r() * 90; g.beginPath(); g.moveTo(dx, oy + 40); g.lineTo(dx, oy + 50 + r() * 12); g.stroke(); }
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

/** Atlas 512 × 256 : grande roue à gauche, grue à droite (gris-bleu de lointain, se fond dans la brume). */
export function skylineTexture(): THREE.CanvasTexture {
  return canvasTex(512, 256, (g) => {
    g.clearRect(0, 0, 512, 256);
    // Grande roue : jante double, 32 rayons, nacelles, pylônes en A
    const cx = 128, cy = 112, R = 100;
    g.strokeStyle = g.fillStyle = 'rgba(92,96,108,0.95)';
    g.lineWidth = 2.2; for (const rr of [R, R - 5]) { g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); }
    g.lineWidth = 0.9; for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2 + 0.1, x = cx + Math.cos(a) * (R + 3), y = cy + Math.sin(a) * (R + 3); g.fillRect(x - 3, y, 6, 6.5); }
    g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
    g.lineWidth = 3.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + s * 56, 254); g.stroke(); }
    g.fillRect(cx - 70, 248, 140, 8);
    // Grue à tour : mât en treillis, flèche longue, contre-flèche et lest, cabine, câble et crochet
    const ox = 256 + 70, top = 46;
    g.strokeStyle = g.fillStyle = 'rgba(96,98,104,0.95)';
    g.lineWidth = 1.6; g.strokeRect(ox - 5, top, 10, 256 - top);
    g.lineWidth = 0.8; for (let y = top; y < 256; y += 10) { g.beginPath(); g.moveTo(ox - 5, y); g.lineTo(ox + 5, y + 10); g.moveTo(ox + 5, y); g.lineTo(ox - 5, y + 10); g.stroke(); }
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox - 48, top); g.lineTo(ox + 170, top); g.moveTo(ox - 48, top + 7); g.lineTo(ox + 170, top + 5); g.stroke();
    g.lineWidth = 0.7; for (let x = ox - 46; x < ox + 168; x += 8) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 4, top + 6); g.lineTo(x + 8, top); g.stroke(); }
    g.lineWidth = 1; g.beginPath(); g.moveTo(ox, top - 22); g.lineTo(ox + 120, top); g.moveTo(ox, top - 22); g.lineTo(ox - 44, top); g.stroke();
    g.fillRect(ox - 3, top - 22, 6, 22); g.fillRect(ox - 46, top + 6, 18, 12); g.fillRect(ox + 4, top + 6, 9, 9);
    g.lineWidth = 0.7; g.beginPath(); g.moveTo(ox + 96, top + 6); g.lineTo(ox + 96, top + 90); g.stroke(); g.fillRect(ox + 93, top + 90, 6, 5);
  });
}
/** Quads des silhouettes : [x, z (repère de rendu), largeur, hauteur, case 0 roue / 1 grue, miroir]. Chacun fait face au centre de la place. */
export function skylineGeo(items: [number, number, number, number, number, boolean][]): THREE.BufferGeometry {
  return mergeGeometries(items.map(([x, z, w, h, cell, flip]) => {
    const p = new THREE.PlaneGeometry(w, h), uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const u = flip ? 1 - uv.getX(i) : uv.getX(i); uv.setX(i, cell * 0.5 + u * 0.5); }
    return p.translate(0, h / 2, 0).rotateY(Math.atan2(-x, -z)).translate(x, 0, z);
  }))!;
}
