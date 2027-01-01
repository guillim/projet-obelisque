// T1397 : l'herbe de la pelouse du stade, peinte au montage (du bruit se comprime mal : elle pèserait plus que le stade), et ses filets.
import * as THREE from 'three';
import { TERRAIN } from '@shared/match-types';
import { rng } from './outils';

/** `cote` : pixels de la tuile d'herbe (4 m) ; `ligne` : pixels en travers d'une bande de ligne (herbe, blanc, herbe, un tiers chacun). */
export const HERBE = { cote: 512, ligne: 48, brins: 26000 };
/** Brins penchés au hasard, du plus sombre au plus clair ; la tuile se raccorde, et sa teinte moyenne ne se voit pas se répéter. */
export function* peindreHerbe(): Generator<void, { l: number; hl: number; px: Uint8Array; ligne: Uint8Array }> {
  const n = HERBE.cote, h = HERBE.ligne, v = new Float32Array(n * n).fill(0.5), r = rng(1397), px = new Uint8Array(n * n * 4), ligne = new Uint8Array(n * h * 4);
  for (let b = 0; b < HERBE.brins; b++) {
    let x = r() * n, y = r() * n; const a = r() * 6.283, dx = Math.cos(a), dy = Math.sin(a), long = 5 + r() * 9, c = 0.5 + (b / HERBE.brins - 0.45) * 0.75 + (r() - 0.5) * 0.3;
    for (let k = 0; k < long; k++) { v[(Math.floor(y) & (n - 1)) * n + (Math.floor(x) & (n - 1))] = c * (0.75 + 0.4 * k / long); x += dx; y += dy; }
    if ((b & 2047) === 2047) yield;
  }
  const vert = (o: Uint8Array, j: number, c: number): void => { o[j] = 58 + 66 * c; o[j + 1] = 90 + 80 * c; o[j + 2] = 44 + 40 * c; o[j + 3] = 255; };
  for (let i = 0; i < n * n; i++) { vert(px, i * 4, v[i]); if ((i & 65535) === 65535) yield; }
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    // le blanc est peint sur les brins : bord effrangé, quelques brins verts au travers
    const i = y * n + x, c = v[((y * 5 + 77) & (n - 1)) * n + x], d = Math.abs(y + 0.5 - h / 2) / (h / 6) + (c - 0.5) * 0.35; vert(ligne, i * 4, c);
    if (d < 1 && c > 0.2) { ligne[i * 4] = 212 + 40 * c; ligne[i * 4 + 1] = 218 + 36 * c; ligne[i * 4 + 2] = 204 + 42 * c; }
  }
  return { l: n, hl: h, px, ligne };
}

/** Le filet au choc : `creux` (m) au plus, sur `rayon` m, en `monte` s, puis il revient en ondulant ; immobile après `duree` s. */
export const FILET = { creux: 0.5, rayon: 0.85, monte: 0.07, amorti: 2.1, pouls: 8.5, duree: 2.4 };
interface Choc { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }
/** Les deux filets dans un seul maillage. Repère : celui du groupe du stade (x, hauteur, -y de la simulation). */
export class Filets {
  private readonly pos: THREE.BufferAttribute;
  private readonly repos: Float32Array;
  private readonly libre: Float32Array;
  private readonly chocs: Choc[] = [0, 1].map(() => ({ t: Infinity, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }));
  constructor(o: THREE.Mesh) {
    this.pos = o.geometry.attributes.position as THREE.BufferAttribute; this.pos.setUsage(THREE.DynamicDrawUsage); this.repos = Float32Array.from(this.pos.array);
    // un point tient au cadre et au sol : il bouge d'autant plus qu'il en est loin
    const q = this.repos, n = q.length / 3, serre = (d: number, l: number) => Math.min(1, Math.max(0, d / l)); this.libre = new Float32Array(n);
    for (let i = 0; i < n; i++) this.libre[i] = serre(Math.abs(q[i * 3]) - TERRAIN.demiL - TERRAIN.poteau, 0.7) * serre(q[i * 3 + 1], 0.5) * (0.2 + 0.8 * serre(TERRAIN.butDemi + TERRAIN.poteau - Math.abs(q[i * 3 + 2]), 0.6));
  }
  /** Ballon dans le but gauche (0) ou droit (1), au point (x, y, z) de la simulation : la nappe la plus proche est poussée vers le dehors. */
  choc(cote: 0 | 1, x: number, y: number, z: number): void {
    const c = this.chocs[cote], s = cote ? 1 : -1, fond = TERRAIN.demiL + TERRAIN.butProf - x * s, flanc = TERRAIN.butDemi - Math.abs(y), haut = TERRAIN.butH - z;
    c.t = 0; c.x = x; c.y = z; c.z = -y; c.nx = c.ny = c.nz = 0;
    if (fond <= flanc && fond <= haut) { c.nx = s; c.x = s * (TERRAIN.demiL + TERRAIN.butProf); } else if (flanc <= haut) { c.nz = y > 0 ? -1 : 1; c.z = c.nz * TERRAIN.butDemi; } else { c.ny = 1; c.y = TERRAIN.butH; }
  }
  image(dt: number): void {
    const p = this.pos.array as Float32Array, q = this.repos; let bouge = false;
    for (let cote = 0; cote < 2; cote++) {
      const c = this.chocs[cote]; if (c.t > FILET.duree) continue;
      c.t += dt; bouge = true; const fin = c.t > FILET.duree, s = cote ? 1 : -1;
      const a = fin ? 0 : FILET.creux * Math.min(1, c.t / FILET.monte) * Math.exp(-FILET.amorti * c.t) * (1 - c.t / FILET.duree);
      for (let i = 0; i < q.length; i += 3) {
        if (q[i] * s < 0) continue;
        const dx = q[i] - c.x, dy = q[i + 1] - c.y, dz = q[i + 2] - c.z, d2 = dx * dx + dy * dy + dz * dz;
        const e = a * this.libre[i / 3] * (Math.exp(-d2 / (2 * FILET.rayon * FILET.rayon)) * 0.8 + 0.2 * Math.exp(-d2 / 12)) * Math.cos(FILET.pouls * Math.max(0, c.t - FILET.monte) - Math.sqrt(d2) * 1.1 * Math.min(1, c.t * 4));
        p[i] = q[i] + e * c.nx; p[i + 1] = q[i + 1] + e * c.ny; p[i + 2] = q[i + 2] + e * c.nz;
      }
    }
    if (bouge) this.pos.needsUpdate = true;
  }
}
