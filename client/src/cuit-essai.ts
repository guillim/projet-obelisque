// T1493 : copie d'essai de la matière (T1468) pour iPhone, construite avec `ESSAI_MATIERE=1`. La page publiée là ne reçoit aucune chaîne de
// requête : l'état (« cuit + matière » ou « éteint ») vient du `#`, puis du stockage de session, et allumé par défaut. Ici : l'état, les
// notes et les vérifications qui vont dans le rapport iPhone. La barre de boutons et la mesure : `cuit-essai-page.ts`.
// Construction normale : `ESSAI` vaut faux et tout ce fichier disparaît de la page.
import type * as THREE from 'three';

declare const __ESSAI__: boolean;
export const ESSAI: boolean = typeof __ESSAI__ !== 'undefined' && __ESSAI__;
const CLE = 'obelisque.essai', VIVANT = 'obelisque.essai.vivant', MESURE = 'obelisque.essai.mesure.';
export const NOM_ETAT = (on: boolean): string => (on ? 'cuit + matière' : 'éteint');
/** Attente des fichiers de l'essai : un premier chargement sur téléphone peut dépasser les 4 s du jeu. */
export const ATTENTE_ESSAI_MS = 30000;

// le cadre isolé peut ne pas avoir de stockage, ou lever à la lecture
function lire(k: string): string | null { try { return sessionStorage.getItem(k); } catch { return null; } }
function ecrire(k: string, v: string | null): void { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* sans stockage */ } }

export function essaiAllume(): boolean {
  const h = location.hash;
  return h === '#matiere' || (h !== '#eteint' && lire(CLE) !== 'eteint');
}
/** Change d'état : la matière se pose pendant le chantier du lieu, la page se recharge donc. */
export function choisirEssai(on: boolean): void {
  ecrire(CLE, on ? 'matiere' : 'eteint'); location.hash = on ? 'matiere' : 'eteint'; location.reload();
}

const notes: string[] = [], faits: string[] = [];
let octets = 0;
export function noterEssai(t: string): void {
  // sans effet sur l'image : Three.js le dit sur tout navigateur qui n'a pas l'extension
  if (t.includes('KHR_parallel_shader_compile')) return;
  const n = t.replace(/\b(?:https?|wss?|file|blob|data):\S+/g, '[adresse]').replace(/\s+/g, ' ').slice(0, 150);
  if (notes.length < 6 && !notes.includes(n)) notes.push(n);
}
export function noterPose(t: string): void { faits.push(t); }
/** La matière est branchée sur les matériaux du lieu. */
export const essaiPose = (): boolean => faits.some(f => f.startsWith('matière branchée'));

/** Un fichier de l'essai : un refus (cookie, fichier absent) se dit avec son code au lieu de finir en image illisible. */
export async function recuEssai(u: string): Promise<Response> {
  const r = await fetch(u, { credentials: 'same-origin' });
  if (!r.ok) throw new Error(`HTTP ${r.status} sur ${u}`);
  return r;
}

/** Envoie la texture et dit ce que la carte graphique en a fait : erreur WebGL, et relecture d'un carré au milieu (une image refusée en
 *  silence se lit noire ou unie). */
export function envoyerVerifie(r: THREE.WebGLRenderer, x: THREE.Texture, nom: string): void {
  const gl = r.getContext() as WebGL2RenderingContext, { width: l, height: h } = x.image as { width: number; height: number };
  while (gl.getError() !== gl.NO_ERROR) { /* les erreurs d'avant ne sont pas les nôtres */ }
  r.initTexture(x);
  const err = gl.getError(), max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  octets += l * h * (x.format === 1030 ? 2 : 4) * 4 / 3;
  let lu = 'relecture impossible';
  const t = (r.properties.get(x) as { __webglTexture?: WebGLTexture }).__webglTexture, avant = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, f = gl.createFramebuffer();
  if (t && f) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
      const n = 64, px = new Uint8Array(4 * n * n); gl.readPixels((l - n) >> 1, (h - n) >> 1, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const s = [0, 0, 0]; let bas = 255, haut = 0;
      for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) s[k] += px[i + k]; bas = Math.min(bas, px[i]); haut = Math.max(haut, px[i]); }
      lu = `relue ${s.map(v => Math.round(v / (n * n))).join('/')}${bas === haut ? ' UNIE (suspect)' : ''}`;
      if (bas === haut) noterEssai(`image ${nom} relue unie (${bas}) : envoi probablement raté`);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, avant); gl.deleteFramebuffer(f);
  }
  if (err !== gl.NO_ERROR) noterEssai(`image ${nom} ${l}x${h} : erreur WebGL ${err} à l'envoi`);
  if (l > max || h > max) noterEssai(`image ${nom} ${l}x${h} : plus grande que la texture maximale ${max}`);
  noterPose(`${nom} ${l}x${h} ${lu}${err ? ` erreur ${err}` : ''}`);
}

/** La dernière mesure de chaque état reste d'un rechargement à l'autre : un seul rapport les contient toutes les deux. */
export function garderMesure(on: boolean, t: string): void { memoire[on ? 1 : 0] = t; ecrire(MESURE + (on ? 'matiere' : 'eteint'), t); }
const memoire: (string | null)[] = [null, null];

export function lignesEssai(gl: WebGL2RenderingContext): string[] {
  const on = essaiAllume();
  return [
    `ESSAI MATIÈRE (copie) : état « ${NOM_ETAT(on)} »`,
    `essai, images posées : ${faits.join(' ; ') || (on ? 'AUCUNE pour l\'instant (aller rue Royale)' : 'aucune (éteint)')}${octets ? ` ; ${(octets / 1e6).toFixed(1)} Mo de mémoire graphique estimée` : ''}`,
    `essai, limites : texture max ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}, unités de texture par nuanceur ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)}`,
    ...[true, false].map(e => `essai, mesure « ${NOM_ETAT(e)} » : ${memoire[e ? 1 : 0] ?? lire(MESURE + (e ? 'matiere' : 'eteint')) ?? 'pas encore faite (bouton MESURER)'}`),
    `essai, erreurs : ${notes.join(' | ') || 'aucune'}`,
  ];
}

/** Safari peut tuer la page faute de mémoire sans rien dire : le repère posé avec les images n'est alors pas retiré. */
export function veillerArret(): void {
  const avant = lire(VIVANT);
  if (avant) noterEssai(`la page précédente (état « ${avant} ») s'est arrêtée sans se fermer : plantage possible`);
  ecrire(VIVANT, NOM_ETAT(essaiAllume()));
  addEventListener('pagehide', () => ecrire(VIVANT, null));
  addEventListener('pageshow', () => ecrire(VIVANT, NOM_ETAT(essaiAllume())));
}
