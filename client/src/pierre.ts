// Pierre gravée (T7) : fût de l'obélisque en granit rose, trois colonnes de signes en creux par face (la centrale plus large et plus
// profonde, comme sur l'original), cartouches, filets, usure. Signes abstraits inventés, aucun hiéroglyphe recopié.
// Deux toiles dessinées par le même code : la couleur (creux plus sombres, arête claire côté lumière) et une carte de relief
// (noir = creux) lue en `bumpMap` : le relief suit l'éclairage sans géométrie de plus.
import * as THREE from 'three';

type G = CanvasRenderingContext2D;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function rrect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Un signe abstrait de taille s centré en (x, y), en tracé plein (le relief et la couleur utilisent le même chemin). */
function glyph(g: G, k: number, x: number, y: number, s: number, r: () => number): void {
  g.beginPath();
  switch (k) {
    case 0: g.arc(x, y, s * 0.42, 0, 7); break;                                                             // disque
    case 1: g.arc(x, y, s * 0.44, 0, 7); g.arc(x, y, s * 0.24, 0, 7, true); break;                          // anneau
    case 2: g.arc(x, y + s * 0.2, s * 0.46, Math.PI, 0); g.closePath(); break;                               // demi-disque
    case 3: g.rect(x - s * 0.5, y - s * 0.09, s, s * 0.18); break;                                           // barre
    case 4: g.rect(x - s * 0.5, y - s * 0.3, s, s * 0.15); g.rect(x - s * 0.5, y + s * 0.15, s, s * 0.15); break;
    case 5: g.moveTo(x - s * 0.42, y + s * 0.4); g.lineTo(x, y - s * 0.42); g.lineTo(x + s * 0.42, y + s * 0.4); g.closePath(); break;
    case 6: { const n = 4; g.moveTo(x - s * 0.5, y); for (let i = 1; i <= n * 2; i++) g.lineTo(x - s * 0.5 + i * s / (n * 2), y + (i % 2 ? -1 : 1) * s * 0.16);   // ondes
      for (let i = n * 2; i >= 0; i--) g.lineTo(x - s * 0.5 + i * s / (n * 2), y + 0.12 * s + (i % 2 ? -1 : 1) * s * 0.16); g.closePath(); break; }
    case 7: g.rect(x - s * 0.36, y - s * 0.36, s * 0.72, s * 0.72); g.rect(x - s * 0.18, y + s * 0.18, s * 0.36, -s * 0.36); break;   // carré évidé
    case 8: g.ellipse(x, y, s * 0.18, s * 0.46, 0.35, 0, 7); break;                                          // feuille
    case 9: g.rect(x - s * 0.08, y - s * 0.46, s * 0.16, s * 0.92); g.arc(x + s * 0.1, y - s * 0.32, s * 0.2, Math.PI, 0); g.rect(x + s * 0.22, y - s * 0.32, s * 0.08, s * 0.2); break;   // crosse
    case 10: g.ellipse(x - s * 0.08, y + s * 0.08, s * 0.34, s * 0.22, 0, 0, 7); g.moveTo(x + s * 0.2, y); g.lineTo(x + s * 0.5, y - s * 0.24); g.lineTo(x + s * 0.44, y + s * 0.14); g.closePath();
      g.rect(x - s * 0.3, y + s * 0.26, s * 0.08, s * 0.22); g.rect(x - s * 0.02, y + s * 0.26, s * 0.08, s * 0.22); break;   // forme animale stylisée
    default: { const w = s * (0.3 + r() * 0.2); g.rect(x - w / 2, y - s * 0.46, w, s * 0.92); }                 // pilier
  }
  g.fill('evenodd');
}

/** Atlas du fût : 4 faces côte à côte (u de 0 à 1 autour de la pyramide tronquée), v le long des 22 m. */
export function obeliskTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 1024, H = 2048, F = W / 4;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cc = mk(), ch = mk(), g = cc.getContext('2d')!, h = ch.getContext('2d')!;
  const r = rng(21);
  // granit rose-gris : grain, cristaux sombres et clairs, nuances par plaques
  g.fillStyle = '#c29685'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, r() > 0.5 ? 'rgba(150,100,90,0.18)' : 'rgba(220,180,160,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(r() * W, r() * H); g.scale(40 + r() * 90, 60 + r() * 200); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }
  for (let i = 0; i < 60000; i++) { const v = r(); g.fillStyle = v > 0.6 ? 'rgba(255,228,210,0.12)' : v > 0.3 ? 'rgba(90,40,30,0.12)' : 'rgba(30,24,26,0.12)'; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  h.fillStyle = '#fff'; h.fillRect(0, 0, W, H);
  for (let i = 0; i < 20000; i++) { h.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'; h.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }   // grain sensible au toucher
  // colonnes : filets verticaux, signes en creux, cartouches ; la centrale plus large et plus profonde
  const cols: [number, number, number][] = [[0.2, 0.17, 0.55], [0.5, 0.24, 0.85], [0.8, 0.17, 0.55]];   // position, largeur (fractions de face), profondeur
  for (let f = 0; f < 4; f++) for (const [cx0, cw, deep] of cols) {
    const cx = f * F + cx0 * F, w = cw * F, top = 70, bot = H - 60;
    for (const sx of [-1, 1]) { g.fillStyle = 'rgba(70,32,24,0.45)'; g.fillRect(cx + sx * w / 2 - 1, top, 2.5, bot - top); h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(cx + sx * w / 2 - 1, top, 2.5, bot - top); }
    let y = top + 14;
    while (y < bot - 40) {
      const s = w * (0.62 + r() * 0.2);
      if (r() < 0.06 && y < bot - 4 * s) {                                                               // cartouche : cadre arrondi, petits signes dedans
        const ch2 = s * 2.6;
        for (const [c, col, lw] of [[h, `rgba(0,0,0,${deep})`, 4], [g, 'rgba(70,32,24,0.62)', 3.5]] as [G, string, number][]) {
          c.strokeStyle = col; c.lineWidth = lw; rrect(c, cx - s * 0.48, y, s * 0.96, ch2, s * 0.4); c.stroke(); c.fillStyle = col; c.fillRect(cx - s * 0.5, y + ch2 + 3, s, 4); }
        for (let k = 0; k < 3; k++) { const kk = Math.floor(r() * 11), yy = y + s * 0.5 + k * s * 0.72;
          // relief : ombre portée du bord haut-gauche dans le creux, puis le creux ; couleur : creux plus sombre, arête basse claire
          h.fillStyle = `rgba(0,0,0,${deep})`; glyph(h, kk, cx, yy, s * 0.52, r);
          g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, kk, cx + 1.5, yy + 1.5, s * 0.52, r); g.fillStyle = 'rgba(66,30,22,0.62)'; glyph(g, kk, cx, yy, s * 0.52, r); }
        y += ch2 + 22; continue;
      }
      const kk = Math.floor(r() * 12);
      if (r() < 0.25) {                                                                                     // deux petits signes côte à côte
        for (const dx of [-0.24, 0.24]) { const k2 = Math.floor(r() * 9); h.fillStyle = `rgba(0,0,0,${deep})`; glyph(h, k2, cx + dx * w, y + s * 0.3, s * 0.42, r);
          g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, k2, cx + dx * w + 1.5, y + s * 0.3 + 1.5, s * 0.42, r); g.fillStyle = 'rgba(66,30,22,0.6)'; glyph(g, k2, cx + dx * w, y + s * 0.3, s * 0.42, r); }
        y += s * 0.7 + 8; continue;
      }
      h.fillStyle = `rgba(0,0,0,${deep})`; glyph(h, kk, cx, y + s / 2, s, r);
      g.fillStyle = 'rgba(255,225,205,0.35)'; glyph(g, kk, cx + 1.5, y + s / 2 + 1.5, s, r); g.fillStyle = 'rgba(66,30,22,0.6)'; glyph(g, kk, cx, y + s / 2, s, r);
      y += s + 10 + r() * 8;
    }
  }
  // éclats et épaufrures sur les arêtes, coulures de pluie, base plus sombre
  for (let f = 0; f <= 4; f++) for (let i = 0; i < 26; i++) { const x = f * F + (r() - 0.5) * 10, y = r() * H, s = 3 + r() * 8;
    g.fillStyle = 'rgba(120,80,70,0.5)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); h.fillStyle = 'rgba(0,0,0,0.5)'; h.beginPath(); h.arc(x, y, s, 0, 7); h.fill(); }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.9, l = 60 + r() * 300, gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, 'rgba(70,55,55,0)'); gr.addColorStop(0.3, 'rgba(70,55,55,0.12)'); gr.addColorStop(1, 'rgba(70,55,55,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, l); }
  const ao = g.createLinearGradient(0, H - 240, 0, H); ao.addColorStop(0, 'rgba(40,20,30,0)'); ao.addColorStop(1, 'rgba(40,20,30,0.3)'); g.fillStyle = ao; g.fillRect(0, H - 240, W, 240);
  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  // relief à demi-résolution : trois lectures par pixel, autant les garder légères ; les signes y font encore 10 à 20 px
  const cb = document.createElement('canvas'); cb.width = W / 2; cb.height = H / 2; cb.getContext('2d')!.drawImage(ch, 0, 0, W / 2, H / 2);
  const bump = new THREE.CanvasTexture(cb);
  return { map, bump };
}
