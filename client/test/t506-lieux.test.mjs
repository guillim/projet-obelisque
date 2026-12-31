import { expect, it } from 'vitest';
import { lieuxDemandes, optionsImages } from './lieu/noms.mjs';
it('T506 : `--lieu` contrôle tous les noms donnés', () => {
  expect(lieuxDemandes(['--lieu', 'quai', 'galerie', '--jobs=2'])).toEqual(['quai', 'galerie']);
  expect(lieuxDemandes(['--lieu=quai,galerie', '--lieu', 'rohan', 'quai'])).toEqual(['quai', 'galerie', 'rohan']);
  expect(lieuxDemandes(['--fast'])).toEqual([]);
  expect(() => lieuxDemandes(['--lieu', '--jobs=2'])).toThrow('--lieu');
});

it('T748 : les options d\'images passent à lieu.mjs, les autres non', () => {
  expect(optionsImages(['--lieu', 'vignon', '--images', '--net', '--vue', '-1,2,3', '--vue=4,5,6', '--jobs=2'])).toEqual(['--images', '--net', '--vue', '-1,2,3', '--vue=4,5,6']);
  expect(optionsImages(['--lieu', 'vignon', '--court', '--resume'])).toEqual(['--court']);
  expect(optionsImages(['--lieu', 'vignon'])).toEqual([]);
});
