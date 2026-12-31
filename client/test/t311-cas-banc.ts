// T311 : des promeneurs vont se joindre au public du concert, et les initiatives spontanées prennent aussi des spectateurs. Les vrais modules
// jeu/pnj.ts et jeu/foule.ts avec la vraie foule, dans l'ordre de jeu/pas.ts (pensées, promeneurs, foule).
// Banc commun : t311-banc.ts ; les groupes : t311-groupes.test.ts.
import { expect } from 'vitest';
import { epingle } from '@shared/comportements/caracteres/postes';
import { auPublic, K_CONCERT, makeGoals, stepGoals } from '@shared/but';
import { AU_CONCERT_MAX } from '@shared/comportements/concert-public';
import { A_HUG, chase, makeMind, voieNette } from '@shared/npc';
import { SPEC_N, STAGE, STAGE_FRONT } from '@shared/concert';
import { knockPed, zoneAt } from '@shared/peds';
import { staticGap, STATICS, surfaceAt } from '@shared/world';
import { poserFestival } from '@shared/festival';
import { poserCube } from '@shared/cube';
import type { Factice } from './monde-factice';
import { c, DUREE, G, GRAINES, H, M, arrive, dort, enRoute, graine, jusqua, loinDesSpectateurs, pas, promote, raz } from './t311-banc';
import { tranches } from './tranches';

// T1203 : 4 fichiers (`t311-1` à `t311-4.test.ts`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 4, COUPES = [1, 8, 13];
const T = tranches(PARTS, COUPES), { describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = (part: number) => T.jouer(part);

/** Le premier promeneur ordinaire, seul (T932 : un rang en dur peut être pris par un personnage à caractère). */
const seul = (): number => M.peds.findIndex((p, k) => k < M.PED_AMB && k !== 8 && p.grp < 0 && !epingle(k));
describe('un promeneur rejoint le public, puis en repart (T311)', () => {
  it(`${DUREE / 60} minutes sur ${GRAINES} graines : ils arrivent et repartent, six au plus, sans traverser le public, personne coincé`, () => {
    for (let g = 0; g < GRAINES; g++) {
      graine(g);
      const depuis = new Float64Array(M.PED_AMB), dehors = new Float64Array(M.PED_AMB), etait = new Uint8Array(M.PED_AMB), prise = new Float64Array(M.PROMO_N);
      const ancre = M.pedSt.map(q => ({ x: q.x, y: q.y })), fige = new Float64Array(M.PED_AMB); let coince = 0, contre = 9;
      let pres = 0, serres = 0, vraie = 9, departs = 0, arrivees = 0, fins = 0, maxi = 0, somme = 0, sommePublic = 0, maxiPublic = 0, loin = 0, groupes = 0, ecart = 0, dansLePublic = 9, pire = 0, pireDehors = 0, pireSorti = 0, calinsPublic = 0, sortis = 0;
      for (let k = 0; k < DUREE * 60; k++) {
        pas();
        let n = 0, la = 0;
        for (let i = 0; i < M.PED_AMB; i++) {
          const L = M.peds[i].lead, suit = L >= 0 && G.kind[L] === K_CONCERT && G.t[L] > 0;
          const on = G.kind[i] === K_CONCERT ? auPublic(G, i) ? 2 : 1 : 0, s = M.pedSt[i];
          if (G.kind[i] === K_CONCERT && G.t[i] > 0 || suit) n++;
          if (auPublic(G, i)) la++;
          if (on === 2 && etait[i] !== 2) { if (G.loin[i]) loin++; if (M.peds[i].grp === i) groupes++; }
          if (suit) ecart = Math.max(ecart, Math.hypot(s.x - M.pedSt[L].x, s.y - M.pedSt[L].y));
          if (on) { depuis[i] += M.DT; pire = Math.max(pire, depuis[i]); if (etait[i] === 0) departs++; if (on === 2 && etait[i] !== 2) arrivees++; dansLePublic = Math.min(dansLePublic, loinDesSpectateurs(i)); pres++; if (loinDesSpectateurs(i) < 0.45) serres++; for (let q = 0; q < SPEC_N; q++) if (!c.out[q]) vraie = Math.min(vraie, Math.hypot(c.hx[q] + c.ox[q] - s.x, c.hy[q] + c.oy[q] - s.y)); }
          else { if (etait[i] !== 0) fins++; depuis[i] = 0; }
          etait[i] = on;
          // membre d'une sortie au concert : depuis combien de temps n'a-t-il pas fait 0,5 m alors qu'on le fait marcher ; corps le plus proche de lui
          if (G.kind[i] === K_CONCERT || suit) {
            const o = M.pedGo[i]; fige[i] += M.DT;
            if (!o || o.speed <= 0 || Math.hypot(s.x - ancre[i].x, s.y - ancre[i].y) > 0.5) { fige[i] = 0; ancre[i].x = s.x; ancre[i].y = s.y; }
            coince = Math.max(coince, fige[i]);
            for (let j = 0; j < M.PED_AMB; j++) if (j !== i && M.peds[j].down <= 0 && M.peds[i].down <= 0) contre = Math.min(contre, Math.hypot(s.x - M.pedSt[j].x, s.y - M.pedSt[j].y));
          }
          dehors[i] = G.kind[i] !== K_CONCERT && zoneAt(s.x, s.y) < 0 && surfaceAt(s.x, s.y) !== 'road' && Math.hypot(s.x - STAGE.x, s.y - STAGE_FRONT) < 25 ? dehors[i] + M.DT : 0;
          pireDehors = Math.max(pireDehors, dehors[i]);
        }
        maxi = Math.max(maxi, n); somme += n; sommePublic += la; maxiPublic = Math.max(maxiPublic, la);
        sortis = Math.max(sortis, M.promo.filter(q => q >= 0).length);
        for (let p = 0; p < M.PROMO_N; p++) { prise[p] = M.promo[p] >= 0 ? prise[p] + M.DT : 0; pireSorti = Math.max(pireSorti, prise[p]); }
        for (const [a, b] of H.calins) if (a >= M.PED_AMB || b >= M.PED_AMB) calinsPublic++;
        H.calins.length = 0;
      }
      console.log(`graine ${g} : par minute, départs ${(departs / (DUREE / 60)).toFixed(2)}, arrivées ${(arrivees / (DUREE / 60)).toFixed(2)}, câlins avec le public ${(calinsPublic / (DUREE / 60)).toFixed(2)} ; au plus ${maxi} ; place du plus proche ${dansLePublic.toFixed(2)} m (spectateur réel ${vraie.toFixed(2)} m, à moins de 0,45 m d'une place ${(100 * serres / pres).toFixed(2)} % du temps) ; but le plus long ${pire.toFixed(0)} s ; resté hors zone ${pireDehors.toFixed(0)} s ; sorti de la foule ${pireSorti.toFixed(0)} s`);
      console.log(`  T351 : partis ou présents en moyenne ${(somme / (DUREE * 60)).toFixed(2)} ; dans le public en moyenne ${(sommePublic / (DUREE * 60)).toFixed(2)}, au plus ${maxiPublic} ; par minute, groupes ${(groupes / (DUREE / 60)).toFixed(2)}, venus de loin ${(loin / (DUREE / 60)).toFixed(2)} ; suiveur le plus loin ${ecart.toFixed(1)} m ; marche sans avancer au plus ${coince.toFixed(0)} s ; corps le plus proche ${contre.toFixed(2)} m`);
      expect(coince).toBeLessThan(30); expect(contre).toBeGreaterThan(0.3); expect(ecart).toBeLessThan(8);
      expect(arrivees).toBeGreaterThan(DUREE / 150); expect(sortis).toBeLessThanOrEqual(5); expect(fins).toBeGreaterThan(departs - 9); expect(maxi).toBeLessThanOrEqual(AU_CONCERT_MAX);
      expect(serres / pres).toBeLessThan(0.005); expect(vraie).toBeGreaterThan(0.4); expect(pire).toBeLessThan(420); expect(pireDehors).toBeLessThan(90); expect(groupes).toBeGreaterThan(0);
      expect(calinsPublic).toBeGreaterThan(DUREE / 120); expect(pireSorti).toBeLessThan(45);
    }
  }, 600_000);
});
describe('les cas limites (T311)', () => {
  it('pas de place libre : personne n\'y va ; une place libérée, on y va', () => {
    // vingt-quatre spectateurs tenus sur l'arc des places : plus une seule à 0,75 m de libre
    const ox = c.ox.slice(), oy = c.oy.slice(), buts = makeGoals(M.PED_AMB), go = new Array(M.PED_N).fill(null);
    let k = 0;
    for (const r of [8.75, 9.25]) for (let a = -1.26; a <= 1.26; a += 0.075, k++) { c.ox[k] = STAGE.x + Math.sin(a) * r - c.hx[k]; c.oy[k] = STAGE_FRONT + Math.cos(a) * r - c.hy[k]; }
    buts.public = c;
    const essais = () => { let n = 0; for (let t = 0; t < 4000; t++) { buts.cd.fill(0); stepGoals(buts, M.peds, M.PED_AMB, go.fill(null), [], M.DT); for (let i = 0; i < M.PED_AMB; i++) if (buts.kind[i] === K_CONCERT) n++; buts.kind.fill(0); } return n; };
    expect(essais()).toBe(0);
    c.ox.set(ox); c.oy.set(oy);
    expect(essais()).toBeGreaterThan(0);
  });
  it('venu d\'un côté du public, il ne prend aucune place qu\'on ne gagne qu\'en le traversant', () => {
    const buts = makeGoals(M.PED_AMB), go = new Array(M.PED_N).fill(null), i = seul(), p = M.peds[i];
    raz(); buts.public = c; Object.assign(p.st, { x: 57, y: -68 });
    let prises = 0, pire = 9;
    for (let t = 0; t < 300; t++) {
      buts.cd.fill(1e9); buts.cd[i] = 0; stepGoals(buts, M.peds, M.PED_AMB, go.fill(null), [], M.DT);
      if (buts.kind[i] !== K_CONCERT) { buts.kind[i] = 0; continue; }
      prises++; const x = buts.x[i], y = buts.y[i];
      for (let u = 0; u <= 1; u += 0.01) for (let j = 0; j < SPEC_N; j++) pire = Math.min(pire, Math.hypot(57 + (x - 57) * u - c.hx[j], -68 + (y + 68) * u - c.hy[j]));
      buts.kind[i] = 0;
    }
    expect(prises).toBeGreaterThan(20); expect(pire).toBeGreaterThan(0.59);
  });
  it('sa place prise en chemin : il en prend une autre, et arrive ailleurs', () => {
    graine(1); expect(jusqua(() => enRoute() >= 0, 300)).toBeGreaterThanOrEqual(0);
    const i = enRoute(), x = G.x[i], y = G.y[i], j = 0;
    const tenir = () => { c.ox[j] = x - c.hx[j]; c.oy[j] = y - c.hy[j]; c.act[j] = 0; };
    let k = 0; for (; k < 120 * 60 && G.kind[i] === K_CONCERT && !auPublic(G, i); k++) { tenir(); pas(); }
    expect(Math.hypot(G.x[i] - x, G.y[i] - y)).toBeGreaterThan(0.7);
    if (auPublic(G, i)) expect(Math.hypot(M.pedSt[i].x - x, M.pedSt[i].y - y)).toBeGreaterThan(0.6);
    c.ox[j] = c.oy[j] = 0;
  });
  for (const [nom, coup] of [['renversé par une voiture', (p: Factice['peds'][number]) => knockPed(p, 7, 2)], ['câliné', (p: Factice['peds'][number]) => { p.lull = 5; }], ['plaqué', (p: Factice['peds'][number]) => { knockPed(p, 0, 0); p.tk = 1; }], ['frappé', (p: Factice['peds'][number]) => { p.stag = 0.8; }]] as const)
    for (const [quand, qui] of [['en chemin', enRoute], ['dans le public', arrive]] as const)
      it(`${nom} ${quand} : il lâche le concert sur-le-champ, puis reprend sa vie (sa zone, la file ou un autre but)`, () => {
        graine(2); expect(jusqua(() => qui() >= 0, 300)).toBeGreaterThanOrEqual(0);
        const i = qui(), p = M.peds[i]; coup(p); pas();
        expect(G.kind[i]).not.toBe(K_CONCERT);
        expect(jusqua(() => p.down === 0 && p.tilt === 0 && (zoneAt(p.st.x, p.st.y) === p.zone || M.crepes.line.includes(i) || G.kind[i] !== 0), 90)).toBeGreaterThanOrEqual(0);
      });
  it('la nuit (cube et pièces posés) : ils rejoignent encore le public, sans entrer dans un solide', () => {
    raz(); graine(3); const n = STATICS.length; poserFestival(true); poserCube(true);
    let arrives = 0, dedans = 0; const la = new Uint8Array(M.PED_AMB);
    for (let k = 0; k < 240 * 60; k++) {
      pas();
      for (let i = 0; i < M.PED_AMB; i++) {
        if (auPublic(G, i) && !la[i]) arrives++; la[i] = auPublic(G, i) ? 1 : 0;
        if (G.kind[i] === K_CONCERT) for (let q = n; q < STATICS.length; q++) if (staticGap(STATICS[q], M.pedSt[i].x, M.pedSt[i].y) < 0) dedans++;
      }
    }
    poserCube(false); poserFestival(false);
    expect(STATICS.length).toBe(n); expect(arrives).toBeGreaterThan(1); expect(dedans).toBe(0);
  });
  it('le spectateur qu\'on vient câliner attend à sa place, puis y revient', () => {
    dort(60);
    const s = 149, p = promote(s), j = 30, q = M.peds[j];
    expect(p).toBeGreaterThanOrEqual(M.PED_AMB);
    Object.assign(q.st, { x: c.hx[s], y: c.hy[s] + 6, vx: 0, vy: 0 }); q.down = q.stag = q.lull = q.tilt = 0;
    Object.assign(M.minds[j], makeMind(j)); chase(M.minds[j], A_HUG, p); G.kind[j] = 0;
    expect(jusqua(() => H.calins.some(([a, b]) => a === j && b === p), 6)).toBeGreaterThan(1.5);
    expect(jusqua(() => !c.out[s], 30)).toBeGreaterThanOrEqual(0);
  });
  it('à Noël et quand la fluidité baisse, aucune initiative avec le public', () => {
    const sortis = () => { let n = 0; for (let k = 0; k < 150 * 60; k++) { M.spontRng.me = 0; pas(); for (const [a, b] of H.calins) if (a >= M.PED_AMB || b >= M.PED_AMB) n++; H.calins.length = 0; } return n; };
    dort(20); H.noel = true; dort(40); H.calins.length = 0; expect(sortis()).toBe(0); H.noel = false; expect(sortis()).toBeGreaterThan(0);
  });
  it('le spectateur qui rentre à sa place ne passe pas à travers un promeneur arrêté sur son chemin', () => {
    raz(); graine(3); G.cd.fill(1e9);
    const j = 3, k = promote(j), p = M.peds[k], o = M.peds[18], r = k - M.PED_AMB;
    expect(k).toBeGreaterThanOrEqual(0);
    // à 6 m de sa place, du côté libre ; le promeneur à mi-chemin, planté
    Object.assign(p.st, { x: c.hx[j], y: c.hy[j] + 6, vx: 0, vy: 0 });
    Object.assign(o.st, { x: c.hx[j] + 0.1, y: c.hy[j] + 4, vx: 0, vy: 0 }); o.zone = 3; o.tx = o.st.x; o.ty = o.st.y;
    let pres = 9;
    for (let t = 0; t < 60 * 30 && M.promo[r] === j; t++) { o.wait = 1; pas(); pres = Math.min(pres, Math.hypot(p.st.x - o.st.x, p.st.y - o.st.y)); }
    expect(M.promo[r]).toBe(-1); expect(pres).toBeGreaterThan(0.45);
  });
  it('la voie d\'un câlin ne passe pas à travers un autre spectateur', () => {
    // le spectateur du premier rang, vu de derrière la foule
    let devant = 0; for (let i = 1; i < SPEC_N; i++) if (Math.hypot(c.hx[i] - STAGE.x, c.hy[i] - STAGE_FRONT) < Math.hypot(c.hx[devant] - STAGE.x, c.hy[devant] - STAGE_FRONT)) devant = i;
    let dernier = 0; for (let i = 1; i < SPEC_N; i++) if (c.hy[i] > c.hy[dernier]) dernier = i;
    for (let i = 0; i < c.n; i++) { c.ox[i] = c.oy[i] = 0; c.out[i] = 0; }
    expect(voieNette(c, c.hx[devant], STAGE_FRONT + 10, devant)).toBe(false);
    expect(voieNette(c, c.hx[dernier], c.hy[dernier] + 2, dernier)).toBe(true);
  });
});
