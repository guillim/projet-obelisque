// Les personnages à caractère (T856, docs/personnages-memorables.md) : qui ils sont et où chacun se tient ; la table peut grandir. Six
// promeneurs au plus les jouent (RANGS) : au départ les six premiers de la table, ensuite les plus proches du joueur (places.ts).
// Aucun import du monde : peds.ts lit cette table pour les poser.
import type { Ped } from '../../peds';
export const SERVEUR = 0, TOURISTE = 1, TAXI = 2, TIREUR = 3, POINTEUR = 4, VOITURIER = 5;
/** Les six promeneurs qui jouent les personnages. Sous 12 : encore affichés quand la foule se réduit (FOULE_REDUITE,
 *  client/src/finesse.ts). Trois rangs seuls, l'ancien couple 4-5 et le dernier d'un trio. */
export const RANGS: readonly number[] = [3, 6, 7, 4, 5, 11];

export interface Poste {
  nom: string; x: number; y: number;
  /** Cap au repos (rad, 0 = est, sens trigonométrique). */ h: number;
  /** Indice dans PED_ZONES : le rectangle de la place le plus proche. Conduit, il peut en sortir. */ zone: number;
  /** Il se déplace : pas de retour au poste quand le joueur s'éloigne, sa conduite continue. */ itinerant?: boolean;
  /** Son poste est dans cette zone (shared/zones.ts), hors de la place : il n'y paraît que zone ouverte. */ lieu?: string;
  /** Inséparable de celui-ci (son numéro) : ils ont une place tous les deux ou aucun ; à écrire chez les deux. */ avec?: number;
}
/** Dans l'ordre des constantes ci-dessus ; on ajoute à la fin. Vérifiés contre le décor par client/test/caracteres-postes.test.ts. */
export const POSTES: readonly Poste[] = [
  // angle nord-est de la rue Royale, dos à la façade : la rue elle-même n'a pas de zone de promeneurs
  { nom: 'serveur', x: 24, y: 169.6, h: -Math.PI / 2, zone: 19 },
  // demi-place est, tourné au nord-est : la tour Eiffel et l'obélisque sont dans son dos
  { nom: 'touriste', x: 34, y: 20, h: 0.83, zone: 13 },
  // entre le trottoir et la portière de la voiture garée TAXI_GAREE, dos à elle : dans le creux entre deux de ses ronds pleins, là où
  // le dos touche la tôle (bassin à 0,5 m, il recule de 0,3, client/src/personnages/caracteres/taxi.ts)
  { nom: 'taxi', x: 55.17, y: 164.31, h: Math.PI / 2, zone: 9 },
  // au pied du mur des Tuileries : le jardin est hors des zones de promeneurs
  { nom: 'tireur', x: 96, y: 30, h: Math.PI / 2, zone: 15, avec: POINTEUR },
  { nom: 'pointeur', x: 97.3, y: 30.3, h: Math.PI / 2, zone: 15, avec: TIREUR },
  // devant l'hôtel de l'ouest, face à la chaussée
  { nom: 'voiturier', x: -62, y: 166.2, h: -Math.PI / 2, zone: 10 },
];
/** Le guéridon du serveur, à sa gauche quand il regarde la place (il sert donc de profil : on voit la tasse), et sa chaise vide, contre la
 *  façade, hors de la zone des promeneurs : pleins (STATICS de shared/world.ts), dessinés par client/src/decor/terrasse.ts. Rayon et
 *  hauteur du plateau (m) ; cap de la chaise. */
export const TABLE = { x: 24.59, y: 170.01, r: 0.29, z: 0.74 };
export const CHAISE = { x: 25.34, y: 170.19, r: 0.24, z: 0.88, h: Math.PI - 0.25 };
/** La voiture du taxi : son rang dans PARKED (shared/world.ts). */
export const TAXI_GAREE = 2;
/** Le cochonnet au repos. */
export const COCHONNET = { x: 96.5, y: 38 };

/** Ce promeneur joue-t-il un personnage ? Il n'a ni but, ni file, ni ami, ni téléphone, ni riposte : sa conduite est à part. */
export const epingle = (i: number): boolean => RANGS.indexOf(i) >= 0;
/** Qui joue au départ : les six premiers de la table qui se tiennent sur la place, deux inséparables ensemble ou pas du tout. Aucune zone n'est
 *  encore ouverte : un poste avec `lieu` attend. */
export function auDepart(postes: readonly Poste[]): number[] {
  const l: number[] = [];
  postes.forEach((q, i) => {
    if (q.lieu !== undefined || l.includes(i)) return;
    if (q.avec === undefined) { if (l.length < RANGS.length) l.push(i); } else if (l.length + 1 < RANGS.length && postes[q.avec].lieu === undefined) l.push(i, q.avec);
  });
  return l;
}
/** Où sont rangés les corps absents : loin de tout, hors de toute grille. */
export const AILLEURS = 4000;
/** Pose ce promeneur à ce poste, seul et immobile : caracteres/pas.ts le conduit. */
export function poser(p: Ped, q: Poste): void {
  if (p.absent) p.absent = false;
  p.zone = q.zone; p.lead = p.grp = -1; p.slot = 0; p.speed = 1.3; p.wait = Infinity; p.amp = 0;
  p.st.x = p.tx = q.x; p.st.y = p.ty = q.y; p.st.h = q.h; p.st.vx = p.st.vy = 0;
}
