// État partagé du pas en cours, au plus bas des domaines : il n'importe aucun module de jeu/, tous peuvent le lire.
// Chaque valeur a un seul écrivain désigné ; les autres modules passent par son setter (une liaison importée ne s'affecte pas).
import { spawnPoint } from '@shared/proto';

// Horloge du jeu (ms), écrite par la boucle (boucle.ts) et les crochets de test
export let nowMs = 0;
export function setNowMs(v: number): void { nowMs = v; }
export let started = false;
export function setStarted(v: boolean): void { started = v; }
// Secousse de caméra en cours (T49) : chocs posés par les actions, amortie par le rendu
export let shake = 0;
export function setShake(v: number): void { shake = v; }
// Cap de la caméra en voiture et regard à pied (rendu.ts les fait suivre, voiture.ts les pose à l'entrée et à la sortie)
export let camH = 0;
export function setCamH(v: number): void { camH = v; }
export let footYaw = spawnPoint(0)[2];
export function setFootYaw(v: number): void { footYaw = v; }
export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t;
}
// Ce qui est à ma portée, relevé à chaque pas (pas.ts) : voiture libre, ballon, personne à câliner, spectateur du concert
export let nearCar = -1;
export function setNearCar(v: number): void { nearCar = v; }
export let nearBal = -1;
export function setNearBal(v: number): void { nearBal = v; }
export let nearPlayer = -1;
export function setNearPlayer(v: number): void { nearPlayer = v; }
export let nearSpec = -1;
export function setNearSpec(v: number): void { nearSpec = v; }
// Verrou des gestes (T64a) : une séquence qui conduit mon corps (le passage secret) le pose ; tant qu'il tient, le registre
// des actions (actions.ts) ne déclenche plus rien, ni par les boutons ni par les touches
export let verrou = false;
// T64a : passé le seuil de la cabine, rien ne m'atteint : ni coup, ni prise, ni câlin, ni choc, d'un promeneur, d'un autre
// joueur, d'une voiture ou d'une explosion (chaque récepteur le lit)
export let abri = false;
export function setAbri(v: boolean): void { abri = v; }
export function setVerrou(v: boolean): void { verrou = v; }
// T721 : une téléportation conduit mon corps (écran noir) : la marche et le joystick attendent
/** T1399 : Paris figé, du noir de l'entrée au match jusqu'à la sortie : `step` ne fait rien. */
export let parisFige = false;
export function figerParis(v: boolean): void { parisFige = v; }
export let enSaut = false;
export function setSaut(v: boolean): void { enSaut = v; }
