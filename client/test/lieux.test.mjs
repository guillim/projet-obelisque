// T362 (docs/lieux/fiche.md) : le catalogue et les paquets disent la même chose que les fiches des lieux. Une fiche changée sans
// repasser par `python3 tools/lieux/lieu.py <nom>` échoue ici.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as Lieux from '../../shared/lieux';
import { METIERS } from '../../shared/lieux/metiers';
import { nomPaquet, paquetAnnexe, paquetMetier, paquetPres, ZONES } from '../../shared/zones';

const RACINE = new URL('../../', import.meta.url);
const lire = f => readFileSync(new URL(f, RACINE));
const json = f => JSON.parse(lire(f).toString('utf8'));
const NOMS = readdirSync(new URL('tools/lieux/', RACINE)).filter(n => existsSync(new URL(`tools/lieux/${n}/fiche.json`, RACINE)));

// T385 : `horsJeu` dans la fiche : construit et contrôlé, mais pas dans le catalogue que lit le jeu
const HORS_JEU = Lieux.HORS_JEU ?? [], TOUS = [...ZONES, ...HORS_JEU];

describe('fiches des lieux', () => {
  it('métiers (T741) : catalogue, empreinte et paquet disent la même version', () => {
    const { '//': _, ...l } = json('tools/lieux/commun/metiers.json'); expect(METIERS).toEqual(Object.fromEntries(Object.entries(l).map(([n, m]) => [n, m.version])));
    for (const [n, m] of Object.entries(l)) expect(createHash('sha256').update(lire(`client/public/zones/${nomPaquet(paquetMetier(n))}`)).digest('hex'), n).toBe(m.sha256);
  });
  it('un lieu du catalogue par fiche, dans l\'ordre des rangs, et rien d\'autre', () => {
    const ferme = n => !!json(`tools/lieux/${n}/fiche.json`).horsJeu;
    expect(HORS_JEU.map(z => z.nom).sort()).toEqual(NOMS.filter(ferme).sort());
    const attendus = NOMS.filter(n => !ferme(n)).map(n => ({ n, rang: json(`tools/lieux/${n}/fiche.json`).rang })).sort((a, b) => a.rang - b.rang || a.n.localeCompare(b.n)).map(a => a.n);
    expect(ZONES.map(z => z.nom)).toEqual(attendus);
    expect(readdirSync(new URL('shared/lieux/', RACINE)).sort()).toEqual([...NOMS.map(n => `${n}.ts`), 'index.ts', 'metiers.ts'].sort());
    expect(readdirSync(new URL('client/public/zones/', RACINE)).sort()).toEqual([...Object.keys(METIERS).map(m => nomPaquet(paquetMetier(m))), ...TOUS.flatMap(z => [nomPaquet(z), ...(z.annexes ?? []).map(a => nomPaquet(paquetAnnexe(z.nom, a))), ...(z.pres ?? []).map(p => nomPaquet(paquetPres(z.nom, p)))])].sort());
  });
  it.each(NOMS)('%s : catalogue généré et paquet à jour de la fiche', async nom => {
    const f = json(`tools/lieux/${nom}/fiche.json`), z = TOUS.find(c => c.nom === nom);
    // T563 : `velos` et `scooters` viennent du paquet (velos-banc.mjs le compare)
    // T600 : `annexes` vient de la recette du paquet
    const annexes = f.paquet.annexes?.map(({ voisin, porte, version, portee }) => JSON.parse(JSON.stringify({ voisin, porte, version, portee })));
    // T736 : `pres` aussi, sans la recette qui peut suivre
    const pres = f.paquet.pres?.map(({ cle, version, x, y, nx, ny, demi, octetsMax, metier }) => JSON.parse(JSON.stringify({ cle, version, x, y, nx, ny, demi, octetsMax, metier })));
    expect(z).toEqual({ nom, version: f.paquet.version, ...f.catalogue, ...(annexes ? { annexes } : {}), ...(pres ? { pres } : {}), ...(z.velos ? { velos: z.velos } : {}), ...(z.scooters ? { scooters: z.scooters } : {}) });
    const module = await import(`../../shared/lieux/${nom}.ts`);
    for (const [cle, e] of Object.entries(f.exports ?? {})) expect(module[cle]).toEqual(e.valeur);
    const e = json(`tools/lieux/${nom}/empreinte.json`);
    expect(e.paquet).toEqual(f.paquet);
    expect(createHash('sha256').update(lire(`client/public/zones/${nomPaquet(z)}`)).digest('hex')).toBe(e.sha256);
    // T1241 : des hauteurs changées sans rebâtir le paquet
    if (e.paquet.relief) expect(createHash('sha256').update(lire(`tools/lieux/${nom}/${e.paquet.relief}`)).digest('hex'), 'relief').toBe(e.relief);
    for (const a of z.annexes ?? []) { const fichier = nomPaquet(paquetAnnexe(nom, a)); expect(createHash('sha256').update(lire(`client/public/zones/${fichier}`)).digest('hex'), fichier).toBe(e.annexes?.[fichier]); }
    for (const p of z.pres ?? []) { const fichier = nomPaquet(paquetPres(nom, p)); expect(createHash('sha256').update(lire(`client/public/zones/${fichier}`)).digest('hex'), fichier).toBe(e.pres?.[fichier]); }
  });
});
