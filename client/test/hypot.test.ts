// B411 : Math.hypot crée un tableau à chaque appel sur certains moteurs (Node 22) ; la boucle du jeu passe par hypot de shared/maths.ts.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readdirSync, readFileSync } from 'node:fs';

const ts = (d: string): string[] => (readdirSync(new URL(d, import.meta.url), { recursive: true }) as string[])
  .filter(f => f.endsWith('.ts')).map(f => d + f);

describe('Math.hypot (B411)', () => {
  it('aucun appel dans shared/ ni dans client/src/jeu/', () => {
    const fichiers = [...ts('../../shared/'), ...ts('../src/jeu/')];
    expect(fichiers.length).toBeGreaterThan(80);
    const restes = fichiers.filter(f => /Math\.hypot\s*\(/.test(readFileSync(new URL(f, import.meta.url), 'utf8')));
    expect(restes).toEqual([]);
  });
});
