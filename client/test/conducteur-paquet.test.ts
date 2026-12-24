// T177 (B321, fin) — le buste au volant d'un joueur a la tête du corps qu'il a à pied. Avec le paquet des personnes proches, le
// joueur à pied est h1 ou f1 selon son profil (`joueurs` de tools/humans/proches/modeles.json) : le buste prend la tête de ce modèle,
// dès l'image où le modèle arrive, pour moi comme pour un autre joueur ; sans paquet, celle du profil. Sans navigateur : la table,
// la règle pure, le vrai rendu des personnes (banc) avec le paquet du dépôt, et le branchement de jeu/rendu.ts.
import { describe, it, expect } from 'vitest';
import { banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { fichierPaquet } from './paquet-commite';
import { allureJoueur, conducteurPartagee, lireAllure, MODELES_ALLURE, PEAUX, PROFILS_ALLURE, TEINTES_CHEVEUX } from '../src/cars-conducteur';
import { PLAYER_COLORS } from '../../shared/proto';

interface Mod { nom: string; joueurs: number[] }
const manifeste = () => (JSON.parse(fichierPaquet('manifeste')) as { modeles: Mod[] }).modeles;

describe('B321 — avec le paquet, le buste a la tête du modèle que le joueur porte à pied', () => {
  it('la table est celle de modeles.json et du paquet commité : mêmes modèles de joueurs, aux mêmes rangs, mêmes profils', async () => {
    const source = JSON.parse((await import('../../tools/humans/proches/modeles.json?raw')).default as string) as Mod[];
    for (const liste of [source, manifeste()]) {
      const deJoueurs = liste.map((m, rang) => ({ rang, nom: m.nom, joueurs: m.joueurs })).filter(m => m.joueurs.length > 0);
      expect(deJoueurs).toEqual(MODELES_ALLURE.map((m, rang) => ({ rang, nom: m.nom, joueurs: m.joueurs })));
    }
    // chaque profil a son modèle, un seul
    expect(MODELES_ALLURE.flatMap(m => m.joueurs).sort((a, b) => a - b)).toEqual(PROFILS_ALLURE.map((_, pf) => pf));
    for (const m of MODELES_ALLURE) { expect(TEINTES_CHEVEUX[m.cheveux]).toBeDefined(); expect(PEAUX[m.peau]).toBeDefined(); }
  });

  it('tous les profils d\'un modèle ont sa tête et des manches longues, le haut reste à la couleur du joueur ; hors de la table, le profil', () => {
    MODELES_ALLURE.forEach((m, rang) => { for (const pf of m.joueurs) for (const c of [pf % 8, (pf + 3) % 8])
      expect(lireAllure(allureJoueur(PLAYER_COLORS[c], pf, rang)), `${m.nom}, profil ${pf}`).toEqual({ haut: c, cheveux: m.cheveux, peau: m.peau, longs: m.longs, courtes: false }); });
    // le cas de la revue : le profil 5 a la peau la plus foncée de la table, il marche en h1 ; le buste ne garde pas la peau du profil
    expect(lireAllure(allureJoueur(PLAYER_COLORS[0], 5)).peau).toBe(4); expect(lireAllure(allureJoueur(PLAYER_COLORS[0], 5, 0)).peau).toBe(MODELES_ALLURE[0].peau);
    expect(MODELES_ALLURE[0].peau).not.toBe(4);
    // sans paquet (−1), ou rang d'un modèle que les joueurs ne portent pas : l'allure du profil, inchangée
    for (let pf = 0; pf < 10; pf++) for (const rang of [-1, MODELES_ALLURE.length, 4, 99]) expect(allureJoueur(PLAYER_COLORS[pf % 8], pf, rang)).toBe(allureJoueur(PLAYER_COLORS[pf % 8], pf));
    // couleur inconnue : teinte de ville, tête du modèle quand même
    expect(lireAllure(allureJoueur(-1, 2, 1))).toMatchObject({ cheveux: MODELES_ALLURE[1].cheveux, peau: MODELES_ALLURE[1].peau });
    expect(lireAllure(allureJoueur(-1, 2, 1)).haut).toBeGreaterThanOrEqual(PLAYER_COLORS.length);
  });

  it('vrai rendu des personnes : le paquet arrive pendant qu\'on conduit, le buste change, le mien et celui d\'un autre joueur', async () => {
    const b = await banc(4), modeles = b.P.modelesJoueurs();
    const moi = { couleur: PLAYER_COLORS[2], pf: 5 }, autre = { color: PLAYER_COLORS[6], pf: 6 };
    // l'état que jeu/rendu.ts garde d'une image à l'autre : la table est lue, jamais recopiée
    const etat = { mode: 'car' as const, driving: 3, moi, distant: false, autre: undefined as { color: number; pf: number } | undefined, chocs: 0, modeles };
    const lui = { ...etat, distant: true, autre };
    // sans paquet : personne n'a de modèle, les deux bustes sont ceux des profils
    expect(Array.from(modeles)).toEqual(PROFILS_ALLURE.map(() => -1));
    expect(conducteurPartagee(3, etat)).toBe(allureJoueur(moi.couleur, moi.pf)); expect(conducteurPartagee(5, lui)).toBe(allureJoueur(autre.color, autre.pf));
    await chargerPaquet(b);
    // le paquet est là : la même table, sans rien redemander, donne à chaque profil le rang de son modèle dans le paquet
    expect(b.P.modelesJoueurs()).toBe(modeles);
    const man = manifeste(); expect(Array.from(modeles)).toEqual(PROFILS_ALLURE.map((_, pf) => man.findIndex(m => m.joueurs.includes(pf))));
    const a = lireAllure(conducteurPartagee(3, etat)), d = lireAllure(conducteurPartagee(5, lui));
    expect(a).toEqual({ haut: 2, cheveux: MODELES_ALLURE[0].cheveux, peau: MODELES_ALLURE[0].peau, longs: MODELES_ALLURE[0].longs, courtes: false });
    expect(d).toEqual({ haut: 6, cheveux: MODELES_ALLURE[1].cheveux, peau: MODELES_ALLURE[1].peau, longs: MODELES_ALLURE[1].longs, courtes: false });
    // et ce n'est plus la tête du profil : 5 avait la peau la plus foncée, 6 les cheveux longs
    expect(conducteurPartagee(3, etat)).not.toBe(allureJoueur(moi.couleur, moi.pf)); expect(conducteurPartagee(5, lui)).not.toBe(allureJoueur(autre.color, autre.pf));
    // un joueur absent de la liste du relais (profil pris du numéro de la voiture) : quelqu'un quand même
    expect(conducteurPartagee(5, { ...lui, autre: undefined })).toBeGreaterThan(0);
    // les autres règles tiennent : à pied personne, voiture qui fume personne
    expect(conducteurPartagee(3, { ...etat, mode: 'foot' })).toBe(0); expect(conducteurPartagee(5, { ...lui, chocs: 99 })).toBe(0);
  });

  it('jeu/rendu.ts donne à la règle la table vivante du rendu des personnes, dans un état gardé d\'une image à l\'autre', async () => {
    const src = (await import('../src/jeu/rendu.ts?raw')).default as string;
    expect(src).toContain('modeles: people.modelesJoueurs() };');
    expect(src).toContain('const qui = conducteurPartagee(i, volant);');
    // plus d'objet construit dans l'appel (un par voiture et par image avant T177)
    expect(src).not.toMatch(/conducteurPartagee\(i, \{/);
  });
});
