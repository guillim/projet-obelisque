// T1432 : règles de l'Assaut des Invalides (argent, dégâts, phases, charge, mi-temps), reprise d'un état et niveaux des bots.
import { describe, expect, it } from 'vitest';
import { ARGENT, ARMES_SOL_MAX, DUREES } from '../../shared/assaut/armes';
import { DEPARTS, POSES } from '../../shared/assaut/carte';
import { creerMonde } from '../../shared/assaut/collision';
import { ecrireEtat, lireEtat } from '../../shared/assaut/enligne';
import { Partie } from '../../shared/assaut/partie';
import { type Corps, ecrivainAssaut, lecteurAssaut, trameAssaut } from '../../shared/assaut/trame';
import { atan2 } from '../../shared/maths';
import { type Boite, type Commande, type Evenement, type OptionsPartie, type Soldat, commandeVide } from '../../shared/assaut/types';

const TOUS = [0, 1, 2, 3, 4, 5, 6, 7];
const nouvelle = (o: Partial<OptionsPartie> = {}, boites?: Boite[]) =>
  new Partie({ graine: 5, niveau: 'normal', parEquipe: 4, humains: TOUS, ...o }, boites ? creerMonde(boites) : undefined);
const cmd = (p: Partie, id: number, q: Partial<Commande> = {}): Commande => ({ ...commandeVide(), yaw: p.etat.soldats[id].yaw, pitch: p.etat.soldats[id].pitch, ...q });
// Avance `s` secondes avec les mêmes commandes ; rend les événements.
function passer(p: Partie, s: number, qui: Record<number, Partial<Commande>> = {}): Evenement[] {
  const vus: Evenement[] = [];
  for (let i = 0; i < Math.round(s * 60); i++) {
    p.pas(new Map(Object.entries(qui).map(([id, q]) => [+id, cmd(p, +id, q)])));
    vus.push(...p.evenements);
  }
  return vus;
}
const placer = (s: Soldat, x: number, y: number, z = 0) => { s.x = x; s.y = y; s.z = z; s.vx = s.vy = s.vz = 0; };
const deCamp = (p: Partie, camp: 'attaque' | 'defense') => p.etat.soldats.filter(s => s.camp === camp);
const porteur = (p: Partie) => p.etat.soldats[p.etat.charge.porteur!];
// Écarte tout le monde loin du site A, chacun à son départ.
const auDepart = (p: Partie) => { for (const c of ['attaque', 'defense'] as const) deCamp(p, c).forEach((s, i) => placer(s, DEPARTS[c][i].x, DEPARTS[c][i].y)); };

function poser(p: Partie) {
  passer(p, DUREES.achat + 0.1);
  const s = porteur(p);
  placer(s, POSES.A.x, POSES.A.y);
  passer(p, DUREES.pose + 0.1, { [s.id]: { utiliser: true } });
  return s;
}

describe('argent et achats', () => {
  it('800 au départ ; on achète dans sa zone, pendant la phase, avec l\'argent et pour son camp', () => {
    const p = nouvelle(), a = deCamp(p, 'attaque')[0], d = deCamp(p, 'defense')[0];
    expect(a.argent).toBe(ARGENT.depart);
    expect(p.achatPossible(a.id, 'kit')).toBe(false);
    expect(p.achatPossible(d.id, 'kit')).toBe(true);
    expect(p.achatPossible(a.id, 'assaut')).toBe(false);
    a.argent = 3000;
    expect(p.achatPossible(a.id, 'carabine')).toBe(false);
    passer(p, 0.05, { [a.id]: { achat: 'assaut' } });
    expect([a.argent, a.principale?.id, a.enMain]).toEqual([300, 'assaut', 'assaut']);
    const x = a.x;
    a.argent = 5000; a.x = 0; a.y = 0;
    expect(p.achatPossible(a.id, 'armure')).toBe(false);
    a.x = x; a.y = DEPARTS.attaque[0].y;
    expect(p.achatPossible(a.id, 'armure')).toBe(true);
    passer(p, DUREES.achat);
    expect(p.achatPossible(a.id, 'armure')).toBe(false);
  });

  it('victoire 3250, défaites 1400 puis 1900 ; le temps écoulé donne la manche à la défense', () => {
    const p = nouvelle(), a = deCamp(p, 'attaque')[0].id, d = deCamp(p, 'defense')[0].id;
    const vus = passer(p, DUREES.achat + DUREES.manche + 0.1);
    expect(vus.find(e => e.type === 'finManche')).toMatchObject({ camp: 'defense', raison: 'temps' });
    expect(p.etat.soldats[d].argent).toBe(800 + 3250);
    expect(p.etat.soldats[a].argent).toBe(800 + 1400);
    passer(p, DUREES.finManche + DUREES.achat + DUREES.manche + 0.2);
    expect(p.etat.soldats[a].argent).toBe(800 + 1400 + 1900);
  });
});

describe('armes au sol', () => {
  it('acheter et jeter en boucle : jamais plus de ARMES_SOL_MAX, la plus ancienne part, la charge reste, lisible en JSON comme en binaire', () => {
    const p = nouvelle(), s = deCamp(p, 'attaque')[0];
    const charge = structuredClone(p.etat.charge);
    const vues = new Set<number>();
    let pic = 0;
    for (let k = 0; k < 400; k++) {
      s.argent = ARGENT.max;
      passer(p, 1 / 60, { [s.id]: { achat: k % 4 < 2 ? 'assaut' : 'pompe', lacher: k % 2 === 1 } });
      for (const a of p.etat.armesSol) vues.add(a.num);
      pic = Math.max(pic, p.etat.armesSol.length);
    }
    expect(p.etat.phase).toBe('achat');
    expect(vues.size).toBeGreaterThan(ARMES_SOL_MAX);
    expect(pic).toBe(ARMES_SOL_MAX);
    // restent les dernières posées, dans l'ordre
    expect(p.etat.armesSol.map(a => a.num)).toEqual([...vues].sort((a, b) => a - b).slice(-ARMES_SOL_MAX));
    expect(p.etat.charge).toEqual(charge);

    const o = ecrireEtat(p.etat), c = { n: p.etat.pas, m: o.m, p: o.p, c: o.c, f: o.f.map((l, i) => [i, ...l]), g: o.g, u: o.u, a: o.a } as unknown as Corps;
    const ecrit = ecrivainAssaut();
    ecrit.suite(c);
    const binaire = lecteurAssaut()(trameAssaut(true, 0, false, 0, ecrit.entier()));
    expect(binaire?.a).toEqual(o.a);
    for (const msg of [JSON.parse(JSON.stringify(c)), binaire]) {
      const etat = structuredClone(p.etat);
      etat.armesSol.length = 0;
      expect(lireEtat(msg, etat)).toBe(true);
      expect(etat.armesSol.map(a => a.num)).toEqual(p.etat.armesSol.map(a => a.num));
    }
  });
});

describe('tirs et dégâts', () => {
  // Deux soldats face à face à 10 m, dans un monde vide ou avec `boites`.
  function duel(boites: Boite[], vise: number, gilet = 0, casque = false) {
    const p = nouvelle({}, boites), a = deCamp(p, 'attaque')[0], c = deCamp(p, 'defense')[0];
    passer(p, DUREES.achat + 0.6);
    for (const s of p.etat.soldats) if (s !== a && s !== c) placer(s, 25, -50 + s.id);
    placer(a, 0, 0); placer(c, 10, 0);
    c.armure = gilet; c.casque = casque;
    passer(p, 1 / 60, { [a.id]: { yaw: 0, pitch: atan2(vise - 1.65, 10), tir: true } });
    return 100 - c.pv;
  }
  it('tête ×4, ventre ×1,25, jambes ×0,75 ; gilet et casque amortissent, pas aux jambes', () => {
    const torse = duel([], 1.3), tete = duel([], 1.68), ventre = duel([], 0.95), jambes = duel([], 0.5);
    expect(torse).toBe(25);
    expect(tete).toBeGreaterThanOrEqual(99);
    expect(ventre).toBe(31);
    expect(jambes).toBe(19);
    expect(duel([], 1.3, 100)).toBe(13);
    expect(duel([], 1.68, 100, true)).toBeLessThan(60);
    expect(duel([], 0.5, 100)).toBe(jambes);
  });
  it('une boîte mince laisse passer à moitié, un mur arrête', () => {
    const boite = (fine: boolean): Boite => ({ x0: 5, y0: -1, z0: 0, x1: 5.2, y1: 1, z1: 3, matiere: 'bois', genre: 'palissade', fine });
    expect(duel([boite(true)], 1.3)).toBe(14);
    expect(duel([boite(false)], 1.3)).toBe(0);
  });
  it('la fumée n\'arrête pas les balles, le recul monte la visée et retombe', () => {
    const p = nouvelle({}, []), a = deCamp(p, 'attaque')[0], c = deCamp(p, 'defense')[0];
    a.argent = 9000;
    passer(p, 0.05, { [a.id]: { achat: 'assaut' } });
    passer(p, DUREES.achat + 0.6);
    for (const s of p.etat.soldats) if (s !== a && s !== c) placer(s, 25, -50 + s.id);
    placer(a, 0, 0); placer(c, 6, 0);
    p.etat.fumees.push({ num: 99, x: 3, y: 0, z: 1.2, rayon: 3.6, restant: 10 });
    passer(p, 1 / 60, { [a.id]: { yaw: 0, pitch: -0.05, tir: true } });
    expect(c.pv).toBeLessThan(100);
    passer(p, 0.6, { [a.id]: { yaw: 0, tir: true } });
    expect(a.reculPitch).toBeGreaterThan(0.05);
    passer(p, 1, { [a.id]: { yaw: 0 } });
    expect(a.reculPitch).toBe(0);
  });
  it('la grenade blesse à découvert, pas derrière un mur, jamais un coéquipier', () => {
    const essai = (mur: boolean) => {
      const p = nouvelle({}, mur ? [{ x0: 11, y0: -3, z0: 0, x1: 11.4, y1: 3, z1: 4, matiere: 'pierre', genre: 'mur' }] : []);
      passer(p, DUREES.achat + 0.1);
      const [a, ami] = deCamp(p, 'attaque'), c = deCamp(p, 'defense')[0];
      for (const s of p.etat.soldats) if (s !== a && s !== c && s !== ami) placer(s, 25, -50 + s.id);
      placer(a, -20, 0); placer(c, 13, 0); placer(ami, 9, 1);
      p.etat.grenades.push({ num: 1, genre: 'explosive', lanceur: a.id, x: 10, y: 0, z: 0.1, vx: 0, vy: 0, vz: 0, meche: 0.05 });
      passer(p, 0.2);
      return [c.pv, ami.pv];
    };
    expect(essai(false)[0]).toBeLessThan(70);
    expect(essai(true)[0]).toBe(100);
    expect(essai(false)[1]).toBe(100);
  });
});

describe('charge, manches, mi-temps', () => {
  it('pose de 3,2 s interrompue si l\'on lâche ; explosion après 40 s, mortelle près, sans effet loin', () => {
    const p = nouvelle();
    passer(p, DUREES.achat + 0.1);
    const s = porteur(p);
    placer(s, POSES.A.x, POSES.A.y);
    passer(p, 2, { [s.id]: { utiliser: true } });
    passer(p, 0.1);
    expect([p.etat.phase, p.etat.charge.progression]).toEqual(['action', 0]);
    passer(p, DUREES.pose - 0.1, { [s.id]: { utiliser: true } });
    expect(p.etat.phase).toBe('action');
    passer(p, 0.2, { [s.id]: { utiliser: true } });
    expect([p.etat.phase, p.etat.charge.site]).toEqual(['posee', 'A']);
    auDepart(p);
    const pres = deCamp(p, 'defense')[0];
    placer(pres, POSES.A.x + 2, POSES.A.y);
    const vus = passer(p, DUREES.charge + 0.1);
    expect(vus.find(e => e.type === 'finManche')).toMatchObject({ camp: 'attaque', raison: 'explosion' });
    expect(pres.vivant).toBe(false);
    expect(deCamp(p, 'defense')[1].pv).toBe(100);
  });

  it('désamorçage en 10 s, 5 s avec le kit', () => {
    for (const kit of [false, true]) {
      const p = nouvelle();
      poser(p);
      auDepart(p);
      const d = deCamp(p, 'defense')[0];
      d.kit = kit;
      placer(d, p.etat.charge.x + 1, p.etat.charge.y);
      const duree = kit ? DUREES.desamorcageKit : DUREES.desamorcage;
      passer(p, duree - 0.1, { [d.id]: { utiliser: true } });
      expect(p.etat.phase).toBe('posee');
      const vus = passer(p, 0.2, { [d.id]: { utiliser: true } });
      expect(vus.find(e => e.type === 'finManche')).toMatchObject({ camp: 'defense', raison: 'desamorcage' });
    }
  });

  it('la charge et l\'arme tombent avec leur porteur, un autre les ramasse', () => {
    const p = nouvelle();
    passer(p, DUREES.achat + 0.1);
    const s = porteur(p), autre = deCamp(p, 'attaque').find(v => v !== s)!;
    placer(s, POSES.A.x, POSES.A.y);
    p.eliminer(s.id);
    expect(p.etat.charge.etat).toBe('tombee');
    expect(p.etat.armesSol.map(a => a.arme.id)).toEqual(['pistolet']);
    autre.secondaire = null; autre.enMain = 'couteau';
    placer(autre, p.etat.charge.x, p.etat.charge.y);
    passer(p, 0.1);
    expect([p.etat.charge.porteur, autre.porteCharge]).toEqual([autre.id, true]);
    // L'arme lâchée est à 0,9 m devant le mort (à ses pieds si la place est prise).
    const arme = p.etat.armesSol[0];
    if (arme) {
      placer(autre, arme.x, arme.y);
      passer(p, 0.1);
    }
    expect([autre.secondaire, p.etat.armesSol.length]).toEqual([expect.objectContaining({ id: 'pistolet' }), 0]);
  });

  it('mi-temps : les camps changent, argent et armes remis ; la partie finit', () => {
    const p = nouvelle({ manches: 2, miTemps: 1 });
    const avant = p.etat.soldats[0].camp, tour = DUREES.achat + DUREES.manche + DUREES.finManche + 0.2;
    const vus = passer(p, tour);
    expect(vus.some(e => e.type === 'miTemps')).toBe(true);
    expect(p.etat.soldats[0].camp).not.toBe(avant);
    expect(p.etat.soldats.map(s => s.argent)).toEqual(new Array(8).fill(800));
    passer(p, tour);
    expect([p.etat.phase, p.etat.vainqueur, p.etat.score]).toEqual(['finPartie', 'nul', [1, 1]]);
  });
});

describe('reprise, relais et niveaux', () => {
  const rien = new Map<number, Commande>();
  const tourner = (p: Partie, n: number) => { for (let i = 0; i < n; i++) p.pas(rien); return p.exporter(); };
  it('même graine, même état ; une partie importée continue à l\'identique', () => {
    const a = nouvelle({ humains: [] }), b = nouvelle({ humains: [] });
    expect(tourner(a, 3000)).toBe(tourner(b, 3000));
    expect(tourner(nouvelle({ humains: [], graine: 6 }), 3000)).not.toBe(a.exporter());
    const c = nouvelle({ humains: [], graine: 1 });
    c.importer(a.exporter());
    expect(tourner(c, 1800)).toBe(tourner(a, 1800));
  });

  it('un humain prend la place d\'un bot et la rend ; sa position imposée ne le rend pas intouchable', () => {
    const p = nouvelle({ humains: [] });
    tourner(p, DUREES.achat * 60 + 60);
    p.prendre(0);
    const s = p.etat.soldats[0];
    s.vx = s.vy = 0;
    const ou = [s.x, s.y];
    p.pas(rien);
    expect([s.bot, s.x, s.y]).toEqual([false, ...ou]);
    p.imposer(0, { x: ou[0] + 0.1, y: ou[1], z: 0 }, 1, 0, true);
    p.pas(rien);
    expect([s.x, s.hauteur, s.yaw]).toEqual([ou[0] + 0.1, 1.3, 1]);
    p.eliminer(0);
    expect(s.vivant).toBe(false);
    p.rendre(0);
    tourner(p, 60);
    expect(s.bot).toBe(true);
  });

  // Temps pour abattre un homme immobile à 14 m, de face.
  it('facile laisse le temps de réagir, difficile beaucoup moins', () => {
    const temps = (niveau: 'facile' | 'normal' | 'difficile') => {
      let somme = 0;
      for (let g = 1; g <= 12; g++) {
        const p = nouvelle({ niveau, graine: g, humains: [0] }, []);
        tourner(p, DUREES.achat * 60 + 2);
        const h = p.etat.soldats[0], bot = p.etat.soldats[4];
        for (const s of p.etat.soldats) if (s !== h && s !== bot) p.eliminer(s.id);
        placer(h, 0, 0); placer(bot, 14, 0);
        bot.yaw = 3.14159;
        p.prendre(4); p.rendre(4);
        let n = 0;
        while (h.vivant && n < 1200) { placer(bot, 14, 0); p.pas(rien); n++; }
        somme += n / 60;
      }
      return somme / 12;
    };
    const t = [temps('facile'), temps('normal'), temps('difficile')];
    console.log('temps pour abattre (s) : facile, normal, difficile', t.map(v => v.toFixed(2)));
    expect(t[0]).toBeGreaterThan(2);
    expect(t[1]).toBeLessThan(t[0] * 0.75);
    expect(t[2]).toBeLessThan(t[1]);
  });
});
