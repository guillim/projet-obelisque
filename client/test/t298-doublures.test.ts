// T298 : tant qu'un modèle du paquet manque, ses personnes prennent le corps d'un modèle arrivé (rendu.ts, doublures), puis le
// leur ; le rendu entier sur le banc, les modèles du paquet commité posés un à un. Le témoin (aucune préférence donnée, le
// comportement d'avant T298) doit donner les profils de secours et aucun corps de foule remplacé.
import { describe, expect, it } from 'vitest';
import { inflateRaw } from '../src/blob';
import { GENRE_FOULE, GENRE_JOUEUR, PROFILE_COUNT } from '../src/people';
import { doubluresDe, ordreDe } from '../src/personnages/paquet';
import { modelePlace } from '../src/personnages/sosies';
import { banc, type Banc } from './banc-pose';
import { fichierPaquet } from './paquet-commite';
import CONCERT from '../src/concert.ts?raw';

interface M { nom: string; joueurs: number[]; fichiers: { geo: { taille: number } } }
const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: M[] };
const NOMS = MAN.modeles.map(m => m.nom), rang = (nom: string) => NOMS.indexOf(nom);

/** Pose le modèle de rang k comme le fait paquet.ts (`tout` : personne ne regarde). */
async function poser(b: Banc, k: number, tout: boolean): Promise<void> {
  const { cartesAttente, lireGeo } = await import('../src/personnages/proches'), m = MAN.modeles[k];
  const octets = inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille);
  b.P.modele(lireGeo(octets.buffer as ArrayBuffer), cartesAttente(), k, MAN.modeles.length, m.joueurs, [[null, 1]], tout);
}
/** Rang du modèle dessiné pour la personne i, −1 si c'est un profil de secours. */
const corps = (b: Banc, i: number): number => { const t = b.P.proches(i).tenue; return t === '' ? -1 : +t.split('/')[0]; };
// dix promeneurs aux places 0 à 9 (modèle : `modelePlace` de sosies.ts, un tour de onze places sur huit modèles depuis T303), un
// joueur et une personne de la foule au modèle f2
/** Modèle du promeneur de la place i, et un promeneur (0 à 9) qui porte le modèle de ce nom. */
const modeleDe = (i: number): number => modelePlace(i, NOMS.length);
const pieton = (nom: string): number => { const i = Array.from({ length: 10 }, (_, k) => k).find(k => modeleDe(k) === rang(nom)); if (i === undefined) throw new Error('aucun promeneur sur ' + nom); return i; };
const N = 12, JOUEUR = 10, FOULE = 11;
async function scene(doublures: boolean): Promise<Banc> {
  const b = await banc(N);
  for (let i = 0; i < 10; i++) b.P.look(i, i, 0x8090a0);
  b.P.look(JOUEUR, 2, 0xcc3322, GENRE_JOUEUR);
  b.P.look(FOULE, 3, 0x334455, GENRE_FOULE, { rang: rang('f2'), t: new Float32Array(12).fill(0.5), o: 0 });
  if (doublures) b.P.doublures(doubluresDe(MAN.modeles));
  return b;
}

describe('ordre et préférences (paquet.ts)', () => {
  it('le modèle du joueur d\'abord, puis celui des joueurs de l\'autre sexe, puis les autres dans l\'ordre du manifeste', () => {
    for (let pj = 0; pj < PROFILE_COUNT; pj++) {
      const o = ordreDe(MAN.modeles, pj), moi = MAN.modeles.find(m => m.joueurs.includes(pj))!;
      expect(o[0]).toBe(moi);
      expect(o[1].joueurs.length).toBeGreaterThan(0);
      expect(o[1].nom[0]).not.toBe(moi.nom[0]);
      const reste = o.slice(2).map(m => m.nom);
      expect(reste).toEqual(NOMS.filter(n => n !== o[0].nom && n !== o[1].nom));
    }
    // le manifeste commité a bien des joueurs des deux sexes : sans cela l'essai ci-dessus ne dirait rien
    expect(new Set(MAN.modeles.filter(m => m.joueurs.length).map(m => m.nom[0])).size).toBe(2);
  });
  it('une doublure n\'est jamais le modèle lui-même, et celles du même sexe passent devant', () => {
    const d = doubluresDe(MAN.modeles);
    d.forEach((pref, r) => {
      expect([...pref].sort()).toEqual(NOMS.map((_, q) => q).filter(q => q !== r));
      const memes = pref.filter(q => NOMS[q][0] === NOMS[r][0]).length;
      expect(pref.slice(0, memes).every(q => NOMS[q][0] === NOMS[r][0])).toBe(true);
      expect(pref.slice(memes).every(q => NOMS[q][0] !== NOMS[r][0])).toBe(true);
    });
  });
});

describe('doublures dans le rendu', () => {
  it('concert.ts ne lève la limite de prises par image que sur une pose faite sans que personne regarde', () => {
    expect(CONCERT).toContain('maxi = people.aveugle() ? nNear : PRISES_MAX; c < nc && prises < maxi;');
  });
  it('un seul modèle posé avant le départ : tout le monde a un corps du paquet, le témoin sans doublure non', async () => {
    const b = await scene(true), temoin = await scene(false), h1 = rang('h1');
    await poser(b, h1, true); await poser(temoin, h1, true);
    for (let i = 0; i < 10; i++) {
      expect(corps(b, i), `promeneur ${i}`).toBe(h1);
      expect(corps(temoin, i), `témoin ${i}`).toBe(modeleDe(i) === h1 ? h1 : -1);
      // ce à quoi la personne ressemblera (file des crêpes, sosies.ts) ne suit pas la doublure
      expect(b.P.silhouette(i)).toBe(temoin.P.silhouette(i));
    }
    expect(corps(b, FOULE)).toBe(h1); expect(corps(temoin, FOULE)).toBe(-1);
    for (let r = 0; r < NOMS.length; r++) { expect(b.P.modelePret(r)).toBe(true); expect(temoin.P.modelePret(r)).toBe(r === h1); }
    // le joueur n'a jamais de doublure : le profil 2 porte f1, pas encore là
    expect(MAN.modeles[rang('f1')].joueurs).toContain(2);
    expect(corps(b, JOUEUR)).toBe(-1);
  });
  it('rien de posé : aucune doublure, personne ne change', async () => {
    const b = await scene(true);
    for (let i = 0; i < N; i++) expect(corps(b, i)).toBe(-1);
    for (let r = 0; r < NOMS.length; r++) expect(b.P.modelePret(r)).toBe(false);
  });
  it('en jeu, hors champ : chacun prend la doublure de son sexe quand elle arrive, puis son propre corps', async () => {
    const b = await scene(true), h1 = rang('h1'), f1 = rang('f1'), f2 = rang('f2');
    expect(b.P.aveugle()).toBe(false);
    await poser(b, h1, true);
    // posé sans que personne regarde : les places des foules se prennent toutes à l'image suivante (concert.ts), et à elle seule
    expect(b.P.aveugle()).toBe(true); b.P.commit(); expect(b.P.aveugle()).toBe(false);
    // partie lancée : le modèle arrive sans `tout`, le changement se fait à l'image suivante pour qui n'est pas en vue
    await poser(b, f1, false);
    expect(b.P.aveugle()).toBe(false);
    expect(corps(b, pieton('f2'))).toBe(h1);
    b.P.commit();
    expect(corps(b, pieton('f1'))).toBe(f1); expect(corps(b, FOULE)).toBe(f1);
    // chaque modèle qui manque encore : la doublure de son sexe (T303 : les trois nouveaux corps compris)
    for (const nom of NOMS) if (nom !== 'h1' && nom !== 'f1') expect(corps(b, pieton(nom)), nom).toBe(nom[0] === 'f' ? f1 : h1);
    expect(corps(b, JOUEUR)).toBe(f1);
    for (let k = 0; k < NOMS.length; k++) if (k !== h1 && k !== f1) await poser(b, k, false);
    b.P.commit();
    for (let i = 0; i < 10; i++) expect(corps(b, i), `promeneur ${i}`).toBe(modeleDe(i));
    // les dix promeneurs de l'essai portent bien tous les modèles du paquet : sans cela la boucle ci-dessus en laisserait de côté
    expect(new Set(Array.from({ length: 10 }, (_, i) => modeleDe(i))).size).toBe(NOMS.length);
    expect(corps(b, FOULE)).toBe(f2);
    expect(b.P.proches().attente).toBe(0);
  });
});
