// T1260 : la caméra proche de l'arrêt ne s'approche pas contre une voiture (règle : `contreVoiture`, jeu/allure-vue.ts).
import { gareesOuvertes } from '../zones/zones';
import { contreVoiture } from './allure-vue';
import { ai, cars, parked } from './monde';
import { sorties } from './sorties';

/** Une voiture (partagée, de la circulation ou garée, sauf les places que leur voiture a quittées) est-elle contre la place (x, y) de la caméra proche ? Sans objet créé ; appelée seulement à l'arrêt. */
export function voitureContre(x: number, y: number): boolean {
  for (let i = 0; i < cars.length; i++) if (contreVoiture(x, y, cars[i].s)) return true;
  for (let i = 0; i < ai.length; i++) if (contreVoiture(x, y, ai[i].st)) return true;
  for (let i = 0; i < parked.length; i++) if (!parked[i].vide && contreVoiture(x, y, parked[i])) return true;
  const g = gareesOuvertes(); if (g) for (let i = 0; i < g.length; i++) if (contreVoiture(x, y, g[i]) && !sorties.has(g[i].cle)) return true;
  return false;
}
