/** T1231 : genres de réaction visible, écrits par le cerveau (reactions.ts) et lus par le corps (personnages/reaction.ts). */
export const REAC_RIEN = 0
export const REAC_SURSAUT = 1
export const REAC_RECUL = 2
export const REAC_PAUMES = 3
export const REAC_FIGE = 4
export const REAC_PROTEGE = 5
export const REAC_PROTESTE = 6
export const REAC_COUP_OEIL = 7
export const REAC_SALUT_TETE = 8
export const REAC_EPAULE = 9
export const REAC_BRAS_CROISES = 10
export const REAC_CHASSE = 11
export const REAC_MONTRE = 12
export const REAC_EMPOIGNE = 13
/** T1230 : le corps de qui est empoigné. Jamais lancé par lancer() : le jeu l'écrit dans la pose tant que l'autre le tient. */
export const REAC_EMPOIGNE_SUBIE = 14
/** T1316 : qui court dans quelqu'un : l'épaule prend le choc ; au sprint, un faux pas. Écrits par le jeu (jeu/bousculade.ts), jamais par lancer(). */
export const REAC_HEURT = 15
export const REAC_TREBUCHE = 16
/** T1319 : se frayer un passage, tenu tant que des gens me touchent ; `reacT` est l'âge de la brasse en cours, `reacVers` le côté qu'elle écarte. */
export const REAC_FRAYE = 17
/** s avant la fin de l'empoignade où les bras commencent à repousser (cerveau et corps), et où la bourrade part. */
export const EMPOIGNE_POUSSEE = 0.52, EMPOIGNE_PART = 0.42
