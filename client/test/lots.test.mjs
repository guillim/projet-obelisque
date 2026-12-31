// T725 : le partage des essais entre les machines de GitHub n'en perd aucun, n'en double aucun, et reste équilibré.
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { api, lireDurees, lireDuPassage, MARGE, mediane, nomEssai, partage, releve, VERSIONNEES } from './lots.mjs';

const ICI = new URL('.', import.meta.url), FICHIERS = readdirSync(ICI, { recursive: true }).map(String).filter(f => /\.test\.\w+$/.test(f));
const CI = readFileSync(new URL('../../.github/workflows/publication.yml', ICI), 'utf8');
const MATRICE = CI.match(/^ +lot: \[([\d, ]+)\]$/m)[1].split(',').map(Number), N = MATRICE.length;

describe('partage des essais en lots', () => {
  it('chaque fichier est dans un lot et un seul', () => {
    for (const n of [1, 3, N]) expect(partage(FICHIERS, n).flatMap(l => l.fichiers).sort()).toEqual([...FICHIERS].sort());
  });
  it('le partage ne dépend pas de l\'ordre des fichiers', () => {
    expect(partage([...FICHIERS].reverse(), N)).toEqual(partage([...FICHIERS].sort(), N));
  });
  it('les lots se valent, au plus long fichier près', () => {
    // la liste versionnée seule : des durées fraîches de main ne doivent pas pouvoir rougir un passage
    const t = partage(FICHIERS, N, VERSIONNEES).map(l => l.total);
    expect(Math.max(...t) - Math.min(...t)).toBeLessThanOrEqual(Math.max(...FICHIERS.map(f => VERSIONNEES[nomEssai(f)] ?? 0)));
    expect(Math.max(...t) / Math.min(...t)).toBeLessThan(1.1);
  });
  it('GitHub lance tous les lots, de 1 à n, et partage en autant de lots qu\'il en lance', () => {
    expect(MATRICE).toEqual(Array.from({ length: N }, (_, i) => i + 1));
    // le diviseur est la longueur de la matrice elle-même : un nombre recopié pourrait s'en écarter, et des essais ne tourneraient nulle part
    expect(CI.match(/--lot=(?:\$\{\{[^}]*\}\}|[^ ])*/g)).toEqual(['--lot=${{ matrix.lot }}/${{ strategy.job-total }}']);
  });
  it('un choix d\'essais, même petit, reste entier : chaque essai retenu dans un lot et un seul', () => {
    for (const k of [0, 1, N - 1, N, N + 1, 96]) {
      const choix = FICHIERS.slice(0, k);
      expect(partage(choix, N).flatMap(l => l.fichiers).sort()).toEqual([...choix].sort());
    }
  });
});

describe('durées communes à un passage (T1200)', () => {
  const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'lots-'));
  const lances = (listes) => listes.flatMap((d, i) => partage(FICHIERS, N, d)[i].fichiers);
  // une liste fraîche qui change l'ordre des essais, une autre absente
  const fraiche = Object.fromEntries(FICHIERS.map((f, i) => [nomEssai(f), 1 + (i * 37) % 101]));
  it('des lots qui liraient des listes différentes perdraient des essais', () => {
    const listes = Array.from({ length: N }, (_, i) => (i % 2 ? fraiche : VERSIONNEES));
    expect(new Set(lances(listes)).size).toBeLessThan(FICHIERS.length);
  });
  // un GitHub simulé : le passage est créé à T, `depot` porte les artefacts présents au moment de la demande
  const T = Date.parse('2026-12-30T12:00:00Z'), iso = ms => new Date(ms).toISOString();
  const art = (id, avant, plus = {}) => ({ id, created_at: iso(T - avant), expires_at: iso(T + 86_400_000), workflow_run: { head_branch: 'main', repository_id: 1, head_repository_id: 1 }, ...plus });
  const github = depot => ([, , chemin]) => {
    if (/runs\/7$/.test(chemin)) return Buffer.from(JSON.stringify({ created_at: iso(T), run_started_at: iso(T + 3_600_000) }));
    const page = +chemin.match(/&page=(\d+)/)[1], tri = [...depot()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return Buffer.from(JSON.stringify({ artifacts: tri.slice(100 * (page - 1), 100 * page) }));
  };
  const lit = async (depot, ouvrir = id => JSON.stringify({ id })) => {
    const f = path.join(tmp(), 'd.json');
    await lireDuPassage(f, '7', { lancer: github(() => depot), ouvrir, pauses: [] });
    return readFileSync(f, 'utf8');
  };
  it('un artefact paru entre deux lots ne change rien : tous lisent le même, et rien ne se perd', async () => {
    const depot = [art(1, 7_200_000)], listes = [];
    for (let i = 0; i < N; i++) {
      // après le premier lot, main dépose une liste neuve ; une autre, juste avant le passage, tombe dans la marge
      if (i === 1) depot.push(art(2, -30_000), art(3, MARGE - 1000));
      const f = path.join(tmp(), 'd.json');
      await lireDuPassage(f, '7', { lancer: github(() => depot), ouvrir: id => JSON.stringify(id === 1 ? fraiche : {}), pauses: [] });
      listes.push(lireDurees(f));
    }
    expect(lances(listes).sort()).toEqual([...FICHIERS].sort());
  });
  it('le plus récent d\'avant le passage, même derrière plus d\'une page de neufs', async () => {
    const neufs = Array.from({ length: 130 }, (_, k) => art(100 + k, -1000 * (k + 1)));
    expect(await lit([...neufs, art(5, 3 * MARGE), art(6, 2 * MARGE)])).toBe('{"id":6}');
  });
  it('ni fork, ni autre branche, ni expiré : sans artefact bon, la liste versionnée pour tous', async () => {
    const fork = art(1, MARGE * 2, { workflow_run: { head_branch: 'main', repository_id: 1, head_repository_id: 2 } });
    const branche = art(2, MARGE * 2, { workflow_run: { head_branch: 'x', repository_id: 1, head_repository_id: 1 } });
    expect(await lit([fork, branche, art(3, MARGE * 2, { expires_at: iso(T - 1) })])).toBe('{}');
    expect(await lit([])).toBe('{}');
  });
  it('« je n\'ai pas pu demander » n\'est pas « aucun artefact » : quelques essais, puis le lot échoue sans rien écrire', async () => {
    const f = path.join(tmp(), 'd.json');
    let demandes = 0;
    await expect(lireDuPassage(f, '7', { lancer: () => { demandes++; throw new Error('HTTP 502'); }, pauses: [0, 0, 0] })).rejects.toThrow(/impossibles à demander.*502/);
    expect(demandes).toBe(4);
    await expect(lit([art(1, 2 * MARGE)], () => { throw new Error('archive'); })).rejects.toThrow(/archive/);
    expect(() => lireDurees(f)).toThrow();
    // une panne passagère se rattrape
    let k = 0;
    const g = github(() => [art(1, 2 * MARGE)]);
    await lireDuPassage(f, '7', { lancer: a => { if (!k++) throw new Error('502'); return g(a); }, ouvrir: () => '{"a":1}', pauses: [0] });
    expect(readFileSync(f, 'utf8')).toBe('{"a":1}');
  });
  it('une liste vide ou abîmée laisse la liste versionnée, sans échec', () => {
    const f = path.join(tmp(), 'd.json');
    for (const texte of ['{}', 'pas du JSON', '{"a": "x"}']) { writeFileSync(f, texte); expect(lireDurees(f, { z: 2 })).toEqual({ z: 2 }); }
    expect(lireDurees(undefined, { z: 2 })).toEqual({ z: 2 });
  });
  it('la liste se relève à la médiane des passages entiers, avec ou sans le drapeau de gh', () => {
    expect(mediane([5, 1, 9])).toBe(5);
    expect(mediane([1, 2])).toBe(1.5);
    for (const ancien of [false, true]) {
      const gh = ([, ...a]) => {
        if (a[0] === '--allow-escape-sequences') { if (ancien) throw Object.assign(new Error('x'), { stderr: 'unknown flag: --allow-escape-sequences' }); a.shift(); }
        const run = a[0].match(/runs\/(\d+)\/jobs/)?.[1];
        if (run) return Buffer.from(JSON.stringify({ jobs: [{ id: run, name: 'Essais (lot 1)', conclusion: 'success' }] }));
        const id = a[0].match(/jobs\/(\d+)\/logs/)[1];
        return Buffer.from(`${id === '4' ? 'sélection : choix\n' : ''}durées (s) : {"a":${id * 10}}\n`);
      };
      expect(releve(['1', '2', '3', '4'], gh)).toEqual({ lus: 3, durees: { a: 20 } });
    }
    expect(() => api('x', () => { throw new Error('404'); })).toThrow('404');
  });
  it('publication.yml : chaque lot lit les durées puis partage d\'après elles', () => {
    const essais = CI.slice(CI.indexOf('\n  essais:'), CI.indexOf('\n  construction:'));
    const rang = ['--lire="$RUNNER_TEMP/durees/durees-essais.json"', 'DUREES_ESSAIS: ${{ runner.temp }}/durees/durees-essais.json', '--only=vitest'].map(t => essais.indexOf(t));
    expect(rang.every((r, i) => r > 0 && r > (rang[i - 1] ?? 0))).toBe(true);
    expect(essais).not.toContain('durees-passage');
  });
});
