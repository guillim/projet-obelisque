import { describe, expect, it } from 'vitest';
import { calibImage, calibrage, descendre, garde, HAUT_S, ligneCalib, PARI_S, parier, placeARendre, PLACES_S, placesFoule, placesSeconde, remontee, remonter, seconde } from '../src/finesse';

// Joue des secondes ; cadence(r, s, depuis) : images par seconde à la finesse r, à la seconde s, `depuis` secondes après la dernière
// remontée ; garde-fou réduit à : 2 s de suite sous 50 → un cran plus bas.
function partie(depart: number, cadence: (r: number, s: number, depuis: number) => number, secondes: number, avecRemontee = true) {
  const m = remontee(2); let r = depart, bas = 0, tUp = 0, montees = 0, descentes = 0; const trace: number[] = [];
  for (let s = 0; s < secondes; s++) {
    const ips = cadence(r, s, s - tUp);
    bas = ips < 50 ? bas + 1 : 0;
    const plus = avecRemontee ? remonter(m, ips, r) : null;
    if (plus !== null) { r = plus; tUp = s; montees++; }
    else if (bas >= 2 && r > 0.75) { descendre(m, r); r -= 0.125; bas = 0; descentes++; }
    trace.push(r);
  }
  return { r, trace, plafond: m.plafond, montees, descentes };
}

describe('finesse : remontée après un mauvais moment', () => {
  it('un mauvais moment de 3 s fait descendre ; sans remontée la partie reste plus floue, avec elle la finesse revient', () => {
    const cadence = (r: number, s: number) => (s >= 10 && s < 13 ? 30 : r <= 1.5 ? 60 : 45);
    const sans = partie(1.5, cadence, 60, false), avec = partie(1.5, cadence, 60);
    expect(sans.r).toBe(1.375);
    expect(avec.r).toBe(1.5);
    expect(Math.min(...avec.trace.slice(12))).toBe(1.375);
  });
  it('une remontée qui ne tient pas tout de suite : deux tentatives au plus, puis plafond sous ce niveau', () => {
    const p = partie(1.5, r => (r <= 1.5 ? 60 : 45), 600);
    expect(p.r).toBe(1.5);
    expect(p.plafond).toBe(1.5);
    expect(p.montees).toBe(2);
  });
  it('un niveau qui tient 12 s puis lâche (58 i/s à 1,5, 47 à 1,625 au bout de 13 s) : au plus deux remontées en 10 min', () => {
    const p = partie(1.5, (r, _s, d) => (r <= 1.5 ? 58 : d >= 13 ? 47 : 52), 600);
    expect(p.montees).toBeLessThanOrEqual(2);
    expect(p.descentes).toBeLessThanOrEqual(2);
    expect(p.r).toBe(1.5);
  });
  it('échec tardif (creux de 2 s 13 s après chaque remontée, 52 i/s sinon) : attente doublée, puis plafond', () => {
    const p = partie(1.5, (r, _s, d) => (r <= 1.5 ? 58 : d === 13 || d === 14 ? 47 : 52), 600);
    expect(p.montees).toBe(2);
    expect(p.plafond).toBe(1.5);
  });
  it('il faut HAUT_S secondes de suite au-dessus du seuil', () => {
    const m = remontee(2); let n = 0;
    for (let s = 0; s < HAUT_S - 1; s++) if (remonter(m, 60, 1) !== null) n++;
    expect(remonter(m, 55, 1)).toBeNull();
    expect(n).toBe(0);
  });
});

// ---- T75 : téléphones simulés image par image, avec le garde-fou d'avant T75 (transcrit de boucle.ts) comme référence.
const NIVEAUX = [2, 1.875, 1.75, 1.625, 1.5, 1.375, 1.25, 1.125, 1, 0.875, 0.75];
const MIN = 0.75;
interface Elements { hd: boolean; ombre: boolean; foule: boolean }
interface Tel {
  cout: (r: number, t: number, e: Elements) => number;          // ms d'une image ; t : s de jeu (négatif avant le départ)
  hz?: number; libre?: boolean;                                  // écran (60) ; sans vsync (images pas multiples d'un balayage)
  bride?: (t: number) => boolean; gels?: [number, number][];    // page à 30 i/s ; à-coups [s, ms]
  froid?: number;                                                // ms d'images de 70 ms au calibrage
}
const image = (tel: Tel, r: number, t: number, e: Elements) => {
  const P = 1000 / (tel.hz ?? 60), plancher = tel.bride?.(t) ? 1000 / 30 : P, c = tel.cout(r, t, e);
  return tel.libre ? Math.max(c, plancher) : Math.max(plancher, Math.ceil(c / P - 0.01) * P);
};
const PLEIN: Elements = { hd: false, ombre: true, foule: true };
// T444 : le jeu est réglé avec ses photos, sauf s'il part du niveau le plus grossier
function calibrer(tel: Tel, depart = 0) {
  const avec: Elements = { ...PLEIN, hd: NIVEAUX[depart] > MIN };
  const c = calibrage(NIVEAUX, depart); let now = 1000, r = NIVEAUX[depart];
  for (let k = 0; k < 2000; k++) {
    now += tel.froid && now < 1000 + tel.froid ? 70 : image(tel, r, -1, avec); const v = calibImage(c, now);
    if (!v) continue;
    if ('poser' in v) { r = NIVEAUX[v.poser]; continue; }
    return { r, essais: c.essais, bride: c.bride, ms: now - c.depuis };
  }
  throw new Error('calibrage sans fin');
}
/** Calibrage d'avant T75 (même machine que boucle.ts au commit b41d9df). */
function calibrerAvant(tel: Tel, depart = 0) {
  const N = NIVEAUX.length; let i = depart, r = NIVEAUX[depart], rate = -1, tient = N, n = 0, t0 = 0, prec = 0, dts: number[] = [], saut = true, dernier = false, depuis = 0, now = 1000;
  for (let k = 0; k < 2000; k++) {
    now += tel.froid && now < 1000 + tel.froid ? 70 : image(tel, r, -1, PLEIN);
    if (dernier) return { r };
    if (saut) { saut = false; n = 0; t0 = prec = now; dts = []; depuis ||= now; continue; }
    n++; dts.push(now - prec); prec = now;
    const ms = now - t0;
    if (n < 3 || (n < 8 && ms < 300)) continue;
    const tri = [...dts].sort((a, b) => a - b), seul = tri[tri.length - 2] <= 1.5 * tri[tri.length >> 1];
    const ok = (seul ? (tri.length - 1) * 1000 / (ms - tri[tri.length - 1]) : n * 1000 / ms) >= 50;
    if (ok) tient = i; else rate = i;
    let fin = -1, essai = -1;
    if (now - depuis > 3000) fin = tient < N ? tient : N - 1;
    else if (tient === N) { if (rate < N - 1) essai = N - 1; else fin = N - 1; }
    else if (rate < 0) { if (tient > 0) essai = 0; else fin = 0; }
    else if (tient - rate > 1) essai = (rate + tient) >> 1;
    else fin = tient;
    if (essai >= 0) { i = essai; saut = true; r = NIVEAUX[i]; }
    else if (NIVEAUX[fin] !== r) { r = NIVEAUX[fin]; dernier = true; }
    else return { r };
  }
  throw new Error('calibrage sans fin');
}
/** `secondes` de jeu : une décision par seconde mesurée. `avant` : le garde-fou d'avant T75. Photos demandées comme dans boucle.ts. */
// `retenu` : indice du niveau retenu à la dernière visite ; `depart` impose la finesse du départ (sans pari)
function jeu(tel: Tel, secondes: number, avant = false, depart?: number, retenu = 0) {
  // T444 : réglé au plus grossier à la dernière visite, un téléphone qui en sort reçoit ses photos puis est réglé de nouveau
  let f = depart === undefined && !avant ? calibrer(tel, retenu) : null;
  if (f && NIVEAUX[retenu] <= MIN && f.r > MIN) f = calibrer(tel, NIVEAUX.indexOf(f.r));
  let r = depart ?? (f ?? calibrerAvant(tel, retenu)).r;
  const e: Elements = { hd: false, ombre: true, foule: true }, g = garde(2), m = remontee(2), trace: { s: number; r: number; ips: number }[] = [];
  let demande = false, attente = false, stable = 0, arrivee = 0, bas = 0, descendu = false;
  // comme hd.ts (attendreFinesse) : au minimum les photos attendent ; elles partent quand la finesse s'est tenue au-dessus 4 s de suite
  const demander = (t: number) => {
    if (demande) return;
    if (r <= MIN) { attente = true; stable = 0; return; }
    if (attente && ++stable < 4) return;
    demande = true; arrivee = t + 4;
  };
  if (f?.bride && r > MIN) parier(g);
  // T444 : posées avant le départ, calibrage compris, sauf si la finesse retenue et réglée est la plus basse
  if (avant) { if (r > MIN) arrivee = 4; } else if (f && r > MIN) e.hd = demande = true; else demander(0);
  let t = 0, t0 = 0, images = 0; const gels = [...(tel.gels ?? [])];
  while (t < secondes * 1000) {
    if (arrivee && t / 1000 >= arrivee) { e.hd = true; arrivee = 0; }
    if (gels.length && t / 1000 >= gels[0][0]) t += gels.shift()![1];
    t += image(tel, r, t / 1000, e); images++;
    if (t - t0 < 1000) continue;
    const ips = images * 1000 / (t - t0); images = 0; t0 = t; trace.push({ s: t / 1000, r, ips });
    const hd = e.hd || arrivee > 0, couper = () => { e.hd = false; arrivee = 0; };
    if (!avant) {
      demander(t / 1000);
      const a = seconde(g, ips, { r, min: MIN, hd: e.hd || arrivee > 0, ombre: e.ombre, foule: e.foule });
      if (a?.type === 'finesse') { r = a.r; if (a.photos === false) { e.hd = demande = false; demander(t / 1000); } } else if (a?.type === 'hd') couper(); else if (a) e[a.type] = false;
      continue;
    }
    bas = ips < 50 ? bas + 1 : 0;
    const plus = remonter(m, ips, r);
    if (plus !== null) r = plus;
    else if (bas >= 2 && hd) { couper(); bas = 0; }
    else if (bas >= 2 && r > MIN) { descendre(m, r); r -= 0.125; bas = 0; descendu = true; }
    else if (bas >= 3 && e.ombre) { e.ombre = false; bas = 0; }
    else if (bas >= 3 && e.foule) { e.foule = false; bas = 0; }
  }
  return { r, trace, lentes: trace.filter(x => x.ips < 50).length, ...e, g, descendu };
}

// coûts : a fixe + b·r² de dessin ; l'ombre rend 1,5 ms et la foule réduite 2 ms ; photos : `p` ms de plus
const gpu = (a: number, b: number, p = 1) => (r: number, _t: number, e: Elements) => a + b * r * r + (e.hd ? p : 0) - (e.ombre ? 0 : 1.5) - (e.foule ? 0 : 2);
type Cout = Tel['cout'];
const chauffe = (c: Cout, k: number, duree = 30): Cout => (r, t, e) => c(r, t, e) * (t < 300 ? 1 : 1 + (k - 1) * Math.min(1, (t - 300) / duree));
const entre = (...p: [number, number][]) => (t: number) => p.some(([a, b]) => t >= a && t < b);
const foule = (a: number, pres: (t: number) => boolean): Cout => (r, t, e) => a + 1.4 * r * r + (pres(t) ? (e.foule ? 11 : 3) : 0) - (e.ombre ? 0 : 1);
const toutes = (n: number, pas: number, de: number, ms: number): [number, number][] => Array.from({ length: n }, (_, i) => [de + i * pas, ms]);

const GRILLE: [string, Tel][] = [];
for (const libre of [false, true]) for (const hz of [60, 120]) {
  const d = `${libre ? ' libre' : ' vsync'} ${hz} Hz`, v = { libre, hz };
  for (const [nom, a, b] of [['tient x2', 8, 1.5], ['rapide', 5, 0.7], ['moyen', 5, 4], ['faible', 6, 9], ['pente douce', 15, 2], ['mêlé', 19, 1.1], ['pur', 2, 6], ['lourd', 30, 20]] as const)
    for (const p of [1, 3, 7]) GRILLE.push([`${nom}${d}, photos ${p} ms`, { ...v, cout: gpu(a, b, p) }]);
  for (const froid of [600, 1200, 2500, 6000]) GRILLE.push([`froid ${froid} faible${d}`, { ...v, froid, cout: gpu(6, 9) }], [`froid ${froid} moyen${d}`, { ...v, froid, cout: gpu(5, 4, 3) }]);
  for (const k of [1.4, 1.8, 2]) for (const duree of [1, 30]) GRILLE.push([`chauffe x${k} en ${duree} s${d}`, { ...v, cout: chauffe(gpu(4, 3), k, duree) }]);
  GRILLE.push(
    [`processeur, foule proche par périodes${d}`, { ...v, cout: foule(10, entre([40, 60], [120, 220], [300, 330])) }],
    [`processeur, foule proche tout le temps${d}`, { ...v, cout: foule(10, () => true) }],
    [`à-coups isolés${d}`, { ...v, cout: gpu(8, 1.5), gels: [[2.5, 1000], [20.2, 1000], [50.2, 1500]] }],
    [`à-coups répétés toutes les 6,5 s${d}`, { ...v, cout: gpu(5, 4), gels: toutes(80, 6.5, 3.1, 1000) }],
    [`à-coups toutes les 2,3 s${d}`, { ...v, cout: gpu(6, 9), gels: toutes(100, 2.3, 1.1, 300) }]);
  for (const [nom, plages] of [['dès le départ, coupée à 60 s', [[-1, 60]]], ['5 à 100 s', [[5, 100]]], ['40 à 100 s', [[40, 100]]], ['trois fois', [[20, 40], [60, 80], [100, 120]]], ['à 300 s', [[300, 600]]]] as [string, [number, number][]][])
    for (const [qui, a, b] of [['x2', 8, 1.5], ['moyen', 5, 4], ['faible', 6, 9]] as const) GRILLE.push([`économie d'énergie ${nom}, ${qui}${d}`, { ...v, cout: gpu(a, b), bride: entre(...plages) }]);
}

describe('T75 : calibrage sur téléphones simulés', () => {
  it('qui tient x2 : x2, un seul essai', () => {
    const f = calibrer({ cout: gpu(8, 1.5) });
    expect([f.r, f.essais.length]).toEqual([2, 1]);
  });
  it('premiers essais à froid puis rapide : le plus fin est réessayé, x2 (avant T75 : moins)', () => {
    const tel = { cout: gpu(8, 1.5), froid: 900 };
    expect(calibrer(tel).r).toBe(2);
    expect(calibrerAvant(tel).r).toBeLessThan(2);
  });
  it('vraiment lent : le plus fin qui tient 50 i/s, pas plus', () => expect(calibrer({ cout: gpu(6, 9), libre: true }).r).toBe(1.125));
  it('à-coups isolés (+60 ms, une image sur 13) : x2 tient', () => {
    let n = 0;
    expect(calibrer({ cout: () => 14 + (++n % 13 === 0 ? 60 : 0) }).r).toBe(2);
  });
});

describe('T140 : calibrage à cadence bridée', () => {
  const bride = () => true;
  // cadences imposées par essai, à horloge simulée : ips(finesse, numéro de l'essai) ; départ = niveau retenu (0 : aucun)
  function mesurer(ips: (r: number, k: number) => number, depart = 0) {
    const c = calibrage(NIVEAUX, depart); let now = 1000, i = depart;
    for (let n = 0; n < 2000; n++) {
      now += 1000 / ips(NIVEAUX[i], c.essais.length); const v = calibImage(c, now);
      if (!v) continue;
      if ('poser' in v) { i = v.poser; continue; }
      return { r: NIVEAUX[v.fin], essais: c.essais.map(e => e[0]), bride: c.bride };
    }
    throw new Error('calibrage sans fin');
  }
  it('rapport du 23 déc. (30 i/s à toutes les finesses, le plus grossier un peu plus haut) : départ au plus fin, pas à 0,75', () => {
    const f = mesurer((r, k) => (r === 0.75 ? 30.2 : k === 0 ? 29.9 : 29.2));
    expect([f.r, f.bride, f.essais]).toEqual([2, true, [2, 0.75, 2]]);
  });
  it('page bridée, téléphone rapide : plus fin qu\'avant T140, même nombre d\'essais', () => {
    const tel: Tel = { cout: gpu(4, 1), bride };
    expect(calibrer(tel).r).toBe(2);
    expect(calibrerAvant(tel).r).toBe(0.75);
  });
  it('bridée avec un niveau retenu : il est repris (1,5), et le plus grossier retenu aussi', () => {
    expect(mesurer(() => 30, 4)).toEqual({ r: 1.5, essais: [1.5, 0.75, 2], bride: true });
    expect(mesurer(() => 30, 10)).toEqual({ r: 0.75, essais: [0.75, 2], bride: true });
  });
  it('lent à toutes les finesses à cause du processeur (40 i/s) : la finesse n\'y peut rien, départ au plus fin', () => {
    expect(calibrer({ cout: () => 25, libre: true })).toMatchObject({ r: 2, bride: true });
  });
  it('vraiment lent au plus fin, plus rapide au plus grossier : comme avant', () => {
    for (const tel of [{ cout: gpu(18, 4), libre: true }] as Tel[]) {
      const f = calibrer(tel);
      expect(f.bride).toBe(false);
      expect(f.r).toBe(calibrerAvant(tel).r);
      expect(f.r).toBe(0.75);
    }
    expect(calibrer({ cout: gpu(10, 8), libre: true })).toMatchObject({ r: calibrerAvant({ cout: gpu(10, 8), libre: true }).r, bride: false });
    // 30 i/s au plus fin, 40 au plus grossier : le gain dépasse GAIN_BRIDE
    expect(mesurer(r => (r === 0.75 ? 40 : 30))).toMatchObject({ r: 0.75, bride: false });
  });
  it('téléphone très faible (10 i/s partout, ou 20) : jamais de départ au plus fin', () => {
    for (const ips of [10, 20]) expect(mesurer(() => ips)).toMatchObject({ r: 0.75, bride: false });
    // lent au plus grossier mais pas au plus fin (à froid au milieu du calibrage) : pas un bridage non plus
    expect(mesurer((r, k) => (r === 0.75 ? 14 : k < 2 ? 14 : 30))).toMatchObject({ r: 0.75, bride: false });
  });
  it('téléphone froid (premiers essais lents, derniers rapides) : le plus fin, sans conclure à un bridage', () => {
    expect(mesurer((_r, k) => (k < 2 ? 14 : 60))).toMatchObject({ r: 2, bride: false });
    expect(mesurer((_r, k) => (k < 2 ? 30 : 60))).toMatchObject({ r: 2, bride: false });
  });
  it('un niveau a tenu : ce n\'est pas un bridage, même si le plus grossier gagne peu (45 i/s au plus fin, 51 ailleurs)', () => {
    expect(mesurer(r => (r === 2 ? 45 : 51))).toMatchObject({ r: 1.875, bride: false });
  });
  it('un essai au plus fin lent (à-coup du chargement) puis normal : le meilleur compte, c\'est un bridage', () => {
    expect(mesurer((_r, k) => (k === 0 ? 14 : 30))).toMatchObject({ r: 2, bride: true });
  });
  it('temps écoulé (page gelée 4,5 s) sans rien qui tienne : bridée, le plus fin ; lente pour de vrai, le plus grossier', () => {
    const gele = (fin: number, gros: number) => {
      const c = calibrage(NIVEAUX, 0); let now = 1000, i = 0, gel = false;
      for (let n = 0; n < 200; n++) {
        now += c.saut > 0 && i > 0 && !gel ? (gel = true, 4500) : 1000 / (i ? gros : fin);
        const v = calibImage(c, now);
        if (!v) continue;
        if ('poser' in v) { i = v.poser; continue; }
        return { r: NIVEAUX[v.fin], essais: c.essais.length, bride: c.bride };
      }
      throw new Error('calibrage sans fin');
    };
    expect(gele(30, 30)).toEqual({ r: 2, essais: 2, bride: true });
    expect(gele(30, 40)).toEqual({ r: 0.75, essais: 2, bride: false });
  });
  it('pari : deux premières secondes lentes, retour au plus grossier d\'un coup, sans plafond posé ni échec compté', () => {
    const g = garde(2), e = { r: 2, min: MIN, hd: false, ombre: true, foule: true };
    parier(g);
    expect(seconde(g, 30, e)).toBeNull();
    expect(seconde(g, 30, e)).toEqual({ type: 'finesse', r: MIN, raison: 'cadence bridée, pari perdu', photos: false });
    expect(g).toEqual(garde(2));
  });
  it('pari : une première seconde bonne le gagne', () => {
    const g = garde(2), e = { r: 2, min: MIN, hd: false, ombre: true, foule: true };
    parier(g);
    expect(seconde(g, 52, e)).toBeNull();
    expect(g.pari).toBe(0);
    seconde(g, 57, e);
    // la suite est celle du garde-fou : deux secondes lentes plus tard, un seul cran
    seconde(g, 30, e);
    expect(seconde(g, 30, e)).toEqual({ type: 'finesse', r: 1.875, raison: 'lenteur' });
  });
  it('pari sur la grille : au plus 2 s de plus sous 50 i/s qu\'avant T140 (départ à 0,75), à la première visite et à la suivante', () => {
    const pris = GRILLE.filter(([, tel]) => { const f = calibrer(tel); return f.bride && f.r > MIN; });
    expect(pris.length).toBeGreaterThan(5);
    const trop: unknown[] = [];
    for (const [nom, tel] of pris) {
      const v1 = jeu(tel, 600), a1 = jeu(tel, 600, false, MIN), k = NIVEAUX.indexOf(v1.r), ka = NIVEAUX.indexOf(a1.r);
      const v2 = jeu(tel, 600, false, undefined, k), a2 = jeu(tel, 600, false, MIN);
      if (v1.lentes - a1.lentes > PARI_S || v2.lentes - a2.lentes > PARI_S || v1.hd !== a1.hd) trop.push({ nom, v1: v1.lentes, a1: a1.lentes, v2: v2.lentes, a2: a2.lentes, k, ka, hd: [v1.hd, a1.hd] });
    }
    expect(trop).toEqual([]);
  });
  it('le rapport iPhone dit « cadence bridée », et seulement dans ce cas', () => {
    const c = { finesse: 2, ms: 1064, force: false, essais: [[2, 29.9]] as [number, number][] };
    expect(ligneCalib({ ...c, bride: true })).toContain('cadence bridée');
    expect(ligneCalib({ ...c, bride: false })).toBe('calibrage : x2 en 1064 ms ; essais (finesse:i/s) 2:29.9');
  });
});

describe('T75 : garde-fou en jeu, comparé à celui d\'avant', () => {
  it(`aucun téléphone de la grille (${GRILLE.length}) n'a plus de 5 s de plus sous 50 i/s en 10 min`, () => {
    const pires = GRILLE.map(([nom, tel]) => ({ nom, plus: jeu(tel, 600).lentes - jeu(tel, 600, true).lentes })).filter(x => x.plus > 5);
    expect(pires).toEqual([]);
  });
  it('qui tient x2, parti à x0,75 par erreur : x2 en 5 s de jeu', () => {
    for (const hz of [60, 120]) {
      const p = jeu({ cout: gpu(8, 1.5), hz }, 30, false, MIN);
      expect(p.trace.find(x => x.r === 2)!.s).toBeLessThanOrEqual(6.2);
      expect(p.trace[5].r).toBe(2);
    }
  });
  it('rien ne reste décidé : un à-coup qui fait rater la remontée rapide ne laisse pas la partie floue', () => {
    const p = jeu({ cout: gpu(8, 1.5), gels: [[1.5, 1000]] }, 90, false, MIN);
    expect(p.r).toBe(2);
  });
  it('une remontée rapide qui ne tient pas est annulée en 1 s, puis c\'est la remontée lente', () => {
    const p = jeu({ cout: gpu(6, 9), libre: true }, 30, false, 1);
    expect(p.trace.filter(x => x.ips < 50).length).toBe(1);
    expect(p.g.rapide).toBe(false);
  });
  it('après RAPIDE_S secondes, un cran toutes les 6 s comme avant', () => {
    const g = garde(2), e = { r: 1, min: MIN, hd: false, ombre: true, foule: true };
    for (let s = 0; s < 40; s++) seconde(g, 52, e);
    const actions = Array.from({ length: 6 }, () => seconde(g, 60, e));
    expect(actions.slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(actions[5]).toMatchObject({ type: 'finesse', r: 1.125 });
  });
  it('lenteur passagère de 3 s : les photos restent ; qui dure : elles partent', () => {
    const lent = (s: number) => (_r: number, t: number) => (t >= 20 && t < 20 + s ? 30 : 14);
    expect(jeu({ cout: lent(3) }, 60).hd).toBe(true);
    // deux mauvais moments de 2 s ne s'additionnent pas
    expect(jeu({ cout: (r, t, e) => Math.max(lent(2)(r, t), lent(2)(r, t - 20)) }, 60).hd).toBe(true);
    expect(jeu({ cout: lent(8) }, 60).hd).toBe(false);
  });
});

describe('T89 : places de personnage complet des foules selon la finesse', () => {
  it('24 à pleine finesse, 12 à 3 crans du maximum, 6 à 6 crans ; retour à 4 crans puis à 1 cran, sans va-et-vient entre les deux', () => {
    const suite = (rs: number[], n = 24) => rs.map(r => (n = placesFoule(r, 2, 24, n)));
    expect(suite([2, 1.875, 1.75, 1.625, 1.5, 1.375, 1.25, 1.125, 0.75])).toEqual([24, 24, 24, 12, 12, 12, 6, 6, 6]);
    expect(suite([0.75, 1.25, 1.375, 1.5, 1.625, 1.75, 1.875, 2], 6)).toEqual([6, 6, 6, 12, 12, 12, 24, 24]);
    // une finesse qui oscille d'un cran autour d'un seuil ne change le nombre qu'une fois
    expect(suite([1.75, 1.625, 1.75, 1.625, 1.75])).toEqual([24, 12, 12, 12, 12]);
    expect(suite([1.25, 1.375, 1.25, 1.375], 12)).toEqual([6, 6, 6, 6]);
    // écran dont le maximum est 1 (deux crans au-dessus du minimum) : jamais réduit
    expect([1, 0.875, 0.75].map(r => placesFoule(r, 1, 24, 24))).toEqual([24, 24, 24]);
  });
});

describe('T89 : place de personnage complet à rendre quand le garde-fou réduit le quota', () => {
  // rend des places jusqu'au quota, comme concert.ts le fait une à une, et donne l'ordre des places rendues
  const rendre = (d: number[], vu: number[], quota: number, pres = 3) => {
    const dd = d.slice(), ordre: number[] = [];
    while (dd.filter(x => x >= 0).length > quota) { const k = placeARendre(dd, vu, pres); if (k < 0) break; ordre.push(k); dd[k] = -1; }
    return ordre;
  };
  it('hors de l\'image d\'abord, puis le plus loin, à moins de 3 m dans l\'image en dernier recours', () => {
    //         0    1    2    3    4    5
    const d = [2.0, 5.0, 9.0, 2.5, 7.0, 4.0], vu = [1, 1, 1, 0, 0, 1];
    // 4 et 3 sont hors de l'image (le plus loin des deux d'abord), puis 2, 1, 5 du plus loin au plus près, enfin 0 à 2 m
    expect(rendre(d, vu, 0)).toEqual([4, 3, 2, 1, 5, 0]);
    expect(placeARendre(d, vu, 3)).toBe(4);
  });
  it('caméra dans le public (24 occupants dans l\'image à moins de 6 m) : le quota de 6 est atteint, les 6 plus proches restent', () => {
    const d = Array.from({ length: 24 }, (_, k) => 0.8 + ((k * 7) % 24) * 0.2), vu = d.map(() => 1);
    const ordre = rendre(d, vu, 6), restent = d.map((_, k) => k).filter(k => !ordre.includes(k));
    expect(ordre.length).toBe(18);
    expect(Math.max(...restent.map(k => d[k]))).toBeLessThan(Math.min(...ordre.map(k => d[k])));
    // rendues du plus loin au plus près
    expect(ordre.map(k => d[k])).toEqual(ordre.map(k => d[k]).sort((a, b) => b - a));
  });
  it('places libres ignorées ; aucune place tenue : −1', () => {
    expect(placeARendre([-1, 4, -1], [0, 1, 0], 3)).toBe(1);
    expect(placeARendre([-1, -1], [0, 0], 3)).toBe(-1);
  });
});


describe('baisse inutile (flou du biathlon)', () => {
  const lourd = (ms: number): Tel => ({ cout: () => ms, hz: 60 });
  it('cadence limitée par autre chose que les pixels : la finesse de départ revient au lieu de rester au plus grossier', () => {
    const p = jeu(lourd(25), 120, false, 2); expect(p.trace.some(x => x.r === MIN)).toBe(true); expect(p.trace.slice(-20).every(x => x.r === 2)).toBe(true);
    expect(jeu(lourd(25), 120, true, 2).r).toBe(MIN);
  });
  it('économie d\'énergie (30 i/s) à partir de 40 s de jeu, jusqu\'au bout : net les trois quarts du temps (au plus grossier avant)', () => {
    const net = (avant: boolean) => { const p = jeu({ cout: gpu(8, 1.5), bride: t => t > 40 }, 600, avant); return p.trace.filter(x => x.r > 1.5).length / p.trace.length; }; expect(net(false)).toBeGreaterThan(0.75); expect(net(true)).toBeLessThan(0.2);
  });
  it('vraiment limité par les pixels : la finesse reste baissée', () => { const p = jeu({ cout: gpu(6, 9), hz: 60 }, 120, false, 2); expect(p.r).toBeLessThan(1.5); });
});

describe('T113 : places données par le garde-fou, seconde après seconde', () => {
  const suite = (rs: number[]) => { const p = { n: 24, vues: [] as number[] }; return rs.map(r => placesSeconde(p, r, 2, 24)); };
  const tenir = (r: number, s: number) => Array<number>(s).fill(r);
  it('la baisse est immédiate, la hausse attend PLACES_S secondes de suite', () => {
    expect(suite([1.625, 1.25])).toEqual([12, 6]);
    expect(suite([1.625, ...tenir(2, PLACES_S)])).toEqual([12, ...Array<number>(PLACES_S - 1).fill(12), 24]);
  });
  it('calibrage trop bas rattrapé de deux crans par seconde : 12 places à la 8e seconde, les 24 à la 10e', () => {
    expect(suite([1, 1.25, 1.5, 1.75, 2, 2, 2, 2, 2, 2])).toEqual([6, 6, 6, 6, 6, 6, 6, 12, 12, 24]);
  });
  it('chaque nombre demande PLACES_S secondes à une finesse qui le permet : une seconde à x2 ne donne pas les 24', () => {
    expect(suite([0.75, ...tenir(1.625, PLACES_S - 1), 2])).toEqual([6, ...Array<number>(PLACES_S - 1).fill(6), 12]);
  });
  it('une finesse qui retombe avant le délai le remet à zéro : rien ne monte', () => {
    const r = [1.625, ...tenir(1.875, PLACES_S - 1), 1.625, ...tenir(1.875, PLACES_S - 1)];
    expect(new Set(suite(r))).toEqual(new Set([12]));
  });
});
