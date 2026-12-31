// Tenue en tissu d'un modèle porté par les joueurs (T1161), lue dans le paquet commité ; undefined pour les autres modèles.
import { inflateRaw } from '../src/blob';
import { TENUE_VERSION } from '../src/personnages/paquet';
import { lireTenue, type Tenue3D } from '../src/personnages/tenue-fichier';

const FICHIERS = import.meta.glob('../public/tex/t*-tenue.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export function tenueDe(nom: string): Tenue3D | undefined {
  const f = FICHIERS[`../public/tex/${TENUE_VERSION}-${nom}-tenue.txt`]; if (!f) return undefined;
  const k = f.indexOf(':'); return lireTenue(inflateRaw(Uint8Array.from(atob(f.slice(k + 1)), c => c.charCodeAt(0)), parseInt(f.slice(0, k))).buffer as ArrayBuffer);
}
