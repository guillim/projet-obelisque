// Test de charge : N faux joueurs qui tournent autour de la place pendant quelques secondes. Octets comptés sur la prise TCP, sans
// compression (le relais de Render la retire).   node bots.mjs [N] [secondes] [ws://…/ws] [json : sans la forme compacte ; plein : compacte sans rythme réduit]
// GROUPE=1 : tous à moins de 8 m du centre (le pire cas du rythme réduit, T180) au lieu d'être répartis à 70 m.
// ACTES=1 : chacun frappe du poing et du pied dans le vide et envoie une émoticône, aux cadences que le serveur admet (T211) ;
// ACTES=coups : il frappe celui qui est juste devant lui sur le cercle (GROUPE=1 : à portée).
import WebSocket from 'ws';
const N = Number(process.argv[2] ?? 12), SECS = Number(process.argv[3] ?? 8), URL = process.argv[4] ?? 'ws://localhost:2598/ws', JSONSEUL = process.argv[5] === 'json', PLEIN = process.argv[5] === 'plein';
const R = process.env.GROUPE ? 8 : 70;
let octets = 0, snaps = 0;
const ids = [];
// le plus proche devant sur le cercle (tous tournent ensemble : ne change jamais)
const devant = k => { const d = j => ((j - k) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); let m = -1; for (let j = 0; j < N; j++) if (j !== k && (m < 0 || d(j) < d(m))) m = j; return ids[m] ?? -1; };
const bots = Array.from({ length: N }, (_, k) => new Promise(res => {
  const ws = new WebSocket(URL, { perMessageDeflate: false }); let a = k, t, debut = 0; const actes = [];
  ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: 1, name: 'Bot-' + k, color: 0xffffff, ...(!JSONSEUL && { c: 1 }), ...(!JSONSEUL && !PLEIN && { r: 1, g: 1 }) }));
    if (process.env.ACTES) for (const [ms, m] of [[800, { t: 'punch', to: -1, c: 0 }], [1400, { t: 'kick', to: -1, c: 0 }], [1100, { t: 'emote', e: 0 }]]) actes.push(setInterval(() => ws.send(JSON.stringify(process.env.ACTES === 'coups' && m.to ? { ...m, to: devant(k) } : m)), ms));
    t = setInterval(() => { a += 0.02; ws.send(JSON.stringify({ t: 'st', m: 0, x: +(Math.cos(a) * R).toFixed(2), y: +(Math.sin(a) * R).toFixed(2), h: +(a + Math.PI / 2).toFixed(2), steer: 0 })); }, 1000 / 15); });
  ws.on('message', (d, binaire) => { if (!binaire && d.toString().startsWith('{"t":"welcome"')) ids[k] = JSON.parse(d).id; if (k === 0 && (binaire || d.toString().startsWith('{"t":"s"'))) snaps++; });
  // la première seconde (arrivées, trames entières) n'est pas comptée
  setTimeout(() => { debut = ws._socket?.bytesRead ?? 0; }, 1000);
  setTimeout(() => { clearInterval(t); actes.forEach(clearInterval); octets += (ws._socket?.bytesRead ?? debut) - debut; ws.close(); res(); }, (SECS + 1) * 1000);
}));
await Promise.all(bots);
console.log(`${N} bots, ${SECS} s : ${(octets / N / SECS).toFixed(0)} octets/s reçus par joueur, ${(snaps / (SECS + 1)).toFixed(1)} instantanés/s`);
