// Test de charge : N faux joueurs qui tournent autour de la place pendant quelques secondes. Octets comptés sur la prise TCP, sans
// compression (le relais de Render la retire).   node bots.mjs [N] [secondes] [ws://…/ws] [json : sans la forme compacte ; plein : compacte sans rythme réduit]
// GROUPE=1 : tous à moins de 8 m du centre (le pire cas du rythme réduit, T180) au lieu d'être répartis à 70 m.
import WebSocket from 'ws';
const N = Number(process.argv[2] ?? 12), SECS = Number(process.argv[3] ?? 8), URL = process.argv[4] ?? 'ws://localhost:2598/ws', JSONSEUL = process.argv[5] === 'json', PLEIN = process.argv[5] === 'plein';
const R = process.env.GROUPE ? 8 : 70;
let octets = 0, snaps = 0;
const bots = Array.from({ length: N }, (_, k) => new Promise(res => {
  const ws = new WebSocket(URL, { perMessageDeflate: false }); let a = k, t, debut = 0;
  ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: 1, name: 'Bot-' + k, color: 0xffffff, ...(!JSONSEUL && { c: 1 }), ...(!JSONSEUL && !PLEIN && { r: 1 }) }));
    t = setInterval(() => { a += 0.02; ws.send(JSON.stringify({ t: 'st', m: 0, x: +(Math.cos(a) * R).toFixed(2), y: +(Math.sin(a) * R).toFixed(2), h: +a.toFixed(2), steer: 0 })); }, 1000 / 15); });
  ws.on('message', (d, binaire) => { if (k === 0 && (binaire || d.toString().startsWith('{"t":"s"'))) snaps++; });
  // la première seconde (arrivées, trames entières) n'est pas comptée
  setTimeout(() => { debut = ws._socket?.bytesRead ?? 0; }, 1000);
  setTimeout(() => { clearInterval(t); octets += (ws._socket?.bytesRead ?? debut) - debut; ws.close(); res(); }, (SECS + 1) * 1000);
}));
await Promise.all(bots);
console.log(`${N} bots, ${SECS} s : ${(octets / N / SECS).toFixed(0)} octets/s reçus par joueur, ${(snaps / (SECS + 1)).toFixed(1)} instantanés/s`);
