// T147 — finitions de l'escalade (B246, B250), mesurées sur les os du rendu entier (banc-pose.ts : registre des couches, clip de
// course dessous), sans navigateur. La règle (shared/escalade.ts) joue de vrais obstacles de la carte ; chaque pas est posé deux
// fois (écrans 120 Hz), l'horloge décalée de ±2 ms. Les bornes viennent de la même scène : la course d'avant le geste pour les
// sauts d'image, le corps debout sur le sol nu pour les hauteurs de pied. `T147_MESURE=1` écrit les chiffres sans juger.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { B, NB } from '../src/personnages/squelette';
import { APPUI, AUCUN, DESCENDRE, elanGrimpe, GRIMPER, libreAuSol, makeGrimpe, PROFILS, PROP_TOP, PUSH_S, PUSH_VOITURE, stepEscalade, tole, vueGrimpe, type Entour, type Grimpe } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { CUBE, CUBE_DEMI, CUBE_H, poserCube } from '../../shared/cube';
import { ACT_CROSS } from '../src/personnages/gestes';
import type { Pose } from '../src/personnages/couche';
import rendu from '../src/jeu/rendu.ts?raw';
import { makeWalker, stepWalker, DEFAULT_WALKER, WALKER_R } from '../../shared/walker';
import { BALUSTRADES, halfX, halfY, makeProps, PARKED, PARKED_OFF, pushFromProps, STATICS, STONE_BLOCKS } from '../../shared/world';
import { STAGE } from '../../shared/concert';

const DT = 1 / 60, CAP = NB * 3;
const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T147_MESURE;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const props = makeProps();
const borne = props.find(q => q.kind === 2 && libreAuSol(q.x - 4, q.y, vide({ props })) && libreAuSol(q.x + 2, q.y, vide({ props })))!;
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 4, b.y, vide()) && libreAuSol(b.x + 2, b.y, vide()))!;
// Dessus dessinés au-dessus de leur sol, relevés au rayon sur les maillages (sonde du 23 déc., PROGRESS T147) : lisse haute de la
// clôture Heras 2,152 à 2,165 m ; plateau de la scène 1,20 m (STAGE.z) ; bloc de pierre 0,60 m ; tête de borne 0,905 m
const HERAS_DESSUS = 2.16, SCENE_DESSUS = STAGE.z;

// [mx, my, secondes, lâcher le manche après le premier geste]
type Temps = [number, number, number, boolean?];
interface Cas { x: number; y: number; h: number; e: Entour; temps: Temps[] }
interface Image {
  mv: number; t: number;
  /** l'élan demandé à la pose (elanGrimpe) */
  el: number;
  /** secondes depuis le début du premier geste (négatif avant), depuis la fin du dernier geste vu (−1 : aucun fini) */
  ts: number; fin: number; alt: number; x: number; y: number; v: number;
  main: number[][]; cheville: number[][]; pointe: number[][]; bassin: number[]; tete: number[];
  /** plus grand déplacement d'une main, d'un pied, depuis l'image d'avant, par rapport au bassin (m) */
  sm: number; sp: number;
  /** buste : angle du bassin au cou avec la verticale (rad) ; écart des chevilles en travers du corps (m) */
  buste: number; ecart: number;
}

/** Le corps `i` joue le cas par la règle, posé deux fois par pas comme jeu/rendu.ts le fait (hauteur d'un dessus en `floor`). */
function jouer({ P, J }: Banc, i: number, pf: number, cas: Cas, avec = true): Image[] {
  P.hide(i); P.look(i, pf, 0x808080);
  const g = makeGrimpe(), p = makeBody(makeWalker(cas.x, cas.y, cas.h)), vue = makeGrimpe(), out: Image[] = [];
  const pt = { dz: 0, gx: 0, gy: 0 };
  let t = 3000 + pf, f = 0, t0 = NaN, tf = NaN, prec: number[][] | null = null;
  for (const [mx, my, s, lache] of cas.temps) {
    let fini = false;
    for (let k = 0; k < Math.round(s / DT); k++) {
      const x0 = p.st.x, y0 = p.st.y, avant = g.mv, pousse = lache && fini ? 0 : 1;
      if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
      if (!stepEscalade(g, p, mx * pousse, my * pousse, DEFAULT_WALKER, cas.e, false, DT)) { stepWalker(p.st, mx * pousse, my * pousse, DEFAULT_WALKER, cas.e.cars, DT); pushFromProps(cas.e.props as never, p.st, WALKER_R); }
      if (avant !== AUCUN && g.mv === AUCUN) { fini = true; tf = t; }
      if (avant === AUCUN && g.mv !== AUCUN && Number.isNaN(t0)) t0 = t;
      for (const al of [0.5, 1]) {
        t += DT / 2 + (f++ % 3 - 1) * 0.002;
        const perche = g.mv === AUCUN ? p.fly.alt : 0, lift = p.z + p.fly.alt - perche, X = x0 + (p.st.x - x0) * al, Y = y0 + (p.st.y - y0) * al;
        P.probe(i); P.pose(i, { x: X, y: Y, h: p.st.h, phase: 0, speed: Math.hypot(p.st.vx, p.st.vy), sobre: true, lift, floor: perche, grimpe: avec && g.mv !== AUCUN ? vueGrimpe(vue, g, (1 - al) * DT) : undefined,
          // comme penteDe et elanDe de jeu/escalade.ts
          pente: avec && perche > 0 && tole(X, Y, perche, cas.e, pt) ? pt : undefined, elan: avec ? elanGrimpe(g) : 0 }, t);
        const [ex, ey] = P.gabarit(i)!.ech, ch = Math.cos(J[CAP]), sh = Math.sin(J[CAP]);
        const monde = (b: number) => [X + (J[b * 3] * ch + J[b * 3 + 2] * sh) * ex, Y + (J[b * 3] * sh - J[b * 3 + 2] * ch) * ex, J[b * 3 + 1] * ey + lift + perche];
        const rel = [B.hand_l, B.hand_r, B.foot_l, B.foot_r].map(b => { const m = monde(b), o = monde(B.pelvis); return [m[0] - o[0], m[1] - o[1], m[2] - o[2]]; });
        const d = (q: number) => prec ? Math.hypot(rel[q][0] - prec[q][0], rel[q][1] - prec[q][1], rel[q][2] - prec[q][2]) : 0;
        const bassin = monde(B.pelvis), cou = monde(B.neck_01), cg = monde(B.foot_l), cd = monde(B.foot_r);
        out.push({ mv: g.mv, t: g.t, el: elanGrimpe(g), v: Math.hypot(p.st.vx, p.st.vy), ts: t, fin: Number.isNaN(tf) ? -1 : t - tf, alt: p.fly.alt, x: X, y: Y, main: [monde(B.hand_l), monde(B.hand_r)], cheville: [cg, cd], pointe: [monde(B.ball_l), monde(B.ball_r)], bassin, tete: monde(B.head),
          sm: Math.max(d(0), d(1)), sp: Math.max(d(2), d(3)), buste: Math.acos(Math.min(1, (cou[2] - bassin[2]) / Math.hypot(cou[0] - bassin[0], cou[1] - bassin[1], cou[2] - bassin[2]))),
          ecart: Math.abs((cg[0] - cd[0]) * -sh + (cg[1] - cd[1]) * ch) });
        prec = rel;
      }
    }
  }
  for (const m of out) m.ts -= t0;
  P.hide(i); return out;
}
const max = (im: Image[], f: (m: Image) => number) => im.reduce((a, m) => Math.max(a, f(m)), 0);
const cm = (x: number) => (x * 100).toFixed(1);

const COURSE: Record<string, Cas> = {
  'appui en courant': { x: bal.x - 4, y: bal.y, h: 0, e: vide(), temps: [[1, 0, 1.9]] },
  'saute-mouton en courant': { x: borne.x - 4, y: borne.y, h: 0, e: vide({ props }), temps: [[1, 0, 1.6]] },
  'saute-mouton au pas': { x: borne.x - 0.8, y: borne.y, h: 0, e: vide({ props }), temps: [[0.65, 0, 1.4]] },
};

describe('T147 — B250 : le début et la fin des gestes pris en courant, image par image à 120 Hz', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(1); });
  it('ni main ni pied ne saute au début d\'un appui ou d\'un saute-mouton pris en courant, ni à leur fin', () => {
    for (const nom of ['appui en courant', 'saute-mouton en courant']) for (const pf of [0, 2, 7]) {
      const im = jouer(b, 0, pf, COURSE[nom]), sm = nom !== 'appui en courant';
      expect(im.some(m => m.mv === APPUI), `${nom} : le geste a lieu`).toBe(true);
      // la course d'avant le compte de la poussée (0,2 s), même corps, même passage : ce que le clip seul déplace par image
      const course = im.filter(m => m.ts > -0.6 && m.ts < -0.25), cm0 = max(course, m => m.sm), cp0 = max(course, m => m.sp);
      // début : l'élan (les mains viennent devant pendant le compte) et les premières images du geste ; suite : le reste, fin comprise
      const debut = im.filter(m => m.ts >= -0.25 && m.ts < 0.16), geste = im.filter(m => m.ts >= 0.16 && (m.mv !== AUCUN || m.fin < 0.5));
      // ce que la règle fait avancer le corps par image pendant le geste : une main posée recule d'autant par rapport au bassin
      const va = Math.max(...im.map((m, k) => k > 0 && m.mv === APPUI && im[k - 1].mv === APPUI ? Math.hypot(m.x - im[k - 1].x, m.y - im[k - 1].y) : 0));
      const r = { cm0, cp0, dm: max(debut, m => m.sm), dp: max(debut, m => m.sp), gm: max(geste, m => m.sm), gp: max(geste, m => m.sp) };
      if (MESURE) { console.log(nom, pf, 'course mains', cm(r.cm0), 'pieds', cm(r.cp0), 'corps', cm(va), '| début mains', cm(r.dm), 'pieds', cm(r.dp), '| suite mains', cm(r.gm), 'pieds', cm(r.gp)); continue; }
      // Bornes en parts de mesures de la même scène, placées entre l'avant (main e58c2ff8) et l'après (PROGRESS T147).
      // Main au début, en parts de l'avancée du corps : appui 2,5 à 5,1 avant, 1,4 après ; saute-mouton 2,5 à 3,1 avant, 1,7 à 2,1 après.
      expect(r.dm, `${nom}, profil ${pf} : main au début (corps ${cm(va)} cm)`).toBeLessThan((sm ? 2.3 : 1.9) * va);
      // Pied au début : appui 2,9 à 3,7 avant, 2,4 à 2,7 après ; saute-mouton 2,3 à 3,4 avant, 1,7 à 2,2 après.
      expect(r.dp, `${nom}, profil ${pf} : pied au début (corps ${cm(va)} cm)`).toBeLessThan((sm ? 2.25 : 2.8) * va);
      // La suite, lâcher et retour au clip compris : main 2,5 à 3,9 fois l'avancée du corps avant, 1,0 à 1,2 après ; pied inchangé (garde).
      expect(r.gm, `${nom}, profil ${pf} : main pendant et après (corps ${cm(va)} cm)`).toBeLessThan(1.5 * va);
      expect(r.gp, `${nom}, profil ${pf} : pied pendant et après (corps ${cm(va)} cm)`).toBeLessThan(2.8 * va);
    }
  });
  it('élan interrompu : on court droit sur la balustrade puis on tourne avant le geste, les mains reviennent sans saut', () => {
    for (const pf of [0, 2, 7]) {
      const droit = jouer(b, 0, pf, COURSE['appui en courant']), n0 = droit.findIndex(m => m.mv === APPUI) / 2;
      // le manche tourne 4 pas avant le début du geste : le compte de la poussée a commencé (les mains viennent), le geste n'a pas lieu
      const cas = { ...COURSE['appui en courant'], temps: [[1, 0, (n0 - 4) * DT], [0, 1, 0.7]] as Temps[] }, im = jouer(b, 0, pf, cas), sans = jouer(b, 0, pf, cas, false);
      const k0 = Math.round(n0 - 16) * 2, sm = Math.max(...im.slice(k0).map(m => m.sm)), ecart = Math.max(...im.slice(k0).map((m, k) => Math.hypot(m.main[0][0] - sans[k0 + k].main[0][0], m.main[0][1] - sans[k0 + k].main[0][1], m.main[0][2] - sans[k0 + k].main[0][2])));
      if (MESURE) { console.log('élan interrompu', pf, 'main par image', cm(sm), 'écart max à la course sans élan', cm(ecart)); continue; }
      expect(im.every(m => m.mv === AUCUN), 'pas de geste').toBe(true);
      // les mains sont bien venues devant (sans la demande d'élan, écart nul ; T246 : 7,6 cm au moins, le compte tombe à un autre moment de la foulée), et aucune image ne les déplace de plus que le geste lui-même
      expect(ecart, `profil ${pf} : les mains viennent devant`).toBeGreaterThan(0.06);
      expect(sm, `profil ${pf} : main par image`).toBeLessThan(0.065);
    }
  });
  it('saute-mouton souple : jambes moins écartées, buste moins couché, bras qui ne retombent pas d\'un coup, deux bornes de suite comprises', () => {
    for (const nom of ['saute-mouton en courant', 'saute-mouton au pas']) for (const pf of [0, 2, 7]) {
      const im = jouer(b, 0, pf, COURSE[nom]), g = im.filter(m => m.mv === APPUI);
      const HAUT = PROP_TOP[borne.kind], tenu = g.filter(m => m.main.every(q => Math.hypot(q[0] - borne.x, q[1] - borne.y) < 0.08 && Math.abs(q[2] - HAUT - 0.045) < 0.015));
      const dernier = tenu[tenu.length - 1], couche = max(g, m => m.buste);
      // après le lâcher : les mains par rapport au bassin, image par image, jusqu'à 0,4 s après la fin
      const apres = im.filter(m => m.ts > dernier.ts && (m.mv !== AUCUN || m.fin < 0.4));
      const r = { ecart: max(g, m => m.ecart), couche, lacher: dernier.buste, tenu: tenu.length, bras: max(apres, m => m.sm) };
      if (MESURE && pf === 0) console.log(nom, 'mains (mm) dès 0,25 s', im.filter(m => m.ts > 0.25 && (m.mv !== AUCUN || m.fin < 0.4)).map(m => `${Math.round(m.sm * 1000)}${m.mv === AUCUN ? 'f' : ''}`).join(' '));
      if (MESURE) { console.log(nom, pf, 'écart chevilles', cm(r.ecart), 'buste max', r.couche.toFixed(2), 'au lâcher', r.lacher.toFixed(2), 'images tenues', r.tenu, 'main après lâcher', cm(r.bras)); continue; }
      expect(r.tenu, `${nom}, profil ${pf} : images mains posées`).toBeGreaterThanOrEqual(8);
      // les chevilles passent de part et d'autre du poteau sans grand écart (0,90 m avant T147, 0,68 après)
      expect(r.ecart, `${nom}, profil ${pf} : écart des chevilles`).toBeLessThan(0.75);
      expect(r.ecart).toBeGreaterThan(0.5);
      // buste moins couché (bras plus tendus, bassin plus bas) : 1,12 à 1,19 rad avant en courant, 0,95 à 1,04 après
      expect(r.couche, `${nom}, profil ${pf} : buste le plus couché`).toBeLessThan(1.08);
      // après le lâcher les mains traînent au lieu de revenir au clip : 4,8 à 12,4 cm par image avant, 3,3 à 3,5 après
      expect(r.bras, `${nom}, profil ${pf} : main après le lâcher`).toBeLessThan(0.045);
    }
  });
});

// Hauteur d'un os au-dessus du sol quand le corps est debout sur le sol nu : la référence d'un pied « posé »
function debout(b: Banc, pf: number) {
  const im = jouer(b, 0, pf, { x: 20, y: 40, h: 0, e: vide(), temps: [[0, 0, 0.6]] }).slice(-20);
  return { cheville: Math.min(...im.flatMap(m => m.cheville.map(c => c[2]))), pointe: Math.min(...im.flatMap(m => m.pointe.map(c => c[2]))) };
}
// Tôle dessinée du capot, par modèle : hauteur au-dessus du sol de la voiture à u = U0 et pente le long de la caisse. Plan ajusté
// aux rayons verticaux de la sonde du 23 déc. sur les maillages (tous les 0,1 m, écart au plan 1 cm au plus : citadine de u 1,0 à
// 1,7, crossover de 1,3 à 2,1) ; ce n'est pas la table de la règle, que ce test vérifie contre lui.
const TOLE: [number, number, number][] = [[1.6, 1.075, -0.085], [1.35, 0.905, -0.15]];
const solVoiture = (v: { x: number; y: number; h: number; model: number }, x: number, y: number) => { const [u0, z0, p] = TOLE[v.model]; return z0 + p * ((x - v.x) * Math.cos(v.h) + (y - v.y) * Math.sin(v.h) - u0); };
const degagee = (m: number) => PARKED.findIndex(v => v.model === m && [1, -1].every(k => [0, 1.5, -1.5].every(u => libreAuSol(v.x + Math.cos(v.h) * u - Math.sin(v.h) * 2.4 * k, v.y + Math.sin(v.h) * u + Math.cos(v.h) * 2.4 * k, vide()))));
const cit = degagee(1), cro = degagee(0);

describe('T147 — B246 : mains et pieds contre les vraies surfaces', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(1); });
  it('clôture Heras : les deux mains tiennent le dessus dessiné', () => {
    for (const pf of [0, 2, 7]) {
      const im = jouer(b, 0, pf, { x: 102.8, y: 90, h: 0, e: vide(), temps: [[1, 0, 2.4]] }).filter(m => m.mv === GRIMPER && m.t > 0.28 && m.t < 0.56);
      const z = im.flatMap(m => m.main.map(q => q[2] - HERAS_DESSUS)), lo = Math.min(...z), hi = Math.max(...z);
      if (MESURE) { console.log('heras', pf, 'mains au-dessus du dessus', cm(lo), cm(hi), 'x', im[0].main[0][0].toFixed(3)); continue; }
      expect(lo, `profil ${pf}`).toBeGreaterThan(0.02); expect(hi, `profil ${pf}`).toBeLessThan(0.07);
    }
  });
  it('scène : à la fin de la montée et debout dessus, chevilles et pointes à leur hauteur de pied posé', () => {
    for (const pf of [0, 2, 7]) {
      const ref = debout(b, pf), im = jouer(b, 0, pf, { x: STAGE.x - STAGE.hw - 2, y: STAGE.y, h: 0, e: vide(), temps: [[1, 0, 2.6, true], [0, 0, 0.8]] });
      const fin = im.filter(m => (m.mv !== AUCUN && m.t > 0.9 || m.mv === AUCUN && m.fin >= 0) && m.alt > 1);
      const ch = fin.flatMap(m => m.cheville.map(c => c[2] - SCENE_DESSUS - ref.cheville)), po = fin.flatMap(m => m.pointe.map(c => c[2] - SCENE_DESSUS - ref.pointe));
      if (MESURE) { console.log('scène', pf, 'chevilles', cm(Math.min(...ch)), cm(Math.max(...ch)), 'pointes', cm(Math.min(...po)), cm(Math.max(...po)), 'images', fin.length); continue; }
      expect(fin.length).toBeGreaterThan(40);
      expect(Math.min(...po), `profil ${pf} : pointe sous le plateau`).toBeGreaterThan(-0.02);
      expect(Math.min(...ch), `profil ${pf} : cheville sous le plateau`).toBeGreaterThan(-0.02);
    }
  });
  it('voitures : debout sur le capot en pente, au milieu puis au bout de la place, chaque pied suit la tôle', () => {
    for (const [k, nom] of [[cit, 'citadine'], [cro, 'crossover']] as const) for (const pf of [0, 7]) {
      const v = PARKED[k], c = Math.cos(v.h), s = Math.sin(v.h), ref = debout(b, pf), u = PARKED_OFF;
      const cote = libreAuSol(v.x + c * u - s * 2.4, v.y + s * u + c * 2.4, vide()) ? 1 : -1;
      // du côté, droit sur le milieu du capot ; puis le long du capot vers l'avant jusqu'au bout de la place
      const im = jouer(b, 0, pf, { x: v.x + c * u - s * 2.4 * cote, y: v.y + s * u + c * 2.4 * cote, h: 0, e: vide(), temps: [[s * cote, -c * cote, 2.6, true], [0, 0, 1.8], [c * 0.4, s * 0.4, 0.9], [0, 0, 1.8]] });
      const la = im.filter((m, k) => m.mv === AUCUN && m.fin > 0.45 && m.alt > 0.5 && im.slice(Math.max(0, k - 120), k + 1).every(q => q.v < 0.02));
      const ecarts = la.flatMap(m => [...m.cheville.map(q => q[2] - ref.cheville - solVoiture(v, q[0], q[1])), ...m.pointe.map(q => q[2] - ref.pointe - solVoiture(v, q[0], q[1]))]);
      if (MESURE) console.log(nom, 'chevilles', cm(Math.min(...la.flatMap(m => m.cheville.map(q => q[2] - ref.cheville - solVoiture(v, q[0], q[1]))))), cm(Math.max(...la.flatMap(m => m.cheville.map(q => q[2] - ref.cheville - solVoiture(v, q[0], q[1]))))), 'ref', cm(ref.cheville), cm(ref.pointe));
      const us = la.map(m => (m.x - v.x) * c + (m.y - v.y) * s);
      if (MESURE && !la.length) console.log(nom, 'pas monté : fin', im[im.length - 1].alt, ((im[im.length - 1].x - v.x) * c + (im[im.length - 1].y - v.y) * s).toFixed(2), (-(im[im.length - 1].x - v.x) * s + (im[im.length - 1].y - v.y) * c).toFixed(2), 'départ', ((im[0].x - v.x) * c + (im[0].y - v.y) * s).toFixed(2), (-(im[0].x - v.x) * s + (im[0].y - v.y) * c).toFixed(2), 'max alt', Math.max(...im.map(m => m.alt)));
      if (MESURE) { console.log(nom, pf, 'images', la.length, 'u', Math.min(...us).toFixed(2), Math.max(...us).toFixed(2), 'pied − tôle', cm(Math.min(...ecarts)), cm(Math.max(...ecarts))); continue; }
      expect(la.length, `${nom} : debout sur le capot`).toBeGreaterThan(60);
      expect(Math.max(...us) - Math.min(...us), `${nom} : on marche le long du capot`).toBeGreaterThan(0.25);
      expect(Math.min(...ecarts), `${nom}, profil ${pf} : pied dans la tôle`).toBeGreaterThan(-0.025);
      expect(Math.max(...ecarts), `${nom}, profil ${pf} : pied au-dessus de la tôle`).toBeLessThan(0.025);
    }
  });
  it('le capot de la citadine se prend de face, de l\'arrière par le toit, et des deux côtés', () => {
    const v = PARKED[cit], c = Math.cos(v.h), s = Math.sin(v.h), [, , , a0, a1] = PROFILS[1][0], u = (a0 + a1) / 2, res: string[] = [];
    for (const [nom, du, dv] of [['face', 3.6, 0], ['côté gauche', 0, 2.4], ['côté droit', 0, -2.4]] as const) {
      const x = v.x + c * (u + du) - s * dv, y = v.y + s * (u + du) + c * dv;
      if (!libreAuSol(x, y, vide())) { res.push(`${nom} : départ pris`); continue; }
      const L = Math.hypot(du, dv), im = jouer(b, 0, 0, { x, y, h: 0, e: vide(), temps: [[-(c * du - s * dv) / L, -(s * du + c * dv) / L, 3.2, true]] });
      const fin = im[im.length - 1], uf = (fin.x - v.x) * c + (fin.y - v.y) * s;
      res.push(`${nom} : alt ${fin.alt.toFixed(2)} u ${uf.toFixed(2)}`);
      if (!MESURE) { expect(fin.alt, `${nom} : debout sur le capot`).toBeGreaterThan(0.8); expect(fin.alt).toBeLessThan(1.0); }
    }
    if (MESURE) console.log(res.join(' | '));
  });
  it('bloc de pierre : debout dessus, pieds posés', () => {
    for (const pf of [0, 7]) {
      const ref = debout(b, pf), im = jouer(b, 0, pf, { x: STONE_BLOCKS[0][0], y: STONE_BLOCKS[0][1] - 2, h: Math.PI / 2, e: vide(), temps: [[0, 1, 1.6, true], [0, 0, 0.8]] });
      const la = im.filter(m => m.mv === AUCUN && m.fin >= 0 && m.alt > 0.3), po = la.flatMap(m => m.pointe.map(q => q[2] - m.alt - ref.pointe)), ch = la.flatMap(m => m.cheville.map(q => q[2] - m.alt - ref.cheville));
      if (MESURE) { console.log('bloc', pf, 'images', la.length, 'chevilles', cm(Math.min(...ch)), cm(Math.max(...ch)), 'pointes', cm(Math.min(...po)), cm(Math.max(...po))); continue; }
      expect(la.length).toBeGreaterThan(40);
      expect(Math.min(...po, ...ch), `profil ${pf}`).toBeGreaterThan(-0.02);
    }
  });
  it('saut en bas depuis la scène : l\'élan vient au bord, les bras s\'écartent pendant la chute', () => {
    for (const pf of [0, 7]) {
      const cas: Cas = { x: STAGE.x - STAGE.hw - 2, y: STAGE.y, h: 0, e: vide(), temps: [[1, 0, 2.6, true], [-1, 0, 1.8]] };
      const im = jouer(b, 0, pf, cas), sans = jouer(b, 0, pf, cas, false);
      // le saut part vers −x : l'écart des mains au bassin en travers du corps est le long de y ; même règle, mêmes images dans
      // les deux passages, seul le second ne demande pas la pose (bras du clip, comme la couche d'avant T147)
      const lat = (m: Image) => (Math.abs(m.main[0][1] - m.bassin[1]) + Math.abs(m.main[1][1] - m.bassin[1])) / 2;
      const chute = im.map((m, k) => k).filter(k => im[k].mv === DESCENDRE && im[k].t > 0.4 && im[k].t < 0.95);
      const moy = (v: Image[]) => chute.reduce((a, k) => a + lat(v[k]), 0) / chute.length;
      const depart = im.findIndex(m => m.mv === DESCENDRE);
      if (MESURE) { console.log('saut, profil', pf, 'images', chute.length, 'mains en travers', cm(moy(im)), 'sans la pose', cm(moy(sans)), 'élan avant', im[depart - 1]?.el.toFixed(2)); continue; }
      expect(chute.length).toBeGreaterThan(8);
      expect(moy(im), `profil ${pf} : bras écartés pendant la chute`).toBeGreaterThan(moy(sans) + 0.1);
      expect(im[depart - 1].el, `profil ${pf} : élan avant le saut`).toBeGreaterThan(0.8);
    }
  });
  // Toits dessinés au-dessus du sol de la voiture, rayons de la sonde du 23 déc. (PROGRESS T147) : crossover 1,58 à 1,62 m,
  // citadine 1,43 à 1,47 m ; la règle les tient plats (1,59 et 1,44)
  const TOIT = [[1.58, 1.62], [1.43, 1.47]];
  it('voitures : debout au milieu du toit, chevilles et pointes à la hauteur du toit dessiné', () => {
    for (const [k, nom] of [[cit, 'citadine'], [cro, 'crossover']] as const) for (const pf of [0, 7]) {
      const v = PARKED[k], c = Math.cos(v.h), s = Math.sin(v.h), ref = debout(b, pf), [, , , a0, a1] = PROFILS[v.model][1], u = (a0 + a1) / 2;
      const cote = libreAuSol(v.x + c * u - s * 2.4, v.y + s * u + c * 2.4, vide()) ? 1 : -1;
      const im = jouer(b, 0, pf, { x: v.x + c * u - s * 2.4 * cote, y: v.y + s * u + c * 2.4 * cote, h: 0, e: vide(), temps: [[s * cote, -c * cote, 3.2, true], [0, 0, 1.8]] });
      const la = im.filter(m => m.mv === AUCUN && m.fin > 0.8 && m.alt > 1.2);
      const ecarts = la.flatMap(m => [...m.cheville.map(q => q[2] - ref.cheville), ...m.pointe.map(q => q[2] - ref.pointe)]);
      if (MESURE) { console.log('toit', nom, pf, 'images', la.length, 'pieds', Math.min(...ecarts).toFixed(3), Math.max(...ecarts).toFixed(3)); continue; }
      expect(la.length, `${nom} : debout sur le toit`).toBeGreaterThan(60);
      expect(Math.min(...ecarts), `${nom}, profil ${pf} : pied dans le toit`).toBeGreaterThan(TOIT[v.model][0] - 0.025);
      expect(Math.max(...ecarts), `${nom}, profil ${pf} : pied au-dessus du toit`).toBeLessThan(TOIT[v.model][1] + 0.025);
    }
  });
});

// --- Deuxième passe (revue du 23 déc.) : l'élan ne se montre que si le geste part, il ne bat jamais, il laisse les bras pris ---
/** Manche tenu jusqu'au geste : à chaque pas l'élan montré et ce que montrait la première passe (le compte tel quel) ; `refus` :
 *  les comptes retombés à zéro sans geste. */
function tenir(p: Ped, g: Grimpe, e: Entour, mx: number, my: number, s: number) {
  const elans: number[] = [], anciens: number[] = []; let refus = 0;
  for (let k = 0; k < Math.round(s / DT); k++) {
    const avant = g.pousse;
    if (p.lock > 0) p.lock = Math.max(0, p.lock - DT);
    if (!stepEscalade(g, p, mx, my, DEFAULT_WALKER, e, false, DT)) { stepWalker(p.st, mx, my, DEFAULT_WALKER, e.cars, DT); pushFromProps(e.props as never, p.st, WALKER_R); }
    if (g.mv !== AUCUN) break;
    if (avant > 0 && g.pousse === 0) refus++;
    elans.push(elanGrimpe(g)); anciens.push(Math.min(1, g.pousse / PUSH_S));
  }
  return { elans, anciens, refus, mv: g.mv };
}
/** Battements : le nombre de fois où la suite retombe à zéro après avoir dépassé la moitié, sans que le geste soit parti. */
const battements = (v: number[]) => { let n = 0, haut = false; for (const x of v) { if (x > 0.5) haut = true; else if (x === 0 && haut) { n++; haut = false; } } return n; };
const croit = (v: number[]) => v.every((x, k) => k === 0 || x >= v[k - 1] - 1e-9);

describe('T147, deuxième passe — l\'élan ne se montre que quand le geste part', () => {
  it('au bord du sommet du cube, manche tenu vers le vide : aucun élan, alors que le compte repart sans cesse ; poussée neuve : élan puis saut', () => {
    poserCube(true);
    try {
      const p = makeBody(makeWalker(CUBE.x + 0.6, CUBE.y - CUBE_DEMI - 1.5, Math.PI / 2)), g = makeGrimpe(), e = vide();
      // l'escalier sud, puis le dessus jusqu'au bord nord, le manche tenu tout du long
      for (let k = 0; k < 14 / DT; k++) { if (p.lock > 0) p.lock = Math.max(0, p.lock - DT); if (!stepEscalade(g, p, 0, 1, DEFAULT_WALKER, e, false, DT)) stepWalker(p.st, 0, 1, DEFAULT_WALKER, [], DT); }
      expect(p.fly.alt).toBeCloseTo(CUBE_H, 6);
      const r = tenir(p, g, e, 0, 1, 4);
      if (MESURE) console.log('cube, bord nord : refus', r.refus, 'battements du compte', battements(r.anciens), 'élan max', Math.max(...r.elans));
      expect(r.mv).toBe(AUCUN);
      // la scène contient bien le défaut : le compte, montré tel quel, battait
      expect(r.refus).toBeGreaterThanOrEqual(3);
      expect(battements(r.anciens)).toBeGreaterThanOrEqual(3);
      expect(Math.max(...r.elans)).toBe(0);
      // manche relâché puis poussé au bord : l'élan monte sans retomber, puis le saut
      stepEscalade(g, p, 0, 0, DEFAULT_WALKER, e, false, DT);
      const n = tenir(p, g, e, 0, 1, 1);
      expect(n.mv).toBe(DESCENDRE);
      expect(n.elans[n.elans.length - 1]).toBeGreaterThan(0.8);
      expect(croit(n.elans)).toBe(true);
    } finally { poserCube(false); }
  });
  it('les deux voitures poussées de côté tout du long, droit et en biais : presque rien là où c\'est refusé (portière), jamais deux élans de suite, les montées annoncées sur la fin du compte', () => {
    let pousses = 0, gestes = 0, annonces = 0, fauxDeparts = 0, portieres = 0, entrevus = 0, tot = 0;
    for (const k of [cit, cro]) for (const ct of [1, -1]) for (const an of [0, 0.4, -0.4]) for (let u = -2.2; u <= 2.21; u += 0.1) {
      const v = PARKED[k], c = Math.cos(v.h), s = Math.sin(v.h), x = v.x + c * u - s * 2 * ct, y = v.y + s * u + c * 2 * ct;
      if (!libreAuSol(x, y, vide())) continue;
      const mx = s * ct, my = -c * ct, r = tenir(makeBody(makeWalker(x, y, 0)), makeGrimpe(), vide(), mx * Math.cos(an) - my * Math.sin(an), mx * Math.sin(an) + my * Math.cos(an), 4.5);
      const n = battements(r.elans), vu = r.elans.filter(e => e > 0).length, montees = r.elans.filter((e, q) => e > 0 && !(r.elans[q - 1] > 0)).length;
      pousses++; fauxDeparts += n;
      expect(n, `modèle ${v.model}, côté ${ct}, biais ${an}, u ${u.toFixed(1)} : deux élans de suite`).toBeLessThanOrEqual(1);
      // refusé cinq fois de suite en 4,5 s : la portière et le pare-brise pris en biais, là où le compte, montré tel quel, battait
      if (r.refus >= 5) { portieres++; expect(battements(r.anciens)).toBeGreaterThanOrEqual(5); if (vu) entrevus++; expect(montees, `modèle ${v.model}, côté ${ct}, biais ${an}, u ${u.toFixed(1)} : élans entrevus`).toBeLessThanOrEqual(1); expect(Math.max(...r.elans)).toBeLessThan(0.5); }
      if (r.mv !== AUCUN) {
        gestes++; if (r.elans[r.elans.length - 1] > 0.5) annonces++;
        // contre une voiture le compte dure 0,5 s : les mains ne viennent que sur la fin
        if (!n) { tot++; expect(r.anciens.length).toBeGreaterThanOrEqual(Math.round(PUSH_VOITURE / DT) - 2); expect(r.elans.slice(0, r.elans.length - Math.round(PUSH_VOITURE / DT)).every(e => e === 0) || r.refus > 0, 'aucun élan avant le dernier compte').toBe(true); }
      }
    }
    if (MESURE) console.log('côtés de voiture : poussées', pousses, 'refusées cinq fois', portieres, 'dont un élan entrevu (moins de la moitié, une fois)', entrevus, 'gestes', gestes, 'annoncés', annonces, 'faux départs', fauxDeparts, 'montées jugées', tot);
    expect(portieres).toBeGreaterThan(10);
    expect(entrevus).toBeLessThanOrEqual(0.15 * portieres);
    expect(gestes).toBeGreaterThan(200);
    expect(annonces).toBeGreaterThan(0.9 * gestes);
    expect(fauxDeparts).toBeLessThan(0.05 * pousses);
  });
  it('tout le décor fixe, les voitures garées et le mobilier abordés de quatre côtés, manche tenu : jamais deux élans de suite, les gestes sont annoncés', () => {
    const e = vide({ props });
    const choses = [...STATICS.map(o => ({ x: o.x, y: o.y, a: o.kind === 'box' ? halfX(o) : o.r, b: o.kind === 'box' ? halfY(o) : o.r })), ...PARKED.map(v => ({ x: v.x, y: v.y, a: 2.3, b: 2.3 })), ...props.map(q => ({ x: q.x, y: q.y, a: 0.3, b: 0.3 }))];
    let abords = 0, refuses = 0, bat = 0, batAvant = 0, gestes = 0, annonces = 0;
    for (const o of choses) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = o.x + ux * (o.a + 1.6), y = o.y + uy * (o.b + 1.6);
      if (!libreAuSol(x, y, e)) continue;
      const r = tenir(makeBody(makeWalker(x, y, Math.atan2(-uy, -ux))), makeGrimpe(), e, -ux, -uy, 2.4);
      abords++; if (r.refus) refuses++;
      bat += battements(r.elans); batAvant += battements(r.anciens);
      expect(battements(r.elans), `(${x.toFixed(1)}, ${y.toFixed(1)}) vers (${-ux}, ${-uy}) : deux élans de suite`).toBeLessThanOrEqual(1);
      if (r.mv !== AUCUN) { gestes++; if (r.elans[r.elans.length - 1] > 0.5) annonces++; }
    }
    if (MESURE) console.log('abords', abords, 'avec refus', refuses, 'faux départs de l\'élan', bat, 'battements du compte', batAvant, 'gestes', gestes, 'annoncés', annonces);
    // la scène contient des refus, et le compte montré tel quel y battait des centaines de fois ; l'élan : un faux départ isolé
    // (la réponse change pendant l'approche) pour cinquante battements d'avant, au plus
    expect(refuses).toBeGreaterThan(20);
    expect(batAvant).toBeGreaterThan(100);
    expect(bat).toBeLessThan(batAvant / 50);
    expect(gestes).toBeGreaterThan(200);
    expect(annonces).toBeGreaterThan(0.97 * gestes);
  });
  it('jeu/rendu.ts demande l\'élan et la pente pour mon personnage et pour chaque promeneur', () => {
    for (const demande of ['q.elan = elanDe(maGrimpe)', 'q.elan = elanDe(g)', 'q.pente = penteDe(maGrimpe, meBody.fly, x, y)', 'q.pente = penteDe(g, p.fly, p.st.x, p.st.y)', 'const q = posee(SLOT_PED + i), g = grimpeurs.g[i];']) expect(rendu.split(demande).length - 1, demande).toBe(1);
  });
});

/** Debout sur place, posé à 120 Hz, l'horloge décalée de ±2 ms : pour chaque étape [secondes, demande(t)], les mains gauche et
 *  droite de chaque image, en mètres dans le repère du corps. */
function poser({ P, J }: Banc, i: number, pf: number, etapes: [number, (t: number) => Partial<Pose>][]): number[][][] {
  P.hide(i); P.look(i, pf, 0x808080);
  let t = 4000 + pf, f = 0; const out: number[][][] = [];
  for (const [s, q] of etapes) for (let k = 0; k < Math.round(s * 120); k++) {
    t += 1 / 120 + (f++ % 3 - 1) * 0.002;
    P.probe(i); P.pose(i, { x: 20, y: 40, h: 0, phase: 0, speed: 0, sobre: true, ...q(k / 120) }, t);
    const [ex, ey] = P.gabarit(i)!.ech;
    out.push([B.hand_l, B.hand_r].map(o => [J[o * 3] * ex, J[o * 3 + 1] * ey, J[o * 3 + 2] * ex]));
  }
  P.hide(i); return out;
}
const dist = (a: number[], c: number[]) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);

describe('T147, deuxième passe — un bras qui tient ou qui frappe garde sa pose', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(1); });
  it('batte sur l\'épaule, crêpe, téléphone : la main droite ne bouge pas, la gauche vient devant', () => {
    for (const pf of [0, 2, 7]) {
      const repos = poser(b, 0, pf, [[0.8, () => ({})]]), libre = poser(b, 0, pf, [[0.8, () => ({ elan: 1 })]]), fin = repos.length - 1;
      // sans rien en main, les deux mains viennent devant : c'est ce que les mains prises ne doivent pas faire
      const venue = Math.min(dist(libre[fin][0], repos[fin][0]), dist(libre[fin][1], repos[fin][1]));
      for (const [nom, tenue] of [['batte', { batte: true }], ['crêpe', { hold: true }], ['téléphone', { tel: true }]] as [string, Partial<Pose>][]) {
        const sans = poser(b, 0, pf, [[0.8, () => tenue]]), avec = poser(b, 0, pf, [[0.8, () => ({ ...tenue, elan: 1 })]]);
        const droite = Math.max(...avec.map((m, k) => dist(m[1], sans[k][1]))), gauche = dist(avec[fin][0], sans[fin][0]);
        if (MESURE) { console.log(nom, 'profil', pf, 'main droite', cm(droite), 'gauche', cm(gauche), 'venue sans rien', cm(venue)); continue; }
        expect(venue).toBeGreaterThan(0.12);
        expect(droite, `${nom}, profil ${pf} : la main qui tient`).toBeLessThan(0.002);
        expect(gauche, `${nom}, profil ${pf} : l'autre main vient`).toBeGreaterThan(0.6 * venue);
      }
    }
  });
  it('un coup de poing ou de batte lancé pendant l\'élan : les mains ont rejoint le coup avant le contact', () => {
    for (const pf of [0, 2, 7]) for (const [nom, pret, coup, quand] of [
      ['croisé', {}, (t: number) => ({ act: ACT_CROSS, actT: t }), 0.17],
      ['batte', { batte: true }, (t: number) => ({ batte: true, batteT: t, batteV: 0 }), 0.2],
    ] as [string, Partial<Pose>, (t: number) => Partial<Pose>, number][]) {
      const jeu = (el: number) => poser(b, 0, pf, [[0.5, () => ({ ...pret, elan: el })], [0.3, coup]]);
      const avec = jeu(1), sans = jeu(0), k0 = 60, k = k0 + Math.round(quand * 120);
      const debut = Math.max(dist(avec[k0 - 1][0], sans[k0 - 1][0]), dist(avec[k0 - 1][1], sans[k0 - 1][1]));
      const reste = Math.max(dist(avec[k][0], sans[k][0]), dist(avec[k][1], sans[k][1]));
      if (MESURE) { console.log(nom, 'profil', pf, 'écart au départ du coup', cm(debut), `à ${quand} s`, cm(reste)); continue; }
      expect(debut, `${nom} : l'élan était là`).toBeGreaterThan(0.12);
      expect(reste, `${nom}, profil ${pf} : à ${quand} s`).toBeLessThan(0.004);
    }
  });
});
