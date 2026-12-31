// T1027 : les planches de contrôle ne dessinent que les images photographiées. Les deux fonctions sont envoyées telles quelles dans la page
// (`addInitScript`, `evaluate`) : elles ne lisent rien hors d'elles-mêmes. `window.__voit` : on dessine ; `window.__presse` : l'horloge est pressée.

/** Entre deux photos, rien n'est dessiné ; les matrices restent à jour. À poser après le chargement. */
export function voile() {
  if (window.__voile) return;
  window.__voile = true;
  const r = window.__game.renderer, vrai = r.render;
  r.render = function (s, c) {
    if (window.__voit) return vrai.call(r, s, c);
    if (s.matrixWorldAutoUpdate) s.updateMatrixWorld();
    if (!c.parent && c.matrixWorldAutoUpdate) c.updateMatrixWorld();
  };
}

/** Horloge pressée : chaque image compte au moins 1/10 s, comme une image du rendu logiciel (dt y est déjà borné à 0,1).
 *  Hors presse, le temps reste le vrai, décalé de ce qui a été ajouté : il ne recule jamais. */
export function horloge() {
  const raf = window.requestAnimationFrame.bind(window), vraie = performance.now.bind(performance);
  let plus = 0, dernier = 0, image = -1;
  performance.now = () => vraie() + plus;
  window.requestAnimationFrame = f => raf(t => {
    // toutes les fonctions d'une même image reçoivent la même heure
    if (t !== image) {
      image = t;
      if (window.__presse && !window.__voit) plus += Math.max(0, 100 - (t + plus - dernier));
      dernier = t + plus;
    }
    f(dernier);
  });
}
