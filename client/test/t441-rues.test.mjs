// T441 : à la porte entre deux rues d'une chaîne, celle où l'on entre est déjà peuplée. Vrais paquets de la rue Tronchet, du boulevard et de
// la rue du Havre, vraie foule, vraie règle d'affichage ; seuls le moteur des zones et le dessin sont remplacés.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const M = vi.hoisted(() => ({ vies: [], crowd: null, rendus: [] }));
vi.mock('../src/zones/zones', () => ({ rangsGarees: () => [], viesOuvertes: () => M.vies }));
vi.mock('../src/jeu/foule', () => ({ rendrePassants: r => M.rendus.push(...r) }));
vi.mock('../src/jeu/foule-memoire', () => ({ grouperPassants() {}, oublierPassants() {} }));
vi.mock('../src/jeu/monde', () => ({ AI_N: 0, cars: [], parked: [], DT: 1 / 60, concertView: { sol() {} }, get crowd() { return M.crowd; }, fleetColors: [], fleet: { set() {}, fond() {} } }));
import { readFileSync } from 'node:fs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeCrowd } from '@shared/concert';
import { asseoir, ASSIS_RUE } from '@shared/comportements/assis';
import { garer, peupler, reserver, tenue, ZGENS_N } from '@shared/comportements/vie-zones';
import { humeur } from '@shared/foule-humeur';
import { nomPaquet, ZONES } from '@shared/zones';
import { APPARAIT_D, DORT_M, imageVieZone, MONTRES, pasVieZone } from '../src/jeu/vie-zones';

const DT = 1 / 60, RUE = {}, NOMS = ['royale', 'madeleine', 'tronchet', 'haussmann', 'havre', 'opera'];
for (const nom of NOMS) {
  const cat = ZONES.find(z => z.nom === nom), p = lirePaquet(await decompresser(deBase64(readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat);
  const assis = asseoir(p.sim, p.vie, p.inst); garer(p.sim, p.vie, cat);
  RUE[nom] = { cat, p: { ...peupler(p.sim, p.vie, cat), assis } };
}
const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 2000);
const viser = (x, y, h) => { cam.position.set(x, 2.9, -y); cam.lookAt(x + Math.cos(h), 2.7, -(y + Math.sin(h))); };
const neuve = () => { M.vies = []; if (M.crowd) pasVieZone(); M.rendus.length = 0; M.crowd = reserver(addAmbient(makeCrowd(), [])); humeur(M.crowd); };
const presents = () => { const c = M.crowd, l = []; for (let i = c.amb.fin; i < c.n; i++) if (!c.out[i] && c.monte[i] > 0) l.push(i); return l; };
const pres = (x, y, r, rue) => presents().filter(i => tenue(M.crowd).de[i - M.crowd.amb.fin] === rue.p && Math.hypot(M.crowd.hx[i] - x, M.crowd.hy[i] - y) < r).length;
const image = () => { pasVieZone(); if (M.vies.length) stepAmbient(M.crowd, DT, [], false); imageVieZone(cam, DT); };

describe.each([['royale', 'madeleine'], ['madeleine', 'tronchet'], ['tronchet', 'haussmann'], ['haussmann', 'havre'], ['haussmann', 'opera']])('de %s à %s', (de, vers) => {
  const { cat } = RUE[vers], cap = Math.atan2(cat.ny, cat.nx), pt = d => [cat.x + cat.nx * d, cat.y + cat.ny * d];
  it('la rue suivante est peuplée quand on arrive à sa porte, et les deux ne montrent pas plus de monde qu\'une', () => {
    // T556 : 19 personnes à la porte de Tronchet venant de la Madeleine (avant T556 le seuil était 20) ; le témoin en a 0
    // T563 : 14 (le tirage des passants suit les solides des paquets, sans les vélos ; en tout 75 présents contre 74)
    // T570 : 11 à la porte d'opera, les solides des vitrines et des terrasses ayant changé le tirage
    neuve(); M.vies = [RUE[de].p]; viser(...pt(-45), cap); for (let i = 0; i < 120; i++) image();
    M.vies = [RUE[de].p, RUE[vers].p]; for (let i = 0; i < 180; i++) image();
    viser(...pt(0), cap); for (let i = 0; i < 120; i++) image();
    expect(pres(...pt(0), DORT_M, RUE[vers])).toBeGreaterThan(9); expect(presents().length).toBeLessThanOrEqual(MONTRES + 2 * ASSIS_RUE);
    // témoin : la règle d'avant, une rue à la fois
    neuve(); M.vies = [RUE[de].p]; for (let i = 0; i < 180; i++) image(); expect(pres(...pt(0), DORT_M, RUE[vers])).toBe(0);
  });
  it('aller et retour, la première rue se ferme puis revient : personne ne paraît d\'un coup, ne saute ni ne part sous les yeux', () => {
    neuve(); const c = M.crowd, f = c.amb.fin; let max = 0; const fautes = [];
    let avant = new Map();
    const pas = (d, h, v) => { M.vies = v; viser(...pt(d), h); image(); const [x, y] = pt(d), n = new Map(), t = tenue(c);
      for (const i of presents()) if (i < f + ZGENS_N) { const k = `${NOMS.findIndex(o => RUE[o].p === t.de[i - f])}:${t.qui[i - f]}`, D = Math.hypot(c.hx[i] - x, c.hy[i] - y), a = avant.get(k); n.set(k, [c.hx[i], c.hy[i], c.monte[i], D, i]);
        // T559 : à moins d'un mètre à plat, un corps est sous la caméra (2,9 m de haut, champ de 60°) : hors de l'image, comme le juge le moteur
        const dedans = D > 1 && Math.cos(Math.atan2(c.hy[i] - y, c.hx[i] - x) - h) > 0.9;
        if (a && Math.hypot(a[0] - c.hx[i], a[1] - c.hy[i]) > 0.1) fautes.push(`saut ${k}`); if (a && a[4] !== i) fautes.push(`change de place ${k}`);
        if (!a && dedans && c.monte[i] > 0.05) fautes.push(`paraît ${k} à ${D.toFixed(0)}`); if (!a && dedans && D < APPARAIT_D - 1) fautes.push(`sort du sol ${k} à ${D.toFixed(0)}`); }
      for (const [k, a] of avant) if (!n.has(k) && a[2] > 0.05 && v.includes(RUE[NOMS[+k.split(':')[0]]].p)) fautes.push(`part ${k} à ${a[3].toFixed(0)}`);
      expect(new Set([...n.keys()]).size).toBe(n.size); max = Math.max(max, n.size); avant = n; };
    const A = RUE[de].p, B = RUE[vers].p, V = 8 * DT; let d = -60;
    for (; d < -40; d += V) pas(d, cap, [A]);
    for (; d < 60; d += V) pas(d, cap, [A, B]);
    for (; d > 20; d -= V) pas(d, cap + Math.PI, [A, B]);
    for (; d > -60; d -= V) pas(d, cap + Math.PI, [A, B]);
    expect(fautes).toEqual([]); expect(max).toBeLessThanOrEqual(MONTRES);
    // la première se ferme : ses places sont rendues, l'autre ne bouge pas
    const tiens = presents().filter(i => tenue(c).de[i - f] === B).map(i => [i, c.hx[i]]);
    M.vies = [B]; pasVieZone(); expect(tenue(c).de.includes(A)).toBe(false); for (const [i, x] of tiens) expect([c.out[i], c.hx[i]]).toEqual([0, x]);
    expect(c.sieges ?? []).toEqual(B.assis); expect([c.amb.zone, c.amb.zone2]).toEqual([B.grille, undefined]);
    M.vies = []; pasVieZone(); expect([c.monte, c.loin, c.amb.zone, c.sieges]).toEqual([undefined, undefined, undefined, undefined]);
  });
});
