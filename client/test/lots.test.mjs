// T725 : le partage des essais entre les machines de GitHub n'en perd aucun, n'en double aucun, et reste équilibré.
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { api, lireDurees, mediane, nomEssai, partage, proposer, recevoir, releve, VERSIONNEES } from './lots.mjs';

const ICI = new URL('.', import.meta.url), FICHIERS = readdirSync(ICI, { recursive: true }).map(String).filter(f => /\.test\.\w+$/.test(f));
const CI = readFileSync(new URL('../../.github/workflows/publication.yml', ICI), 'utf8');
const N = +CI.match(/--lot=\$\{\{ matrix\.lot \}\}\/(\d+)/)[1];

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
  it('GitHub lance tous les lots, de 1 à n', () => {
    expect(CI.match(/lot: \[([\d, ]+)\]/)[1].split(',').map(Number)).toEqual(Array.from({ length: N }, (_, i) => i + 1));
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
  it('tous les lots relisent le même fichier, quoi que chacun ait proposé, et rien ne se perd', async () => {
    const depot = [], lancer = () => Buffer.from(JSON.stringify({ artifacts: depot.map((_, id) => ({ id })) })), ouvrir = id => depot[id];
    const listes = [];
    for (let i = 0; i < N; i++) {
      const d = tmp(), propose = path.join(d, 'propose.json');
      // lot pair : lit la liste de main ; lot impair : GitHub ne lui répond pas, il propose la liste vide
      proposer(propose, i % 2 ? () => { throw new Error('panne'); } : () => Buffer.from(JSON.stringify({ artifacts: [
        { id: 1, expired: false, created_at: '2', workflow_run: { head_branch: 'main', repository_id: 1, head_repository_id: 1 } }] })), () => JSON.stringify(fraiche));
      if (!depot.length) depot.push(readFileSync(propose));
      await recevoir(d, '1', { lancer, ouvrir, pause: 0 });
      listes.push(lireDurees(path.join(d, 'durees-essais.json')));
    }
    expect(lances(listes).sort()).toEqual([...FICHIERS].sort());
  });
  it('un lot qui ne peut pas relire échoue, il ne partage pas seul', async () => {
    await expect(recevoir(tmp(), '1', { lancer: () => Buffer.from('{"artifacts":[]}'), essais: 3, pause: 0 })).rejects.toThrow(/illisibles/);
    expect(() => lireDurees(path.join(tmp(), 'absent.json'))).toThrow();
  });
  it('une liste vide ou abîmée laisse la liste versionnée, sans échec', () => {
    const f = path.join(tmp(), 'd.json');
    for (const texte of ['{}', 'pas du JSON', '{"a": "x"}']) { writeFileSync(f, texte); expect(lireDurees(f, { z: 2 })).toEqual({ z: 2 }); }
    expect(lireDurees(undefined, { z: 2 })).toEqual({ z: 2 });
  });
  it('une PR d\'un fork ne fournit pas les durées', () => {
    const f = path.join(tmp(), 'd.json');
    proposer(f, () => Buffer.from(JSON.stringify({ artifacts: [{ id: 1, created_at: '2', workflow_run: { head_branch: 'main', repository_id: 1, head_repository_id: 2 } }] })), () => '{"a":1}');
    expect(readFileSync(f, 'utf8')).toBe('{}');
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
  it('publication.yml : les lots proposent, déposent, relisent, puis partagent d\'après ce fichier', () => {
    const essais = CI.slice(CI.indexOf('\n  essais:'), CI.indexOf('\n  construction:'));
    const rang = ['--proposer=', 'name: durees-passage', '--recevoir=', 'DUREES_ESSAIS:', '--only=vitest'].map(t => essais.indexOf(t));
    expect(rang.every((r, i) => r > 0 && r > (rang[i - 1] ?? 0))).toBe(true);
    expect(essais).not.toContain('overwrite');
  });
});
