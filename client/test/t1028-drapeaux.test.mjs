// T1028 (B1452, docs/lieux/devantures-hd.md) : hors de la rue Tronchet (essai t971), aucune enseigne en drapeau, aucun store de la devanture simple
// ne reste devant une boutique HD faite à la main : elle redessine tout son dehors. Une boutique posée par l'outil (`auto`), elle, garde le dehors de la simple
// (corniche, store, drapeau) et ne redessine que ce qui est entre les piles, sous le bandeau : là, c'est la HD qui ne doit rien ajouter dehors. Les paquets publiés, sans rendu.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { aLaMain, autos, fichePres } from './pres-auto.mjs';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
const LIEUX = ZONES.filter(z => z.pres?.length && z.nom !== 'tronchet');

/** Un sommet, vu de la boutique : [le long, en avant, hauteur], en mètres. */
const local = (a, i, p) => { const x = a[i] - p.x, y = -a[i + 2] - p.y; return [-x * p.ny + y * p.nx + p.demi, x * p.nx + y * p.ny, a[i + 1]]; };
/** Triangles des devantures simples en saillie de 20 cm à 3,20 m sur la boutique, du trottoir au premier étage : ceux qui restent quand la HD se montre (`restes`, leurs sommets), ceux qui cèdent. */
function saillies(q, p) {
  const n = { reste: 0, cede: 0, restes: [] };
  for (const m of q.mailles.filter(m => m.nom.includes('-boutiques'))) {
    const a = m.att.position.a, coupes = m.coupes ?? [], fixe = m.idx.length - 3 * coupes.reduce((s, [, k]) => s + k, 0);
    const tri = t => [0, 1, 2].map(k => local(a, 3 * m.idx[t + k], p)), garde = t => { n.reste++; n.restes.push(tri(t)); };
    const devant = t => tri(t).every(([s, d, h]) => s > -0.05 && s < 2 * p.demi + 0.05 && d > 0.2 && d < 3.2 && h > 0.25 && h < 4.9);
    for (let t = 0; t < fixe; t += 3) if (devant(t)) garde(t);
    let o = fixe;
    for (const [nom, k] of coupes) { for (let t = o; t < o + 3 * k; t += 3) if (devant(t)) nom === `pres/${p.cle}` ? n.cede++ : garde(t); o += 3 * k; }
  }
  return n;
}

describe('T1028 : la devanture simple cède tout ce qui dépasse devant la HD', () => {
  it('hors de la rue Tronchet, dans chaque lieu qui a une boutique HD', async () => {
    expect(LIEUX.length).toBeGreaterThan(0); let cede = 0;
    for (const z of LIEUX) { const q = await lire(z); for (const p of aLaMain(z)) { const n = saillies(q, p); expect(n.reste, `${z.nom} ${p.cle}`).toBe(0); cede += n.cede; } }
    // témoin : la boîte trouve bien des drapeaux, ceux qui cèdent ; sans leur coupe, ils compteraient dans ce qui reste
    expect(cede).toBeGreaterThan(0);
  }, 60000);

  // T1064 : la rue des Mathurins (T1063), première rue sans boutique faite à la main, garde partout l'arête de sa corniche (d = 0,24 m, au-dessus du bandeau) : ce n'est pas un reste
  it('posée par l\'outil : le dehors reste celui de la simple, dessiné une fois, et la HD n\'y ajoute ni enseigne, ni store, ni corniche', async () => {
    let vues = 0, gardees = 0;
    for (const z of ZONES) {
      const miennes = autos(z.nom), fiche = fichePres(z.nom), l = (z.pres ?? []).filter(p => miennes.has(p.cle)); if (!l.length) continue;
      const q = await lire(z);
      for (const p of l) {
        const nom = `${z.nom} ${p.cle}`, haut = fiche.find(f => f.cle === p.cle).haut, { restes } = saillies(q, p); vues++; gardees += restes.length;
        // la HD s'arrête à l'embrasure (14 cm) et derrière le bas du bandeau (2 cm) ; témoin : la même règle, lue sur ce que la simple garde, n'en laisse rien passer
        const dedans = ([, d, h]) => d < 0.14 && (d < 0 || h < haut + 0.025);
        for (const m of (await lire(paquetPres(z.nom, p))).mailles) for (const i of m.idx) { const s = local(m.att.position.a, 3 * i, p); expect(dedans(s), `${nom} : la HD sort en ${s.map(x => x.toFixed(2))}`).toBe(true); }
        for (const t of restes) {
          expect(t.some(s => !dedans(s)), nom).toBe(true);
          // la corniche et le drapeau sont au-dessus des glaces ; un store, à plus d'un mètre, laisse passer les gens
          expect(Math.min(...t.map(s => s[2])), `${nom} : reste devant la vitrine, ${t.map(s => s.map(x => x.toFixed(2)))}`).toBeGreaterThan(t.every(s => s[1] > 1) ? 2.2 : haut);
        }
        expect(new Set(restes.map(t => t.flat().map(x => x.toFixed(2)).join(' '))).size, `${nom} : deux fois le même morceau`).toBe(restes.length);
      }
    }
    expect(vues).toBeGreaterThan(20); expect(gardees).toBeGreaterThan(0);
  }, 90000);
});
