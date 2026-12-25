// Fichiers texte du paquet de personnes commité (manifeste et géométries), lus à la version que demande le jeu
// (`PROCHES_VERSION`) : un nouveau paquet ne casse pas les tests qui s'en servent.
import { PROCHES_VERSION } from '../src/personnages/paquet';

const FICHIERS = import.meta.glob(['../public/tex/p*-manifeste.txt', '../public/tex/p*-geo.txt'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** Contenu d'un fichier du paquet : `manifeste`, `h1-geo`… */
const MANIFESTE = JSON.parse(FICHIERS[`../public/tex/${PROCHES_VERSION}-manifeste.txt`] ?? '{"modeles":[]}') as { modeles: { nom: string; v?: string }[] };
/** Nom complet d'un fichier du paquet, sans `.txt` (T303 : un modèle inchangé garde le préfixe de sa version, `v` du manifeste). */
export function nomPaquet(nom: string): string {
  return `${MANIFESTE.modeles.find(m => nom.startsWith(m.nom + '-'))?.v ?? PROCHES_VERSION}-${nom}`;
}
export function fichierPaquet(nom: string): string {
  const f = FICHIERS[`../public/tex/${nomPaquet(nom)}.txt`];
  if (!f) throw new Error(`paquet ${PROCHES_VERSION} : pas de fichier ${nom}`);
  return f;
}
