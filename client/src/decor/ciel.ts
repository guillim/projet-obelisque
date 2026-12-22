// Pièce « ciel » : brume, ciel peint, carte d'environnement, soleil d'été et son ombre dynamique qui suit le joueur.
import * as THREE from 'three';
import { OMBRE_CENTRE, SH } from '../soleil';
import { canvasTex, rng } from './outils';
import { vcMetal } from '../ornements';
import type { Decor } from './contexte';

export const HAZE = 0xb2d0f0;   // brume bleutée et légère d'un après-midi d'été (T36), raccord avec l'horizon du ciel

function skyTexture(): THREE.CanvasTexture {
  // Ciel d'un après-midi d'été (T36) : bleu saturé au zénith qui pâlit vers l'horizon, cumulus de beau temps (sommets blancs
  // bourgeonnants, base plate gris-bleu, plus petits et plus serrés vers l'horizon), soleil net à 30° dans une trouée à
  // l'ouest-sud-ouest (aligné sur les ombres), voile bleuté sur l'horizon qui rejoint la brume.
  // La toile (2048 × 512) ne couvre que l'hémisphère du haut : deux fois plus fine que l'ancienne (1024 × 512 pour la sphère
  // entière) à l'endroit où le regard porte ; sous l'horizon, la sphère répète la dernière ligne (voir buildScene).
  // Les mesures ci-dessous sont en pixels de l'ancienne toile (w = 1024, horizon à h / 2 = 256) : tout est dessiné à l'échelle 2.
  return canvasTex(2048, 512, g => {
    const w = 1024, h = 512, K = 2; g.scale(K, K);
    const gr = g.createLinearGradient(0, 0, 0, h / 2);
    gr.addColorStop(0, '#0e4aae'); gr.addColorStop(0.4, '#1a62c6'); gr.addColorStop(0.72, '#3684e0'); gr.addColorStop(0.92, '#74aeee'); gr.addColorStop(1, '#b2d0f0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2);
    const su = 0.064 * w, sv = h * (0.5 - Math.atan(1 / SH.k) / Math.PI);
    // Un cumulus : disques blancs à bord franc empilés sur une base (corps, bourgeons, petits bourgeons du contour), creux
    // ombrés entre les bourgeons, ventre gris-bleu, base coupée à plat
    const cloud = (cx: number, base: number, wd: number, ht: number, seed: number, alpha: number) => {
      const cw = Math.ceil(wd * 1.25), ch = Math.ceil(ht * 1.35), cv = document.createElement('canvas'); cv.width = cw * K; cv.height = ch * K;
      const c = cv.getContext('2d')!, rr = rng(seed), n = 7 + Math.floor(rr() * 5), by = ch - ht * 0.1; c.scale(K, K);
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n * (pass + 1); i++) { const t = (i + 0.5) / (n * (pass + 1)), env = Math.pow(Math.sin(Math.PI * t), 0.7);
        const rad = ht * (0.14 + 0.24 * env * (0.6 + rr() * 0.4)) * [1, 0.62, 0.36][pass], x = cw * (0.14 + 0.72 * t) + (rr() - 0.5) * wd * 0.06;
        const y = by - rad * 0.7 - env * ht * [0.1, 0.36, 0.52][pass] * (0.45 + rr() * 0.55);
        if (pass) { c.globalCompositeOperation = 'source-atop'; const sg = c.createRadialGradient(x + rad * 0.2, y + rad * 0.95, 0, x + rad * 0.2, y + rad * 0.95, rad);
          sg.addColorStop(0, 'rgba(140,164,202,0.38)'); sg.addColorStop(1, 'rgba(140,164,202,0)'); c.fillStyle = sg; c.fillRect(0, 0, cw, ch); c.globalCompositeOperation = 'source-over'; }
        const cg = c.createRadialGradient(x, y, rad * 0.8, x, y, rad); cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = cg; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'source-atop';
      const belly = c.createLinearGradient(0, by - ht * 0.6, 0, by); belly.addColorStop(0, 'rgba(120,146,190,0)'); belly.addColorStop(1, 'rgba(108,134,180,0.9)');
      c.fillStyle = belly; c.fillRect(0, 0, cw, ch);
      c.globalCompositeOperation = 'destination-out';
      const cut = c.createLinearGradient(0, by - ht * 0.04, 0, by + ht * 0.03); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = cut; c.fillRect(0, by - ht * 0.04, cw, ch);
      g.globalAlpha = alpha; for (const dx of [-w, 0, w]) g.drawImage(cv, cx - cw / 2 + dx, base - by, cw, ch); g.globalAlpha = 1; cv.width = cv.height = 0;
    };
    const r = rng(5), away = (x: number) => { const d = Math.abs(x - su); return Math.min(d, w - d); };
    // lointains d'abord (bas sur le ciel, petits, voilés), puis les grands cumulus proches, hors de la trouée du soleil
    for (let k = 0; k < 12; k++) { const x = r() * w, p = r(); cloud(x, h * (0.492 - 0.045 * p), 44 + p * 60 + r() * 26, 9 + p * 14, 100 + k, 0.72 + p * 0.22); }
    for (let k = 0; k < 8; k++) { const x = (k + 0.2 + r() * 0.6) / 8 * w, p = r(); if (away(x) < 120) continue; cloud(x, h * (0.468 - 0.17 * p * p), 110 + p * 110 + r() * 50, 36 + p * 34 + r() * 12, 200 + k, 0.98); }
    // Soleil : disque net et halo chaud serré (ciel clair : pas de grand voile)
    for (const dx of [0, w]) {
      const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 150);
      glow.addColorStop(0, 'rgba(255,253,244,1)'); glow.addColorStop(0.06, 'rgba(255,251,236,1)'); glow.addColorStop(0.1, 'rgba(255,244,214,0.6)'); glow.addColorStop(0.4, 'rgba(255,240,210,0.14)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h / 2);
    }
    // Voile bleuté sur l'horizon, raccord avec la brume
    const hz = g.createLinearGradient(0, h * 0.458, 0, h * 0.5); hz.addColorStop(0, 'rgba(178,208,240,0)'); hz.addColorStop(1, 'rgba(178,208,240,0.9)');
    g.fillStyle = hz; g.fillRect(0, h * 0.458, w, h * 0.042);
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
  const voute = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  voute.name = 'ciel'; scene.add(voute);   // nommé pour la nuit du passage secret (T64a, decor/nuit.ts)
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

