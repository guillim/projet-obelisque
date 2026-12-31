// Le bouquiniste qui raconte la fin (T868) : on s'arrête devant une boîte, il lève l'index sans quitter sa page et lâche la fin. À la
// troisième fois il excède, arrive au bout de son roman, le secoue : la fin manque.
import * as det from '../../maths';
import { alea, CALME, type Caractere, type Caracteres, type Conduite, cran, dire, type Entree, etape, geste, oublier, peutDire, V_PIED } from './etat';
import { G, P } from './textes';

/** Ses quatre caisses vertes sur le parapet du quai, face côté rue (m) : tools/lieux/commun/quais.py, vérifiées dans le paquet `galerie`. */
export const BOITES: readonly { x: number; y: number }[] = [{ x: 921.4, y: -182.82 }, { x: 923.45, y: -182.56 }, { x: 925.5, y: -182.3 }, { x: 927.55, y: -182.04 }];
export const DEVANT = 1.5;               // m : arrêté à moins de cela d'une caisse, on est devant elle
const ARRET_V = 0.4, ARRET = 1;          // m/s, s : il faut s'arrêter, pas passer
const INDEX_S = 0.9, PLANTE_S = 7, FIN_S = 4, SECOUE_S = 4;

// Étapes (c.e) ; 0 : apaisé, d'où repart un câlin. c.k : la caisse dont il a déjà dit la fin (-1 : aucune) ; c.reste : temps planté (s)
export const FINI = 0, VEILLE = 1, LEVE = 2, DIT = 3, PLANTE = 4, DERNIERE = 5, APAISE = 6;

/** La caisse devant laquelle il est arrêté, -1 : aucune. */
export function caisse(e: Entree): number {
  if (e.vehicule !== V_PIED || e.v > ARRET_V) return -1;
  let best = -1, bd = DEVANT;
  for (let i = 0; i < BOITES.length; i++) { const d = det.hypot(e.x - BOITES[i].x, e.y - BOITES[i].y); if (d < bd) { bd = d; best = i; } }
  return best;
}
/** Il lit, mouille son doigt, tourne la page, cherche ses lunettes. */
function lit(c: Caractere): void {
  if (c.geste === G.LIT) { if (c.tg > 6) geste(c, alea(c) < 0.7 ? G.PAGE : G.CHERCHE); }
  else if (c.geste !== G.PAGE && c.geste !== G.CHERCHE) geste(c, G.LIT);
  else if (c.tg > (c.geste === G.PAGE ? 1.5 : 2.5)) geste(c, G.LIT);
}

export const conduiteBouquiniste: Conduite = (s: Caracteres, c: Caractere, p, e: Entree, dt: number) => {
  const b = caisse(e);
  // il lit toujours dos au parapet : il ne se tourne pour personne
  c.face = c.poste.h;
  if (c.e === FINI) { c.k = -1; etape(c, VEILLE); }
  if (c.temps === 0 && c.e === VEILLE) c.k = -1;
  if (c.e === APAISE) { lit(c); if (c.te > CALME) { oublier(c); c.k = -1; etape(c, VEILLE); } return; }
  if (c.e === VEILLE) {
    lit(c);
    // le temps d'arrêt devant une caisse dont il n'a pas encore dit la fin
    if (b < 0 || b === c.k) c.te = 0;
    if (b >= 0 && b !== c.k && c.te >= ARRET && c.temps < 2 && peutDire(s, c, p, e)) { c.k = b; etape(c, LEVE); }
    // planté là après deux fins
    else if (b >= 0 && c.temps >= 2) { etape(c, PLANTE); c.reste = 0; }
    return;
  }
  if (c.e === LEVE) {
    if (e.v > 1.5) { etape(c, VEILLE); return; }
    geste(c, G.INDEX);
    if (c.te > INDEX_S) {
      // oublié, il recommence, sans jamais dire deux fois de suite la même
      const fin = c.temps === 0 && c.derniere !== P.LE_MARI ? P.LE_MARI : P.IL_MEURT;
      if (dire(s, c, fin, p, e)) { cran(s, c); geste(c, G.DIVULGUE); etape(c, DIT); } else etape(c, VEILLE);
    }
    return;
  }
  if (c.e === DIT) { if (c.te > 2) etape(c, VEILLE); return; }
  if (c.e === PLANTE) {
    if (b < 0) { etape(c, VEILLE); return; }
    c.reste += dt;
    if (c.geste !== G.EXCEDE) lit(c);
    if (c.reste >= PLANTE_S && c.geste !== G.EXCEDE && dire(s, c, P.MUSEE, p, e)) { geste(c, G.EXCEDE); cran(s, c); c.te = 0; }
    else if (c.geste === G.EXCEDE && c.te > FIN_S) etape(c, DERNIERE);
    return;
  }
  // DERNIERE : la dernière page ; il retourne le livre et le secoue
  geste(c, G.SECOUE);
  if (c.te > 1) dire(s, c, P.MANQUE_FIN, p, e);
  if (c.te > SECOUE_S && (c.derniere === P.MANQUE_FIN || c.te > 12)) { etape(c, APAISE); geste(c, G.LIT); }
};
