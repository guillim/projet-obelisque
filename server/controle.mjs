// T156 : contrôle d'un serveur en ligne, depuis une seule machine : compression gardée par le relais, connexions par adresse bornées,
// en-tête d'adresse forgé sans effet, forme compacte des instantanés (T162) et ce que reçoit un joueur immobile. Quelques dizaines de
// Ko de trafic.   node controle.mjs [wss://hôte/ws]
// La borne se juge sur les connexions (72 par adresse, garde.ts), sans `hello` : aucune place n'est prise aux joueurs (T177).
import WebSocket from 'ws';
const URL = process.argv[2] ?? 'wss://projet-obelisque.onrender.com/ws', N = 76, sleep = ms => new Promise(r => setTimeout(r, ms));
const origin = 'https://guillim.github.io';
for (const forge of [false, true]) {
  const prises = [], vus = [];
  for (let k = 0; k < N; k++) {
    const ws = new WebSocket(URL, { origin, headers: forge ? { 'cf-connecting-ip': `203.0.113.${k + 1}` } : {} });
    prises.push(ws);
    ws.on('error', e => { vus[k] = e.message; });
    ws.on('open', () => { vus[k] = 'ouverte'; });
    await sleep(50);
  }
  await sleep(2000);
  const ouvertes = vus.filter(v => v === 'ouverte').length;
  console.log(forge ? 'en-tête forgé :' : 'sans en-tête ajouté :', `${ouvertes} connexions ouvertes sur ${N} (72 attendues ; ${N} : la limite par adresse ne s'applique pas)`, '| refus :', [...new Set(vus.filter(v => v !== 'ouverte'))].join(', ') || 'aucun');
  prises.forEach(w => w.close()); await sleep(2000);
}
const comp = new WebSocket(URL, { origin });
await new Promise(res => { comp.on('open', res); comp.on('error', res); });
console.log('compression :', String(comp.extensions).includes('permessage-deflate') ? 'oui' : 'NON');
comp.close();
// un joueur qui ne bouge pas, comme une page d'aujourd'hui : octets de la prise (sans compression offerte, TLS non compté)
const seul = new WebSocket(URL, { origin: 'https://guillim.github.io', perMessageDeflate: false });
let binaires = 0;
seul.on('error', e => console.log('forme compacte : connexion impossible,', e.message));
seul.on('message', (d, binaire) => { if (binaire) binaires++; });
await new Promise(res => { seul.on('open', res); seul.on('error', res); });
if (seul.readyState === 1) {
  seul.send(JSON.stringify({ t: 'hello', v: 1, name: 'Essai', c: 1, r: 1 }));
  const bouge = setInterval(() => seul.send(JSON.stringify({ t: 'st', m: 0, x: 20, y: -40, h: 0, steer: 0 })), 1000 / 15);
  await sleep(2000);
  const avant = seul._socket.bytesRead;
  await sleep(10_000);
  console.log('forme compacte :', binaires ? 'oui' : 'NON', `| ${Math.round((seul._socket.bytesRead - avant) / 10)} octets/s pour un joueur immobile (attendu < 900 ; en JSON, environ 6300)`);
  clearInterval(bouge); seul.close();
}
process.exit(0);
