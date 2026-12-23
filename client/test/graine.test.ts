/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { poserGraine } from '../src/graine';
import main from '../src/main.ts?raw';

// B219 : sous #test le joueur est le même à chaque chargement ; le jeu réel garde son tirage.
const tirages = (hash: string, search = '') => {
  const math = { random: Math.random.bind(Math) };
  const pose = poserGraine(hash, search, math);
  return { pose, n: Array.from({ length: 8 }, () => math.random()) };
};

describe('graine des pages de test', () => {
  it('même suite à chaque chargement sous #test, autre suite avec ?graine=', () => {
    expect(tirages('#test').n).toEqual(tirages('#test').n);
    expect(tirages('#test', '?graine=7').n).toEqual(tirages('#test', '?hd=1&graine=7').n);
    expect(tirages('#test', '?graine=7').n).not.toEqual(tirages('#test').n);
  });
  it('hors #test, le hasard reste celui du navigateur', () => {
    for (const hash of ['', '#boucle', '#boucle-fige']) expect(tirages(hash, '?graine=7').pose).toBe(false);
    expect(tirages('').n).not.toEqual(tirages('').n);
  });
  it('garde la suite posée par un test avant la page, sauf graine demandée', () => {
    const mienne = () => 0.5, math = { random: mienne };
    expect(poserGraine('#test', '', math)).toBe(false);
    expect(math.random).toBe(mienne);
    expect(poserGraine('#test', '?graine=3', math)).toBe(true);
  });
  it('pose aussi la suite pour le banc de mesure (?bench)', () => {
    expect(tirages('', '?bench')).toEqual(tirages('#test'));
  });
  it('est le premier import du jeu (avant tout tirage au chargement)', () => {
    expect(main.match(/^import .*$/m)?.[0]).toBe("import './graine';");
  });
});
