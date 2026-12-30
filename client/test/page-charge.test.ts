/* Page de charge (T1100) : la logique, sans navigateur ni horloge réelle.
   Un « téléphone » de papier rend une durée d'image selon la charge ; on vérifie que la
   montée retrouve le seuil qu'on lui a donné, et que rien ne se perd au rechargement. */
import { describe, expect, it } from 'vitest';
import {
  BUDGET, Echantillon, FINESSE, MONTEES, PAS_RAPIDE, PLAFOND, axeDe, bilan, charge, chargeChaleur, depart, dureeEstimee,
  journalVide, mesurer, rame, sous30, suite, type Axe, type Fin, type Journal, type Mesure, type Montee, type Palier,
} from '../charge/paliers';
import { CLE, Carnet, type Contexte, type Stock } from '../charge/carnet';
import { direAppareil, direCoupure, ligne, nb, texte } from '../charge/resultat';
import { iosDe } from '../charge/modeles';

const images = (n: number, ms: number) => Array.from({ length: n }, () => ms);
/** Tient 60 jusqu'à `seuil`, puis la durée d'image grandit avec la charge. */
const telephone = (seuil: number) => (x: number): Mesure => mesurer(images(150, x <= seuil ? 16.7 : 16.7 * (x / seuil) + 4));

function monter(m: Montee, axe: Axe, tel: (x: number, passage: number, rang: number) => Mesure) {
  const j: Journal = { ...journalVide(), axe }, pas: { k: number; passage: number; phase: string }[] = [];
  for (let i = 0; i < 200; i++) {
    const s = suite(j);
    if (s.fin !== null) { j.fin = s.fin; return { j, pas, fin: s.fin as Fin }; }
    pas.push(s);
    const x = charge(axe, s.k);
    j.paliers.push({ ...tel(x, s.passage, i), k: s.k, passage: s.passage, triangles: m === 'triangles' ? x : 274_000, appels: m === 'appels' ? x : 133, pixels: 792_000 });
  }
  throw new Error('la montée ne finit pas');
}

describe('un palier', () => {
  it('« ça rame » au-delà de 5 % d\'images de plus de 20 ms, pas à 5 % pile', () => {
    expect(rame(mesurer([...images(95, 16.7), ...images(5, 33)]))).toBe(false);
    expect(rame(mesurer([...images(94, 16.7), ...images(6, 33)]))).toBe(true);
    expect(rame(mesurer(images(100, 20)))).toBe(false);
  });
  it('sous 30 : un écran calé sur 30 pile n\'y est pas', () => {
    expect(sous30(mesurer(images(90, 33.4)))).toBe(false);
    expect(sous30(mesurer(images(80, 36)))).toBe(true);
  });
  it('ignore la première seconde, puis mesure trois secondes', () => {
    const e = new Echantillon();
    let t = 5000, n = 0;
    // une première seconde affreuse (100 ms par image), puis du 60 images par seconde
    while (t < 6000) { expect(e.image(t)).toBe(false); t += 100; }
    while (!e.image(t)) { t += 16; expect(++n).toBeLessThan(1000); }
    expect(t - 5000).toBeGreaterThanOrEqual(4000);
    expect(t - 5000).toBeLessThan(4020);
    expect(Math.max(...e.durees)).toBe(16);
    expect(rame(mesurer(e.durees))).toBe(false);
  });
  it('une image de plus de 2 s arrête tout, même dans la première seconde', () => {
    const e = new Echantillon();
    e.image(0);
    expect(e.image(2500)).toBe(true);
    expect(e.bloque).toBe(true);
  });
});

describe('le choix des paliers', () => {
  const axe = axeDe('triangles', 274_000, 4_000);
  it('retrouve le seuil à 5 % près, où qu\'il soit', () => {
    for (const seuil of [290_000, 400_000, 612_000, 1_000_000, 1_900_000]) {
      const { j, fin } = monter('triangles', axe, telephone(seuil)), b = bilan(j);
      expect(fin).toBe('seuils');
      expect(b.tient!.triangles).toBeLessThanOrEqual(seuil);
      expect(b.rame!.triangles).toBeGreaterThan(seuil);
      expect((b.rame!.triangles - b.tient!.triangles) / b.rame!.triangles).toBeLessThanOrEqual(FINESSE + 1e-9);
    }
  });
  it('monte vite, revient finement, puis cherche le 30 et s\'arrête là', () => {
    const { j, pas } = monter('triangles', axe, telephone(612_000));
    expect(pas[0]).toMatchObject({ k: 0, passage: 1, phase: 'base' });
    expect([...new Set(pas.map((p) => p.phase))]).toEqual(['base', 'rapide', 'fin', 'vers30']);
    const [a, b] = pas.filter((p) => p.phase === 'rapide');
    expect(charge(axe, b.k) / charge(axe, a.k)).toBeCloseTo(PAS_RAPIDE, 1);
    const bil = bilan(j), der = j.paliers[j.paliers.length - 1];
    expect(der).toBe(bil.sous30);
    expect(der.passage).toBe(2);
    expect(sous30(bil.avant30!)).toBe(false);
    expect(Math.max(...j.paliers.map((p) => p.k))).toBe(der.k);
  });
  it('un accroc isolé ne fait pas un seuil : il faut le revoir au second passage', () => {
    let accrocs = 0;
    const { j, pas } = monter('triangles', axe, (x, passage, rang) => {
      if (passage === 1 && (rang === 0 || rang === 2)) { accrocs++; return mesurer([...images(90, 16.7), ...images(20, 50)]); }
      return telephone(900_000)(x);
    });
    expect(accrocs).toBe(2);
    expect(pas[1]).toMatchObject({ k: 0, passage: 2 });
    expect(bilan(j).tient!.triangles).toBeGreaterThan(840_000);
  });
  it('au-delà du seuil de 60, un palier qui rame n\'est pas refait : seul le passage sous 30 l\'est', () => {
    const { pas } = monter('triangles', axe, (x) => mesurer(images(150, x <= 500_000 ? 16.7 : 22 + (x - 500_000) / 1e5)));
    const vers30 = pas.filter((p) => p.phase === 'vers30' && p.passage === 1);
    expect(vers30.length).toBeGreaterThan(1);
    expect(pas.filter((p) => p.phase === 'vers30' && p.passage === 2)).toHaveLength(1);
  });
  it('s\'arrête au plafond de sécurité, sans jamais le dépasser', () => {
    for (const m of MONTEES) {
      const a = axeDe(m, 200, m === 'pixels' ? 8000 : 2), { j, fin } = monter(m, a, () => mesurer(images(180, 16.7)));
      expect(fin).toBe('plafond');
      expect(charge(a, bilan(j).dernier!.k)).toBeLessThanOrEqual(PLAFOND[m]);
      expect(charge(a, bilan(j).dernier!.k)).toBeGreaterThan(PLAFOND[m] * 0.99);
    }
    expect(axeDe('appels', 133, 1, 50).max).toBe(50);
  });
  it('une scène normale qui rame deux fois ne donne aucun seuil', () => {
    const { fin, pas } = monter('triangles', axe, telephone(100_000));
    expect(fin).toBe('base');
    expect(pas).toHaveLength(2);
  });
  it('un test complet reste sous 12 minutes, pauses comprises', () => {
    const bases = { triangles: 274_000, appels: 133, pixels: 792_000, ombres: 133 };
    for (const s of [1.1, 2, 4, 40]) expect(dureeEstimee(bases, s)).toBeLessThan(12 * 60_000);
  });
});

describe('« mesurer quand même », quand la scène normale rame', () => {
  const axe = axeDe('triangles', 274_000, 4_000), lent = () => mesurer(images(150, 24));
  const tel = (x: number): Mesure => (x < 500_000 ? lent() : mesurer(images(80, 40)));
  it('s\'arrête d\'habitude, mais cherche encore les 30 images par seconde si on le demande', () => {
    expect(monter('triangles', axe, tel).fin).toBe('base');
    const j: Journal = { ...journalVide(), axe, force: true };
    for (let i = 0; i < 60; i++) {
      const s = suite(j);
      if (s.fin !== null) { j.fin = s.fin; break; }
      const x = charge(axe, s.k);
      j.paliers.push({ ...tel(x), k: s.k, passage: s.passage, triangles: x, appels: 133, pixels: 792_000 });
    }
    expect(j.fin).toBe('seuils');
    const l = ligne('triangles', j);
    expect(l.a60).toMatch(/^la scène normale du jeu rame déjà, à 274 000 triangles/);
    expect(l.a30).toMatch(/^sous 30 à /);
  });
});

describe('le départ', () => {
  it('distingue le mode économie d\'énergie d\'un téléphone trop lent', () => {
    expect(depart([mesurer(images(180, 16.7))])).toBe('ok');
    expect(depart([mesurer(images(90, 33.3)), mesurer(images(90, 33.3))])).toBe('economie');
    expect(depart([mesurer(images(90, 24)), mesurer(images(90, 26))])).toBe('lent');
    expect(depart([mesurer(images(90, 33.3)), mesurer(images(180, 16.7))])).toBe('ok');
  });
});

/** Le stockage d'un téléphone, qui survit à la page. */
function telephoneStock(): Stock & { v: Map<string, string> } {
  const v = new Map<string, string>();
  return { v, getItem: (c) => v.get(c) ?? null, setItem: (c, x) => { v.set(c, x); }, removeItem: (c) => { v.delete(c); } };
}
const CONTEXTE: Contexte = {
  build: 'abc1234', debut: '2026-12-30T10:00:00.000Z', appareil: { modele: 'iPhone SE (2022)', ios: '18.7' }, iphone: true,
  navigateur: 'essai', carte: 'Apple GPU', finesse: 2, paquets: 'photos prêtes', court: false,
};
const palier = (k: number, ms: number, passage: 1 | 2 = 1): Palier => ({ ...mesurer(images(150, ms)), k, passage, triangles: 274_000 + k * 4000, appels: 133, pixels: 792_000 });

describe('la reprise après rechargement', () => {
  it('retrouve le dernier palier réussi et celui qui a fait tomber Safari', () => {
    const s = telephoneStock(), c = new Carnet(s), axe = axeDe('triangles', 274_000, 4000);
    c.commencer(CONTEXTE);
    c.ouvrirMontee('triangles');
    c.avant('triangles', 0); c.apres('triangles', palier(0, 16.7), axe);
    c.avant('triangles', 24); c.apres('triangles', palier(24, 16.7));
    c.avant('triangles', 56);
    // la page disparaît ici, sans prévenir
    const r = new Carnet(s);
    expect(r.coupure).toEqual({ quoi: 'triangles', k: 56 });
    const j = r.essai!.montees.triangles;
    expect(j.fin).toBe('recharge');
    expect(bilan(j).dernier!.k).toBe(24);
    const l = ligne('triangles', j);
    expect(l.note).toContain('Safari a rechargé la page');
    expect(l.note).toContain('palier de 498 000 triangles');
    expect(l.note).toContain('Dernier palier réussi : 370 000 triangles');
    // on continue par la montée suivante : refaire la même ferait tomber la page pareil
    expect(r.reste()).toEqual(['appels', 'pixels', 'ombres']);
    // et la panne n'est annoncée qu'une fois
    expect(new Carnet(s).coupure).toBeNull();
  });
  it('un arrêt voulu (Stop, arrière-plan) n\'est pas une panne, et se refait', () => {
    for (const fin of ['stop', 'fond'] as const) {
      const s = telephoneStock(), c = new Carnet(s);
      c.commencer(CONTEXTE); c.ouvrirMontee('triangles'); c.avant('triangles', 0); c.finir('triangles', fin);
      const r = new Carnet(s);
      expect(r.coupure).toBeNull();
      expect(r.reste()).toEqual([...MONTEES]);
      r.ouvrirMontee('triangles');
      expect(r.essai!.montees.triangles).toEqual(journalVide());
    }
  });
  it('garde aussi les minutes du test de chaleur', () => {
    const s = telephoneStock(), c = new Carnet(s);
    c.commencer(CONTEXTE); c.ouvrirChaleur('triangles', 10);
    c.avant('chaleur', 10); c.apres('chaleur', palier(10, 16.7)); c.avant('chaleur', 10);
    const r = new Carnet(s);
    expect(r.coupure!.quoi).toBe('chaleur');
    expect(r.essai!.chaleur).toMatchObject({ fin: 'recharge', minutes: [{ k: 10 }] });
  });
  it('un carnet illisible, ou un stockage refusé, ne bloque pas la page', () => {
    const s = telephoneStock();
    for (const v of ['{', '{"v":1}', '{"v":2,"montees":{}}', 'null']) { s.v.set(CLE, v); expect(new Carnet(s).essai).toBeNull(); }
    const refus = new Carnet({ getItem: () => null, setItem: () => { throw new Error('plein'); }, removeItem: () => {} });
    refus.commencer(CONTEXTE);
    expect(refus.garde).toBe(false);
    expect(new Carnet(null).garde).toBe(false);
  });
});

describe('l\'appareil et la coupure, en toutes lettres', () => {
  it('ne donne la version d\'iOS que si Safari la dit', () => {
    expect(iosDe('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1')).toBe('26.1');
    expect(iosDe('Mozilla/5.0 (Macintosh)')).toBe('');
  });
  it('dit où Safari a lâché, et marque un essai raccourci', () => {
    const c = new Carnet(telephoneStock());
    c.commencer({ ...CONTEXTE, court: true }); c.ouvrirMontee('appels');
    expect(direCoupure({ quoi: 'appels', k: 0 }, c.essai!)).toContain('Aucun palier');
    c.apres('appels', palier(0, 16.7), axeDe('appels', 133, 1));
    expect(direCoupure({ quoi: 'appels', k: 10 }, c.essai!)).toContain('Dernier palier réussi : 133 appels, à 60 images par seconde');
    expect(direAppareil(c.essai!)).toContain('ESSAI RACCOURCI');
  });
});

describe('le résultat', () => {
  const axe = axeDe('triangles', 274_000, 4_000);
  it('donne la marge par rapport au budget, en plus ou en moins', () => {
    const haut = ligne('triangles', monter('triangles', axe, telephone(700_000)).j);
    expect(haut.marge).toMatch(/^×(1,9\d|2,00) le budget de 350 000 triangles \(3\d\d 000 de marge\)$/);
    expect(haut.a60).toMatch(/^tient à \d{3} 000 triangles, rame à \d{3} 000 triangles$/);
    const bas = ligne('triangles', monter('triangles', axe, telephone(300_000)).j);
    expect(bas.marge).toMatch(/^×0,8\d .*il en manque/);
    const jamais = ligne('triangles', monter('triangles', axe, () => mesurer(images(180, 16.7))).j);
    expect(jamais.marge).toMatch(/^Au moins ×/);
    expect(jamais.a30).toContain('pas atteint');
    expect(BUDGET).toEqual({ triangles: 350_000, appels: 150 });
  });
  it('le test de chaleur part à 70 % de la charge qui tient, jamais sous la scène normale', () => {
    const j = monter('triangles', axe, telephone(1_000_000)).j, t = charge(axe, bilan(j).tient!.k);
    expect(charge(axe, chargeChaleur(j)!) / t).toBeCloseTo(0.7, 2);
    expect(chargeChaleur(monter('triangles', axe, telephone(300_000)).j)).toBe(0);
    expect(chargeChaleur(journalVide())).toBeNull();
  });
  it('le texte copié dit tout, et ne fait jamais passer un ordinateur pour un iPhone', () => {
    const c = new Carnet(telephoneStock());
    c.commencer(CONTEXTE);
    c.essai!.montees.triangles = monter('triangles', axe, telephone(700_000)).j;
    c.ouvrirChaleur('triangles', 50); c.apres('chaleur', palier(50, 16.7)); c.apres('chaleur', palier(50, 25)); c.finir('chaleur', 'complet');
    const t = texte(c.essai!);
    for (const mot of ['iPhone SE (2022), iOS 18.7', 'TRIANGLES', 'APPELS DE DESSIN', 'PIXELS', 'OMBRES', 'Pas mesurée.', '(second passage)', 'Ça rame à partir de la minute 2.']) expect(t).toContain(mot);
    c.essai!.iphone = false;
    expect(texte(c.essai!)).toContain('PAS UN IPHONE');
    expect(nb(1234567)).toBe('1 234 567');
  });
});
