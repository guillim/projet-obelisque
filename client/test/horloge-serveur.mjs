// T62b : chargé avant le serveur par test/relais.test.mjs et test/lien*.test.mjs (node --import) pour commander son horloge sans
// attendre : à chaque SIGUSR2, le fichier HORLOGE_SAUT est lu. Un nombre : Date.now() avance d'autant de millisecondes. « fige » :
// l'heure ne bouge plus que par ces sauts (les cadences du serveur ne dépendent alors plus de la charge de la machine, T161). « coule » : elle repart d'où elle était.
import fs from 'node:fs';
const vrai = Date.now.bind(Date);
let avance = 0, fige = null;
Date.now = () => fige ?? vrai() + avance;
// T161, sur demande (HORLOGE_TOURS) : après un saut, les minuteries répétées du serveur font un tour aussitôt. Quand le fichier .ok
// paraît, les muets et les absents sont déjà dehors, l'essai n'a pas à attendre le tour suivant.
const tours = [], repete = globalThis.setInterval;
if (process.env.HORLOGE_TOURS) globalThis.setInterval = (f, ms, ...a) => { tours.push(() => f(...a)); return repete(f, ms, ...a); };
process.on('SIGUSR2', () => {
  const ordre = fs.readFileSync(process.env.HORLOGE_SAUT, 'utf8');
  if (ordre === 'fige') fige = Date.now();
  else if (ordre === 'coule') { if (fige !== null) avance = fige - vrai(); fige = null; }
  else {
    const ms = Number(ordre) || 0;
    if (fige === null) avance += ms; else fige += ms;
    for (const t of tours) t();
  }
  fs.writeFileSync(process.env.HORLOGE_SAUT + '.ok', ordre);
});
