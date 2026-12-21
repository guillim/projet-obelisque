// Registre des actions du joueur (T59e). Une action = un fichier de jeu/actions/ qui déclare ses boutons, sa touche, ce qu'elle
// déclenche, l'état de ses boutons dans l'interface et ses crochets de test, plus une ligne d'import dans jeu/actions/index.ts.
// Le geste lui-même (règles communes à tous les corps) reste dans son domaine : coups.ts, plaquage.ts, calins.ts, voiture.ts.
import { el2 } from './monde';

export interface Bouton {
  id: string;
  // « pointerdown » part dès le contact (le doigt ne sélectionne rien : preventDefault) ; « click » au relâcher
  evt: 'pointerdown' | 'click';
  fait: () => void;
}
export interface Action {
  boutons?: Bouton[];
  // Touche tenue (input.ts) : l'action part une fois au front montant, dans l'ordre d'enregistrement, à la fin du pas (pas.ts)
  touche?: () => boolean;
  fait?: () => void;
  // État des boutons et des classes du corps de page, tous les 3 rafraîchissements de l'interface (hud.ts)
  hud?: (now: number) => void;
  // Ajoutés à window.__game (crochets.ts)
  crochets?: Record<string, unknown>;
}

const actions: Action[] = [], tenues: boolean[] = [];
export function action(a: Action): void {
  actions.push(a); tenues.push(false);
  for (const b of a.boutons ?? []) el2(b.id).addEventListener(b.evt, e => { if (b.evt === 'pointerdown') e.preventDefault(); b.fait(); });
}
export function touchesActions(): void {
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i]; if (!a.touche) continue;
    const k = a.touche(); if (k && !tenues[i]) a.fait?.(); tenues[i] = k;
  }
}
export function hudActions(now: number): void { for (const a of actions) a.hud?.(now); }
export function crochetsActions(): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const a of actions) Object.assign(o, a.crochets);
  return o;
}
