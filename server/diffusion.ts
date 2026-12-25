// T180 : l'instantané d'une page qui accepte que les joueurs lointains manquent (`r: 1`). Chaque page a sa trame ; une ligne
// n'est écrite qu'une fois par tour pour toutes celles qui ont reçu ce joueur au même tour, et la fin (voitures) une seule fois.
import { periode, PREAVIS } from '../shared/diffusion';
import { cle, ecritChoisis, ligne, queue, type Entiers } from '../shared/instantane';

// Ce qu'une page sait d'un joueur : période voulue, annoncée, suivie, instantanés d'annonce restants, tour du dernier envoi
export interface Suivi { veut: number; annonce: number; reel: number; preavis: number; tour: number }
export interface Receveur { id: number; x: number; y: number; vx: number; vy: number; ready: boolean; lastMs: number; duoTo: number; avant?: boolean; entier: boolean; suivi: Map<number, Suivi> }

// les lignes des derniers tours, d'où partent les écarts : plus longue que la plus longue période
const MEMOIRE = 8;
// les distances et les rangs ne sont refaits qu'un tour sur JUGE par page (0,2 s), décalé d'une page à l'autre : le processeur
// d'une offre gratuite est compté, et personne ne change de rang plus vite
const JUGE = 3;

export interface Histoire { tour: number; lignes: Map<number, number[]>[] }
export const histoire = (): Histoire => ({ tour: 0, lignes: [] });

/** Prépare le tour : rend la fonction qui écrit la trame d'une page. `positions` : (x, y, m) de chaque joueur de `apres`. */
export function tourDiffusion(h: Histoire, avant: Entiers | null, apres: Entiers, chat: number, vieux: (e: Entiers) => Entiers = e => e): (r: Receveur) => Uint8Array {
  const tour = ++h.tour;
  h.lignes[tour % MEMOIRE] = apres.p;
  const ids = [...apres.p.keys()], lignes = ids.map(id => apres.p.get(id)!), n = ids.length;
  const d = new Float64Array(n), ordre: number[] = [], rang = new Int32Array(n), cache = new Map<number, Uint8Array>();
  const cles: number[] = [], octets: Uint8Array[] = [], parDistance = (a: number, b: number) => d[a] - d[b];
  // la fin commune, et celle d'une page d'avant T194 (mêmes voitures comptées sur ses voies)
  const fins: (Uint8Array | undefined)[] = [];
  return r => {
    if (r.entier) r.suivi.clear();
    const ici = r.ready && r.lastMs > 0, vite = 2 * Math.hypot(r.vx, r.vy), juge = ici && (tour + r.id) % JUGE === 0;
    if (juge) {
      ordre.length = 0;
      for (let i = 0; i < n; i++) if (ids[i] !== r.id) {
        // lignes en centimètres : [id, m, x, y, ...]
        const dx = lignes[i][2] / 100 - r.x, dy = lignes[i][3] / 100 - r.y;
        d[i] = Math.sqrt(dx * dx + dy * dy); ordre.push(i);
      }
      ordre.sort(parDistance);
      for (let k = 0; k < ordre.length; k++) rang[ordre[k]] = k;
    }
    let m = 0;
    const partis: number[] = [];
    for (let i = 0; i < n; i++) {
      const id = ids[i];
      if (id === r.id) continue;
      let s = r.suivi.get(id);
      // à plein rythme : qui roule (il peut me heurter), le chat, mon partenaire de prise ; à l'arrivée, tout le monde
      const plein = !ici || lignes[i][1] === 1 || id === chat || id === r.duoTo;
      if (!s) r.suivi.set(id, s = { veut: 1, annonce: 1, reel: 1, preavis: 0, tour: 0 });
      if (juge) s.veut = periode(Math.max(0, d[i] - vite), rang[i], s.annonce);
      const veut = plein ? 1 : s.veut;
      if (veut <= s.reel) { s.annonce = s.reel = veut; s.preavis = 0; }
      else {
        if (s.annonce === s.reel) s.preavis = PREAVIS;
        s.annonce = veut;
        if (--s.preavis <= 0) s.reel = veut;
      }
      const age = s.tour ? tour - s.tour : 0;
      if (age && age < s.reel) continue;
      let o = cache.get(id * MEMOIRE + age);
      if (!o) cache.set(id * MEMOIRE + age, o = Uint8Array.from(ligne(age ? h.lignes[s.tour % MEMOIRE].get(id) : undefined, lignes[i])));
      s.tour = tour;
      cles[m] = cle(id, s.annonce); octets[m++] = o;
    }
    for (const id of r.suivi.keys()) if (!apres.p.has(id)) { r.suivi.delete(id); partis.push(id); }
    const entiere = r.entier || !avant, v = r.avant ? vieux : (e: Entiers) => e;
    const fin = fins[(entiere ? 0 : 1) + (r.avant ? 2 : 0)] ??= Uint8Array.from(queue(entiere ? null : v(avant!), v(apres)));
    return ecritChoisis(entiere, m, cles, octets, partis, fin);
  };
}
