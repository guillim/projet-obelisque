// T352 (docs/lieux/fiche.md) : le catalogue et les paquets disent la même chose que les fiches des lieux. Une fiche changée sans
// repasser par `python3 tools/lieux/lieu.py <nom>` échoue ici.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, ZONES } from '../../shared/zones';

const RACINE = new URL('../../', import.meta.url);
const lire = (f: string) => readFileSync(new URL(f, RACINE));
const json = (f: string) => JSON.parse(lire(f).toString('utf8'));
const NOMS = readdirSync(new URL('tools/lieux/', RACINE)).filter(n => existsSync(new URL(`tools/lieux/${n}/fiche.json`, RACINE)));

describe('fiches des lieux', () => {
  it('un lieu du catalogue par fiche, dans l\'ordre des rangs, et rien d\'autre', () => {
    const attendus = NOMS.map(n => ({ n, rang: json(`tools/lieux/${n}/fiche.json`).rang as number })).sort((a, b) => a.rang - b.rang || a.n.localeCompare(b.n)).map(a => a.n);
    expect(ZONES.map(z => z.nom)).toEqual(attendus);
    expect(readdirSync(new URL('shared/lieux/', RACINE)).sort()).toEqual([...NOMS.map(n => `${n}.ts`), 'index.ts'].sort());
    expect(readdirSync(new URL('client/public/zones/', RACINE)).sort()).toEqual(ZONES.map(nomPaquet).sort());
  });
  it.each(NOMS)('%s : catalogue généré et paquet à jour de la fiche', async nom => {
    const f = json(`tools/lieux/${nom}/fiche.json`), z = ZONES.find(c => c.nom === nom)!;
    expect(z).toEqual({ nom, version: f.paquet.version, ...f.catalogue });
    const module = await import(`../../shared/lieux/${nom}.ts`);
    for (const [cle, e] of Object.entries<{ valeur: unknown }>(f.exports ?? {})) expect(module[cle]).toEqual(e.valeur);
    const e = json(`tools/lieux/${nom}/empreinte.json`);
    expect(e.paquet).toEqual(f.paquet);
    expect(createHash('sha256').update(lire(`client/public/zones/${nomPaquet(z)}`)).digest('hex')).toBe(e.sha256);
  });
});
