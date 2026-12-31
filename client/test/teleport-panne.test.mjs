// T753 : la raison d'un échec de téléportation, et la charge à la finesse minimale (moteur des zones réel, sans rendu).
import { describe, expect, it } from 'vitest';
import { aRecharger, messagePanne, panneZone, selonVersion } from '../src/jeu/teleport-panne';

const z = (etat, raison = '') => ({ nom: 'clichy', etat, raison });
describe('la raison dite', () => {
  it.each([
    ['paquet retiré par une publication', z('echec', 'paquet absent (404)'), false, 'absent', /introuvable.*recharge le jeu/],
    ['serveur du jeu en panne', z('echec', 'paquet absent (503)'), false, 'refus', /serveur répond une erreur/],
    ['accès refusé', z('echec', 'paquet absent (403)'), false, 'refus', /serveur répond une erreur/],
    ['pas un octet au bout de 15 s', { ...z('charge'), recu: 0 }, false, 'reseau', /réseau ne répond pas/],
    ['abandonné en route', z('repos', 'abandonné'), false, 'interrompu', /interrompu, réessaie/],
    ['redemandé mais pas reparti', z('repos'), false, 'interrompu', /interrompu, réessaie/],
    ['téléphone hors ligne (Chrome)', z('echec', 'Failed to fetch'), true, 'horsligne', /pas de connexion/],
    ['transfert coupé (Safari)', z('echec', 'Load failed'), false, 'reseau', /réseau ne répond pas/],
    ['encore en route au bout de 15 s', z('charge'), false, 'lent', /trop faible/],
    ['plus rien reçu', z('echec', 'rien reçu ni décodé depuis 20 s, essai de 21 s'), false, 'lent', /trop faible/],
    ['reçu mais pas monté à temps', z('chantier'), false, 'appareil', /trop de temps/],
    ['page ouverte en fichier', z('echec', 'pas de paquet ici'), false, 'page', /pas disponibles/],
    ['autre chose : la raison technique', z('echec', 'matériau inconnu : x'), false, 'autre', /erreur \(matériau inconnu : x\)/],
  ])('%s', (_, etat, horsLigne, quoi, texte) => {
    const p = panneZone(etat, horsLigne); expect(p.quoi).toBe(quoi); expect(messagePanne(p)).toMatch(texte);
  });
  it('courte, et le retour au départ se dit', () => {
    const p = { quoi: 'autre', technique: 'x'.repeat(300) };
    expect(messagePanne(p).length).toBeLessThan(90); expect(messagePanne({ ...p, auDepart: true })).toMatch(/Retour au départ\.$/);
  });
  it('la carte de rechargement : seulement quand recharger est le remède', () => {
    expect(['absent', 'ancienne', 'refus', 'reseau', 'lent', 'interrompu'].filter(quoi => aRecharger({ quoi, technique: '' }))).toEqual(['absent', 'ancienne']);
  });
  it('404 : recharger n\'est proposé que si la version publiée peut y remédier', () => {
    const p = { quoi: 'absent', technique: '' }, meme = selonVersion(p, 'abc1234', 'abc1234');
    expect([meme.quoi, aRecharger(meme)]).toEqual(['manquant', false]);
    expect(messagePanne(meme)).toMatch(/réessaie plus tard/); expect(messagePanne(meme)).not.toMatch(/recharge/);
    expect(selonVersion(p, 'abc1234', 'def5678').quoi).toBe('ancienne');
    for (const [a, b] of [['', 'abc1234'], ['<html>', 'abc1234'], ['abc1234', '?']]) expect(selonVersion(p, a, b).quoi).toBe('absent');
    expect(selonVersion({ quoi: 'refus', technique: '' }, 'abc1234', 'def5678').quoi).toBe('refus');
  });
  it('paquet en main et pas décodé à temps : le téléphone, pas le réseau', () => {
    for (const e of [z('charge'), z('echec', 'rien reçu ni décodé depuis 20 s, essai de 21 s')]) expect(panneZone({ ...e, recu: 0, enMain: true }, true).quoi).toBe('appareil');
    expect(panneZone({ ...z('echec', 'paquet de zone : en-tête'), enMain: true }, false).quoi).toBe('autre');
  });
  it('les coupures de Safari et de Firefox sont du réseau', () => {
    for (const r of ['The network connection was lost.', 'Error in input stream']) expect(panneZone(z('echec', r), false).quoi).toBe('reseau');
  });
});
