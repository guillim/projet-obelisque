// T1440 : les premiers pas d'un joueur neuf, une ligne courte à la fois sur la partie qui tourne. Machine à états pure (ni page ni rendu),
// avancée à chaque pas par jeu/debut.ts. Marcher et regarder, monter en voiture, ouvrir la carte ; et, dès que la carte est ouverte, ce que
// disent les « ? » ; enfin, s'il est ouvert, l'offre d'être guidé jusqu'au Grand Prix. Rien ne bloque : un geste fait retire sa ligne, une
// ligne ignorée s'efface, « Passer » arrête tout.
export type Ligne = 'glisse' | 'monter' | 'carte' | 'secrets' | 'offre';

/** Une ligne ignorée s'efface au bout de ce temps (s). */
export const IGNOREE_S = 10;
/** Blanc entre deux lignes (s), pour que le changement se voie. */
export const BLANC_S = 0.5;
/** La ligne des « ? » sur la carte (s), et le temps au-delà duquel elle compte comme lue si la carte se referme. */
export const SECRETS_S = 8, LUE_S = 2.5;
/** Une fois les trois premières passées, on attend la carte au plus ce temps de jeu (s), sans rien montrer. */
export const ATTENTE_CARTE_S = 120;
/** L'offre du Grand Prix sans réponse vaut « plus tard » au bout de ce temps (s). */
export const OFFRE_S = 10;
/** Marche : manche poussé ce temps (s). Regard : glissement cumulé (pixels). */
export const MARCHE_S = 0.6, REGARD_PX = 40;

export interface Vu {
  /** Durée du pas (s). */
  dt: number;
  /** Le manche est poussé, à pied. */
  marche: boolean;
  /** Glissement du regard depuis le départ (pixels). */
  regard: number;
  /** Au volant, ou sur une monture. */
  monte: boolean;
  carte: boolean;
  /** Autre chose tient l'écran : rien n'est montré et le temps ne court pas. */
  occupe: boolean;
  /** Demandé une seule fois, au moment de montrer la ligne de la voiture. */
  voitureLibre(): boolean;
  /** Le Grand Prix peut-il être proposé ? Demandé au moment de le faire. */
  offrePossible(): boolean;
}

const ORDRE = ['glisse', 'monter', 'carte'] as const;

export function creerDebut() {
  let rang = 0, t = 0, blanc = 0, marcheS = 0, secretsS = 0, attente = 0, secretsLue = false, fini = false, offreS = 0;
  let monte = false, carte = false, offerte = false;
  const suivante = (): void => { rang++; t = 0; blanc = BLANC_S; };
  return {
    get fini(): boolean { return fini; },
    passer(): void { fini = true; },
    /** La ligne à montrer pendant ce pas, ou null. */
    pas(v: Vu): Ligne | null {
      if (fini) return null;
      if (v.marche) marcheS += v.dt;
      monte ||= v.monte;
      carte ||= v.carte;
      // la carte refermée : la ligne des « ? » vue assez longtemps ne revient pas
      if (!v.carte && secretsS >= LUE_S && !secretsLue) { secretsLue = true; blanc = BLANC_S; }
      if (v.occupe) return null;
      if (v.carte) {
        if (secretsLue) return null;
        secretsS += v.dt;
        if (secretsS < SECRETS_S) return 'secrets';
        secretsLue = true; return null;
      }
      // un geste déjà fait saute son étape, montrée ou non
      while (rang < ORDRE.length) {
        const e = ORDRE[rang];
        if (e === 'glisse' ? marcheS >= MARCHE_S && v.regard >= REGARD_PX : e === 'monter' ? monte : carte) { suivante(); continue; }
        if (e === 'monter' && !offerte) {
          if (!v.voitureLibre()) { suivante(); continue; }
          offerte = true;
        }
        if (blanc > 0) { blanc -= v.dt; return null; }
        t += v.dt;
        if (t >= IGNOREE_S) { suivante(); continue; }
        return e;
      }
      // l'offre finit les premiers pas ; hors d'atteinte, on attend seulement la carte pour ses « ? »
      if (offreS > 0 || v.offrePossible()) {
        if (blanc > 0) { blanc -= v.dt; return null; }
        offreS += v.dt;
        if (offreS < OFFRE_S) return 'offre';
        fini = true; return null;
      }
      attente += v.dt;
      if (secretsLue || attente >= ATTENTE_CARTE_S) fini = true;
      return null;
    },
  };
}
export type Debut = ReturnType<typeof creerDebut>;
