// T170 (relecture) : les éléphants de la nuit portent un nom ordinaire partout (`CLAUDE.md` §3), et leur dessin n'a ni couronne ni costume.
// Le nom écarté n'est pas écrit ici non plus : la recherche passe par une syllabe répétée.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ELEPHANTS } from '@shared/playa';

const { execFileSync } = await import(/* @vite-ignore */ 'node:child_process' as string) as { execFileSync(c: string, a: string[], o: object): string };
const { readFileSync } = await import(/* @vite-ignore */ 'node:fs' as string) as { readFileSync(f: string, e: string): string };
const NOM = /(ba)\1r/i;

describe('éléphants : aucun nom ni attribut de personnage', () => {
  it('le nom écarté ne paraît dans aucun fichier suivi, ni dans son chemin', () => {
    const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 }), dossier = git('rev-parse', '--show-toplevel').trim();
    const suivis = git('-C', dossier, 'ls-files').split('\n').filter(Boolean), lus = suivis.filter(f => /\.(ts|mjs|js|py|md|json|html|yml|css)$/.test(f) && !/-data\.ts$/.test(f));   // hors données encodées (base64)
    expect(suivis.filter(f => NOM.test(f))).toEqual([]);
    expect(lus.length).toBeGreaterThan(300); expect(lus).toContain('client/src/decor/elephants.ts');
    expect(lus.filter(f => { try { return NOM.test(readFileSync(`${dossier}/${f}`, 'utf8')); } catch { return false; } })).toEqual([]);
    expect(NOM.test(['ba', 'ba', 'r'].join(''))).toBe(true);   // témoin
  });
  it('aucun tapis vert', () => {
    for (const e of ELEPHANTS) { const h = { h: 0, s: 0, l: 0 }; new THREE.Color(e.tapis).getHSL(h); expect(h.h > 60 / 360 && h.h < 165 / 360, e.tapis.toString(16)).toBe(false); }
  });
});
