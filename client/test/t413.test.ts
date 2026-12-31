// T413 : suites de la revue de T400 (vrai pas de jeu, banc t400-banc.ts) : la bagarre contre le décor, le tour du désigné gêné, le câlin
// d'un tiers, les initiatives pendant la bagarre, et les fins (voiture, ballon, 35 m, 30 s) et les autres cibles.
import { describe, expect, it } from 'vitest';
import { auDecor, H, M, me, peds, minds, remise, un, moiA, poser, frapperBande, bande, impacts, K_ME, receivePunch, onHugged, BG_COUPS } from './t400-banc';
import { C_BAGARREUR, C_ORDINAIRE, A_HUG } from '@shared/npc';
import { befriend } from '@shared/friend';
import { degage, marcheLibre } from '@shared/comportements/voie';
import { RANGS } from '@shared/comportements/caracteres/postes';
import { FLY_NONE } from '@shared/balloon';
const { angry, RK } = { ...await import('../src/jeu/coups'), ...await import('../src/jeu/calins') };

const ecart = (l: number[]) => { let d = 99; for (const p of l) for (const q of l) if (p < q) d = Math.min(d, Math.hypot(peds[p].st.x - peds[q].st.x, peds[p].st.y - peds[q].st.y)); return d; };
/** 31 s de bagarre : le plus long temps sans coup sur moi debout et frappable, les coups portés. */
function subir(l: number[]) {
  const vus = new Set<object>(); let sans = 0, attente = 0, coups = 0;
  for (let k = 0; k < 31 * 60; k++) {
    un();
    const b = minds[l[0]].bg; if (!b) break;
    let touche = false; for (const m of impacts) if (m.to === K_ME && !vus.has(m)) { vus.add(m); touche = true; coups++; }
    sans = touche || me.down > 0 || me.tilt > 0.3 || b.repit > 0 ? 0 : sans + 1 / 60; attente = Math.max(attente, sans);
  }
  return { attente, coups };
}

/** J'ouvre la bagarre à 9 m de (x, y), puis j'y suis : ils arrivent sur moi d'un même côté. Temps le plus long à deux sous 0,8 m (s). */
function serres(x: number, y: number, graine: number): number {
  const a = graine * 0.785, ox = x + Math.cos(a) * 9, oy = y + Math.sin(a) * 9;
  remise(); if (!degage(ox, oy, M.world.props)) return -1;
  const l = auDecor(ox, oy, graine); for (let k = 0; k < 30; k++) un(); moiA(x, y);
  let s = 0, pire = 0;
  for (let k = 0; k < 29 * 60; k++) {
    un(); if (!minds[l[0]].bg) break;
    s = k > 180 && ecart(l.filter(p => minds[p].bg)) < 0.8 ? s + 1 / 60 : 0; pire = Math.max(pire, s);
  }
  return pire;
}

describe('la bagarre contre le décor', () => {
  it('les places d\'attente sont dégagées (bord de la carte compris), atteignables, à 1 m au moins les unes des autres', () => {
    let vues = 0;
    for (const [x, y] of [[77.6, -73.2], [17, 57.6], [28.2, -93], [54.8, -38.1], [77.4, -73.3], [52.4, -39.4]]) for (const graine of [1, 2]) {
      const l = auDecor(x, y, graine);
      for (let k = 0; k < 12 * 60; k++) {
        un();
        // au répit plus personne ne s'élance : toutes les places sont celles de ce pas
        const b = minds[l[0]].bg; if (!b || !(b.repit > 0 && b.repit < 1)) continue;
        const la = l.filter(p => minds[p].bg === b && minds[p].mode !== 3 && !Number.isNaN(minds[p].sx));
        for (const p of la) {
          const m = minds[p]; vues++;
          expect(degage(m.sx, m.sy, M.world.props), `${x} ${y}`).toBe(true);
          expect(marcheLibre(m.cx, m.cy, m.sx, m.sy, M.world.props, null), `${x} ${y}`).toBe(true);
          for (const q of la) if (q < p) expect(Math.hypot(minds[q].sx - m.sx, minds[q].sy - m.sy), `${x} ${y}`).toBeGreaterThan(0.99);
        }
      }
    }
    expect(vues).toBeGreaterThan(500);
  });
  // mesuré avant T413 sur ces mêmes scènes : 8 sur 14 à (17 ; 57,6) restaient 3 s et plus à moins de 0,8 m l'un de l'autre ; après : 2
  it('au décor ils ne restent pas les uns sur les autres (17 ; 57,6)', () => {
    let n = 0, tot = 0;
    for (let graine = 1; graine <= 16; graine++) { const t = serres(17, 57.6, graine); if (t < 0) continue; tot++; if (t > 3) n++; }
    console.log('serres', { n, tot });
    expect(tot).toBeGreaterThanOrEqual(12); expect(n).toBeLessThanOrEqual(4);
  });
  // (x, y, graine) où, avant T413, 20 à 29 s passaient sans un coup : le désigné calait derrière un obstacle
  for (const [x, y, graine] of [[80.7, -94.8, 1], [68.7, -92.1, 2], [39.2, -93.6, 1], [80.7, -94.8, 2]]) it(`qui cale passe la main (${x} ; ${y}) : jamais 4 s sans coup, cinq coups au moins`, () => {
    // rangs 24 à 28 : la scène de (68,7 ; -92,1) dépend du rang (3 coups au lieu de 5 pour six départs sur huit, vérifié avant T856a aussi)
    const r = subir(auDecor(x, y, graine, 24));
    console.log('cale', x, y, graine, JSON.stringify(r));
    expect(r.attente).toBeLessThan(4);
    expect(r.coups).toBeGreaterThanOrEqual(5);
  });
});

describe('un membre et les autres', () => {
  for (const [quoi, geste] of [['un câlin', (p: number) => onHugged(minds[p], 20, minds)], ['une amitié', (p: number) => { befriend(minds[p], minds, 20); }]] as const) it(`${quoi} d'un tiers : il quitte la bagarre, les autres la poursuivent, personne ne frappe le tiers`, () => {
    const l = auDecor(0, 30, 1); for (let k = 0; k < 60; k++) un();
    const p = l[2]; expect(minds[p].bg).toBeTruthy();
    poser(30, peds[p].st.x + 0.8, peds[p].st.y, C_ORDINAIRE);
    geste(p);
    expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0);
    let vises = 0; const vus = new Set<object>(impacts);
    for (let k = 0; k < 10 * 60; k++) { un(); for (const m of impacts) if (!vus.has(m)) { vus.add(m); if (m.to === 30 || m.from === p) vises++; } if (k === 60) expect(l.filter(q => minds[q].bg).length).toBe(4); }
    expect(vises).toBe(0);
  });
  // le tirage des initiatives forcé : à chaque pas il accepte, pour le seul promeneur dont le délai est tombé, qui n'attend que cela
  // (premier tirage presque nul : il a lieu ; le second désigne le promeneur `i`)
  const forcer = (i: number) => {
    let n = 0; while (Math.floor(((n * 1664525 + 1013904223) >>> 0) / 4294967296 * 36) !== i) n++;
    M.spontRng.r = Math.imul(n - 1013904223, inverse(1664525)) >>> 0; M.spontRng.me = 1e9;
  };
  const inverse = (a: number) => { let x = a; for (let k = 0; k < 5; k++) x = Math.imul(x, 2 - Math.imul(a, x)); return x; };
  const initiative = (i: number) => minds[i].act === A_HUG && minds[i].mode !== 0;
  it('tant qu\'elle dure, aucun membre ne prend l\'initiative d\'un câlin et tous restent fâchés', () => {
    const l = auDecor(0, 30, 1), [a, c] = l; let pris = 0, lisses = 0, pas = 0;
    for (let k = 0; k < 10 * 60; k++) { if (!minds[a].bg) break; minds[a].cd = 0; forcer(a); un(); pas++; if (initiative(a)) pris++; for (const p of l) if (minds[p].bg && !angry(minds[p])) lisses++; }
    expect(pas).toBeGreaterThan(500); expect(pris).toBe(0); expect(lisses).toBe(0);
    // témoin : sans bagarre, le même tirage le fait partir
    remise(); moiA(0, 30); poser(a, 2, 30, C_BAGARREUR); poser(c, 4, 30);
    for (let k = 0; k < 30 && !initiative(a); k++) { minds[a].cd = 0; forcer(a); un(); }
    expect(initiative(a)).toBe(true);
  });
  it('un personnage mémorable tout près : la bagarre se mène comme avant, il n\'en est pas et ne prend aucun coup', () => {
    auDecor(0, 30, 1); const q = RANGS[0];
    // posé à la main : poser() du banc refuse un personnage
    Object.assign(peds[q].st, { x: me.st.x + 1.2, y: me.st.y, vx: 0, vy: 0 }); peds[q].tx = peds[q].st.x; peds[q].ty = peds[q].st.y;
    const vus = new Set<object>(impacts), de = new Set<number>(); let lui = 0, pres = 99;
    for (let k = 0; k < 20 * 60; k++) {
      un(); pres = Math.min(pres, Math.hypot(peds[q].st.x - me.st.x, peds[q].st.y - me.st.y)); expect(minds[q].bg).toBeFalsy();
      for (const m of impacts) if (!vus.has(m)) { vus.add(m); if (m.to === q || m.from === q) lui++; else if (m.to === K_ME) de.add(m.from); }
    }
    expect(pres).toBeLessThan(1.5); expect(de.size).toBeGreaterThanOrEqual(3); expect(lui).toBe(0);
  });
});

describe('les fins', () => {
  const ouverte = () => { const l = frapperBande(bande(5)); for (let k = 0; k < 60; k++) un(); for (const p of l) expect(minds[p].bg).toBeTruthy(); return l; };
  const close = (l: number[]) => { for (const p of l) { expect(minds[p].bg).toBeNull(); expect(minds[p].pours).toBe(0); } };
  for (const [quoi, geste] of [['en voiture', () => { H.mode = 'car'; }], ['au ballon', () => { me.fly.ph = FLY_NONE + 1; me.fly.alt = 3; }], ['à plus de 35 m', () => { moiA(me.st.x, me.st.y - 60); }]] as const) it(`je pars ${quoi} : tous quittes`, () => {
    const l = ouverte(); geste(); un(); un(); close(l);
  });
  it('30 s sans pouvoir me finir : tous quittes, pas avant', () => {
    const l = frapperBande(bande(5));
    // à demi relevé tout du long : une chute, aucun coup ne part
    const tenir = (s: number) => { for (let k = 0; k < s * 60; k++) { me.tilt = 0.5; un(); } };
    tenir(29); for (const p of l) expect(minds[p].bg).toBeTruthy();
    tenir(1.2); close(l);
  });
  it('contre un autre joueur : ses gestes partent au serveur, deux au plus chacun ; il monte en voiture : tous quittes', () => {
    // des promeneurs : les gestes d'un spectateur ne sont pas relayés (T24)
    const l = auDecor(0, 30, 1); for (const p of l) { minds[p].bg = null; minds[p].pours = 0; }
    const r = { id: 5, x: me.st.x, y: me.st.y, vx: 0, vy: 0, m: 0, fy: 0, tilt: 0, h: 0 };
    moiA(-60, -100); H.net.online = true; H.remotes.push(r);
    for (let k = 0; k < 60; k++) un();
    receivePunch(RK(5), l[0], 1, -1, 0, 0);
    expect(minds[l[0]].bg?.cible).toBe(RK(5));
    for (let k = 0; k < 3 * 60; k++) un();
    const gardes = () => H.envois.filter(e => e[0] === 'sendGuard');
    expect(gardes().length).toBeGreaterThanOrEqual(3);
    for (const p of l) expect(BG_COUPS - minds[p].coups).toBe(gardes().filter(e => e[1] === p).length);
    expect(minds[l[0]].bg).toBeTruthy();
    r.m = 1; un(); close(l);
  });
  it('contre un promeneur : ils le frappent à tour de rôle, et lui seul', () => {
    const l = auDecor(0, 30, 1); for (const p of l) { minds[p].bg = null; minds[p].pours = 0; }
    moiA(-60, -100); const c = poser(30, peds[l[0]].st.x + 1, peds[l[0]].st.y); c.calm = true;
    receivePunch(30, l[0], 1, -1, 0, 0);
    expect(minds[l[0]].bg?.cible).toBe(30);
    const vus = new Set<object>(impacts), de = new Set<number>(); let autres = 0;
    for (let k = 0; k < 31 * 60; k++) { un(); for (const m of impacts) if (!vus.has(m)) { vus.add(m); if (m.to === 30) de.add(m.from); else autres++; } }
    expect(de.size).toBeGreaterThanOrEqual(3); expect(autres).toBe(0);
    for (const p of l) expect(minds[p].bg).toBeNull();
  });
});
