import { describe, expect, it } from 'vitest';
import { ADJS, cleanName, deNom, makeName, nameFault, nameOr, NAME_COUNT, NAME_MAX, NOUNS_F, NOUNS_M, PSEUDO_MAX, PSEUDO_MIN, randomName, suggestName } from '@shared/names';

// Noms tirés au sort (revue T23) ; depuis T35 ils servent de suggestion et de nom de repli du serveur.
// isName : le nom vient-il du générateur ? (aide de test : le jeu et le serveur n'en ont plus besoin)
const GEN = new Set(Array.from({ length: NAME_COUNT }, (_, k) => makeName(k)));
const isName = (v: unknown) => typeof v === 'string' && GEN.has(v);
describe('noms générés', () => {
  it('chaque nom du générateur est accepté, accordé, assez court, et tous sont différents', () => {
    const all = new Set<string>();
    for (let k = 0; k < NAME_COUNT; k++) { const s = makeName(k); expect(s.length).toBeLessThanOrEqual(NAME_MAX); all.add(s); }
    expect(all.size).toBe(NAME_COUNT); expect(NAME_COUNT).toBeGreaterThan(1000);
  });
  it('accord en genre : nom masculin + adjectif masculin, nom féminin + adjectif féminin', () => {
    expect(GEN.has('Pigeon Pressé')).toBe(true); expect(GEN.has('Mouette Rêveuse')).toBe(true);
    expect(GEN.has('Pigeon Pressée')).toBe(false); expect(GEN.has('Mouette Rêveur')).toBe(false);
    for (let k = 0; k < NAME_COUNT; k++) {
      const [n, a] = makeName(k).split(' '), f = (NOUNS_F as readonly string[]).includes(n);
      expect(ADJS.some(p => p[f ? 1 : 0] === a)).toBe(true); expect(f || (NOUNS_M as readonly string[]).includes(n)).toBe(true);
    }
  });
  it('« un autre nom » ne redonne jamais le même', () => {
    let r = 1; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    let s = randomName(rnd); for (let i = 0; i < 200; i++) { const t = randomName(rnd, s); expect(t).not.toBe(s); expect(isName(t)).toBe(true); s = t; }
  });
});

// T35 : pseudo tapé dans le parcours SE CONNECTER. Une seule règle (cleanName) pour le client et le serveur.
describe('pseudo tapé', () => {
  it('accepte lettres (accents), chiffres, espace, tiret, apostrophe ; retire les bords, réduit les espaces', () => {
    const ok: [string, string][] = [['Alice', 'Alice'], ['  Chloé ', 'Chloé'], ["Denis   d'Été-2", "Denis d'Été-2"], ['Zoé', 'Zoé'], ['Jean-Loup', 'Jean-Loup'], ['L’Ami', "L'Ami"],
      ['42', '42'], ['Ægir Ñandú', 'Ægir Ñandú'], ['Łukasz', 'Łukasz'], ['Мария', 'Мария'], ['e\u0301te\u0301', 'été'], ['a\tb\n c', 'a b c'], ['Pigeon Pressé', 'Pigeon Pressé']];
    for (const [v, want] of ok) expect(cleanName(v)).toBe(want);
  });
  it('longueur : 2 à 16 caractères après nettoyage, comptés en caractères et non en unités UTF-16', () => {
    expect(PSEUDO_MIN).toBe(2); expect(PSEUDO_MAX).toBe(16);
    expect(cleanName('a')).toBeNull(); expect(cleanName(' a ')).toBeNull(); expect(cleanName('ab')).toBe('ab');
    expect(cleanName('x'.repeat(16))).toBe('x'.repeat(16)); expect(cleanName('x'.repeat(17))).toBeNull();
    expect(cleanName('é'.repeat(16))).toBe('é'.repeat(16)); expect(cleanName('𝒜'.repeat(16))).toBe('𝒜'.repeat(16)); expect(cleanName('𝒜'.repeat(17))).toBeNull();
    expect(cleanName('  ' + 'x'.repeat(16) + '  ')).toBe('x'.repeat(16));
  });
  it('refuse tout le reste : balises, ponctuation, émojis, contrôles, sens d\'écriture, accents empilés, autres types', () => {
    for (const v of ['', '  ', '<b>Zoé</b>', '<img src=x>', 'a&b', 'a"b', 'a/b', 'a.b', 'a_b', 'a@b', 'Zoé!', 'a;b', 'a=b', 'a(b)', 'a\\b', 'a`b', '😀😀', 'Zoé 😀', 'ab\u0000', 'ab\u202e', 'ab\u200b', 'ab\u200d',
      'z\u0301\u0301\u0301\u0301a', '-ab', "'ab", ' -a', 'x'.repeat(300), 42, null, undefined, {}, ['ab']]) expect(cleanName(v)).toBeNull();
  });
  it('lettres invisibles refusées (remplisseurs du hangeul, braille vide, caractères à ignorer), seules ou mêlées à un vrai pseudo', () => {
    for (const c of ['\u3164', '\uffa0', '\u115f', '\u1160', '\u2800', '\u200b', '\u2060', '\u00ad', '\u180e', '\u034f', '\ufe0f']) {
      expect(cleanName(c + c), 'U+' + c.codePointAt(0)!.toString(16)).toBeNull(); expect(cleanName('Zoé' + c + 'Luc')).toBeNull(); expect(cleanName('Zoé' + c)).toBeNull();
      expect(nameOr(c + c + c, 5)).not.toContain(c); expect(isName(nameOr(c + c + c, 5))).toBe(true);
    }
    expect(nameFault('\u3164\u3164')).toBe('signes');
    // des lettres qui se voient restent acceptées (hangeul, kana, idéogrammes)
    for (const v of ['한글', 'かな', '名前', 'ㄱㄴ']) expect(cleanName(v)).toBe(v);
  });
  it('apostrophes ‘ ’ ʼ : toutes ramenées à l\'apostrophe droite', () => {
    for (const a of ['\u2018', '\u2019', '\u02bc', "'"]) { expect(cleanName('L' + a + 'Ami')).toBe("L'Ami"); expect(cleanName('Jean d' + a + 'Été')).toBe("Jean d'Été"); expect(cleanName(a + 'ab')).toBeNull(); }
  });
  it('raison du refus (message du client) : trop court, trop long, signes ; valable → null, d\'accord avec cleanName', () => {
    expect(nameFault('a')).toBe('court'); expect(nameFault('   ')).toBe('court'); expect(nameFault('')).toBe('court');
    expect(nameFault('x'.repeat(17))).toBe('long'); expect(nameFault('Sardine Curieuse7')).toBe('long'); expect(nameFault('x'.repeat(300))).toBe('long');
    expect(nameFault('  ' + 'x'.repeat(16) + '  ')).toBeNull();
    expect(nameFault('<b>Zoé</b>')).toBe('signes'); expect(nameFault('Zoé 😀')).toBe('signes'); expect(nameFault(42)).toBe('signes');
    for (const v of ['Alice', 'ab', "Denis   d'Été-2", '<i>', 'a', 'x'.repeat(17), '\u3164\u3164']) expect(nameFault(v) === null).toBe(cleanName(v) !== null);
  });
  it('idempotent, et le serveur (nameOr) retient exactement ce que le client a validé', () => {
    for (const v of ['Alice', '  Chloé ', "Denis   d'Été-2", 'L’Ami', 'a\tb']) { const c = cleanName(v)!; expect(cleanName(c)).toBe(c); expect(nameOr(v, 3)).toBe(c); expect(nameOr(c, 3)).toBe(c); }
  });
  it('pseudo refusé : le serveur donne un nom du générateur, valable, stable pour un même numéro', () => {
    for (let id = 0; id < 300; id++) for (const bad of ['<b>x</b>', '', 'x'.repeat(17), null]) {
      const n = nameOr(bad, id); expect(isName(n)).toBe(true); expect(cleanName(n)).toBe(n); expect(nameOr(bad, id)).toBe(n);
    }
  });
  it('la suggestion du champ est un nom du générateur qui passe la règle, jamais celui d\'avant', () => {
    let r = 7; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    let s = suggestName(rnd); for (let i = 0; i < 500; i++) { const t = suggestName(rnd, s); expect(t).not.toBe(s); expect(isName(t)).toBe(true); expect(cleanName(t)).toBe(t); expect(t.length).toBeLessThanOrEqual(PSEUDO_MAX); s = t; }
    let short = 0; for (let k = 0; k < NAME_COUNT; k++) if (makeName(k).length <= PSEUDO_MAX) short++;
    expect(short).toBeGreaterThan(500);
  });
});

describe('« de » devant un nom (T76)', () => {
  it('s\'élide devant une voyelle ou un h, pas devant une consonne', () => {
    const cas: [string, string][] = [['un passant', 'd\u2019un passant'], ['un joueur', 'd\u2019un joueur'], ['Alice', 'd\u2019Alice'], ['Émile', 'd\u2019Émile'], ['émile', 'd\u2019émile'], ['E\u0301mile', 'd\u2019E\u0301mile'],
      ['Hugo', 'd\u2019Hugo'], ['Yann', 'd\u2019Yann'], ['Œdipe', 'd\u2019Œdipe'], ['Bob', 'de Bob'], ['Zoé 2', 'de Zoé 2'], ['42', 'de 42'], ['-x', 'de -x'], ['Chloé', 'de Chloé']];
    for (const [nom, veut] of cas) expect(deNom(nom)).toBe(veut);
  });
});
