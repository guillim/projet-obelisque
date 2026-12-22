// Paquet facultatif des personnes proches (T74) : demandé au départ de la partie, avec le paquet photo (hd.ts) et sous les mêmes
// règles (même dossier tex/, noms versionnés, `.txt` en base64, rien en page locale sans ?hdbase=, ni en économie de données, ni
// sans ASTC, ni quand le garde-fou a déjà dégradé). Le modèle du joueur d'abord. Les textures passent par la file d'envoi de
// hd.ts (64 Ko par image dessinée) ; un modèle n'entre dans la scène qu'une fois complet, et chaque personne ne change de corps
// que hors du champ de la caméra (rendu.ts). Fichier absent, lent ou illisible : les personnes d'aujourd'hui restent.
import { inflateRaw } from '../blob';
import { deBase64, hdEnvoyer, hdLiberer, hdSuite, lireKtx2 } from '../hd';
import type * as THREE from 'three';
import { lireGeo } from './proches';
import type { People } from './rendu';

export const PROCHES_VERSION = 'p1';
const DELAI_MS = 15000;      // un fichier qui n'arrive pas dans ce délai arrête le paquet (ce qui est déjà posé reste)
const SOUS_ACCUEIL_MS = 700; // un modèle prêt avant ce délai après le départ est posé d'un coup (l'écran d'accueil s'efface encore)

interface Fichier { octets: number; taille?: number }
interface Manifeste { version: string; modeles: { nom: string; profils: number[]; joueurs: number[]; fichiers: { geo: Fichier; c: Fichier; n: Fichier; r: Fichier } }[] }
export interface EtatProches { etat: 'repos' | 'charge' | 'actif' | 'ignore'; raison: string; modeles: string[]; recus: number; octetsGpu: number; ms: number }
const etat: EtatProches = { etat: 'repos', raison: '', modeles: [], recus: 0, octetsGpu: 0, ms: 0 };
export const prochesEtat = (): EtatProches => etat;

/** Inscrit le paquet à la suite du départ (hdDemarrer). `joueur` : profil du joueur, dont le modèle est demandé en premier. */
export function prochesInscrire(people: People, joueur: () => number): void {
  hdSuite(async ({ degrade, instantane }) => {
    const q = new URLSearchParams(location.search), ignorer = (r: string) => { etat.etat = 'ignore'; etat.raison = r; };
    if (location.protocol === 'file:' && !q.get('hdbase')) return ignorer('page locale');
    if (q.get('proches') === '0') return ignorer('?proches=0');
    if ((navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return ignorer('économie de données');
    if (degrade()) return ignorer('garde-fou');
    const b0 = q.get('hdbase') ?? 'tex/', base = new URL(b0.endsWith('/') ? b0 : b0 + '/', document.baseURI).href, t0 = performance.now();
    const lire = async (nom: string): Promise<ArrayBuffer> => {
      const fin = new AbortController(), garde = window.setTimeout(() => fin.abort(), DELAI_MS);
      try {
        const r = await fetch(base + nom, { signal: fin.signal, credentials: 'omit' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const buf = await r.arrayBuffer(); etat.recus += buf.byteLength; return deBase64(buf);
      } finally { clearTimeout(garde); }
    };
    etat.etat = 'charge';
    let enCours: THREE.Texture[] = [];
    try {
      const man = JSON.parse(new TextDecoder().decode(await (async () => { const r = await fetch(`${base}${PROCHES_VERSION}-manifeste.txt`, { credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })())) as Manifeste;
      if (man.version !== PROCHES_VERSION) throw new Error('version');
      const pj = joueur(), ordre = [...man.modeles].sort((a, b) => Number(b.joueurs.includes(pj)) - Number(a.joueurs.includes(pj)));
      for (const m of ordre) {
        const nom = (s: string) => `${PROCHES_VERSION}-${m.nom}-${s}`;
        const [g, c, n, r] = await Promise.all([lire(nom('geo.txt')), lire(nom('c.ktx2.txt')), lire(nom('n.ktx2.txt')), lire(nom('r.ktx2.txt'))]);
        const geo = lireGeo(inflateRaw(new Uint8Array(g), m.fichiers.geo.taille ?? 0).buffer as ArrayBuffer), kc = lireKtx2(c), kn = lireKtx2(n), kr = lireKtx2(r);
        const envois = [hdEnvoyer(kc, true), hdEnvoyer(kn, false), hdEnvoyer(kr, false)];
        if (envois.some(e => !e)) { for (const e of envois) if (e) hdLiberer(e.t); return ignorer('ASTC absent'); }
        enCours = envois.map(e => e!.t);
        await Promise.all(envois.map(e => e!.fin));                // envoyé par morceaux, image après image
        people.modele(geo, { c: enCours[0], n: enCours[1], r: enCours[2] }, m.profils, m.joueurs, instantane || performance.now() - t0 < SOUS_ACCUEIL_MS);
        enCours = []; etat.modeles.push(m.nom); etat.etat = 'actif'; etat.ms = Math.round(performance.now() - t0);
        etat.octetsGpu += [kc, kn, kr].reduce((s, k) => s + k.niveaux.reduce((t, v) => t + v.data.byteLength, 0), 0);
        await new Promise(f => setTimeout(f, 0));                  // un modèle (ses tampons de géométrie) par image au plus
      }
    } catch (e) {
      for (const t of enCours) hdLiberer(t);
      const msg = e instanceof Error ? e.message : String(e);
      if (etat.modeles.length) etat.raison = 'incomplet : ' + msg; else ignorer('réseau : ' + msg);
    }
  });
}
