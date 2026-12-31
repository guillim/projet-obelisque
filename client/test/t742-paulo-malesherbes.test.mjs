// T742 (docs/lieux/devantures-hd.md) : Paulo du boulevard Malesherbes, deuxième adresse du métier `boulangerie`. Les paquets publiés, sans rendu.
// T749 : l'une ou l'autre peut devenir un intérieur à part, sans métier ni pièces posées : seuls les essais du métier sont alors passés.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const zone = nom => ZONES.find(z => z.nom === nom), adresse = nom => zone(nom).pres.find(p => p.cle === 'paulino');
const standard = nom => !aPart(nom, 'paulino');
/** Triangles d'une adresse une fois ses pièces posées. */
const poses = (q, m) => q.mailles.reduce((n, x) => n + x.idx.length / 3, 0) + q.pieces.reduce((n, [nom]) => n + m.mailles.find(x => x.nom === nom).idx.length / 3, 0);

describe('T742 : Paulo du boulevard Malesherbes', () => {
  let ici, la, metier;
  beforeAll(async () => { metier = (await lire(paquetMetier('boulangerie'))).q; ici = await lire(paquetPres('malesherbes', adresse('malesherbes'))); la = await lire(paquetPres('havre', adresse('havre'))); });
  it('tient ses plafonds, avec son métier ou à part', () => { for (const [q, nom] of [[ici.q, 'malesherbes'], [la.q, 'havre']]) { expect(adresse(nom).metier, nom).toBe(standard(nom) ? 'boulangerie' : undefined); expect(refusPres(q, standard(nom) ? metier : undefined), nom).toBe(''); } });
  it.skipIf(!standard('malesherbes'))('garnie au plafond de triangles, et ne télécharge que son dehors', () => {
    expect(poses(ici.q, metier)).toBeLessThanOrEqual(PRES.TRIANGLES);
    // garnie, pas vidée pour tenir le plafond : au moins autant de pièces que rue du Havre
    expect(poses(ici.q, metier)).toBeGreaterThan(5500); expect(ici.octets).toBeLessThan(100000);
  });
  it.skipIf(!standard('malesherbes') || !standard('havre'))('sa vitrine n\'est pas celle de la rue du Havre', () => {
    const vitrine = q => q.pieces.filter(([, , d, z]) => d > -1 && z < 1).map(([nom, s]) => [nom, s]), a = vitrine(ici.q), b = vitrine(la.q);
    expect(a.length).toBeGreaterThan(6); expect(b.length).toBeGreaterThan(6);
    expect(a.filter(([nom, s]) => b.some(([n, t]) => n === nom && Math.abs(s - t) < 0.3)).length).toBeLessThanOrEqual(1);
  });
  it.skipIf(!standard('malesherbes'))('chaque marchandise de l\'étal est derrière une glace, aucune devant la porte ni dans un montant', () => {
    for (const [nom, s, d, z] of ici.q.pieces.filter(p => p[3] < 1)) {
      const x = metier.mailles.find(m => m.nom === nom).att.position.a; let l = 0; for (let i = 0; i < x.length; i += 3) l = Math.max(l, Math.abs(x[i]));
      expect([[0.2, 7.54], [9.04, 10.8]].some(([u, v]) => s - l >= u && s + l <= v), `${nom} à ${s}`).toBe(true); expect(d).toBeLessThan(0); expect(z).toBeCloseTo(0.42, 2);
    }
  });
  it('la devanture simple du paquet du lieu s\'efface derrière elle, et n\'est pas retirée du paquet', async () => {
    const { q } = await lire(zone('malesherbes')), coupees = q.mailles.filter(m => m.coupes?.some(([cle]) => cle === 'pres/paulino')).map(m => m.nom);
    expect(coupees).toEqual(expect.arrayContaining(['malesherbes-boutiques-ombre', 'malesherbes-boutiques-verre', 'malesherbes-mobilier3']));
    for (const m of q.mailles.filter(x => coupees.includes(x.nom))) for (const [, n] of m.coupes) expect(n).toBeGreaterThan(0);
  });
});
