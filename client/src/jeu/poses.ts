// B421 : les poses des joueurs et des promeneurs, un objet par place gardé d'une image à l'autre au lieu d'un neuf à chaque image.
// `posee(i)` rend celui de la place i, vidé ; à remplir puis à donner aussitôt à `people.pose`, qui le lit et ne le garde pas :
// rien ne doit le conserver d'une image à l'autre.
import type { Pose } from '../people';

// tous les champs de la pose (le compilateur refuse un champ ajouté à Pose et oublié ici)
const neuve = (): { [K in keyof Required<Pose>]: Pose[K] | undefined } => ({
  x: 0, y: 0, h: 0, phase: 0, speed: 0,
  lift: undefined, arc: undefined, menottes: undefined, tilt: undefined, avant: undefined, hug: undefined, avec: undefined, lull: undefined, act: undefined, actT: undefined,
  hang: undefined, floor: undefined, trottTangage: undefined, incline: undefined, near: undefined, loin: undefined, propre: undefined, delie: undefined, crowd: undefined, angry: undefined, smile: undefined, hold: undefined,
  selfie: undefined, huddle: undefined, grimpe: undefined, pente: undefined, elan: undefined, tel: undefined, attitude: undefined, attitudeW: undefined, attitudeE: undefined, parole: undefined, paroleAxe: undefined, attitudeVers: undefined, hoche: undefined, rire: undefined, attitudePas: undefined, sert: undefined,
  batte: undefined, batteT: undefined, batteV: undefined, assise: undefined, appui: undefined, pierre: undefined, wagon: undefined, porteX: undefined, porteY: undefined, bras: undefined, volant: undefined, trott: undefined, trottRoulis: undefined, trottGenre: undefined, trottPhase: undefined, trottBraq: undefined, trottPied: undefined, trottCote: undefined, schuss: undefined, glisse: undefined, gPhase: undefined, gPousse: undefined, vrille: undefined,
  assisRoulis: undefined, ski: undefined, skiPlie: undefined, skiCarre: undefined, skiFig: undefined, skiFaite: undefined, skiChute: undefined, loop: undefined, loopT: undefined, reac: undefined, reacT: undefined, reacD: undefined, reacVers: undefined, reacW: undefined, reacSur: undefined, emo: undefined, emoT: undefined, parle: undefined, maintien: undefined, sobre: undefined, cle: undefined,
  heure: undefined, maintienT: undefined, ax: undefined, ay: undefined, ah: undefined, aw: undefined, carac: undefined, geste: undefined, gesteT: undefined, viseX: undefined, viseY: undefined, viseZ: undefined, viseCas: undefined, mvt: undefined, mvtT: undefined, choix: undefined, marche: undefined, pas: undefined,
});
// littéral : objet à champs « rapides » (rempli champ par champ, il passerait en dictionnaire et le parcourir créerait des objets)
const VIDE = neuve();
const poses: Pose[] = [];
export function posee(i: number): Pose {
  return Object.assign(poses[i] ??= neuve() as Pose, VIDE) as Pose;
}
