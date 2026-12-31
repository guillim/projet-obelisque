// T900 (docs/lieux/devantures-hd.md) : Café Madeleine, Michel Croizel, Saint Jamais, rue Tronchet. Les paquets publiés, sans rendu.
// T749 : chacune peut devenir un intérieur à part ; on la cherche par sa clé, et les essais du métier sont alors passés.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = ZONES.find(z => z.nom === 'tronchet'), adresse = cle => zone.pres?.find(p => p.cle === cle);
const METIER = { madeleine: 'cafe', croizel: 'chocolatier', jamais: 'vetements' }, CLES = Object.keys(METIER);
const special = cle => aPart('tronchet', cle);
/** Triangles d'une adresse une fois ses pièces posées. */
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);
/** Étendue des sommets d'un paquet sur un axe du jeu (0 : vers la rue, 2 : le long de la rue, en -y). */
const etendue = (q, k) => { let a = Infinity, b = -Infinity; for (const m of q.mailles) { const p = m.att.position.a; for (let i = k; i < p.length; i += 3) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); } } return [a, b]; };

describe('T900 : trois devantures de la rue Tronchet', () => {
  const ici = {}, metier = {};
  beforeAll(async () => { for (const cle of CLES) { ici[cle] = await lire(paquetPres('tronchet', adresse(cle))); metier[cle] = (await lire(paquetMetier(METIER[cle]))).q; } });
  it.each(CLES)('%s tient ses plafonds, avec son métier ou à part', cle => {
    expect(adresse(cle).metier).toBe(special(cle) ? undefined : METIER[cle]);
    expect(refusPres(ici[cle].q, special(cle) ? undefined : metier[cle])).toBe('');
  });
  it.each(CLES.filter(c => !special(c)))('%s est garnie, pas vidée pour tenir le plafond', cle => {
    const n = poses(ici[cle].q, metier[cle]); expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(n).toBeGreaterThan(5000); expect(ici[cle].octets).toBeLessThan(200000);
  });
  it.each(['croizel', 'jamais'].filter(c => !special(c)))('%s : tout ce qui est posé est derrière la glace', cle => {
    expect(ici[cle].q.pieces.length).toBeGreaterThan(12); for (const [nom, , d] of ici[cle].q.pieces) expect(d, nom).toBeLessThan(-0.15);
  });
  it('la terrasse du café avance sur le trottoir, et ses tasses sont sur les guéridons', () => {
    expect(etendue(ici.madeleine.q, 0)[1]).toBeGreaterThan(adresse('madeleine').x + 1.2);
    if (!special('madeleine')) { const dehors = ici.madeleine.q.pieces.filter(p => p[2] > 0); expect(dehors.length).toBeGreaterThan(1); for (const [nom, , , z] of dehors) expect(z, nom).toBeCloseTo(0.85, 1); }
  });
  it('Croizel et Saint Jamais se touchent presque sans se recouvrir', () => {
    const jour = etendue(ici.croizel.q, 2)[0] - etendue(ici.jamais.q, 2)[1]; expect(jour).toBeGreaterThan(0); expect(jour).toBeLessThan(1);
  });
  it('les devantures simples du paquet du lieu s\'effacent derrière elles, terrasse comprise', async () => {
    const { q } = await lire(zone), coupees = cle => q.mailles.filter(m => m.coupes?.some(([c, n]) => c === `pres/${cle}` && n > 0)).map(m => m.nom);
    for (const cle of CLES) expect(coupees(cle), cle).toEqual(expect.arrayContaining(['tronchet-boutiques-ombre', 'tronchet-boutiques-verre', 'tronchet-mobilier1']));
  });
});
