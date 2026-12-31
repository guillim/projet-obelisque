// T750 (docs/lieux/devantures-hd.md) : le métier `restaurant`, deuxième dedans partagé, et sa première adresse rue Vignon. Les paquets publiés, sans rendu.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const texte = f => fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8');
const lire = async f => { const t = texte(f); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const vignon = ZONES.find(z => z.nom === 'vignon'), adresse = vignon.pres.find(p => p.cle === 'marmite');
// T749 : un intérieur à part n'a plus ni métier ni pièces : les essais du métier le passent
const special = aPart('vignon', 'marmite');

describe('T750 : le restaurant, deuxième métier', () => {
  let ici, metier;
  const boite = nom => { const a = metier.q.mailles.find(m => m.nom === nom).att.position.a, r = [0, 1, 2].map(k => { let u = 1e9, v = -1e9; for (let i = k; i < a.length; i += 3) { u = Math.min(u, a[i]); v = Math.max(v, a[i]); } return [u, v]; }); return r; };
  const tri = m => m.idx.length / 3;
  beforeAll(async () => { metier = await lire(paquetMetier('restaurant')); ici = await lire(paquetPres('vignon', adresse)); });
  it('tient ses plafonds, avec son métier ou à part', () => { expect(adresse.metier).toBe(special ? undefined : 'restaurant'); expect(refusPres(ici.q, special ? undefined : metier.q)).toBe(''); });
  it.skipIf(special)('pas vidée pour tenir ses plafonds', () => {
    const n = ici.q.mailles.reduce((s, m) => s + tri(m), 0) + ici.q.pieces.reduce((s, [nom]) => s + tri(metier.q.mailles.find(m => m.nom === nom)), 0);
    expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(5500); expect(ici.octets + metier.octets).toBeLessThan(400000);
  });
  it.skipIf(special)('se lit comme un restaurant : tables mises, chaises, verres, bouteilles, lumières', () => {
    const n = r => ici.q.pieces.filter(([nom]) => r.test(nom)).length;
    expect(n(/^table-/)).toBeGreaterThanOrEqual(4); expect(n(/^couvert-/)).toBeGreaterThanOrEqual(n(/^table-/)); expect(n(/^chaise$/)).toBeGreaterThanOrEqual(3);
    expect(n(/^(suspension|applique)$/)).toBeGreaterThanOrEqual(4); expect(n(/^bouteille/)).toBeGreaterThanOrEqual(2);
  });
  it.skipIf(special)('chaque couvert est posé sur une table, à sa hauteur et sans en dépasser', () => {
    const tables = ici.q.pieces.filter(([nom]) => /^table-/.test(nom));
    for (const [nom, s, d, z] of ici.q.pieces.filter(([n]) => /^couvert-/.test(n))) {
      const t = tables.find(([n, u, v]) => { const b = boite(n); return Math.abs(s - u) < b[0][1] && Math.abs(d - v) < b[2][1]; });
      expect(t, `${nom} à ${s}, ${d}`).toBeTruthy(); expect(z - t[3] - boite(t[0])[1][1], nom).toBeCloseTo(0, 1);
    }
  });
  // B1231 : la sonde des intérieurs avait trouvé ces deux tables ; poses du paquet publié
  it.skipIf(special)('B1231 : bouteille et épices à côté des couverts, table nappée devant la banquette', () => {
    const points = (nom, s, d, z, a = 0) => { const p = metier.q.mailles.find(m => m.nom === nom).att.position.a, c = Math.cos(a * Math.PI / 180), k = Math.sin(a * Math.PI / 180), r = []; for (let i = 0; i < p.length; i += 3) r.push([s + p[i] * c + p[i + 2] * k, d - p[i] * k + p[i + 2] * c, z + p[i + 1]]); return r; };
    const pres = ici.q.pieces.filter(([, s, d]) => Math.hypot(s - 2.92, d + 0.64) < 0.4), couverts = pres.filter(([n]) => /^couvert-/.test(n)).flatMap(p => points(...p)), poses = pres.filter(([n]) => /^(bouteille|epices)$/.test(n));
    expect(poses.map(([n]) => n).sort()).toEqual(['bouteille', 'epices']);
    for (const p of poses) { let e = 9; for (const [x, y] of points(...p)) for (const [u, v] of couverts) e = Math.min(e, Math.hypot(x - u, y - v)); expect(e, p[0]).toBeGreaterThan(0.015); }
    const nappees = ici.q.pieces.filter(([n, , d]) => n === 'table-nappe' && d < -1.5); expect(nappees.length).toBeGreaterThan(0);
    for (const t of nappees) expect(Math.min(...points(...t).map(([, d]) => d)), `table à ${t[1]}`).toBeGreaterThan(-2.44);   // face de la banquette
  });
  it('la devanture simple s\'efface derrière elle et reste dans le paquet du lieu', async () => {
    const { q } = await lire(vignon), n = q.mailles.filter(m => m.coupes?.some(([c, k]) => c === 'pres/marmite' && k > 0)).map(m => m.nom);
    expect(n).toEqual(expect.arrayContaining(['vignon-boutiques-ombre2', 'vignon-boutiques-verre', 'vignon-mobilier2']));
  });
  it('le métier de la boulangerie n\'a pas bougé d\'un octet', () => {
    const t = fs.readdirSync(new URL('../public/zones/', import.meta.url)).includes('metier-boulangerie-v1.txt') && fs.readFileSync(new URL('../public/zones/metier-boulangerie-v1.txt', import.meta.url));
    if (t) expect(createHash('sha256').update(t).digest('hex')).toBe('d5270eb3cfe92b58ba96580e34966d62119b9ee09ce31e6ace59685097561080');
  });
});
