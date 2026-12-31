// Le taxi qui râle (T858a) : le dernier klaxon, le lumineux, la note de sa voiture cognée, sa voiture partie ; sur les vrais promeneurs,
// leur vrai pas et le vrai décor (la voiture garée est un solide).
import { describe, expect, it } from 'vitest';
import { duoTime } from '@shared/duo';
import { lullBody } from '@shared/hug';
import { knockPed, makePeds, stepPeds, type Autre, type PedGo } from '@shared/peds';
import { CALME, type Entree, entreeVide, LOIN_OUT, PARLE, makeCaracteres, PRES, PRES_OUT, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { POSTES, poser, RANGS, TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { DUEL, feuRouge, FLANE, GARDE, KLAXON_PAS, phraseNote, TOUR } from '@shared/comportements/caracteres/taxi';
import { G, P, PHRASES } from '@shared/comportements/caracteres/textes';
import { makeProps, PARKED, staticGap, STATICS } from '@shared/world';

const DT = 1 / 60, N = 42, T = POSTES[TAXI], AUTO = PARKED[TAXI_GAREE];
const ROND = STATICS.filter(s => s.kind === 'circle' && s.tag === 'garee' && Math.hypot(s.x - AUTO.x, s.y - AUTO.y) < 1.5);

function banc() {
  const peds = makePeds(N), s = makeCaracteres(), e: Entree = { ...entreeVide(), x: T.x, y: T.y + 20 }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps();
  const dit: { t: number; id: number }[] = [], gestes: number[] = [], coups: number[] = [];
  const c = s.c[TAXI], p = peds[RANGS[TAXI]], moi: Autre = { x: 0, y: 0, fast: false };
  let avant = -1, sonnes = 0;
  const b = {
    peds, s, e, c, p, dit, gestes, coups,
    pas(klaxon = 0): void {
      e.klaxon = klaxon; go.fill(null); stepCaracteres(s, peds, N, go, e, DT); moi.x = e.x; moi.y = e.y; stepPeds(peds, [moi], DT, go, props, N);
      if (c.phrase >= 0 && (c.phrase !== avant || c.tp === 0)) dit.push({ t: s.t, id: c.phrase }); avant = c.phrase;
      for (; sonnes < c.klaxons; sonnes++) coups.push(s.t);
      if (gestes[gestes.length - 1] !== c.geste) gestes.push(c.geste);
    },
    run(sec: number, chaque?: () => void): void { for (let n = Math.round(sec / DT); n > 0; n--) { b.pas(); chaque?.(); } },
    va(x: number, y: number): void { e.x = x; e.y = y; },
    attend(ok: () => boolean, max: number): number { let t = 0; while (!ok()) { if (t > max) throw new Error(`rien au bout de ${max} s (étape ${c.e})`); b.pas(); t += DT; } return t; },
    textes: () => dit.map(d => PHRASES[d.id].texte),
    /** Un coup de klaxon d'ici, à 8 m, puis 6 s : les coups qu'il a rendus. */
    klaxonne(n = 1): number { const k = c.klaxons; b.va(T.x, T.y + 8); b.pas(n); b.run(6); return c.klaxons - k; },
    choc(n: number): void { e.taxiChocs = n; },
    fini(max = 60): void { b.attend(() => c.e !== FLANE, 1); b.attend(() => c.e === FLANE, max); },
  };
  return b;
}
const vu = (b: ReturnType<typeof banc>, x = T.x, y = T.y + 4) => { b.va(x, y); };
/** Sa voiture n'est plus là : ses ronds solides non plus (ce que fait jeu/garees.ts). */
function sansAuto(f: () => void): void {
  const i = ROND.map(r => STATICS.indexOf(r)); for (const r of ROND) STATICS.splice(STATICS.indexOf(r), 1);
  try { f(); } finally { ROND.forEach((r, k) => STATICS.splice(i[k], 0, r)); }
}

describe('seul', () => {
  it('adossé, il regarde sa montre, soupire, essuie son rétroviseur, sans un mot', () => {
    const b = banc(); b.run(90);
    for (const g of [G.ADOSSE, G.MONTRE, G.SOUPIR, G.RETRO]) expect(b.gestes).toContain(g);
    expect(b.dit).toEqual([]); expect(b.c.klaxons).toBe(0);
  });
});

describe('le dernier klaxon', () => {
  it('un coup, il en rend deux ; puis trois, quatre, cinq, six, les bras au ciel et le concert', () => {
    const b = banc(); b.run(1);
    for (const attendu of [2, 3, 4, 5]) { expect(b.klaxonne()).toBe(attendu); expect(b.gestes).not.toContain(G.CIEL); }
    expect(b.klaxonne()).toBe(6); expect(b.gestes).toContain(G.CIEL); expect(b.textes()).toEqual(['Le concert, c\'est derrière !']);
    // puis il se calme deux minutes, et recommence à deux
    b.run(5); expect(b.klaxonne()).toBe(0); b.run(CALME); expect(b.klaxonne()).toBe(2);
  });
  it('deux coups de votre part, il en rend trois ; le rythme est d\'un coup toutes les 0,45 s', () => {
    const b = banc(); b.run(1); b.va(T.x, T.y + 8); b.pas(1); b.run(0.2); b.pas(1); b.run(6);
    expect(b.coups.length).toBe(3); expect(b.gestes).toContain(G.KLAXON);
    for (let k = 1; k < 3; k++) expect(Math.abs(b.coups[k] - b.coups[k - 1] - KLAXON_PAS)).toBeLessThan(DT + 1e-9);
  });
  it('on klaxonne pendant sa réponse : il la finit, puis a encore le dernier mot', () => {
    const b = banc(); b.run(1); b.va(T.x, T.y + 8); b.pas(1); b.attend(() => b.c.klaxons === 1, 3); b.pas(1); b.run(8);
    expect(b.coups.length).toBe(2 + 3); expect(b.coups[b.coups.length - 1]).toBeGreaterThan(b.coups[1]);
  });
  it('en voiture aussi ; au-delà de 30 m il n\'entend rien ; la joute s\'oublie en deux minutes', () => {
    const b = banc(); b.run(1); b.e.vehicule = V_VOITURE; expect(b.klaxonne()).toBe(2);
    b.va(T.x, T.y + LOIN_OUT + 5); b.pas(1); b.run(6); expect(b.c.klaxons).toBe(2);
    b.va(T.x, T.y + 8); b.run(CALME); expect(b.klaxonne()).toBe(2);
  });
  it('les mêmes entrées donnent le même monde', () => {
    const joue = () => { const b = banc(); b.run(1); b.klaxonne(); vu(b); b.choc(1); b.run(30); return JSON.stringify([b.s, b.p.st, b.dit, b.coups]); };
    expect(joue()).toBe(joue());
  });
});

describe('le lumineux', () => {
  it('vert, rouge quand on vient à pied, « C\'est pas ma direction. », vert quand on repart', () => {
    const b = banc(); b.run(1); expect(feuRouge(b.c)).toBe(false);
    vu(b); b.run(1); expect(feuRouge(b.c)).toBe(true); expect(b.textes()).toEqual(['C\'est pas ma direction.']);
    b.va(T.x, T.y + PRES_OUT - 1); b.run(1); expect(feuRouge(b.c)).toBe(true);
    b.va(T.x, T.y + PRES_OUT + 1); b.run(1); expect(feuRouge(b.c)).toBe(false);
    vu(b); b.run(1); b.va(T.x, T.y + 100); b.run(1); expect(feuRouge(b.c)).toBe(false);
  });
  it('en voiture il reste vert', () => {
    const b = banc(); b.e.vehicule = V_VOITURE; vu(b); b.run(3); expect(feuRouge(b.c)).toBe(false); expect(b.dit).toEqual([]);
  });
  it('pas de bascule à ±0,2 m de ses seuils', () => {
    for (const seuil of [PRES, PRES_OUT]) {
      const b = banc(); b.va(T.x, T.y + (seuil === PRES ? 14 : 4)); b.run(1);
      const vus: boolean[] = [];
      for (let k = 0; k < 40; k++) { b.va(T.x, T.y + seuil + (k % 2 ? 0.2 : -0.2)); b.pas(); vus.push(feuRouge(b.c)); }
      let n = 0; for (let k = 1; k < vus.length; k++) if (vus[k] !== vus[k - 1]) n++;
      expect(n).toBeLessThanOrEqual(1);
    }
  });
});

describe('la voiture cognée', () => {
  it('il en fait le tour sans la traverser, compte, écrit : « Mille deux. » ; au choc suivant le double', () => {
    const b = banc(); vu(b); b.run(9); b.choc(1);
    let mini = 9, est = 0, sud = 999; b.attend(() => b.c.e === TOUR, 1);
    b.attend(() => {
      mini = Math.min(mini, ...STATICS.map(o => staticGap(o, b.p.st.x, b.p.st.y))); est = Math.max(est, b.p.st.x); sud = Math.min(sud, b.p.st.y);
      return b.c.e === FLANE;
    }, 60);
    // il est passé par les quatre côtés, jamais dans un solide, corps compris
    expect(est).toBeGreaterThan(AUTO.x + 2.6); expect(sud).toBeLessThan(AUTO.y - 1.4); expect(mini).toBeGreaterThan(0.33);
    for (const g of [G.TOUR, G.DOIGTS, G.PAUME]) expect(b.gestes).toContain(g);
    expect(b.textes().slice(-1)).toEqual(['Mille deux.']); expect(b.c.note).toBe(1);
    b.run(9); b.choc(2); b.fini(); expect(b.textes().slice(-1)).toEqual(['Deux mille quatre.']); expect(b.c.note).toBe(2);
  });
  it('la note ne s\'oublie ni au câlin, ni en dix minutes, ni avec une voiture neuve', () => {
    const b = banc(); vu(b); b.run(9); b.choc(1); b.fini(); lullBody(b.p); b.run(20); b.va(T.x, T.y + 40); b.run(600);
    // voiture neuve : les chocs retombent à zéro, puis on recogne
    vu(b); b.choc(0); b.run(10); expect(b.c.note).toBe(1); b.choc(0.125); b.fini(); expect(b.c.note).toBe(2);
    expect(b.textes().slice(-1)).toEqual(['Deux mille quatre.']);
  });
  it('un choc pendant qu\'il compte ou écrit : il recompte, avec la nouvelle somme', () => {
    const b = banc(); vu(b); b.run(9); b.choc(1); b.attend(() => b.c.geste === G.PAUME, 60); b.run(2); b.choc(2);
    b.pas(); b.run(1); expect(b.gestes.slice(-1)[0]).toBe(G.DOIGTS); b.attend(() => b.c.e === FLANE, 30);
    expect(b.textes().slice(-1)).toEqual(['Deux mille quatre.']);
  });
  it('au-delà de la table, jamais deux fois de suite la même phrase', () => {
    const l = Array.from({ length: 20 }, (_, k) => phraseNote(k + 1));
    expect(l.slice(0, 6).map(i => PHRASES[i].texte)).toEqual(['Mille deux.', 'Deux mille quatre.', 'Trois mille six.', 'Quatre mille huit.', 'Cinq mille dix.', 'Six mille douze.']);
    for (let k = 1; k < l.length; k++) expect(l[k]).not.toBe(l[k - 1]);
  });
  it('un choc vu de trop loin est compté quand on revient', () => {
    const b = banc(); b.run(1); b.va(T.x, T.y + 60); b.choc(1); b.run(20); expect(b.c.note).toBe(0); vu(b); b.fini(); expect(b.c.note).toBe(1);
  });
  it('détruite : « Ma voiture ! » les bras au ciel, puis le tour et la note', () => {
    const b = banc(); vu(b); b.run(9); b.choc(3); b.fini();
    expect(b.gestes.indexOf(G.CIEL)).toBeGreaterThanOrEqual(0); expect(b.gestes.indexOf(G.CIEL)).toBeLessThan(b.gestes.indexOf(G.TOUR));
    expect(b.textes()).toContain('Ma voiture !'); expect(b.c.note).toBe(1);
  });
});

describe('une réponse n\'attend que la bulle en cours', () => {
  it('cognée juste après « C\'est pas ma direction. » : la note sort sans attendre 8 s', () => {
    const b = banc(); vu(b); b.run(0.5); expect(b.textes()).toEqual(['C\'est pas ma direction.']); b.choc(1); b.attend(() => b.c.geste === G.PAUME, 60);
    const t = b.attend(() => b.textes().includes('Mille deux.'), 12); expect(t).toBeLessThan(1);
    b.run(PARLE); b.choc(2); const u = b.attend(() => b.textes().includes('Deux mille quatre.'), 30); expect(b.dit[2].t - b.dit[1].t).toBeLessThan(u + 1e-6 + PARLE);
    b.attend(() => b.c.geste === G.PAUME, 1);
  });
  it('détruite juste après qu\'il a parlé : « Ma voiture ! » quand même', () => {
    const b = banc(); vu(b); b.run(2); b.choc(3); b.run(3); expect(b.textes()).toEqual(['C\'est pas ma direction.', 'Ma voiture !']);
  });
  it('partie, il dit « C\'est ma place. » ; vous klaxonnez aussitôt : « Pouet pouet ! » à la fin de sa bulle', () => {
    const b = banc(); b.run(1);
    sansAuto(() => {
      b.va(T.x, T.y + 20); b.e.taxiLa = false; b.attend(() => b.c.e === GARDE, 8); b.attend(() => b.c.geste === G.GARDE_PLACE, 8); b.run(9);
      vu(b); b.run(0.3); expect(b.textes().slice(-1)).toEqual(['C\'est ma place.']); b.pas(1); b.run(PARLE);
      expect(b.textes().slice(-1)).toEqual(['Pouet pouet !']); const d = b.dit.slice(-2); expect(d[1].t - d[0].t).toBeLessThan(PARLE + 0.1);
    });
  });
  it('revenu à pied après une minute, il redit « C\'est pas ma direction. » ; avant, il se tait', () => {
    const b = banc(); b.run(1); vu(b); b.run(2); b.va(T.x, T.y + 20); b.run(30); vu(b); b.run(2); expect(b.dit.length).toBe(1);
    b.va(T.x, T.y + 20); b.run(30); vu(b); b.run(2); expect(b.textes()).toEqual(['C\'est pas ma direction.', 'C\'est pas ma direction.']);
  });
});

describe('sa voiture partie', () => {
  it('il crie, se plante dans sa place vide, klaxonne à la bouche, et revient à sa portière avec elle', () => {
    const b = banc(); b.run(1);
    sansAuto(() => {
      b.va(T.x, T.y + 8); b.e.taxiLa = false; b.attend(() => b.c.e === GARDE, 8); b.attend(() => b.c.geste === G.GARDE_PLACE, 8);
      expect(Math.hypot(b.p.st.x - AUTO.x, b.p.st.y - AUTO.y)).toBeLessThan(0.6);
      expect(b.textes()).toEqual(['Ma voiture !']);
      b.run(9); b.pas(1); b.run(2); expect(b.c.klaxons).toBe(0); expect(b.textes().slice(-1)).toEqual(['Pouet pouet !']);
      b.va(T.x, T.y + 20); b.run(9); vu(b); b.run(2); expect(b.textes().slice(-1)).toEqual(['C\'est ma place.']);
      expect(b.c.note).toBe(0);
    });
    b.e.taxiLa = true; b.attend(() => Math.hypot(b.p.st.x - T.x, b.p.st.y - T.y) < 0.5, 20); expect(b.c.e).toBe(FLANE);
  });
});

describe('interrompu', () => {
  const coups: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['un câlin', b => lullBody(b.p)],
    ['un coup de poing', b => { b.p.stag = 0.6; b.p.st.vx = 3; }],
    ['une voiture', b => knockPed(b.p, 6, 5)],
    ['un plaquage', b => { b.p.duo = 1; b.run(duoTime(2, 99)); b.p.duo = 0; b.p.down = 1.2; b.p.tilt = 1.5; }],
  ];
  const moments: [string, (b: ReturnType<typeof banc>) => void][] = [
    ['la joute', b => { b.va(T.x, T.y + 8); b.pas(1); b.attend(() => b.c.klaxons === 1, 3); }],
    ['le tour', b => { b.choc(1); b.run(4); expect(b.c.e).toBe(TOUR); }],
    ['l\'écriture', b => { b.choc(1); b.attend(() => b.c.geste === G.PAUME, 60); }],
  ];
  for (const [nom, frappe] of coups) for (const [quand, va] of moments) it(`${nom} pendant ${quand} : il se tait, puis retrouve son poste`, () => {
    const b = banc(); vu(b); b.run(9); va(b); frappe(b); b.pas(); expect(b.c.phrase).toBe(-1); expect(b.c.geste).toBe(G.REPOS);
    b.run(45, () => { expect(b.p.lg.dur).toBe(0); });
    expect([FLANE, DUEL]).toContain(b.c.e); expect(Math.hypot(b.p.st.x - T.x, b.p.st.y - T.y)).toBeLessThan(0.6);
    // le câlin désarme : la joute est finie ; une chute pendant le tour ne l'annule pas, la note est écrite après
    if (quand !== 'la joute') expect(b.c.note).toBe(1);
    if (nom === 'un câlin') expect(b.textes()).toContain('Bon. Montez.');
    else if (quand !== 'la joute') expect(b.textes()).toContain('Mille deux.');
  });
  it('place perdue en plein tour, puis retrouvée à son poste : il reprend le tour sans traverser', () => {
    const b = banc(); vu(b); b.run(1); b.choc(1); b.run(5); const rang = b.c.rang;
    b.c.rang = -1; b.run(10); b.c.rang = rang; poser(b.p, T); b.c.bx = T.x; b.c.by = T.y; b.c.marche = false;
    let mini = 9; b.attend(() => { mini = Math.min(mini, ...STATICS.map(o => staticGap(o, b.p.st.x, b.p.st.y))); return b.c.e === FLANE; }, 60);
    expect(mini).toBeGreaterThan(0.33); expect(b.textes()).toContain('Mille deux.');
  });
});

describe('déplacé en plein tour', () => {
  it('il reprend au point le plus proche, sans revenir sur ses pas', () => {
    const b = banc(); vu(b); b.run(1); b.choc(1); b.run(1); Object.assign(b.p.st, { x: 57.6, y: 161.8, vx: 0, vy: 0 });
    let ouest = 99; b.attend(() => { ouest = Math.min(ouest, b.p.st.x); return b.c.e === FLANE; }, 60);
    expect(ouest).toBeGreaterThan(54); expect(b.textes()).toContain('Mille deux.');
  });
});

describe('les règles de tous', () => {
  it('dix minutes au hasard : 8 s entre deux phrases (une réponse : la bulle finie), la même pas avant 60 s, rien que les siennes', () => {
    const b = banc(); let r = 3, chocs = 0; const u = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let n = 0; n < 600; n++) {
      if (u() < 0.1) b.va(T.x + (u() - 0.5) * 20, T.y + 1 + u() * 14);
      if (u() < 0.03) b.choc(++chocs % 3 || 3);
      b.pas(u() < 0.25 ? 1 : 0); b.run(1);
    }
    expect(b.dit.length).toBeGreaterThan(8);
    const reponses: number[] = [P.POUET, P.MILLE, P.QUATRE_MILLE, P.TROIS_MILLE, P.QUATRE_HUIT, P.CINQ_MILLE, P.SIX_MILLE, P.INTERETS, P.TVA, P.MA_VOITURE, P.CONCERT];
    for (let k = 1; k < b.dit.length; k++) {
      const d = b.dit[k].t - b.dit[k - 1].t; expect(d).toBeGreaterThanOrEqual((reponses.includes(b.dit[k].id) ? PARLE : 8) - 1e-6);
      if (b.dit[k].id === b.dit[k - 1].id) expect(d).toBeGreaterThanOrEqual(60 - 1e-6);
    }
    for (const d of b.dit) expect(PHRASES[d.id].qui).toContain(TAXI);
    expect(PHRASES[P.POUET].texte).toBe('Pouet pouet !');
  });
});
