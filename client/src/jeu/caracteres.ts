// Les personnages à caractère (T856a, shared/comportements/caracteres/) dans le jeu : leur état, et ce que le joueur vient de faire.
// Rien n'est envoyé : chaque téléphone a les siens, comme sa foule. Le pas est dans caracteres-pas.ts, qui lit aussi les voitures.
import { type Entree, entreeVide, faitTaire, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { peds } from './monde';

/** Leur état, lu par le rendu : geste, phrase, cap, cran de mémoire (caracteres/etat.ts). */
export const caracteres = makeCaracteres();
/** Ce que fait le joueur : rempli à chaque pas (caracteres-pas.ts), sauf les deux gestes notés ici quand ils arrivent. */
export const entree: Entree = entreeVide();
/** Chocs reçus par une voiture de la flotte : branché par explosions.ts, qui les compte. */
export const degats = { de: (_i: number): number => 0 };
/** Le monde de Noël est-il là : branché par caracteres-pas.ts. Rien de decor/ n'entre ici, la boucle monterait tout le décor. */
export const noel = { actif: (): boolean => false };
/** Mon émoticône vient de partir (emoticones.ts). */
export function noteEmote(n: number): void { entree.emote = n; }
/** Mon klaxon vient de sonner (hud.ts). */
export function noteKlaxon(): void { entree.klaxon++; }
/** La caméra de l'image en cours, posée (rendu.ts), par sa matrice : son troisième axe, changé de signe, est sa direction. */
export function noteCamera(m: ArrayLike<number>): void { entree.cx = m[12]; entree.cy = -m[14]; entree.cdx = -m[8]; entree.cdy = m[10]; }
/** L'image vient de sauter derrière un écran noir (teleport.ts, souvenir.ts) : les places se refont d'un coup, là où je suis. */
export function noteCoupe(): void { entree.coupe = true; }
/** De combien ce promeneur est sorti de terre, 0 à 1 : un personnage qui paraît en vue dans une zone (places.ts) ; tous les autres, 1. */
export function sortie(i: number): number { for (const c of caracteres.c) if (c.rang === i) return c.paru; return 1; }
/** Ce promeneur joue un personnage dont le poste est dans une zone : il ne la retient pas ouverte (zones-mobiles.ts), il rend sa place. */
export const deZone = (i: number): boolean => caracteres.c.some(c => c.rang === i && c.poste.lieu !== undefined);
/** L'un d'eux parle tout près : les promeneurs gardent leurs émoticônes. */
export const silence = (x: number, y: number): boolean => !noel.actif() && faitTaire(caracteres, peds, x, y);
