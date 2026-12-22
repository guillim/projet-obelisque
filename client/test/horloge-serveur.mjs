// T62b : chargé avant le serveur par test/relais.test.mjs (node --import) pour avancer son horloge sans attendre :
// à chaque SIGUSR2, Date.now() avance du nombre de millisecondes écrit dans le fichier HORLOGE_SAUT.
import fs from 'node:fs';
const vrai = Date.now.bind(Date);
let avance = 0;
Date.now = () => vrai() + avance;
process.on('SIGUSR2', () => { avance += Number(fs.readFileSync(process.env.HORLOGE_SAUT, 'utf8')) || 0; fs.writeFileSync(process.env.HORLOGE_SAUT + '.ok', String(avance)); });
