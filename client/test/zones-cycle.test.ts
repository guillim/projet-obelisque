// T190 : cycle de vie d'une zone (client/src/zones/cycle.ts), sans rendu ni réseau. Chaque seuil est franchi par pas de 0,2 m.
import { describe, expect, it } from 'vitest';
import { VUE_M, ZONES } from '@shared/zones';
import { PROTO, serveurSaitZones, ZONES_PROTO } from '@shared/proto';
import { approche, avancer, bordPlace, cycleNeuf, droits, REGLES, retenue, type Entree, type Ordre } from '../src/zones/cycle';

const Z = ZONES[0];
const e = (o: Partial<Entree>): Entree => ({ t: 0, x: 0, y: 0, vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false, ...o });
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
    // T499 : à ciel ouvert, dès LARGE m, sous la distance où elle se ferme
    expect(approche(Z, a(REGLES.LARGE - 0.2, { large: true }))).toBe(true); expect(approche(Z, a(REGLES.LARGE + 0.2, { large: true }))).toBe(false); expect(REGLES.LARGE).toBeLessThan(REGLES.FERME_D - 5);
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

describe('T196 : zone voulue mais retenue par une garde', () => {
  it('signe à la porte dès que la règle d\'approche joue sans droit de charger (±0,2 m), rien n\'est demandé ; pas pendant un passage, ni après trois échecs, ni une fois le droit revenu', () => {
    const c = cycleNeuf(), garde = { peutCharger: false };
    expect(retenue(c, Z, a(REGLES.PRES - 0.2, garde))).toBe(true); expect(retenue(c, Z, a(REGLES.PRES + 0.2, garde))).toBe(false);
    for (let t = 0; t < 100; t++) expect(avancer(c, Z, a(10, { t, ...garde }))).toBe('rien');
    expect(c.etat).toBe('repos');
    expect(retenue(c, Z, a(10, { ...garde, doitFermer: true }))).toBe(false); expect(retenue(c, Z, a(10))).toBe(false);
    expect(avancer(c, Z, a(10))).toBe('charger'); expect(retenue(c, Z, a(10, garde))).toBe(false);
    const k = cycleNeuf(); k.echecs = REGLES.ECHECS; expect(retenue(k, Z, a(10, garde))).toBe(false);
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
  it('T735 : une zone que la course attend est redemandée 4 s après chaque échec, autant de fois qu\'il faut', () => {
    const c = cycleNeuf(), g = { insiste: true, retour: true, vise: true }; let t = 0;
    for (let k = 0; k < REGLES.ECHECS * 3; k++) {
      expect(avancer(c, Z, a(900, { t, ...g })), `essai ${k}`).toBe('charger'); avancer(c, Z, a(900, { t, ...g, paquet: 'echec' })); expect(c.etat).toBe('echec');
      avancer(c, Z, a(900, { t: t + REGLES.INSISTE - 0.1, ...g })); expect(c.etat).toBe('echec');
      t += REGLES.INSISTE; avancer(c, Z, a(900, { t, ...g })); expect(c.etat).toBe('repos');
    }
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
  it('fermeture : 20 s à plus de 230 m sans approche, pas à 0,2 m de moins ; libérée dans le pas, sans attendre les lisses', () => {
    const c = ouverte();
    for (let t = 0; t < 120; t += 0.5) expect(avancer(c, Z, a(REGLES.FERME_D - 0.2, { t }))).toBe('rien');
    let t = 200; expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + REGLES.FERME_S - 0.1 }))).toBe('rien');
    // revenu en deçà : le compte repart
    expect(avancer(c, Z, a(REGLES.FERME_D - 0.2, { t: t + REGLES.FERME_S - 0.05 }))).toBe('rien');
    t += 30; expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t }))).toBe('rien');
    expect(avancer(c, Z, a(REGLES.FERME_D + 0.2, { t: t + REGLES.FERME_S }))).toBe('liberer'); expect(c.etat).toBe('repos');
  });
  it('T195 : rien ne ferme la zone tant que quelque chose de mobile y est ; vidée, le compte de 20 s repart de zéro (témoin : sans rien, elle ferme)', () => {
    const c = ouverte(), loin = (t: number, occupee: boolean) => avancer(c, Z, a(REGLES.FERME_D + 0.2, { t, occupee }));
    for (let t = 0; t < 600; t++) expect(loin(t, true)).toBe('rien');
    expect(c.etat).toBe('ouverte');
    expect(loin(600, false)).toBe('rien'); expect(loin(600 + REGLES.FERME_S - 0.1, false)).toBe('rien');
    // un promeneur y entre juste avant l'échéance : le compte est perdu
    expect(loin(600 + REGLES.FERME_S - 0.05, true)).toBe('rien'); expect(loin(600 + REGLES.FERME_S, false)).toBe('rien');
    expect(loin(600 + 2 * REGLES.FERME_S - 0.1, false)).toBe('rien'); expect(loin(600 + 2 * REGLES.FERME_S, false)).toBe('liberer');
    const temoin = ouverte(); avancer(temoin, Z, a(240, { t: 0 })); expect(avancer(temoin, Z, a(240, { t: REGLES.FERME_S }))).toBe('liberer');
  });
  it('foncer vers la porte de loin ne la ferme jamais', () => {
    const c = ouverte();
    for (let t = 0; t < 80; t++) expect(avancer(c, Z, a(240, { t, vy: 62 }))).toBe('rien');
    expect(c.etat).toBe('ouverte');
  });
  it('jamais fermée avec mon joueur dans la zone, même pendant un passage ; sur la place, un passage la libère dans le pas, occupée ou non, et rien ne la rouvre tant qu\'il dure', () => {
    const c = ouverte();
    for (let t = 0; t < 100; t++) expect(avancer(c, Z, a(-10, { t, doitFermer: true }))).toBe('rien');
    expect(c.etat).toBe('ouverte');
    expect(avancer(c, Z, a(40, { t: 100, doitFermer: true, occupee: true }))).toBe('liberer'); expect(c.etat).toBe('repos');
    // sous une lisse qu'une voiture automatique tient levée, en courant vers la porte : toujours rien (avant T195, la zone se rouvrait)
    for (let t = 101; t < 160; t++) expect(avancer(c, Z, a(0.5, { t, doitFermer: true, vy: 5 }))).toBe('rien');
    expect(c.etat).toBe('repos');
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
    let c = ouverte(); expect(avancer(c, Z, a(40, { t: 1, ...d }))).toBe('liberer');
    c = ouverte(); for (let t = 0; t < 50; t++) expect(avancer(c, Z, a(-20, { t, ...d }))).toBe('rien');
  });
  it('le bord de la place derrière la porte vient du catalogue (1,7 m rue Royale ; une sortie à l\'est ou à l\'ouest se mesure en x)', () => {
    expect(bordPlace(Z)).toBeCloseTo(1.7, 6); expect(bordPlace({ ...Z, x: 106.1, y: 3, nx: 1, ny: 0 })).toBeCloseTo(0.4, 6); expect(bordPlace({ ...Z, x: -105, y: 0, nx: -1, ny: 0 })).toBeCloseTo(1.5, 6);
  });

  it('T288 : une zone vide se ferme à 150 m pour les deux zones, sans battre : rouverte à 60 m seulement, et un tour de place en voiture la garde', () => {
    expect(REGLES.FERME_D).toBe(VUE_M); expect(REGLES.FERME_D - REGLES.PRES).toBeGreaterThanOrEqual(90);
    const DT = 1 / 60, base = { vx: 0, vy: 0, peutCharger: true, doitFermer: false, paquet: 'attente' as const, chantierFini: false, occupee: false, ceder: false };
    for (const z of ZONES) {
      // immobile du côté d'où l'on vient (la place, ou la zone parente), à d mètres de la porte. T383 : une zone en chaîne n'a pas sa porte
      // au bord de la place ; c'est le moteur (`situer`, zones.ts) qui dit au cycle que mon joueur n'y est pas
      const lien = z.parent ? { ici: false } : {};
      const a = (d: number) => ({ x: z.x - z.nx * d, y: z.y - z.ny * d });
      const tenir = (c: ReturnType<typeof cycleNeuf>, d: number, s: number, t0: number) => { let o = 'rien'; for (let t = t0; t < t0 + s && o === 'rien'; t += DT) o = avancer(c, z, { ...base, ...lien, ...a(d), t }); return o; };
      const c = cycleNeuf(); c.etat = 'ouverte';
      // 0,2 m en deçà : jamais ; 0,2 m au-delà : pas avant FERME_S, puis libérée
      expect(tenir(c, REGLES.FERME_D - 0.2, 120, 0)).toBe('rien'); expect(c.etat).toBe('ouverte');
      expect(tenir(c, REGLES.FERME_D + 0.2, REGLES.FERME_S - 0.5, 200)).toBe('rien');
      expect(tenir(c, REGLES.FERME_D + 0.2, 1, 200 + REGLES.FERME_S - 0.5)).toBe('liberer'); expect(c.etat).toBe('repos');
      // fermée : rien ne la rouvre entre 150 et 60 m (témoin : à 59,8 m elle charge)
      for (const d of [REGLES.FERME_D + 0.2, REGLES.FERME_D - 0.2, 100, REGLES.PRES + 0.2]) expect(tenir(c, d, 5, 300)).toBe('rien');
      expect(tenir(c, REGLES.PRES - 0.2, 1, 400)).toBe('charger');
      // on ne tourne autour de la place que devant les portes de la place
      if (z.parent) continue;
      // trois tours de place (rayon 75 m autour de l'obélisque, la zone rouvre dès qu'elle charge) : [fermetures, réouvertures].
      // Aucune boucle en voiture : le jardin (porte à 31 m du cercle) reste ouvert, la rue (à 95 m) ferme une fois et ne rouvre pas.
      // À pied le jardin ferme et rouvre une fois par tour de 314 s : voulu.
      const tours = (v: number) => { const k = cycleNeuf(); k.etat = 'ouverte'; let f = 0, r = 0; for (let t = 0; t < 3 * 2 * Math.PI * 75 / v; t += DT) { const w = v * t / 75, o = avancer(k, z, { ...base, x: 75 * Math.cos(w), y: 75 * Math.sin(w), vx: -v * Math.sin(w), vy: v * Math.cos(w), t }); if (o === 'liberer') f++; if (o === 'charger') { r++; k.etat = 'ouverte'; } } return [f, r]; };
      // en voiture : jamais rouverte après une fermeture, une fermeture au plus ; le jardin, lui, n'est pas fermé du tout
      for (const v of [12, 30]) { const [fe, ro] = tours(v); expect(ro, `${z.nom} à ${v} m/s`).toBe(0); expect(fe).toBeLessThanOrEqual(1); if (z.nom === 'tuileries') expect(fe).toBe(0); }
      // témoin, à pied : le jardin et les Champs (T490, en face : le tour part du côté du jardin, d'où une fermeture de plus) ferment et
      // rouvrent à chaque tour, la rue ferme une fois
      expect(tours(1.5)).toEqual(z.nom === 'tuileries' ? [3, 3] : z.nom === 'champs' ? [4, 3] : [1, 0]);
    }
  });
});
