// T745 (docs/lieux/devantures-hd.md) : Land&Donkeys, rue d'Amsterdam, première adresse du métier `boulangerie` au soleil et sous un autre nom. Les paquets publiés, sans rendu.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = nom => ZONES.find(z => z.nom === nom), adresse = (nom, cle) => zone(nom).pres.find(p => p.cle === cle);
// T749 : un intérieur à part n'a plus ni métier ni pièces : les essais du métier le passent
const special = aPart('amsterdam', 'singes'), paulos = ['havre', 'malesherbes'].filter(n => !aPart(n, 'paulino'));
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);
const SOLEIL = [-0.92, -0.39], normales = m => { const a = m.att.normal.a, r = []; for (let i = 0; i < a.length; i += 3) r.push([a[i], a[i + 1], a[i + 2]]); return r; };
const versSoleil = ([x, , z]) => x * SOLEIL[0] - z * SOLEIL[1];

describe('T745 : Land&Donkeys, rue d’Amsterdam', () => {
  let ici, autres, metier, cat;
  beforeAll(async () => { cat = adresse('amsterdam', 'singes'); metier = (await lire(paquetMetier('boulangerie'))).q; ici = await lire(paquetPres('amsterdam', cat)); autres = await Promise.all(paulos.map(async n => (await lire(paquetPres(n, adresse(n, 'paulino')))).q)); });
  it('tient ses plafonds, avec son métier ou à part', () => { expect(cat.metier).toBe(special ? undefined : 'boulangerie'); expect(refusPres(ici.q, special ? undefined : metier)).toBe(''); });
  it.skipIf(special)('garnie, au métier', () => {
    expect(poses(ici.q, metier)).toBeLessThanOrEqual(PRES.TRIANGLES); expect(poses(ici.q, metier)).toBeGreaterThan(5300); expect(ici.octets).toBeLessThan(100000);
  });
  it.skipIf(special)('sa vitrine n’est celle d’aucun Paulo : ni baguette ni gradin, les tartes d’abord, posées en hauteur', () => {
    const vitrine = q => q.pieces.filter(([, , d, z]) => d > -1 && z < 1), v = vitrine(ici.q), tartes = l => l.filter(([n]) => n.startsWith('tarte')).length;
    expect(v.filter(([n]) => /baguettes|gradin/.test(n))).toEqual([]); for (const q of autres) { expect(vitrine(q).some(([n]) => /baguettes|gradin/.test(n))).toBe(true); expect(tartes(v)).toBeGreaterThan(tartes(vitrine(q))); }
    for (const [nom, , , z] of v) expect(z, nom).toBeGreaterThanOrEqual(0.5);   // le bas de la glace est à 0,41 : rien ne se cache derrière
  });
  it.skipIf(special)('B1231 : les miches de la marche basse sont devant la contremarche, pas dedans', () => {
    const basses = ici.q.pieces.filter(([n, , d, z]) => /^miche/.test(n) && d > -0.46 && z < 0.55); expect(basses.length).toBeGreaterThanOrEqual(3);
    for (const [nom, s, d, , a = 0] of basses) { const p = metier.mailles.find(m => m.nom === nom).att.position.a, r = a * Math.PI / 180; let fond = 9; for (let i = 0; i < p.length; i += 3) fond = Math.min(fond, d - p[i] * Math.sin(r) + p[i + 2] * Math.cos(r)); expect(fond, `${nom} à ${s}`).toBeGreaterThan(-0.46); }
  });
  it.skipIf(special)('B1087 : la façade est au soleil, la salle et ses pièces rondes lui tournent le dos', () => {
    expect(cat.nx * SOLEIL[0] + cat.ny * SOLEIL[1]).toBeGreaterThan(0.9);
    const [dehors, salle] = ici.q.mailles, part = l => l.filter(n => versSoleil(n) > 0.05).length / l.length;
    expect(part(normales(dehors))).toBeGreaterThan(0.5); expect(part(normales(salle))).toBeLessThan(0.02);
    for (const [nom, , , , a = 0] of ici.q.pieces.filter(([n]) => n !== 'caisse')) expect(Math.cos(a * Math.PI / 180), `${nom} à ${a}°`).toBeLessThan(0);
  });
  it.skipIf(special)('le dehors prend le gain du soleil, pas celui de l’ombre des deux Paulo', () => {
    const coul = q => q.mats.find(m => m.nom.startsWith('z-pres-') && !m.nom.endsWith('-v')).coul[0]; for (const q of autres) expect(coul(ici.q) / coul(q)).toBeLessThan(0.4);
  });
  it('la devanture simple s’efface derrière elle, et n’est pas retirée du paquet', async () => {
    const { q } = await lire(zone('amsterdam')), coupees = q.mailles.filter(m => m.coupes?.some(([cle]) => cle === 'pres/singes'));
    expect(coupees.map(m => m.nom)).toEqual(expect.arrayContaining(['amsterdam-boutiques-soleil', 'amsterdam-boutiques-verre', 'amsterdam-boutiques-relief']));
    for (const m of coupees) for (const [cle, n] of m.coupes) if (cle === 'pres/singes') expect(n).toBeGreaterThan(0);
  });
});
