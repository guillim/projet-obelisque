// B411 : Math.hypot crée un tableau à chaque appel sur certains moteurs (Node 22) ; la boucle du jeu passe par hypot de shared/maths.ts.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readdirSync, readFileSync } from 'node:fs';
import { hypot } from '@shared/maths';

const ts = (d: string): string[] => (readdirSync(new URL(d, import.meta.url), { recursive: true }) as string[])
  .filter(f => f.endsWith('.ts')).map(f => d + f);

describe('Math.hypot (B411)', () => {
  it('aucun appel dans shared/ ni dans client/src/jeu/', () => {
    const fichiers = [...ts('../../shared/'), ...ts('../src/jeu/')];
    expect(fichiers.length).toBeGreaterThan(80);
    const restes = fichiers.filter(f => /Math\.hypot\s*\(/.test(readFileSync(new URL(f, import.meta.url), 'utf8')));
    expect(restes).toEqual([]);
  });

  // T243 : les fichiers de client/src dont tout ou partie tourne à chaque image. Les nombres sont les appels gardés.
  it('aucun appel par image dans le reste de client/src (ne restent que le chargement, les évènements et les trois arguments)', () => {
    const restes: Record<string, number> = {
      // aucun
      effects: 0, net: 0, guet: 0, 'zones/cycle': 0, 'decor/contexte': 0, 'personnages/calin': 0, 'personnages/escalade': 0, 'personnages/pieds': 0,
      'personnages/cap': 0, 'personnages/locomotion': 0,
      // textures, géométries et placement : une fois
      explosion: 2, balloons: 1, densite: 1, 'decor/arbres': 1, 'personnages/rendu': 2,
      // débris : couleurs au chargement, puis à l'émission (chute, roue arrachée)
      debris: 4,
    };
    for (const [f, n] of Object.entries(restes))
      expect([f, readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8').match(/Math\.hypot\s*\(/g)?.length ?? 0]).toEqual([f, n]);
  });
  it('hypot de shared/maths.ts rend les bits de Math.hypot (moteur V8 de ces essais)', () => {
    // générateur fixe ; petites et grandes distances, zéros et signes compris
    let g = 7; const r = () => (g = Math.imul(g, 48271) >>> 0) / 4294967296 - 0.5;
    let ecarts = 0;
    for (let i = 0; i < 200_000; i++) { const e = 10 ** (i % 9 - 4), x = r() * e, y = i % 97 ? r() * e : 0; if (!Object.is(hypot(x, y), Math.hypot(x, y))) ecarts++; }
    expect(ecarts).toBe(0);
  });
});
