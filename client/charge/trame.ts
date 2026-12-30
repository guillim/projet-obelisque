/* Page de charge (T1100) : la boucle d'images du jeu, tenue par la page. Le jeu demande ses
   images à `requestAnimationFrame` comme toujours ; la page passe juste avant (poser la
   caméra) et juste après (lire ce qui vient d'être dessiné), sans toucher au code du jeu.
   Ce module est importé AVANT le jeu. */
const vraie = window.requestAnimationFrame.bind(window);
let id = 0, file = new Map<number, FrameRequestCallback>(), enCours = file;
window.requestAnimationFrame = (f) => { file.set(++id, f); return id; };
window.cancelAnimationFrame = (i) => { file.delete(i); enCours.delete(i); };

export const pompe = {
  avant: (_t: number): void => {},
  apres: (_t: number): void => {},
  /** Le jeu ne dessine plus : le téléphone refroidit. */
  tenu: false,
};

function tic(t: number): void {
  vraie(tic);
  if (pompe.tenu) return;
  pompe.avant(t);
  enCours = file; file = new Map();
  for (const f of enCours.values()) try { f(t); } catch (e) { reportError(e); }
  pompe.apres(t);
}
vraie(tic);
