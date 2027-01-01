// T1284 : le jeu de l'Arc entier par ses vrais boutons, et toutes les façons d'en sortir : personne ne reste en l'air, verrouillé ou sans
// boutons. Aucun navigateur : page et jeu factices autour de jeu/arc.ts et jeu/arc-vue.ts ; la règle est la vraie.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARC, BLOC, CLE_RECORD_ARC, ESCALIER, FACES, lireRecordArc, REPLATS, SAC, surTerrasse, VOIES } from '@shared/arc';
import { sauter as teleporter } from '../src/jeu/teleport-plan';
import { bon, pied } from './arc-robot';
import { placeArc } from './arc-place';
import { EPREUVE_SAUT } from '@shared/records';
import { verifier } from '@shared/trace/verif';
import type { Options, Resultat } from '../src/jeu/carte-resultat';

// T1370 : ce que la page envoie au tableau commun, et quand elle peut demander un pseudo
const envoi = await vi.hoisted(async () => ({ envoyes: [] as [string, number | null, string | null][], relances: 0, liberes: 0, occupe: (): boolean => false }));
vi.mock('../src/jeu/records', () => ({ noterJeu: (id: string, v: number | null, tr: string | null) => { envoi.envoyes.push([id, v, tr]); return 'perso'; }, envois: { relancer: () => { envoi.relances++; } }, liberer: () => { envoi.liberes++; }, occupeTant: (f: () => boolean) => { envoi.occupe = f; } }));

const h = await vi.hoisted(async () => {
  const pages = new Map<string, any>(), ecoute: Record<string, (() => void)[]> = {}, classes = new Set<string>(), garde = new Map<string, string>();
  const element = (): any => {
    const oreilles: Record<string, ((e: unknown) => void)[]> = {}, fils = new Map<string, any>(), cl = new Set<string>();
    return { id: '', style: { display: '', setProperty() {} }, innerHTML: '', textContent: '', classList: { add: (c: string) => cl.add(c), remove: (c: string) => cl.delete(c), toggle: (c: string, v: boolean) => (v ? cl.add(c) : cl.delete(c)), contains: (c: string) => cl.has(c) }, setAttribute() {}, append() {},
      addEventListener(n: string, f: (e: unknown) => void) { (oreilles[n] ??= []).push(f); }, appuyer() { for (const f of oreilles.pointerdown ?? []) f({ preventDefault() {} }); },
      querySelector(s: string) { if (s.startsWith('#') && !this.innerHTML.includes(s.slice(1))) return null; if (!fils.has(s)) fils.set(s, element()); return fils.get(s); } };
  };
  const g = globalThis as any, look = element();
  g.document = { createElement: () => element(), head: { append() {} }, body: { append(e: any) { pages.set(e.id, e); }, classList: { toggle: (c: string, v: boolean) => (v ? classes.add(c) : classes.delete(c)) } }, getElementById: (i: string) => (i === 'lookzone' ? look : pages.get(i) ?? null), addEventListener(n: string, f: () => void) { (ecoute[n] ??= []).push(f); }, hidden: false };
  g.addEventListener = () => {}; g.innerHeight = 390; g.innerWidth = 844;
  g.localStorage = { getItem: (k: string) => garde.get(k) ?? null, setItem: (k: string, v: string) => { garde.set(k, v); } };
  return { fiche: null as { r: Resultat; o: Options } | null, pages, ecoute, classes, garde, look, fade: element(), stick: { x: 0, y: 0 }, jeu: { verrou: false, abri: false, saut: false, mode: 'foot', police: false, cap: 0, sons: true }, monde: {} as any };
});
vi.mock('../src/jeu/monde', async () => {
  const THREE = await import('three'), { makeBody } = await import('@shared/peds'), { makeWalker } = await import('@shared/walker'), moi = makeBody(makeWalker(0, 0, 0));
  return Object.assign(h.monde, { DT: 1 / 60, SLOT_ME: 0, meBody: moi, walker: moi.st, wPrev: { x: 0, y: 0, h: 0 }, camera: new THREE.PerspectiveCamera(), scene: new THREE.Scene(), people: {}, fade: h.fade, fx: {} });
});
vi.mock('../src/jeu/etat', () => ({ get enSaut() { return h.jeu.saut; }, get footYaw() { return h.jeu.cap; }, nowMs: 0, setAbri: (v: boolean) => { h.jeu.abri = v; }, setVerrou: (v: boolean) => { h.jeu.verrou = v; }, setFootYaw: (v: number) => { h.jeu.cap = v; } }));
vi.mock('../src/jeu/arc-objets', () => ({ PLACES: 4, PRISE_MAIN: 0, PRISE_REBORD: 1, PRISE_FRIABLE: 2, poussiereArc() {}, creerObjetsArc: () => ({ prises() {}, montrer() {}, cedee() {}, viser() {}, eclater() {}, equiper() {}, ranger() {}, maj() {}, mesures: () => null }) }));
vi.mock('../src/audio-arc', () => ({ claqueVoile() {}, coeurArc() {}, elanArc() {}, enfileSac() {}, finSonArc: () => { h.jeu.sons = false; }, glisseArc() {}, mainPierre() {}, pierreFriable() {}, sonArc() {}, tasDeToile() {}, touchArc() {} }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { const f = { r, o }; h.fiche = f; return { maj() {}, fermer() { if (h.fiche === f) h.fiche = null; } }; } }));
vi.mock('../src/jeu/batte', () => ({ batteEnMain: () => false, lacheBatte() {} }));
vi.mock('../src/jeu/neige-butte-vue', () => ({ libre: () => h.jeu.mode === 'foot' && h.monde.meBody.down <= 0 }));
vi.mock('../src/jeu/police', () => ({ figePolice: () => h.jeu.police, policeTient: () => h.jeu.police }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return h.jeu.mode; } }));
// une clé absente des textes du jeu lèverait ici comme en jeu
vi.mock('../src/jeu/langue', async () => { const { JEU } = await import('../src/jeu/textes'); return { bloc: (x: string) => x, t: (k: keyof typeof JEU) => (JEU[k].fr ? k : '') }; });
vi.mock('../src/jeu/icones', () => ({ icone: () => '' }));
vi.mock('../src/input', () => ({ look: { dx: 0, dy: 0, active: false }, readStick: () => h.stick, touchesTenues: () => false }));

const { look } = await import('../src/input') as unknown as { look: { dx: number; dy: number; active: boolean } }, V = await import('../src/jeu/arc-vue'), { arc, marcheur, etapeReseau } = await import('../src/jeu/arc');
const moi = () => h.monde.walker, corps = () => h.monde.meBody;
const BOUTONS = ['arc-prise', 'arc-agir', 'arc-bas', 'arc-ouvrir'], vu = (id: string) => (id === 'arc-note' ? h.fiche !== null : ['flex', 'block'].includes(h.pages.get(id).style.display));
/** Un toucher sur la carte commune (factice). */
const toucherFiche = (): void => h.fiche?.o.toucher?.();
const appuyer = (id: string) => { expect(vu(id), id).toBe(true); h.pages.get(id).appuyer(); };
const pas = (n = 1) => { for (let i = 0; i < n; i++) V.pasVueArc(); };
const jusqua = (f: () => boolean, max = 60 * 240, avant?: () => void) => { let n = 0; while (!f()) { avant?.(); pas(); if (++n > max) throw new Error(`jamais arrivé : ${arc.etape} ${arc.g?.geste ?? arc.s?.etape}`); } };
/** Au pied de la voie, puis ESCALADER. */
function auMur(voie = 1): void { Object.assign(moi(), pied(voie), { vx: 0, vy: 0 }); pas(); expect(V.usageEscalader.pret()).toBe(true); expect(V.usageEscalader.prend()).toBe(true); pas(); }
/** Le bon robot de la règle, par le stick et le bouton SAUTER. */
function grimper(fin = () => arc.etape === 'terrasse'): void { const r = bon(1), e = { x: 0, y: 0, saut: false, lacher: false }; jusqua(fin, undefined, () => { r(arc.g!, e); h.stick.x = e.x; h.stick.y = e.y; if (e.saut) h.pages.get('arc-prise').appuyer(); }); h.stick.x = h.stick.y = 0; }
/** Marche vers un point de la terrasse, caméra vers l'est. */
function aller(x: number, y: number, fin = () => Math.hypot(x - marcheur.x, y - marcheur.y) < 0.4): void { h.jeu.cap = 0; jusqua(fin, 3000, () => { const dx = x - marcheur.x, dy = y - marcheur.y, d = Math.hypot(dx, dy) || 1; h.stick.y = dx / d; h.stick.x = -dy / d; }); h.stick.x = h.stick.y = 0; pas(); }
/** Par le chemin de ronde, du côté où l'on est : le bloc central (T1294) barre le milieu. */
function versLeSac(): void { const c = marcheur.x < ARC.x ? -1 : 1; aller(ARC.x + c * 8, marcheur.y); aller(ARC.x + c * 8, SAC.y); aller(SAC.x + c * 1.2, SAC.y); }
function equipe(): void { versLeSac(); appuyer('arc-agir'); jusqua(() => arc.sac); }
function auBord(): void { if (marcheur.x < SAC.x) aller(marcheur.x, SAC.y + 1.5); aller(ARC.x + ARC.demiX + 5, marcheur.y, () => marcheur.x > ARC.x + ARC.demiX - 1.2); pas(20); }
function auSaut(): void { auBord(); appuyer('arc-agir'); expect(arc.etape).toBe('saut'); }
/** Au sol, libre, avec ses boutons, et rien de l'Arc à l'écran. */
function rendu(ou = true): void {
  expect(arc.etape).toBe('non'); expect(corps().fly.alt).toBe(0); expect(h.jeu.verrou).toBe(false); expect(h.jeu.abri).toBe(false); expect(h.classes.size).toBe(0); expect(h.fade.classList.contains('on')).toBe(false);
  for (const id of [...BOUTONS, 'arc-hud', 'arc-alti', 'arc-note']) expect(vu(id), id).toBe(false);
  // seul mot permis une fois libre : celui du saut interrompu
  if (vu('arc-aide')) expect(h.pages.get('arc-aide').textContent).toBe('arcInterrompu');
  expect(etapeReseau()).toBe(0); expect(h.jeu.sons).toBe(false);
  // dehors : ni dans un pilier, ni sous la voûte
  if (ou) expect(Math.abs(moi().x - ARC.x) > ARC.demiX || Math.abs(moi().y - ARC.y) > ARC.demiY).toBe(true);
}
beforeEach(() => { if (arc.etape !== 'non') V.quitterArc(); Object.assign(h.jeu, { verrou: false, abri: false, saut: false, mode: 'foot', police: false, sons: true }); corps().down = corps().duo = corps().tilt = 0; h.stick.x = h.stick.y = 0; h.fade.classList.remove('on'); h.classes.clear(); });

/** La fiche est venue : le jeu est fini, je suis libre. */
const fiche = () => jusqua(() => vu('arc-note'));
/** La fiche n'offre rien : ni QUITTER à chercher, ni chemin vers le haut. Un toucher la ferme. */
function sansRetour(): void {
  expect([h.fiche!.o.compacte, h.fiche!.o.boutons]).toEqual([true, undefined]);
  expect([arc.etape, corps().fly.alt, h.jeu.verrou, h.jeu.abri, h.classes.size]).toEqual(['non', 0, false, false, 0]);
  for (const id of BOUTONS) expect(vu(id), id).toBe(false);
  toucherFiche(); rendu(); pas(3); rendu();
}
describe("la boucle entière, par les boutons", () => {
  it('grimpe, s’équipe, saute, ouvre tard, lit sa note et quitte ; pour ressauter, il ré-escalade ; le record est gardé et relu', () => {
    h.garde.clear(); auMur(); expect([vu('arc-prise'), vu('arc-hud')]).toEqual([true, true]); expect(h.jeu.verrou).toBe(true);
    let haut = 0; grimper(() => { haut = Math.max(haut, corps().fly.alt); return arc.etape === 'terrasse'; });
    pas(); expect(corps().fly.alt).toBe(ARC.haut); expect(arc.montee).toBeGreaterThan(10); expect(lireRecordArc(h.garde.get(CLE_RECORD_ARC) ?? null).montee).toBe(arc.montee);
    // sans le sac, le bord n'offre pas de sauter
    auBord(); expect(vu('arc-agir')).toBe(false);
    equipe(); auSaut(); jusqua(() => arc.s!.etape === 'chute'); expect(vu('arc-ouvrir')).toBe(true);
    jusqua(() => arc.s!.z < 9); appuyer('arc-ouvrir'); fiche();
    expect(arc.note.valide).toBe(true); const lu = lireRecordArc(h.garde.get(CLE_RECORD_ARC) ?? null), premiere = arc.montee;
    expect(lu.hauteur).toBeCloseTo(arc.note.hauteur, 1); expect(lu.montee).toBe(premiere); expect(h.fiche!.r.sceau!.texte).toContain('arcMedaille');
    const [id, ouverte, preuve] = envoi.envoyes[envoi.envoyes.length - 1];
    expect([id, ouverte]).toEqual([EPREUVE_SAUT, arc.note.hauteur]); expect(verifier(EPREUVE_SAUT, Math.round(ouverte! * 100) / 100, preuve!)).toBeNull();
    // premier saut valable : aucun record d'avant
    expect([h.fiche!.r.perso, h.fiche!.r.absolu, h.fiche!.r.echec]).toEqual([null, 'perso', undefined]);
    // ouvrir le plus bas gagne
    expect([h.fiche!.r.mesure, h.fiche!.r.sens]).toEqual(['hauteur', 'bas']); expect(h.fiche!.r.score).toBeCloseTo(lu.hauteur, 1);
    // la carte du pseudo attend que la fiche soit fermée ; repartir escalader ne l'ouvre pas
    expect(envoi.relances).toBe(0); sansRetour(); expect([h.fiche, envoi.relances]).toEqual([null, 1]);
    // le second saut passe par une seconde montée : le sac est de nouveau sur son présentoir, et la note donne le temps de celle-ci
    auMur(); expect(arc.montee).toBe(0); pas(300); grimper(); pas(); expect(arc.sac).toBe(false); auBord(); expect(vu('arc-agir')).toBe(false);
    expect(arc.montee).toBeGreaterThan(premiere); equipe(); auSaut(); fiche();
    // le saut manqué n'envoie rien
    expect(envoi.envoyes[envoi.envoyes.length - 1].slice(0, 2)).toEqual([EPREUVE_SAUT, null]);
    // jamais ouvert : dit pourquoi, et le record ne bouge pas
    const f = h.fiche!.r; expect([f.score, f.echec!.titre, f.sceau, f.perso]).toEqual([null, 'arcTropTard', undefined, lu.hauteur]); expect(f.echec!.raison).toMatch(/arcJamais.*arcIlFallait/);
    expect(f.details![0]).toEqual({ nom: 'arcMontee', valeur: `${arc.montee.toFixed(1)} s` });
    expect(lireRecordArc(h.garde.get(CLE_RECORD_ARC) ?? null)).toEqual(lu);
    sansRetour();
  });
  it('repartir escalader fiche ouverte la ferme sans ouvrir la carte du pseudo', () => {
    auMur(); grimper(); equipe(); auSaut(); fiche(); expect(h.fiche).not.toBeNull();
    const avant = envoi.relances; Object.assign(moi(), pied(1), { vx: 0, vy: 0 }); expect(V.usageEscalader.prend()).toBe(true);
    expect([h.fiche, envoi.relances]).toEqual([null, avant]);
  });
  it('un doigt posé hors du stick ouvre, en chute seulement', () => {
    auMur(3); grimper(); equipe(); h.look.appuyer(); auSaut(); jusqua(() => arc.s!.etape === 'chute'); pas(20); expect(arc.s!.etape).toBe('chute');
    jusqua(() => arc.s!.z < 15); h.look.appuyer(); pas(); expect(arc.s!.etape).toBe('ouvre');
  });
  it('ouvert trop tard : TROP TARD et la hauteur, jamais arrondie à la limite', () => {
    auMur(); grimper(); equipe(); auSaut(); jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < 4.05); appuyer('arc-ouvrir'); fiche();
    const f = h.fiche!.r; expect([arc.note.valide, f.echec!.titre]).toEqual([false, 'arcTropTard']); expect(f.score).toBeLessThan(4); expect(f.score! * 10 % 1).toBeCloseTo(0, 6); sansRetour();
  });
});

/** Chaque moment du jeu, atteint par les boutons. */
const MOMENTS: [string, () => void][] = [
  ['mur', () => { auMur(); grimper(() => arc.g!.geste === 'saut' && corps().fly.alt > 9); }],
  ['rebord', () => { auMur(); grimper(() => arc.g!.geste === 'repos' && corps().fly.alt > REPLATS.socle); }],
  ['terrasse', () => { auMur(); grimper(); }],
  ['équipement', () => { auMur(); grimper(); versLeSac(); appuyer('arc-agir'); }],
  ['élan', () => { auMur(); grimper(); equipe(); auSaut(); }],
  ['chute', () => { auMur(); grimper(); equipe(); auSaut(); jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < 25); }],
  ['voile', () => { auMur(); grimper(); equipe(); auSaut(); jusqua(() => arc.s!.etape === 'chute'); appuyer('arc-ouvrir'); jusqua(() => arc.s!.etape === 'voile'); }],
  ['au sol', () => { auMur(); grimper(); equipe(); auSaut(); jusqua(() => arc.etape === 'pose'); }],
  ['rangement', () => { auMur(); grimper(); equipe(); auSaut(); jusqua(() => arc.etape === 'range'); }],
];
describe.each(MOMENTS)('sortir à tout moment : %s', (nom, aller_) => {
  it('téléportation : le verrou du saut reste, puis tout est rendu', () => {
    aller_(); h.jeu.saut = true; h.jeu.verrou = h.jeu.abri = true; V.quitterArc();
    expect([h.jeu.verrou, h.jeu.abri]).toEqual([true, true]); h.jeu.saut = h.jeu.verrou = h.jeu.abri = false; Object.assign(moi(), { x: 0, y: 0 }); pas(3); rendu(); expect(moi().x).toBe(0);
  });
  it('déplacé par un autre, ou au volant : la place reçue est gardée', () => {
    aller_(); Object.assign(moi(), { x: 40, y: 12 }); pas(2); rendu(); expect([moi().x, moi().y]).toEqual([40, 12]);
    aller_(); h.jeu.mode = 'car'; pas(2); rendu(false);
  });
  it('plaqué ou renversé malgré l’abri : au sol, sans rester en l’air', () => {
    aller_(); corps().duo = 1; pas(2); rendu(); corps().duo = 0;
    aller_(); corps().down = 3; pas(2); rendu();
  });
  it('page cachée puis montrée : ni chute perdue, ni blocage', () => {
    aller_(); const avant = arc.etape, chute = arc.s && (arc.s.etape === 'chute' || arc.s.etape === 'elan');
    (globalThis as any).document.hidden = true; h.ecoute.visibilitychange.forEach(f => f()); (globalThis as any).document.hidden = false; h.ecoute.visibilitychange.forEach(f => f()); pas(2);
    expect(arc.etape).toBe(chute ? 'terrasse' : avant); if (chute) { expect(arc.sac).toBe(true); expect(vu('arc-agir')).toBe(true); expect(corps().fly.alt).toBe(ARC.haut); }
    V.quitterArc(); rendu();
  });
});
describe('T1384, T1385 : sur la terrasse, l’œil reste hors de la pierre', () => {
  const cam = h.monde.camera;
  /** La pierre dessinée (tools/lieux/commun/etoile_sommet.py), en mètres au-dessus de la terrasse : massif, ses trois anneaux, pavillon, présentoir. */
  const PROFIL = [[0, 1.95], [1.75, 1.84], [1.75, 1.79], [3.45, 1.64], [3.45, 1.58], [4.4, 1.48], [5.08, 1.34]];
  const dans = (x: number, y: number, b: { x: number; y: number }, hw: number, hh: number) => Math.abs(x - b.x) < hw && Math.abs(y - b.y) < hh;
  function pierre(x: number, y: number): number {
    let z = 0;
    if (dans(x, y, BLOC, BLOC.hw, BLOC.hh)) {
      z = dans(x, y, BLOC, BLOC.hw - 0.75, BLOC.hh - 0.75) ? 1.15 : 0.7; const r = Math.hypot(x - BLOC.x, y - BLOC.y);
      if (r < 5.08) { let i = 1; while (i < PROFIL.length - 1 && r > PROFIL[i][0]) i++; const [a, b] = [PROFIL[i - 1], PROFIL[i]]; z = b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]); }
    }
    // le pavillon : un toit à quatre pentes, de 2,36 m au débord à 2,58 m à la pointe ; ses bancs vont jusqu'à l'emprise
    if (dans(x, y, ESCALIER, ESCALIER.hw, ESCALIER.hh)) {
      const u = Math.abs(x - ESCALIER.x) / 1.18, v = Math.abs(y - (ESCALIER.y - 0.24)) / 1.74, r = Math.max(u, v);
      z = Math.max(z, r <= 1 ? 2.36 + 0.22 * (1 - r) : 0.46);
    }
    if (dans(x, y, SAC, SAC.hw, SAC.hh)) z = Math.max(z, SAC.z);
    return z;
  }
  /** Le pieu et le fanion, minces : des points le long d'eux (à l'est et au nord du centre de leur support, hauteur). Le fanion et le mât du
   *  présentoir (z 1,5 à 2,7) ; le mât de la manche à air sur le pavillon (2,41 à 9,96 m), que l'œil peut encore traverser (`MAT` de etoile_sommet.py). */
  const FIN: number[][] = [], MAT: number[][] = [];
  for (let z = 1.5; z <= 2.7; z += 0.05) FIN.push([SAC.x + SAC.hw - 0.035, SAC.y, z]);
  for (let i = 0; i <= 15; i++) for (let j = 0; j <= 8; j++) { const u = i / 15; FIN.push([SAC.x + SAC.hw - 0.035 + 0.75 * u, SAC.y, 2.2 + 0.2 * u + (0.48 * (1 - u) * j) / 8]); }
  for (let z = 2.41; z <= 9.96; z += 0.05) MAT.push([ESCALIER.x, ESCALIER.y - 0.3, z]);
  const coin = cam.position.clone(); let pourquoi = '';
  /** Un de ces points est entre l'œil et le plan proche, dans le champ : il serait coupé. */
  function coupe(points: number[][]): boolean {
    const h = cam.near * Math.tan((cam.fov * Math.PI) / 360), w = h * cam.aspect;
    for (const q of points) {
      if (Math.abs(q[0] - cam.position.x) > 1.2 || Math.abs(q[1] + cam.position.z) > 1.2) continue;
      coin.set(q[0], ARC.haut + q[2], -q[1]).applyMatrix4(cam.matrixWorldInverse);
      if (-coin.z > -0.05 && -coin.z < cam.near && Math.abs(coin.x) < w && Math.abs(coin.y) < h) { pourquoi = `pieu en ${q.map(v => v.toFixed(2))}, œil ${(cam.position.y - ARC.haut).toFixed(2)}`; return true; }
    }
    return false;
  }
  /** L'œil à 25 cm au moins de la pierre sous lui et autour, et aucun point du plan proche dedans. */
  function touche(): boolean {
    const p = cam.position, z = p.y - ARC.haut;
    for (const dx of [-0.25, 0, 0.25]) for (const dy of [-0.25, 0, 0.25]) if (pierre(p.x + dx, -p.z + dy) > z - 0.25 + 1e-9) { pourquoi = `œil ${z.toFixed(2)} sur ${pierre(p.x + dx, -p.z + dy).toFixed(2)}`; return true; }
    cam.updateMatrixWorld();
    if (coupe(FIN)) return true;
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { coin.set(u, v, -1).unproject(cam); if (pierre(coin.x, -coin.z) > coin.y - ARC.haut) { pourquoi = `coin ${u} ${v} ${(coin.y - ARC.haut).toFixed(2)} sur ${pierre(coin.x, -coin.z).toFixed(2)} œil ${z.toFixed(2)}`; return true; } }
    return false;
  }
  let tangage = 0, n = 0;
  const image = (cap: number, vers: number, dt: number) => { h.jeu.cap = cap; look.dy = (vers - tangage) / 0.004; tangage = vers; V.poserArc({} as never, 1); V.imageArc(n++ / 60, dt); };
  const surLeToit = (x: number, y: number) => { Object.assign(marcheur, { x, y, vx: 0, vy: 0 }); pas(); };
  function monter(): void {
    Object.assign(cam, { fov: 60, aspect: 844 / 390, near: 0.5 }); cam.updateProjectionMatrix();
    auMur(); grimper(); h.stick.x = h.stick.y = 0;
    // la prise en main de la caméra remet son tangage à zéro
    look.dy = 0; V.poserArc({} as never, 1); V.imageArc(0, 10); tangage = 0;
  }
  it('le cas prouvé : à 8 m à l’est du centre, vers l’est, vue abaissée', () => {
    monter(); surLeToit(ARC.x + 8, ARC.y); image(0, -0.26, 10);
    expect(Math.abs(cam.position.x - BLOC.x)).toBeLessThan(BLOC.hw); expect(cam.position.y - ARC.haut).toBeGreaterThanOrEqual(2.25); expect(touche()).toBe(false);
  });
  const ASPECTS = [844 / 390, 844 / 340];
  const ecran = (a: number) => { cam.aspect = a; cam.updateProjectionMatrix(); };
  const ecart = (x: number, y: number, b: { x: number; y: number }, hw: number, hh: number) => Math.hypot(Math.max(0, Math.abs(x - b.x) - hw), Math.max(0, Math.abs(y - b.y) - hh));
  /** Loin du toit du pavillon et du fanion : là où la vue au repos est celle d'avant. */
  const loin = () => ecart(cam.position.x, -cam.position.z, { x: ESCALIER.x, y: ESCALIER.y - 0.24 }, 1.18, 1.74) > 2.17 && ecart(cam.position.x, -cam.position.z, { x: SAC.x + 0.94, y: SAC.y }, 0.38, 0) > 2.34;
  it('les deux poses prouvées au pavillon, au repos : le plan proche passait dans le toit', () => {
    monter();
    for (const a of ASPECTS) for (const [x, y, c] of [[ARC.x - 9.6, ARC.y - 13.5, 7], [-2133.7, -15.9, 6]]) { ecran(a); surLeToit(x, y); image(c * Math.PI / 8, 0, 10); expect(touche(), `${x} ${y} ${a.toFixed(2)} ${pourquoi}`).toBe(false); }
    ecran(ASPECTS[0]);
  });
  it('à l’arrêt (pas de 0,53 × 0,73 m, serré à 0,23 m près du pavillon et du sac ; 16 caps, 9 tangages de -0,35 à 0,7, deux écrans) : ni pierre ni fanion ; loin d’eux la vue au repos est celle d’avant', () => {
    monter(); let essais = 0, mat = 0; const dedans: string[] = [], repos: string[] = [];
    const essai = (x: number, y: number, tangages: number[]) => {
      if (!surTerrasse(x, y)) return; surLeToit(x, y);
      for (let c = 0; c < 16; c++) for (const t of tangages) {
        image(c * Math.PI / 8, t, 10); essais++; const ou = `${(x - ARC.x).toFixed(2)} ${(y - ARC.y).toFixed(2)} cap ${c} tangage ${t} écran ${cam.aspect.toFixed(2)}`;
        if (touche()) dedans.push(`${ou} : ${pourquoi}`); if (coupe(MAT)) mat++;
        if (t !== 0) continue;
        const z = cam.position.y - ARC.haut;
        if (loin() ? Math.abs(z - 2.3) > 1e-6 : z < 2.3 - 1e-6 || z > 3.27 + 1e-6) repos.push(`${ou} : ${z.toFixed(2)}`);
      }
    };
    for (const a of ASPECTS) {
      ecran(a);
      for (let x = ARC.x - 10.6; x <= ARC.x + 10.6; x += 0.53) for (let y = ARC.y - 21.9; y <= ARC.y + 21.9; y += 0.73) essai(x, y, a === ASPECTS[0] ? [-0.35, -0.15, -0.05, 0, 0.1, 0.7] : [0]);
      for (const b of [ESCALIER, SAC]) for (let x = b.x - 6; x <= b.x + 6; x += 0.23) for (let y = b.y - 6.5; y <= b.y + 6.5; y += 0.23) {
        // la couronne d'où l'œil, 4,2 m derrière, tombe au ras d'eux
        const d = Math.hypot(x - b.x, y - b.y); if (d > 2.5 && d < 6.5) essai(x, y, b === ESCALIER ? [-0.26, -0.06, 0, 0.05, 0.3] : [0]);
      }
    }
    ecran(ASPECTS[0]);
    expect(essais).toBeGreaterThan(400000); expect([dedans.length, dedans.slice(0, 3)]).toEqual([0, []]); expect([repos.length, repos.slice(0, 3)]).toEqual([0, []]);
    // le mât de la manche à air reste traversé en quelques poses, toutes vue au-dessus du pavillon : signalé (docs/domaines/jeu/arc.md)
    expect(mat).toBeLessThan(essais / 100);
  }, 120000);
  /** Le plus grand déplacement vertical de l'œil d'une image à l'autre, à `ips` images par seconde, et les images dans la pierre. */
  function suite(ips: number, gestes: (jouer: (cap: number, tangage: number, images: number) => void) => void): { pas: number; dedans: string[] } {
    const r = { pas: 0, dedans: [] as string[] }; let mesure = false, avant = 0;
    gestes((cap, t, images) => {
      if (!images) { image(cap, t, 10); mesure = true; avant = cam.position.y; return; }
      for (let i = 0; i < images; i++) { image(cap, t, 1 / ips); if (mesure) r.pas = Math.max(r.pas, Math.abs(cam.position.y - avant)); avant = cam.position.y; if (touche()) r.dedans.push(pourquoi); }
    });
    return r;
  }
  it.each([30, 60, 120])('à %i images/s, vue baissée puis relevée en deux images près du pavillon : jamais dedans, l’œil glisse', ips => {
    monter(); let pas = 0; const dedans: string[] = [];
    for (let x = ARC.x - 10.6; x <= ARC.x; x += 0.9) for (let y = ARC.y - 19; y <= ARC.y - 7; y += 0.9) {
      if (!surTerrasse(x, y)) continue; surLeToit(x, y);
      for (let c = 0; c < 16; c++) {
        const cap = c * Math.PI / 8, r = suite(ips, jouer => { jouer(cap, 0, 0); jouer(cap, -0.175, 1); jouer(cap, -0.35, 1); jouer(cap, -0.35, ips / 2); jouer(cap, -0.175, 1); jouer(cap, 0, 1); jouer(cap, 0, ips); });
        pas = Math.max(pas, r.pas); dedans.push(...r.dedans);
      }
    }
    expect([dedans.length, dedans.slice(0, 3)]).toEqual([0, []]);
    // au plus le geste lui-même (13 m/s au départ)
    expect(pas * ips).toBeLessThan(13.5);
  }, 60000);
  /** Pire pas de l'œil d'une image à l'autre, à plat (`h`) et en hauteur (`v`), sur les images jouées après la pose de départ. */
  function pire(ips: number, depart: () => void, images: number, jouer: (i: number) => [number, number], r: { h: number; v: number; dedans: string[] }): void {
    depart(); const avant = cam.position.clone();
    for (let i = 1; i <= images; i++) {
      const [cap, t] = jouer(i); image(cap, t, 1 / ips);
      r.h = Math.max(r.h, Math.hypot(cam.position.x - avant.x, cam.position.z - avant.z)); r.v = Math.max(r.v, Math.abs(cam.position.y - avant.y)); avant.copy(cam.position);
      if (touche()) r.dedans.push(pourquoi);
    }
  }
  // T1386 : à plat, jamais plus que le pas de la rotation (4,2 m derrière lui) ; en hauteur, la pente du plancher traversé : celle du toit au repos,
  // celle du massif vue baissée (mesuré avant T1385 au repos à 30 images/s : 0,29 m à 2 et 3 rad/s, 0,55 à 6 ; baissée : 0,47, 0,49, 0,87)
  it.each([30, 60, 120])('à %i images/s, en tournant sur place (2, 3 et 6 rad/s, vue à plat et baissée) : ni saut à plat ni pierre', ips => {
    monter();
    for (const w of [2, 3, 6]) for (const t of [0, -0.35]) {
      const r = { h: 0, v: 0, dedans: [] as string[] };
      for (let x = ARC.x - 10.5; x <= ARC.x + 10.6; x += 1.05) for (let y = ARC.y - 21.8; y <= ARC.y + 21.9; y += 1.15) {
        if (!surTerrasse(x, y)) continue; surLeToit(x, y);
        pire(ips, () => image(0, t, 10), Math.ceil((2.4 * Math.PI / w) * ips), i => [(i * w) / ips, t], r);
      }
      const nominal = (4.2 * Math.cos(t) * w) / ips, ou = `${w} rad/s, tangage ${t}`;
      expect([r.dedans.length, r.dedans.slice(0, 3)], ou).toEqual([0, []]);
      expect(r.h, ou).toBeLessThan(nominal); expect(r.v, ou).toBeLessThan((t ? 1.3 : 0.7) * nominal);
    }
  }, 120000);
  // T1386 : bornes d'avant T1385, mesurées ici (à plat 2,05 / 1,10 / 0,57 m ; en hauteur 2,06 / 1,39 / 0,73 m à 30, 60, 120 images/s). La borne
  // « 6 m/s à la montée » de T1385 ne tenait qu'en retenant l'œil à plat, d'où des sauts de 5,7 m.
  it.each([[30, 2.1, 1.35], [60, 1.15, 1.15], [120, 0.6, 0.6]])('à %i images/s, collé au massif ou au pavillon, vue basse, demi-tour d’un coup : jamais dedans, pas au plus %f m à plat et %f m en hauteur', (ips, plat, haut) => {
    monter(); const r = { h: 0, v: 0, dedans: [] as string[] };
    for (const b of [BLOC, ESCALIER]) for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12, x = b.x + Math.max(-b.hw - 0.3, Math.min(b.hw + 0.3, 20 * Math.cos(a))), y = b.y + Math.max(-b.hh - 0.3, Math.min(b.hh + 0.3, 20 * Math.sin(a)));
      if (!surTerrasse(x, y)) continue; surLeToit(x, y);
      for (let c = 0; c < 16; c++) {
        const cap = c * Math.PI / 8;
        pire(ips, () => image(cap, -0.35, 10), 2 * ips, i => [cap + (i <= ips ? Math.PI : Math.PI / 2), -0.35], r);
      }
    }
    expect([r.dedans.length, r.dedans.slice(0, 3)]).toEqual([0, []]); expect.soft(r.h).toBeLessThan(plat); expect.soft(r.v).toBeLessThan(haut);
  }, 60000);
  it('en marchant et en tournant, vue basse : jamais dedans, et l’œil ne monte pas plus vite qu’il n’avance', () => {
    monter(); surLeToit(ARC.x + 9, ARC.y - 18); for (let i = 0; i < 240; i++) image(Math.PI / 2, -0.35, 1 / 60);
    let bas = Infinity, haut = 0, pire = 0, dedans = 0; const pires: number[] = []; const avant = cam.position.clone();
    const suivre = () => {
      const d = Math.hypot(cam.position.x - avant.x, cam.position.z - avant.z); pire = Math.max(pire, Math.abs(cam.position.y - avant.y) - 1.3 * d); avant.copy(cam.position);
      bas = Math.min(bas, cam.position.y); haut = Math.max(haut, cam.position.y); if (touche()) dedans++;
    };
    // le long du chemin de ronde est puis ouest, le cap qui tourne sans cesse : 3 m/s et 2 rad/s
    for (const cote of [9, -9]) {
      pire = 0;
      for (let i = 0; i < 700; i++) { surLeToit(ARC.x + cote, ARC.y - 18 + i * 0.05); image(i / 30, -0.35, 1 / 60); if (i > 60) suivre(); else avant.copy(cam.position); }
      pires.push(pire);
    }
    expect(dedans).toBe(0); expect(haut - bas).toBeGreaterThan(1);
    // à l'est le massif, à l'ouest le massif et le pavillon : rien de plus que la pente
    expect(pires[0]).toBeLessThan(1e-6); expect(pires[1]).toBeLessThan(1e-6);
  });
});
describe('T1387 : les planchers de la terrasse ne jouent que là-haut', () => {
  const cam = h.monde.camera;
  /** Une image du jeu : le pas puis le dessin. */
  const image = (i: number) => { V.pasVueArc(); V.poserArc({} as never, 1); V.imageArc(i / 60, 1 / 60); };
  /** La caméra ordinaire en (`x`, `y`) qui regarde le joueur, puis ESCALADER : pire pas de l'œil à plat et en hauteur, plus haut atteint. */
  function depart(jx: number, jy: number, cap: number, cx: number, cy: number): { h: number; v: number; haut: number } | null {
    // le retour à la caméra ordinaire dure 0,45 s : il doit être fini avant de la reposer
    if (arc.etape !== 'non') V.quitterArc(); for (let i = 0; i < 40; i++) image(i);
    Object.assign(moi(), { x: jx, y: jy, h: cap, vx: 0, vy: 0 });
    const poser = () => { cam.position.set(cx, 1.92, -cy); cam.lookAt(jx, 1.07, -jy); cam.updateMatrixWorld(); };
    poser(); image(0); poser(); image(1);
    if (!V.usageEscalader.pret()) return null;
    V.usageEscalader.prend(); const r = { h: 0, v: 0, haut: 0 }, avant = cam.position.set(cx, 1.92, -cy).clone();
    for (let i = 0; i < 30; i++) {
      image(i + 2); r.h = Math.max(r.h, Math.hypot(cam.position.x - avant.x, cam.position.z - avant.z)); r.v = Math.max(r.v, Math.abs(cam.position.y - avant.y)); r.haut = Math.max(r.haut, cam.position.y); avant.copy(cam.position);
    }
    return r;
  }
  it('le cas prouvé : à la bouche ouest de la grande arche, caméra sous la voûte, l’œil reste au sol', () => {
    const r = depart(ARC.x - 11.4, ARC.y - 7, 0, ARC.x - 8.8, ARC.y - 6.7)!;
    expect(arc.etape).toBe('grimpe'); expect(r.haut).toBeLessThan(2.5); expect.soft(r.v).toBeLessThan(0.1);
  });
  it('de tous les départs (8 voies, arches comprises), caméra devant, derrière et de côté à 1,2, 2,6 et 3 m : aucun bond de l’œil', () => {
    const pire = { h: 0, v: 0, haut: 0 }; let departs = 0, ou = '';
    for (const v of VOIES) {
      const f = FACES[v.face], face = Math.atan2(-f.ny, -f.nx), n = Math.ceil((2 * (v.large + 0.4)) / 0.9);
      for (let i = 0; i <= n; i++) for (const d of [0.3, 1.3, 2.4, 3.9]) {
        const s = v.s0 - v.large - 0.4 + (2 * (v.large + 0.4) * i) / n, x = ARC.x + f.nx * (f.fond + d) + f.tx * s, y = ARC.y + f.ny * (f.fond + d) + f.ty * s;
        for (const biais of [-0.95, 0, 0.95]) for (const recul of [1.2, 2.6, 3]) for (let q = 0; q < 4; q++) {
          const cap = face + biais, a = cap + q * Math.PI / 2, r = depart(x, y, cap, x + Math.cos(a) * recul, y + Math.sin(a) * recul);
          if (!r) continue;
          departs++; if (r.v > pire.v) ou = `voie ${VOIES.indexOf(v)}, s ${s.toFixed(1)}, d ${d}, cap ${biais}, caméra ${recul} m côté ${q}`;
          pire.h = Math.max(pire.h, r.h); pire.v = Math.max(pire.v, r.v); pire.haut = Math.max(pire.haut, r.haut);
        }
      }
    }
    expect(departs).toBeGreaterThan(5000);
    // mesuré ici sans plancher : 0,058 m en hauteur, 0,53 m à plat, 1,86 m au plus haut ; avec la zone du toit ou du fanion : 49 m
    expect(pire.v, ou).toBeLessThan(0.1); expect(pire.h, ou).toBeLessThan(0.6); expect(pire.haut, ou).toBeLessThan(2);
  }, 170000);
});
describe('T1388 : la part des planchers sur le pavillon vient en fondu avec la hauteur du corps', () => {
  it('nulle jusqu’à 46,54 m, entière à 49,04 m, sans coupure entre les deux', () => {
    const p = (dessous: number) => V.partPlancher(ARC.haut - dessous);
    expect([p(20), p(3.2), p(3)]).toEqual([0, 0, 0]); expect([p(0.5), p(0.2), p(0)]).toEqual([1, 1, 1]);
    // 0,04 par dixième de mètre : une coupure en ferait 1 d'un coup
    for (let d = 3; d > 0.5; d -= 0.1) { const saut = p(d - 0.1) - p(d); expect(saut).toBeGreaterThanOrEqual(0); expect(saut).toBeLessThan(0.05); }
    expect(p(1.75)).toBeCloseTo(0.5, 9);
  });
});
describe('T1388 : la prise en main de l’escalade contourne le joueur', () => {
  const cam = h.monde.camera, dir = cam.position.clone(), avantDir = cam.position.clone(), point = cam.position.clone();
  /** Les quatre piles (jusqu’à la terrasse) et les piédestaux des groupes, devant les faces est et ouest. */
  function pierre(p: { x: number; y: number; z: number }): boolean {
    const dx = Math.abs(p.x - ARC.x), dy = Math.abs(-p.z - ARC.y), u = Math.abs(dy - ARC.pile);
    if (p.y >= ARC.haut) return false;
    if (dx < ARC.demiX) return dx > 4.22 && dy > 7.31 && dy < ARC.demiY;
    return dx < ARC.demiX + ARC.socleP && u < ARC.socleL && p.y < ARC.socleH;
  }
  type Pire = { departs: number; rot: number; h: number; v: number; pres: number; dehors: number; entre: number; ou: string };
  /** La caméra ordinaire en (`cx`, `cy`) regarde le joueur, puis ESCALADER ; `s` secondes d’images à `ips`. */
  function depart(r: Pire, ou: string, ips: number, s: number, jx: number, jy: number, cap: number, cx: number, cy: number): void {
    let n = 0; const image = () => { for (let k = 0; k < 60 / ips; k++) V.pasVueArc(); V.poserArc({} as never, 1); V.imageArc(n++ / ips, 1 / ips); };
    if (arc.etape !== 'non') V.quitterArc(); for (let i = 0; i < 40; i++) image();
    Object.assign(moi(), { x: jx, y: jy, h: cap, vx: 0, vy: 0 });
    const poser = () => { cam.position.set(cx, 1.92, -cy); cam.lookAt(jx, 1.07, -jy); cam.updateMatrixWorld(); };
    poser(); image(); poser(); image();
    if (!V.usageEscalader.pret()) return;
    V.usageEscalader.prend(); poser(); r.departs++;
    const avant = cam.position.clone(), recul = Math.hypot(cx - jx, cy - jy); let sorti = !pierre(avant);
    cam.getWorldDirection(avantDir);
    for (let i = 0; i < s * ips; i++) {
      image(); cam.updateMatrixWorld(); cam.getWorldDirection(dir);
      const p = cam.position, l = V.etatArc().lieu, rot = dir.angleTo(avantDir) * 180 / Math.PI, pres = Math.hypot(p.x - l.x, -p.z - l.y) - Math.min(1.2, recul);
      if (rot > r.rot) { r.rot = rot; r.ou = ou; }
      r.h = Math.max(r.h, Math.hypot(p.x - avant.x, p.z - avant.z)); r.v = Math.max(r.v, Math.abs(p.y - avant.y)); r.pres = Math.min(r.pres, pres);
      point.set(moi().x, corps().fly.alt + 1, -moi().y).project(cam); if (Math.abs(point.x) > 0.9 || Math.abs(point.y) > 0.9 || point.z > 1) r.dehors++;
      if (pierre(p)) { if (sorti) r.entre++; sorti = false; } else sorti = true;
      avant.copy(p); avantDir.copy(dir);
    }
  }
  // autour de lui 2,7 rad/s, le regard 1,5 en cap et en site : au plus 5,4° par image à 60 images/s, 10,9° à 30. Mesuré : 3,9° et 8,0° ; avant : 88° et 144°.
  // Le pas en hauteur à 30 images/s est celui d'avant (0,112 m) ; à plat, 0,81 m (avant : 0,99 m)
  it.each([[60, 5.5, 0.54, 0.06], [30, 10, 0.85, 0.115]])('à %i images/s, sur les 8 voies, caméra devant, derrière et de côté à 1,2, 2,6 et 3 m : au plus %f° par image, le joueur dans l’image', (ips, borne, plat, haut) => {
    Object.assign(cam, { fov: 60, aspect: 844 / 390, near: 0.5 }); cam.updateProjectionMatrix();
    const r: Pire = { departs: 0, rot: 0, h: 0, v: 0, pres: 99, dehors: 0, entre: 0, ou: '' };
    VOIES.forEach((v, k) => {
      const f = FACES[v.face], face = Math.atan2(-f.ny, -f.nx);
      for (const u of [-1, -0.5, 0, 0.5, 1]) for (const d of [0.3, 1.3, 2.4]) {
        const s = v.s0 + u * (v.large + 0.4), x = ARC.x + f.nx * (f.fond + d) + f.tx * s, y = ARC.y + f.ny * (f.fond + d) + f.ty * s;
        for (const biais of [-0.95, 0, 0.95]) for (const recul of [1.2, 2.6, 3]) for (let q = 0; q < 8; q++) {
          const cap = face + biais, a = cap + q * Math.PI / 4;
          depart(r, `voie ${k}, u ${u}, d ${d}, cap ${biais}, caméra ${recul} m côté ${q}`, ips, 4, x, y, cap, x + Math.cos(a) * recul, y + Math.sin(a) * recul);
        }
      }
    });
    expect(r.departs).toBeGreaterThan(2000);
    expect.soft(r.rot, r.ou).toBeLessThan(borne); expect.soft(r.h).toBeLessThan(plat); expect.soft(r.v).toBeLessThan(haut);
    expect.soft(r.dehors).toBe(0); expect.soft(r.entre).toBe(0); expect.soft(r.pres).toBeGreaterThan(-0.1);
  }, 170000);
});
describe('T1292 : une seule reprise au bord par montée', () => {
  const cacher = () => { const d = (globalThis as any).document; for (const v of [true, false]) { d.hidden = v; h.ecoute.visibilitychange.forEach(f => f()); } };
  const images = (n = 1) => { for (let i = 0; i < n; i++) { V.poserArc({} as never, 1); V.imageArc(i / 60, 1 / 60); } };
  const enChute = () => { auSaut(); jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < 25); images(30); };
  /** Reprise prise une fois, avec le sac, au bord. */
  const reprise = () => { cacher(); pas(2); expect([arc.etape, arc.sac, corps().fly.alt]).toEqual(['terrasse', true, ARC.haut]); };
  it.each<[string, () => void]>([['élan', () => auSaut()], ['chute', enChute]])('la seconde fois (%s) : au pied, debout, sans fiche ni record', (_n, second) => {
    auMur(); grimper(); equipe(); enChute(); reprise(); second();
    const record = h.garde.get(CLE_RECORD_ARC); h.jeu.sons = true; h.jeu.cap = 2;
    cacher(); rendu(); pas(3); rendu();
    expect([moi().x, moi().y, moi().vx, moi().vy, corps().down, arc.sac]).toEqual([ESCALIER.bx, ESCALIER.by, 0, 0, 0, false]);
    expect(h.jeu.cap).toBe(moi().h); expect(h.garde.get(CLE_RECORD_ARC)).toBe(record);
    // la caméra du jeu est rendue d'emblée : aucun vol depuis le haut
    const cam = h.monde.camera.position; cam.set(1, 2, 3); images(); expect(cam.toArray()).toEqual([1, 2, 3]);
    // et la montée suivante part de l'image du jeu, sans sauter à la vue du mur
    auMur(); cam.set(moi().x + 30, 2, -moi().y); images(); expect(cam.x - moi().x).toBeGreaterThan(20);
  });
  const chute = () => { enChute(); expect(V.champArc()).toBeGreaterThan(0); };
  it.each<[string, () => void]>([['page cachée', () => { chute(); reprise(); chute(); cacher(); }], ['déplacé', () => { chute(); Object.assign(moi(), { x: 40, y: 12 }); pas(); }]])(
    'arrêt en pleine chute (%s) : ni champ élargi ni ESCALADER resté ; la montée suivante part de l’image du jeu', (_n, arreter) => {
    auMur(); grimper(); equipe(); arreter(); expect(arc.etape).toBe('non'); expect(V.champArc()).toBe(0); images(30); expect(V.champArc()).toBe(0);
    // avant tout pas, le bouton commun ne propose pas l'escalade d'avant la montée
    expect(V.usageEscalader.pret()).toBe(false);
    auMur(); const cam = h.monde.camera.position; cam.set(moi().x + 30, 2, -moi().y); images(); expect(cam.x - moi().x).toBeGreaterThan(20);
  });
  it.each<[string, () => void]>([['élan', () => { auSaut(); pas(5); }], ['chute', enChute]])('reprise (%s) : au bord dès la première image, avant tout pas', (_n, sauter) => {
    auMur(); grimper(); equipe(); sauter(); cacher();
    expect([vu('arc-ouvrir'), vu('arc-alti'), vu('arc-agir'), corps().fly.alt]).toEqual([false, false, true, ARC.haut]);
    expect([moi().x, moi().y]).toEqual([marcheur.x, marcheur.y]);
    expect([h.monde.wPrev.x, h.monde.wPrev.y]).toEqual([moi().x, moi().y]);
  });
  it('page cachée en chute : les sons se taisent et la caméra est prise d’emblée à la première image du retour', () => {
    auMur(); grimper(); equipe(); enChute(); h.jeu.sons = true; cacher(); expect(h.jeu.sons).toBe(false);
    const cam = h.monde.camera.position; images(); const premiere = cam.clone(); images(120); expect(cam.distanceTo(premiere)).toBeLessThan(0.1);
  });
  it('arrêté avant la première image du retour, la montée suivante part de l’image du jeu', () => {
    auMur(); cacher(); V.quitterArc(); rendu();
    auMur(); const cam = h.monde.camera.position; cam.set(moi().x + 30, 2, -moi().y); images(); expect(cam.x - moi().x).toBeGreaterThan(20);
  });
  it('saut arrêté par une seconde page cachée : un mot le dit, puis s’en va', () => {
    const mot = () => (vu('arc-aide') ? h.pages.get('arc-aide').textContent : '');
    auMur(); grimper(); equipe(); enChute(); reprise(); expect(mot()).not.toBe('arcInterrompu'); enChute(); cacher();
    expect(mot()).toBe('arcInterrompu'); expect([h.monde.wPrev.x, h.monde.wPrev.y]).toEqual([ESCALIER.bx, ESCALIER.by]);
    pas(60 * 5); expect(mot()).toBe('arcInterrompu'); pas(70); expect(mot()).toBe('');
    auMur(); grimper(); equipe(); enChute(); reprise(); enChute(); cacher(); h.jeu.mode = 'car'; pas(); expect(mot()).toBe(''); h.jeu.mode = 'foot';
  });
  it('une nouvelle escalade rend la reprise', () => {
    auMur(); grimper(); equipe(); enChute(); reprise(); enChute(); cacher(); rendu();
    auMur(); grimper(); equipe(); enChute(); reprise();
  });
  it('ni la terrasse ni la voile ouverte ne la dépensent ; le saut repris se finit comme un autre', () => {
    auMur(); grimper(); cacher(); equipe(); cacher(); expect(arc.etape).toBe('terrasse'); enChute(); reprise();
    auSaut(); jusqua(() => arc.s!.etape === 'chute'); appuyer('arc-ouvrir'); jusqua(() => arc.s!.etape === 'voile'); cacher(); expect([arc.etape, arc.s!.etape]).toEqual(['saut', 'voile']);
    fiche(); expect([arc.etape, arc.note.valide]).toEqual(['non', true]);
  });
});
describe('les autres fins', () => {
  it('T1289 : le premier départ d\u2019escalade trouve l\u2019activité de la carte, et la garde', () => { auMur(); expect(localStorage.getItem('obelisque.activites')).toContain('parachute'); });
  it('le bouton commun ne prend ni voiture ni engin tant que le jeu tient', () => { auMur(); expect(V.usageEscalader.prend()).toBe(true); expect(V.usageEscalader.pret()).toBe(false); });
  it("la police qui tient refuse l'escalade ; de même loin du mur ou dos à lui", () => {
    Object.assign(moi(), pied(1)); h.jeu.police = true; pas(); expect(V.usageEscalader.pret()).toBe(false); expect(V.usageEscalader.prend()).toBe(false);
    h.jeu.police = false; moi().h += Math.PI; pas(); expect(V.usageEscalader.pret()).toBe(false); Object.assign(moi(), pied(1, 0, 6)); pas(); expect(V.usageEscalader.pret()).toBe(false);
  });
  it('lâcher en bas, renoncer sur un rebord, prendre l’escalier : au sol, dehors', () => {
    auMur(); jusqua(() => vu('arc-bas'), 300); appuyer('arc-bas'); jusqua(() => arc.etape === 'non', 600); rendu(); corps().down = 0;
    MOMENTS[1][1](); jusqua(() => vu('arc-bas'), 60); appuyer('arc-bas'); pas(); expect(h.fade.classList.contains('on')).toBe(true); jusqua(() => arc.etape === 'non', 60); rendu();
    MOMENTS[2][1](); aller(ARC.x + 8, marcheur.y); aller(ARC.x + 8, ARC.y - 17); aller(ESCALIER.px, ESCALIER.py, () => vu('arc-agir')); appuyer('arc-agir'); jusqua(() => arc.etape === 'non', 60); rendu();
  });
  it('à bout de souffle au premier étage : il tombe, dehors, et se relèvera', () => {
    auMur(); jusqua(() => corps().fly.alt > 3.4, 900, () => { h.stick.y = 1; }); h.stick.y = 0; const f = FACES[VOIES[1].face];
    jusqua(() => arc.etape === 'non', 60 * 90); rendu(); expect(corps().down).toBeGreaterThan(0); expect(moi().vx * f.nx + moi().vy * f.ny).toBeGreaterThan(0);
  });
  it('au hasard : 40 parties d’une minute, jamais coincé ni sans bouton', () => {
    let g = 7; const r = () => (g = (g * 48271) % 2147483647) / 2147483647;
    for (let n = 0; n < 40; n++) {
      auMur(n % VOIES.length); let muet = 0;
      for (let i = 0; i < 3600 && arc.etape !== 'non'; i++) {
        if (i % 20 === 0) { h.stick.x = r() * 2 - 1; h.stick.y = r() * 1.6 - 0.4; } if (r() < 0.03) { const id = BOUTONS[Math.floor(r() * 2)]; if (vu(id)) h.pages.get(id).appuyer(); }
        pas(); muet = [...BOUTONS, 'arc-note', 'arc-aide'].some(vu) ? 0 : muet + 1; expect(muet, arc.etape).toBeLessThan(330);
      }
      V.quitterArc(); if (arc.etape !== 'non') throw new Error('coincé'); rendu(); corps().down = 0;
    }
  });
});
describe('T1285 : le glissement vertical', () => {
  const images = (n: number, dy: number, avant?: () => void) => { for (let i = 0; i < n; i++) { avant?.(); look.dy += dy; pas(); V.poserArc({} as never, 1); V.imageArc(i / 60, 1 / 60); } };
  /** Toute la montée en glissant de `dy` par image, puis dix images de terrasse sans y toucher : la hauteur de l'œil et de son regard. */
  const arrivee = (dy: number) => {
    auMur(); const r = bon(1), e = { x: 0, y: 0, saut: false, lacher: false }; let n = 0;
    while (arc.etape === 'grimpe') { r(arc.g!, e); h.stick.x = e.x; h.stick.y = e.y; if (e.saut) h.pages.get('arc-prise').appuyer(); images(1, corps().fly.alt < 45 ? dy : 0); if (++n > 20000) throw new Error('jamais arrivé'); }
    h.stick.x = h.stick.y = 0; images(60, 0); expect(arc.etape).toBe('terrasse'); const y = h.monde.camera.position.y, a = h.monde.camera.getWorldDirection(new (h.monde.camera.position.constructor)()).y; V.quitterArc(); corps().down = 0; return [y, a];
  };
  it('au mur, il ne renverse pas la caméra de la terrasse', () => { look.dy = 0; const net = arrivee(0); for (const dy of [12, -12]) arrivee(dy).forEach((v, i) => expect(v).toBeCloseTo(net[i], 6)); });
  it('en chute et en rangeant, il ne reste rien pour la caméra du sol', () => {
    auMur(); grimper(); equipe(); auSaut(); images(60, 9); expect(look.dy).toBe(0); jusqua(() => arc.etape === 'range'); images(60, 9); expect(look.dy).toBe(0); V.quitterArc(); corps().down = 0;
  });
});
describe('T1285 : ce que le jeu dessine de la place', () => {
  const page = globalThis.document; afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); globalThis.document = page; });
  it('du pied au sol, par ses vraies caméras : 60 000 triangles et 48 appels au plus', async () => {
    const cam = h.monde.camera; Object.assign(cam, { fov: 60, near: 0.1, far: 5000 }); const place = await placeArc(cam); vi.unstubAllGlobals(); vi.restoreAllMocks();
    const pire = new Map<string, [number, number]>(); let n = 0, bord = 0; const image = () => { look.active = bord !== 0; V.poserArc({} as never, 1); V.imageArc(n / 60, 1 / 60); if (++n % 20) return; const { triangles, appels } = place.compter(), k = `${arc.etape === 'grimpe' ? 'mur' : arc.etape} ${String(Math.round(cam.position.y / 6) * 6).padStart(2)}`, p = pire.get(k) ?? [0, 0]; pire.set(k, [Math.max(p[0], triangles), Math.max(p[1], appels)]); };
    for (const aspect of [844 / 390, 390 / 844]) for (let voie = 0; voie < VOIES.length; voie++) for (bord of [0, 0.9, -0.9]) {
      cam.aspect = aspect; cam.updateProjectionMatrix(); look.active = false; auMur(voie); image(); h.jeu.cap += bord; const r = bon(1), e = { x: 0, y: 0, saut: false, lacher: false };
      jusqua(() => arc.etape === 'terrasse', undefined, () => { image(); r(arc.g!, e); h.stick.x = e.x; h.stick.y = e.y; if (e.saut) h.pages.get('arc-prise').appuyer(); }); h.stick.x = h.stick.y = 0;
      if (!bord) { for (let i = 0; i < 240; i++) { h.jeu.cap += Math.PI / 120; pas(); image(); } equipe(); auSaut(); jusqua(() => arc.s?.etape === 'chute', 600, image); jusqua(() => vu('arc-note'), undefined, () => { image(); if (corps().fly.alt < 12 && vu('arc-ouvrir')) h.pages.get('arc-ouvrir').appuyer(); }); }
      V.quitterArc(); corps().down = 0;
    }
    const l = [...pire].sort(([a], [b]) => (a < b ? -1 : 1)); console.info(l.map(([k, [t, a]]) => `${k} m : ${t} triangles, ${a} appels`).join('\n'));
    for (const [k, [t, a]] of l) { expect(t, k).toBeLessThanOrEqual(60_000); expect(a, k).toBeLessThanOrEqual(48); }
  }, 120_000);
});

describe('T1293 : posé, il reste là, range sa voile et repart', () => {
  beforeEach(() => { toucherFiche(); h.pages.get('carte')?.classList.remove('on'); });
  /** Saut depuis une face (bord pris sans le chercher à pied), ouvert à `z` (null : jamais), la vue laissée vers l'Arc. */
  const sauter = (face: number, z: number | null): void => {
    const f = FACES[face]; auMur(); grimper(); equipe();
    Object.assign(marcheur, { x: ARC.x + f.nx * (f.fond - 1.2), y: ARC.y + f.ny * (f.fond - 1.2), h: Math.atan2(f.ny, f.nx), vx: 0, vy: 0 }); pas(); appuyer('arc-agir');
    h.jeu.cap = Math.atan2(-f.ny, -f.nx); if (z !== null) { jusqua(() => arc.s!.etape === 'chute' && arc.s!.z < z); appuyer('arc-ouvrir'); }
  };
  const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const image = (n: number) => { V.poserArc({} as never, 1); V.imageArc(n / 60, 1 / 60); };
  const FINS: [string, number | null, number][] = [['debout', 25, 2], ['roulade', 4.5, 2.6], ['boule', null, 5.2]];
  for (const face of [0, 1, 2, 3]) it.each(FINS)(`face ${face}, %s : même place, même cap, la vue derrière lui, libre sans rien toucher`, (nom, z, duree) => {
    sauter(face, z); const cam = h.monde.camera; let n = 0, auSol = 0, vue = 0; const k: number[] = [];
    jusqua(() => arc.etape === 'non', 60 * 60, () => {
      image(n++); if (arc.s && arc.s.z <= 0) auSol++;
      const d = cam.getWorldDirection(new (cam.position.constructor as any)()) as { x: number; z: number }; vue = Math.atan2(-d.z, d.x);
      if (arc.etape === 'range') k.push(V.etatArc().vue.k);
      // posé, la sortie ne déplace rien : la place d'avant n'est pas récrite
      if (arc.etape === 'range') h.monde.wPrev.x = 999;
    });
    expect(h.monde.wPrev.x, 'wPrev').toBe(999);
    const ici = [moi().x, moi().y, moi().h];
    expect(auSol / 60, nom).toBeGreaterThan(duree - 0.1); expect(auSol / 60, nom).toBeLessThan(duree + 0.1);
    // le geste de rangement : environ 1,2 s, du début à la fin, sans revenir en arrière
    expect(k.length / 60).toBeGreaterThan(1); expect(k.length / 60).toBeLessThan(1.5); expect(k.every((v, i) => !i || v >= k[i - 1])).toBe(true); expect(k[k.length - 1]).toBeGreaterThan(0.95);
    expect([h.jeu.verrou, h.jeu.abri, h.classes.size, vu('arc-note')]).toEqual([false, false, 0, true]);
    // la vue de l'atterrissage : le jeu reprend derrière lui, à moins de 17° de la dernière image (le personnage était à côté de la fiche)
    expect(ecart(h.jeu.cap, vue), 'vue').toBeLessThan(0.3);
    // exactement derrière lui, sauf quand la caméra y entrerait dans l'Arc (elle était alors déjà tournée à l'atterrissage)
    const derriere = { x: moi().x - Math.cos(moi().h) * 5, y: moi().y - Math.sin(moi().h) * 5 };
    if (Math.abs(derriere.x - ARC.x) > ARC.demiX + ARC.saillie + 1 || Math.abs(derriere.y - ARC.y) > ARC.demiY + ARC.saillie + 1) expect(ecart(h.jeu.cap, moi().h), 'dos').toBeLessThan(0.01);
    pas(60); expect([moi().x, moi().y, moi().h]).toEqual(ici);
    expect(Math.hypot(moi().x - ESCALIER.bx, moi().y - ESCALIER.by)).toBeGreaterThan(3);
  });
  const pose = () => { sauter(0, 25); fiche(); };
  it('aucun panneau tant que le jeu tient ou que la fiche est ouverte ; chaque pas au sol libère ce qui attendait', () => {
    expect(envoi.occupe()).toBe(false);
    pose(); expect(envoi.occupe()).toBe(true);
    toucherFiche(); expect(envoi.occupe()).toBe(false);
    const n = envoi.liberes; pas(1); expect(envoi.liberes).toBeGreaterThan(n);
  });
  it('la fiche : un toucher la ferme', () => { pose(); toucherFiche(); expect(vu('arc-note')).toBe(false); });
  it('la fiche : elle part seule après 6 s, on marche pendant ce temps', () => {
    pose(); for (let i = 0; i < 59 * 6; i++) { moi().x += 0.08; pas(); } expect(vu('arc-note')).toBe(true); pas(15); expect(vu('arc-note')).toBe(false);
  });
  it.each<[string, () => void]>([
    ['en voiture', () => { h.jeu.mode = 'car'; }], ['téléporté', () => { moi().x += 400; }],
    ['carte ouverte', () => { const c = (globalThis as any).document.createElement(); c.classList.add('on'); h.pages.set('carte', c); }],
  ])('la fiche : %s, elle ne reste pas', (_n, faire) => { pose(); pas(); faire(); pas(); expect(vu('arc-note')).toBe(false); h.pages.delete('carte'); });
  it('la fiche : on remonte, elle ne reste pas, et ne revient pas', () => { pose(); auMur(); expect(vu('arc-note')).toBe(false); });
  it('coupé pendant qu’il range : il reste là, sans fiche, le record gardé', () => {
    h.garde.clear(); sauter(0, 8); jusqua(() => arc.etape === 'range'); const ici = [moi().x, moi().y];
    expect(lireRecordArc(h.garde.get(CLE_RECORD_ARC) ?? null).hauteur).toBeCloseTo(arc.note.hauteur, 1);
    corps().down = 2; pas(2); corps().down = 0; rendu(); expect([moi().x, moi().y]).toEqual(ici);
  });
  it.each(['pose', 'range'])('la carte ouverte pendant %s : la fiche attend qu’on la ferme, puis reste ses 6 s', etape => {
    sauter(0, 20); jusqua(() => arc.etape === etape);
    const carte = (globalThis as any).document.createElement(); carte.classList.add('on'); h.pages.set('carte', carte);
    jusqua(() => arc.etape === 'non'); pas(600); expect(vu('arc-note'), 'sous la carte').toBe(false);
    carte.classList.remove('on'); pas(); expect(vu('arc-note'), 'carte fermée').toBe(true);
    pas(350); expect(vu('arc-note'), 'à 5,8 s').toBe(true); pas(20); expect(vu('arc-note'), 'à 6,2 s').toBe(false); h.pages.delete('carte');
  });
  it('emporté ailleurs sous la carte ouverte : la fiche ne vient plus, et la carte du pseudo n’attend pas pour rien', () => {
    sauter(0, 20); jusqua(() => arc.etape === 'range');
    const carte = (globalThis as any).document.createElement(); carte.classList.add('on'); h.pages.set('carte', carte);
    jusqua(() => arc.etape === 'non'); pas(); const avant = envoi.relances;
    moi().x += 40; pas(); expect(envoi.relances).toBe(avant + 1);
    h.pages.delete('carte'); pas(10); expect(vu('arc-note')).toBe(false);
  });
  // T1384 : la téléportation depuis la carte
  const carte = (): any => { const c = (globalThis as any).document.createElement(); c.classList.add('on'); h.pages.set('carte', c); return c; };
  /** L'ordre de teleport.ts : la carte se ferme, le saut gèle dans la foulée, puis fondu (220 ms), déplacement, dégel. */
  async function sauterDepuisLaCarte(c: any, loin: number): Promise<number> {
    let vues = 0, fini = false; const images = (n: number) => { for (let i = 0; i < n; i++) { pas(); if (vu('arc-note')) vues++; } };
    const attentes: (() => void)[] = [], ou = { x: moi().x + loin, y: moi().y, h: 0 };
    c.classList.remove('on');
    const saut = teleporter({ refuse: () => false, geler: on => { h.jeu.saut = on; }, noir: () => new Promise<void>(r => { attentes.push(r); }), ici: () => ({ ...ou }), depart: () => ({ ...ou }), descendre() {},
      charger: async () => null, arrivee: () => ou, poser: q => { Object.assign(moi(), { x: q.x, y: q.y }); }, annuler() {} }, {} as never).then(() => { fini = true; });
    while (!fini) { images(13); attentes.shift()?.(); await new Promise(r => setTimeout(r, 0)); }
    await saut; images(600); h.pages.delete('carte'); return vues;
  }
  it.each([['loin', 400], ['à deux pas', 1]])('carte ouverte avant la fiche, puis saut %s : elle ne paraît à aucune image', async (_n, loin) => {
    sauter(0, 20); jusqua(() => arc.etape === 'range'); const c = carte();
    jusqua(() => arc.etape === 'non'); pas(30); expect(vu('arc-note')).toBe(false);
    const avant = envoi.relances; expect(await sauterDepuisLaCarte(c, loin)).toBe(0);
    // la carte du pseudo, qui attendait la fiche, est relancée après le saut
    expect([envoi.relances, envoi.occupe()]).toEqual([avant + 1, false]);
  });
});
