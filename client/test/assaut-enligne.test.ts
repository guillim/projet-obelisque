// T1436 : l'Assaut en ligne, le serveur (server/assaut.ts) et la source du téléphone (jeu/assaut/enligne.ts) bout à bout, sans réseau
// ni navigateur : l'horloge est commandée, les messages passent par le texte comme sur la liaison.
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { commandeVide, type Commande } from '@shared/assaut/types';
import { ecrireEntree, lireEntree, lireEvenement, ecrireEvenement, SALLES_MAX, SIEGES } from '@shared/assaut/enligne';
import { SITES } from '@shared/assaut/carte';
import { chevauche, mondeAssaut, visible } from '@shared/assaut/collision';
import { ouvrirAssaut, type Joueur } from '../../server/assaut';

const fil = vi.hoisted(() => ({ envoi: (_o: object) => { /* posé par chaque essai */ } }));
vi.mock('../src/net', () => ({ net: { online: true, assaut: 1, liaisons: 1, onAs: (_m: Record<string, unknown>) => { /* posé par la source */ }, onAsTrame: (_t: Uint8Array) => { /* posé par la source */ } }, sendAs: (o: object) => fil.envoi(o) }));
import { net } from '../src/net';
import { partieEnLigne, rejoindre, type SourceEnLigne } from '../src/jeu/assaut/enligne';

interface Tel extends Joueur { recu: Record<string, unknown>[]; octets: number; trames: number; source: SourceEnLigne | null; ecoute: ((m: Record<string, unknown>) => void) | null; trame: ((t: Uint8Array) => void) | null; cmd: Commande; vus: string[] }
const serveur = ouvrirAssaut<Tel>((t, message) => {
  t.octets += message.length;
  if (typeof message !== 'string') { t.trames++; t.trame?.(message); return; }
  const m = JSON.parse(message) as Record<string, unknown>;
  if (m.e !== 's') t.recu.push(m);
  if (t.ecoute) t.ecoute(m);
  else if (m.e === 'bienvenue') { t.source = partieEnLigne(m); t.ecoute = net.onAs; t.trame = net.onAsTrame; }
// les cadences du serveur sont jugées par relais.test.mjs ; ici rien n'est freiné
}, () => true);
const tel = (): Tel => ({ ready: true, actif: 0, cd: {}, recu: [], octets: 0, trames: 0, source: null, ecoute: null, trame: null, cmd: commandeVide(), vus: [] });
const dire = (t: Tel, m: object): void => serveur.message(t, JSON.parse(JSON.stringify(m)) as Record<string, unknown>, Date.now());
const tels: Tel[] = [];
async function passer(s: number): Promise<void> {
  for (let k = 0; k < s * 60; k++) {
    for (const t of tels) if (t.source) {
      fil.envoi = o => dire(t, o);
      t.source.pas(t.cmd);
      for (const e of t.source.evenements) t.vus.push(e.type);
    }
    await vi.advanceTimersByTimeAsync(1000 / 60);
  }
}
async function entrer(): Promise<Tel> {
  const t = tel();
  tels.push(t);
  dire(t, { t: 'as', a: 'entre', p: 1, niv: 'facile', b: 1 });
  await passer(1.5);
  return t;
}
/** Deux mètres de sol dégagé dans ce cap. */
const libre = (x: number, y: number, c: number): boolean => visible(mondeAssaut(), { x, y, z: 1 }, { x: x + Math.cos(c) * 2.4, y: y + Math.sin(c) * 2.4, z: 1 }) && !chevauche(mondeAssaut(), x + Math.cos(c) * 2, y + Math.sin(c) * 2, 0.05, 1.7);
const partir = (t: Tel): void => { dire(t, { t: 'as', a: 'sort' }); tels.splice(tels.indexOf(t), 1); };
const partie = () => serveur.etat().parties[0];
const moi = (t: Tel) => partie().etat.soldats[t.source!.moi];
/** Pose le soldat du téléphone là, des deux côtés (comme une nouvelle manche le ferait). */
function poser(t: Tel, x: number, y: number, yaw: number): void {
  for (const q of [moi(t), t.source!.etat.soldats[t.source!.moi]]) { q.x = x; q.y = y; q.z = 0; q.vx = q.vy = q.vz = 0; q.yaw = yaw; }
  t.cmd.yaw = yaw;
}

beforeAll(() => { vi.useFakeTimers(); });
afterAll(() => { serveur.arreter(); vi.useRealTimers(); });

describe('Assaut en ligne', () => {
  let a: Tel, b: Tel;
  it('rien ne tourne tant que personne ne joue', () => { expect(serveur.etat()).toMatchObject({ salles: 0, horloge: false }); });

  it('deux téléphones prennent la place d’un bot, un dans chaque équipe', async () => {
    a = await entrer(); b = await entrer();
    expect(serveur.etat()).toMatchObject({ salles: 1, horloge: true });
    expect([a.source!.moi, b.source!.moi]).toEqual([0, 4]);
    expect(partie().etat.soldats.map(s => s.bot)).toEqual([false, true, true, true, false, true, true, true]);
    expect(a.source!.attente).toBe(false);
    // tout ce qui suit passe par les trames binaires (T1463)
    expect(a.trames).toBeGreaterThan(10);
  });

  it('achats : le serveur paie et donne, le téléphone le reçoit', async () => {
    const argent = moi(a).argent;
    a.cmd.achat = 'armure';
    await passer(1 / 60);
    a.cmd.achat = null;
    await passer(0.5);
    expect(moi(a).armure).toBeGreaterThan(0);
    expect(a.source!.etat.soldats[0].argent).toBe(argent - 650);
  });

  it('se déplacer : le serveur suit le téléphone, sans le corriger', async () => {
    await passer(9);
    expect(partie().etat.phase).toBe('action');
    for (let i = 0; i < SIEGES; i++) if (i !== 0 && i !== 4) partie().eliminer(i);
    const x0 = moi(a).x, y0 = moi(a).y;
    a.cmd.avant = 1;
    await passer(1);
    a.cmd.avant = 0;
    await passer(0.5);
    const s = a.source!.etat.soldats[0];
    expect(Math.hypot(moi(a).x - x0, moi(a).y - y0)).toBeGreaterThan(3);
    expect(Math.hypot(moi(a).x - s.x, moi(a).y - s.y)).toBeLessThan(0.05);
    // l'autre téléphone le voit au même endroit
    const vu = b.source!.etat.soldats[0];
    expect(Math.hypot(vu.x - s.x, vu.y - s.y)).toBeLessThan(0.05);
  });

  it('une position impossible est refusée et le téléphone est remis en place', async () => {
    const x = moi(a).x, y = moi(a).y;
    a.source!.etat.soldats[0].x += 30;
    await passer(0.5);
    expect(Math.hypot(moi(a).x - x, moi(a).y - y)).toBeLessThan(0.05);
    expect(Math.hypot(a.source!.etat.soldats[0].x - x, a.source!.etat.soldats[0].y - y)).toBeLessThan(0.05);
  });

  it('retard : le coup est jugé où le tireur voyait la cible, pas plus d’un quart de seconde en arrière', async () => {
    const sx = moi(a).x, sy = moi(a).y, yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2].find(c => libre(sx, sy, c))!;
    const devant = { x: sx + Math.cos(yaw) * 2, y: sy + Math.sin(yaw) * 2 }, cote = { x: devant.x - Math.sin(yaw) * 0.9, y: devant.y + Math.cos(yaw) * 0.9 };
    poser(a, sx, sy, yaw);
    const essai = async (apres: number): Promise<number> => {
      poser(b, devant.x, devant.y, yaw + Math.PI);
      await passer(1);
      const pv = moi(b).pv;
      poser(b, cote.x, cote.y, yaw + Math.PI);
      await passer(apres);
      a.cmd.pitch = -0.2; a.cmd.tir = true;
      await passer(1 / 60);
      a.cmd.tir = false;
      await passer(0.5);
      return pv - moi(b).pv;
    };
    expect(await essai(0)).toBeGreaterThan(0);
    // la cible partie depuis une demi-seconde : raté
    expect(await essai(0.5)).toBe(0);
  });

  it('tuer : les coups partent du serveur, comme le tireur a visé', async () => {
    const sx = moi(a).x, sy = moi(a).y;
    // face à face, sur le même sol dégagé : la cible à 1,5 m devant
    const yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2].find(c => libre(sx, sy, c))!;
    poser(a, sx, sy, yaw);
    poser(b, sx + Math.cos(yaw) * 2, sy + Math.sin(yaw) * 2, yaw + Math.PI);
    await passer(1);
    const balles = (moi(a).secondaire ?? moi(a).principale!).chargeur;
    a.vus.length = 0;
    for (let k = 0; k < 40 && moi(b).vivant; k++) { a.cmd.pitch = -0.2; a.cmd.tir = true; await passer(0.1); a.cmd.tir = false; await passer(0.3); }
    expect(moi(b).vivant).toBe(false);
    expect((moi(a).secondaire ?? moi(a).principale!).chargeur).toBeLessThan(balles);
    expect(moi(a).tues).toBe(1);
    await passer(0.5);
    expect(b.source!.etat.soldats[4].vivant).toBe(false);
    expect(b.vus).toContain('mort');
    expect(a.source!.etat.soldats[0].tues).toBe(1);
    // mes coups : montrés une fois chacun, pas redits par le serveur
    const tirs = a.vus.filter(e => e === 'tir').length;
    expect(tirs).toBe(balles - a.source!.etat.soldats[0].secondaire!.chargeur);
  });

  it('poser la charge', async () => {
    // la manche est gagnée : on attend la suivante, puis son action
    await passer(5.5 + 10.5);
    expect(partie().etat.phase).toBe('action');
    const attaque = moi(a).camp === 'attaque' ? a : b;
    for (let i = 0; i < SIEGES; i++) if (i !== 0 && i !== 4) partie().eliminer(i);
    const e = partie().etat;
    for (const q of e.soldats) q.porteCharge = false;
    moi(attaque).porteCharge = true;
    Object.assign(e.charge, { etat: 'portee', porteur: attaque.source!.moi });
    const site = SITES.A;
    poser(attaque, (site.x0 + site.x1) / 2, (site.y0 + site.y1) / 2, 0);
    await passer(0.5);
    attaque.cmd.utiliser = true;
    await passer(4);
    attaque.cmd.utiliser = false;
    expect(partie().etat.phase).toBe('posee');
    expect((attaque === a ? b : a).source!.etat.charge.etat).toBe('posee');
    expect(attaque.vus).toContain('poseFin');
  }, 30000);

  it('arrivé en cours de manche : il regarde, puis joue à la suivante ; partir rend la place au bot', async () => {
    const c = await entrer();
    expect(c.source!.attente).toBe(true);
    expect(c.source!.etat.soldats[c.source!.moi].vivant).toBe(false);
    expect(moi(c).bot).toBe(true);
    // la charge explose (40 s), la manche suivante commence
    await passer(48);
    expect(c.source!.attente).toBe(false);
    expect(moi(c).bot).toBe(false);
    expect(c.source!.etat.soldats[c.source!.moi].vivant).toBe(true);
    const i = c.source!.moi;
    partir(c);
    expect(partie().etat.soldats[i].bot).toBe(true);
  }, 30000);

  it('muet : la place est rendue au bout de dix secondes', async () => {
    const c = await entrer();
    const i = c.source!.moi;
    tels.splice(tels.indexOf(c), 1);
    await passer(11);
    expect(c.recu.some(m => m.e === 'sorti')).toBe(true);
    expect(partie().etat.soldats[i].bot).toBe(true);
    expect(c.source!.perdue).toBe(true);
  }, 30000);

  it('messages faux : ignorés, rien ne casse', async () => {
    const bon = ecrireEntree({ g: 1, x: 1, y: 2, z: 0, yaw: 0, pitch: 0, posture: 0, coups: [[0, 0, 5]], demandes: [{ achat: 'kit' }] }) as Record<string, unknown>;
    expect(lireEntree(bon)).not.toBeNull();
    for (const faux of [{ p: [NaN, 0, 0] }, { p: [0, 0] }, { p: [1e9, 0, 0] }, { r: ['0', 0] }, { f: 99 }, { g: -1 }, { h: Array(9).fill([0, 0, 0]) }, { h: [[0, 0, 0.5]] }, { o: [[0, 99]] }, { o: [[0, 0]] }, { o: [[9]] }, { o: 'x' }])
      expect(lireEntree({ ...bon, ...faux }), JSON.stringify(faux)).toBeNull();
    const ici = { x: moi(a).x, y: moi(a).y };
    for (const m of [{ a: 'c' }, { a: 'c', p: null }, { a: 'entre', p: 99 }, { a: '??' }, { a: 'c', ...bon, p: [null, null, null] }]) expect(() => dire(a, { t: 'as', ...m })).not.toThrow();
    expect({ x: moi(a).x, y: moi(a).y }).toEqual(ici);
    const e = { type: 'mort', tueur: null, victime: 3, cause: 'pistolet', tete: true } as const;
    expect(lireEvenement(ecrireEvenement(e))).toEqual(e);
    expect(lireEvenement([99])).toBeNull();
    expect(lireEvenement([4, 'x', 2])).toBeNull();
  });

  it('une trame fausse : la partie est perdue sans erreur, et la demande suivante repasse au JSON', async () => {
    const demandes: Record<string, unknown>[] = [];
    fil.envoi = o => demandes.push(o as Record<string, unknown>);
    rejoindre('facile', () => { /* sans réponse */ })();
    expect(demandes[0]).toMatchObject({ a: 'entre', b: 1 });
    const c = await entrer();
    fil.envoi = o => { demandes.push(o as Record<string, unknown>); dire(c, o); };
    c.trame!(Uint8Array.of(0x41, 0, 1, 2, 3));
    expect(c.source!.perdue).toBe(true);
    expect(demandes[demandes.length - 1]).toMatchObject({ a: 'sort' });
    tels.splice(tels.indexOf(c), 1);
    demandes.length = 0;
    rejoindre('facile', () => { /* sans réponse */ })();
    expect(demandes[0]).toMatchObject({ a: 'entre' });
    expect(demandes[0]).not.toHaveProperty('b');
  });

  it('salles bornées, puis plus rien quand tous sont partis', async () => {
    const tous = Array.from({ length: SALLES_MAX * SIEGES }, tel);
    for (const t of tous) serveur.message(t, { a: 'entre', p: 1 }, Date.now());
    await vi.advanceTimersByTimeAsync(100);
    expect(serveur.etat().salles).toBe(SALLES_MAX);
    // a et b occupent déjà deux places
    expect(tous.filter(t => t.recu.some(m => m.e === 'non' && m.why === 'complet')).length).toBe(2);
    for (const t of [...tous, ...tels]) serveur.quitte(t);
    tels.length = 0;
    expect(serveur.etat()).toMatchObject({ salles: 0, horloge: false });
    expect(vi.getTimerCount()).toBe(0);
  }, 30000);
});
