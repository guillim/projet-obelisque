// Décor de l'Assaut (T1433) : les textures. Un tableau de dix couches (normale tirée du relief, clarté, hauteur), deux cartes de lumière, les nuages.
import * as THREE from 'three';
import type { Paquet } from './lecture';

const COUCHES = 10, COTE = 512;
/** Rend la main au navigateur entre deux tranches de travail (écran de chargement). */
export const souffler = (): Promise<void> => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
function pixels(b: ImageBitmap, toile: HTMLCanvasElement): Uint8ClampedArray {
  toile.width = b.width; toile.height = b.height;
  const x = toile.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); b.close();
  return x.getImageData(0, 0, toile.width, toile.height).data;
}
function grise(b: ImageBitmap): THREE.Texture {
  const t = new THREE.Texture(b); t.format = THREE.RedFormat; t.internalFormat = 'R8'; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
export interface Textures { tableau: THREE.DataArrayTexture; soleil: THREE.Texture; rebond: THREE.DataTexture; nuages: THREE.Texture; liberer(): void }
export async function preparer(P: Paquet): Promise<Textures> {
  const toile = document.createElement('canvas'), images = new Map(await Promise.all(['soleil', 'rebond', 'sol', 'nuages', ...Array.from({ length: COUCHES }, (_, i) => [`t${i}h`, `t${i}l`]).flat()].map(async n => [n, await P.image(n)] as const)));
  const de = (n: string) => pixels(images.get(n)!, toile), A = new Uint8Array(COTE * COTE * 4 * COUCHES);
  for (let c = 0; c < COUCHES; c++) {
    const h = de(`t${c}h`), l = de(`t${c}l`), o = c * COTE * COTE * 4, H = new Uint8Array(COTE * COTE);
    for (let i = 0; i < H.length; i++) H[i] = h[4 * i];
    // première ligne en bas : v monte, comme dans tools/assaut/matieres.mjs
    for (let y = 0; y < COTE; y++) {
      const s = (COTE - 1 - y) * COTE, haut = ((COTE - 2 - y + COTE) % COTE) * COTE, bas = ((COTE - y) % COTE) * COTE;
      for (let x = 0; x < COTE; x++) {
        const k = o + 4 * (y * COTE + x), a = (H[s + ((x + COTE - 1) & 511)] - H[s + ((x + 1) & 511)]) * 2.2, b = (H[bas + x] - H[haut + x]) * 2.2;
        A[k] = Math.max(0, Math.min(255, 127.5 + a)); A[k + 1] = Math.max(0, Math.min(255, 127.5 + b)); A[k + 2] = l[4 * (s + x)]; A[k + 3] = H[s + x];
      }
    }
    if (c % 2) await souffler();
  }
  const tableau = new THREE.DataArrayTexture(A, COTE, COTE, COUCHES); tableau.wrapS = tableau.wrapT = THREE.RepeatWrapping; tableau.minFilter = THREE.LinearMipmapLinearFilter; tableau.magFilter = THREE.LinearFilter; tableau.generateMipmaps = true; tableau.anisotropy = 4; tableau.needsUpdate = true;
  const r = de('rebond'), s = de('sol'), B = new Uint8Array(r.length); for (let i = 0; i < r.length; i += 4) { B[i] = r[i]; B[i + 1] = r[i + 1]; B[i + 2] = r[i + 2]; B[i + 3] = s[i]; }
  const rebond = new THREE.DataTexture(B, P.t.carte[0], P.t.carte[1]); rebond.minFilter = rebond.magFilter = THREE.LinearFilter; rebond.needsUpdate = true;
  const soleil = grise(images.get('soleil')!), nuages = grise(images.get('nuages')!); nuages.wrapS = THREE.RepeatWrapping;
  return { tableau, soleil, rebond, nuages, liberer() { for (const t of [tableau, rebond]) t.dispose(); for (const t of [soleil, nuages]) { t.dispose(); (t.image as ImageBitmap).close?.(); } } };
}
