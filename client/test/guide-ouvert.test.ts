// T1440 : le guide du Grand Prix dans la page. Savoir si son lieu est atteignable ne lit que lui (rien d'alloué en jeu) ; entrer dans un monde,
// quel qu'il soit, termine le guide. Lieux, monde et page simulés.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const S = vi.hoisted(() => ({ monde: 'jour', etat: 'repos', attente: '', etatZones: vi.fn(() => []), etatZone: vi.fn() }));
vi.mock('../src/zones/zones', () => ({ etatZones: S.etatZones, etatZone: S.etatZone }));
vi.mock('../src/jeu/zones', () => ({ attenteZones: () => S.attente }));
vi.mock('../src/jeu/passage', () => ({ get monde() { return S.monde; } }));
vi.mock('../src/jeu/monde', () => ({ DT: 1 / 60, cars: [], walker: { x: 28, y: -58 }, scene: { add: () => {}, remove: () => {} }, camera: { matrixWorld: { elements: new Array(16).fill(0) } } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1 }));
vi.mock('../src/net', () => ({ net: { online: false } }));
import { grandPrixOuvert, lancerGuide } from '../src/jeu/guide';

beforeEach(() => { S.monde = 'jour'; S.attente = ''; S.etatZone.mockReset().mockReturnValue('repos'); vi.stubGlobal('document', { createElement: () => ({ style: {}, setAttribute: () => {} }) }); });
const guide = () => {
  const ligne = { textContent: '' }, fin = vi.fn();
  const boite = { querySelector: () => ligne, prepend: () => {}, remove: () => {}, classList: { toggle: () => {}, remove: () => {} } };
  return { g: lancerGuide(boite as unknown as HTMLElement, {} as HTMLElement, fin), ligne, fin };
};

describe('le guide du Grand Prix dans la page (T1440)', () => {
  it('ne lit que l’état de son lieu, jamais le tableau de tous les lieux', () => {
    expect(grandPrixOuvert()).toBe(true);
    S.etatZone.mockReturnValue('echec'); expect(grandPrixOuvert()).toBe(false);
    S.etatZone.mockReturnValue('repos'); S.attente = 'coupées (?zones=0)'; expect(grandPrixOuvert()).toBe(false);
    const { g } = guide();
    for (let i = 0; i < 600; i++) g.pas(false);
    expect(S.etatZone).toHaveBeenCalled(); expect(S.etatZones).not.toHaveBeenCalled();
  });
  it('entrer dans un monde, Grand Prix ou autre, termine le guide, écran pris ou non', () => {
    for (const monde of ['gp', 'nuit', 'noel', 'pigeon']) {
      S.monde = 'jour';
      const { g, fin } = guide();
      g.pas(false); g.pas(true);
      expect(fin).not.toHaveBeenCalled();
      S.monde = monde; g.pas(true);
      expect(fin, monde).toHaveBeenCalledTimes(1);
    }
  });
});
