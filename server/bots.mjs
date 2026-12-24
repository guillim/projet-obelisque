// Test de charge : N faux joueurs qui tournent autour de la place pendant quelques secondes.
import WebSocket from 'ws';
const N = Number(process.argv[2] ?? 12), SECS = Number(process.argv[3] ?? 8), URL = process.argv[4] ?? 'ws://localhost:2598/ws';
let bytesIn = 0, snaps = 0;
const bots = Array.from({ length: N }, (_, k) => new Promise(res => {
  const ws = new WebSocket(URL); let a = k, t;
  ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: 1, name: 'Bot-' + k, color: 0xffffff }));
    t = setInterval(() => { a += 0.02; ws.send(JSON.stringify({ t: 'st', m: 0, x: +(Math.cos(a) * 70).toFixed(2), y: +(Math.sin(a) * 70).toFixed(2), h: +a.toFixed(2), steer: 0 })); }, 1000 / 15); });
  ws.on('message', d => { bytesIn += d.length; if (k === 0 && d.toString().startsWith('{"t":"s"')) snaps++; });
  setTimeout(() => { clearInterval(t); ws.close(); res(); }, SECS * 1000);
}));
await Promise.all(bots);
console.log(`${N} bots, ${SECS} s : ${(bytesIn / N / SECS / 1024).toFixed(1)} Ko/s reçus par joueur, ${(snaps / SECS).toFixed(1)} instantanés/s`);
