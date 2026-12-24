// T156 : contrôle d'un serveur en ligne, depuis une seule machine : compression gardée par le relais, limite par adresse appliquée,
// en-tête d'adresse forgé sans effet. Quelques dizaines de Ko de trafic.   node controle.mjs [wss://hôte/ws]
import WebSocket from 'ws';
const URL = process.argv[2] ?? 'wss://projet-obelisque.onrender.com/ws', N = 18, sleep = ms => new Promise(r => setTimeout(r, ms));
for (const forge of [false, true]) {
  const prises = [], vus = [];
  for (let k = 0; k < N; k++) {
    const ws = new WebSocket(URL, { origin: 'https://guillim.github.io', headers: forge ? { 'cf-connecting-ip': `203.0.113.${k + 1}` } : {} });
    prises.push(ws);
    ws.on('error', e => { vus[k] = e.message; });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: 1, name: 'Essai' })));
    ws.on('message', d => { const m = JSON.parse(String(d)); if (m.t === 'welcome') vus[k] = 'entré'; if (m.t === 'non') vus[k] = m.why; });
    await sleep(200);
  }
  await sleep(3000);
  const entres = vus.filter(v => v === 'entré').length;
  console.log(forge ? 'en-tête forgé :' : 'sans en-tête ajouté :', `${entres} entrés sur ${N} (16 attendus ; ${N} : la limite par adresse ne s'applique pas)`, '| compression :', prises.some(w => String(w.extensions).includes('permessage-deflate')) ? 'oui' : 'NON', '| refus :', [...new Set(vus.filter(v => v !== 'entré'))].join(', ') || 'aucun');
  prises.forEach(w => w.close()); await sleep(2000);
}
process.exit(0);
