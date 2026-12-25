// T362 (docs/lieux/fiche.md) : le catalogue et les paquets disent la même chose que les fiches des lieux. Une fiche changée sans
// repasser par `python3 tools/lieux/lieu.py <nom>` échoue ici.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as Lieux from '../../shared/lieux';
import { nomPaquet, ZONES } from '../../shared/zones';

const RACINE = new URL('../../', import.meta.url);
const lire = f => readFileSync(new URL(f, RACINE));
const json = f => JSON.parse(lire(f).toString('utf8'));
const NOMS = readdirSync(new URL('tools/lieux/', RACINE)).filter(n => existsSync(new URL(`tools/lieux/${n}/fiche.json`, RACINE)));

// T385 : `horsJeu` dans la fiche : construit et contrôlé, mais pas dans le catalogue que lit le jeu
const HORS_JEU = Lieux.HORS_JEU ?? [], TOUS = [...ZONES, ...HORS_JEU];

describe('fiches des lieux', () => {
  it('un lieu du catalogue par fiche, dans l\'ordre des rangs, et rien d\'autre', () => {
    const ferme = n => !!json(`tools/lieux/${n}/fiche.json`).horsJeu;
    expect(HORS_JEU.map(z => z.nom).sort()).toEqual(NOMS.filter(ferme).sort());
    const attendus = NOMS.filter(n => !ferme(n)).map(n => ({ n, rang: json(`tools/lieux/${n}/fiche.json`).rang })).sort((a, b) => a.rang - b.rang || a.n.localeCompare(b.n)).map(a => a.n);
    expect(ZONES.map(z => z.nom)).toEqual(attendus);
    expect(readdirSync(new URL('shared/lieux/', RACINE)).sort()).toEqual([...NOMS.map(n => `${n}.ts`), 'index.ts'].sort());
    expect(readdirSync(new URL('client/public/zones/', RACINE)).sort()).toEqual(TOUS.map(nomPaquet).sort());
  });
  it.each(NOMS)('%s : catalogue généré et paquet à jour de la fiche', async nom => {
    const f = json(`tools/lieux/${nom}/fiche.json`), z = TOUS.find(c => c.nom === nom);
    expect(z).toEqual({ nom, version: f.paquet.version, ...f.catalogue });
    const module = await import(`../../shared/lieux/${nom}.ts`);
    for (const [cle, e] of Object.entries(f.exports ?? {})) expect(module[cle]).toEqual(e.valeur);
    const e = json(`tools/lieux/${nom}/empreinte.json`);
    expect(e.paquet).toEqual(f.paquet);
    expect(createHash('sha256').update(lire(`client/public/zones/${nomPaquet(z)}`)).digest('hex')).toBe(e.sha256);
  });
});
