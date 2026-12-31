// Tête sculptée d'un modèle porté par les joueurs (T1230), lue dans le paquet commité ; undefined pour les autres modèles.
import { inflateRaw } from '../src/blob';
import { TETE_VERSION } from '../src/personnages/paquet';
import { lireTete, type Tete3D } from '../src/personnages/tete-fichier';

const FICHIERS = import.meta.glob('../public/tex/v*-tete.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export function octetsTete(nom: string): Uint8Array | undefined {
  const f = FICHIERS[`../public/tex/${TETE_VERSION}-${nom}-tete.txt`]; if (!f) return undefined;
  const k = f.indexOf(':'); return inflateRaw(Uint8Array.from(atob(f.slice(k + 1)), c => c.charCodeAt(0)), parseInt(f.slice(0, k)));
}
export function teteDe(nom: string): Tete3D | undefined { const o = octetsTete(nom); return o && lireTete(o.buffer as ArrayBuffer); }
