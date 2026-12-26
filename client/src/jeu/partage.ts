// Ce que le monde de Noël et le reste du jeu se disent sans s'importer (T510) : bien des tests remplacent noel.ts ou trottinette.ts par un double.
import { DEUX_ROUES } from '@shared/deux-roues';

/** Les deux-roues de la place où ils sont vraiment : trottinette.ts les donne, noel.ts les lit. */
export const roues: { liste: readonly { x: number; y: number; absente?: boolean; prise?: boolean }[] } = { liste: DEUX_ROUES };
/** Pièces d'or sur la piste de vitesse, ni montrées ni ramassées pendant Noël : noel.ts les inscrit, pas.ts les saute. */
export const piecesCachees = new Set<number>();
