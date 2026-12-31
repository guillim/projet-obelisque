// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';
import { makeGoals, stepGoals } from '@shared/but';
import { makeCrepes, seedCrepes, stepCrepes } from '@shared/crepes';
import { VENDOR } from '@shared/camion';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { makeProps } from '@shared/world';
import { BAS, HAUTS, NB_HAUTS } from '../src/personnages/tenues';
import { AMBIANCE, COIFFURES, distincts, ecartHaut, JOUEUR, MODELES, PLACES, TOUR, basPlace, coiffurePlace, hautPlace, modelePlace, placeDe, rangPlace, sosieFile, sosieGroupe } from '../src/personnages/sosies';
import { epingle } from '@shared/comportements/caracteres/postes';
import { banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { fichierPaquet } from './paquet-commite';

const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const MESURE = !!ENV.T171_MESURE, N = 42, DT = 1 / 60, A = AMBIANCE;
const MAN = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; joueurs: number[]; cheveux: [string | null, number][] }[] };
const coiffure = (p: number) => rangPlace(p) % COIFFURES[modelePlace(p)];
const monde = (graine: number) => { const peds = makePeds(N), crepes = makeCrepes(A, 1337 + graine); seedCrepes(crepes, peds, A); return { peds, crepes, goals: makeGoals(A, 5151 + graine) }; };
const RANGS = Int16Array.from({ length: A }, (_, i) => i);

interface Bilan { pres: number; modele: number; cheveux: number; groupe: number; file: number; jumeaux: number; fileMax: number; longue: number; vide: number }
/** `sec` secondes des vrais promeneurs du jeu (buts, file du camion, circulation). veto : la règle de la file, avec PLACES. Pour
 *  chaque table de `comptees`, toutes les demi-secondes : paires à moins de 2 m, dont de même modèle ; cheveux : paires de même modèle et coiffure à moins de 15 m ;
 *  membres d'un groupe de même modèle ; à chaque pas, deux personnes de même modèle (file) ou qui se ressemblent (jumeaux) parmi celles qui attendent au comptoir ; vide : part du temps sans personne qui attend.
 *  longue : plus longue durée (s) d'une paire de même modèle à moins de 2 m. C : secondes passées à moins de 2,5 m, par paire. */
function jouer(graine: number, sec: number, veto: boolean, comptees: Int16Array[], C?: Float32Array, mi?: { sec: number; bilan?: Bilan[] }): Bilan[] {
  const { peds, crepes, goals } = monde(graine), props = makeProps(), ai = makeTraffic(14), go: (PedGo | null)[] = new Array(N).fill(null), pris: number[] = [];
  const B = comptees.map(() => ({ pres: 0, modele: 0, cheveux: 0, groupe: 0, file: 0, jumeaux: 0, fileMax: 0, longue: 0, vide: 0 })), duree = comptees.map(() => new Float32Array(A * A));
  for (let n = 0; n < Math.round(sec / DT); n++) {
    // le bilan à mi-course est celui d'une simulation arrêtée là
    if (mi && n === Math.round(mi.sec / DT)) mi.bilan = B.map(b => ({ ...b }));
    stepTraffic(ai, [], DT, peds.slice(0, A).map(p => p.st), true);
    go.fill(null); pris.length = 0; pris.push(modelePlace(PLACES[VENDOR]));
    stepCrepes(crepes, peds, A, go, null, DT, i => veto && crepes.line.indexOf(i) < 0 && sosieGroupe(peds, crepes, i, j => modelePlace(PLACES[j]), pris), props);
    stepGoals(goals, peds, A, go, ai.map(c => ({ x: c.st.x, y: c.st.y, v: Math.hypot(c.st.vx, c.st.vy) })), DT, i => crepes.arr[i] >= 0, props);
    stepPeds(peds, [], DT, go, props, A, ai.map(c => c.st));
    const la = crepes.line.filter(k => crepes.arr[k] >= 0 && crepes.arr[k] <= crepes.clock);
    comptees.forEach((pl, c) => { let f = 0, s = 0; for (let a = 0; a < la.length; a++) for (let b = a + 1; b < la.length; b++) if (modelePlace(pl[la[a]]) === modelePlace(pl[la[b]])) { f++; if (!distincts(la[a], la[b])) s++; }
      B[c].file += f > 0 ? 1 : 0; B[c].jumeaux += s > 0 ? 1 : 0; B[c].fileMax = Math.max(B[c].fileMax, la.length); B[c].vide += la.length ? 0 : DT / sec; });
    if (n % 30) continue;
    for (let i = 0; i < A; i++) for (let j = i + 1; j < A; j++) {
      // T932 : un personnage à caractère porte sa propre tenue (Habit), pas celle de sa place : il ne ressemble à personne par elle
      if (epingle(i) || epingle(j)) continue;
      const d = Math.hypot(peds[i].st.x - peds[j].st.x, peds[i].st.y - peds[j].st.y), g = peds[i].grp >= 0 && peds[i].grp === peds[j].grp;
      if (C && d < 2.5) { C[i * A + j] += 0.5; C[j * A + i] += 0.5; }
      comptees.forEach((pl, c) => { const a = pl[i], b = pl[j], meme = modelePlace(a) === modelePlace(b), D = duree[c];
        if (g && meme) B[c].groupe++;
        // de loin encore, deux têtes pareilles se voient ; à moins de 2 m il n'y en avait que 8 relevés en 6 × 600 s, puis aucun : rien à mesurer
        if (meme && d < 15 && coiffure(a) === coiffure(b)) B[c].cheveux++;
        if (d >= 2 || !meme) { D[i * A + j] = 0; if (d < 2) B[c].pres++; return; }
        B[c].pres++; B[c].modele++; D[i * A + j] += 0.5; B[c].longue = Math.max(B[c].longue, D[i * A + j]); });
    }
  }
  return B;
}

// T223 : les graines 0 à 2 avec la règle servent aux deux contrôles : une seule simulation de 900 s, relevée aussi à 600 s
const partages = new Map<number, { a600: Bilan[]; a900: Bilan[] }>();
function partagee(g: number): { a600: Bilan[]; a900: Bilan[] } {
  let r = partages.get(g);
  if (!r) { const mi: { sec: number; bilan?: Bilan[] } = { sec: 600 }, a900 = jouer(g, 900, true, [PLACES, RANGS], undefined, mi); partages.set(g, r = { a600: mi.bilan!, a900 }); }
  return r;
}

// ---- Écriture de PLACES (SOSIES=1) : qui côtoie qui, puis la permutation où ceux qui se côtoient se ressemblent le moins ----
/** À quel point deux places se ressemblent : 0 pour deux modèles différents ; sinon 4, plus la même coiffure (3), le même profil de
 *  secours (sans le paquet : (7 p + 3) mod 10), un haut proche (écart sous 0,3), le même bas. */
function ressemblance(a: number, b: number): number {
  if (modelePlace(a) !== modelePlace(b)) return 0;
  return 4 + (coiffure(a) === coiffure(b) ? 3 : 0) + (a % 10 === b % 10 ? 1 : 0) + Math.max(0, 1 - ecartHaut(a, b) / 0.3) + (basPlace(a) === basPlace(b) ? 0.5 : 0);
}
/** Le vendeur et la file du départ : jamais un modèle que porte un joueur (il se verrait en face de lui au comptoir). */
const reserves = (): number[] => [VENDOR, ...monde(0).crepes.line];
/** Longueur de pas (m) du promeneur de rang i s'il porte la place p, en L[i * A + p] : mesurée comme dans t304.test.ts. */
async function foulees(): Promise<Float64Array> {
  const L = new Float64Array(A * A), b = await banc(A, 1); await chargerPaquet(b);
  for (let d = 0; d < A; d++) {
    b.P.places(Int16Array.from(RANGS, i => (i + d) % A));
    for (let k = 0; k < A; k++) {
      b.P.look(k, 0, 0x808080); b.P.entree(k, 0);
      let t = 50 + d * 20, tours = 0, av = 0;
      for (let n = 0; n < 600; n++, t += 1 / 60) { b.P.pose(k, { x: k * 3, y: n * 1.2 / 60, h: Math.PI / 2, phase: 0, speed: 1.2 }, t); let e = b.P.foulee(k) - av; e -= Math.round(e); tours += e; av = b.P.foulee(k); }
      L[k * A + (k + d) % A] = 599 * 1.2 / 60 / tours;
    }
  }
  return L;
}
/** T304 : ceux qui ne doivent pas marcher au pas l'un de l'autre : les membres des vrais groupes, et les places qui se suivent que juge
 *  t304.test.ts. */
function jamaisAuPas(): [number, number][] {
  const { peds } = monde(0), o: [number, number][] = [0, 9, 18, 27].flatMap((g): [number, number][] => [[g, g + 1], [g + 1, g + 2], [g + 4, g + 5]]);
  for (let i = 0; i < A; i++) for (let j = i + 1; j < A; j++) if (peds[i].grp >= 0 && peds[i].grp === peds[j].grp && !o.some(c => c[0] === i && c[1] === j)) o.push([i, j]);
  return o;
}
/** Recherche locale par échanges, depuis l'ordre des rangs puis depuis 40 mélanges tirés d'une suite fixe : la moins coûteuse. */
function repartir(W: Float32Array, L: Float64Array): Int16Array {
  const S = new Float32Array(A * A); for (let i = 0; i < A; i++) for (let j = 0; j < A; j++) S[i * A + j] = i === j ? 0 : ressemblance(i, j);
  const U = new Float32Array(A * A); for (const i of reserves()) for (let p = 0; p < A; p++) if (JOUEUR[modelePlace(p)]) U[i * A + p] = 1e9;
  // deux qui marchent ensemble avec moins de 3,5 % d'écart de pas : interdit
  const paires = jamaisAuPas(), auPas = (pl: Int16Array) => { let c = 0; for (const [i, j] of paires) if (Math.abs(L[i * A + pl[i]] / L[j * A + pl[j]] - 1) < 0.035) c += 1e9; return c; };
  const cout = (pl: Int16Array) => { let c = auPas(pl); for (let i = 0; i < A; i++) c += U[i * A + pl[i]]; for (let i = 0; i < A; i++) for (let j = i + 1; j < A; j++) c += W[i * A + j] * S[pl[i] * A + pl[j]]; return c; };
  let r = 12345, meilleur = RANGS, cm = Infinity; const tire = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let essai = 0; essai <= 40; essai++) {
    const pl = Int16Array.from(RANGS); if (essai) for (let i = A - 1; i > 0; i--) { const j = Math.floor(tire() * (i + 1)), t = pl[i]; pl[i] = pl[j]; pl[j] = t; }
    for (let tour = 0, mieux = true; mieux && tour < 200; tour++) { mieux = false;
      for (let i = 0; i < A; i++) for (let j = i + 1; j < A; j++) {
        let d = U[i * A + pl[j]] + U[j * A + pl[i]] - U[i * A + pl[i]] - U[j * A + pl[j]]; const a = pl[i] * A, b = pl[j] * A;
        for (let k = 0; k < A; k++) if (k !== i && k !== j) d += (W[i * A + k] - W[j * A + k]) * (S[b + pl[k]] - S[a + pl[k]]);
        const avant = auPas(pl); let t0 = pl[i]; pl[i] = pl[j]; pl[j] = t0; d += auPas(pl) - avant; t0 = pl[i]; pl[i] = pl[j]; pl[j] = t0;
        if (d < -1e-6) { const t = pl[i]; pl[i] = pl[j]; pl[j] = t; mieux = true; } } }
    const c = cout(pl); if (c < cm - 1e-6) { cm = c; meilleur = pl; }
  }
  return meilleur;
}
describe.skipIf(!ENV.SOSIES)('écriture de PLACES', () => { it('huit fois 900 s, graines 100 à 107 (les contrôles jugent sur d\'autres)', async () => {
  const C = new Float32Array(A * A), { peds, crepes } = monde(0); for (let g = 100; g < 108; g++) jouer(g, 900, false, [], C);
  // secondes côte à côte sur 7200 ; un groupe, la file du départ, et le vendeur avec la tête de file (de part et d'autre du comptoir)
  // comptent comme toujours ensemble ; un fond pour tous les autres, plus lourd entre voisins de zone (T932 : les personnages y comptent aussi)
  const W = C.map((c, k) => { const i = Math.floor(k / A), j = k % A; return i === j ? 0 : (peds[i].grp >= 0 && peds[i].grp === peds[j].grp) || (crepes.line.includes(i) && crepes.line.includes(j)) || (i === VENDOR && j === crepes.line[0]) || (j === VENDOR && i === crepes.line[0]) ? 1e5 : c + 2 + (peds[i].zone === peds[j].zone ? 2000 : 0); });
  const L = await foulees(), pl = repartir(W, L);
  expect(jamaisAuPas().filter(([i, j]) => Math.abs(L[i * A + pl[i]] / L[j * A + pl[j]] - 1) < 0.035), 'au pas').toEqual([]);
  console.log(`export const PLACES = Int16Array.of(${[...pl].join(', ')});`);
}, 600000); });

describe('T171 (B181) : la garde-robe des promeneurs', () => {
  it('une permutation des 36 places ; unicité modèle + haut et parts par modèle comme avant', () => {
    expect(PLACES.length).toBe(A); expect([...PLACES].sort((a, b) => a - b)).toEqual([...RANGS]);
    expect(new Set([...PLACES].map(p => `${modelePlace(p)}/${hautPlace(p, JOUEUR[modelePlace(p)])}`)).size).toBe(A);
    expect(MAN.modeles.length).toBe(MODELES);
    // ce que `distincts` sait du paquet : h1 et f1, que portent les joueurs, perdent la coiffure d'origine
    expect(JOUEUR).toEqual(MAN.modeles.map(m => m.joueurs.length > 0));
    expect(COIFFURES).toEqual(MAN.modeles.map((m, k) => m.cheveux.length - (JOUEUR[k] && m.cheveux.length > 1 && m.cheveux[0][0] === null ? 1 : 0)));
  });
  it('petits groupes, file du départ et voisins de zone : jamais deux fois le même modèle', () => {
    const { peds, crepes } = monde(0); let groupes = 0, zones = 0, zonesAvant = 0;
    for (let i = 0; i < A; i++) for (let j = i + 1; j < A; j++) {
      const meme = modelePlace(PLACES[i]) === modelePlace(PLACES[j]);
      if (peds[i].grp >= 0 && peds[i].grp === peds[j].grp) { groupes++; expect(meme, `groupe ${i}, ${j}`).toBe(false); }
      if (peds[i].zone === peds[j].zone) { if (meme) zones++; if (modelePlace(i) === modelePlace(j)) zonesAvant++; }
    }
    expect(groupes).toBeGreaterThan(8); expect(crepes.line.length).toBe(3);
    expect(new Set(crepes.line.map(k => modelePlace(PLACES[k]))).size).toBe(3);
    if (MESURE) console.log(`paires de même zone et de même modèle : ${zonesAvant} avant, ${zones} après`);
    expect(zonesAvant).toBeGreaterThan(0); expect(zones).toBeLessThan(zonesAvant);
  });
  it('au départ, ni le vendeur ni la file ne portent le modèle d\'un joueur, et le vendeur diffère de la tête de file', () => {
    const { crepes } = monde(0);
    expect(JOUEUR.filter(j => j).length).toBe(2);
    for (const i of reserves()) expect(JOUEUR[modelePlace(PLACES[i])], `promeneur ${i}`).toBe(false);
    expect(modelePlace(PLACES[VENDOR])).not.toBe(modelePlace(PLACES[crepes.line[0]]));
  });
  it('autant de places que de promeneurs d\'ambiance dans le jeu ; au-delà de la table, la place est le rang', () => {
    const src: string = readFileSync(new URL('../src/jeu/monde.ts', import.meta.url), 'utf8'), n = Number(src.match(/PED_AMB = (\d+)/)?.[1]);
    expect(n, 'PED_AMB de jeu/monde.ts : refaire PLACES (SOSIES=1)').toBe(PLACES.length); expect(n).toBe(AMBIANCE);
    expect(src).toMatch(/placeDe\(i\)/); expect(src).not.toMatch(/PLACES\[/);
    expect(placeDe(3)).toBe(PLACES[3]); expect(placeDe(A)).toBe(A); expect(placeDe(A + 5)).toBe(A + 5);
  });
  it('sur un modèle de joueur : ni les cheveux ni le haut d\'origine, quel que soit le promeneur', () => {
    let vus = 0;
    for (let p = 0; p < N; p++) { const m = MAN.modeles[modelePlace(p)]; if (!m.joueurs.length) continue; vus++;
      expect(HAUTS[hautPlace(p, true)], `haut de la place ${p}`).toBeGreaterThanOrEqual(0);
      expect(coiffurePlace(p, m.cheveux.length, true, m.cheveux[0][0] === null), `cheveux de la place ${p}`).toBeGreaterThan(0); }
    // T303 : le compte vient du tour des modèles (11 des 36 places d'ambiance sur h1 ou f1), plus un seuil fixé pour cinq modèles
    expect(vus).toBe([...Array(N).keys()].filter(p => JOUEUR[modelePlace(p)]).length); expect(vus).toBeGreaterThan(AMBIANCE / 4);
    // témoin : sans la règle, sur un tour complet des modèles et des hauts (onze places × douze hauts : chaque couple une fois),
    // une place porte le vêtement d'origine sur un modèle des joueurs ; avec elle, aucune. T303 : parmi les 36 places d'ambiance le
    // tour de onze n'en met plus aucune dans ce cas, le témoin ne lisait donc plus rien sur elles seules
    const tour = [...Array(TOUR.length * NB_HAUTS).keys()].filter(p => JOUEUR[modelePlace(p)]);
    expect(tour.filter(p => HAUTS[hautPlace(p)] < 0).length).toBeGreaterThan(0); expect(tour.filter(p => HAUTS[hautPlace(p, true)] < 0).length).toBe(0);
  });
  it('six fois 600 s des vrais promeneurs, graines hors de celles de la table : bien moins de voisins de même modèle qu\'avec la place = rang', () => {
    const T = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const g of [0, 1, 2, 3, 4, 5]) { const [ap, av] = g < 3 ? partagee(g).a600 : jouer(g, 600, true, [PLACES, RANGS]);
      T[0] += ap.pres; T[1] += ap.modele; T[2] += ap.cheveux; T[3] += av.modele; T[4] += av.cheveux; T[5] += ap.groupe; T[6] = Math.max(T[6], ap.longue); T[7] = Math.max(T[7], av.longue); }
    if (MESURE) console.log(`paires à moins de 2 m : ${T[0]} ; même modèle ${T[3]} avant, ${T[1]} après ; même modèle et coiffure à moins de 15 m ${T[4]} avant, ${T[2]} après ; plus longue paire ${T[7]} s avant, ${T[6]} s après`);
    expect(T[0]).toBeGreaterThan(10000); expect(T[5]).toBe(0);
    // témoin : l'ancienne règle, rejouée sur les mêmes échantillons. Relevé le 25 déc. sur 18 graines, avec les voies d'avant T194 comme avec
    // les nouvelles : 1,45 et 1,47 % des paires proches sont de même modèle, de 1,27 à 1,63 % par lot de six (le seuil de 1,5 % était sur la moyenne)
    expect(T[3]).toBeGreaterThan(T[0] * 0.01); expect(T[4]).toBeGreaterThan(20);
    expect(T[1]).toBeLessThan(T[3] * 0.35); expect(T[2]).toBeLessThan(T[4] * 0.25); expect(T[6]).toBeLessThan(T[7]);
  });
  it('file du camion, 3 × 900 s : avec la règle, jamais deux personnes qui se ressemblent au comptoir, presque jamais deux de même modèle, et une file rarement vide', () => {
    let avec = 0, sans = 0, jumeaux = 0, vide = 0, max = 0, maxSans = 0;
    for (const g of [0, 1, 2]) { const a = partagee(g).a900[0], s = jouer(g, 900, false, [PLACES])[0]; avec += a.file; sans += s.file; jumeaux += a.jumeaux; vide += a.vide / 3; max = Math.max(max, a.fileMax); maxSans = Math.max(maxSans, s.fileMax); }
    if (MESURE) console.log(`pas avec deux mêmes modèles au comptoir : ${sans} sans la règle, ${avec} avec, dont ${jumeaux} qui se ressemblent ; file vide ${(100 * vide).toFixed(1)} % ; file la plus longue ${maxSans} et ${max}`);
    expect(max).toBeGreaterThanOrEqual(3); expect(sans).toBeGreaterThan(600); expect(jumeaux).toBe(0); expect(avec).toBeLessThan(sans * 0.1);   // relevé le 25 déc. sur 18 graines : 5,3 % (voies d'avant T194) et 3,7 % (nouvelles), jusqu'à 6,6 % par lot de trois ; sans la règle, 100 %
    expect(vide).toBeLessThan(0.12);
    expect(sosieFile(2, [0, 2, 3])).toBe(true); expect(sosieFile(1, [0, 2, 3])).toBe(false); expect(sosieFile(2, [])).toBe(false);
  });
  it('le rendu lit la place : même corps pour la même place, tenue de la place ; les trois niveaux passent par la même ligne', async () => {
    const b = await banc(N + 1); for (let i = 0; i < N; i++) b.P.look(i, (i * 7 + 3) % 10, 0xffffff);
    await chargerPaquet(b); b.P.places(PLACES);
    for (let i = 0; i < A; i++) { const p = PLACES[i], nul = (t: Float32Array, k: number) => t[k] < 0 ? -1 : k / 3;
      expect(b.P.proches(i).tenue, `promeneur ${i}`).toBe(`${modelePlace(p)}/${nul(HAUTS, hautPlace(p, JOUEUR[modelePlace(p)]))}/${nul(BAS, basPlace(p))}/0`);
      for (let k = 0; k < i; k++) expect(b.P.silhouette(i) === b.P.silhouette(k)).toBe(modelePlace(p) === modelePlace(PLACES[k])); }
    const lire = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), src = lire('personnages/rendu.ts'), jeu = lire('jeu/pnj.ts') + lire('jeu/monde.ts');
    // une seule ligne habille un promeneur, pour les trois niveaux (ajouter), et elle lit pl[i] ; cible aussi
    expect(src.match(/hautPlace\(pl\[i\], m\.joueur\), b = basPlace\(pl\[i\]\), v = m\.vari!, q = coiffe\(i, v, m\.joueur/g)?.length).toBe(1);
    expect(src).toMatch(/habit\[i\] \? .* : variante\(pl\[i\], v, joueur\)/);
    expect(src).toMatch(/parRang\[habit\[i\]\?\.corps \?\? modelePlace\(pl\[i\], nbModeles\)\]/); expect(src).not.toMatch(/parRang\[i % nbModeles\]/);
    expect(jeu).toMatch(/people\.places\(PLACES\)/); expect(jeu).toMatch(/sosieGroupe\(peds, crepes, i, corpsDe, corpsFile\)/);
  });
});
