// Dans un mode où la position annoncée au relais est figée (courses à plusieurs, Assaut), seul un vrai geste sur l'écran, la
// souris ou le clavier dit que le joueur est là : sans cela, la garde des absents le coupe en pleine partie (T1435).
/** ms : au plus une annonce par période (la garde coupe après 600 s, server/garde.ts). */
export const PERIODE_ICI = 60_000;

export function creerPresence(): { toucher(): void; aDire(now: number): boolean } {
  let touche = false, dit = -PERIODE_ICI;
  return {
    toucher() { touche = true; },
    aDire(now) {
      if (!touche || now - dit < PERIODE_ICI) return false;
      touche = false; dit = now;
      return true;
    },
  };
}

export const presence = creerPresence();
// à la capture : les boutons des modes arrêtent la propagation
if (typeof addEventListener === 'function') for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, () => presence.toucher(), { capture: true, passive: true });
