// Ce qui est tenu est dans la main dessinée (revue de T125). `people.hand()` lisait le squelette au repos du profil demandé
// (`prof`) alors que le corps dessiné est celui du paquet des personnes proches (`eff`) : crêpe, téléphone, selfie et batte étaient
// à 19 à 31 cm de la main sur les cinq modèles du paquet. Ici le paquet validé dans le dépôt est chargé dans le banc, sans navigateur,
// et le point tenu est comparé aux os posés (sonde), sur les dix profils puis sur les cinq modèles, dans quatre poses.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { B } from '../src/personnages/squelette';
import { inflateRaw } from '../src/blob';
import manifeste from '../public/tex/p1-manifeste.txt?raw';
import h1 from '../public/tex/p1-h1-geo.txt?raw';
import f1 from '../public/tex/p1-f1-geo.txt?raw';
import h2 from '../public/tex/p1-h2-geo.txt?raw';
import h3 from '../public/tex/p1-h3-geo.txt?raw';
import f2 from '../public/tex/p1-f2-geo.txt?raw';

const GEO: Record<string, string> = { h1, f1, h2, h3, f2 };
const POSES: [string, number, Partial<Pose>][] = [['crêpe', 0, { hold: true, maintien: 10 }], ['téléphone', 0, { tel: true, maintien: 10 }], ['selfie', 0, { selfie: 2 }], ['crêpe en marchant', 1.4, { hold: true }]];
let b: Banc;

/** Charge les cinq modèles du paquet dans le banc (comme personnages/paquet.ts une fois les fichiers reçus). */
export async function chargerPaquet(bc: Banc): Promise<void> {
  const { cartesAttente, lireGeo } = await import('../src/personnages/proches');
  const man = JSON.parse(manifeste) as { modeles: { nom: string; joueurs: number[]; fichiers: { geo: { taille: number } } }[] };
  man.modeles.forEach((m, k) => {
    const octets = inflateRaw(Uint8Array.from(atob(GEO[m.nom]), c => c.charCodeAt(0)), m.fichiers.geo.taille);
    bc.P.modele(lireGeo(octets.buffer as ArrayBuffer), cartesAttente(), k, man.modeles.length, m.joueurs, [[null, 1]], true);
  });
}

/** Plus grand écart (m), sur 1,5 s d'une pose, entre le point rendu par `hand()` et le poignet posé prolongé de 8,5 cm le long de
 *  l'avant-bras ; les deux sont pris par rapport à l'os de la tête (la sonde est dans le repère de la personne, cap nul). */
function ecart(i: number, pf: number, v: number, o: Partial<Pose>): number {
  const m = marcheur(b, i, pf, 60), J = b.J, H = new THREE.Vector3(), T = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Vector3(); let pire = 0;
  const os = (k: number, out: THREE.Vector3) => out.set(J[k * 3], J[k * 3 + 1], J[k * 3 + 2]);
  for (let k = 0; k < 90; k++) {
    m.pas('', 1, v, 4, o);
    expect(b.P.hand(i, H, T)).toBe(true);
    os(B.hand_r, W); os(B.lowerarm_r, E); W.addScaledVector(E.sub(W).normalize(), -0.085).sub(os(B.head, E));
    H.sub(T); H.y += 0.09;
    // en marchant la racine dessinée penche et tourne : seule la distance à la tête se compare, elle ne dépend pas du repère
    if (k >= 30) pire = Math.max(pire, v ? Math.abs(H.length() - W.length()) : H.distanceTo(W));
  }
  return pire;
}

beforeAll(async () => { b = await banc(8); });

describe('le point tenu est dans la main dessinée', () => {
  it('sur les dix profils : à moins de 1 cm, dans chaque pose', () => {
    for (let pf = 0; pf < 10; pf++) for (const [nom, v, o] of POSES) expect(ecart(pf % 8, pf, v, o), `profil ${pf}, ${nom}`).toBeLessThan(0.01);
  });
  it('sur les cinq modèles du paquet : à moins de 1 cm, dans chaque pose', async () => {
    await chargerPaquet(b);
    const vus = new Set<number>();
    for (let i = 0; i < 5; i++) for (const [nom, v, o] of POSES) {
      const e = ecart(i, i, v, o), pf = b.P.gabarit(i)!.pf; vus.add(pf);
      expect(pf, `la personne ${i} est sur un corps du paquet`).toBeGreaterThanOrEqual(10);
      expect(e, `modèle ${pf - 10}, ${nom}`).toBeLessThan(0.01);
    }
    expect(vus.size).toBe(5);
  });
});
