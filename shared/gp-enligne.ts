// Une course du Grand Prix à plusieurs, vue d'un téléphone (T764). Déterministe et sans rendu : le jeu (client/src/jeu/gp.ts) et les
// essais (client/test/gp-enligne.test.mjs) s'en servent pareil. Les pilotes gardent leur numérotation locale : 0 est toujours moi, les
// sept autres suivent dans l'ordre des places ; `placeDe` et `rangLocal` passent de l'une à l'autre.
//
// Les voitures des autres sont montrées là où elles sont MAINTENANT, pas avec le retard des joueurs de la place : à 60 m/s, 130 ms en
// feraient 8 m, et les deux téléphones ne se toucheraient jamais au même endroit. Chaque état reçu porte son instant (secondes depuis
// le vert, à l'heure du serveur) ; il est prolongé jusqu'à l'instant présent par sa vitesse, son accélération et son lacet, et l'écart
// avec ce qui était montré se résorbe en douceur. Au-delà de SILENCE_S, la voiture est conduite ici par le pilote automatique, partant
// d'où elle est : elle ne se fige pas, et c'est aussi ce qui rend invisible le passage des concurrents d'un téléphone à un autre.
import { collideCars, F1_CAR, stepCar, type CarConfig, type CarInput, type CarState } from './car';
import { DEPART_S, LONGUEUR, nouvelleCourse, projeter, stepCourse, TOURS, type Course, type Projection } from './gp';
import { piloter } from './gp-pilote';
import { code, Horloge, litTrame, rangDe, SIEGES, type EtatCourse, type Vue } from './gp-salon';
import * as det from './maths';

/** s : sans nouvelles depuis SILENCE_S, une voiture est conduite ici ; celle d'un humain disparaît à ABSENT_S (il a coupé ou quitté). */
export const SILENCE_S = 0.6, ABSENT_S = 3;
/** s : ce que met un écart à se résorber (aux deux tiers) ; au-delà d'`ACCEL_S`, on ne prolonge plus l'accélération. */
const LISSE_S = 0.15, ACCEL_S = 0.25;
/** s : un choc déjà vécu ici n'est pas appliqué une seconde fois quand l'autre téléphone l'annonce. */
const CHOC_S = 0.5;
/** Un envoi tous les ENVOI pas de 1/60 s : 15 par seconde. */
const ENVOI = 4;
/** s : au-delà, sans clôture reçue après mon arrivée, le classement est arrêté ici. */
export const SANS_CLOTURE_S = 80;
/** Où va une voiture qui n'est plus en course. */
const DEHORS = 9000;

interface Distante {
  v: Vue; /** accélération le long de la route (m/s²) */ a: number;
  /** écart entre ce qui est montré et l'état prolongé */ ex: number; ey: number; eh: number;
  /** conduite ici, faute de nouvelles ; hors de la piste */ libre: boolean; hors: boolean;
}
const vide = (): Vue => ({ t: 0, x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, steer: 0, couru: 0, volet: 0 });
const tourne = (a: number): number => det.atan2(det.sin(a), det.cos(a));
const PR: Projection = { s: 0, ecart: 0 };

/** L'état `v` prolongé de `age` s, dans `o` (x, y, cap, vitesse). */
export function prolonge(v: Vue, a: number, age: number, o: { x: number; y: number; h: number; vx: number; vy: number }): void {
  const u = det.hypot(v.vx, v.vy), dir = u > 0.5 ? det.atan2(v.vy, v.vx) : v.h, ta = Math.min(age, ACCEL_S);
  // un freinage ne fait pas repartir en arrière
  const f = Math.max(0, u + a * ta), d = Math.max(0, (u + f) / 2 * ta + f * (age - ta)), th = v.w * age;
  o.x = v.x + det.cos(dir + th / 2) * d; o.y = v.y + det.sin(dir + th / 2) * d; o.h = v.h + th;
  o.vx = det.cos(dir + th) * f; o.vy = det.sin(dir + th) * f;
}

export class SessionGp {
  /** dehors ; salon : j'attends ; course : j'ai une place */
  ou: 'dehors' | 'salon' | 'course' = 'dehors';
  salon: [number, string][] = [];
  /** Instant (`ici`) où le premier du salon perd la main sans un geste ; 0 : pas de compte à rebours. */
  mainFin = 0;
  etat: EtatCourse | null = null;
  /** La liaison est tombée ; la course continue, on se représentera à son retour. */
  coupe = false;
  /** Change à chaque nouvelle du serveur : l'écran se redessine alors. */
  version = 0;
  /** Volets ouverts des voitures distantes, par pilote local. */
  readonly volets = new Uint8Array(SIEGES);
  readonly horloge = new Horloge();
  private d: Distante[] = Array.from({ length: SIEGES }, () => ({ v: vide(), a: 0, ex: 0, ey: 0, eh: 0, libre: false, hors: false }));
  private dernierChoc = new Float64Array(SIEGES * SIEGES).fill(-9);
  private recus: { s: number; d: number; x: number; y: number }[] = [];
  /** secondes depuis le vert, même quand mes feux attendent mes lieux */
  private t = 0;
  private passes = 0; private sonne = -1e9; private sondes = 0; private pretDit = false; private finDite = -9; private capAvant = new Float64Array(SIEGES);

  /** `envoie` : vers le serveur ; `ici` : une horloge en ms qui ne recule pas. */
  constructor(private envoie: (o: object) => void, private ici: () => number) {}
  private dit(a: string, o: object = {}): void { if (!this.coupe) this.envoie({ t: 'gp', a, ...o }); }

  entrer(): void { this.ou = 'salon'; this.seul = false; this.etat = null; this.salon = []; this.sondes = 0; this.version++; this.dit('entre'); }
  /** Ce que j'ai quitté, redit au retour de la liaison : `tu`, la coupure l'a gardé ici ; n, k : ma place dans la course laissée. */
  private adieu: { n?: number; k?: string; tu: boolean } | null = null;
  sortir(): void { if (this.ou !== 'dehors') { const e = this.etat; this.adieu = { ...this.adieu, ...(e?.k && { n: e.n, k: e.k }), tu: this.coupe || !!this.adieu?.tu }; this.dit('sort'); } this.ou = 'dehors'; this.etat = null; this.salon = []; this.version++; }
  lancer(): void { this.dit('lance'); }
  /** Un geste sur l'écran de la salle : je garde la main (le serveur n'écoute que le premier). */
  present(): void { if (this.ou === 'salon' && this.mainFin) this.dit('la'); }
  /** Mes lieux du circuit sont là. */
  private pret(): void { if (!this.pretDit) { this.pretDit = true; this.dit('pret'); } }
  /** La liaison tombe, puis revient (nouveau `welcome`). */
  coupee(): void { this.coupe = true; this.version++; }
  reliee(): void {
    this.coupe = false; this.version++;
    // le serveur m'a peut-être gardé ma place : je la reprends le temps de la rendre
    const a = this.adieu;
    if (a && (a.tu || this.ou === 'dehors')) { if (a.k) this.dit('revient', { n: a.n, k: a.k }); this.dit('sort'); a.tu = false; }
    if (this.ou === 'salon') this.dit('entre', { r: 1 });
    else if (this.etat) { this.dit('revient', { n: this.etat.n, k: this.etat.k }); if (this.pretDit) this.dit('pret'); }
  }

  recevoir(m: Record<string, unknown>): void {
    if (m.e === 'heure') { this.horloge.ajoute(Number(m.c), Number(m.s), this.ici()); return; }
    if (this.ou === 'dehors') return;
    if (m.e === 'choc') { this.recus.push({ s: Number(m.s), d: Number(m.d), x: Number(m.x), y: Number(m.y) }); return; }
    if (m.e === 'salon') { if (this.ou === 'salon') { this.salon = m.l as [number, string][]; this.mainFin = m.r === undefined ? 0 : this.ici() + Number(m.r); } }
    else if (m.e === 'course') {
      const e = m as unknown as EtatCourse;
      if (this.seul || (this.ou === 'course' && this.etat!.n !== e.n)) return;
      if (this.ou === 'salon') { this.pretDit = false; this.finDite = -9; this.dernierChoc.fill(-9); this.recus.length = 0; }
      this.ou = 'course'; this.etat = e;
    } else if (m.e === 'perdue' && this.etat && m.n === this.etat.n) {
      // le serveur ne connaît plus cette course (il a redémarré) : je la finis seul, je conduis tous les concurrents
      this.etat = { ...this.etat, k: '', ia: this.etat.s, l: this.etat.l.map((p, s) => s === this.etat!.s || p[0] < 0 ? p : [p[0], p[1], 1, p[3]]) };
      this.seul = true;
    }
    this.version++;
  }
  /** La course se finit sans le serveur. */
  seul = false;

  placeDe(k: number): number { const s = this.etat!.s; return k === 0 ? s : k <= s ? k - 1 : k; }
  rangLocal(place: number): number { const s = this.etat!.s; return place === s ? 0 : place < s ? place + 1 : place; }
  /** Ce téléphone conduit-il le pilote local k ? */
  mienne(k: number): boolean { const e = this.etat!, s = this.placeDe(k); return k === 0 || (e.l[s][0] < 0 && e.ia === e.s); }

  /** La grille de cette course, la même pour tous, dans ma numérotation. */
  course(): Course {
    const e = this.etat!, n = e.l.filter(p => p[0] >= 0).length, rangs: number[] = [], profils: number[] = [];
    for (let k = 0; k < SIEGES; k++) { const s = this.placeDe(k); rangs.push(rangDe(s, n)); profils.push(Math.max(1, s)); }
    const c = nouvelleCourse(rangs, profils); c.enLigne = true; this.passes = 0; this.seul = false; this.volets.fill(0);
    // au premier pas, chacune « change de mains » : son état part de sa case
    for (let k = 1; k < SIEGES; k++) { const d = this.d[k]; d.v = vide(); d.libre = d.hors = false; c.pilotes[k].distant = this.mienne(k); }
    return c;
  }

  /** Secondes depuis le vert (négatif : avant), ou null tant que l'instant du départ n'est pas donné. */
  temps(): number | null { const e = this.etat; return e && e.d && this.horloge.connue ? (this.horloge.heure(this.ici()) - e.d) / 1000 : null; }

  /** À chaque pas, salon compris : l'heure du serveur, demandée vite d'abord, puis de loin en loin. */
  sonder(): void {
    const t = this.ici();
    if (this.ou === 'dehors' || this.coupe || t - this.sonne < (this.sondes < 6 ? 400 : 4000)) return;
    this.sonne = t; this.sondes++; this.dit('heure', { c: t });
    // une demande perdue ou refusée (trop d'allers et venues) est répétée
    if (this.ou === 'salon' && !this.salon.length && this.sondes > 1) this.dit('entre', { r: 1 });
  }

  /** Un pas de la course, ma voiture (autos[0]) déjà déplacée : les autres, les chocs, la progression, l'envoi. `pret` : mes lieux
   *  sont là ; `reglage` et `volet` : le DRS du pilote local k. */
  pas(c: Course, autos: CarState[], entrees: CarInput[], reglage: (k: number) => CarConfig, volet: (k: number) => boolean, pret: boolean, dt: number): void {
    if (pret) this.pret();
    const part = pret && this.caler(c, dt);
    this.avancer(c, autos, entrees, reglage, dt); this.chocs(c, autos);
    stepCourse(c, autos, dt, part); this.progresser(c, autos); this.envoyer(c, autos, volet, dt);
  }

  /** Avant `stepCourse` : le chrono suit l'heure du serveur, sans à-coup sauf après un vrai arrêt du jeu. Faux : le décompte attend. */
  private caler(c: Course, dt: number): boolean {
    const t = this.temps(); if (t === null) return false;
    const e = t - dt - c.t;
    if (c.ph === 'feux' || Math.abs(e) > 0.25) c.t = t - dt; else c.t += Math.max(-0.002, Math.min(0.002, e));
    return true;
  }

  /** Une trame du serveur. */
  trame(t: Uint8Array, c: Course | null, autos: readonly CarState[]): void {
    const now = this.temps(); if (!c || this.ou !== 'course' || now === null) return;
    if (c.ph === 'feux') this.t = now;
    litTrame(t, now, (s, v) => {
      const k = this.rangLocal(s); if (k > 0 && !this.mienne(k) && k < autos.length) this.recu(c, k, v, autos[k]);
    });
  }
  private recu(c: Course, k: number, v: Vue, s: CarState): void {
    const d = this.d[k]; if (v.t < d.v.t) return;
    const dt = v.t - d.v.t, u = det.hypot(v.vx, v.vy), u0 = det.hypot(d.v.vx, d.v.vy);
    d.a = dt > 0.02 && dt < 0.3 ? Math.max(-45, Math.min(25, (u - u0) / dt)) : 0;
    d.v = v; this.volets[k] = v.volet;
    prolonge(v, d.a, this.age(d), OU);
    // réapparaît là où elle est ; sinon l'écart se résorbe
    if (d.hors) { d.hors = false; d.ex = d.ey = d.eh = 0; c.pilotes[k].s = this.abscisse(v.couru); }
    else { d.ex = s.x - OU.x; d.ey = s.y - OU.y; d.eh = tourne(s.h - OU.h); }
    d.libre = false;
    if (det.hypot(d.ex, d.ey) > 25) c.pilotes[k].s = this.abscisse(v.couru);
  }
  private abscisse(couru: number): number { const s = (DEPART_S + couru) % LONGUEUR; return s < 0 ? s + LONGUEUR : s; }
  private age(d: Distante): number { return Math.max(0, this.t - d.v.t); }
  /** Vrai si la voiture du pilote local k n'est plus sur la piste. */
  hors(k: number): boolean { return this.d[k].hors; }

  /** Un pas des sept autres : les miennes et les silencieuses au pilote automatique, les distantes prolongées. */
  private avancer(c: Course, autos: CarState[], entrees: CarInput[], reglage: (k: number) => CarConfig, dt: number): void {
    const e = this.etat!; this.t = c.ph === 'feux' ? this.temps() ?? c.t : c.t;
    for (let k = 1; k < SIEGES; k++) {
      const p = c.pilotes[k], a = autos[k], d = this.d[k], place = e.l[this.placeDe(k)], humain = place[0] >= 0, mienne = this.mienne(k);
      if (place[3] > 0) { p.fini = place[3]; p.tour = TOURS; }
      if (p.distant === mienne) {
        // elle change de mains : elle repart d'où elle est
        p.distant = !mienne; d.v = this.voir(c, k, a, 0, 0); d.a = d.ex = d.ey = d.eh = 0;
        if (mienne) { p.tour = p.fini !== Infinity ? TOURS : Math.max(0, Math.min(TOURS - 1, Math.floor(p.couru / LONGUEUR))); }
      }
      const age = this.age(d);
      if (!mienne && humain && (place[2] || age > ABSENT_S)) { this.sortirPiste(a, d); continue; }
      // mes feux attendent encore mes lieux : ce qui est parti sans moi se voit partir
      if (c.ph === 'feux' && (mienne || d.v.t <= 0 || age > SILENCE_S)) continue;
      if (mienne) { stepCar(a, piloter(c, autos, k, reglage(k), dt, entrees[k - 1]), reglage(k), dt); continue; }
      if (age > SILENCE_S) {
        d.libre = true; this.volets[k] = 0; stepCar(a, piloter(c, autos, k, F1_CAR, dt, entrees[k - 1]), F1_CAR, dt);
      } else {
        const f = det.exp(-dt / LISSE_S); d.ex *= f; d.ey *= f; d.eh *= f;
        prolonge(d.v, d.a, age, OU);
        a.x = OU.x + d.ex; a.y = OU.y + d.ey; a.h = OU.h + d.eh; a.vx = OU.vx; a.vy = OU.vy; a.vf = det.hypot(OU.vx, OU.vy); a.steer = d.v.steer; a.hit = 0;
      }
    }
  }
  private sortirPiste(a: CarState, d: Distante): void { d.hors = true; a.x = DEHORS; a.y = DEHORS; a.vx = a.vy = a.vf = a.steer = a.hit = 0; }

  /** Après les déplacements : la progression des distantes (`stepCourse` ne compte que les miennes). */
  private progresser(c: Course, autos: readonly CarState[]): void {
    for (let k = 1; k < SIEGES; k++) {
      const p = c.pilotes[k], d = this.d[k]; if (!p.distant || d.hors) continue;
      const base = d.libre || d.v.t <= 0 ? p.couru : d.v.couru + det.hypot(d.v.vx, d.v.vy) * this.age(d);
      p.s = projeter(autos[k].x, autos[k].y, p.s, PR).s;
      // le même point de la boucle, au tour près de ce que dit son téléphone
      const r = p.s - DEPART_S; p.couru = r + Math.round((base - r) / LONGUEUR) * LONGUEUR;
      if (p.fini === Infinity) p.tour = Math.max(0, Math.min(TOURS - 1, Math.floor(p.couru / LONGUEUR)));
    }
  }

  /** Les chocs : entre mes voitures comme en solo ; avec une distante, chacun subit sa moitié chez lui, et je dis à l'autre ce qu'il reçoit. */
  private chocs(c: Course, autos: CarState[]): void {
    for (const r of this.recus) {
      const k = this.rangLocal(r.s), j = this.rangLocal(r.d); if (!this.mienne(k) || c.ph === 'feux' || c.t - this.dernierChoc[k * SIEGES + j] < CHOC_S) continue;
      this.dernierChoc[k * SIEGES + j] = c.t;
      const a = autos[k]; a.vx += r.x; a.vy += r.y; a.hit = Math.max(a.hit, det.hypot(r.x, r.y));
    }
    this.recus.length = 0; if (c.ph === 'feux') return;
    for (let a = 0; a < SIEGES; a++) for (let b = a + 1; b < SIEGES; b++) {
      const ma = this.mienne(a), mb = this.mienne(b);
      if (!ma && !mb) continue;
      if (ma && mb) { collideCars(autos[a], autos[b], F1_CAR); continue; }
      const i = ma ? a : b, j = ma ? b : a, o = autos[j], x = o.x, y = o.y, vx = o.vx, vy = o.vy;
      if (this.d[j].hors) continue;
      collideCars(autos[i], o, F1_CAR);
      // l'autre montre le choc un instant, puis reprend la place que dit son téléphone
      const d = this.d[j]; d.ex += o.x - x; d.ey += o.y - y;
      const jx = o.vx - vx, jy = o.vy - vy;
      if (det.hypot(jx, jy) > 0.5 && c.t - this.dernierChoc[i * SIEGES + j] > CHOC_S) {
        this.dit('choc', { s: this.placeDe(j), d: this.placeDe(i), x: +jx.toFixed(2), y: +jy.toFixed(2) });
        this.dernierChoc[i * SIEGES + j] = c.t;
      }
    }
  }

  private voir(c: Course, k: number, a: CarState, w: number, volet: number): Vue {
    return { t: Math.max(0, c.t), x: a.x, y: a.y, h: a.h, vx: a.vx, vy: a.vy, w, steer: a.steer, couru: c.pilotes[k].couru, volet };
  }
  /** En fin de pas : mes voitures partent, 15 fois par seconde ; mes arrivées aussi, jusqu'à ce que le serveur les ait. */
  private envoyer(c: Course, autos: readonly CarState[], volet: (k: number) => boolean, dt: number): void {
    const e = this.etat!, t = this.temps(), envoi = ++this.passes % ENVOI === 0;
    if (t !== null && t > -1 && envoi && !this.coupe && !this.seul) {
      const v: number[][] = [];
      for (let k = 0; k < SIEGES; k++) if (this.mienne(k) && (k === 0 || c.ph !== 'feux')) {
        const a = autos[k], w = tourne(a.h - this.capAvant[k]) / (ENVOI * dt), vue = this.voir(c, k, a, Math.abs(w) < 4 ? w : 0, volet(k) ? 1 : 0);
        // retenue sur la grille (lieux encore en route), ma voiture est quand même là, maintenant ; les concurrents, un autre les prendra
        if (c.ph === 'feux') vue.t = Math.max(0, t);
        v.push(code(this.placeDe(k), vue)); this.capAvant[k] = a.h;
      }
      this.dit('v', { v });
    }
    if (t !== null && t - this.finDite > 1) for (let k = 0; k < SIEGES; k++) {
      const p = c.pilotes[k], s = this.placeDe(k);
      if (this.mienne(k) && p.fini !== Infinity && !e.l[s][3]) { this.finDite = t; this.dit('fin', { s, f: +p.fini.toFixed(3) }); }
    }
    const moi = c.pilotes[0];
    // clôture : celle du serveur ; sans lui, chacun a sa fin, bornée
    if (e.cl || (moi.fini !== Infinity && c.t - moi.fini > (this.seul ? 20 : SANS_CLOTURE_S))) c.ph = 'fini';
  }
}
const OU = { x: 0, y: 0, h: 0, vx: 0, vy: 0 };
