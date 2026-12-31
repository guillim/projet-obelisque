// Humeur de la foule debout (B42, B43) : spectateurs du concert et personnes d'ambiance à l'arrêt. Poussé, on fait des pas et on se
// tourne vers qui pousse ; près d'une bagarre (quelqu'un qui titube ou qui est au sol), on arrête de danser ou de discuter et on
// regarde, puis chacun reprend. Mêmes règles quel que soit le corps. Les marcheurs d'ambiance gardent leur propre conduite.
// À appeler à chaque pas après stepAmbient et stepCrowd. Déterministe, sans rendu ; locale à chaque téléphone, comme la foule.
import * as det from './maths';
import { SPEC_R, specX, specY, type Crowd, type Pusher } from './concert';
import { A_IDLE, A_WALK, type AmbCrowd } from './ambiance';

export const VU_BAGARRE = 3;          // m : portée à laquelle on remarque une bagarre
export const VU_MAX = 15;             // au plus autant de curieux par bagarre, les plus proches : les autres continuent
export const REGARD = 2;              // s : on regarde encore ce temps après la fin (un peu plus pour certains)
const PAS_DEPART = 0.15, PAS_FIN = 0.05, PAS_TENU = 0.25;   // m/s pour commencer et pour continuer à marcher ; s tenues ensuite
const TOURNE = 5;                     // rad/s
const FOULEE = 2 * Math.PI / 4.4;     // m par cycle de marche (celle des marcheurs, ambiance.ts)
const VERS_T = 0.8;                   // s : on reste tourné vers qui a poussé ce temps après le contact

export interface Humeur {
  /** Cap de repos, boucle de repos, position au dernier pas. */
  h0: Float32Array; l0: Uint8Array; x: Float32Array; y: Float32Array;
  /** Vitesse lissée (m/s), avancement du cycle de pas (0..1), temps de marche restant. */
  v: Float32Array; ph: Float32Array; pas: Float32Array;
  /** Qui a poussé : cap vers lui et temps restant ; bagarre : temps de réaction restant, temps de regard restant, cap. */
  hp: Float32Array; tp: Float32Array; att: Float32Array; vu: Float32Array; hb: Float32Array;
}
const etats = new WeakMap<Crowd, Humeur>();
export function humeur(c: Crowd): Humeur {
  let e = etats.get(c);
  if (!e) {
    // la taille en argument : une fermeture sur `c` ferait allouer un contexte à chaque appel
    const f = (taille: number) => new Float32Array(taille);
    const n = c.n;
    e = { h0: c.h.slice(), l0: c.loop.slice(), x: f(n), y: f(n), v: f(n), ph: f(n), pas: f(n), hp: f(n), tp: f(n), att: f(n), vu: f(n), hb: f(n) };
    for (let i = 0; i < c.n; i++) { e.x[i] = specX(c, i); e.y[i] = specY(c, i); }
    etats.set(c, e);
  }
  return e;
}
const frac = (u: number) => u - Math.floor(u);
/** T280 : la personne i vient d'être posée (place de réserve d'une zone) : son cap et sa boucle du moment sont ceux de son repos. */
export function noterRepos(c: Crowd, i: number): void { const e = humeur(c); e.h0[i] = c.h[i]; e.l0[i] = c.loop[i]; e.x[i] = specX(c, i); e.y[i] = specY(c, i); }

// Bagarres voisines réunies en une (les deux corps d'un plaquage, par exemple) ; pour chacune, les VU_MAX personnes debout les plus
// proches à moins de VU_BAGARRE m regardent. Qui regarde déjà garde un demi-mètre d'avance : on ne se relaie pas d'un pas à l'autre.
const AVANCE = 0.5;
const curieux = new Map<number, { x: number; y: number }>(), foyers: { x: number; y: number }[] = [], rangs: { i: number; d: number }[] = [];
function choisir(c: Crowd, e: Humeur, bagarres: readonly { x: number; y: number }[], kind: Uint8Array | undefined): void {
  curieux.clear(); foyers.length = 0;
  for (const b of bagarres) if (foyers.every(f => det.hypot(f.x - b.x, f.y - b.y) >= VU_BAGARRE)) foyers.push(b);
  for (const f of foyers) {
    rangs.length = 0;
    for (let i = 0; i < c.n; i++) {
      if (c.out[i] || kind && kind[i]) continue;
      const d = det.hypot(f.x - specX(c, i), f.y - specY(c, i));
      if (d < VU_BAGARRE) rangs.push({ i, d: e.vu[i] > 0 || e.att[i] > 0 ? d - AVANCE : d });
    }
    rangs.sort((a, b) => a.d - b.d || a.i - b.i);
    for (let k = 0; k < rangs.length && k < VU_MAX; k++) curieux.set(rangs[k].i, f);
  }
}

/** Un pas. pushers : les corps qui écartent la foule ; bagarres : les endroits où quelqu'un titube ou est au sol. */
export function stepHumeur(c: Crowd, pushers: readonly Pusher[], bagarres: readonly { x: number; y: number }[], dt: number): void {
  if (dt <= 0) return;
  const e = humeur(c), kind = (c as AmbCrowd).amb?.kind;
  choisir(c, e, bagarres, kind);
  for (let i = 0; i < c.n; i++) {
    // T280 : qui est assis garde son cap et sa boucle
    if (kind && kind[i] || c.assis?.[i]) continue;
    const x = specX(c, i), y = specY(c, i);
    // sorti de la foule : il reprendra son cap et sa boucle de repos en y revenant
    if (c.out[i]) { c.h[i] = e.h0[i]; c.loop[i] = e.l0[i]; e.x[i] = x; e.y[i] = y; e.v[i] = e.pas[i] = e.tp[i] = e.vu[i] = e.att[i] = 0; continue; }
    const mx = x - e.x[i], my = y - e.y[i], d = det.hypot(mx, my); e.x[i] = x; e.y[i] = y;
    // un saut (retour d'une action) n'est pas un pas
    const inst = d < 0.5 ? d / dt : 0;
    e.v[i] += (inst - e.v[i]) * Math.min(1, 10 * dt);
    const marche = e.v[i] > PAS_DEPART || e.pas[i] > 0 && e.v[i] > PAS_FIN;
    e.pas[i] = marche ? PAS_TENU : Math.max(0, e.pas[i] - dt);
    // qui le pousse : le corps à son contact le plus proche
    if (c.act[i]) {
      let best = 1e9;
      for (const p of pushers) {
        const r = p.r + SPEC_R + 0.12, dx = p.x - x, dy = p.y - y; if (Math.abs(dx) >= r || Math.abs(dy) >= r) continue;
        const q = det.hypot(dx, dy); if (q < r && q < best && q > 0.05) { best = q; e.hp[i] = det.atan2(dy, dx); e.tp[i] = VERS_T; }
      }
    }
    // bagarre proche (s'il est des curieux) : après un temps de réaction propre à chacun, il se tourne vers elle
    const f = curieux.get(i);
    const u = frac(i * 0.6180339);
    if (f) {
      if (e.vu[i] > 0) e.vu[i] = REGARD + u;
      else { if (e.att[i] <= 0) e.att[i] = 0.1 + 0.5 * u; e.att[i] -= dt; if (e.att[i] <= 0) e.vu[i] = REGARD + u; }
      e.hb[i] = det.atan2(f.y - y, f.x - x);
    } else { e.att[i] = 0; if (e.vu[i] > 0) e.vu[i] = Math.max(0, e.vu[i] - dt); }
    if (e.tp[i] > 0) e.tp[i] = Math.max(0, e.tp[i] - dt);
    const cap = e.tp[i] > 0 ? e.hp[i] : e.vu[i] > 0 ? e.hb[i] : e.h0[i];
    let a = cap - c.h[i]; a -= 2 * Math.PI * Math.round(a / (2 * Math.PI));
    const m = TOURNE * dt; c.h[i] += Math.max(-m, Math.min(m, a));
    // les pas : le cycle avance avec le chemin fait, à l'envers s'il recule
    if (e.pas[i] > 0) {
      const sens = mx * det.cos(c.h[i]) + my * det.sin(c.h[i]) < -0.3 * d ? -1 : 1;
      if (d < 0.5) e.ph[i] = frac(e.ph[i] + sens * d / FOULEE + 1);
      c.loop[i] = A_WALK;
    } else c.loop[i] = e.vu[i] > 0 ? A_IDLE : e.l0[i];
    // personne d'ambiance debout : sa phase est celle que la foule dessine (stepAmbient la remet à son horloge à chaque pas)
    if (i >= (c.n0 ?? c.n) && c.loop[i] === A_WALK) c.ph[i] = e.ph[i];
  }
}
