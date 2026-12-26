// La ville lointaine à Noël (T435) : ses murs, ses pignons et ses toits ne sont pas éclairés par la scène (lumière du jour cuite dans les
// couleurs de sommets, lointain.ts) ; seulement assombris, ils restaient kaki et sans neige à côté des palais bleus. Rien par pixel, aucun
// programme, aucun triangle, aucune texture de plus :
//  - `cuireHiver` recuit les couleurs de sommets sous la lune et le ciel de Noël, ceux-là mêmes qui éclairent les palais
//    (`LUMIERE_NOEL`), et couvre de neige ce qui regarde le ciel (toits plats, dessus des souches, des murets, des coupoles) ;
//  - `peindreHiver` pose la neige mince sur la texture de la ville : balcons, bandeaux, corniche, lucarnes, bas et joints des mansardes.
// Tout se fait dans le noir du passage ; le jour et la nuit du festival retrouvent leurs couleurs et leur texture au bit près.
import * as THREE from 'three';
import { SH } from '../soleil';
import { V_PIGNON } from '../pignon';
import { MADELEINE, TEMPLE_NOEL, TEMPLE_Y, V_FAC, V_MAN, V_SOL_SEUIL, V_ZINC } from '../lointain';

type V3 = [number, number, number];
/** Lumières du monde de Noël, partagées par la scène (`NOEL`, noel.ts) et par la ville lointaine : `plat` divise les matières sans
 *  éclairage, `chantier` teinte en plus celle des chantiers et de la grille du jardin (temporaire.ts). */
export const LUMIERE_NOEL = { lune: { c: 0xd2deff, i: 2.3 }, hemi: { ciel: 0x86a2e4, sol: 0xa4a6cc, i: 2.8 }, plat: 0.5, chantier: [1.0, 1.15, 1.5] as V3 };
/** `reflet` : ce que la carte d'environnement ajoute aux murs éclairés ; `pierre` : du blond de la tuile vers le gris pâle des palais ;
 *  `neige` : couleur propre (celle de `neige.ts`) ; `prise` : normale verticale où elle commence à tenir, puis couvre ; `ardoise` : part
 *  de la teinte d'un toit que la neige efface dans la pente. */
export const HIVER = { reflet: [0.04, 0.06, 0.12], pierre: [0.76, 0.81, 0.98], neige: [0.80, 0.86, 0.95], prise: [0.35, 0.8], ardoise: 0.35 };

const lin = (hex: number): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
/** Lumière reçue par une face de normale (nx, ny, nz) (rendu) sous la lune de Noël, à l'échelle des matières sans éclairage. */
export function lumiereHiver(nx: number, ny: number, nz: number): V3 {
  const el = Math.atan(1 / SH.k), hl = Math.hypot(SH.dx, SH.dy), { lune, hemi, plat } = LUMIERE_NOEL, L = lin(lune.c), C = lin(hemi.ciel), S = lin(hemi.sol);
  const d = Math.max(0, (-nx * SH.dx + nz * SH.dy) / hl * Math.cos(el) + ny * Math.sin(el)), up = 0.5 + 0.5 * ny;
  return [0, 1, 2].map(k => ((L[k] * lune.i * d + (C[k] * up + S[k] * (1 - up)) * hemi.i) / Math.PI + HIVER.reflet[k]) / plat) as V3;
}
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Couleurs de sommets de Noël d'une géométrie du lointain ; `matiere` : couleur propre de chaque sommet (`Maille.m`). Feuillages et sols
 *  gardent celles du jour, que `NOEL.lointain` teinte dans le nuanceur ; le temple aussi, éclairé (`TEMPLE_NOEL`), sauf sa neige. */
export function cuireHiver(g: THREE.BufferGeometry, matiere: Float32Array): THREE.BufferAttribute {
  const p = g.attributes.position.array, uv = g.attributes.uv, jour = g.attributes.color.array, ix = g.index!.array, out = Float32Array.from(jour), fait = new Uint8Array(uv.count);
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (fait[a] && fait[b] && fait[c]) continue;
    const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, l = lumiereHiver(nx / n, ny / n, nz / n);
    for (const s of [a, b, c]) {
      fait[s] = 1; const v = uv.getY(s), facade = v <= V_FAC[1] + 1e-4, pente = v >= V_MAN[0] - 1e-4 && v <= V_MAN[1] + 1e-4, plat = v >= V_ZINC[0] - 1e-4 && v <= V_ZINC[1] + 1e-4;
      const blanc = v > V_PIGNON[0] - 1e-4 && v <= V_SOL_SEUIL; if (!facade && !pente && !plat && !blanc) continue;
      const y = -p[s * 3 + 2], temple = blanc && y > TEMPLE_Y && y < 2 * MADELEINE.y - TEMPLE_Y && Math.abs(p[s * 3]) < 23, k = blanc ? lisse(HIVER.prise[0], HIVER.prise[1], ny / n) : 0;
      for (let q = 0; q < 3; q++) { const m = matiere[s * 3 + q], o = s * 3 + q;
        if (temple) { out[o] = jour[o] + (HIVER.neige[q] * l[q] / TEMPLE_NOEL[q] - jour[o]) * k; continue; }
        // toit plat : la tuile repeinte est déjà blanche ; pente : la neige pâlit l'ardoise ; mur : pierre ramenée au gris des palais
        out[o] = l[q] * (plat ? 1 : pente ? m + (1 - m) * HIVER.ardoise : (Math.min(m, 1) * (1 - k) + HIVER.neige[q] * k) * (facade || k < 0.5 ? HIVER.pierre[q] : 1)); }
    }
  }
  return new THREE.BufferAttribute(out, 3);
}

/** Couleurs de Noël des chantiers, des séparateurs et du portail du jardin (B755) : `cuite` rend la lumière du jour posée par
 *  `bakeLight` ; celle de la lune la remplace, et la neige couvre les dessus. */
export function cuireHiverChantier(g: THREE.BufferGeometry, cuite: (n: THREE.Vector3) => V3): THREE.BufferAttribute {
  const jour = g.attributes.color, N = g.attributes.normal, out = new Float32Array(jour.count * 3), n = new THREE.Vector3(), T = LUMIERE_NOEL.chantier;
  for (let i = 0; i < jour.count; i++) { n.fromBufferAttribute(N, i); const l = lumiereHiver(n.x, n.y, n.z), c = cuite(n), k = lisse(HIVER.prise[0], HIVER.prise[1], n.y);
    const rb = jour.getX(i) / c[0] / Math.max(1e-6, jour.getZ(i) / c[2]), gres = rb > 1.25 && rb < 2.2;   // grès et pierre blonde : refroidis comme les murs
    for (let q = 0; q < 3; q++) { const m = jour.getComponent(i, q) / c[q] * (gres ? HIVER.pierre[q] : 1); out[i * 3 + q] = (m + (HIVER.neige[q] - m) * k) * l[q] / T[q]; } }
  return new THREE.BufferAttribute(out, 3);
}

/** Neige mince par-dessus la texture du jour, dans son repère (lignes 42 à 512, `villeTexture`). Tirages à part : la tuile du jour ne bouge pas. */
export function peindreHiver(g: CanvasRenderingContext2D): void {
  let s = 435; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), NEIGE = '#eef3fb';
  /** Bourrelet posé sur une ligne : bord haut droit, bord bas inégal, fondu en `e` px au plus. */
  const bourrelet = (x0: number, x1: number, y: number, e: number, a = 1) => { g.fillStyle = NEIGE; for (let x = x0; x < x1;) { const w = Math.min(x1 - x, 3 + r() * 9); g.globalAlpha = a * (0.75 + 0.25 * r()); g.fillRect(x, y, w, e * (0.55 + 0.45 * r())); x += w; } g.globalAlpha = 1; };
  // toits plats : une nappe, les joints devinés dessous, des creux bleutés, les châssis dégagés par leur chaleur
  g.fillStyle = 'rgba(232,239,250,0.9)'; g.fillRect(0, 42, 256, 56);
  for (let k = 0; k < 26; k++) { g.fillStyle = k % 2 ? 'rgba(170,186,216,0.22)' : 'rgba(255,255,255,0.4)'; g.fillRect(r() * 236, 44 + r() * 46, 14 + r() * 40, 2 + r() * 6); }
  // mansardes : faîte et gouttière chargés, langues de neige retenues entre les joints, chapeau sur chaque lucarne
  for (let k = 0; k < 24; k++) { const x = 5 + k * 10.67, h = 8 + r() * r() * 46, d = g.createLinearGradient(0, 100, 0, 104 + h); d.addColorStop(0, 'rgba(238,243,251,0.92)'); d.addColorStop(0.6, 'rgba(238,243,251,0.6)'); d.addColorStop(1, 'rgba(238,243,251,0)');
    g.fillStyle = d; g.fillRect(x + 1, 98, 9.2, 6 + h); const b = 3 + r() * 9; g.fillStyle = 'rgba(238,243,251,0.85)'; if ((x + 40) % 64 < 14 || (x + 40) % 64 > 40) g.fillRect(x + 1, 190 - b, 9.2, b); }
  for (let b = 0; b < 4; b++) { const x = b * 64 + 18; g.strokeStyle = NEIGE; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x - 4, 133); g.lineTo(x + 14, 120); g.lineTo(x + 32, 133); g.stroke(); bourrelet(x + 4, x + 24, 182, 3); }
  // façade : corniche, balcons filants et appuis, bandeau du premier étage
  bourrelet(0, 256, 190, 6);
  for (let b = 0; b < 4; b++) for (let f = 1; f <= 5; f++) { const x = b * 64, y = 448 - f * 49;
    if (f === 2 || f === 5) { bourrelet(x, x + 64, y + 43, 4); bourrelet(x, x + 64, y + 36, 1.6, 0.85); } else { bourrelet(x + 15, x + 49, y + 43, 3.4); bourrelet(x + 18, x + 46, y + 37, 1.4, 0.8); } }
  bourrelet(0, 256, 443, 4.5);
}
