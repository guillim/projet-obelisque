import { describe, expect, it } from 'vitest';
import { ADJS, isName, makeName, nameOr, NAME_COUNT, NAME_MAX, NOUNS_F, NOUNS_M, randomName } from '@shared/names';

// Noms tirés au sort (revue T23) : aucun texte libre ; le serveur n'accepte que les noms du générateur.
describe('noms générés', () => {
  it('chaque nom du générateur est accepté, accordé, assez court, et tous sont différents', () => {
    const all = new Set<string>();
    for (let k = 0; k < NAME_COUNT; k++) { const s = makeName(k); expect(isName(s)).toBe(true); expect(s.length).toBeLessThanOrEqual(NAME_MAX); all.add(s); }
    expect(all.size).toBe(NAME_COUNT); expect(NAME_COUNT).toBeGreaterThan(1000);
  });
  it('accord en genre : nom masculin + adjectif masculin, nom féminin + adjectif féminin', () => {
    expect(isName('Pigeon Pressé')).toBe(true); expect(isName('Mouette Rêveuse')).toBe(true);
    expect(isName('Pigeon Pressée')).toBe(false); expect(isName('Mouette Rêveur')).toBe(false);
    for (let k = 0; k < NAME_COUNT; k++) {
      const [n, a] = makeName(k).split(' '), f = (NOUNS_F as readonly string[]).includes(n);
      expect(ADJS.some(p => p[f ? 1 : 0] === a)).toBe(true); expect(f || (NOUNS_M as readonly string[]).includes(n)).toBe(true);
    }
  });
  it('tout texte libre est refusé ; le serveur le remplace par un nom tiré du numéro du joueur', () => {
    for (const v of ['Alice', '', 'Pigeon', 'pigeon pressé', 'Pigeon  Pressé', 'Pigeon Pressé ', 'Pigeon Pressé!', 42, null, undefined, 'Pigeon Pressé Pressé']) expect(isName(v)).toBe(false);
    expect(nameOr('Alice', 7)).toBe(nameOr('Alice', 7)); expect(isName(nameOr('Alice', 7))).toBe(true); expect(nameOr('Loutre Sage', 7)).toBe('Loutre Sage');
  });
  it('« un autre nom » ne redonne jamais le même', () => {
    let r = 1; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    let s = randomName(rnd); for (let i = 0; i < 200; i++) { const t = randomName(rnd, s); expect(t).not.toBe(s); expect(isName(t)).toBe(true); s = t; }
  });
});
