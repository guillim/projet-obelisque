// T1331 : le jeu du pigeon dans le jeu entier, chargé sans navigateur (faux-page.ts) : on entre par la porte, on joue, on sort. Aucun programme de
// nuanceur ne naît en pleine partie, les corps prêtés ne portent rien de la place, commandes et abri tiennent sans un pas de trou, et l'image
// s'arrête net à QUITTER.
import './faux-page';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ABRI, DUREE, PASSANTS, recommencer, versRue } from '@shared/pigeon';
import { RANGS } from '@shared/comportements/caracteres/postes';
import { ARRET, devantPorte, PIGEON, TOUTES_CABINES } from '@shared/passage';
import { VENDOR } from '@shared/camion';
import { EPREUVE_PIGEON } from '@shared/records';
import { verifier } from '@shared/trace/verif';
import type { Options, Resultat } from '../src/jeu/carte-resultat';

// T1370 : ce que la page envoie au tableau commun, et quand elle peut demander un pseudo
const envoi = await vi.hoisted(async () => ({ envoyes: [] as [string, number, string | null][], relances: 0 }));
vi.mock('../src/jeu/records', async vrai => {
  const R = await vrai<typeof import('../src/jeu/records')>();
  return { ...R, envois: { ...R.envois, relancer: () => { envoi.relances++; } }, noterJeu: (...a: [typeof EPREUVE_PIGEON, number, string | null]) => { envoi.envoyes.push(a); return R.noterJeu(...a); } };
});

// la rue n'est pas montée ici (aucun réseau) : `monte` la dit prête, pour la sortie ordinaire ; les autres exports restent vivants
const lieu = vi.hoisted(() => ({ monte: false }));
const cartes = vi.hoisted(() => [] as { r: Resultat; o: Options; ouverte: boolean }[]);
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { const c = { r, o, ouverte: true }; cartes.push(c); return { maj() {}, fermer() { c.ouverte = false; } }; } }));
vi.mock('../src/zones/zones', async vrai => {
  const z = await vrai<typeof import('../src/zones/zones')>(), faux = {};
  for (const k of Object.keys(z) as (keyof typeof z)[]) Object.defineProperty(faux, k, { enumerable: true, get: () => k === 'lieuPret' ? (n: string) => lieu.monte || z.lieuPret(n) : z[k] });
  return faux;
});
await import('../src/jeu/crochets');
const M = await import('../src/jeu/monde'), { step } = await import('../src/jeu/pas'), { render } = await import('../src/jeu/rendu');
const etat = await import('../src/jeu/etat'), { etatPassage } = await import('../src/jeu/passage'), { usageMonter } = await import('../src/jeu/voiture');
const { etatPigeon } = await import('../src/jeu/pigeon-vue'), { PREMIERE } = await import('../src/jeu/pigeon-etat'), { placeDe } = await import('../src/personnages/sosies'), { HAUTS_REPLI } = await import('../src/personnages/tenues');
M.renderer.render = () => {};
// la fausse page suffit au jeu, pas à l'écran du pigeon : chaque élément cherché est gardé, pour en lire le texte
interface Faux { textContent: string; children: unknown[]; querySelector(q: string): Faux; querySelectorAll(q: string): Faux[] }
const creer = document.createElement.bind(document) as unknown as () => Faux, ECRAN = new Map<string, Faux>();
const riche = (): Faux => { const e = creer(); e.querySelector = q => ECRAN.get(q) ?? ECRAN.set(q, riche()).get(q)!; e.querySelectorAll = () => Array.from({ length: 5 }, riche); return e; };
document.createElement = riche as never;
(document.getElementById('passage') as unknown as Faux).children = [creer(), creer(), creer()];

let now = 10_000;
const cab = TOUTES_CABINES[PIGEON], pas = () => { etat.setNowMs(now += 1000 / 60); step(); }, image = (alpha = 1) => render(alpha, 1 / 60);
const nom = (o: THREE.Object3D) => /^pigeon-(?!.*cabine)/.test(o.name), objets = () => { const l: THREE.InstancedMesh[] = []; M.scene.traverse(o => { if (nom(o)) l.push(o as THREE.InstancedMesh); }); return l; };
const passants = () => etatPigeon().partie!.passants, looks: [number, number, number][] = [], look = M.people.look;
M.people.look = (i, a, b, ...r) => { looks.push([i, a, b as number]); return look.call(M.people, i, a, b, ...r); };
/** Devant la porte, on entre ; rend ce que valent verrou et abri à chaque pas, du seuil franchi à une seconde de branche. */
function entrer(): string[] {
  const d = devantPorte(cab, ARRET); Object.assign(M.walker, { x: d.x, y: d.y, h: cab.h + Math.PI, vx: 0, vy: 0 });
  pas(); expect(etatPassage().pret).toBe(true); usageMonter()!.prend();
  const vus: string[] = []; let n = 0, la = 0;
  // le lieu n'est pas monté ici : l'aller l'attend 12 s, écran noir, puis continue
  while (la < 60 && n++ < 3000) { pas(); const e = etatPassage().e; if (etat.abri || vus.length) { vus.push(`${etat.verrou ? 'V' : '-'}${etat.abri ? 'A' : '-'}`); } if (etatPigeon().la && e === null) la++; }
  expect(la).toBe(60); return vus;
}
/** Clé du programme de nuanceur de chaque objet du jeu : une variante se voit ici, qu'elle naisse maintenant ou qu'un décor de la place l'ait déjà. */
const PROPRES = (M.renderer as unknown as { properties: { get(m: unknown): { currentProgram: { cacheKey: string } } } }).properties;
const cles = (): string[] => [...new Set(objets().map(o => { M.renderer.compile(o, M.camera, M.scene); return PROPRES.get(o.material).currentProgram.cacheKey; }))].sort();
/** Une partie jusqu'à ce que `fini` soit vrai. */
function jouer(fini: () => boolean, max = 4000): number { let n = 0; while (!fini() && n++ < max) pas(); return n; }

describe('une visite sur la branche', () => {
  it('verrou et abri tiennent à chaque pas, de la porte à la branche', () => {
    const vus = entrer(); expect(vus.length).toBeGreaterThan(100); expect(vus.filter(v => v !== 'VA')).toEqual([]);
  });
  it('un parapluie en pleine partie ne fait naître aucun programme ni aucun tampon', () => {
    etatPigeon().commencer(); recommencer(etatPigeon().partie!, 1); image();
    expect(passants().some(q => q.la && q.genre === ABRI)).toBe(false);
    const avant = cles(), toiles = objets().filter(o => /parapluies/.test(o.name));
    expect(toiles.length).toBeGreaterThan(0);
    // visible dès la première image, même sans exemplaire : ses sommets partent à la carte écran noir
    for (const o of toiles) expect([o.name, o.visible, o.instanceColor]).toEqual([o.name, true, null]);
    jouer(() => passants().some(q => q.la && q.genre === ABRI)); pas(); image();
    expect(passants().some(q => q.la && q.genre === ABRI)).toBe(true);
    const total = objets().filter(o => /parapluies/.test(o.name)).reduce((s, o) => s + o.count, 0); expect(total).toBe(passants().filter(q => q.la && q.genre === ABRI).length);
    expect(cles()).toEqual(avant);
    // le même essai voit bien une variante : une couleur par exemplaire, comme avant T1331
    const faux = toiles[0].clone() as THREE.InstancedMesh; faux.setColorAt(0, new THREE.Color(1, 0, 0)); M.scene.add(faux);
    expect(cles()).toHaveLength(avant.length + 1); faux.removeFromParent();
  });
  it('les corps prêtés sont des promeneurs ordinaires : aucun personnage ni vendeur, sans téléphone ni crêpe de la place', () => {
    for (let i = PREMIERE; i < PREMIERE + PASSANTS; i++) { expect(RANGS).not.toContain(i); expect(i).not.toBe(VENDOR); expect(i).toBeLessThan(M.PED_AMB); }
    expect(M.pedVus).toBe(M.PED_AMB);
    jouer(() => passants().filter(q => q.la).length > 5); const tenues: number[] = [], mains = new Set<number>(), hand = M.people.hand, habiller = M.people.habiller;
    const hold = M.crepes.hold.slice(); M.crepes.hold.fill(0); for (let i = PREMIERE - 2; i < PREMIERE + PASSANTS; i++) M.crepes.hold[i] = 30;
    M.people.hand = (i, ...r) => { if (i < M.PED_N) mains.add(i); return hand.call(M.people, i, ...r); };
    M.people.habiller = (i, h) => { if (h) tenues.push(i); habiller.call(M.people, i, h); };
    image(); M.people.hand = hand; M.people.habiller = habiller; for (let i = 0; i < hold.length; i++) M.crepes.hold[i] = hold[i];
    // l'essai regarde vraiment : la boucle des crêpes cherche la main des deux promeneurs d'avant
    expect(mains.has(M.SLOT_PED + PREMIERE - 2) && mains.has(M.SLOT_PED + PREMIERE - 1)).toBe(true);
    const prete = (i: number) => i >= M.SLOT_PED + PREMIERE && i < M.SLOT_PED + PREMIERE + PASSANTS;
    expect([...mains].filter(prete)).toEqual([]); expect(tenues.filter(prete)).toEqual([]);
    // chaque passant en vue est posé par le jeu, là où la règle le met
    const pose = M.people.pose, vus = new Map<number, { x: number; y: number }>(); M.people.pose = (i, q, t) => { vus.set(i, { x: q.x, y: q.y }); pose.call(M.people, i, q, t); }; image(); M.people.pose = pose;
    let n = 0; passants().forEach((q, i) => { if (!q.la) return; n++; const a = versRue(q.s, q.d, { x: 0, y: 0 }), b = vus.get(M.SLOT_PED + PREMIERE + i)!; expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeLessThan(1e-6); });
    expect(n).toBeGreaterThan(3);
    // plusieurs tenues ; leur nombre exact suit la graine de l'entrée, tirée de l'heure
    expect(new Set(looks.filter(l => prete(l[0])).map(l => l[2])).size).toBeGreaterThan(1);
  });
  it('le compteur s\'arrête à 0 pendant qu\'une dernière fiente tombe', () => {
    const p = etatPigeon().partie!, temps = ECRAN.get('#pigeon-haut span')!, lus = new Set<string>();
    jouer(() => p.t > DUREE - 0.1 && p.geste < 0 && p.ventre >= 1, 5000); etatPigeon().tirer(); expect(p.geste).toBeGreaterThanOrEqual(0);
    let apres = 0; jouer(() => { lus.add(temps.textContent); if (p.t > DUREE) apres++; return p.fini; });
    expect(apres).toBeGreaterThan(10); expect([...lus]).toEqual(['1 s', '0 s']);
    // la carte commune : mes points face à mon record d'avant, et aucun record de tous annoncé tant qu'il n'y a pas de tableau
    pas(); expect(cartes).toHaveLength(1); const { r, o } = cartes[0];
    expect([r.score, r.sens, r.mesure, r.absolu, r.perso]).toEqual([p.score, 'haut', 'points', 'perso', null]); expect(o.boutons!.map(b => !!b.principal)).toEqual([true, false]);
    for (let i = 0; i < 60; i++) pas(); etatPigeon().commencer(); expect(etatPigeon().etape).toBe('jeu'); expect(cartes[0].ouverte).toBe(false); for (let i = 0; i < 300; i++) pas();
  });
  it('T1370 : la manche finie s’envoie au tableau, et le serveur la rejoue au même score', () => {
    const [id, score, preuve] = envoi.envoyes[envoi.envoyes.length - 1];
    expect([id, score]).toEqual([EPREUVE_PIGEON, etatPigeon().partie!.score]);
    expect(verifier(EPREUVE_PIGEON, score, preuve!)).toBeNull();
    // REJOUER repart d'un film neuf : la seconde manche, jouée au stick et au bouton, se relit seule
    etatPigeon().commencer(); const p = etatPigeon().partie!;
    for (let i = 0; i < 400; i++) { if (i % 90 === 0) etatPigeon().tirer(); pas(); }
    jouer(() => p.fini, 20_000); const dernier = envoi.envoyes[envoi.envoyes.length - 1];
    expect(envoi.envoyes).toHaveLength(2); expect(dernier[1]).toBe(p.score); expect(verifier(EPREUVE_PIGEON, p.score, dernier[2]!)).toBeNull();
    // REJOUER n'ouvre jamais la carte du pseudo
    for (let i = 0; i < 60; i++) pas(); etatPigeon().commencer(); for (let i = 0; i < 300; i++) pas();
    expect(envoi.relances).toBe(0);
  });
  it('QUITTER en pleine manche : la même image jusqu\'au noir, quel que soit le moment entre deux pas', () => {
    const photo = (alpha: number): string => { image(alpha); return objets().filter(o => o.isInstancedMesh).map(o => Array.from(o.instanceMatrix.array.slice(0, o.count * 16)).join()).join('|') + M.camera.matrixWorld.elements.join(); };
    etatPigeon().tirer(); for (let i = 0; i < 45; i++) pas();
    expect(photo(0.3)).not.toBe(photo(0.8));
    expect(envoi.relances).toBe(0); looks.length = 0; etatPigeon().partir(); const fige = photo(0.5); let n = 0;
    for (; etatPigeon().la && n < 1000; n++) { expect(photo((n % 2) * 0.5)).toBe(fige); pas(); expect([etat.verrou, etat.abri]).toEqual([true, true]); }
    expect(n).toBeGreaterThan(60); expect(etatPigeon().la).toBe(false); expect(envoi.relances).toBe(1);
  });
  it('à la sortie, les corps reprennent leur tenue et tout est défait', () => {
    for (let i = PREMIERE; i < PREMIERE + PASSANTS; i++) { const q = placeDe(i); expect(looks.filter(l => l[0] === M.SLOT_PED + i).pop()).toEqual([M.SLOT_PED + i, (q * 7 + 3) % 10, HAUTS_REPLI[(q * 5) % HAUTS_REPLI.length]]); }
    expect(objets().map(o => o.name)).toEqual([]);
  });
  it('le lieu de la cabine absent, on est posé sur la place et les commandes reviennent', () => {
    jouer(() => etatPassage().e === null, 1500); const s = cab.hote!.secours;
    expect(Math.hypot(M.walker.x - s.x, M.walker.y - s.y)).toBeLessThan(0.5); expect([etat.verrou, etat.abri]).toEqual([false, false]);
  });
  it('la rue montée, QUITTER ramène devant la porte de la cabine, tourné vers la rue, et rend les commandes', () => {
    lieu.monte = true; expect(entrer().every(v => v === 'VA')).toBe(true);
    // la place à la dernière image du passage : le sol de la rue n'est pas là, et un pas plus tard la marche ramène qui est hors de la carte
    etatPigeon().commencer(); pas(); etatPigeon().partir(); const vu = { x: 0, y: 0, h: 0, e: '' }; let n = 0;
    for (; n < 1500; n++) { pas(); const e = etatPassage().e; if (e === null) break; Object.assign(vu, { x: M.walker.x, y: M.walker.y, h: M.walker.h, e }); }
    lieu.monte = false; const d = devantPorte(cab, ARRET);
    expect(n).toBeLessThan(600); expect(vu.e).toBe('referme'); expect(Math.hypot(vu.x - d.x, vu.y - d.y)).toBeLessThan(0.01);
    expect(Math.cos(vu.h - cab.h)).toBeGreaterThan(0.99); expect([etat.verrou, etat.abri, etatPigeon().la, etatPassage().monde]).toEqual([false, false, false, 'jour']);
  });
});
