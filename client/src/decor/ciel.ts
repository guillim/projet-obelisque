// Pièce « ciel » : brume, ciel peint, carte d'environnement, soleil d'été et son ombre dynamique qui suit le joueur.
import * as THREE from 'three';
import { OMBRE_CENTRE, SH } from '../soleil';
import { canvasTex, rng } from './outils';
import { vcMetal } from '../ornements';
import type { Decor } from './contexte';

// Brume claire et à peine bleutée d'un après-midi d'été (T80 : plus pâle et plus chaude que le #b2d0f0 de T36) ; c'est aussi la
// dernière ligne du ciel, pour que le lointain s'y fonde.
export const HAZE = 0xd2dbe0;

/** Bruit fractal répétable (S × S, 5 octaves de bruit de valeur sur un réseau périodique), lu en bilinéaire avec des coordonnées
 *  en tuiles : la matière des nuages, calculée une fois puis lue une dizaine de fois par pixel du ciel. */
function fbmTuile(S: number, seed: number): (x: number, y: number) => number {
  const r = rng(seed), F = new Float32Array(S * S), M = S - 1;
  let amp = 0.5, tot = 0;
  for (let o = 0, n = 8; o < 5; o++, n *= 2, amp *= 0.42) {
    const L = new Float32Array(n * n), sc = n / S; for (let i = 0; i < n * n; i++) L[i] = r();
    for (let y = 0; y < S; y++) { const fy = y * sc, y0 = fy | 0, ty = fy - y0, wy = ty * ty * (3 - 2 * ty), ya = (y0 % n) * n, yb = ((y0 + 1) % n) * n;
      for (let x = 0; x < S; x++) { const fx = x * sc, x0 = fx | 0, tx = fx - x0, wx = tx * tx * (3 - 2 * tx), xa = x0 % n, xb = (x0 + 1) % n;
        F[y * S + x] += amp * ((L[ya + xa] * (1 - wx) + L[ya + xb] * wx) * (1 - wy) + (L[yb + xa] * (1 - wx) + L[yb + xb] * wx) * wy); } }
    tot += amp;
  }
  for (let i = 0; i < S * S; i++) F[i] /= tot;
  return (x, y) => { x *= S; y *= S; const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, xa = x0 & M, xb = (x0 + 1) & M, ya = (y0 & M) * S, yb = ((y0 + 1) & M) * S;
    return (F[ya + xa] * (1 - tx) + F[ya + xb] * tx) * (1 - ty) + (F[yb + xa] * (1 - tx) + F[yb + xb] * tx) * ty; };
}

function skyTexture(): THREE.CanvasTexture {
  // Ciel d'un après-midi d'été (T80, refait : les cumulus de T36 étaient des disques empilés sur un bleu trop saturé).
  // Fond : bleu calme au zénith qui pâlit et se réchauffe vers l'horizon (dernière ligne = HAZE), plus chaud du côté du soleil.
  // Nuages : une couche de cumulus vue en perspective. Chaque pixel du ciel vise un point d'une nappe à hauteur H au-dessus d'une
  // terre courbe (la nappe reste à distance finie sur l'horizon : rangs serrés et aplatis au loin, grands nuages au-dessus de la
  // tête) ; il y a un nuage là où un bruit fractal dépasse un seuil : c'est sa base, plate, gris-bleu, à bord clair. Son dôme
  // monte d'autant plus haut que le bruit dépasse le seuil ; vu d'en bas il apparaît au-dessus de sa base, dans les trouées de
  // la nappe plus proche. Chaque colonne est donc parcourue de l'horizon vers le zénith en retenant la hauteur angulaire
  // atteinte par les dômes déjà vus : contour continu, bourgeonnant, sans rien empiler (trois à cinq lectures du bruit par pixel).
  // Calculé à 1024 × 256 puis agrandi : la toile (2048 × 512) ne couvre que l'hémisphère du haut ; sous l'horizon, la sphère
  // répète la dernière ligne.
  return canvasTex(2048, 512, (g, W, H) => {
    const w = W / 2, h = H / 2, pt = document.createElement('canvas'); pt.width = w; pt.height = h;
    const gp = pt.getContext('2d')!, F = fbmTuile(512, 5), img = gp.createImageData(w, h), px = img.data;
    const dens = (x: number, y: number) => 0.72 * F(x * 0.25, y * 0.25) + 0.28 * F((x * 0.8 - y * 0.6) * 0.41 + 0.37, (x * 0.6 + y * 0.8) * 0.41 + 0.71);
    const azS = 0.064 * 2 * Math.PI, eS = Math.atan(1 / SH.k), sx = Math.cos(azS) * 0.3, sy = Math.sin(azS) * 0.3;
    // [hauteur (0 = horizon, 1 = zénith), r, v, b] : la première ligne est HAZE
    const fond = [[0, 0xd2, 0xdb, 0xe0], [0.035, 200, 215, 227], [0.1, 166, 195, 223], [0.25, 122, 163, 209], [0.5, 86, 133, 193], [1, 58, 104, 172]];
    const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    // par ligne : couleur du fond, distance au sol du point visé, angle par unité de hauteur de dôme, voiles
    const L = new Float32Array(h * 9);
    for (let y = 0; y < h; y++) {
      const ef = 1 - (y + 0.5) / h, e = ef * Math.PI / 2, se = Math.sin(e), ce = Math.cos(e), d = (Math.sqrt(1600 * se * se + 81) - 40 * se) * ce;
      let k = 0; while (fond[k + 1][0] < ef) k++;
      const c0 = fond[k], c1 = fond[k + 1], t = (ef - c0[0]) / (c1[0] - c0[0]);
      // les nuages se fondent dans la brume avec la distance et s'effacent sur l'horizon
      L.set([c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t, c0[3] + (c1[3] - c0[3]) * t, d, ce * ce / d, lisse(0.8, 5, ef * 90), 1 - Math.exp(-d / 7), Math.exp(-ef * 5) * (1 - Math.exp(-ef * 60)), e], y * 9);
    }
    for (let x = 0; x < w; x++) {
      const az = (x + 0.5) / w * 2 * Math.PI, ca = Math.cos(az), sa = Math.sin(az); let da = Math.abs(az - azS); if (da > Math.PI) da = 2 * Math.PI - da;
      const chaudX = Math.exp(-da * da / 1.1);
      // dôme en cours : hauteur angulaire atteinte, hauteur angulaire de son pied, éclairement
      let haut = -1, pied = 0, lum = 0.5;
      for (let y = h - 1; y >= 0; y--) {
        const o = y * 9, i = (y * w + x) * 4, d = L[o + 3], e = L[o + 8], chaud = chaudX * L[o + 7];
        let R = L[o] + 26 * chaud, G = L[o + 1] + 13 * chaud, B = L[o + 2] - 8 * chaud;
        // trouée autour du soleil : il reste net
        const trou = L[o + 5] * lisse(0.1, 0.34, Math.hypot(da * Math.sqrt(L[o + 4] * d), e - eS));
        if (trou > 0) {
          const X = ca * d, Y = sa * d, dd = dens(X, Y) - 0.585, brume = L[o + 6];
          let cr = 0, cg = 0, cb = 0, a = 0;
          if (dd > 0) {
            const l = Math.min(1, Math.max(0, 0.5 + (dd + 0.585 - dens(X + sx, Y + sy)) * 14)), top = e + 0.34 * lisse(0, 0.1, dd) * L[o + 4];
            if (top > haut) { haut = top; pied = e; lum = l; }
            // base : ventre gris-bleu là où le nuage est épais, bord mince resté clair
            const v = lisse(0.01, 0.07, dd) * (1 - 0.3 * l); cr = 250 - 78 * v; cg = 250 - 68 * v; cb = 249 - 50 * v; a = lisse(0, 0.025, dd);
          }
          if (a < 1 && haut > e) {
            // flanc et sommet d'un dôme plus lointain, vus dans une trouée : blanc au soleil, à peine ombré vers le pied
            // bourgeons : un bruit en coordonnées d'écran (20 et 46 tuiles par tour, raccord en azimut) bosselle le contour et ombre les creux
            const bos = F(az * 3.1831 + 0.2, e * 3.2) - 0.5 + 0.5 * (F(az * 7.3211, e * 7.3 + 0.4) - 0.5), f = (haut - e) / Math.max(1e-4, haut - pied) + bos * 1.1;
            const om = Math.min(1, (1 - lisse(0.1, 1, f)) * (0.95 - 0.6 * lum) + Math.max(0, -bos) * 1.2), ad = lisse(0, 0.3, f) * lisse(0, 0.006, haut - e) * (1 - a);
            cr = (cr * a + (255 - 62 * om) * ad) / (a + ad); cg = (cg * a + (254 - 52 * om) * ad) / (a + ad); cb = (cb * a + (250 - 34 * om) * ad) / (a + ad); a += ad;
          }
          if (a > 0) { a *= trou; cr += (0xd8 - cr) * brume; cg += (0xdd - cg) * brume; cb += (0xe0 - cb) * brume; R += (cr - R) * a; G += (cg - G) * a; B += (cb - B) * a; }
        }
        px[i] = R; px[i + 1] = G; px[i + 2] = B; px[i + 3] = 255;
      }
    }
    gp.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(pt, 0, 0, W, H); pt.width = pt.height = 0;
    g.fillStyle = '#d2dbe0'; g.fillRect(0, H - 1, W, 1);
    // Soleil : disque net et halo chaud serré, là où sont les ombres (mesures en demi-pixels de la toile)
    const su = 0.064 * w, sv = h * (1 - eS / (Math.PI / 2)); g.scale(2, 2);
    for (const dx of [0, w]) {
      const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 150);
      glow.addColorStop(0, 'rgba(255,253,244,1)'); glow.addColorStop(0.06, 'rgba(255,251,236,1)'); glow.addColorStop(0.1, 'rgba(255,244,214,0.6)'); glow.addColorStop(0.4, 'rgba(255,240,210,0.14)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
    }
  });
}

// Carte d'environnement (revue D-4, D-5 ; été en T36) : le ciel seul rendait l'or et le bronze plats. On y ajoute ce qu'un métal
// poli reflète vraiment sur la place : le ciel bleu et son soleil, l'horizon de façades crème ensoleillées à fenêtres sombres et
// toits d'ardoise, des arbres en feuilles, puis le sol clair. Image d'équirectangle, filtrée une fois par PMREM au chargement.
function envTexture(sky: THREE.CanvasTexture): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.drawImage(sky.image as HTMLCanvasElement, 0, 0, w, h / 2);   // la toile du ciel ne couvre que l'hémisphère du haut
    const br = g.createLinearGradient(0, h * 0.18, 0, h * 0.42); br.addColorStop(0, 'rgba(255,255,255,0)'); br.addColorStop(0.7, 'rgba(250,250,248,0.2)'); br.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = br; g.fillRect(0, h * 0.18, w, h * 0.24);
    const r = rng(71), hz = h * 0.5;
    for (let x = 0; x < w;) {                                                  // façades et arbres sur l'horizon
      const bw = 12 + r() * 40, bh = h * (0.03 + r() * 0.07), tree = r() < 0.3;
      if (tree) { g.fillStyle = '#4d6a36'; g.beginPath(); g.ellipse(x + bw / 2, hz - bh * 0.6, bw / 2, bh * 0.7, 0, 0, 7); g.fill(); }
      else { g.fillStyle = r() < 0.5 ? '#dccba6' : '#c6b692'; g.fillRect(x, hz - bh, bw, bh); g.fillStyle = '#4c5260'; g.fillRect(x, hz - bh - 3, bw, 3);
        g.fillStyle = '#3a3c42'; for (let yy = hz - bh + 3; yy < hz - 3; yy += 5) for (let xx = x + 2; xx < x + bw - 2; xx += 4) g.fillRect(xx, yy, 2, 2.5); }
      x += bw + r() * 6;
    }
    const gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#a3977f'); gr.addColorStop(0.15, '#7a705e'); gr.addColorStop(1, '#4c463c');
    g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

/** Brume, ciel, carte d'environnement, lumières (T36) ; le soleil et son ombre suivent le joueur. */
export function ciel(d: Decor): void {
  const { scene, renderer } = d;
  scene.fog = new THREE.Fog(HAZE, 120, 1100);
  const skyTex = skyTexture(); skyTex.repeat.set(1, 2); skyTex.offset.set(0, -1);   // hémisphère du haut seulement ; dessous : dernière ligne (horizon) répétée
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Reflets : le ciel sert de carte d'environnement aux carrosseries, aux vitres et à l'eau
  const envSrc = envTexture(skyTex);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(envSrc).texture; scene.environment = env; pm.dispose(); envSrc.dispose();
  scene.environmentIntensity = 0.6;
  // T38 : `envMapIntensity` d'un matériau n'agit que si la carte lui est donnée en propre (sinon Three.js applique l'intensité de
  // la scène). Les matières qui doivent refléter le ciel la reçoivent donc explicitement : métal et dorures ici, vitres des palais,
  // eau des fontaines plus bas, carrosseries et vitres dans cars.ts (qui lit `scene.environment`).
  vcMetal.envMap = env;

  // Lumière d'été (T36) : soleil chaud et fort à 30°, ciel bleu en appoint ; l'ombre ne garde qu'un tiers de la lumière, à peine refroidie (revue : la pierre à l'ombre virait au bleu ardoise)
  scene.add(new THREE.HemisphereLight(0xd0dcf2, 0xa8946e, 0.5));
  const sun = new THREE.DirectionalLight(0xffe9c8, 2.7);
  const sunDir = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -24; sc.right = sc.top = 24; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  d.skyTex = skyTex; d.env = env; d.sun = sun; d.sunDir = sunDir;
  const off = new THREE.Vector3();
  d.maj.push((_t, px, py) => {
    // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
    const texel = 48 / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
    OMBRE_CENTRE.x = px; OMBRE_CENTRE.y = py;
    sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
  });
}

