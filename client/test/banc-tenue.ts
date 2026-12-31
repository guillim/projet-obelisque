// Le paquet des personnes proches dans le banc de pose. À part de main-tenue.test.ts (T768) : importer un fichier d'essais rejoue ses essais.
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { type Banc } from './banc-pose';
import { teteDe } from './tete-commitee';
import { tenueDe } from './tenue-commitee';
import { fichierPaquet } from './paquet-commite';

/** Charge les cinq modèles du paquet dans le banc (comme personnages/paquet.ts une fois les fichiers reçus) ; `coiffures` : avec toutes leurs teintes de cheveux ; `sculptee` : avec les têtes de T1230. */
export async function chargerPaquet(bc: Banc, coiffures = false, tissu = false, sculptee = false): Promise<void> {
  const { cartesAttente, lireGeo } = await import('../src/personnages/proches'), carte = new THREE.Texture();
  const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; joueurs: number[]; cheveux: [string | null, number][]; fichiers: { geo: { taille: number } } }[] };
  man.modeles.forEach((m, k) => {
    const octets = inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille);
    bc.P.modele(lireGeo(octets.buffer as ArrayBuffer), cartesAttente(), k, man.modeles.length, m.joueurs, coiffures ? m.cheveux.map(([h, p]) => [h === null ? null : parseInt(h, 16), p]) : [[null, 1]], true, tissu ? tenueDe(m.nom) : undefined, sculptee && teteDe(m.nom) ? { t: teteDe(m.nom)!, c: carte, n: carte } : undefined);
  });
}
