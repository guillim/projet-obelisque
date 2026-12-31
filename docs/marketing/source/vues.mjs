// Les vues de captures.mjs. Chaque pose s'exécute dans la page ; coordonnées de simulation (origine : l'obélisque, y vers la rue Royale).
// window.__pied(x, y, cap) : joueur à pied, caméra du jeu derrière lui. window.__volant(voiture, x, y, cap, m/s, pas) : au volant.
// `lieu` [x, y, cap] : la vue est prise ailleurs que sur la place ; la partie reprend en ce point, ses rues ouvertes, avant la pose.
// `gardee` : refaite seulement si on la nomme (--only=01-place), le propriétaire tient à ces six images.
// L'ordre compte : la nuit avant le looping (on ne descend pas d'un véhicule dans la boucle).

// au volant de la voiture i, 11 m derrière une voiture de la circulation qui remonte la voie ouest
const derriere = async (i, v) => {
  const g = window.__game;
  const c = g.ai.map(q => q.st).filter(s => Math.abs(s.h - Math.PI / 2) < 0.25 && Math.abs(s.x + 30) < 8 && s.y > -70 && s.y < 30).sort((a, b) => a.y - b.y)[0];
  await window.__volant(i, c ? c.x : -30.5, c ? c.y - 11 : -50, Math.PI / 2, v, 14);
  return { suivi: !!c, conduit: g.driving() };
};
const MOTO = 7;
// au volant à plein gaz vers la grande pyramide du Louvre, prise au premier pas où la voiture est à plus de `haut` m sur le verre
const pyramide = async haut => {
  const g = window.__game, gaz = t => dispatchEvent(new KeyboardEvent(t, { code: 'ArrowUp' }));
  await window.__volant(0, 1133.7, 26.6, 0.087, 20, 1); gaz('keydown');
  let pas = 0; while (pas < 400 && (g.setCar(0, {}).z ?? 0) < haut) { window.__tick(1); pas++; }
  gaz('keyup'); return { pas, z: g.setCar(0, {}).z, conduit: g.driving() };
};
// devant la porte de l'Étoile (elle s'ouvre à l'approche), dans la cour Napoléon, sur le parvis de Notre-Dame
const ETOILE = [-1876, -3, Math.PI], LOUVRE = [1120, 14, 0.087], PARVIS = [2345, -340, 0];
// image de partage : la moto part arrêtée, 42 pas de gaz la lèvent en roue arrière sur les pavés au sud de l'obélisque. Caméra libre à 4,7 m d'elle et 0,5 m du sol, 17° à côté
// de la ligne qui va de l'obélisque à la moto : les deux tiennent dans le carré du milieu, l'obélisque entier, les palais au fond, le soleil derrière la caméra
const roueArriere = async M => {
  const g = window.__game, gaz = t => dispatchEvent(new KeyboardEvent(t, { code: 'KeyW' }));
  await window.__volant(M, -1, -42, 2.95, 0, 1);
  gaz('keydown'); for (let k = 0; k < 42; k++) window.__tick(1); gaz('keyup');
  const { x, y } = g.cars[M], a = Math.atan2(y, x) - 0.3, cx = x + 4.7 * Math.cos(a), cy = y + 4.7 * Math.sin(a);
  const moto = Math.atan2(y - cy, x - cx), aiguille = Math.atan2(-cy, -cx), b = moto + (aiguille - moto) * 0.37;
  return { cabre: +g.cabre(M).toFixed(2), cam: [cx, 0.5, -cy, cx + 20 * Math.cos(b), 5.3, -(cy + 20 * Math.sin(b)), 46] };
};

export default {
  '01-place': { gardee: true, pose: () => window.__pied(-6, -44, 1.45) },
  '04-fontaine': { gardee: true, pose: () => window.__pied(-5, -82, 1.45) },
  '05-concert': { gardee: true, pose: () => window.__pied(63, -63, -1.15) },
  '02-conduite': { gardee: true, pose: `(${derriere})(0, 15)` },
  '06-nuit': { gardee: true, monde: 'nuit', pose: () => window.__pied(9.5, 24, -1.9) },
  // la moto de course lancée à 32 m/s (115 km/h) vers la première boucle, prise au premier pas où son angle dans la boucle passe 0,55 rad :
  // sur la capture elle est à 0,59 rad et le compteur affiche 92 km/h (elle ralentit en montant)
  '03-looping': { gardee: true, monde: 'jour', pose: `(async M => { const g = window.__game; await window.__volant(M, 94.1, -91, Math.PI / 2, 32, 1);
    for (let k = 0; k < 500; k++) { window.__tick(1); const t = g.tour(M); if (t.dedans && t.p > 0.55) break; } return { angle: g.tour(M).p, conduit: g.driving() }; })(${MOTO})` },
  '07-arc': { lieu: ETOILE, pose: () => window.__volant(0, -1998, 3, Math.PI, 14, 14) },
  '08-louvre': { lieu: LOUVRE, pose: () => window.__pied(1122, 17, 0.087) },
  // après 08-louvre, dont elle garde la page : à pied d'abord, on ne descend pas de voiture sur la pyramide
  '09-tremplin': { lieu: LOUVRE, pose: `(${pyramide})(8)` },
  '10-notre-dame': { lieu: PARVIS, pose: () => window.__pied(2345, -338, 0) },
  // carte d'aperçu des liens (T1261) : 1200×630, sans interface, publiée avec le jeu ; un nouveau nom à chaque nouvelle image, les messageries gardent l'ancienne
  partage: { seule: true, taille: [1200, 630], credit: true, sortie: 'public/partage-v1.jpg', pose: `(${roueArriere})(${MOTO})` },
};
