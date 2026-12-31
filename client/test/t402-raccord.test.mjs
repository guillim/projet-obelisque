// T402 : la rue du Havre derrière le boulevard Haussmann. La porte est en biais (cap 124,7°) ; chaque paquet montre de l'autre les
// triangles mêmes et le sol même de son paquet, et s'arrête à la porte.
import { beforeAll, describe, expect, it } from 'vitest';
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { ZONES } from '@shared/zones';
import { charger, lignee, preparer } from './lieu/index.mjs';
import { maille, sol } from './lieu/raccord.mjs';

let B, H, n;
/** Point du jeu à `s` m après la porte et `t` m à droite de l'axe de la rue ; et l'inverse. */
const jeu = (t, s) => [H.cat.x + n[0] * s + n[1] * t, H.cat.y + n[1] * s - n[0] * t];
const local = (x, y) => { const a = x - H.cat.x, b = y - H.cat.y; return [a * n[1] - b * n[0], a * n[0] + b * n[1]]; };
/** T442 : le sol change de paquet 7 m après la porte : le passage piéton et son refuge, à cheval sur elle, sont tout entiers au boulevard. */
const COUPE = 7;
const lire = (p, noms, t, s, dedans) => sol(p, noms, ...jeu(t, s), dedans);
beforeAll(async () => { [B, H] = await Promise.all(['haussmann', 'havre'].map(charger)); n = [H.cat.nx, H.cat.ny]; });

describe('T402 : le boulevard et la rue du Havre', () => {
  it('à la porte, chaussée et trottoirs ont la même hauteur et la même clarté en moyenne, porte ouverte ou fermée (témoin : chaussée contre trottoir)', () => {
    const route = [-4, -3, -2, -1, 0, 5], trottoir = [-8, -8.5, 9, 9.5], clarte = (p, noms, s, T, f) => T.reduce((r, t) => r + [0.3, 0.8, 1.3].reduce((q, d) => q + lire(p, noms, t, COUPE + s * d, f).clarte, 0) / 3, 0) / T.length;
    const vrai = ['haussmann-sol'];
    for (const [p, noms, f] of [[H.paquet, ['havre-sol'], 'sol'], [B.paquet, ['loin-havre-sol'], 'loin-havre-sol']]) {
      for (const t of [...route, ...trottoir]) expect(lire(p, noms, t, COUPE + 0.1, f).h, `${noms} ${t}`).toBeCloseTo(lire(B.paquet, vrai, t, COUPE - 0.1).h, 2);
      for (const T of [route, trottoir]) expect(Math.abs(clarte(p, noms, 1, T, f) / clarte(B.paquet, vrai, -1, T) - 1), `${noms} ${T}`).toBeLessThan(0.07);
      expect(Math.abs(clarte(p, noms, 1, route, f) / clarte(B.paquet, vrai, -1, trottoir) - 1)).toBeGreaterThan(0.1);
    }
  });
  it('chaque paquet s’arrête à la même ligne, 7 m après la porte : aucun sol de l’un sous celui de l’autre, et pas de vide entre eux', () => {
    for (let t = -9; t <= 9; t++) {
      expect(lire(B.paquet, ['haussmann-sol'], t, COUPE + 0.2), `${t}`).toBeNull(); expect(lire(H.paquet, ['havre-sol'], t, COUPE - 0.2), `${t}`).toBeNull();
      expect(lire(B.paquet, ['haussmann-sol'], t, COUPE - 0.02), `${t}`).toBeTruthy(); expect(lire(H.paquet, ['havre-sol'], t, COUPE + 0.02), `${t}`).toBeTruthy();
    }
  });
  it('T442 : le passage piéton de la porte est peint par le boulevard seul, d’un trait (témoin : plus loin, la rue peint les siens)', () => {
    const peints = (p, a, b) => { let k = 0; for (const m of p.mailles) if (/-peinture-/.test(m.nom)) { const P = m.att.position.a, I = m.idx.a ?? m.idx; for (let i = 0; i < I.length; i += 3) { const c = [0, 1, 2].map(j => local(P[3 * I[i + j]], -P[3 * I[i + j] + 2])), t = (c[0][0] + c[1][0] + c[2][0]) / 3, s = (c[0][1] + c[1][1] + c[2][1]) / 3; k += Math.abs(t) < 9 && s > a && s < b; } } return k; };
    expect(peints(H.paquet, -4, COUPE)).toBe(0); expect(peints(B.paquet, -4, COUPE)).toBeGreaterThan(0); expect(peints(H.paquet, COUPE, 200)).toBeGreaterThan(5);
  });
  it('les deux vues lointaines sont faites des triangles de l’autre paquet, sommet pour sommet, horloge comprise (témoin : décalés de 10 cm, non)', () => {
    const cle = (x, y, z) => `${Math.round(x * 50)} ${Math.round(y * 50)} ${Math.round(z * 50)}`, plan = m => ['z-mur', 'z-mur-dos', 'z-mur-ombre', 'z-mur-b', 'z-mur-dos-b', 'z-magasin', 'z-magasin-soleil'].includes(m.mat);
    for (const [ici, prefixe, la, sens] of [[B.paquet, 'loin-havre-', H.paquet, 1], [H.paquet, 'repli-', B.paquet, -1]]) {
      const vrais = new Set(), hors = m => m.nom.startsWith('loin-') || m.nom === 'porte';
      for (const m of la.mailles) if (!hors(m)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) vrais.add(cle(P[i], P[i + 1], P[i + 2])); }
      let vus = 0, faux = 0, tous = 0, derriere = 0, vieux = 0;
      for (const m of ici.mailles) if (m.nom.startsWith(prefixe) && plan(m)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) { tous++; const bon = vrais.has(cle(P[i], P[i + 1], P[i + 2])); vus += bon; vieux += !bon && sens < 0 && P[i] > 14 && P[i] < 30 && -P[i + 2] > 869 && -P[i + 2] < 952; faux += vrais.has(cle(P[i] + 0.1, P[i + 1], P[i + 2] + 0.1)); derriere += local(P[i], -P[i + 2])[1] * sens < -8; } }
      expect(tous, prefixe).toBeGreaterThan(300);
      // T726 : `havre` n'est pas rebâti (son relevé n'est pas sur la machine) : 18 sommets des maisons d'angle des rues Vignon et des Mathurins, derrière le boulevard, sont ceux d'avant
      expect(vieux, prefixe).toBeLessThanOrEqual(18); expect((vus + vieux) / tous, prefixe).toBeGreaterThan(0.99); expect(faux / tous, prefixe).toBeLessThan(0.1); expect(derriere, prefixe).toBe(0);
    }
    // le cadran, entier : tout ce qu'en a le paquet de la gare et que la rue peut voir, à la même place
    const cadran = (p, noms) => { let k = 0; for (const m of p.mailles) if (noms.test(m.nom)) { const P = m.att.position.a; for (let i = 0; i < P.length; i += 3) { const [t, s] = local(P[i], -P[i + 2]); k += Math.hypot(t - 0.5, P[i + 1] - 28.5) < 2.2 && s > 212 && s < 215; } } return k; };
    const vrai = cadran(H.paquet, /^havre-(pierre|volumes)/); expect(vrai).toBeGreaterThan(30); expect(cadran(B.paquet, /^loin-havre-volumes/) / vrai).toBeGreaterThan(0.6);
  });
  it('l’atlas des façades du boulevard est celui de la gare : la vue lointaine lit les mêmes pièces', () => {
    for (const t of ['facade', 'facade-m']) { const [a, b] = [B, H].map(k => k.paquet.tex.find(q => q.nom === t)); expect(a.data.length, t).toBe(b.data.length); expect(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)), t).toBe(0); }
  });
  it('on marche du boulevard à la gare, la porte n’est plus barrée de potelets (témoin : derrière un front, non)', () => {
    const b = preparer(B.cat, B.paquet), h = preparer(H.cat, H.paquet), en = (k, t, s) => k.g[k.G.c(...jeu(t, s))];
    for (const t of [-8, -5, 0, 5, 9]) { expect(en(b, t, -1), `boulevard ${t}`).toBe(2); expect(en(h, t, 1), `rue ${t}`).toBe(2); }
    for (const [t, s] of [[0, 60], [0, 130], [-10, 190], [-150, 190]]) expect(en(h, t, s), `${t} ; ${s}`).toBe(2);
    expect(en(h, -14, 40)).not.toBe(2); expect(en(b, 14, -2)).not.toBe(2);
    for (const k of [B, H]) for (const q of k.paquet.sim.solides) { const [t, s] = local(q.x, q.y); expect(t > -5 && t < 6.5 && Math.abs(s) < 4 || k === H && s < -0.2, `${k.cat.nom} ${q.tag} ${q.x} ${q.y}`).toBe(false); }
  });
  it('un serveur du niveau d’avant (4) laisse la rue fermée, et le contrôle l’ouvre par ses parents', () => {
    const permis = z => ZONES.filter(c => niveauZones({ z }) >= c.proto).map(c => c.nom);
    expect(permis(4)).not.toContain('havre'); expect(permis(4)).toContain('haussmann'); expect(permis(ZONES_PROTO)).toContain('havre');
    expect(lignee(H.cat).map(z => z.nom)).toEqual(['royale', 'madeleine', 'tronchet', 'haussmann', 'havre']);
  });
});
