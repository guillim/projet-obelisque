// T1396 : 50 matchs entiers du joueur simulé, avec tout ce qui doit rester vrai à chaque pas. Un fichier d'essai par lot, pour que les 200 matchs
// se partagent les coeurs de la machine.
import { build } from 'esbuild';
import { expect, it } from 'vitest';
import { GESTE, N_CORPS, PAS, PHASE } from '@shared/match-types';
import { EV } from './match-banc';

/** Le banc et le match en un seul module, comme dans la page : sous vitest chaque import se relit à chaque usage, quatre fois plus lent. */
const ici = (f: string) => decodeURIComponent(new URL(f, import.meta.url).pathname);
const paquet = await build({ entryPoints: [ici('./match-banc.ts')], bundle: true, write: false, format: 'esm', platform: 'node', alias: { '@shared': ici('../../shared') }, logLevel: 'error' });
const { jouerMatch } = await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(paquet.outputFiles[0].text)}`) as typeof import('./match-banc');

// en constantes locales : lire un import à chaque tour de boucle coûte cher sous vitest
const NC: number = N_CORPS, JEU: number = PHASE.jeu, CAPTE: number = GESTE.capte;
const CUT = (a: number, p: number) => p === PHASE.engagement && a !== PHASE.engagement;
/** Plus longue durée d'un geste, auSol compris ; `capte` est tenu tant que le gardien a le ballon en main. */
const GESTE_MAX = 2.1;
/** Bornes : mesurées sur ces mêmes matchs (pas 0,160 m, soit 9,6 m/s ; cap 0,250 rad ; écart 0,711 m), avec un peu de marge. */
const PAS_MAX = 0.175, CAP_MAX = 0.26, ECART_MIN = 0.69;

export function lot(numero: number): void {
  it(`50 matchs, graines ${numero * 50 + 1} à ${numero * 50 + 50} : tous finis, rien d'impossible, un score de football`, () => {
    let pour = 0, contre = 0, v = 0, n = 0, pasMax = 0, capMax = 0, ecart = 9, geste = 0; const t0 = performance.now(), vus = new Uint8Array(14);
    for (let g = numero * 50 + 1; g <= numero * 50 + 50; g++) {
      let avant = -1, faute = '', tour = 0;
      const { m, pas, ev } = jouerMatch(g, 0.5, q => {
        const b = q.balle, coupe = CUT(avant, q.phase); avant = q.phase;
        const { x, y, h, px, py, ph, geste: gestes, gesteT, gesteD } = q, paires = tour++ % 3 === 0, jeu = q.phase === JEU;
        if (!(Math.abs(b.x) < 75 && Math.abs(b.y) < 57 && b.z > 0 && b.z < 45)) faute ||= `ballon en ${b.x}, ${b.y}, ${b.z}`;
        for (let i = 0; i < NC; i++) {
          const dx = x[i] - px[i], dy = y[i] - py[i], d = Math.sqrt(dx * dx + dy * dy), g0 = gestes[i]; let dh = Math.abs(h[i] - ph[i]); if (dh > Math.PI) dh = 2 * Math.PI - dh;
          if (!(d <= PAS_MAX) || !(dh <= CAP_MAX)) faute ||= `saut du joueur ${i} : ${d} m, ${dh} rad, phase ${q.phase}, coupe ${coupe}`;
          if (d > pasMax) pasMax = d; if (dh > capMax) capMax = dh;
          vus[g0] = 1;
          if (g0 && g0 !== CAPTE && gesteT[i] > geste) geste = gesteT[i];
          if (g0 && !(gesteD[i] > 0 && gesteT[i] <= gesteD[i] + 1 / 60)) faute ||= `geste ${g0} sans fin`;
          if (paires) for (let j = i + 1; j < NC; j++) {
            const ex = x[i] - x[j], ey = y[i] - y[j]; if (ex > 1 || ex < -1 || ey > 1 || ey < -1) continue;
            const e = Math.sqrt(ex * ex + ey * ey); if (e < ecart) ecart = e;
          }
          if (i < 22 && jeu && (Math.abs(x[i]) > 55.5 || Math.abs(y[i]) > 37)) faute ||= `joueur ${i} hors du terrain`;
        }
        if (b.porteur >= 0 && jeu) { const i = b.porteur, ex = b.x - q.x[i], ey = b.y - q.y[i]; if (ex * ex + ey * ey > (i % 11 ? 1.75 : 2) ** 2) faute ||= 'ballon porté de trop loin'; }
        if (q.nEv > 16 || q.actif < 0 || q.actif > 10) faute ||= 'événements ou joueur dirigé hors bornes';
      });
      if (faute) expect.fail(`graine ${g} : ${faute}`);
      // 240 s jouées, arrêts compris moins de 7 min 30
      if (m.phase !== PHASE.fin || m.periode !== 2 || pas * PAS > 450) expect.fail(`graine ${g} : match non fini, phase ${m.phase} après ${pas * PAS} s`);
      expect(ev[EV.but]).toBe(m.score[0] + m.score[1]); expect(ev[EV.fin]).toBe(1); expect(ev[EV.periode]).toBe(1);
      if (m.cadres[0] > m.tirs[0] || m.cadres[1] > m.tirs[1] || m.reussies[0] > m.passes[0] || m.nButs !== ev[EV.but]) expect.fail(`graine ${g} : compte faux`);
      pour += m.score[0]; contre += m.score[1]; if (m.score[0] > m.score[1]) v++; else if (m.score[0] === m.score[1]) n++;
    }
    console.log(`lot ${numero} : buts ${pour / 50} / ${contre / 50}, PSG ${v} V ${n} N ${50 - v - n} D, pas ${pasMax.toFixed(3)} m, cap ${capMax.toFixed(3)} rad, écart ${ecart.toFixed(3)} m, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    expect(ecart).toBeGreaterThan(ECART_MIN); expect(geste).toBeLessThan(GESTE_MAX);
    for (const k of Object.values(GESTE)) expect(vus[k], `geste ${k} jamais vu`).toBe(1);
    expect((pour + contre) / 50).toBeGreaterThan(1); expect((pour + contre) / 50).toBeLessThan(5);
    // dangereux mais battable : sur 50 matchs, l'écart-type du hasard est de 3,5 victoires. T1490 : ce joueur vise sur la pelouse à quelques degrés
    // près, bien mieux qu'un pouce ; avec l'aide à la visée il gagne 27 à 38 matchs sur 50 (13 à 28 avant). Le pouce moyen : match-visee.test.ts
    expect(v).toBeGreaterThan(12); expect(50 - v).toBeGreaterThan(8);
  }, 600000);
}
