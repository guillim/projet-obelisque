// La bulle de parole des personnages à caractère (T856b) : les phrases de textes.ts peintes une fois au chargement, un appel de dessin
// et seulement quand l'un d'eux parle (un seul à la fois). Même papier que les émoticônes (emotes.ts). Taille fixe à l'écran :
// aussi lisible à 12 m qu'à 3. Elle reste dans l'écran, passe à côté de la tête quand la place manque au-dessus, et évite les boutons.
import * as THREE from 'three';
import { penteVue } from '../../decor/pente';
import { PHRASES } from '@shared/comportements/caracteres/textes';

const L = 384, H = 128, COLS = 2, PX = 38, POLICE = `600 ${PX}px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif`, POINTE = 14;
/** Hauteur d'une case à l'écran (px CSS) pour un écran de 390 px de haut ; marges aux bords (encoche comprise) ; écart avec la tête. */
const HAUT = 64, REF = 390, MARGE_X = 52, MARGE_Y = 10, ECART = 6;
/** Coins pris par l'interface à l'écran de référence (px CSS) : boutons et compteur en haut à gauche, manette en bas à gauche, boutons d'action en bas à droite. */
export const COINS = { hg: [130, 104], bg: [190, 170], bd: [250, 180] } as const;

/** Coupe une phrase en deux lignes équilibrées au-delà de 15 signes ; les espaces d'avant « ! » et « ? » ne coupent jamais. */
export function lignes(s: string): string[] {
  if (s.length <= 15) return [s];
  let k = -1, m = 1e9;
  for (let i = 1; i < s.length - 1; i++) if (s[i] === ' ' && !'!?:;'.includes(s[i + 1])) { const d = Math.abs(i - s.length / 2); if (d < m) { m = d; k = i; } }
  return k < 0 ? [s] : [s.slice(0, k), s.slice(k + 1)];
}

export interface Place { /** centre de la bulle (px CSS, y vers le bas) */ x: number; y: number }
/** Place la bulle (w × h px) d'une tête vue en (tx, ty), `rt` : son demi-diamètre à l'écran ; `cote` : par où elle s'écarte (±1). */
export function placer(out: Place, tx: number, ty: number, rt: number, w: number, h: number, W: number, Hh: number, cote: number): Place {
  const f = Hh / REF, y0 = MARGE_Y + h / 2, y1 = Hh - MARGE_Y - h / 2, haut = ty - rt - ECART - h / 2, y = Math.max(y0, Math.min(y1, haut));
  let x0 = MARGE_X + w / 2, x1 = W - MARGE_X - w / 2;
  if (y - h / 2 < COINS.hg[1] * f) x0 = Math.max(x0, COINS.hg[0] * f + w / 2);
  if (y + h / 2 > Hh - COINS.bg[1] * f) x0 = Math.max(x0, COINS.bg[0] * f + w / 2);
  if (y + h / 2 > Hh - COINS.bd[1] * f) x1 = Math.min(x1, W - COINS.bd[0] * f - w / 2);
  // pas assez de place au-dessus : elle glisse à côté de la tête, de l'autre côté si celui-là est pris
  const glisse = cote * Math.max(0, Math.min(1, (y0 - haut) / (ECART + rt * 0.4))) * (rt * 1.15 + ECART + w / 2), x = tx + glisse;
  out.x = Math.max(x0, Math.min(x1, x < x0 || x > x1 ? tx - glisse : x));
  out.y = y; return out;
}

const VERT = `uniform vec4 uBoite; uniform vec4 uCase; varying vec2 vUv;
void main() { vUv = uCase.xy + uv * uCase.zw; gl_Position = vec4( uBoite.xy + position.xy * uBoite.zw, 0.0, 1.0 ); }`;
const FRAG = `uniform sampler2D map; uniform float uA; varying vec2 vUv;
void main() {
  vec4 t = texture2D( map, vUv ); if ( t.a * uA < 0.02 ) discard; gl_FragColor = vec4( t.rgb, t.a * uA );
  #include <colorspace_fragment>
}`;

export interface Bulle {
  mesh: THREE.Mesh;
  /** `id` : phrase (−1 : rien) ; `age` (s) sur `duree` ; `tete` : haut du crâne dans le monde. */
  montrer(id: number, age: number, duree: number, tete: THREE.Vector3, cam: THREE.PerspectiveCamera): void;
}
export function buildBulle(scene: THREE.Scene): Bulle {
  const n = PHRASES.length, rangs = Math.ceil(n / COLS), cv = document.createElement('canvas'), larg = new Float32Array(n), haut = new Float32Array(n);
  cv.width = L * COLS; cv.height = H * rangs; const g = cv.getContext('2d')!;
  g.font = POLICE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  PHRASES.forEach((q, i) => {
    const l = lignes(q.texte), w = Math.min(L - 6, Math.max(...l.map(s => g.measureText(s).width)) + 40), h = l.length > 1 ? 106 : 64, r = 26, cx = (i % COLS + 0.5) * L, bas = (Math.floor(i / COLS) + 1) * H - 3 - POINTE, y = bas - h, x = cx - w / 2;
    larg[i] = w + 6; haut[i] = h + POINTE + 6;
    g.fillStyle = 'rgba(255,255,255,.96)'; g.strokeStyle = 'rgba(60,50,70,.4)'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, bas, r); g.arcTo(x + w, bas, x, bas, r); g.lineTo(cx + 13, bas); g.lineTo(cx, bas + POINTE); g.lineTo(cx - 13, bas); g.arcTo(x, bas, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4a2a12'; l.forEach((s, k) => g.fillText(s, cx, y + h / 2 + (k - (l.length - 1) / 2) * 43 + 2, w - 24));
  });
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2;
  const boite = new THREE.Vector4(), cas = new THREE.Vector4(), uA = { value: 0 };
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uBoite: { value: boite }, uCase: { value: cas }, uA }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.name = 'bulle-caracteres'; mesh.frustumCulled = false; mesh.renderOrder = 11; mesh.visible = false; scene.add(mesh);
  const v = new THREE.Vector3(), place: Place = { x: 0, y: 0 }; let dite = -1, avant = 1e9, cote = 1;
  return { mesh, montrer(id, age, duree, tete, cam) {
    mesh.visible = false; if (id < 0 || id >= n) { dite = -1; return; }
    cam.updateMatrixWorld(); v.copy(tete); v.y += penteVue(tete.x, -tete.z, cam); v.applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 0.3) return;
    v.applyMatrix4(cam.projectionMatrix); const W = innerWidth, Hh = innerHeight, tx = (v.x + 1) / 2 * W, ty = (1 - v.y) / 2 * Hh;
    // le côté se choisit au début de la phrase, vers le milieu de l'écran, et ne change plus
    if (id !== dite || age < avant) cote = tx > W / 2 ? -1 : 1; dite = id; avant = age;
    const e = HAUT / H * Hh / REF, w = larg[id] * e, h = haut[id] * e, a = Math.min(1, age / 0.25), fin = Math.max(0, Math.min(1, (duree - age) / 0.3));
    // le haut du crâne est donné : la tête descend d'un demi-diamètre au-dessous
    const rt = 0.13 * cam.projectionMatrix.elements[5] / d * Hh / 2; placer(place, tx, ty + rt, rt, w, h, W, Hh, cote);
    const pop = Math.sin(a * Math.PI / 2) * (1 + 0.12 * Math.sin(a * Math.PI));
    boite.set(place.x / W * 2 - 1, 1 - (place.y + h / 2 * (1 - pop)) / Hh * 2, w / W * 2 * pop, h / Hh * 2 * pop);
    const c = id % COLS, r = Math.floor(id / COLS); cas.set(((c + 0.5) * L - larg[id] / 2) / cv.width, 1 - (r + 1) * H / cv.height, larg[id] / cv.width, haut[id] / cv.height);
    uA.value = fin; mesh.visible = true;
  } };
}
