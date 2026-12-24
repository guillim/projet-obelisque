// Ciel photo (T80, B174) : une photo CC0 de ciel d'été remplace le ciel peint, après le départ, par un fondu lent. Le fichier
// (`tex/v1-ciel.jpg.txt`, fait par tools/tex/ciel.py : déjà tourné vers notre soleil, le sien effacé, son bleu ramené au nôtre)
// est demandé par `hd.ts` après les photos des bâtiments, sous les mêmes règles ; s'il manque, le ciel peint reste.
// Ce qui ne change pas : les niveaux flous de la carte d'environnement (donc l'appoint de lumière sur le sol, les façades et les gens), la brume
// et le soleil du jeu, redessiné sur la photo au même endroit ; la dernière ligne de la photo est voilée jusqu'à la couleur de la
// brume, comme celle du ciel peint, pour que la ville lointaine s'y fonde. Le reflet de la Seine est recalculé sur la photo, et
// les reflets nets (vitres, laque, or) suivent le fondu (T244, `reflets-ciel.ts`).
// Rien d'un bloc : décodage hors du fil principal, puis une bande de 16 lignes envoyée par image, puis le fondu sur une
// seconde voûte transparente (créée au chargement, donc préchauffée), retirée à la fin : pas de draw call de plus ensuite.
import * as THREE from 'three';
import { HAZE, soleilSurToile, toileEnv } from './ciel';
import type { Reflets } from './reflets-ciel';
import { refaireDomeJour } from './sud';
import { hdBrancherCiel } from '../hd';

const CIEL_VERSION = 'v1';
const FONDU_S = 24, BANDE = 16, W = 2048, H = 512;
let voute: THREE.Mesh | null = null, voile: THREE.Mesh | null = null, rendu: THREE.WebGLRenderer | null = null, reflets: Reflets | null = null, vu = true;
let chantier: Generator<void, void> | null = null, k = -1, dernier = 0;
const mat = (m: THREE.Mesh) => m.material as THREE.MeshBasicMaterial;

/** Au chargement : la voûte du fondu, cachée, avec le ciel peint pour image en attendant (elle passe par le préchauffage). */
export function cielPhotoInit(scene: THREE.Scene, renderer: THREE.WebGLRenderer, ciel: THREE.Mesh, r: Reflets): void {
  voute = ciel; rendu = renderer; reflets = r;
  voile = new THREE.Mesh(ciel.geometry, new THREE.MeshBasicMaterial({ map: mat(ciel).map, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
  // avant tout autre objet transparent : la voûte est derrière tout
  voile.name = 'ciel-photo'; voile.visible = false; voile.renderOrder = -1; scene.add(voile);
  hdBrancherCiel({ nom: `${CIEL_VERSION}-ciel.jpg`, poser: poserCielPhoto, tick: cielPhotoTick });
}
/** 'integre' : ciel peint ; 'envoi' : photo en cours d'envoi au GPU ; 'fondu' ; 'photo' : fondu fini. `k` : avancement du fondu. */
export const cielPhotoEtat = (): { etat: 'integre' | 'envoi' | 'fondu' | 'photo'; k: number } =>
  ({ etat: chantier ? 'envoi' : k < 0 ? 'integre' : k < 1 ? 'fondu' : 'photo', k: Math.max(0, k) });

/** Reçoit le JPEG (2048 × 512, hémisphère du haut) ; lève une erreur si ce n'est pas lui. `instantane` : sans attendre (tests). */
export async function poserCielPhoto(donnees: Blob, instantane = false): Promise<void> {
  if (!voute || chantier || k >= 0) return;
  const bmp = await createImageBitmap(donnees);
  if (bmp.width !== W || bmp.height !== H) { bmp.close(); throw new Error('ciel : taille inattendue'); }
  chantier = envoi(bmp);
  if (instantane) cielPhotoTick(FONDU_S);
}

function* envoi(bmp: ImageBitmap): Generator<void, void> {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  // toile tenue côté processeur : les relectures par bandes ne coûtent qu'une copie
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0); bmp.close();
  yield;
  // voile d'horizon : les 5 derniers degrés rejoignent la brume (dernière ligne = HAZE, comme le ciel peint), puis notre soleil
  const rvb = `${HAZE >> 16 & 255},${HAZE >> 8 & 255},${HAZE & 255}`, br = g.createLinearGradient(0, H * 0.94, 0, H);
  br.addColorStop(0, `rgba(${rvb},0)`); br.addColorStop(0.72, `rgba(${rvb},0.8)`); br.addColorStop(1, `rgb(${rvb})`);
  g.fillStyle = br; g.fillRect(0, H * 0.94, W, H * 0.06); g.fillStyle = `rgb(${rvb})`; g.fillRect(0, H - 1, W, 1);
  soleilSurToile(g, W, H);
  yield;
  yield* refaireDomeJour(cv);
  yield* reflets!.preparer(toileEnv(cv, true));
  // texture allouée puis remplie bande par bande (262 Ko par image), comme le paquet HD : aucune image n'envoie les 4 Mo d'un bloc
  const gl = rendu!.getContext() as WebGL2RenderingContext, t = gl.createTexture()!;
  const etat = rendu!.state as unknown as { bindTexture(type: number, t: WebGLTexture): void; pixelStorei(nom: number, v: boolean): void };
  etat.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, W, H);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  for (let y = 0; y < H; y += BANDE) {
    const px = g.getImageData(0, y, W, BANDE).data;
    // lignes retournées, comme une toile (l'horizon est la ligne 0 de la texture)
    etat.bindTexture(gl.TEXTURE_2D, t); etat.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, H - y - BANDE, W, BANDE, gl.RGBA, gl.UNSIGNED_BYTE, px);
    yield;
  }
  cv.width = cv.height = 0;
  const tex = new THREE.ExternalTexture(t); tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1, 2); tex.offset.set(0, -1);
  mat(voile!).map = tex; k = 0; dernier = 0;
}

/** À chaque image (depuis `hdTick`) : un morceau de l'envoi, puis le fondu (horloge réelle). `force` : tout l'envoi d'un coup et
 *  ce nombre de secondes de fondu (tests sans boucle). */
export function cielPhotoTick(force?: number): void {
  if (chantier) {
    if (force === undefined) { if (!chantier.next().done) return; } else while (!chantier.next().done);
    chantier = null;
  }
  if (k < 0 || !voute || !voile) return;
  if (k < 1) {
    const now = performance.now(), dt = force ?? (dernier ? Math.min(0.1, (now - dernier) / 1000) : 0); dernier = now;
    k = Math.min(1, k + dt / FONDU_S);
    // la voûte du fondu suit celle du jour (cachée pendant la nuit du passage)
    mat(voile).opacity = k * k * (3 - 2 * k); voile.visible = voute.visible;
    if (k >= 1) { const peint = mat(voute).map; mat(voute).map = mat(voile).map; mat(voile).map = null; voile.visible = false; peint?.dispose(); }
  }
  // la nuit et le monde de Noël cachent la voûte du jour : leurs reflets sont ceux du ciel peint, remis d'un coup, écran noir
  const jour = voute.visible;
  reflets!.tick(jour ? k * k * (3 - 2 * k) : 0, jour !== vu || force !== undefined); vu = jour;
}
