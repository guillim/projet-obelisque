// T1027 : l'horloge pressée et le voile des planches (`lieu/voile.mjs`), sur une fausse page : sans navigateur.
import { afterEach, expect, it, vi } from 'vitest';
import { horloge, voile } from './lieu/voile.mjs';

afterEach(() => vi.unstubAllGlobals());

function page() {
  let t = 1000, attente = [];
  const perf = { now: () => t }, fen = { requestAnimationFrame: f => attente.push(f) };
  vi.stubGlobal('window', fen); vi.stubGlobal('performance', perf);
  horloge();
  /** Une image vraie de 16 ms : les heures reçues par deux abonnés, puis `performance.now`. */
  const image = () => {
    const vues = [];
    for (let i = 0; i < 2; i++) fen.requestAnimationFrame(h => vues.push(h));
    t += 16;
    const a = attente; attente = [];
    for (const f of a) f(t);
    return [...vues, perf.now()];
  };
  return { fen, image };
}

it('vrai temps hors presse, 0,1 s par image pressée, jamais en arrière', () => {
  const { fen, image } = page();
  let avant = image()[0];
  const pas = n => Array.from({ length: n }, () => {
    const [a, b, maintenant] = image(), d = a - avant;
    expect(b).toBe(a);
    expect(maintenant).toBeGreaterThanOrEqual(a);
    avant = a;
    return d;
  });
  expect(pas(3)).toEqual([16, 16, 16]);
  fen.__presse = true;
  expect(pas(3)).toEqual([100, 100, 100]);
  // on photographie : la presse ne s'applique pas
  fen.__voit = true;
  expect(pas(2)).toEqual([16, 16]);
  fen.__voit = false; fen.__presse = false;
  expect(pas(2)).toEqual([16, 16]);
});

it('le voile ne dessine que sur demande et garde les matrices à jour', () => {
  const dessins = [], maj = [];
  const rendu = { render: () => dessins.push(1) }, fen = { __game: { renderer: rendu } };
  vi.stubGlobal('window', fen);
  voile(); voile();
  const scene = { matrixWorldAutoUpdate: true, updateMatrixWorld: () => maj.push('scene') };
  const camera = { parent: null, matrixWorldAutoUpdate: true, updateMatrixWorld: () => maj.push('camera') };
  rendu.render(scene, camera);
  expect(dessins.length).toBe(0);
  expect(maj).toEqual(['scene', 'camera']);
  fen.__voit = true;
  rendu.render(scene, camera);
  expect(dessins.length).toBe(1);
});
