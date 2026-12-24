// T190 : cycle de vie d'une zone (client/src/zones/cycle.ts), sans rendu ni réseau. Chaque seuil est franchi par pas de 0,2 m.
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { PROTO, serveurSaitZones, ZONES_PROTO } from '@shared/proto';
import { approche, avancer, bordPlace, cycleNeuf, droits, REGLES, type Entree, type Ordre } from '../src/zones/cycle';

const Z = ZONES[0];
const e = (o: Partial<Entree>): Entree => ({ t: 0, x: 0, y: 0, vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente', chantierFini: false, lissesBaissees: true, ...o });
/** Joueur sur l'axe, à d m de la porte côté place. */
const a = (d: number, o: Partial<Entree> = {}) => e({ x: Z.x, y: Z.y - d, ...o });
/** Amène un cycle neuf à l'état « ouverte ». */
function ouverte() {
  const c = cycleNeuf();
  expect(avancer(c, Z, a(50))).toBe('charger'); expect(avancer(c, Z, a(50, { paquet: 'recu' }))).toBe('rien');
  expect(c.etat).toBe('chantier'); expect(avancer(c, Z, a(50, { paquet: 'recu', chantierFini: true }))).toBe('ouvrir');
  return c;
}

describe('règle d\'approche', () => {
  it('à l\'arrêt : charge à moins de 60 m de la porte, pas à 0,2 m de plus', () => {
    expect(approche(Z, a(REGLES.PRES - 0.2))).toBe(true); expect(approche(Z, a(REGLES.PRES + 0.2))).toBe(false);
  });
  it('en route : charge si la porte est à moins de 6 s, jusqu\'à 260 m ; pas en s\'éloignant ni en la longeant', () => {
    expect(approche(Z, a(200, { vy: 62 }))).toBe(true);           // la moto à fond depuis le sud de l'obélisque
    expect(approche(Z, a(200, { vy: 20 }))).toBe(false);          // 10 s
    expect(approche(Z, a(200, { vy: -62 }))).toBe(false); expect(approche(Z, a(200, { vx: 62 }))).toBe(false);
    expect(approche(Z, a(REGLES.PORTEE - 0.2, { vy: 62 }))).toBe(true); expect(approche(Z, a(REGLES.PORTEE + 0.2, { vy: 62 }))).toBe(false);
  });
  it('rien ne se charge au démarrage loin de la porte, ni sans le droit de charger, ni pendant un passage', () => {
    const c = cycleNeuf();
    for (let t = 0; t < 600; t++) expect(avancer(c, Z, a(150, { t }))).toBe('rien');
    expect(avancer(c, Z, a(10, { peutCharger: false }))).toBe('rien'); expect(avancer(c, Z, a(10, { doitFermer: true }))).toBe('rien');
    expect(c.etat).toBe('repos');
  });
});

describe('cycle', () => {
  it('repos → charge → chantier → ouverte, un ordre à chaque étape', () => { expect(ouverte().etat).toBe('ouverte'); });
  it('échec : la sortie reste fermée, nouvel essai après 30 s seulement, plus aucun après trois', () => {
    const c = cycleNeuf(); let t = 0;
    for (let k = 0; k < REGLES.ECHECS; k++) {
      expect(avancer(c, Z, a(50, { t }))).toBe('charger'); expect(avancer(c, Z, a(50, { t, paquet: 'echec' }))).toBe('abandonner'); expect(c.etat).toBe('echec');
      expect(avancer(c, Z, a(50, { t: t + REGLES.REESSAI - 0.1 }))).toBe('rien'); expect(c.etat).toBe('echec');
      t += REGLES.REESSAI; expect(avancer(c, Z, a(50, { t }))).toBe('rien'); expect(c.etat).toBe('repos');
    }
    for (let k = 0; k < 100; k++) expect(avancer(c, Z, a(5, { t: t + k }))).toBe('rien');
  });
  it('un passage pendant le chargement ou le chantier abandonne tout', () => {
    const c = cycleNeuf(); avancer(c, Z, a(50)); expect(avancer(c, Z, a(50, { doitFermer: true }))).toBe('abandonner'); expect(c.etat).toBe('repos');
    avancer(c, Z, a(50)); avancer(c, Z, a(50, { paquet: 'recu' })); expect(avancer(c, Z, a(50, { doitFermer: true, paquet: 'recu' }))).toBe('liberer'); expect(c.etat).toBe('repos');
  });
  it('ligne de veille : dedans à 30 m au-delà de la porte, dehors à 27,5 m ; aucun aller-retour de 0,2 m ne fait clignoter', () => {
    const c = ouverte(), ordres: Ordre[] = [];
    for (let p = 20; p <= 40; p += 0.2) ordres.push(avancer(c, Z, a(-p)));
    for (let k = 0; k < 50; k++) ordres.push(avancer(c, Z, a(-(REGLES.VEILLE + (k % 2 ? 0.2 : -0.2)))));
    expect(ordres.filter(o => o !== 'rien')).toEqual(['veille']); expect(c.etat).toBe('dedans');
    for (let p = 40; p >= 20; p -= 0.2) ordres.push(avancer(c, Z, a(-p)));
    for (let k = 0; k < 50; k++) ordres.push(avancer(c, Z, a(-(REGLES.VEILLE - REGLES.MARGE + (k % 2 ? 0.2 : -0.2)))));
    expect(ordres.filter(o => o !== 'rien')).toEqual(['veille', 'reveil']); expect(c.etat).toBe('ouverte');
  });
  it('fermeture : 20 s à plus de 230 m sans approche, pas à 0,2 m de moins ; lisses baissées, puis libérée', () => {
    const c = ouverte();
    for (let t = 0; t < 120; t += 0.5) expect(avancer(c, Z, a(REGLES.FERME_D - 0.2, { t }))).toBe('rien');
    let t = 200; expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + REGLES.FERME_S - 0.1 }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D - 0.2, { t: t + REGLES.FERME_S - 0.05 }))).toBe('rien');   // revenu en deçà : le compte repart
    t += 30; expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + REGLES.FERME_S }))).toBe('baisser'); expect(c.etat).toBe('fermeture');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + 21, lissesBaissees: false }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + 22, lissesBaissees: true }))).toBe('liberer'); expect(c.etat).toBe('repos');
  });
  it('en fermeture, le joueur qui revient vers la porte la fait relever ; foncer vers elle de loin ne la ferme jamais', () => {
    const c = ouverte(); avancer(c, Z, a(240, { t: 0 })); expect(avancer(c, Z, a(240, { t: 20 }))).toBe('baisser');
    expect(avancer(c, Z, a(240, { t: 20.2, vy: 62, lissesBaissees: false }))).toBe('relever'); expect(c.etat).toBe('ouverte');
    for (let t = 21; t < 80; t++) expect(avancer(c, Z, a(240, { t, vy: 62 }))).toBe('rien');
  });
  it('jamais fermée avec mon joueur dans la zone, même pendant un passage ; sur la place, un passage la ferme tout de suite', () => {
    const c = ouverte();
    for (let t = 0; t < 100; t++) expect(avancer(c, Z, a(-10, { t, doitFermer: true }))).toBe('rien');
    expect(c.etat).toBe('ouverte');
    expect(avancer(c, Z, a(40, { t: 100, doitFermer: true }))).toBe('baisser');
    expect(avancer(c, Z, a(40, { t: 101, doitFermer: true, vy: 5 }))).toBe('liberer');
  });
});

// Le serveur en ligne n'est redéployé qu'à la main : la page publiée est plus récente que lui pendant un temps inconnu.
describe('page et serveur d\'âges différents (T190)', () => {
  const libre = { ailleurs: false, banc: false, attente: '' };
  /** Ce que fait une page neuve à la porte selon le `welcome` reçu : cycle joué 10 s à 10 m de la porte. */
  function aLaPorte(enLigne: boolean, welcome: { z?: unknown }): string[] {
    const c = cycleNeuf(), d = droits({ enLigne, serveurZones: serveurSaitZones(welcome), ...libre }), vus: string[] = [];
    for (let k = 0; k < 600; k++) { const o = avancer(c, Z, a(10, { t: k / 60, peutCharger: d.peutCharger, doitFermer: d.doitFermer, paquet: 'recu', chantierFini: true })); if (o !== 'rien') vus.push(o); }
    return vus;
  }
  it('le numéro de protocole ne bouge pas : la page neuve est acceptée par le serveur déjà en ligne, l\'ancienne page par le neuf', () => {
    // le serveur en ligne répond 1 ; l'augmenter refuse toute connexion jusqu'au redéploiement à la main : à décider avec le propriétaire
    expect(PROTO).toBe(1);
  });
  it('hors ligne : les zones s\'ouvrent (rien ne dépend du serveur)', () => { expect(aLaPorte(false, {})).toEqual(['charger', 'ouvrir']); });
  it('page neuve, serveur d\'avant (welcome sans `z`) : connexion gardée, aucune charge, porte fermée, et le rapport dit pourquoi', () => {
    const ancien: Record<string, unknown> = { t: 'welcome', v: 1, id: 3, room: 1, jeton: 'x' };
    expect(serveurSaitZones(ancien)).toBe(false); expect(aLaPorte(true, ancien)).toEqual([]);
    expect(droits({ enLigne: true, serveurZones: false, ...libre })).toEqual({ peutCharger: false, doitFermer: true, raison: 'serveur sans zones' });
  });
  it('page neuve, serveur neuf (welcome avec `z`) : les zones s\'ouvrent comme hors ligne', () => {
    const neuf = { t: 'welcome', v: 1, id: 3, room: 1, jeton: 'x', z: ZONES_PROTO };
    expect(serveurSaitZones(neuf)).toBe(true); expect(aLaPorte(true, neuf)).toEqual(['charger', 'ouvrir']);
    expect(serveurSaitZones({ z: '1' })).toBe(false); expect(serveurSaitZones({ z: 0 })).toBe(false);
  });
  it('zone ouverte hors ligne, puis connexion à un serveur d\'avant : fermée si le joueur est sur la place, jamais sous ses pieds', () => {
    const d = droits({ enLigne: true, serveurZones: false, ...libre });
    let c = ouverte(); expect(avancer(c, Z, a(40, { t: 1, ...d }))).toBe('baisser'); expect(avancer(c, Z, a(40, { t: 2, ...d }))).toBe('liberer');
    c = ouverte(); for (let t = 0; t < 50; t++) expect(avancer(c, Z, a(-20, { t, ...d }))).toBe('rien');
  });
  it('le bord de la place derrière la porte vient du catalogue (1,7 m rue Royale ; une sortie à l\'est ou à l\'ouest se mesure en x)', () => {
    expect(bordPlace(Z)).toBeCloseTo(1.7, 6); expect(bordPlace({ ...Z, x: 106.1, y: 3, nx: 1, ny: 0 })).toBeCloseTo(0.4, 6); expect(bordPlace({ ...Z, x: -105, y: 0, nx: -1, ny: 0 })).toBeCloseTo(1.5, 6);
  });
});
