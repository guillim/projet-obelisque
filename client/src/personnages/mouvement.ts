// T1472 (essai) : départ, arrêt, virage, demi-tour et attente capturés, derrière `?mouvement` (à mettre avant le `#`, éteint par défaut).
// Sans le drapeau rien n'est demandé au réseau et locomotion.ts ne crée rien ici. Les clips (Microsoft Rocketbox, MIT, portés par
// tools/anim/mouvement.mjs) arrivent d'un fichier à part après le début du jeu ; tant qu'il manque, l'allure d'avant reste.
// Un clip à la fois, choisi sur la pose seule (vitesse, arrêt ou départ, direction du déplacement contre cap dessiné), entré à la phase du pas
// en cours. Tout le reste est celui d'avant : raccord.ts fond l'entrée et la sortie, pieds.ts tient les pieds posés.
// La simulation part et s'arrête plus vite qu'un corps : le corps dessiné prend jusqu'à RETARD m de retard au départ et finit son pas
// d'AVANCE m au plus à l'arrêt ; l'écart s'efface en marchant. Rien ne change dans la simulation.
import * as THREE from 'three';
import { FS, NB, miroir, type Clip } from './squelette';
import { ORDRE, type Ctx, type Etape, type Pose } from './couche';
import { prendCorps } from './reaction';
import { unpackBlob, type Seg } from '../blob';
import { hypot } from '@shared/maths';

const FICHIER = 'tex/mouvement-v1.txt';
export const mouvementVoulu = (): boolean => typeof location !== 'undefined' && /[?&]mouvement(?:=1)?(?:&|$)/.test(location.search);

/** Clip en cours : rien, départ, arrêt, virage, demi-tour, attente. */
export const RIEN = 0, DEPART = 1, ARRET = 2, VIRAGE = 3, DEMI_TOUR = 4, ATTENTE = 5;
// Seuils. Vitesses (m/s) : arrêté sous V_ARRET, reparti au-dessus de V_PART, au pas sous V_PAS (au-delà de V_TROP le clip rend le corps à la
// course). Angles (rad) : virage à partir de A_VIRAGE au départ, demi-tour de A_DEMI ; en marche, la direction doit s'écarter de A_TOURNE de
// sa moyenne récente (SUIVI/s), et y être revenue sous A_REPOS avant un autre virage
const V_ARRET = 0.25, V_PART = 0.4, V_PAS = 2.1, V_TROP = 2.4, V_TOURNE = 0.6, A_VIRAGE = 0.7, A_DEMI = 2.4, A_TOURNE = 0.8, A_REPOS = 0.35, SUIVI = 4;
const RETARD = 0.25, AVANCE = 0.2, EFFACE = 1.2, REND = 6, POSE_T = 0.12, VIF = 1.3, V_LENT = 0.9, FIN_ATTENTE = 1.2;

interface Mouv extends Clip { avance: number[]; phase: number[]; cap: number[]; angle: number }
interface Plan { clips: { nom: string; n: number; ips: number; off: number; avance?: number[]; phase?: number[]; cap?: number[]; angle?: number }[]; segs: Seg[]; taille: number }
/** [genre][homme, femme][tel quel, miroir] */
type Jeu = Mouv[][][];

/** Le fichier : une ligne de description, puis le bloc compact en base64. */
export function lireMouvements(t: string): Jeu {
  const c = t.indexOf('\n'), p = JSON.parse(t.slice(0, c)) as Plan, i16 = new Int16Array(unpackBlob(t.slice(c + 1).trim(), p.segs, p.taille)), L = NB * 3 + 4;
  const un = (nom: string): Mouv[] => {
    const m = p.clips.find(x => x.nom === nom); if (!m) throw new Error('mouvement absent : ' + nom);
    const data = new Float32Array(m.n * FS);
    for (let f = 0; f < m.n; f++) {
      const a = m.off + f * L, o = f * FS;
      for (let b = 0; b < NB; b++) { const x = i16[a + b * 3] / 32767, y = i16[a + b * 3 + 1] / 32767, z = i16[a + b * 3 + 2] / 32767; data[o + b * 4] = x; data[o + b * 4 + 1] = y; data[o + b * 4 + 2] = z; data[o + b * 4 + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); }
      for (let k = 0; k < 4; k++) data[o + NB * 4 + k] = i16[a + NB * 3 + k] / 20000;
    }
    const cl: Mouv = { n: m.n, dur: m.n / m.ips, loop: false, speed: 0, data, avance: m.avance ?? [], phase: m.phase ?? [], cap: m.cap ?? [], angle: m.angle ?? 0 };
    return [cl, { ...cl, ...miroir(cl), phase: cl.phase.map(x => x + 0.5) }];
  };
  const virage = un('virage'), demi = un('demitour');
  return [[], [un('depart_h'), un('depart_f')], [un('arret_h'), un('arret_f')], [virage, virage], [demi, demi], [un('attente_h'), un('attente_f')]];
}

let jeu: Jeu | null = null, demande = false;
function charger(): void {
  if (demande) return; demande = true;
  void fetch(FICHIER, { credentials: 'same-origin' }).then(async r => { if (!r.ok) throw new Error(String(r.status)); jeu = lireMouvements(await r.text()); })
    .catch((e: unknown) => console.warn('mouvements capturés absents :', e));
}

const tour = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const lis = (t: number[], f: number): number => { const i = Math.max(0, Math.min(t.length - 1, Math.floor(f))), j = Math.min(t.length - 1, i + 1); return t[i] + (t[j] - t[i]) * Math.max(0, Math.min(1, f - i)); };
/** Image où la phase du pas vaut `ph` (à un tour près), cherchée de l'image `de` à l'image `a`. */
const image = (t: number[], ph: number, de: number, a: number): number => { let m = de, e = 9; for (let k = de; k <= a; k++) { const d = Math.abs(t[k] - ph - Math.round(t[k] - ph)); if (d < e - 1e-3) { e = d; m = k; } } return m; };

/** Ce qui tient, porte ou occupe le corps : ces clips le laissent entièrement. La foule aussi (elle a son propre corps, et son niveau simplifié). */
const pris = (q: Pose): boolean => q.act !== undefined || q.ax !== undefined || !!q.hug || q.lull !== undefined && !!q.lull || q.grimpe !== undefined || !!q.elan || q.batte === true || !!q.selfie || !!q.huddle || !!q.glisse || !!q.ski || !!q.trott
  || !!q.assise || !!q.appui || !!q.pierre || q.wagon !== undefined || (q.loop ?? -1) >= 0 || (q.tilt ?? 0) > 0 || (q.hang ?? 0) > 0 || (q.lift ?? 0) > 0.01 || !!q.arc || q.pente !== undefined || q.incline !== undefined || q.porteX !== undefined
  || q.carac !== undefined || q.emo !== undefined || q.attitude !== undefined || q.maintien !== undefined || !!q.menottes || q.propre !== undefined || !!q.loin || prendCorps(q);

export function creerMouvement(n: number, femme: boolean[], P: THREE.Vector3[]) {
  charger();
  // genre, miroir, image et image d'entrée ; écart du corps dessiné à la simulation (m, monde) ; cap de départ et angle à tourner ; direction du
  // déplacement et sa moyenne récente, prêt à tourner ; cap dessiné, position et place du clip à l'image précédente ; secondes à l'arrêt ; part du clip
  const g = new Uint8Array(n), mi = new Uint8Array(n), im = new Float32Array(n), i0 = new Float32Array(n), ex = new Float32Array(n), ey = new Float32Array(n), h0 = new Float32Array(n), an = new Float32Array(n);
  const dir = new Float32Array(n), lent = new Float32Array(n), pret = new Uint8Array(n).fill(1), cap = new Float32Array(n), lx = new Float64Array(n), ly = new Float64Array(n), ar = new Float32Array(n), part = new Float32Array(n);
  const clipDe = (i: number, pf: number): Mouv => jeu![g[i]][femme[pf] ? 1 : 0][mi[i]];
  const prend = (i: number, genre: number, miroite: number, f: number): void => { g[i] = genre; mi[i] = miroite; im[i] = i0[i] = f; part[i] = 1; };
  /** L'écart à la simulation s'efface ; rend ce que le corps en avance de plus (m). */
  const rend = (i: number, taux: number, dt: number): number => {
    const r = Math.exp(-dt * taux), px = ex[i] * (r - 1), py = ey[i] * (r - 1); ex[i] *= r; ey[i] *= r; if (hypot(ex[i], ey[i]) < 1e-4) ex[i] = ey[i] = 0;
    return px * Math.cos(cap[i]) + py * Math.sin(cap[i]);
  };
  /** Départ ou virage vers `dir` : le clip selon l'angle qui reste, l'image selon le pied posé (en marche) ou depuis l'arrêt. */
  const engage = (i: number, a: number, ph: number, arrete: boolean): void => {
    const A = Math.abs(a), droite = a < 0 ? 1 : 0;
    if (arrete && A < A_VIRAGE) { prend(i, DEPART, ph > 0.5 ? 1 : 0, 3); return; }
    const genre = A > A_DEMI ? DEMI_TOUR : VIRAGE, p = (ph + 0.5 * droite) % 1, pivote = p > 0.85 || p < 0.4;   // le pied intérieur est au sol : on tourne dessus
    prend(i, genre, droite, genre === VIRAGE ? arrete ? 1 : pivote ? 18 : 5 : arrete ? 1 : pivote ? 24 : 9); h0[i] = cap[i]; an[i] = a;
  };
  return {
    etat: [g, mi, im, i0, ex, ey, h0, an, dir, lent, pret, cap, lx, ly, ar, part],
    /** genre du clip en cours, son image et sa part dans le mélange */
    g, im, part, clipDe,
    /** vrai tant que le clip mène les pas : ni le cycle ni l'attente de locomotion.ts ne jouent */
    pas: (i: number): boolean => g[i] !== RIEN && g[i] !== ATTENTE,
    /** phase du pas à l'image jouée */
    phase(i: number, pf: number): number { const p = lis(clipDe(i, pf).phase, im[i]); return p - Math.floor(p); },
    /** les deux pieds de l'arrêt sont posés */
    pose(i: number, pf: number): boolean { const p = clipDe(i, pf).phase; return g[i] === ARRET && im[i] >= i0[i] + 4 && lis(p, im[i]) >= p[p.length - 1] - 0.03; },
    /** Étape LISSAGE, avant le cap (cap.ts lit Ctx.capMvt) : choisit et avance le clip. `ph` : phase du pas. Rend la distance dessinée en plus (m). */
    avance(c: Ctx, ph: number): number {
      const { i, q, dt } = c, v = q.speed; c.capMvt = NaN; c.mvt = 0;
      const dx = q.x - lx[i], dy = q.y - ly[i], d = hypot(dx, dy); lx[i] = q.x; ly[i] = q.y;
      if (c.fresh || d > 1.5 || !jeu) { g[i] = RIEN; part[i] = ex[i] = ey[i] = 0; ar[i] = v < V_ARRET ? 1 : 0; dir[i] = lent[i] = cap[i] = q.h; pret[i] = 1; return 0; }
      if (dt <= 0) { c.mvt = g[i]; return 0; }
      if (d > 1e-4) dir[i] = Math.atan2(dy, dx);
      if (v < V_ARRET) { ar[i] += dt; lent[i] = dir[i]; } else lent[i] += tour(dir[i] - lent[i]) * (1 - Math.exp(-dt * SUIVI));
      const ecarte = Math.abs(tour(dir[i] - lent[i])); if (ecarte < A_REPOS) pret[i] = 1;
      if (pris(q)) { g[i] = RIEN; part[i] = 0; ar[i] = 0; rend(i, REND, dt); return 0; }
      const a = tour(dir[i] - cap[i]), marche = g[i] === DEPART || g[i] === VIRAGE || g[i] === DEMI_TOUR;
      // choix du clip
      if (v > V_TROP) { if (g[i]) { g[i] = RIEN; part[i] = 0; } }
      else if (v > V_PART && d > 1e-4 && ar[i] > POSE_T && !marche) { engage(i, a, ph, true); pret[i] = 0; }
      else if (v > V_TOURNE && v < V_PAS && pret[i] && ecarte > A_TOURNE && g[i] !== VIRAGE && g[i] !== DEMI_TOUR && Math.abs(a) > A_REPOS) { engage(i, a, ph, false); pret[i] = 0; }
      else if (v < V_ARRET && g[i] !== ARRET && g[i] !== ATTENTE && ar[i] < POSE_T && c.sp > V_TOURNE && c.sp < V_TROP) {
        // le dernier pas : du pied posé devant à l'autre qui le rejoint ; homme, le droit devant (0,5 à 0,75), femme, le gauche (0 à 0,25), ou leur miroir
        const t = jeu[ARRET][femme[c.pf] ? 1 : 0][0].phase, fin = t[t.length - 1], r = ((fin - ph) % 1 + 1) % 1, m = r > 0.5 ? 1 : 0;
        prend(i, ARRET, m, image(t, ph + 0.5 * m, image(t, fin - 0.5, 0, t.length - 1), t.length - 1));
      } else if (g[i] === ARRET && v > V_PART && ar[i] <= POSE_T) { g[i] = RIEN; part[i] = 0; }
      if (v > V_PART) ar[i] = 0;
      if (g[i] === RIEN) return v > V_ARRET ? rend(i, EFFACE, dt) : 0;
      // avance : au rythme de la capture, plus vite quand le corps dessiné est en retard sur la simulation (départ, virage) ou irait trop loin (arrêt)
      const cl = clipDe(i, c.pf), ips = cl.n / cl.dur, avant = im[i], H = c.hipH * c.ex;
      if (g[i] === ATTENTE) {
        im[i] = avant + dt * ips; part[i] = Math.min(1, Math.max(0, (cl.n - 1 - im[i]) / ips / FIN_ATTENTE));
        if (part[i] === 0) g[i] = RIEN; c.mvt = g[i]; return 0;
      }
      const u = g[i] === ARRET ? cap[i] : dir[i], cu = Math.cos(u), su = Math.sin(u), devant = ex[i] * cu + ey[i] * su, reste = (cl.avance[cl.n - 1] - lis(cl.avance, avant)) * H;
      const r = g[i] === ARRET ? 1 + 0.6 * Math.max(0, Math.min(1, (devant + reste - AVANCE) / 0.15)) : (g[i] === DEPART ? 1 : 1.2) + 1.1 * Math.max(0, Math.min(1, -devant / 0.16));
      // jamais plus vite que VIF fois la simulation : rattraper se voit moins que bondir
      const pente = (lis(cl.avance, avant + 1) - lis(cl.avance, avant)) * ips * H, f = pente * r > VIF * Math.max(v, V_LENT) ? Math.max(1, VIF * Math.max(v, V_LENT) / pente) : r;
      im[i] = Math.min(cl.n - 1, avant + dt * ips * f);
      const k = (lis(cl.avance, im[i]) - lis(cl.avance, avant)) * H, lim = g[i] === ARRET ? AVANCE : RETARD;
      ex[i] += k * cu - dx; ey[i] += k * su - dy;
      const e = hypot(ex[i], ey[i]); if (e > lim) { ex[i] *= lim / e; ey[i] *= lim / e; }
      if (g[i] === VIRAGE || g[i] === DEMI_TOUR) {
        // l'angle suit la direction voulue ; revenu en arrière, ou parti au-delà d'un tour et demi, le virage est abandonné (cap.ts reprend)
        an[i] += tour(dir[i] - h0[i] - an[i]);
        const c0 = lis(cl.cap, i0[i]), y = (lis(cl.cap, im[i]) - c0) / (1 - c0), m = mi[i] ? -1 : 1;
        if (an[i] * m < 0.2 || an[i] * m > 3.8) { g[i] = RIEN; part[i] = 0; return 0; }
        c.capMvt = h0[i] + an[i] * y;
      }
      c.mvt = g[i];
      if (im[i] >= cl.n - 1) {
        if (g[i] === ARRET) prend(i, ATTENTE, mi[i], 0); else { g[i] = RIEN; part[i] = 0; }
        c.mvt = g[i];
      }
      return 0;
    },
    /** Après l'aplomb et le freinage, qui lisent un bassin centré, et avant les pieds, que pieds.ts tient à leur place dans le monde. */
    decale: { ordre: ORDRE.APLOMB + 0.9, run(c) {
      const { i } = c; cap[i] = c.rh;
      if (ex[i] === 0 && ey[i] === 0) return;
      const co = Math.cos(c.rh), si = Math.sin(c.rh), px = (ex[i] * co + ey[i] * si) / c.ex, pz = (ex[i] * si - ey[i] * co) / c.ex;
      for (let b = 0; b < NB; b++) { P[b].x += px; P[b].z += pz; }
    } } as Etape,
  };
}
