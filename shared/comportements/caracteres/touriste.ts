// Le touriste perdu (T857a) : il demande son chemin en vous suivant des yeux. Ce qu'il cherche est dans son dos : passez du bon côté, il
// se retourne assez pour le voir, « OH ! », la photo. S'il l'a déjà devant lui en posant sa question, il la pose le nez dans son plan,
// puis baisse le plan et le voit : il l'avait sous les yeux depuis le début. La fois d'après il est ailleurs, hors de votre vue, et
// cherche l'obélisque. `c.temps` : les fois qu'il a demandé. `c.n` : au repos le temps de son manège, en question DOS ou DEVANT.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { aParle, cap, type Caractere, type Caracteres, type Conduite, cran, dire, ecart, type Entree, etape, geste, V_PIED, va } from './etat';
import { cache } from './places';
import { type Poste, POSTES, TOURISTE } from './postes';
import { G, P } from './textes';

/** La tour Eiffel à sa vraie place (celle de la carte peinte à l'horizon, client/src/decor/notables-loin.ts, VRAIS.tour). */
export const TOUR_EIFFEL = { x: -1415, y: -1560 };
export const OBELISQUE = { x: 0, y: 0 };
/** Où on le retrouve, tour à tour : son poste (il y cherche la tour), puis des places d'où il tourne le dos à l'obélisque. */
export const PLACES_TOURISTE: readonly { x: number; y: number; zone: number }[] = [
  { x: POSTES[TOURISTE].x, y: POSTES[TOURISTE].y, zone: POSTES[TOURISTE].zone },
  { x: 28, y: 134, zone: 21 },
  { x: -48, y: 112, zone: 6 },
  { x: 36, y: -137, zone: 22 },
  { x: -70, y: 40, zone: 2 },
];
/** Étapes (c.e) ; 0 : son manège, d'où repart un câlin. */
export const FLANE = 0, DEMANDE = 1, VOIT = 2, PHOTO = 3, TROUVE = 4;
/** En question (c.n) : où était ce qu'il cherche quand il l'a posée ; 0 : pas encore posée. */
const DOS = 1, DEVANT = 2;
export const SUIT = 2.5;                 // rad/s : au plus, quand il vous suit des yeux
export const DANS_LA_VUE = 0.6;          // rad : il voit ce qu'il cherche quand son corps en est tourné à moins que cela
export const PERDU = 1.3;                // rad : corps plus détourné que cela à la question, il l'a dans le dos ; sinon devant lui
export const CHERCHE = 2;                // s au moins après sa question avant de voir
export const OH_S = 2.5, PHOTO_S = 4;
export const PAS_DE_COTE = 1.4;          // m : son va-et-vient, de part et d'autre de sa place

/** Ce qu'il cherche depuis la place où il est. */
export const cible = (c: Caractere): { x: number; y: number } => (c.poste.x === PLACES_TOURISTE[0].x && c.poste.y === PLACES_TOURISTE[0].y ? TOUR_EIFFEL : OBELISQUE);
/** La place où il va ensuite : la première, à partir de la suivante, que personne ne voit ; -1 : aucune. */
function suivante(c: Caractere, e: Entree): number {
  const ici = PLACES_TOURISTE.findIndex(q => q.x === c.poste.x && q.y === c.poste.y);
  for (let k = 1; k < PLACES_TOURISTE.length; k++) { const i = (ici + k) % PLACES_TOURISTE.length; if (cache(e, PLACES_TOURISTE[i].x, PLACES_TOURISTE[i].y)) return i; }
  return -1;
}
/** Il change de place, dos à l'obélisque (à son poste : dos à la tour). Son poste à lui est une copie : la table ne bouge pas. */
function demenage(c: Caractere, p: Ped, i: number): void {
  const q = PLACES_TOURISTE[i], h = i === 0 ? POSTES[TOURISTE].h : det.atan2(q.y - OBELISQUE.y, q.x - OBELISQUE.x);
  const poste: Poste = { ...POSTES[TOURISTE], x: q.x, y: q.y, h, zone: q.zone };
  (c as { poste: Poste }).poste = poste;
  p.zone = q.zone; p.st.x = p.tx = c.bx = q.x; p.st.y = p.ty = c.by = q.y; p.st.h = c.face = h; p.st.vx = p.st.vy = 0; p.amp = 0;
  c.marche = false; c.n = 0; etape(c, FLANE); geste(c, G.PLAN);
}
/** Seul : il s'arrête, tourne le plan d'un quart, encore, repart, revient. */
function flane(c: Caractere, p: Ped): void {
  const t = c.n % 6, q = c.poste;
  if (t === 1 || t === 3) { geste(c, G.PLAN_QUART); if (c.te > 1.2) suite(c); return; }
  geste(c, G.PLAN);
  if (t !== 4) { c.face = q.h; if (c.te > (t === 0 ? 4 : 2)) suite(c); return; }
  // de part et d'autre de sa place, en travers de son regard
  const k = c.n % 12 < 6 ? PAS_DE_COTE : -PAS_DE_COTE, x = q.x - det.sin(q.h) * k, y = q.y + det.cos(q.h) * k;
  if (c.bx !== x || c.by !== y) { va(c, x, y); c.marche = true; c.bloque = c.essais = 0; }
  else if ((!c.marche && det.hypot(p.st.x - x, p.st.y - y) < 0.5) || c.te > 8) suite(c);
}
function suite(c: Caractere): void { c.n++; c.te = 0; }
/** S'arrête là où il est. */
function arret(c: Caractere, p: Ped): void { va(c, p.st.x, p.st.y); c.marche = false; }

export const conduiteTouriste: Conduite = (s: Caracteres, c, p, e) => {
  if (c.poste.itinerant && cache(e, p.st.x, p.st.y)) { const i = suivante(c, e); if (i >= 0) { demenage(c, p, i); return; } }
  if (c.loin) { geste(c, G.REPOS); return; }
  const but = cible(c), tour = but === TOUR_EIFFEL, moi = c.pres && e.vehicule === V_PIED;
  if (c.e === FLANE) {
    if (!moi) { flane(c, p); return; }
    arret(c, p); c.n = 0; etape(c, DEMANDE);
  }
  if (c.e === DEMANDE) {
    if (!moi) { c.n = 0; etape(c, FLANE); return; }
    // le nez dans son plan, il ne suit plus personne
    c.face = c.n === DEVANT ? p.st.h : cap(p, e.x, e.y); c.pivot = SUIT;
    const vers = ecart(p.st.h, cap(p, but.x, but.y)), dit = aParle(s, c, c.te);
    if (!dit && ecart(p.st.h, c.face) < 0.5) {
      const a = tour ? P.TOUR_EIFFEL : P.OBELISQUE, b = tour ? P.TOUR_OU : P.OBELISQUE_OU;
      if (dire(s, c, c.derniere === a ? b : a, p, e)) { cran(s, c); c.n = vers > PERDU ? DOS : DEVANT; }
    }
    geste(c, c.n !== DEVANT && (c.phrase >= 0 || !dit) ? G.DEMANDE : G.PLAN);
    if (dit && s.t - c.dite > CHERCHE && (c.n === DEVANT || (c.n === DOS && vers < DANS_LA_VUE))) {
      // trouvé : il ira chercher autre chose ailleurs, dès que personne ne le verra
      (c as { poste: Poste }).poste = { ...c.poste, itinerant: true };
      etape(c, VOIT);
    } else return;
  }
  c.face = cap(p, but.x, but.y);
  if (c.e === VOIT || c.e === PHOTO) {
    geste(c, c.e === VOIT ? G.OH : G.PHOTO);
    // « OH ! » dès que les 8 s depuis sa question le permettent : au plus tard pendant la photo
    if (c.derniere !== P.OH) dire(s, c, P.OH, p, e);
    if (c.e === VOIT && c.te > OH_S) etape(c, PHOTO);
    else if (c.e === PHOTO && c.te > PHOTO_S) etape(c, TROUVE);
    return;
  }
  // TROUVE : content, il relit son plan, et ne demande plus rien tant qu'il n'a pas changé de place
  geste(c, G.PLAN);
};
