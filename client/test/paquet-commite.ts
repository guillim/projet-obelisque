// Fichiers texte du paquet de personnes commité (manifeste et géométries), lus à la version que demande le jeu
// (`PROCHES_VERSION`) : un nouveau paquet ne casse pas les tests qui s'en servent.
import { PROCHES_VERSION } from '../src/personnages/paquet';

const FICHIERS = import.meta.glob(['../public/tex/p*-manifeste.txt', '../public/tex/p*-geo.txt'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** Contenu d'un fichier du paquet : `manifeste`, `h1-geo`… */
export function fichierPaquet(nom: string): string {
  const f = FICHIERS[`../public/tex/${PROCHES_VERSION}-${nom}.txt`];
  if (!f) throw new Error(`paquet ${PROCHES_VERSION} : pas de fichier ${nom}`);
  return f;
}
