// T62b : le relais multijoueur sans navigateur — des clients Node (WebSocket de Node, règles de shared/) contre le vrai serveur
// construit depuis server/ (esbuild, comme `npm run build`). Port libre, serveur lancé et arrêté par son PID ; son horloge est
// avancée par test/horloge-serveur.mjs (SIGUSR2) au lieu d'attendre les délais réels (léthargie 5 s, fenêtre de défense 8 s…).
// Remplace la part serveur de test/multi.mjs (liste dans PROGRESS.md, T62b) ; ce qui se voit à l'image y reste.
// En JavaScript (.mjs) : le client compile ses tests sans les types de Node (tsconfig), ce fichier a besoin de node:child_process et fs.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { lecteur } from '@shared/instantane';
import { cleanName, nameOr } from '@shared/names';
import { AI_CARS, CAR_SLOTS, CAR_SPAWNS, PROTO, ST_FRAIS_MS, VOIES, ZONES_PROTO } from '@shared/proto';
import { BOOM_CD_NET, BOOM_DOUBLON, BOOM_RAFALE, BOOM_VOLANT } from '@shared/explosion';
import { BALLOON_SPOTS } from '@shared/balloon';
import { duoFreeAt } from '@shared/duo';
import { TAKE_IMMUNE, TAKE_RISE } from '@shared/takedown';
import { AI_TAKE_R, makeTraffic } from '@shared/traffic';
import { abscisseAvant, lanePoint, LANES } from '@shared/world';
import { utiliser } from './verrou-dist.mjs';
import { tourEnVoiture } from './courses';
const SERVER = path.resolve(import.meta.dirname, '../../server'), sleep = (ms) => new Promise(r => setTimeout(r, ms));
const WebSocket = createRequire(path.join(SERVER, 'package.json'))('ws');   // celui du serveur : il sait envoyer un ping
let port = 0, srv = null, saut = '', rendreDist = null;
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
async function start() {
    srv = spawn('node', ['--import', path.resolve(import.meta.dirname, 'horloge-serveur.mjs'), 'dist/server.mjs'], { cwd: SERVER, env: { ...process.env, PORT: String(port), HORLOGE_SAUT: saut, MUET_MS: '1e12', ABSENT_MS: '1e12' }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { srv.stdout.on('data', d => { if (String(d).includes('localhost'))
        res(); }); srv.on('exit', c => rej(new Error('serveur arrêté ' + c))); });
    await jump('fige');           // l'heure du serveur ne bouge que par les sauts : une machine chargée ne décale plus les fenêtres de coup
}
function stop() { const s = srv; srv = null; if (!s || s.exitCode !== null)
    return Promise.resolve(); return new Promise(r => { s.removeAllListeners('exit'); s.on('exit', () => r()); s.kill(); }); }
/** Le serveur a traité tout ce que les téléphones ont envoyé, et chacun a reçu ce qui en découle (deux tours : l'envoi, puis le relais). */
async function traites() { for (let n = 0; n < 2; n++) await Promise.all(all.filter(p => p.ws?.readyState === 1).map(p => p.traite())); }
/** Avance l'horloge du serveur de ms millisecondes. */
async function jump(ms) {
    await traites();                // rien d'envoyé avant le saut n'est lu après
    fs.rmSync(saut + '.ok', { force: true });
    fs.writeFileSync(saut, String(ms));
    process.kill(srv.pid, 'SIGUSR2');
    // le saut est fait quand le fichier .ok paraît : un serveur privé de processeur le fait plus tard, jamais on ne continue sans lui
    for (const t0 = Date.now(); !fs.existsSync(saut + '.ok'); await sleep(5))
        if (Date.now() - t0 > 20_000) throw new Error('saut d\u2019horloge non fait');
}
class Phone {
    typed;
    ws;
    id = -1;
    log = [];
    x = 0;
    y = 0;
    h = 0;
    m = 0;
    constructor(typed) {
        this.typed = typed;
    }
    async open(plus = {}) {
        this.log = [];
        this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
        const lit = lecteur();   // instantanés binaires, si la page les demande (`c: 1`)
        this.ws.onmessage = e => { const o = typeof e.data === 'string' ? JSON.parse(e.data) : { t: 's', ...lit(new Uint8Array(e.data)) }; this.log.push(o); if (o.t === 'welcome')
            this.id = o.id; };
        await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
        this.send({ t: 'hello', v: PROTO, name: this.typed, color: 0x3f78c9, pf: 1, vo: VOIES, ...plus });   // `vo: undefined` : une page d'avant T194
        await this.wait(o => o.t === 'welcome');
        return this;
    }
    send(o) { this.ws.send(JSON.stringify(o)); }
    /** Position relayée (message st), envoyée 5 fois : le serveur n'accepte un saut (déplacement d'un test) que s'il persiste. */
    at(x, y, o = {}, n = 5) { this.x = x; this.y = y; for (let k = 0; k < n; k++)
        this.send({ t: 'st', m: this.m, x, y, h: this.h, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, ...o }); }
    face(q) { this.h = Math.atan2(q.y - this.y, q.x - this.x); this.at(this.x, this.y); }
    mark() { return this.log.length; }
    async wait(f, ms = 20_000, from = 0) {
        for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(10)) {
            const o = this.log.slice(from).find(f);
            if (o)
                return o;
        }
        throw new Error(`attente vaine (${this.typed})`);
    }
    /** Rien de tel reçu pendant ms. */
    async none(f, ms = 300, from = this.log.length) { await sleep(ms); return !this.log.slice(from).some(f); }
    /** Le serveur a traité tout ce que ce téléphone a envoyé, et tout ce qu'il lui avait envoyé avant est arrivé. */
    traite() { return new Promise(r => { const ws = this.ws, fin = () => { ws.off('pong', fin); ws.off('close', fin); r(); }; ws.on('pong', fin); ws.on('close', fin); ws.ping(); }); }
    /** Instantané d'un tour que le serveur a joué après avoir traité tout ce que les téléphones ont envoyé : ses règles sont passées. */
    async tour() { await traites(); return this.wait(o => o.t === 's', undefined, this.mark()); }
    /** Ce que ce téléphone voit de q une fois le dernier état de q traité, jamais un instantané parti avant. */
    async voit(q) { await q.traite(); await this.traite(); return this.seen(q.id); }
    /** Prochain instantané reçu : la ligne du joueur id. Il peut être parti avant le dernier envoi d'un autre téléphone : passer par `voit`. */
    async seen(id, from = this.log.length) { const s = await this.wait(o => o.t === 's' && o.p.some((r) => r[0] === id), undefined, from); return s.p.find((r) => r[0] === id); }
}
const A = new Phone('Alice'), B = new Phone('Bob'), C = new Phone('  Chloé ');
const all = [A, B, C];
beforeAll(async () => {
    rendreDist = utiliser();
    const b = spawnSync('npm', ['run', 'build'], { cwd: SERVER, encoding: 'utf8' });
    if (b.status !== 0)
        throw new Error('construction du serveur : ' + b.stderr);
    port = await freePort();
    saut = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 't62b-')), 'saut');
    await start();
    for (const p of all)
        await p.open();
    // tous à pied, au calme près de l'obélisque (loin des files)
    A.at(-6, 20);
    B.at(-3, 20);
    C.at(0, 20);
    await B.voit(C);
});
afterAll(async () => { for (const p of all)
    p.ws?.close(); await stop(); rendreDist?.(); if (saut)
    fs.rmSync(path.dirname(saut), { recursive: true, force: true }); });
describe('relais multijoueur (serveur réel, clients Node)', () => {
    it('3 joueurs connectés ; les pseudos tapés (accent compris) sont lus nettoyés sur les trois téléphones', async () => {
        for (const p of all) {
            const r = await p.wait(o => o.t === 'roster' && o.l.length === 3);
            expect(r.l.map((e) => e[1]).sort()).toEqual(['Alice', 'Bob', cleanName('  Chloé ')].sort());
        }
        expect(cleanName('  Chloé ')).toBe('Chloé');
    });
    it('un pseudo non valable est remplacé par un nom du générateur', async () => {
        const D = await new Phone('<b>').open(), r = await D.wait(o => o.t === 'roster' && o.l.some((e) => e[0] === D.id));
        const nom = r.l.find((e) => e[0] === D.id)[1];
        expect(nom).toBe(nameOr('<b>', D.id));
        expect(nom).not.toContain('<');
        D.ws.close();
        await A.wait(o => o.t === 'roster' && o.l.length === 3, undefined, A.mark() - 1);
    });
    it('records absolus (T706) : un `rec` venu d\'un téléphone est ignoré ; un temps envoyé en HTTP avec sa trace est montré en direct à tous, un arrivant le reçoit', async () => {
        const de = A.mark(), mc = C.mark();
        A.send({ t: 'rec', l: [['tour', 'Tricheur', 30]] }); await A.traite();
        expect(await C.none(o => o.t === 'rec' && o.l.length > 0, 200, mc)).toBe(true);
        const tourHonnete = tourEnVoiture();
        const rep = await fetch(`http://127.0.0.1:${port}/leaderboard`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e: 'tour', n: 'Anna', s: tourHonnete.s, tr: tourHonnete.tr, k: 'c'.repeat(32), v: 'essai' }) });
        expect(rep.status).toBe(200);
        const l = [['tour', 'Anna', tourHonnete.s]];
        expect((await C.wait(o => o.t === 'rec' && o.l.length > 0, undefined, mc)).l).toEqual(l);
        const D = await new Phone('Denis').open(); expect((await D.wait(o => o.t === 'rec' && o.l.length > 0)).l).toEqual(l); D.ws.close();
        await A.wait(o => o.t === 'roster' && o.l.length === 3, undefined, de);
    });
    it('un chat est désigné, le même pour tous, et le rôle passe au joueur touché', async () => {
        const tags = await Promise.all(all.map(p => p.wait(o => o.t === 'tag' && o.it > 0)));
        expect(new Set(tags.map(o => o.it)).size).toBe(1);
        const it0 = all.find(p => p.id === tags[0].it), o = all.find(p => p !== it0), m = o.mark();
        await jump(3200);
        o.at(it0.x + 1, it0.y);
        await sleep(50);
        it0.at(it0.x, it0.y);
        expect((await o.wait(q => q.t === 'tag' && q.it > 0, undefined, m)).it).toBe(o.id);
        await jump(6500);
    });
    it('position relayée telle quelle ; un saut isolé (téléportation) est ignoré', async () => {
        B.at(-3, 21);
        expect((await C.voit(B)).slice(2, 4)).toEqual([-3, 21]);
        B.at(60, 100, {}, 1);
        expect((await C.voit(B)).slice(2, 4)).toEqual([-3, 21]);
        B.at(-3, 20);
        await C.voit(B);
    });
    // T721 : après une téléportation, la page renvoie sa nouvelle position à chaque instantané : acceptée au cinquième, sans glissé
    it('un saut qui persiste (téléportation depuis la carte) est accepté au cinquième envoi, d\'un coup', async () => {
        B.at(-3, 21);
        B.at(1055, 13, {}, 4);
        expect((await C.voit(B)).slice(2, 4)).toEqual([-3, 21]);
        B.at(1055, 13, {}, 1);
        expect((await C.voit(B)).slice(2, 4)).toEqual([1055, 13]);
        B.at(-3, 20);
        await C.voit(B);
    });
    it('zones (T190) : position dans la rue Royale relayée telle quelle, hors de toute aire ramenée sur la place ; une voiture laissée libre dans la zone revient à sa place 60 s après le départ du dernier joueur de la zone, pas avant, et pas tant qu\'il y reste', async () => {
        // le serveur neuf se dit capable de zones dans son `welcome`, au même numéro de protocole : une page d'avant T190 ignore ce champ
        const w = A.log.find(o => o.t === 'welcome');
        expect([w.v, w.z]).toEqual([PROTO, ZONES_PROTO]);
        B.at(2, 300);
        expect((await C.voit(B)).slice(2, 4)).toEqual([2, 300]);
        B.at(40, 300);
        expect((await C.voit(B)).slice(2, 4)).toEqual([40, 172]);
        B.at(-3, 20);
        const [cx, cy] = CAR_SPAWNS[0], voiture = async () => (await C.tour()).c[0].slice(0, 2);
        A.at(cx + 2, cy);
        await sleep(80);
        A.send({ t: 'claim', i: 0 });
        expect((await A.wait(o => o.t === 'claimed', undefined, A.mark() - 1)).ok).toBe(true);
        A.m = 1;
        A.at(2, 300);
        A.send({ t: 'release', x: 2, y: 300, h: 1 });
        A.m = 0;
        A.at(4, 300);
        await C.wait(o => o.t === 's' && o.c[0][3] === -1 && o.c[0][1] === 300, undefined, C.mark());
        // témoin : Alice reste dans la zone, deux minutes passent, la voiture ne bouge pas
        await jump(120000);
        expect(await voiture()).toEqual([2, 300]);
        // Alice revient sur la place, devant la porte : le délai part de là. Bob et Chloé vont au coin nord-ouest, d'où l'on ne voit
        // ni la rue (derrière le coin des immeubles) ni la place de départ (à plus de 150 m)
        B.at(-90, 150);
        C.at(-88, 150);
        A.at(0, 168);
        await C.voit(A);
        await C.tour();
        await jump(58000);
        expect(await voiture()).toEqual([2, 300]);
        // T195 : délai passé, mais Alice, à la porte, voit la voiture dans l'axe de la rue (132 m) : elle ne disparaît pas sous ses yeux
        await jump(3000);
        expect(await voiture()).toEqual([2, 300]);
        // Alice au coin elle aussi, mais Bob regarde la place de départ depuis 60 m : la voiture n'y apparaît pas sous ses yeux
        A.at(-92, 150);
        B.at(cx, cy + 60);
        await C.voit(B);
        await jump(1000);
        expect(await voiture()).toEqual([2, 300]);
        // plus personne ne voit rien, mais la place est prise : Bob y a laissé la voiture 1
        const [dx, dy] = CAR_SPAWNS[1];
        B.at(dx - 2, dy);
        await sleep(80);
        B.send({ t: 'claim', i: 1 });
        expect((await B.wait(o => o.t === 'claimed', undefined, B.mark() - 1)).ok).toBe(true);
        B.m = 1;
        B.at(cx + 1, cy);
        B.send({ t: 'release', x: cx + 1, y: cy, h: 1 });
        B.m = 0;
        B.at(-90, 150);
        await C.wait(o => o.t === 's' && o.c[1][3] === -1 && o.c[1][0] === cx + 1, undefined, C.mark());
        await jump(1000);
        expect(await voiture()).toEqual([2, 300]);
        // la place rendue, toujours personne en vue : elle rentre
        B.at(cx + 3, cy);
        await sleep(80);
        B.send({ t: 'claim', i: 1 });
        expect((await B.wait(o => o.t === 'claimed', undefined, B.mark() - 1)).ok).toBe(true);
        B.m = 1;
        B.at(dx, dy);
        B.send({ t: 'release', x: dx, y: dy, h: 1 });
        B.m = 0;
        B.at(-90, 150);
        await C.voit(B);
        await jump(1000);
        expect(await voiture()).toEqual([cx, cy]);
    });
    it('voiture : Alice monte, Chloé la voit au volant ; Bob ne peut pas la prendre ; libérée ; reprise après une coupure du serveur', async () => {
        const [cx, cy] = CAR_SPAWNS[0];
        A.at(cx + 2, cy);
        await sleep(80);
        A.send({ t: 'claim', i: 0 });
        expect((await A.wait(o => o.t === 'claimed')).ok).toBe(true);
        A.m = 1;
        A.at(cx + 5, cy + 1);
        const s = await C.wait(o => o.t === 's' && o.c[0][3] === A.id && o.p.some((r) => r[0] === A.id && r[1] === 1), undefined, C.mark());
        expect(s.c[0].slice(0, 2)).toEqual([cx + 5, cy + 1]);
        B.at(cx + 4, cy);
        await sleep(80);
        const mb = B.mark();
        B.send({ t: 'claim', i: 0 });
        expect((await B.wait(o => o.t === 'claimed', undefined, mb)).ok).toBe(false);
        A.send({ t: 'release', x: cx + 5, y: cy + 1, h: 0 });
        A.m = 0;
        await C.wait(o => o.t === 's' && o.c[0][3] === -1, undefined, C.mark());
        // coupure : le serveur redémarre, Alice revient et reprend sa voiture là où elle la conduisait (re), loin de sa place d'origine
        A.send({ t: 'claim', i: 0 });
        await A.wait(o => o.t === 'claimed' && o.ok, undefined, A.mark() - 1);
        await stop();
        for (const p of all)
            p.ws.close();
        await start();
        for (const p of all)
            await p.open();
        A.m = 0;
        A.at(cx + 30, cy + 20);
        B.at(-3, 20);
        C.at(0, 20);
        await sleep(80);
        const ma = A.mark();
        A.send({ t: 'claim', i: 0, re: true });
        expect((await A.wait(o => o.t === 'claimed', undefined, ma)).ok).toBe(true);
        A.m = 1;
        A.at(cx + 30, cy + 20);
        expect((await B.wait(o => o.t === 's' && o.c[0][3] === A.id, undefined, B.mark())).c[0].slice(0, 2)).toEqual([cx + 30, cy + 20]);
        A.send({ t: 'release', x: cx + 30, y: cy + 20, h: 0 });
        A.m = 0;
        A.at(-6, 20);
        await sleep(80);
    });
    it('câlin relayé à tous ; Bob engourdi : le serveur refuse coup et plaquage sur lui, pas de second câlin, léthargie finie après 5 s', async () => {
        C.at(-2.5, 20);
        B.at(-3, 20);
        A.at(-4.5, 20);
        await sleep(80);
        const m = all.map(p => p.mark());
        C.send({ t: 'hug', to: B.id });
        for (const [k, p] of all.entries())
            expect(await p.wait(o => o.t === 'hug', undefined, m[k])).toMatchObject({ from: C.id, to: B.id, x: -2.5, y: 20, x2: -3, y2: 20 });
        A.face(B);
        await sleep(80);
        let ma = A.mark();
        A.send({ t: 'punch', to: B.id, c: 0 });
        expect((await A.wait(o => o.t === 'punch', undefined, ma)).to).toBe(-1);
        ma = A.mark();
        A.send({ t: 'take', to: B.id, ox: B.x, oy: B.y, sx: A.x, sy: A.y, h: A.h, dh: 0 });
        await A.wait(o => o.t === 'takeno', undefined, ma);
        const mc = C.mark();
        await jump(1000);
        C.send({ t: 'hug', to: B.id });
        expect(await C.none(o => o.t === 'hug', 300, mc)).toBe(true);
        await jump(4200);
        ma = A.mark();
        A.send({ t: 'punch', to: B.id, c: 0 });
        expect((await A.wait(o => o.t === 'punch', undefined, ma)).to).toBe(B.id);
        await jump(6000);
    });
    it('coup varié relayé tel quel à tous ; au troisième coup en 3 s, Bob tombe', async () => {
        C.at(-2, 20);
        B.at(-3, 20);
        await sleep(50);
        C.face(B);
        await sleep(80);
        const ks = [];
        for (let n = 0; n < 3; n++) {
            const m = all.map(p => p.mark());
            C.send({ t: 'punch', to: B.id, c: 3 });
            const vus = await Promise.all(all.map((p, k) => p.wait(o => o.t === 'punch' && o.from === C.id, undefined, m[k])));
            expect(vus.every(o => o.c === 3 && o.to === B.id)).toBe(true);
            ks.push(vus[0].k);
            await jump(800);
        }
        expect(ks).toEqual([1, 1, 2]);
        await jump(4000);
    });
    it('coup de pied relayé avec sa variante ; un second pendant que Bob titube encore le fait tomber', async () => {
        const m = A.mark();
        C.send({ t: 'kick', to: B.id, c: 2 });
        expect(await A.wait(o => o.t === 'kick', undefined, m)).toMatchObject({ from: C.id, to: B.id, c: 2, k: 1 });
        await jump(1150);
        const m2 = A.mark();
        C.send({ t: 'kick', to: B.id, c: 1 });
        expect((await A.wait(o => o.t === 'kick', undefined, m2)).k).toBe(2);
        await jump(4000);
    });
    it('plaquage au sol relayé à tous (même ancrage) ; juste relevé, Bob est immunisé : plaquage refusé', async () => {
        const m = all.map(p => p.mark()), take = { t: 'take', to: B.id, ox: -2.6, oy: 20, sx: -2, sy: 20, h: Math.PI, dh: 0 };
        C.send(take);
        const vus = await Promise.all(all.map((p, k) => p.wait(o => o.t === 'take', undefined, m[k])));
        for (const o of vus)
            expect(o).toMatchObject({ from: C.id, to: B.id, ox: -2.6, oy: 20 });
        await jump((duoFreeAt(-1) + TAKE_RISE + TAKE_IMMUNE / 2) * 1000);
        let ma = A.mark();
        A.at(-4, 20);
        A.face(B);
        await sleep(80);
        A.send({ t: 'take', to: B.id, ox: B.x, oy: B.y, sx: A.x, sy: A.y, h: A.h, dh: 0 });
        await A.wait(o => o.t === 'takeno', undefined, ma);
        await jump(TAKE_IMMUNE * 1000 + 6000);
        ma = A.mark();
        A.send({ t: 'take', to: B.id, ox: B.x, oy: B.y, sx: A.x, sy: A.y, h: A.h, dh: 0 });
        expect((await A.wait(o => o.t === 'take' || o.t === 'takeno', undefined, ma)).t).toBe('take');
        await jump(15000);
    });
    it('un promeneur agit sur Alice : Bob le voit au même endroit, avec la même variante', async () => {
        const m = B.mark();
        A.send({ t: 'npc', i: 9, k: 1, c: 4, r: 1, x: -5.5, y: 19.5, h: 0.3 });
        expect(await B.wait(o => o.t === 'npc', undefined, m)).toMatchObject({ from: A.id, i: 9, k: 1, c: 4, x: -5.5, y: 19.5 });
        await jump(3000);
    });
    it('ami (T22) : défense valide acceptée ; forgée (pas son ami, dos tourné), trop tard (8 s) ou après provocation : refusée', async () => {
        A.at(-6, 20);
        B.at(-5, 20);
        await sleep(50);
        B.face(A);
        A.send({ t: 'npc', i: 7, k: 5, c: 0, x: -5, y: 21, h: 0 });
        await sleep(80);
        const coup = async () => { const m = B.mark(); B.send({ t: 'punch', to: A.id, c: 0 }); expect((await B.wait(o => o.t === 'punch', undefined, m)).to).toBe(A.id); };
        const guard = async (o) => { const m = A.mark(); A.send({ t: 'guard', to: B.id, k: 1, c: 0, ...o }); await traites(); return A.log.slice(m).some(q => q.t === 'guard'); };
        const face = Math.atan2(20 - 21, -5 - -5);
        A.send({ t: 'st', m: 0, x: -6, y: 20, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, fp: [[7, -5, 21]] });
        await coup();
        expect(await guard({ i: 8, x: -5, y: 21, h: face })).toBe(false);
        await jump(500);
        expect(await guard({ i: 7, x: -5, y: 21, h: face + Math.PI })).toBe(false);
        await jump(500);
        expect(await guard({ i: 7, x: -5, y: 21, h: face })).toBe(true);
        await jump(GUARD_LATE);
        A.send({ t: 'st', m: 0, x: -6, y: 20, h: 0, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, fp: [[7, -5, 21]] });
        await sleep(50);
        expect(await guard({ i: 7, x: -5, y: 21, h: face })).toBe(false);
        // Alice frappe Bob la première, Bob répond : son ami ne la défend pas
        await jump(9000);
        A.face(B);
        await sleep(50);
        let m = A.mark();
        A.send({ t: 'punch', to: B.id, c: 0 });
        expect((await A.wait(o => o.t === 'punch', undefined, m)).to).toBe(B.id);
        await jump(1500);
        await coup();
        A.send({ t: 'st', m: 0, x: -6, y: 20, h: A.h, steer: 0, tl: 0, z: 0, fy: 0, bh: 0, fp: [[7, -5, 21]] });
        await sleep(50);
        expect(await guard({ i: 7, x: -5, y: 21, h: face })).toBe(false);
        await jump(10000);
    });
    it('ballon : accordé à Bob près du poteau et vu par tous ; le même demandé par Chloé ensuite est refusé ; qui arrive voit le poteau vide', async () => {
        const [bx, by] = BALLOON_SPOTS[0];
        B.at(bx + 1, by);
        C.at(bx - 1, by);
        await sleep(80);
        const m = all.map(p => p.mark());
        B.send({ t: 'bal', i: 0, x: bx, y: by });
        for (const [k, p] of all.entries())
            expect(await p.wait(o => o.t === 'bal', undefined, m[k])).toMatchObject({ i: 0, w: B.id });
        const mc = C.mark();
        C.send({ t: 'bal', i: 0, x: bx, y: by });
        expect(await C.wait(o => o.t === 'balno' || o.t === 'bal', undefined, mc)).toMatchObject({ t: 'balno', i: 0 });
        const D = await new Phone('Denis').open(), st = await D.wait(o => o.t === 'bals');
        expect(st.l[0]).toBeGreaterThan(50);
        expect(st.l.slice(1).every((v) => v === 0)).toBe(true);
        D.ws.close();
    });
    it('escalade (T56b) : le geste est relayé aux autres, pas à son auteur ; hauteur bornée sans ballon ; les coups suivent la hauteur du ballon', async () => {
        const g = { t: 'grimpe', mv: 3, d: 1, h: 1.7, z: 1.7, x: -6, y: 20, dx: 1, dy: 0 };
        A.at(-6, 20);
        await sleep(80);
        const mb = B.mark(), ma = A.mark();
        A.send(g);
        expect(await B.wait(o => o.t === 'grimpe', undefined, mb)).toMatchObject({ ...g, from: A.id });
        expect(await A.none(o => o.t === 'grimpe', 200, ma)).toBe(true);
        await sleep(100);
        A.send({ ...g, mv: 0 });
        expect((await B.wait(o => o.t === 'grimpe' && o.mv === 0, undefined, mb)).from).toBe(A.id);
        await sleep(200);
        const m2 = B.mark();
        A.send({ ...g, h: 8 });
        A.send({ ...g, x: 60 });
        expect(await B.none(o => o.t === 'grimpe', 250, m2)).toBe(true);
        // sans ballon : 9 m demandés, 2,3 m relayés ; Bob, à qui le serveur vient d'en accorder un, les garde
        A.at(-6, 20, { fy: 9 });
        B.at(-5, 20, { fy: 9, bh: 1 });
        expect((await C.voit(A))[9]).toBe(2.3);
        expect((await C.voit(B))[9]).toBe(9);
        // debout à 1,7 m : hors de portée ; à 1 m : touché
        await jump(2000);
        const coup = async (fy) => { A.h = 0; A.at(-6, 20, {}, 2); B.at(-5, 20, { fy }, 2); await sleep(100); const m = A.mark(); A.send({ t: 'punch', to: B.id, c: 0 }); return (await A.wait(o => o.t === 'punch', undefined, m)).to; };
        expect(await coup(1.7)).toBe(-1);
        await jump(2000);
        expect(await coup(1)).toBe(B.id);
        await jump(6000);
        B.at(-3, 20);
    });
    it('voiture de la circulation : Chloé l\'arrête en se plaçant devant, la prend (place de réserve), tous la voient sortie de la circulation', async () => {
        await jump('coule');          // la circulation avance avec l'heure du serveur
        const ai = makeTraffic(AI_CARS), pt = { x: 0, y: 0, h: 0 };
        A.at(-6, 20);
        B.at(-3, 20);
        let k = -1, got = null;
        for (const t0 = Date.now(); Date.now() - t0 < 12000 && !got; await sleep(120)) {
            const s = C.log.filter(o => o.t === 's').at(-1);
            if (k < 0)
                k = s.a.findIndex((v, i) => v >= 0 && (lanePoint(LANES[ai[i].lane], v, pt), Math.abs(pt.y) < 100 && Math.abs(pt.x) < 80));
            lanePoint(LANES[ai[k].lane], s.a[k] + 4, pt);
            C.at(pt.x, pt.y);
            lanePoint(LANES[ai[k].lane], s.a[k], pt);
            if (Math.hypot(pt.x - C.x, pt.y - C.y) < AI_TAKE_R + 1.8) {
                const m = C.mark();
                C.send({ t: 'claimAi', k });
                const r = await C.wait(o => o.t === 'claimed', undefined, m);
                if (r.ok)
                    got = r;
            }
        }
        expect(got).toMatchObject({ ok: true, k });
        expect(got.i).toBeGreaterThanOrEqual(CAR_SPAWNS.length);
        const s = await A.wait(o => o.t === 's' && o.a[k] === -1 && o.c[got.i][3] === C.id, undefined, A.mark());
        expect(Math.floor(s.c[got.i][4] / 1000)).toBe(k);
        await jump('fige');
    });
    // T67 : les chocs de voitures. Le serveur compte les dégâts et relaie chaque choc aux autres ; l'annonceur a déjà compté le sien
    // sur son téléphone, donc tout refus lui rend les dégâts tenus ici.
    it('chocs de voitures : carambolage relayé en entier, même paire 1,1 s plus tard, annonce juste après l\'éjection, refus qui rend les dégâts, cadence bornée, vitesse portée par les instantanés', async () => {
        const prend = async (i) => { const [x, y] = CAR_SPAWNS[i]; B.send({ t: 'release', x: B.x, y: B.y, h: 0 }); B.m = 0; B.at(x + 2, y); await traites();
            const m = B.mark(); B.send({ t: 'claim', i }); expect((await B.wait(o => o.t === 'claimed', undefined, m)).ok).toBe(true); B.m = 1; B.at(x + 3, y); await traites(); };
        const boom = (a, b, v = 9) => B.send({ t: 'boom', a, b, x: B.x, y: B.y, v });
        const relais = (from) => A.log.slice(from).filter(o => o.t === 'boom').map(o => `${o.a}-${o.b}:${o.e}`);
        const degs = (P, from) => { const d = {}; for (const o of P.log.slice(from)) if (o.t === 'deg') for (const [i, n] of o.l) d[i] = n; return d; };
        await prend(1);
        // carambolage : la 1 heurte la 5, que le choc envoie dans la 6, dans la même trame
        let m = A.mark(); boom(1, 5); boom(5, 6); await traites();
        expect(relais(m)).toEqual(['1-5:0', '5-6:0']);
        expect(degs(A, m)).toEqual({ 1: 1, 5: 2, 6: 1 });
        // la même paire avant la fin de son délai : ni relais ni dégât, mais l'annonceur reçoit le compte du serveur
        m = A.mark(); let mb = B.mark(); boom(1, 5); await traites();
        expect(relais(m)).toEqual([]); expect(degs(A, m)).toEqual({}); expect(degs(B, mb)).toEqual({ 1: 1, 5: 2 });
        // 1,1 s plus tard, ce n'est plus le même choc vu par deux téléphones : accepté (le délai de paire de 2,5 s est tenu par le
        // téléphone, dont les messages n'arrivent pas à cadence fixe ; le serveur ne refuse plus pour 0,3 s d'écart), la 5 devient une épave
        await jump(BOOM_DOUBLON * 1000 + 100); m = A.mark(); boom(1, 5); await traites();
        expect(relais(m)).toEqual(['1-5:2']); expect(degs(A, m)).toEqual({ 1: 2, 5: 3 });
        // troisième choc de la 1 : épave, son conducteur est éjecté ; la 6 qu'il vient de pousser heurte la 4, il l'annonce encore
        await jump(2300); B.at(B.x, B.y); await traites(); m = A.mark(); boom(1, 6); boom(6, 4); B.m = 0; await traites();
        expect(relais(m)).toEqual(['1-6:1', '6-4:1']); expect(degs(A, m)).toEqual({ 1: 3, 6: 3, 4: 1 });
        // bien après avoir quitté le volant : refusé, et le compte du serveur revient à l'annonceur
        await jump(BOOM_VOLANT * 1000 + 300); m = A.mark(); mb = B.mark(); boom(4, 2); await traites();
        expect(relais(m)).toEqual([]); expect(degs(B, mb)).toEqual({ 4: 1, 2: 0 });
        // cadence : une rafale de BOOM_RAFALE annonces, pas plus, puis une par BOOM_CD_NET ; une annonce refusée compte aussi
        await jump(BOOM_RAFALE * BOOM_CD_NET * 1000); await prend(2); const g0 = CAR_SLOTS.length + AI_CARS; m = A.mark();
        for (let k = 0; k < BOOM_RAFALE + 4; k++) boom(2, g0 + k % 10, 4);
        await jump(BOOM_CD_NET * 1000 + 20); boom(2, g0 + 8, 4); boom(2, g0 + 9, 4); await traites();
        expect(relais(m)).toEqual([...Array.from({ length: BOOM_RAFALE }, (_, k) => `2-${g0 + k}:${k === 2 ? 1 : 0}`), `2-${g0 + 8}:0`]);
        // la vitesse de la voiture d'un joueur au volant voyage avec ses instantanés (elle dose les chocs chez les autres), bornée ; rien à pied
        await prend(3); B.at(B.x, B.y, { vx: 12.3, vy: -500 }); let r = await A.voit(B);
        expect(r.slice(11)).toEqual([12.3, -90]);
        // son téléphone se tait (onglet en arrière-plan, réseau coupé) : 0,2 s de silence, la vitesse est encore relayée ; passé ST_FRAIS_MS
        // elle ne l'est plus (sa voiture figée ne dose plus les chocs avec une vitesse qu'elle n'a plus) ; elle revient dès qu'il renvoie son état
        await jump(200); r = await A.voit(B); expect(r.slice(11)).toEqual([12.3, -90]);
        await jump(ST_FRAIS_MS); r = await A.voit(B); expect([r[1], r.length]).toEqual([1, 11]);
        B.at(B.x, B.y, { vx: 7, vy: 0 }); r = await A.voit(B); expect(r.slice(11)).toEqual([7, 0]);
        B.send({ t: 'release', x: B.x, y: B.y, h: 0 }); B.m = 0; B.at(B.x, B.y, { vx: 9, vy: 9 }); r = await A.voit(B); expect(r.length).toBe(11);
    });
    it('T401 : une bagarre entre passants est relayée aux autres seuls, bornée et au plus une par minute ; un arrivant n\'en reçoit pas d\'ancienne', async () => {
        await jump(60_100); A.m = 0; A.at(-6, 20); await traites();
        const rixe = (o = {}) => A.send({ t: 'rixe', i: 3, j: 7, s: 4000000001, x: 2, y: 30, u: 3, v: 30, ...o });
        const recues = (p, depuis) => p.log.slice(depuis).filter(o => o.t === 'rixe');
        let ma = A.mark(), mb = B.mark(), mc = C.mark();
        rixe({ x: 200 }); rixe({ j: 3 }); rixe({ i: -1 }); rixe({ u: 40 }); await traites();
        expect(recues(B, mb)).toEqual([]);
        rixe(); rixe({ i: 4 }); await traites();
        const attendu = { t: 'rixe', from: A.id, i: 3, j: 7, s: 4000000001, x: 2, y: 30, u: 3, v: 30 };
        expect(recues(B, mb)).toEqual([attendu]); expect(recues(C, mc)).toEqual([attendu]); expect(recues(A, ma)).toEqual([]);
        const D = await new Phone('D').open(); await traites(); expect(recues(D, 0)).toEqual([]); D.ws.close();
        await jump(60_100); mb = B.mark(); rixe({ i: 4 }); await traites(); expect(recues(B, mb).map(o => o.i)).toEqual([4]);
    });
    it('T194 : une page qui connaît les voies et une page d\u2019avant reçoivent les mêmes voitures, chacune sur ses voies', async () => {
        const neuve = await new Phone('neuve').open({ vo: VOIES }), vieille = await new Phone('vieille').open({ vo: undefined });
        // la forme du jeu : binaire (écarts, T162) et trame 2 (T180)
        const binaire = await new Phone('binaire').open({ vo: undefined, c: 1 }), rythme = await new Phone('rythme').open({ vo: undefined, c: 1, r: 1 });
        expect(neuve.log.find(o => o.t === 'welcome').vo).toBe(VOIES);
        let parties = 0;
        // 40 tours comparés ; 5 s d'horloge entre deux, la cadence des bulles
        for (let k = 0; k < 40; k++) {
            await jump(5000);
            // Les quatre doivent comparer le même tour, et « le prochain reçu » n'en est pas un sur une machine chargée (chaque prise a son
            // retard). A montre une bulle, relayée à tous d'un coup : le premier instantané reçu après lui est le même partout.
            const depuis = [neuve, vieille, binaire, rythme].map(p => [p, p.mark()]);
            A.send({ t: 'emote', e: 1 });
            const [a, b, ...autres] = await Promise.all(depuis.map(async ([p, m]) => {
                const rec = await p.wait(o => o.t === 'emote' && o.from === A.id, undefined, m);
                return (await p.wait(o => o.t === 's', undefined, p.log.indexOf(rec) + 1)).a;
            }));
            const lanes = makeTraffic(AI_CARS).map(c => c.lane);
            a.forEach((s, i) => {
                if (s < 0) return;
                const t = abscisseAvant(lanes[i], s);
                if (t < 0) { parties++; expect(b[i]).toBe(-1); for (const l of autres) expect(l[i]).toBe(-1); }
                else for (const l of [b, ...autres]) expect(Math.abs(l[i] - t)).toBeLessThan(0.11);
            });
        }
        expect(parties).toBeGreaterThan(0);
        neuve.ws.close(); vieille.ws.close(); binaire.ws.close(); rythme.ws.close();
    });
});
const GUARD_LATE = 8500;
