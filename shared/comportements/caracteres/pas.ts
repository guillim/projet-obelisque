// Le pas commun des personnages (T856a) : tenir ou regagner son poste, mémoire, bulle, interruptions ; la conduite propre à chacun
// (registre.ts) n'est appelée que debout, libre, en place et près du joueur. Un corps pris (coup, chute, câlin, plaquage, ballon) est
// conduit par peds.ts comme n'importe lequel : ici on note seulement ce qui l'a pris, pour sa réaction d'après.
import * as det from '../../maths';
import { free } from '../../actor';
import type { Ped, PedGo } from '../../peds';
import type { Prop } from '../../world';
import { deloger, pasAssis } from './assis';
import { cap, CALME, type Caractere, type Caracteres, chezLui, type Conduite, dire, type Entree, etape, geste, LOIN, LOIN_OUT, oublier, PARLE, PAS, PRES, PRES_OUT } from './etat';
import { detour } from './detour';
import { heurtTrepied } from './influenceur';
import { cache, MONTEE, stepPlaces } from './places';
import { INFLUENCEUR, poser, RANGS } from './postes';
import { CONDUITES } from './registre';
import { EN_SELLE, POUSSE } from './velo';
import { APRES, APRES_ORDINAIRE, G } from './textes';

const CALIN = 1, CHUTE = 2;
const REAC = 2.5;                        // s : réaction après un câlin ou une chute
const ARRIVE = 0.12, ECARTE = 0.45;      // m : il s'arrête en deçà du premier, repart au-delà du second
const BLOQUE = 1, COTE = 1.2, SECOURS = 12;   // s : sans avancer pendant le premier, il fait un pas de côté (le second, une fois, deux fois…
const ESSAIS = 4;                        // … d'un côté puis de l'autre) ; après ces essais, il rentre comme un promeneur, au plus SECOURS
const PASSE = 0.3;                       // m : un point de son détour est passé en deçà
const SUIT = 1;                          // m : sa cible a bougé d'autant, son détour ne vaut plus rien
const AUCUN: readonly Prop[] = [];
// une consigne par place
const GOS: PedGo[] = RANGS.map(() => ({ dx: 0, dy: 0, speed: 0, fh: 0, sep: true }));

/** Un pas : remplit `go` pour les rangs des personnages. À appeler après les autres décideurs : sa consigne remplace la leur. */
export function stepCaracteres(s: Caracteres, peds: Ped[], shown: number, go: (PedGo | null)[], e: Entree, dt: number, conduites: readonly Conduite[] = CONDUITES, props: readonly Prop[] = AUCUN): void {
  s.t += dt; stepPlaces(s, peds, e);
  if (s.parleur >= 0) { const c = s.c[s.parleur]; if (c.phrase < 0 || c.tp >= PARLE) s.parleur = -1; }
  for (let q = 0; q < s.c.length; q++) { const c = s.c[q]; if (c.rang >= 0 && c.rang < shown) { if (q === INFLUENCEUR) heurtTrepied(c, peds[c.rang], e, peds); go[c.rang] = pas(s, c, peds[c.rang], e, dt, conduites[q], props, peds); } }
}

function pas(s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number, conduite: Conduite, props: readonly Prop[], tous: readonly Ped[]): PedGo | null {
  if (c.paru < 1) c.paru = Math.min(1, c.paru + dt / MONTEE);
  c.tg += dt; c.te += dt;
  if (c.phrase >= 0 && (c.tp += dt) >= PARLE) c.phrase = -1;
  if (c.temps > 0 && s.t - c.date >= CALME) oublier(c);
  const g = GOS[RANGS.indexOf(c.rang)], d = det.hypot(e.x - p.st.x, e.y - p.st.y), avant = c.pres;
  c.loin = d > (c.loin ? LOIN : LOIN_OUT); c.pres = d < (c.pres ? PRES_OUT : PRES); c.arrive = c.pres && !avant;
  if (!free(p) || p.lull > 0) {
    // pris : la bulle s'éteint, le geste s'arrête
    if (p.lull > 0) c.pris |= CALIN; if (p.down > 0 || p.tilt > 0.3) c.pris |= CHUTE;
    c.phrase = -1; c.reac = 0; c.marche = false; c.bloque = c.secours = 0; geste(c, G.REPOS); deloger(c, dt);
    // secoué, le cycliste est descendu de selle
    if (c.velo === EN_SELLE) { c.velo = POUSSE; c.allure = PAS; }
    return go0(g, p.st.h, 5);
  }
  if (c.pris) {
    const calin = (c.pris & CALIN) !== 0, a = APRES[c.qui] ?? APRES_ORDINAIRE; c.pris = 0; c.reac = REAC;
    // le câlin désarme toujours ; une chute le laisse où il en était
    if (calin) { oublier(c); c.n = 0; etape(c, 0); if (!c.poste.itinerant) chezLui(c); c.face = cap(p, e.x, e.y); geste(c, a.calin); if (a.phrase >= 0) dire(s, c, a.phrase, p, e); }
    else { c.te = 0; c.face = p.st.h; geste(c, a.releve); }
  }
  if (c.reac > 0) { c.reac -= dt; deloger(c, dt); return go0(g, c.face, 5); }
  // sa zone s'est refermée pendant qu'il était sur la place : il attend là que personne ne le voie (places.ts)
  if (!c.ouvert) { c.marche = false; geste(c, G.REPOS); return go0(g, p.st.h, 5); }
  // un itinérant n'a pas de poste à tenir : sa conduite garde la main, même au loin
  const q = c.poste, seul = c.loin && !q.itinerant, envoye = !seul && (c.bx !== q.x || c.by !== q.y); if (seul) chezLui(c);
  const ex = c.bx - p.st.x, ey = c.by - p.st.y, r = det.hypot(ex, ey);
  if (c.secours > 0) {
    c.secours -= dt;
    if (c.essais <= ESSAIS && c.secours > 0) {
      const k = c.essais % 2 ? 1 : -1; g.dx = c.dcx * k; g.dy = c.dcy * k; g.speed = c.allure; return g;
    }
    // comme un promeneur projeté : enjambe ce qui l'arrête (peds.ts)
    if (c.essais > ESSAIS && q.lieu === undefined && r > 1 && c.secours > 0) { p.tx = c.bx; p.ty = c.by; p.wait = 0; return null; }
    // hors de la place, un promeneur n'a pas de chemin : il recommence, et si vraiment rien ne passe, y reparaît quand personne ne regarde
    if (c.essais > ESSAIS && q.lieu !== undefined && seul && cache(e, p.st.x, p.st.y) && cache(e, q.x, q.y)) poser(p, q);
    c.secours = 0; c.bloque = 0; if (c.essais > ESSAIS) c.essais = 0;
  }
  // assis et envoyé ailleurs : il se relève d'abord
  if (c.assis > 0 && r > ECARTE) c.veutAssis = false;
  if (c.assis <= 0 && r > (c.marche ? ARRIVE : ECARTE)) {
    const part = !c.marche; if (part) { c.marche = true; c.bloque = c.essais = 0; }
    c.bloque = p.amp < 0.15 ? c.bloque + dt : 0;
    let vx = ex, vy = ey, v = r;
    if (q.lieu !== undefined) {
      // dans une zone : autour de ce qui le sépare de là où il va, cherché au départ, puis chaque fois qu'il est arrêté
      if (c.via.length && det.hypot(c.vx - c.bx, c.vy - c.by) > SUIT) c.via.length = 0;
      if (part || (c.bloque > BLOQUE && !c.via.length)) { detour(p.st.x, p.st.y, c.bx, c.by, props, c.via); c.vi = 0; c.vx = c.bx; c.vy = c.by; if (c.via.length) c.bloque = 0; }
      else if (c.bloque > BLOQUE) c.via.length = 0;
      while (c.via.length) {
        vx = c.via[c.vi] - p.st.x; vy = c.via[c.vi + 1] - p.st.y; v = det.hypot(vx, vy); if (v > PASSE) break;
        c.vi += 2; if (c.vi >= c.via.length) { c.via.length = 0; vx = ex; vy = ey; v = r; }
      }
    }
    if (c.bloque > BLOQUE) { c.essais++; c.secours = c.essais > ESSAIS ? SECOURS : COTE * c.essais; c.dcx = -vy / v; c.dcy = vx / v; }
    g.dx = vx / v; g.dy = vy / v; g.speed = Math.min(c.allure, 0.25 + r * 2);
    // envoyé quelque part, sa conduite garde la main en chemin ; il rentre à son poste sans elle
    if (envoye) conduite(s, c, p, e, dt, tous); else geste(c, G.REPOS);
    return g;
  }
  c.marche = false;
  c.pivot = 5;
  if (seul) { c.face = q.h; geste(c, G.REPOS); return go0(g, c.face, 5); }
  conduite(s, c, p, e, dt, tous);
  pasAssis(c, p, dt);
  return go0(g, c.face, c.pivot);
}
const go0 = (g: PedGo, h: number, pivot: number): PedGo => { g.dx = g.dy = g.speed = 0; g.fh = h; g.pivot = pivot; return g; };
