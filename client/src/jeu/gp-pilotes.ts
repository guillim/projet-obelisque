// Qui court contre qui (B1133) : à plusieurs, chaque place a sa livrée, la même sur tous les téléphones, et chaque autre humain porte
// son nom au-dessus de sa voiture (l'étiquette des joueurs de la place, etiquette.ts). Seul, rien ne change. Les étiquettes sont créées
// au départ et libérées à la sortie ; en course on ne fait que les déplacer : rien n'est créé par image.
import type * as THREE from 'three';
import type { SessionGp } from '@shared/gp-enligne';
import { SIEGES } from '@shared/gp-salon';
import { oterNom, poserNom, type Nomme } from './etiquette';

/** Livrées des huit places : les humains prennent les premières, les plus éloignées l'une de l'autre. */
export const LIVREES = [0xd8202a, 0x1466c8, 0xf2f2f2, 0xf2c21a, 0x1e9e5a, 0xf07818, 0x8a2bb8, 0x15171b];
/** m depuis ma voiture : le nom s'efface de PLEIN à LOIN ; derrière moi, de ARRIERE à ARRIERE - 3. Des fondus : rien ne clignote. */
export const LOIN = 85, PLEIN = 65, ARRIERE = -1;
const borne = (v: number): number => Math.max(0, Math.min(1, v));

export interface Voiture { x: number; y: number; h: number }
export interface PilotesGp {
  /** La grille d'une course : `s` la session à plusieurs, null seul. Peint les voitures et refait les étiquettes. */
  partir(s: SessionGp | null, nom: (k: number) => string): void;
  /** À chaque pas de course : 0 = moi. */
  suivre(autos: readonly Voiture[]): void;
  /** Retire les étiquettes (les teintes sont rendues par qui les a prêtées). */
  oter(): void;
  /** Teintes et humains par pilote local, pour la carte. */
  readonly teintes: number[]; readonly humains: boolean[];
}

/** `peindre` : la teinte de la voiture du pilote local k ; `seul` : les teintes d'une course seule. */
export function pilotesGp(scene: THREE.Object3D, fabrique: (texte: string) => THREE.Sprite, seul: () => readonly number[], peindre: (k: number, teinte: number) => void): PilotesGp {
  const noms: Nomme[] = Array.from({ length: SIEGES }, () => ({ label: null, name: '', nom: false }));
  const teintes: number[] = [], humains: boolean[] = Array(SIEGES).fill(false);
  let session: SessionGp | null = null;
  const oter = (): void => { for (const n of noms) { oterNom(n, scene); n.nom = false; } humains.fill(false); session = null; };
  return {
    teintes, humains, oter,
    partir(s, nom) {
      oter(); session = s;
      const base = seul();
      for (let k = 0; k < SIEGES; k++) {
        const place = s ? s.placeDe(k) : k;
        teintes[k] = s ? LIVREES[place] : base[k]; peindre(k, teintes[k]);
        humains[k] = k > 0 && !!s && s.etat!.l[place][0] >= 0;
        if (!humains[k]) continue;
        // créée tout de suite, cachée : pas de toile dessinée en pleine course
        const n = noms[k]; n.name = nom(k); n.nom = true; poserNom(n, scene, fabrique, 0, 0, 0); n.label!.visible = false;
      }
    },
    suivre(autos) {
      if (!session) return;
      const moi = autos[0], cx = Math.cos(moi.h), cy = Math.sin(moi.h);
      for (let k = 1; k < SIEGES; k++) {
        const l = noms[k].label; if (!l) continue;
        const a = autos[k], dx = a.x - moi.x, dy = a.y - moi.y, d = Math.sqrt(dx * dx + dy * dy);
        const o = session.hors(k) ? 0 : borne((LOIN - d) / (LOIN - PLEIN)) * borne((dx * cx + dy * cy - ARRIERE) / 3 + 1);
        l.visible = o > 0; if (!l.visible) continue;
        // au-delà de quelques mètres, la même taille à l'écran ; le bas reste au-dessus de la voiture
        const f = Math.max(1, (d + 7) / 10);
        l.material.opacity = o; l.scale.set(2 * f, 0.5 * f, 1); l.position.set(a.x, 1.35 + 0.25 * f, -a.y);
      }
    },
  };
}
