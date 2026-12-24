// T61 : carte des fichiers modifiés vers les étapes profondes de check.mjs (test/impact.mjs)
import { describe, expect, it } from 'vitest';
// @ts-expect-error module JavaScript des outils de test, sans déclaration de types
import { impact, PROFOND } from './impact.mjs';

const CONNUES = ['punch', 'kick', 'takedown', 't47', 'demarrage', 'multi', 'concert', 'densite'];
const de = (...f: string[]) => [...(impact(f, CONNUES) as { etapes: Set<string> }).etapes].sort();
describe('impact des fichiers modifiés (check --impact)', () => {
  it('documents, captures et tests unitaires : aucune étape profonde', () => {
    expect(de('PLAN.md', 'PROGRESS.md', 'qa/t5/x.jpg', 'client/test/sim.test.ts', '.claude/agents/builder.md', 'CLAUDE.md', 'PLAN-archive.md', 'CONTRIBUTING.md', 'docs/domaines/decor.md', '.gitignore', 'qa/regression/accepte.json')).toEqual([]);
  });
  it('rendu (décor, personnages, voitures, nuanceurs, caméra) et fichier sans règle : toute la passe profonde', () => {
    for (const f of ['client/src/decor/sol.ts', 'client/src/personnages/calin.ts', 'client/src/cars.ts', 'client/src/jeu/rendu.ts', 'shared/world.ts', 'tools/humans/bake.py', 'client/src/inconnu.ts']) expect(de(f)).toEqual([PROFOND]);
  });
  it('comportements, gestes, réseau, paquet photo : leurs étapes seulement', () => {
    expect(de('shared/comportements/selfie.ts')).toEqual(expect.arrayContaining(['npc', 'but', 't43', 'densite']));
    expect(de('shared/comportements/selfie.ts')).not.toContain(PROFOND);
    expect(de('shared/kick.ts')).toEqual(expect.arrayContaining(['kick', 'punch', 'takedown']));
    expect(de('server/index.ts')).toEqual(['casse-serveur', 'epave-serveur', 'multi']);
    for (const e of ['explosion', 't69', 'f1', 'voitures']) expect(de('shared/car.ts')).toContain(e);
    expect(de('client/src/hd.ts')).toEqual(expect.arrayContaining(['hd', 'charge']));
    expect(de('client/test/t47.mjs')).toEqual(['t47']);
    expect(de('client/src/jeu/actions/selfie.ts')).toEqual(expect.arrayContaining(['punch', 'npc', 'concert', 'densite', 'crepes', 'ballon', 'demarrage']));
    expect(de('client/test/gl-compte.mjs')).toEqual(['demarrage']);
  });
  it('revue du 21 déc. : dans le doute, toute la passe profonde', () => {
    for (const f of ['client/src/jeu/monde.ts', 'client/src/jeu/boucle.ts', 'client/src/jeu/crochets.ts', 'client/src/jeu/hud.ts', 'client/src/jeu/pas.ts', 'client/src/jeu/coups.ts']) expect(de(f)).toEqual([PROFOND]);
    expect(de('shared/proto.ts')).toEqual([PROFOND, 'multi']);
    expect(de('client/test/vue.mjs')).toEqual([PROFOND]);
  });
  it('revue du 21 déc. : gestes et voitures tirent aussi les foules et les buts', () => {
    expect(de('shared/punch.ts')).toEqual(expect.arrayContaining(['concert', 'densite', 'crepes', 'ballon']));
    expect(de('shared/traffic.ts')).toEqual(expect.arrayContaining(['densite', 'but', 't43', 'concert']));
  });
  it('T86 : multi seulement pour le code multijoueur et son script', () => {
    for (const f of ['server/index.ts', 'shared/proto.ts', 'shared/instantane.ts', 'client/src/net.ts', 'client/src/jeu/reseau.ts', 'client/test/multi.mjs']) expect(de(f), f).toContain('multi');
    for (const f of ['shared/punch.ts', 'shared/peds.ts', 'shared/car.ts', 'shared/balloon.ts', 'shared/emote.ts', 'client/src/jeu/actions/coups.ts', 'client/src/jeu/accueil.ts', 'client/src/scene.ts', 'shared/world.ts', 'client/test/avec-paquet.mjs', 'client/test/port.mjs']) expect(de(f), f).not.toContain('multi');
  });
});
