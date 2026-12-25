// Pièce « ciel » : brume, ciel peint, carte d'environnement, soleil d'été et son ombre dynamique qui suit le joueur.
import * as THREE from 'three';
import { JOUR, OMBRE_CENTRE, OMBRE_DEMI, SH } from '../soleil';
import { AIR, AIR_HEX, couleurAir, lobeAir, versToile } from './air';
import { canvasTex, rng } from './outils';
import { vcMetal } from '../ornements';
import type { Decor } from './contexte';
import { cielPhotoInit } from './ciel-photo';
import { creerReflets } from './reflets-ciel';

// Brume claire, presque neutre, à peine bleutée, d'un après-midi d'été (T80 : plus pâle et plus chaude que le #b2d0f0 de T36 ;
// restée du côté bleu du gris pour que les rangs lointains bleuissent encore avec la distance, `test/lointain.mjs`) ; c'est aussi la
// dernière ligne du ciel, pour que le lointain s'y fonde.
export const HAZE = AIR_HEX;
/** T295 — le ciel de jour, en couleurs d'écran : [hauteur (0 = horizon, 1 = zénith), dos au soleil, vers le soleil]. La première
 *  ligne est la couleur du voile (`air.ts`) dans chaque direction, pour que le lointain s'y fonde ; au-dessus, une bande
 *  lumineuse d'environ 4°, chaude du côté du soleil, puis un bleu qui s'approfondit vite : à la caméra du jeu on ne voit que
 *  les 12 premiers degrés (mesuré : l'horizon est à 70 px du haut d'une image de 285). `AIR.ciel` règle la profondeur du bleu. Converties en couleurs de toile par `versToile`. */
export const CIEL: readonly (readonly [number, readonly number[], readonly number[]])[] = [
  [0, AIR.froid, AIR.chaud], [0.012, [188, 206, 230], [241, 231, 208]], [0.035, [172, 198, 231], [236, 228, 212]], [0.065, [136, 176, 226], [200, 210, 222]],
  [0.105, [100, 150, 214], [146, 180, 220]], [0.15, [78, 130, 204], [100, 146, 208]], [0.3, [58, 108, 188], [64, 114, 190]], [1, [34, 74, 150], [34, 74, 150]]];
const tableCiel = (): number[][] => CIEL.map(([h, fr, ch]) => [h, ...versToile(fr.map((v, i) => Math.max(0, AIR.froid[i] + (v - AIR.froid[i]) * AIR.ciel))), ...versToile(ch.map((v, i) => Math.max(0, AIR.chaud[i] + (v - AIR.chaud[i]) * AIR.ciel)))]);
const rvb = (c: readonly number[], a = 1): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** T295 — quelques grands cumulus bas et lointains, flous exprès (le premier essai, à bords nets, se lisait comme un dessin) : sommets clairs, bases plates et ombrées, bleu-gris. Peints sur la toile du ciel
 *  (hémisphère du haut ; `W` couvre 360°, `H` 90°), le ciel peint comme le ciel photo. [azimut de la toile, hauteur de la base,
 *  largeur, hauteur] en degrés ; aucun à moins de 40° du soleil. Chaque nuage : des bouffées en dégradés ronds sur une petite
 *  toile, puis l'ombre de la base et le flanc opposé au soleil posés sur ce qui est peint, la base coupée droite, en doux. */
export const CUMULUS = { liste: [[258, 7.5, 34, 7], [304, 10.5, 22, 5], [218, 8.5, 24, 5.5], [172, 7, 30, 6.5], [128, 10, 20, 4.5], [342, 8, 24, 5.5], [84, 9, 22, 5]],
  clair: [243, 241, 236], ombre: [158, 172, 200], graine: 295 } as const;
export function cumulusSurToile(g: CanvasRenderingContext2D, W: number, H: number): void {
  const r = rng(CUMULUS.graine), deg = W / 360, clair = versToile(CUMULUS.clair), ombre = versToile(CUMULUS.ombre), cv = document.createElement('canvas'), c = cv.getContext('2d')!;
  for (const [az, el, larg, haut] of CUMULUS.liste) {
    const cw = cv.width = Math.ceil(larg * deg), m = 8, ch = Math.ceil(haut * deg), n = Math.round(larg * 3.4); cv.height = ch + m;
    for (let i = 0; i < n; i++) {
      const u = 0.1 + 0.8 * ((i + r()) / n), dome = (0.45 + 0.55 * r()) * Math.sin(Math.PI * u) ** 0.8, rr = ch * (0.2 + 0.3 * r() * r()) * (0.55 + 0.45 * dome), y = ch - rr * 0.5 - r() * dome * (ch - rr * 1.6), x = u * cw;
      const b = c.createRadialGradient(x, y, 0, x, y, rr); b.addColorStop(0, rvb(clair, 0.85)); b.addColorStop(0.3, rvb(clair, 0.7)); b.addColorStop(1, rvb(clair, 0));
      c.fillStyle = b; c.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
    }
    c.globalCompositeOperation = 'source-atop';
    const bas = c.createLinearGradient(0, 0, 0, ch); bas.addColorStop(0.2, rvb(ombre, 0)); bas.addColorStop(0.6, rvb(ombre, 0.3)); bas.addColorStop(1, rvb(ombre, 0.8));
    c.fillStyle = bas; c.fillRect(0, 0, cw, ch + m);
    const da = (az - 0.064 * 360 + 540) % 360 - 180, versSoleil = da > 0 ? 0 : cw, flanc = c.createLinearGradient(versSoleil, 0, cw - versSoleil, 0);
    flanc.addColorStop(0.3, rvb(ombre, 0)); flanc.addColorStop(1, rvb(ombre, 0.3)); c.fillStyle = flanc; c.fillRect(0, 0, cw, ch + m);
    c.globalCompositeOperation = 'destination-out';
    const coupe = c.createLinearGradient(0, ch - 9, 0, ch + 2); coupe.addColorStop(0, 'rgba(0,0,0,0)'); coupe.addColorStop(1, '#000'); c.fillStyle = coupe; c.fillRect(0, ch - 9, cw, m + 9);
    c.globalCompositeOperation = 'source-over';
    const x0 = az * deg - cw / 2, y0 = H - (el + haut) * deg;
    g.globalAlpha = 0.9; for (const dx of [-W, 0, W]) if (x0 + dx < W && x0 + dx + cw > 0) g.drawImage(cv, x0 + dx, y0); g.globalAlpha = 1;
  }
  cv.width = cv.height = 0;
}

/** T295 — met le ciel photo à l'accord du ciel peint, sans toucher à son fichier : bleu approfondi vers le zénith (un produit
 *  par un dégradé, en quatre bandes), les mêmes cumulus, puis la bande d'horizon du voile, chaude vers le soleil, sur les 9
 *  derniers degrés (dernière ligne = la couleur du voile dans chaque direction). En morceaux : la photo arrive en jeu. */
export function* accorderCiel(g: CanvasRenderingContext2D, W: number, H: number): Generator<void, void> {
  const z = g.createLinearGradient(0, 0, 0, H), q = (c: number[]) => rvb(c.map(v => Math.round(255 - (255 - v) * AIR.ciel)));
  z.addColorStop(0, q([140, 180, 236])); z.addColorStop(0.78, q([168, 202, 248])); z.addColorStop(0.87, q([184, 212, 250])); z.addColorStop(0.92, q([214, 230, 255])); z.addColorStop(0.955, '#fff');
  for (let k = 0; k < 4; k++) { g.globalCompositeOperation = 'multiply'; g.fillStyle = z; g.fillRect(0, Math.round(k * H * 0.96 / 4), W, Math.round((k + 1) * H * 0.96 / 4) - Math.round(k * H * 0.96 / 4)); g.globalCompositeOperation = 'source-over'; yield; }
  cumulusSurToile(g, W, H);
  yield;
  const B = Math.ceil(H * 0.1), bande = document.createElement('canvas'); bande.width = W; bande.height = B;
  const b = bande.getContext('2d')!, tour = (k: CanvasRenderingContext2D) => { const t = k.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i <= 48; i++) t.addColorStop(i / 48, rvb(versToile(couleurAir(Math.cos((i / 48 - 0.064) * 2 * Math.PI))))); return t; };
  b.fillStyle = tour(b); b.fillRect(0, 0, W, B); b.globalCompositeOperation = 'destination-in';
  const a = b.createLinearGradient(0, 0, 0, B); a.addColorStop(0, 'rgba(0,0,0,0)'); a.addColorStop(0.5, 'rgba(0,0,0,0.5)'); a.addColorStop(0.84, 'rgba(0,0,0,0.92)'); a.addColorStop(1, '#000'); b.fillStyle = a; b.fillRect(0, 0, W, B);
  g.drawImage(bande, 0, H - B); g.fillStyle = tour(g); g.fillRect(0, H - 1, W, 1); bande.width = bande.height = 0;
}
/** Teinte (par canal, valeurs codées) qui ramène le ciel repeint de T80 à la moyenne de celui de T36 : posée par la carte
 *  d'environnement, relue par le reflet de la Seine (`sud.ts`), pour que l'appoint de lumière et l'eau gardent leur couleur. */
export const TEINTE_T36: [number, number, number] = [1, 1, 1];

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
  // Ciel d'un après-midi d'été presque dégagé (T80 étape 2 : les cumulus peints, lus comme du papier déchiré, sont retirés).
  // Fond : bleu profond à peine sarcelle au zénith, bande pâle et chaude sur l'horizon (dernière ligne = HAZE),
  // plus chaude du côté du soleil. Par-dessus, peu de chose : quelques voiles hauts, fins et étirés (un bruit fractal lu très
  // allongé dans le sens du vent, sur une nappe vue en perspective au-dessus d'une terre courbe : filaments serrés et aplatis
  // au loin), et un banc bas et flou posé sur l'horizon lointain. Calculé à 1024 × 256 puis agrandi : la toile (2048 × 512)
  // ne couvre que l'hémisphère du haut ; sous l'horizon, la sphère répète la dernière ligne.
  return canvasTex(2048, 512, (g, W, H) => {
    const w = W / 2, h = H / 2, pt = document.createElement('canvas'); pt.width = w; pt.height = h;
    const gp = pt.getContext('2d')!, F = fbmTuile(512, 5), img = gp.createImageData(w, h), px = img.data;
    const azS = 0.064 * 2 * Math.PI, eS = Math.atan(1 / SH.k);
    // [hauteur (0 = horizon, 1 = zénith), r, v, b] : la première ligne est HAZE
    // (étape 3 : la bande pâle montait jusqu'à 16° et couvrait tout le ciel visible à la caméra du jeu ; elle tient en 4°)
    const fond = tableCiel();
    const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let y = 0; y < h; y++) {
      const ef = 1 - (y + 0.5) / h, e = ef * Math.PI / 2, se = Math.sin(e), d = (Math.sqrt(1600 * se * se + 81) - 40 * se) * Math.cos(e);
      let k = 0; while (fond[k + 1][0] < ef) k++;
      const c0 = fond[k], c1 = fond[k + 1], t = (ef - c0[0]) / (c1[0] - c0[0]);
      // voiles : aucun sur l'horizon, fondus dans la brume avec la distance ; banc : entre 1° et 6° de hauteur
      const voileY = lisse(0.07, 0.2, ef) * (1 - 0.6 * lisse(0.65, 1, ef)) * 0.5, bancY = lisse(0.008, 0.028, ef);
      for (let x = 0; x < w; x++) {
        const az = (x + 0.5) / w * 2 * Math.PI, i = (y * w + x) * 4, X = Math.cos(az) * d, Y = Math.sin(az) * d; let da = Math.abs(az - azS); if (da > Math.PI) da = 2 * Math.PI - da;
        const chaud = lobeAir(Math.cos(da)), fr = (q: number) => c0[q] + (c1[q] - c0[q]) * t;
        let R = fr(1) + (fr(4) - fr(1)) * chaud, G = fr(2) + (fr(5) - fr(2)) * chaud, B = fr(3) + (fr(6) - fr(3)) * chaud;
        // voiles le long du vent (0,5 rad), ondulés par un bruit lent, en paquets clairsemés ; le tour du soleil reste net
        const pli = F(X * 0.17 + 0.11, Y * 0.17 + 0.47) - 0.5, u = X * 0.878 + Y * 0.479 + pli * 1.1, v = Y * 0.878 - X * 0.479, paquet = lisse(0.5, 0.66, F(X * 0.09 + 0.31, Y * 0.09 + 0.63));
        const a = paquet > 0 ? paquet * voileY * lisse(0.46, 0.8, F(u * 0.85, v * 0.2)) * (1 - Math.exp(-(da * da + (e - eS) * (e - eS)) / 0.06)) : 0;
        R += (250 - R) * a; G += (250 - G) * a; B += (248 - B) * a;
        // banc lointain : bosses douces le long de l'horizon (bruit périodique en azimut), dessus flou
        const bosse = F(az * 0.4775, 0.3), haut = 0.04 + 0.05 * bosse + 0.012 * F(az * 1.7507, 0.7), a2 = bancY * (1 - lisse(haut * 0.45, haut, ef)) * lisse(0.4, 0.62, bosse) * 0.6;
        px[i] = R + (246 - R) * a2; px[i + 1] = G + (243 - G) * a2; px[i + 2] = B + (236 - B) * a2; px[i + 3] = 255;
      }
    }
    gp.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(pt, 0, 0, W, H); pt.width = pt.height = 0;
    cumulusSurToile(g, W, H);
    soleilSurToile(g, W, H);
  });
}

/** Soleil du jeu sur une toile de ciel (hémisphère du haut) : disque net et halo chaud serré, là où sont les ombres. Commun au
 *  ciel peint et au ciel photo (`ciel-photo.ts`). */
export function soleilSurToile(g: CanvasRenderingContext2D, W: number, H: number): void {
  const w = W / 2, h = H / 2, su = 0.064 * w, sv = h * (1 - Math.atan(1 / SH.k) / (Math.PI / 2));
  // mesures en demi-pixels de la toile
  g.save(); g.scale(2, 2);
  for (const dx of [0, w]) {
    const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 150);
    glow.addColorStop(0, 'rgba(255,253,244,1)'); glow.addColorStop(0.06, 'rgba(255,251,236,1)'); glow.addColorStop(0.1, 'rgba(255,244,214,0.6)'); glow.addColorStop(0.4, 'rgba(255,240,210,0.24)'); glow.addColorStop(0.7, 'rgba(255,240,210,0.08)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = glow; g.fillRect(su + dx - 150, sv - 150, 300, 300);
  }
  g.restore();
}

// Carte d'environnement (revue D-4, D-5 ; été en T36) : le ciel seul rendait l'or et le bronze plats. On y ajoute ce qu'un métal
// poli reflète vraiment sur la place : le ciel bleu et son soleil, l'horizon de façades crème ensoleillées à fenêtres sombres et
// toits d'ardoise, des arbres en feuilles, puis le sol clair. Image d'équirectangle, filtrée une fois par PMREM au chargement.
// `photo` (T244, B186) : le même dessin sur le ciel photo, après le départ, pour les reflets nets (reflets-ciel.ts) ; en morceaux.
export function* toileEnv(ciel: CanvasImageSource, photo: boolean): Generator<void, HTMLCanvasElement> {
  const cv = document.createElement('canvas'), w = cv.width = 512, h = cv.height = 256, g = cv.getContext('2d', photo ? { willReadFrequently: true } : undefined)!;
  // la toile du ciel ne couvre que l'hémisphère du haut ; en jeu, elle est réduite en huit bandes (relire un pixel fait le travail tout de suite)
  if (photo) for (let i = 0; i < 8; i++) { g.drawImage(ciel, 0, i * 64, 2048, 64, 0, i * 16, w, 16); g.getImageData(0, i * 16, 1, 1); yield; }
  else g.drawImage(ciel, 0, 0, w, h / 2);
  // T80 : le ciel repeint est plus pâle et plus chaud que celui de T36. Pour que l'appoint que cette carte donne au sol, aux
  // façades et aux gens reste celui d'avant (ni plus clair, ni plus chaud, ni plus bleu à l'ombre), sa moitié ciel est ramenée,
  // canal par canal, à la moyenne du ciel de T36 (linéaire, pondérée pour une surface horizontale, mesurée sur origin/main
  // à cette résolution). Les reflets gardent les formes du nouveau ciel, un peu plus bleues que lui.
  // une seule bande au chargement : la carte y reste celle d'avant, au bit près
  const B = photo ? 8 : h / 2, bandes: ImageData[] = [], moy = [0, 0, 0], lin = Float64Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)); let poids = 0;
  for (let y0 = 0; y0 < h / 2; y0 += B) { const im = g.getImageData(0, y0, w, B), q = im.data; bandes.push(im);
    for (let y = 0; y < B; y++) { const e = (1 - (y0 + y + 0.5) / (h / 2)) * Math.PI / 2, pe = Math.sin(e) * Math.cos(e); poids += pe * w;
      for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) moy[c] += pe * lin[q[(y * w + x) * 4 + c]]; }
    yield; }
  // T244 : la photo est deux fois plus claire et bien moins bleue ; ramenée canal par canal, ses nuages seraient bleus. Un seul
  // gain pour les trois canaux : la clarté moyenne du ciel peint (rien ne saute sur les voitures), les teintes de la photo.
  const T36 = [0.0943, 0.2283, 0.6299], clair = (v: number[]) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], uni = clair(T36) * poids / clair(moy);
  const gain = T36.map((v, c) => Math.pow(photo ? uni : v * poids / moy[c], 1 / 2.2));
  if (!photo) gain.forEach((v, c) => { TEINTE_T36[c] = v; });
  for (let k = 0; k < bandes.length; k++) { const q = bandes[k].data; for (let i = 0; i < q.length; i += 4) for (let c = 0; c < 3; c++) q[i + c] = Math.min(255, q[i + c] * gain[c]);
    g.putImageData(bandes[k], 0, k * B); yield; }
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
  return cv;
}

/** Déroule d'un trait un travail écrit en morceaux (au chargement). */
const fini = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

/** Brume, ciel, carte d'environnement, lumières (T36) ; le soleil et son ombre suivent le joueur. */
export function ciel(d: Decor): void {
  const { scene, renderer } = d;
  scene.fog = new THREE.Fog(HAZE, -AIR.debut, AIR.moitie);
  const skyTex = skyTexture(); skyTex.repeat.set(1, 2); skyTex.offset.set(0, -1);   // hémisphère du haut seulement ; dessous : dernière ligne (horizon) répétée
  const voute = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  voute.name = 'ciel'; scene.add(voute);   // nommé pour la nuit du passage secret (T64a, decor/nuit.ts)
  // Reflets : le ciel sert de carte d'environnement aux carrosseries, aux vitres et à l'eau
  const toile = fini(toileEnv(skyTex.image as HTMLCanvasElement, false)), envSrc = new THREE.CanvasTexture(toile); envSrc.colorSpace = THREE.SRGBColorSpace; envSrc.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(envSrc).texture; scene.environment = env; pm.dispose(); envSrc.dispose();
  scene.environmentIntensity = JOUR.env;
  // T38 : `envMapIntensity` d'un matériau n'agit que si la carte lui est donnée en propre (sinon Three.js applique l'intensité de
  // la scène). Les matières qui doivent refléter le ciel la reçoivent donc explicitement : métal et dorures ici, vitres des palais,
  // eau des fontaines plus bas, carrosseries et vitres dans cars.ts (qui lit `scene.environment`).
  vcMetal.envMap = env;

  // Lumière d'été (T36, T91) : soleil chaud et fort à 30°, ciel bleu en appoint, plus faible et plus froid depuis T91 (`JOUR`, soleil.ts)
  scene.add(new THREE.HemisphereLight(JOUR.ciel, JOUR.sol, JOUR.hemiI));
  const sun = new THREE.DirectionalLight(JOUR.soleil, JOUR.soleilI);
  const sunDir = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -OMBRE_DEMI; sc.right = sc.top = OMBRE_DEMI; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  d.skyTex = skyTex; d.env = env; d.sun = sun; d.sunDir = sunDir;
  // la carte est tirée : la toile est relue maintenant, avant le jeu, puis rendue
  cielPhotoInit(scene, renderer, voute, creerReflets(renderer, env, toile.getContext('2d')!.getImageData(0, 0, toile.width, toile.height))); toile.width = toile.height = 0;
  const off = new THREE.Vector3();
  d.maj.push((_t, px, py) => {
    // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
    const texel = 2 * OMBRE_DEMI / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
    OMBRE_CENTRE.x = px; OMBRE_CENTRE.y = py;
    sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
  });
}

