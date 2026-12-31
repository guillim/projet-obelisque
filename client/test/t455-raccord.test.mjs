// T455 : le boulevard Haussmann vers l'ouest, derrière une seconde porte du lieu `haussmann`. Chaque paquet montre de l'autre ses
// triangles et son sol, s'arrête 7 m après la porte ; l'angle nord-ouest du carrefour reste fermé, et des gens s'asseyent au square.
import { beforeAll, describe, expect, it } from 'vitest';
import { asseoir } from '@shared/comportements/assis';
import { CAR_CIRCLE_R } from '@shared/car';
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { boiteAire, dansZone, ZONES } from '@shared/zones';
import { defautsChaine } from './lieu/chaine.mjs';
import { charger, lignee, preparer } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

// `louvre`, carrossable derrière un lieu à pied : ses voitures garées (`vie.garees`, comptées par lieu-banc.mjs) l'y autorisent
const garees = nom => nom === 'louvre';
let B, A, E, n;
// T673, T684, T709 : les deux seuls défauts admis du catalogue (test/lieu/exceptions.mjs, `malesherbes` et `vignon`, « sansPlace »)
const defauts = zones => defautsChaine(zones, garees).filter(d => !/^(malesherbes|vignon) : sansPlace de madeleine/.test(d));
/** Point du jeu à `s` m après la porte (vers l'ouest) et `t` m à droite de l'axe (vers le nord) ; et l'inverse. */
const jeu = (t, s) => [A.cat.x + n[0] * s + n[1] * t, A.cat.y + n[1] * s - n[0] * t];
const local = (x, y) => { const a = x - A.cat.x, b = y - A.cat.y; return [a * n[1] - b * n[0], a * n[0] + b * n[1]]; };
const COUPE = 7;
const lire = (p, noms, t, s, f) => sol(p, noms, ...jeu(t, s), f);
beforeAll(async () => { [B, A, E] = await Promise.all(['haussmann', 'augustin', 'opera'].map(charger)); n = [A.cat.nx, A.cat.ny]; });

describe('T455 : le boulevard et sa suite vers l’ouest', () => {
  it('au changement de sol, chaussée et trottoirs ont la même hauteur et la même clarté en moyenne, porte ouverte ou fermée (témoin : chaussée contre trottoir)', () => {
    const route = [-5, -3, -1, 1, 3, 5], trottoir = [-13, -12.5, -11, 12, 12.5], clarte = (p, noms, s, T, f) => T.reduce((r, t) => r + [0.3, 0.8, 1.3].reduce((q, d) => q + lire(p, noms, t, COUPE + s * d, f).clarte, 0) / 3, 0) / T.length;
    const vrai = ['haussmann-sol'];
    for (const [p, noms, f] of [[A.paquet, ['augustin-sol'], 'sol'], [B.paquet, ['loin-augustin-sol'], 'loin-augustin-sol']]) {
      for (const t of [...route, ...trottoir]) expect(lire(p, noms, t, COUPE + 0.1, f).h, `${noms} ${t}`).toBeCloseTo(lire(B.paquet, vrai, t, COUPE - 0.1).h, 2);
      for (const T of [route, trottoir]) expect(Math.abs(clarte(p, noms, 1, T, f) / clarte(B.paquet, vrai, -1, T) - 1), `${noms} ${T}`).toBeLessThan(0.09);
      expect(Math.abs(clarte(p, noms, 1, route, f) / clarte(B.paquet, vrai, -1, trottoir) - 1)).toBeGreaterThan(0.12);
    }
  });
  it('chaque paquet s’arrête à la même ligne : ni sol de l’un sous celui de l’autre, ni vide entre eux', () => {
    for (let t = -13; t <= 9; t++) {
      expect(lire(B.paquet, ['haussmann-sol'], t, COUPE + 0.2), `${t}`).toBeNull(); expect(lire(A.paquet, ['augustin-sol'], t, COUPE - 0.2), `${t}`).toBeNull();
      expect(lire(B.paquet, ['haussmann-sol'], t, COUPE - 0.02), `${t}`).toBeTruthy(); expect(lire(A.paquet, ['augustin-sol'], t, COUPE + 0.02), `${t}`).toBeTruthy();
    }
  });
  it('les deux vues lointaines sont faites des triangles de l’autre paquet, sommet pour sommet (témoin : décalés de 10 cm, non)', () => {   // T559 : le bout est du boulevard, lieu `opera`, est dans le parent en vue lointaine
    const cle = (x, y, z) => `${Math.round(x * 50)} ${Math.round(y * 50)} ${Math.round(z * 50)}`, plan = m => /^z-(mur|magasin)/.test(m.mat);
    for (const [ici, prefixe, la] of [[B.paquet, 'loin-augustin-', A.paquet], [A.paquet, 'repli-', B.paquet]]) {
      const vrais = new Set();
      for (const m of la.mailles) if (!m.nom.startsWith('loin-') || m.nom.startsWith('loin-opera-')) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) vrais.add(cle(P[i], P[i + 1], P[i + 2])); }
      let vus = 0, faux = 0, tous = 0;
      for (const m of ici.mailles) if (m.nom.startsWith(prefixe) && plan(m)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) { tous++; vus += vrais.has(cle(P[i], P[i + 1], P[i + 2])); faux += vrais.has(cle(P[i] + 0.1, P[i + 1], P[i + 2] + 0.1)); } }
      expect(tous, prefixe).toBeGreaterThan(300); expect(vus / tous, prefixe).toBeGreaterThan(0.99); expect(faux / tous, prefixe).toBeLessThan(0.1);
    }
  });
  it('on marche du carrefour à l’église et au square ; l’angle nord-ouest reste derrière la barrière (témoin : sans les boîtes de T455, la porte est hors d’atteinte)', () => {
    const b = preparer(B.cat, B.paquet), a = preparer(A.cat, A.paquet), en = (k, t, s) => k.g[k.G.c(...jeu(t, s))];
    for (const t of [-12, -5, 0, 5, 12]) { expect(en(b, t, -1.5), `boulevard ${t}`).toBe(2); expect(en(a, t, 1.5), `suite ${t}`).toBe(2); }
    for (const [t, s] of [[0, 60], [0, 250], [0, 450], [-30, 200], [75, 495], [90, 520]]) expect(en(a, t, s), `${t} ; ${s}`).toBe(2);
    for (const [t, s] of [[9, -48], [12, -50]]) expect(en(b, t, s), `angle ${t} ; ${s}`).not.toBe(2);
    const court = { ...B.cat, aire: B.cat.aire.filter(q => local(q[0], q[1])[1] > -40 ? false : true) };
    expect(court.aire.length).toBeLessThan(B.cat.aire.length);
    expect(defauts(ZONES.map(z => z.nom === 'haussmann' ? court : z))).toEqual([expect.stringMatching(/^augustin : porte hors/)]);
  });
  it('ce qu’un lieu dessine à la place de son voisin se cache quand le voisin est là : chaque pièce est nommée au catalogue', async () => {
    const L = await Promise.all(ZONES.filter(z => z.parent && ZONES.some(p => p.nom === z.parent && p.parent)).map(z => charger(z.nom))), oublis = (z, repli) => z.paquet.mailles.map(m => m.nom).filter(m => m.startsWith('repli-') && !repli.includes(m));
    expect(L.map(z => z.cat.nom)).toEqual(expect.arrayContaining(['augustin', 'havre', 'haussmann']));
    for (const z of L) {
      // T709 : `vignon` n'a pas de `repli` (ses vues sont dans ses annexes) : son paquet ne doit alors en contenir aucun
      const repli = z.cat.repli ?? []; expect(oublis(z, repli), z.cat.nom).toEqual([]); if (repli.length) expect(oublis(z, repli.slice(1)).length).toBe(1);
      const p = await charger(z.cat.parent);
      // les vues d'une annexe se cachent d'elles-mêmes (T600) : seules celles du paquet principal sont à nommer
      const loin = p.paquet.mailles.filter(m => m.nom.startsWith(`loin-${z.cat.nom}-`)), oublies = loin.filter(m => !m.annexe).map(m => `zone-${p.cat.nom}-${m.nom}`).filter(m => !z.cat.remplace.includes(m));
      // T709 : `tronchet` montre la rue Vignon avec ses propres façades (`garde`) : aucune vue lointaine, sa barrière dans l'annexe (T714 : et ses rez-de-chaussée peints, `loin-vignon-bande`, dans l'annexe aussi)
      if (z.cat.nom === 'vignon') expect([loin.filter(m => !m.annexe).length, p.paquet.mailles.filter(m => m.nom === 'porte-vignon').length]).toEqual([0, 1]);
      // `pepiniere` (T708) : sa vue de loin est le front du boulevard lui-même, coupé quand elle est là, sans pièce `loin-`
      // `mathurins` (T710) : de même, le bout fermé de la rue Tronchet
      else if (['pepiniere', 'mathurins'].includes(z.cat.nom)) expect(p.paquet.mailles.some(m => (m.coupes ?? []).some(c => c[0] === z.cat.nom && c[1] > 0) || m.otes?.[z.cat.nom] > 0), z.cat.nom).toBe(true); else expect(loin.length, z.cat.nom).toBeGreaterThan(z.cat.nom === 'lazare' ? 0 : 1);
      expect(oublies, z.cat.nom).toEqual([]);
    }
  });
  it('une voiture va du bout est du boulevard à l’église sans buter sur la jointure de deux boîtes, où il lui faut deux rayons de recouvrement (témoin : 1,5 m, elle bute)', () => {
    const aires = [B, A, E].flatMap(z => z.cat.aire), bute = L => { const boites = L.map(boiteAire), r = []; for (let s = -500; s <= 500; s += 0.25) if (!dansZone(...jeu(0, s), CAR_CIRCLE_R, boites)) r.push(s); return r; };
    expect(bute(aires)).toEqual([]);
    // la boîte du carrefour (demi-longueur 15,5 m, centrée 53,5 m avant la porte), raccourcie de 3 m côté porte
    const k = aires.findIndex(b => Math.abs(local(b[0], b[1])[1] + 53.5) < 0.5 && Math.abs(b[2] - 15.5) < 0.1); expect(k).toBeGreaterThan(-1);
    const court = aires.map((b, i) => i === k ? [b[0] - n[0] * 1.5, b[1] - n[1] * 1.5, b[2] - 1.5, b[3], b[4]] : b);
    expect(bute(court).length).toBeGreaterThan(0);
  });
  it('les portes du boulevard se cachent l’une à l’autre (témoin : l’angle nord-ouest ouvert, celle du Havre se voit)', () => {
    expect(defauts(ZONES)).toEqual([]);
    const [x, y] = jeu(4, -56), ouvert = ZONES.map(z => z.nom === 'haussmann' ? { ...z, aire: [...z.aire, [x, y, 13, 16, 14.2]] } : z);
    expect(defauts(ouvert).join()).toMatch(/porte à \d+ m de celle/);
  });
  it('au square, des gens sur les bancs simples, adossés, deux au plus par banc (témoin : sans la note du banc, personne)', () => {
    const sim = () => ({ ...A.paquet.sim, solides: A.paquet.sim.solides.map(q => ({ kind: 'box', ...q })) }), vie = A.paquet.vie, l = asseoir(sim(), vie, []);
    expect(l.length).toBeGreaterThan(4);
    for (const p of l) { const b = vie.mobilier.filter(m => m[0] === 'banc').find(m => Math.hypot(m[1] - p.x, m[2] - p.y) < 0.6); expect(b).toBeTruthy(); expect(Math.cos(p.h - b[3])).toBeGreaterThan(0.99); }
    expect(asseoir(sim(), { mobilier: vie.mobilier.filter(m => m[0] !== 'banc') }, []).length).toBe(0);
  });
  it('un serveur du niveau d’avant (5) laisse la suite fermée, et le contrôle l’ouvre par ses parents', () => {
    const permis = z => ZONES.filter(c => niveauZones({ z }) >= c.proto).map(c => c.nom);
    expect(permis(5)).not.toContain('augustin'); expect(permis(5)).toContain('havre'); expect(permis(ZONES_PROTO)).toContain('augustin');
    expect(lignee(A.cat).map(z => z.nom)).toEqual(['royale', 'madeleine', 'tronchet', 'haussmann', 'augustin']);
  });
});
