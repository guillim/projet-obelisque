// Émoticônes (T23) : huit émoji peints par le code dans un atlas (aucune police, aucun fichier), affichés au-dessus des têtes
// dans des bulles qui font face à la caméra. Un seul appel de dessin pour toutes les bulles (géométrie instanciée + petit shader).
// Le choix se fait dans une roue qui s'ouvre depuis le bouton 🙂 en haut à gauche ; jamais de texte libre.
import * as THREE from 'three';
import { PENTE_GLSL, PENTE_U } from './decor/pente';
import { EMOTE_MS, EMOTE_N } from '@shared/emote';
import { t, type Cle } from './jeu/langue';

/** Le nom de chaque émoticône, dans l'ordre de shared/emote.ts. */
const NOMS_EMOTES: Cle[] = ['emoteBonjour', 'emoteCoeur', 'emoteRire', 'emotePouce', 'emoteSurprise', 'emoteColere', 'emoteTristesse', 'emoteDanse', 'emoteSelfie'];

const CELL = 128, COLS = 4, ROWS = 3, MAX = 48;
/** Émoticônes sur l'anneau de la roue : les huit premières gardent leur place, les suivantes (selfie, T129) se rangent à côté. */
const ANNEAU = 8;

// --- Atlas : 4 × 3 cases de 128 px (neuf émoji depuis T129), chaque émoji dans une bulle blanche ---
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function face(g: CanvasRenderingContext2D, c0 = '#ffe066', c1 = '#f5a524', line = '#c77a12'): void {
  const gr = g.createRadialGradient(-12, -14, 6, 0, 0, 44); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = line; g.stroke();
}
const ink = '#4a2a12';
function eyes(g: CanvasRenderingContext2D, rx = 4.5, ry = 7, y = -8): void { g.fillStyle = ink; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 14, y, rx, ry, 0, 0, 7); g.fill(); } }
function stroke(g: CanvasRenderingContext2D, w: number, col: string, pts: (() => void)): void { g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts(); g.stroke(); }
function tear(g: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  g.fillStyle = '#5ab4ff'; g.beginPath(); g.moveTo(x, y - 9 * s); g.quadraticCurveTo(x + 7 * s, y + 2 * s, x, y + 6 * s); g.quadraticCurveTo(x - 7 * s, y + 2 * s, x, y - 9 * s); g.fill();
}
function hand(g: CanvasRenderingContext2D): void { g.fillStyle = '#ffcd4d'; g.strokeStyle = '#c98a14'; g.lineWidth = 2.5; }

const GLYPHS: ((g: CanvasRenderingContext2D) => void)[] = [
  // bonjour : main ouverte qui salue
  g => {
    stroke(g, 3.5, '#8a8f99', () => { g.arc(0, 0, 44, -2.6, -2.0); g.moveTo(32, -30); g.arc(0, 0, 44, -0.75, -0.2); });
    g.save(); g.rotate(-0.28); hand(g);
    for (const [x, h] of [[-15, 34], [-5, 40], [5, 40], [15, 34]] as const) { rr(g, x - 4.8, 2 - h, 9.6, h, 4.8); g.fill(); g.stroke(); }
    g.save(); g.translate(-18, 12); g.rotate(-0.9); rr(g, -5, -24, 10, 26, 5); g.fill(); g.stroke(); g.restore();
    rr(g, -20, -6, 40, 40, 12); g.fill(); g.stroke(); g.restore();
  },
  // cœur
  g => {
    const gr = g.createLinearGradient(0, -36, 0, 38); gr.addColorStop(0, '#ff6b8a'); gr.addColorStop(1, '#d81b45');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 36); g.bezierCurveTo(-46, 6, -40, -40, 0, -18); g.bezierCurveTo(40, -40, 46, 6, 0, 36); g.fill();
    g.lineWidth = 3; g.strokeStyle = '#a8102f'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-17, -16, 7, 4.5, -0.7, 0, 7); g.fill();
  },
  // rire
  g => {
    face(g);
    for (const s of [-1, 1]) stroke(g, 4.5, ink, () => { g.moveTo(s * 14 - 8, -8); g.lineTo(s * 14, -15); g.lineTo(s * 14 + 8, -8); });
    g.fillStyle = '#6b2410'; g.beginPath(); g.moveTo(-24, 4); g.lineTo(24, 4); g.quadraticCurveTo(24, 32, 0, 32); g.quadraticCurveTo(-24, 32, -24, 4); g.fill();
    g.fillStyle = '#ff7a7a'; g.beginPath(); g.ellipse(0, 25, 12, 6, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(-20, 4, 40, 5);
    tear(g, -36, -2, 0.9); tear(g, 36, -2, 0.9);
  },
  // pouce levé
  g => {
    hand(g);
    g.fillStyle = '#4f86d9'; g.strokeStyle = '#2f5fa8'; rr(g, -30, 4, 14, 32, 3); g.fill(); g.stroke();
    hand(g); rr(g, -18, -4, 38, 38, 10); g.fill(); g.stroke();
    stroke(g, 2.5, '#c98a14', () => { for (const y of [6, 15, 24]) { g.moveTo(6, y); g.lineTo(20, y); } });
    g.save(); g.translate(-8, -2); g.rotate(-0.12); hand(g); rr(g, -6, -38, 15, 42, 7.5); g.fill(); g.stroke(); g.restore();
  },
  // surprise
  g => {
    face(g);
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 14, -8, 8, 10, 0, 0, 7); g.fill(); }
    eyes(g, 4, 5, -7);
    for (const s of [-1, 1]) stroke(g, 3.5, ink, () => { g.arc(s * 14, -18, 9, -2.5, -0.64); });
    g.fillStyle = '#6b2410'; g.beginPath(); g.ellipse(0, 18, 8, 10, 0, 0, 7); g.fill();
  },
  // colère
  g => {
    face(g, '#ff9a5c', '#e0402a', '#a52a17');
    for (const s of [-1, 1]) stroke(g, 5, ink, () => { g.moveTo(s * 26, -22); g.lineTo(s * 6, -12); });
    eyes(g, 4.5, 5, -3);
    stroke(g, 5, ink, () => { g.moveTo(-16, 22); g.quadraticCurveTo(0, 10, 16, 22); });
  },
  // tristesse
  g => {
    face(g, '#ffe680', '#e9b43a', '#b88415');
    for (const s of [-1, 1]) stroke(g, 4, ink, () => { g.moveTo(s * 22, -20); g.lineTo(s * 7, -25); });
    eyes(g, 4.5, 6, -9);
    stroke(g, 4.5, ink, () => { g.moveTo(-15, 24); g.quadraticCurveTo(0, 12, 15, 24); });
    tear(g, 17, 8, 1.1);
  },
  // danse : deux croches et des étincelles
  g => {
    const col = '#7b4fd6';
    g.fillStyle = col; g.strokeStyle = col;
    g.save(); g.rotate(0.12);
    for (const x of [-18, 16]) { g.beginPath(); g.ellipse(x - 7, 26 - (x > 0 ? 8 : 0), 11, 8, -0.45, 0, 7); g.fill(); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(-8, 24); g.lineTo(-8, -26); g.moveTo(26, 16); g.lineTo(26, -34); g.stroke();
    g.beginPath(); g.moveTo(-10, -28); g.lineTo(28, -36); g.lineTo(28, -26); g.lineTo(-10, -18); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = '#ffc53d';
    for (const [x, y, r] of [[-32, -24, 7], [34, 18, 6], [-30, 30, 4.5]] as const) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = k % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); }
  },
  // selfie (T129) : un téléphone tenu de biais, son écran, son objectif, et l'éclat du flash
  g => {
    g.save(); g.rotate(-0.2);
    g.fillStyle = '#2b2f3a'; rr(g, -19, -32, 38, 64, 8); g.fill();
    g.fillStyle = '#7cc4f2'; rr(g, -14, -24, 28, 44, 3); g.fill();
    g.fillStyle = '#ffd9a8'; g.beginPath(); g.arc(0, -6, 8, 0, 7); g.fill();
    g.fillStyle = '#3c6fb0'; g.beginPath(); g.ellipse(0, 16, 13, 9, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#8a8f99'; g.beginPath(); g.arc(0, 26, 2.6, 0, 7); g.fill();
    g.restore();
    g.fillStyle = '#ffc53d';
    for (const [x, y, r] of [[30, -28, 11], [-34, 22, 5]] as const) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = k % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); }
  },
];

export function paintEmoteAtlas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS;
  const g = cv.getContext('2d')!;
  for (let i = 0; i < EMOTE_N; i++) {
    g.save(); g.translate((i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2);
    // Bulle blanche avec une petite pointe vers la tête
    g.fillStyle = 'rgba(255,255,255,.96)'; g.strokeStyle = 'rgba(60,50,70,.4)'; g.lineWidth = 2.5; g.lineJoin = 'round';
    g.beginPath(); g.arc(0, -4, 54, 0.5 * Math.PI + 0.2, 0.5 * Math.PI - 0.2 + 2 * Math.PI); g.lineTo(0, 61); g.closePath(); g.fill(); g.stroke();
    g.translate(0, -4); g.scale(1.08, 1.08); GLYPHS[i](g);
    g.restore();
  }
  return cv;
}

// --- Bulles en jeu ---
export interface EmoteFx {
  /** Affiche l'émoji e au-dessus de la personne `key` (remplace son émoji en cours). */
  show(key: number, e: number, now: number): void;
  /** pos(key) : position (x, y sim) et hauteur du haut de la tête, ou null si la personne n'est pas affichée. cam : caméra de l'image (placement). */
  update(now: number, pos: (key: number) => [number, number, number] | null, cam: THREE.Camera): void;
  /** Émoji affichés : [clé, rang] (tests). */
  live(now: number): [number, number][];
  /** Tests : bulles placées à la dernière mise à jour, [clé, x, y, largeur, opacité] en unités d'écran (x/profondeur, y/profondeur). */
  layout(): [number, number, number, number, number][];
  /** Une bulle dessinée à la dernière mise à jour est-elle à moins de r m de (x, y) ? Sans objet créé (T1260). */
  pres(x: number, y: number, r: number): boolean;
  atlas: HTMLCanvasElement;
}

// Taille de la bulle (m) : BASE jusqu'à NEAR m de la caméra, puis elle grossit avec la distance (lisible de loin), au plus ×GROW.
const BASE = 0.5, NEAR = 6, GROW = 3, GAP = 0.05;
const VERT = `${PENTE_GLSL}
attribute vec3 iPos; attribute vec4 iInfo;
varying vec2 vUv; varying float vA;
void main() {
  vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xyz += PENTE_VUE(iPos.xz);
  float s = iInfo.y;
  mv.x += iInfo.w * -mv.z;                                    // décalage latéral (bulles voisines), en unités d'écran
  mv.xy += vec2(position.x, position.y + 0.5) * s;            // iPos : pointe de la bulle, posée sur la tête
  gl_Position = projectionMatrix * mv;
  float c = iInfo.x;
  vUv = vec2((mod(c, ${COLS}.0) + uv.x) / ${COLS}.0, (${ROWS - 1}.0 - floor(c / ${COLS}.0) + uv.y) / ${ROWS}.0);
  vA = iInfo.z;
}`;
const FRAG = `
uniform sampler2D map; varying vec2 vUv; varying float vA;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a * vA < 0.02) discard;
  gl_FragColor = vec4(t.rgb, t.a * vA);
  #include <colorspace_fragment>
}`;

interface Slot { key: number; e: number; x: number; y: number; z: number; s: number; a: number; vz: number; sx: number; sy: number; w: number; dx: number; lift: number }

export function buildEmotes(scene: THREE.Scene): EmoteFx {
  const atlas = paintEmoteAtlas();
  const tex = new THREE.CanvasTexture(atlas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  pos.setUsage(THREE.DynamicDrawUsage); info.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', pos); geo.setAttribute('iInfo', info); geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ uniforms: { ...PENTE_U, map: { value: tex } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.visible = false; scene.add(mesh);
  const on = new Map<number, [number, number]>();          // clé → [rang, début ms]
  const v = new THREE.Vector3(); let placed: Slot[] = [];
  return {
    atlas,
    show(key, e, now) { if (e >= 0 && e < EMOTE_N) { on.delete(key); on.set(key, [e, now]); } },
    live(now) { return [...on].filter(([, [, t0]]) => now - t0 < EMOTE_MS).map(([k, [e]]) => [k, e]); },
    layout() { return placed.map(q => [q.key, q.sx + q.dx, q.sy + q.lift, q.w, q.a]); },
    pres(x, y, r) { for (let i = 0; i < placed.length; i++) { const dx = placed[i].x - x, dy = -placed[i].z - y; if (dx * dx + dy * dy < r * r) return true; } return false; },
    update(now, where, cam) {
      cam.updateMatrixWorld(); const view = cam.matrixWorldInverse;
      const list: Slot[] = [];
      for (const [key, [e, t0]] of on) {
        const t = (now - t0) / 1000, T = EMOTE_MS / 1000;
        if (t >= T || t < -1) { on.delete(key); continue; }
        if (list.length >= MAX || t < 0) continue;
        const p = where(key); if (!p) continue;
        // Apparition : petit rebond (0 → 1,15 → 1) en 0,3 s ; disparition : rétrécit et s'efface les 0,3 dernières secondes
        const a = Math.min(1, t / 0.3), pop = a < 1 ? Math.sin(a * Math.PI * 0.5) * (1 + 0.15 * Math.sin(a * Math.PI)) : 1;
        const out = Math.max(0, Math.min(1, (T - t) / 0.3));
        const bob = Math.sin(t * 3.2) * 0.02 + (e === 7 ? Math.abs(Math.sin(t * 7)) * 0.06 : 0);
        const x = p[0] + (e === 7 ? Math.sin(t * 7) * 0.04 : 0), y = p[2] + GAP + bob + 0.12 * (1 - a), z = -p[1];
        v.set(x, y, z).applyMatrix4(view); if (v.z > -0.3) continue;                                 // derrière la caméra
        const d = -v.z, s = BASE * Math.min(GROW, Math.max(1, d / NEAR)) * pop * (0.55 + 0.45 * out);
        list.push({ key, e, x, y, z, s, a: out, vz: d, sx: v.x / d, sy: v.y / d, w: s / d, dx: 0, lift: 0 });
      }
      // Placement (revue T23) : la bulle la plus proche de la caméra garde sa place, pointe sur la tête de son propriétaire ; une bulle plus
      // lointaine qu'elle recouvrirait glisse de côté (vers son propre côté), ou à défaut monte d'une case ; si elle reste masquée, elle pâlit.
      list.sort((p, q) => p.vz - q.vz);
      const hit = (q: Slot, dx: number, lift: number, r: Slot) => {
        const m = 0.9; return Math.abs(q.sx + dx - (r.sx + r.dx)) < (q.w + r.w) * 0.5 * m && Math.abs(q.sy + lift + q.w * 0.5 - (r.sy + r.lift + r.w * 0.5)) < (q.w + r.w) * 0.5 * m;
      };
      const done: Slot[] = [];
      for (const q of list) {
        const blockers = done.filter(r => hit(q, 0, 0, r));
        if (blockers.length) {
          const r = blockers[0], side = q.sx >= r.sx + r.dx ? 1 : -1;
          const need = side > 0 ? (r.sx + r.dx + (r.w + q.w) * 0.5) - q.sx : (r.sx + r.dx - (r.w + q.w) * 0.5) - q.sx;
          const up = r.sy + r.lift + r.w - q.sy;
          if (Math.abs(need) <= q.w * 0.9 && !done.some(o => hit(q, need, 0, o))) q.dx = need;
          else if (up <= q.w * 1.1 && !done.some(o => hit(q, 0, up, o))) q.lift = up;
          else q.a *= 0.3;
        }
        done.push(q);
      }
      // Dessin du plus loin au plus proche : la bulle la plus proche passe devant
      let n = 0;
      for (let i = done.length - 1; i >= 0; i--) { const q = done[i]; pos.setXYZ(n, q.x, q.y + q.lift * q.vz, q.z); info.setXYZW(n, q.e, q.s, q.a, q.dx); n++; }
      placed = done;
      geo.instanceCount = n; mesh.visible = n > 0;
      if (n) { pos.needsUpdate = true; info.needsUpdate = true; }
    },
  };
}

// --- Roue de choix : s'ouvre depuis le bouton, se ferme au choix ou au toucher hors de la roue ---
export function initEmoteWheel(atlas: HTMLCanvasElement, pick: (e: number) => void, canOpen: () => boolean): { open(): void; close(): void; isOpen(): boolean } {
  const url = atlas.toDataURL('image/png');
  const btn = document.getElementById('emote')!, wheel = document.getElementById('emowheel')!;
  const cell = (el: HTMLElement, e: number) => { el.style.backgroundImage = `url(${url})`; el.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`; el.style.backgroundPosition = `${(e % COLS) / (COLS - 1) * 100}% ${Math.floor(e / COLS) / (ROWS - 1) * 100}%`; };
  const items = NOMS_EMOTES.map((cle, e) => {
    const b = document.createElement('button'); b.className = 'emo'; b.id = 'emo' + e; b.setAttribute('aria-label', t(cle));
    const i = document.createElement('i'); cell(i, e); b.appendChild(i); wheel.appendChild(b);
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); close(); pick(e); });
    return b;
  });
  const shut = document.createElement('button'); shut.className = 'emo shut'; shut.id = 'emoClose'; shut.setAttribute('aria-label', t('fermer')); shut.textContent = '×'; wheel.appendChild(shut);
  shut.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); close(); });
  wheel.addEventListener('pointerdown', ev => { if (ev.target === wheel) { ev.preventDefault(); close(); } });
  function open(): void {
    if (!canOpen()) return;
    wheel.classList.add('open');
    // Centre de la roue : en dessous et à droite du bouton, la roue entière reste dans l'écran (encoche comprise)
    const r = btn.getBoundingClientRect(), R = 84, half = 28;
    const cx = Math.max(r.left + R + half - 10, Math.min(innerWidth - R - half - 8, r.right + 62));
    const cy = Math.max(R + half + 8, Math.min(innerHeight - R - half - 8, r.bottom + R + half - 4));
    items.forEach((b, e) => {
      // hors de l'anneau : à droite de la roue, à sa hauteur ; à gauche si la place manque
      if (e >= ANNEAU) { const dx = R + 2 * half + 10, k = e - ANNEAU, x = cx + dx + half + 8 <= innerWidth ? cx + dx : cx - dx; b.style.left = `${x - half}px`; b.style.top = `${cy - half + k * (2 * half + 8)}px`; return; }
      const a = -Math.PI / 2 + e * Math.PI * 2 / ANNEAU; b.style.left = `${cx + Math.cos(a) * R - half}px`; b.style.top = `${cy + Math.sin(a) * R - half}px`;
    });
    shut.style.left = `${cx - 20}px`; shut.style.top = `${cy - 20}px`;
    btn.classList.add('on');
  }
  function close(): void { wheel.classList.remove('open'); btn.classList.remove('on'); }
  btn.addEventListener('pointerdown', ev => { ev.preventDefault(); if (wheel.classList.contains('open')) close(); else open(); });
  return { open, close, isOpen: () => wheel.classList.contains('open') };
}
