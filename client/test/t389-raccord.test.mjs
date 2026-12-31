// T389 : le boulevard derrière la rue Tronchet. Les deux paquets se rejoignent à la porte (y = 960) sans marche ni couture, la rue
// montre du boulevard les triangles mêmes de son paquet, et le boulevard redessine la rue aux cotes de la vraie.
import { beforeAll, describe, expect, it } from 'vitest';
import { niveauZones, ZONES_PROTO } from '@shared/proto';
import { ZONES } from '@shared/zones';
import { charger, lignee, preparer } from './lieu/index.mjs';
import { maille, moyenne, profil, sol } from './lieu/raccord.mjs';

const Y = 960;
let T, H;
/** Matière la plus fréquente sur un mètre en travers (une plaque d'usure change celle d'un texel). */
const matiere = (p, n, x, y) => { const c = [0, 0, 0]; for (let k = -4; k <= 4; k++) c[sol(p, n, x + k / 16, y).matiere]++; return c.indexOf(Math.max(...c)); };
beforeAll(async () => { [T, H] = await Promise.all(['tronchet', 'haussmann'].map(charger)); });

describe('T389 : la rue Tronchet et le boulevard', () => {
  it('à la porte, chaussée et trottoirs ont la même hauteur et la même matière, et la même clarté en moyenne, porte ouverte ou fermée (témoin : chaussée contre trottoir)', () => {
    const clarte = (p, n, y, xs) => xs.reduce((s, x) => s + moyenne(p, n, x, y), 0) / xs.length, vrai = ['tronchet-sol'];
    for (const [p, n] of [[H.paquet, ['haussmann-sol']], [T.paquet, ['loin-haussmann-sol']]]) {
      for (let x = -13; x <= 13; x += 0.5) {
        if (Math.abs(x + 7) < 0.6 || (x > 6.4 && x < 9.1)) continue;
        const a = sol(T.paquet, vrai, x, Y - 0.1), b = sol(p, n, x, Y + 0.1);
        expect(b, `x ${x}`).toBeTruthy(); expect(b.h, `x ${x}`).toBeCloseTo(a.h, 3); expect(matiere(p, n, x, Y + 0.1), `x ${x}`).toBe(matiere(T.paquet, vrai, x, Y - 0.1));
      }
      const route = [-5, -3, -1, 1, 3, 5], trottoir = [-12, -10, 10, 12];
      for (const xs of [route, trottoir]) expect(Math.abs(clarte(p, n, Y + 0.8, xs) / clarte(T.paquet, vrai, Y - 0.8, xs) - 1), `${n} ${xs}`).toBeLessThan(0.07);
      expect(Math.abs(clarte(p, n, Y + 0.8, route) / clarte(T.paquet, vrai, Y - 0.8, trottoir) - 1)).toBeGreaterThan(0.1);
    }
  });
  it('chaque paquet s’arrête à la porte : aucun sol de l’un sous celui de l’autre', () => {
    for (let x = -13; x <= 13; x += 1) { expect(sol(T.paquet, ['tronchet-sol'], x, Y + 0.3), `x ${x}`).toBeNull(); expect(sol(H.paquet, ['haussmann-sol'], x, Y - 0.3), `x ${x}`).toBeNull(); }
  });
  it('la rue montre du boulevard les triangles de son paquet : tour, magasin et façades, sommet pour sommet (témoin : décalés de 10 cm, non)', () => {
    const cle = (x, y, z) => `${Math.round(x * 50)} ${Math.round(y * 50)} ${Math.round(z * 50)}`; let tours = 0;
    for (const [mat, noms] of [['z-magasin', ['haussmann-magasins']], ['z-magasin-soleil', ['haussmann-magasin-soleil']], ['z-mur', ['haussmann-murs', 'loin-havre-mur', 'loin-augustin-mur']], ['z-mur-dos', ['haussmann-murs-dos', 'loin-havre-mur-dos', 'loin-augustin-mur-dos']]]) {
      const vrais = new Set(); for (const n of noms) { const P = maille(H.paquet, n).att.position.a; for (let i = 0; i < P.length; i += 3) vrais.add(cle(P[i], P[i + 1], P[i + 2])); }
      const P = maille(T.paquet, `loin-haussmann-${mat.slice(2)}`).att.position.a; let vus = 0, faux = 0;
      for (let i = 0; i < P.length; i += 3) { vus += vrais.has(cle(P[i], P[i + 1], P[i + 2])); faux += vrais.has(cle(P[i] + 0.1, P[i + 1], P[i + 2] + 0.1)); if (Math.hypot(P[i] + 0.1, -P[i + 2] - 1041.8) < 6 && P[i + 1] > 32) tours++; }
      expect(vus * 3 / P.length, mat).toBeGreaterThan(0.99); expect(faux * 3 / P.length, mat).toBeLessThan(0.1);
    }
    // le dôme de la tour d'angle, qui ferme la rue, en est
    expect(tours).toBeGreaterThan(50);
  });
  it('la rue vue du boulevard a les façades de la vraie, par tranche de 8 m (témoin : décalée de 2 m, non) et l’église au fond, dans l’axe', () => {
    const V = ['murs', 'murs-dos', 'murs-b', 'murs-dos-b'].map(v => `repli-${v}`), vrai = T.paquet.mailles.map(m => m.nom).filter(n => n.startsWith('tronchet-murs')); let communs = 0;
    for (const s of [-1, 1]) { const a = profil(H.paquet, V, s, 663, 957), b = profil(T.paquet, vrai, s, 663, 957); for (const [k, h] of a) if (b.has(k)) { communs++; expect(Math.abs(h - b.get(k)), `côté ${s}, y ${k * 8}`).toBeLessThan(0.6); } }
    expect(communs).toBeGreaterThan(12); expect(profil(H.paquet, V, 1, 663, 957, 2).size).toBe(0);
    const P = maille(H.paquet, 'repli-eglise').att.position.a; let faite = 0, x = NaN; for (let i = 0; i < P.length; i += 3) if (-P[i + 2] < 620 && P[i + 1] > faite) [faite, x] = [P[i + 1], P[i]];
    expect(faite).toBeCloseTo(36.2, 0); expect(Math.abs(x)).toBeLessThan(0.1);
  });
  it('on marche de la rue à la porte est du boulevard et jusqu’à la rue du Havre, fermée (l’est du boulevard, lieu « opera » : t559-raccord) (témoin : derrière un front, non)', () => {
    const t = preparer(T.cat, T.paquet), h = preparer(H.cat, H.paquet), en = (k, x, y) => k.g[k.G.c(x, y)];
    for (const [x, y] of [[-10, 959], [0, 959], [11, 959]]) expect(en(t, x, y), `${x} ; ${y}`).toBe(2);
    for (const [x, y] of [[-10, 961], [0, 961], [0, 1000], [60, 1037], [172, 1066], [200, 1073], [-20, 1040], [-41, 1060]]) expect(en(h, x, y), `${x} ; ${y}`).toBe(2);
    for (const [x, y] of [[20, 970], [-45, 1066], [-31.6, 1026.8], [206, 1074]]) expect(en(h, x, y), `${x} ; ${y}`).not.toBe(2);
  });
  it('un serveur du niveau d’avant (3) laisse le boulevard fermé, et le contrôle l’ouvre par ses parents', () => {
    const permis = z => ZONES.filter(c => niveauZones({ z }) >= c.proto).map(c => c.nom);
    expect(permis(3)).not.toContain('haussmann'); expect(permis(3)).toContain('tronchet'); expect(permis(ZONES_PROTO)).toContain('haussmann');
    expect(lignee(H.cat).map(z => z.nom)).toEqual(['royale', 'madeleine', 'tronchet', 'haussmann']);
  });
});
