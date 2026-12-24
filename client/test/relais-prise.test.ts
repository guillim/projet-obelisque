// B131 (revue T62a) : le délai du plaquage entre joueurs, vu par le vrai serveur. Une prise cassée par une voiture (le téléphone envoie
// « duoend ») : le serveur recompte le délai de l'auteur depuis la casse ; refusé avant TAKE_CD_NET, accepté après. Contrôle : une prise
// non cassée garde le délai compté depuis sa fin normale. Clients WebSocket bruts (Node 22), serveur construit ici avec esbuild. ~6 s.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { PROTO } from '@shared/proto';
import { TAKE_CD_NET } from '@shared/takedown';

// Modules de Node chargés sans leurs types (le client n'a pas @types/node)
const node = globalThis as unknown as { process: { env: Record<string, string | undefined> } };
const ROOT = new URL('../..', import.meta.url).pathname, OUT = ROOT + 'server/dist/relais-test.mjs';
// un port libre, sauf demande : un port fixe faisait échouer deux passes lancées en même temps (T161)
let PORT = Number(node.process.env.RELAIS_PORT ?? 0);
let srv: { kill(): void } | undefined;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

class Client {
  ws: WebSocket; id = -1; inbox: Record<string, unknown>[] = []; private opened: Promise<void>;
  constructor() {
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); this.ws.onmessage = e => { const m = JSON.parse(String(e.data)); if (m.t === 'welcome') this.id = m.id; this.inbox.push(m); };
    this.opened = new Promise<void>((ok, ko) => { this.ws.onopen = () => ok(); this.ws.onerror = () => ko(new Error('ws')); });
  }
  async open(): Promise<void> { await this.opened; this.send({ t: 'hello', v: PROTO, name: 'test' }); for (let k = 0; k < 200 && this.id < 0; k++) await sleep(10); }
  send(o: object): void { this.ws.send(JSON.stringify(o)); }
  at(x: number, y: number): void { this.send({ t: 'st', x, y, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, m: 0 }); }
  take(to: Client, x: number, y: number): void { this.send({ t: 'take', to: to.id, ox: x + 1, oy: y, h: 0, sx: x, sy: y, dh: 0 }); }
  /** Réponse du serveur à mon dernier plaquage : 'take' (relayé, de moi) ou 'takeno'. */
  async verdict(): Promise<string> {
    for (let k = 0; k < 100; k++) {
      const i = this.inbox.findIndex(m => m.t === 'takeno' || (m.t === 'take' && m.from === this.id));
      if (i >= 0) return String(this.inbox.splice(i, 1)[0].t);
      await sleep(10);
    }
    return 'rien';
  }
}

beforeAll(async () => {
  const { spawn } = await import(/* @vite-ignore */ 'node:child_process' as string);
  await build({ entryPoints: [ROOT + 'server/index.ts'], bundle: true, platform: 'node', format: 'esm', external: ['ws'], outfile: OUT, logLevel: 'silent' });
  const { portLibre } = await import('./port.mjs' as string);
  if (!PORT) {
    const net = await import(/* @vite-ignore */ 'node:net' as string);
    PORT = await new Promise<number>(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  }
  await portLibre(PORT);
  srv = spawn('node', [OUT], { env: { ...node.process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let k = 0; k < 100; k++) { try { const w = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); await new Promise((ok, ko) => { w.onopen = ok; w.onerror = ko; }); w.close(); return; } catch { await sleep(50); } }
}, 20000);
afterAll(() => { srv?.kill(); });

describe('plaquage entre joueurs, prise cassée par une voiture (B131)', () => {
  it('délai compté depuis la casse : refusé à casse + 4,2 s, accepté à casse + 4,8 s ; sans casse, encore refusé à 5,6 s', async () => {
    const [a, b, c, e, f, g] = Array.from({ length: 6 }, () => new Client());
    for (const q of [a, b, c, e, f, g]) await q.open();
    a.at(-70, 40); b.at(-69, 40); e.at(-70, 20); f.at(-69, 20); await sleep(150);
    const t0 = Date.now();
    a.take(b, -70, 40); e.take(f, -70, 20);
    expect(await a.verdict()).toBe('take'); expect(await e.verdict()).toBe('take');
    await sleep(300 - (Date.now() - t0)); a.send({ t: 'duoend' });
    // deuxième cible, à côté (5 m plus loin, pas de saut pour le serveur)
    a.at(-70, 45); c.at(-69, 45); e.at(-70, 25); g.at(-69, 25);
    await sleep(300 + (TAKE_CD_NET - 0.4) * 1000 - (Date.now() - t0)); a.take(c, -70, 45);
    expect(await a.verdict()).toBe('takeno');
    await sleep(300 + (TAKE_CD_NET + 0.2) * 1000 - (Date.now() - t0)); a.take(c, -70, 45);
    expect(await a.verdict()).toBe('take');
    await sleep(5600 - (Date.now() - t0)); e.take(g, -70, 25);
    expect(await e.verdict()).toBe('takeno');
    for (const q of [a, b, c, e, f, g]) q.ws.close();
  }, 15000);
});
