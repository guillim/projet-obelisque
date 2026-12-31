// T59c : test « doré » des comportements des promeneurs. Toute la simulation des piétons (buts, promeneurs, esprits et ripostes,
// amis qui suivent et défendent, riposte des groupes, initiatives spontanées, file du camion à crêpes, circulation) tourne pour plusieurs graines ; une
// empreinte de l'état est relevée à intervalles réguliers. Les empreintes ont été enregistrées sur la base, AVANT le déplacement du
// code dans shared/comportements/ : un déplacement pur les laisse identiques au bit près (mêmes tirages, dans le même ordre).
// B150 (T85) : les calculs passent par shared/maths.ts, y compris ceux du scénario ; les empreintes de Linux x86-64 valent partout.
// Réenregistrées exprès pour T76 (23 déc.) : le câlin dure 1,5 s au lieu de 0,9 (HUG_GESTURE_S), le promeneur qui câline attend d'autant.
// Puis pour le looping (même jour) : la zone de promenade du trottoir est s'arrête avant lui, 24 bornes partent de son accès et il pose ses
// obstacles fixes, d'où d'autres trajets. T90 : les trois annulés, les empreintes d'avant reviennent à l'identique (graine 0 a besoin des trois).
import { describe, expect, it, vi } from 'vitest';
import type { Mover } from '@shared/but';
import type { PedGo } from '@shared/peds';
import type { Cand } from '@shared/npc';
import type { Lead } from '@shared/friend';
import * as det from '@shared/maths';

const DT = 1 / 60, N = 42, AMB = 36, ME = -2;

/** Empreinte FNV-1a 32 bits des bits exacts des nombres. */
function hasher() {
  let h = 0x811c9dc5 >>> 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  const word = (w: number) => { for (let k = 0; k < 4; k++) { h ^= (w >>> (k * 8)) & 255; h = Math.imul(h, 0x01000193) >>> 0; } };
  return { num(x: number) { f[0] = x; word(u[0]); word(u[1]); }, arr(a: ArrayLike<number>) { for (let k = 0; k < a.length; k++) { f[0] = a[k]; word(u[0]); word(u[1]); } }, get: () => h.toString(16).padStart(8, '0') };
}

export const ACT = { fire: 0, follow: 0, rally: 0, defend: 0, spont: 0, crossed: 0, looked: 0, selfies: 0, served: 0 };
/** Modules rechargés pour chaque graine : l'état propre à un module (compteur de la flânerie) repart de zéro, l'empreinte d'une graine ne
 *  dépend pas des graines tournées avant (vitest -t « graine 1 » donne la même chose que le fichier entier). */
async function load() {
  vi.resetModules();
  return { ...(await import('@shared/but')), ...(await import('@shared/peds')), ...(await import('@shared/npc')), ...(await import('@shared/friend')),
    ...(await import('@shared/crepes')), ...(await import('@shared/traffic')), ...(await import('@shared/world')),
    ...(await import('@shared/comportements/caracteres/pas')), ...(await import('@shared/comportements/caracteres/etat')),
    ...(await import('@shared/comportements/caracteres/postes')) };
}
async function run(seed: number, seconds: number): Promise<string[]> {
  const { makeGoals, stepGoals, knockPed, makePeds, stepPeds, A_HUG, A_KICK, A_PUNCH, A_TAKE, makeMinds, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER,
    onHugged, onPunched, onTaken, rally, spontaneous, stepMind, befriend, rescue, F_GO, F_STAND, FOLLOW, stepFriend, makeCrepes, seedCrepes, stepCrepes, makeTraffic, stepTraffic, makeProps, stepCaracteres, makeCaracteres, POSTES, entreeVide } = await load();
  const peds = makePeds(N, 77 + seed), minds = makeMinds(N, 31 + seed), goals = makeGoals(AMB, 5151 + seed), crepes = makeCrepes(AMB, 1337 + seed);
  const props = makeProps(), ai = makeTraffic(14), car = makeCaracteres(POSTES.slice(0, 6)), muets = POSTES.map(() => () => {}), entree = entreeVide();
  minds.forEach((m, i) => { m.g = peds[i].grp; });                                // petits groupes : ils ripostent ensemble (main.ts)
  seedCrepes(crepes, peds, AMB);
  const go: (PedGo | null)[] = new Array(N).fill(null), spont = { r: 977 + seed, me: 0 }, cands: Cand[] = [], movers: Mover[] = [];
  // Le joueur : il marche en rond autour de l'obélisque ; il frappe, plaque et câline des promeneurs à heures fixes
  const me = { x: 0, y: 12, vx: 0, vy: 0 }, out: string[] = [];
  const body = (k: number) => (k === ME ? { x: me.x, y: me.y } : peds[k].st);
  let rs = (seed * 2654435761) >>> 0 || 1; const r = () => (rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296;
  const steps = Math.round(seconds / DT);
  for (let n = 0; n < steps; n++) {
    const t = n * DT, a = t * 0.05;
    me.x = 12 * det.cos(a); me.y = 12 + 12 * det.sin(a); me.vx = -0.6 * det.sin(a); me.vy = 0.6 * det.cos(a);
    // Circulation (les promeneurs freinent les voitures, comme dans le jeu hors ligne)
    const folk = [me, ...peds.slice(0, AMB).map(p => p.st)];
    stepTraffic(ai, [], DT, folk, true);
    // Actes scriptés : toutes les 3 s le joueur frappe (un membre de groupe une fois sur deux : riposte du groupe), toutes les 11 s il plaque,
    // toutes les 5 s il câline (un ami de plus) ; toutes les 2 s un promeneur frappe le joueur (ses amis le défendent)
    if (n % 120 === 60) {
      // l'agresseur : le promeneur le plus proche du joueur qui n'est pas son ami
      let k = -1, kd = 1e9; for (let j = 0; j < AMB; j++) { const dd = det.hypot(peds[j].st.x - me.x, peds[j].st.y - me.y); if (minds[j].fr <= 0 && dd < kd) { kd = dd; k = j; } }
      if (k >= 0) ACT.defend += rescue(minds, ME, k, j => j !== k && det.hypot(peds[j].st.x - me.x, peds[j].st.y - me.y) < 14);
    }
    if (n % 180 === 90 || n % 660 === 500 || n % 300 === 200) {
      const grp = peds.filter((q, j) => j < AMB && q.grp >= 0), k0 = Math.floor(r() * AMB), k = n % 360 === 90 && grp.length ? peds.indexOf(grp[k0 % grp.length]) : k0;
      const p = peds[k], dx = p.st.x - me.x, dy = p.st.y - me.y;
      if (n % 180 === 90) { onPunched(minds[k], minds, ME, dx, dy, r() < 0.3); p.stag = 0.6; ACT.rally += rally(minds, k, ME, j => det.hypot(peds[j].st.x - p.st.x, peds[j].st.y - p.st.y) < 10); }
      else if (n % 660 === 500) { onTaken(minds[k], minds, ME, dx, dy); knockPed(p, dx * 0.5, dy * 0.5); }
      else { onHugged(minds[k], ME); befriend(minds[k], minds, ME); p.lull = 1.5; }
    }
    // Esprits : riposte, poursuite, ami qui suit (comme thinkNpc de main.ts)
    const lead: Lead = { x: me.x, y: me.y, h: det.atan2(me.vy, me.vx), v: det.hypot(me.vx, me.vy), car: false };
    for (let i = 0; i < N; i++) {
      const m = minds[i], self = peds[i], ready = self.down <= 0 && self.stag <= 0 && self.lull <= 0;
      const tgt = m.mode ? { ...body(m.to), ok: true } : null;
      const res = stepMind(m, minds, self, ready, tgt, DT);
      const f = m.fr > 0 ? stepFriend(m, self.st, m.fl === ME ? lead : null, res === NPC_NOTHING && m.mode === 0 && ready, DT) : 0;
      let g: PedGo | null = null;
      if (res === NPC_NOTHING) { if (f === F_GO) ACT.follow++, g = { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep }; else if (f === F_STAND) g = { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh }; }
      else if (res === NPC_STEER) g = { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0 };
      else if (res === NPC_STAND) g = { dx: 0, dy: 0, speed: 0 };
      else if (res === NPC_FIRE) {
        ACT.fire++; mindFired(m); g = { dx: 0, dy: 0, speed: 0 };
        const to = m.to; if (to >= 0) {
          const q = peds[to], dx = q.st.x - self.st.x, dy = q.st.y - self.st.y;
          if (m.act === A_PUNCH || m.act === A_KICK) { onPunched(minds[to], minds, i, dx, dy, false); q.stag = 0.5; }
          else if (m.act === A_TAKE) { onTaken(minds[to], minds, i, dx, dy); knockPed(q, dx * 0.4, dy * 0.4); }
          else if (m.act === A_HUG) { onHugged(minds[to], i); q.lull = 1; }
        }
      }
      go[i] = g;
    }
    cands.length = 0;
    for (let i = 0; i < AMB; i++) cands.push({ key: i, x: peds[i].st.x, y: peds[i].st.y, ok: peds[i].down <= 0 && peds[i].stag <= 0 });
    cands.push({ key: ME, x: me.x, y: me.y, ok: true });
    if (spontaneous(spont, minds, cands, AMB, k => k === ME, 0.5) >= 0) ACT.spont++;   // tirage à 0,5 s par pas : bien plus d'initiatives qu'en jeu
    stepCrepes(crepes, peds, AMB, go, n % 1200 < 600 ? me : null, DT, i => minds[i].fr > 0);
    movers.length = 0; for (const c of ai) movers.push({ x: c.st.x, y: c.st.y, v: det.hypot(c.st.vx, c.st.vy) });
    stepGoals(goals, peds, AMB, go, movers, DT, i => minds[i].fr > 0 || crepes.arr[i] >= 0);
    entree.x = me.x; entree.y = me.y; stepCaracteres(car, peds, AMB, go, entree, DT, muets);                 // les six places (T856a), en dernier, sans la conduite de personne : en ajouter ou en changer une ne touche pas GOLD
    stepPeds(peds, [{ x: me.x, y: me.y, fast: false }], DT, go, props, AMB, ai.map(c => c.st));
    // Effets qui s'écoulent (dans le jeu : actor.ts et main.ts)
    for (const p of peds) { if (p.stag > 0) p.stag = Math.max(0, p.stag - DT); if (p.lull > 0) p.lull = Math.max(0, p.lull - DT); }
    if ((n + 1) % 600 === 0) {
      const h = hasher();
      for (const p of peds) { h.num(p.st.x); h.num(p.st.y); h.num(p.st.vx); h.num(p.st.vy); h.num(p.st.h); h.num(p.down); h.num(p.wait); h.num(p.zone); }
      for (const m of minds) { h.num(m.mode); h.num(m.act); h.num(m.to); h.num(m.t); h.num(m.cd); h.num(m.r); h.num(m.fr); h.num(m.fl); }
      h.arr(goals.kind); h.arr(goals.ph); h.arr(goals.cd); h.arr(goals.x); h.arr(goals.sf); h.num(goals.r); h.num(goals.crossed); h.num(goals.looked); h.num(goals.selfies);
      h.arr(crepes.line); h.arr(crepes.arr); h.num(crepes.r); h.num(crepes.served); h.num(crepes.quit); h.num(spont.r);
      for (const c of ai) { h.num(c.s); h.num(c.v); }
      out.push(h.get());
    }
  }
  ACT.crossed += goals.crossed; ACT.looked += goals.looked; ACT.selfies += goals.selfies; ACT.served += crepes.served;
  return out;
}

// Empreintes relevées sur la base 737d2b2 (avant T59c, modules rechargés pour chaque graine), une toutes les 10 s de simulation
// (graines 1 et 2 relevées de nouveau le 23 déc. : les bornes de l'accès au looping retirées, les promeneurs qui les contournaient passent tout droit)
// T125 (revue, 23 déc.) : empreintes des graines 0 et 2 refaites exprès, le vendeur de crêpes s'arrête et se tourne vers le client avant de servir.
// T129 (23 déc.) : les trois graines refaites exprès par-dessus, dès la première empreinte (10 s) : le côté du fleuve devient un lieu à regarder et à
// photographier (les tirages du promeneur du trottoir sud décalent la suite commune), et le promeneur 24 vit sur la moitié ouest de ce trottoir.
// (graines 0 et 2 relevées de nouveau, T117 : l'emprise des pavillons est tournée comme leur maillage)
// T114 : graine 2 (deux dernières), un suiveur sur la chaussée vise le bord de la zone.
// T132 (lots de la nuit réunis) : relevées une fois après T125, T129, T114 et T117. Fusion par fusion, seuls ces quatre lots les déplacent.
// T130 (contrainte levée par l'orchestrateur à la revue) : relevées exprès sur le lot réuni, les mêmes sur deux passes. Un promeneur projeté
// dans son dos garde le dos au choc (cap dans le sens de la projection, shared/chute.ts) au lieu d'être tourné face à lui : il repart d'un
// autre cap. Positions à terre, durées et `down` sont les mêmes. Graine 0 : 20 s, 60 s et 70 s ; graine 1 : de 40 à 70 s ; graine 2 : 70 s.
// T121 (réuni avec T120) : les trois graines relevées exprès, sur 100 s au lieu de 70, une fois tout le reste vert, les mêmes sur deux passes. Les voitures
// automatiques suivent d'autres files (rue Royale, pont, Champs-Élysées) : les promeneurs qui traversent ou s'écartent bougent dès la première empreinte.
// T173 (B313) : graines 0 et 2 refaites exprès, le client de la crêpe reste PRENDRE s au comptoir avant de repartir.
// T178 (24 déc.) : relevées exprès, deux lancers identiques, pour le corps allongé qui a une longueur (B410), le décor qui l'emporte sur
// une voiture (B257) et l'abri de bus déplacé (B245). Le compteur de flânerie par simulation (B324) ne les change pas.
// T178, seconde passe : relevées une fois de plus, deux lancers identiques : un corps au sol s'arrête pour de bon (sous 2 cm/s, ou coincé) au lieu de
// glisser de moins en moins, et son dégagement contre le décor n'est plus le même.
// T186 (24 déc.) : relevées exprès, deux lancers identiques : une personne couchée contre un pavillon reste hors de son socle dessiné (B414).
// Seconde passe de T186 : relevées une fois à la fin, deux lancers identiques : on contourne le camion à crêpes sans danser à ses coins
// (`detour`), on sort de l'intérieur par la porte et on n'y entre plus à pied.
// T202 (24 déc.) : relevées une fois à la fin, deux lancers identiques : retenu au bord d'une zone on perd sa vitesse vers l'extérieur, on
// renonce à la file après 8 s sans se rapprocher, qui est dans le camion attend le vendeur.
// Seconde passe de T202 : relevées une fois à la fin, deux lancers identiques : on freine avant le bord au lieu de s'y arrêter net, un
// suiveur à sa place marche à l'allure de son meneur, et qui attend dans le camion se range contre la paroi.
// T242, dernière passe : relevées exprès, deux lancers identiques : dans la marge de sa zone, on y rentre à pied au lieu d'y être posé d'un
// coup (`auBord`) ; sans elle, les empreintes d'avant reviennent toutes (vérifié).
// T245 (B511) : graines 0 et 1 relevées exprès, deux lancers identiques : un ami ou quelqu'un de la file sort d'un passant au pas, sans être posé
// à 0,5 m d'un coup ; sans cette règle (`ECART`, shared/peds.ts), les empreintes d'avant reviennent toutes (vérifié).
// T325 : trois dernières empreintes de la graine 2 refaites pour les deux-roues garés. Seconde passe, sonde pas à pas : un seul contact
// sur les trois graines, le promeneur 33 (zone 4, calme, but K_RETREAT : il regagne le terre-plein depuis la chaussée) frôle le flanc
// du scooter de rang 0 en (-23,5, 6,4) pendant 17 pas (0,28 s) à 76,3 s. Ce n'est pas un trajet : aucun deux-roues n'est dans une zone
// de promenade ni à moins de 2,5 m d'un passage piéton (deux-roues.test.ts).
// T245, dernière passe : graine 0 relevée exprès de 70 à 100 s, deux lancers identiques : on cède aussi à l'allure de qui vient sur soi, sinon un
// coureur traversait qui attend à la file ; sans ce terme (`va`), celles d'avant reviennent (vérifié).
// T410 : les trois graines refaites exprès, la file du camion à crêpes s'espace (file-places.ts) : places, départs et groupes en attente changent.
// T194 : les trois graines relevées exprès, après T410, deux lancers identiques : la circulation tourne au carrefour Saint-Honoré, ses voitures
// n'arrivent plus aux mêmes instants sur la place.
// T420 : relevées de nouveau (deux lancers identiques) : les voitures freinent pour une personne jusqu'à 1,8 m de leur voie.
// T501 : deux dernières empreintes de la graine 1 relevées exprès, deux lancers identiques. Sonde pas à pas : à 86,4 s le promeneur 15, projeté dans
// l'angle sud-est, touche en (104,4, -171) le coffret de la nouvelle barrière ; tous les autres suivent le même chemin jusque-là.
// T856a : les trois graines relevées exprès, deux lancers identiques : six promeneurs (RANGS) tiennent leur poste. Le tirage des autres
// n'a pas bougé (caracteres-postes.test.ts).
// T856b : relevées exprès, deux lancers identiques : le serveur recule de 0,4 m vers sa table. Remis à y = 169,2, table et chaise pleines gardées,
// les empreintes d'avant reviennent toutes (vérifié) : elles ne gênent personne.
// T858b (29 Dec) : les trois graines relevées exprès, deux lancers identiques : le poste du taxi passe de (54,5 ; 164,45) à (55,17 ; 164,31),
// son dos contre la tôle. À l'ancien poste, les empreintes d'avant reviennent toutes (vérifié).
// T932 (30 déc.) : les trois graines relevées exprès, deux lancers identiques : un rang par personnage à caractère (RANGS), rangs 30 et 26
// déplacés, les promeneurs contournent les personnages, retour à la file après la crêpe à 30 s, tête de file hors de portée qui renonce.
// Ces changements retirés ensemble, les empreintes d'avant reviennent toutes (vérifié).
// B697 (30 déc.) : relevées exprès, un suiveur dont la place tombe hors de la zone ou dans le décor se met derrière ou de l'autre côté.
// Cette règle retirée, les empreintes d'avant reviennent toutes (vérifié).
const S = 100, GOLD: Record<number, string[]> = {
  0: ['eaf47f7a', '3474597d', '97f6ec61', '2aa671e3', '618fa871', '7ac03d1a', '6749f345', '83493121', 'abd880ac', 'b52c0c36'],
  1: ['5ee13aa4', '02bd1648', '7241aec1', '5469dd44', '443a13a1', 'dc84fdaa', '719f21a5', '11cf8a26', 'd7f7e372', '1db3e13e'],
  2: ['ce16c98b', 'd57b67cb', '29ec738b', 'c38a7350', '8d5af761', '7346433c', '77690be0', 'a0515e6f', 'd84c42a0', '637b7b57'],
};

describe('comportements des promeneurs : simulation inchangée (T59c)', () => {
  for (const seed of [0, 1, 2]) it(`graine ${seed}, ${S} s`, async () => {
    const got = await run(seed, S);
    expect(got).toEqual(GOLD[seed]);
  });
  it('la simulation exerce chaque comportement', () => {
    for (const k of Object.keys(ACT) as (keyof typeof ACT)[]) expect(ACT[k], k).toBeGreaterThan(0);
  });
});
