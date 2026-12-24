// T34 : fluidité des premières secondes. Vraie boucle d'animation (mode « #boucle »), vrai bouton de démarrage.
// 1) Toucher après le préchauffage : rien de neuf au GPU après le départ — programmes de nuanceurs (gl.linkProgram), textures
//    (texStorage2D/3D, texImage2D/3D), tampons de géométrie (bufferData) — par phase : marche et regard, coup de poing, coup de pied,
//    émote, prise sur un promeneur, câlin, voiture, concert, camion à crêpes, ballon, effets et mobilier, tour de la place (grille
//    de 30 m). Intervalle entre images sur 0–5 s, 5–10 s et 10–20 s (marche en rond : mêmes vues) ; à-coups = images à plus de 2 × la médiane de 10–20 s.
// 2) Toucher dès que la page répond (avant la fin du préchauffage) : l'indicateur de chargement s'affiche, le jeu part seul et
//    une seule fois, l'indicateur disparaît, et rien de neuf au GPU ensuite. Captures : qa/t34-chargement.png, qa/t34-depart.png.
// 3) Relecture T34 : la finesse est calibrée avant le départ (au toucher, elle vaut le niveau calibré) ; l'ombre coupée par le
//    garde-fou ne lie aucun programme et ne crée aucun état de rendu ; attente bornée (constructions différées qui ne finissent
//    jamais : départ au bout de 10 s ; construction qui lève une erreur : départ normal) ; calibrage à horloge simulée (facteur
//    d'échelle 2, coût d'image 6 + 9 r² ms) : niveau exact, essais exacts, puis reprise à la visite suivante (localStorage).
// États de rendu : à chaque appel de dessin, signature programme × cible × mélange × masque de couleur × topologie × disposition des
// attributs (clé approchée d'un état de pipeline Metal) ; une signature neuve en jeu = un état que le pilote crée au premier dessin.
// Usage : node test/demarrage.mjs [index.html] [--attente=ms sur l'écran d'accueil une fois le jeu prêt (ou 25 s au plus), défaut 1000] [--garde] [--sans-tot] [--partie=1|2|3]
//  --garde : garde-fou de fluidité laissé actif après le départ (sinon coupé : coût d'image à réglages constants)
// Sort en erreur si un contrôle échoue. Temps : à comparer seulement entre constructions mesurées sur la même machine et le même rendu.
// (T85) Sur Mac, puce graphique : en rendu logiciel, sur une machine chargée, des images de 0,5 à 2 s à rappel de 8 ms faisaient échouer
// les contrôles d'images longues sans que le jeu y soit pour rien ; sur la puce, médiane 16,7 ms, donc une image de plus de 50 ms
// se voit dans les phases sans charge. Le garde-fou n'agit que sur une cadence manquée : `window.__lent` occupe le processeur le temps de le faire agir.
// Pendant la coupure d'ombre (`__lent` = 25 ms par image), la médiane monte à ~27 ms : le contrôle « image la plus longue ≤ 3 × médiane »
// ne voit alors qu'un à-coup de plus de ~81 ms (un arrêt de 50 ms passe, T86 : limite conservée, pas de seuil absolu fragile sur machine chargée).
import { lancer } from './navigateur.mjs';
import { compteurGPU, hook, images, marche, phasesJeu } from './gl-compte.mjs';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) ?? process.cwd() + '/dist/index.html';
const opt = n => args.find(a => a.startsWith('--' + n + '='))?.split('=')[1];
const ATTENTE = +(opt('attente') ?? 1000), GARDE = args.includes('--garde'), PARTIE = args.includes('--sans-tot') ? '1' : opt('partie') ?? '';
const b = await lancer();
// ms de processeur ajoutées à chaque image pendant que le garde-fou doit agir
const LENT = 25;
const ctls = []; const ctl = (nom, ok, detail = '') => { ctls.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${nom}${detail ? ' — ' + detail : ''}`); };
async function page({ echelle = 1, hash = '#boucle', faux = false, acoup = false, ctx = null, avant = null } = {}) {
  ctx ??= await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: echelle, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), errs = [], avis = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning') avis.push(m.text()); });
  await p.addInitScript(hook, { faux, acoup }); if (avant) await p.addInitScript(avant);
  const t0 = Date.now(); await p.goto('file://' + file + hash); await p.waitForFunction(() => window.__game);
  const { snap, phase } = compteurGPU(p, ctl);
  return { p, errs, avis, ctx, charge: Date.now() - t0, snap, phase, g: f => p.evaluate(f), wait: ms => p.waitForTimeout(ms) };
}
const indic = p => p.evaluate(() => { const e = document.getElementById('charge'); return !!e && getComputedStyle(e).display !== 'none'; });

// --- 1) toucher après le préchauffage ---
if (!PARTIE || PARTIE === '1') {
  const { p, errs, charge, snap, phase, g, wait } = await page();
  await p.waitForFunction(() => window.__game.pret?.() ?? true, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(ATTENTE);
  const pretAvant = await g(() => window.__game.pret?.() ?? null), avant = await snap();
  const delai = await g(() => { const m = n => performance.getEntriesByName(n)[0]?.startTime; return m('obelisque:pret') === undefined ? null : Math.round(m('obelisque:pret') - m('obelisque:fin')); });
  await g(() => document.getElementById('go').click());
  const auToucher = { parti: await g(() => window.__game.started()), indicateur: await indic(p), perf: await g(() => window.__game.perfEtat()) };
  await p.waitForFunction(() => window.__game.started(), null, { timeout: 120000 });
  const tStart = await g(() => performance.now());
  if (!GARDE) await g(() => window.__game.garde(false));
  console.log(`construction ${file.split('/').slice(-2).join('/')} ; page prête aux tests en ${charge} ms ; préchauffage fini ${delai === null ? '?' : delai + ' ms'} après la fin du script ; avant le toucher (${ATTENTE} ms d'écran d'accueil une fois prêt) : ${avant.prog} programmes liés, ${avant.tex} textures allouées, ${avant.buf} tampons`);
  ctl('toucher après le préchauffage : le jeu part tout de suite, sans indicateur', pretAvant === true && auToucher.parti && !auToucher.indicateur, JSON.stringify({ pret: pretAvant, ...auToucher }));
  // finesse calibrée avant le toucher : le niveau du toucher est celui du calibrage, qui a tenu la cible à son dernier essai à ce niveau
  // ou est le plus grossier ; 7 essais et 4,5 s au plus ; ni l'ombre ni la foule ne sont touchées avant le départ
  { const c = auToucher.perf.calib, tenu = c?.essais.filter(e => e[0] === c.finesse).pop();
    ctl('finesse calibrée avant le départ : niveau posé d\'un coup, ombre et foule intactes, un seul départ', !!c && auToucher.perf.pixelRatio === c.finesse && c.essais.length >= 1 && c.essais.length <= 7 && c.ms <= 4500 && (c.bride || c.finesse === 0.75 || (!!tenu && tenu[1] >= 50)) && c.essais.filter(e => e[0] > c.finesse).every(e => e[1] < 50) && auToucher.perf.shadowsOn && auToucher.perf.crowdShown === 36 && auToucher.perf.departs === 1, JSON.stringify(auToucher.perf)); }
  await phase('marche et regard, 0-10 s', () => marche(p, 10000));
  await phase('marche et regard, 10-20 s', () => marche(p, 10000));
  const tFin = await g(() => performance.now());
  const res = await p.evaluate(([tStart, tFin]) => {
    const f = window.__f.filter(e => e[0] >= tStart && e[0] <= tFin), dt = f.slice(1).map((e, i) => [e[0] - tStart, e[0] - f[i][0], e[1]]);
    const q = (s, k) => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1) : 0, tri = v => v.slice().sort((x, y) => x - y);
    const ref = q(tri(dt.filter(e => e[0] >= 10000).map(e => e[1])), 0.5);
    const st = (a, b) => { const v = dt.filter(e => e[0] >= a && e[0] < b), iv = tri(v.map(e => e[1])), cb = tri(v.map(e => e[2]));
      return { images: v.length, med: q(iv, 0.5), p95: q(iv, 0.95), max: q(iv, 1), acoups: v.filter(e => e[1] > 2 * ref).length, rappelMed: q(cb, 0.5), rappelMax: q(cb, 1) }; };
    return { '0-5 s': st(0, 5000), '5-10 s': st(5000, 10000), '10-20 s': st(10000, 20000), premieres: dt.slice(0, 6).map(e => +e[2].toFixed(1)), gros: dt.filter(e => e[0] < 10000 && e[1] > 1.6 * ref).map(e => [Math.round(e[0]), Math.round(e[1]), Math.round(e[2])]) };
  }, [tStart, tFin]);
  for (const k of ['0-5 s', '5-10 s', '10-20 s']) { const r = res[k]; console.log(`  ${k.padEnd(8)} ${String(r.images).padStart(4)} images ; intervalle méd ${r.med} p95 ${r.p95} max ${r.max} ms ; à-coups ${r.acoups} ; rappel méd ${r.rappelMed} max ${r.rappelMax} ms`); }
  console.log(`  MESURE ${JSON.stringify({ '0-5': res['0-5 s'], '5-10': res['5-10 s'], '10-20': res['10-20 s'] })}`);
  console.log(`  rappel des 6 premières images (ms) : ${JSON.stringify(res.premieres)}`);
  console.log(`  images à plus de 1,6 × la médiane dans les 10 premières s [instant, intervalle, rappel] : ${JSON.stringify(res.gros)}`);
  ctl('premières 5 s : aucune image à plus de 3 × la médiane du régime établi', res['0-5 s'].max <= 3 * res['10-20 s'].med, `max ${res['0-5 s'].max} ms contre médiane ${res['10-20 s'].med} ms en régime établi (10-20 s)`);
  await phasesJeu({ p, g, wait, phase });
  // Garde-fou laissé agir (en émulation la cible n'est jamais tenue : il coupe l'ombre dynamique au bout de 3 s) : aucun programme, aucun
  // état de rendu neuf, aucune image longue ; appels de dessin et triangles en moins ; ombre remise : rien de lié non plus
  await g(() => window.__game.setWalker({ x: 0, y: -30, vx: 0, vy: 0, h: 1.57 }, 1.57)); await wait(1500); await images(p, 3);
  const ombre = { avec: await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }) };
  const tO = await g(() => performance.now());
  await phase('ombre coupée par le garde-fou', async () => { await p.evaluate(n => { window.__lent = n; window.__game.garde(true); }, LENT); try { await p.waitForFunction(() => !window.__game.perfEtat().shadowsOn, null, { timeout: 60000 }); } catch { return false; }
    await g(() => window.__game.garde(false)); await images(p, 3); ombre.sans = await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }); return true; });
  { const iv = await p.evaluate(tO => { window.__lent = 0; let vue = -1; const f = window.__f.filter(e => e[0] >= tO && e[2] !== vue && (vue = e[2], true)), d = f.slice(1).map((e, i) => e[0] - f[i][0]).sort((x, y) => x - y); return { med: d[d.length >> 1], max: d[d.length - 1] }; }, tO);
    ctl('ombre coupée : moins d\'appels de dessin et de triangles, aucune image longue (≤ 3 × la médiane)', ombre.sans && ombre.sans.dc < ombre.avec.dc && ombre.sans.tri < ombre.avec.tri && iv.max <= 3 * iv.med, `${ombre.avec.dc} → ${ombre.sans?.dc} appels, ${ombre.avec.tri} → ${ombre.sans?.tri} triangles ; image la plus longue ${Math.round(iv.max)} ms, médiane ${Math.round(iv.med)} ms`); }
  await phase('ombre remise', async () => { await g(() => window.__game.world.setShadows(true)); await images(p, 3); const r = await g(() => { const r = window.__game.renderer.info.render; return { dc: r.calls, tri: r.triangles }; }); ombre.remise = r; return r.dc > ombre.sans.dc && r.tri - ombre.sans.tri >= 0.8 * (ombre.avec.tri - ombre.sans.tri); });
  console.log(`  ombre remise : ${ombre.remise?.dc} appels, ${ombre.remise?.tri} triangles`);
  const fin = await snap();
  console.log(`  fin de partie : ${fin.prog} programmes liés (${fin.live} vivants), ${fin.tex} textures allouées (${fin.mem} vivantes), ${fin.buf} tampons ; préchauffage : ${JSON.stringify(await g(() => window.__game.chauffe?.() ?? null))} ; garde-fou : ${JSON.stringify(await g(() => window.__game.perfEtat()))}`);
  // T60 : rapport à copier ; un toucher bref sur le compteur de pièces n'ouvre rien, un appui d'une seconde ouvre le texte
  { const panneau = () => g(() => { const e = document.getElementById('rapport'); return !!e && getComputedStyle(e).display !== 'none'; });
    const c = await p.locator('#coins').boundingBox(), x = c.x + c.width / 2, y = c.y + c.height / 2; await p.mouse.move(x, y);
    const toucher = async n => { for (let i = 0; i < n; i++) { await p.mouse.down(); await p.mouse.up(); } };
    // un appui long, puis quatre touchers : rien ; le cinquième ouvre
    await p.mouse.down(); await wait(1500); await p.mouse.up(); await toucher(4); const bref = await panneau();
    await toucher(1); const long = await panneau();
    const texte = long ? await g(() => document.querySelector('#rapport textarea').value) : '';
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    if (long) await p.getByRole('button', { name: 'COPIER LE RAPPORT' }).click();
    // la copie est asynchrone (presse-papiers) : on attend que le bouton l'ait dite, faite ou refusée
    if (long) await p.waitForFunction(() => document.querySelector('#rapport button').textContent !== 'COPIER LE RAPPORT', null, { timeout: 15000 }).catch(() => {});
    const bouton = long ? await g(() => document.querySelector('#rapport button').textContent) : '';
    const manque = ['version ', 'dpr ', 'calibrage : x', 'essais (finesse:i/s)', 'changements :', 'cadence : ', 'dessins ', 'triangles ', 'photos HD', 'prêt ', 'erreurs : '].filter(m => !texte.includes(m));
    ctl('rapport iPhone : rien après un appui long et quatre touchers, texte complet au cinquième, copié, moins de 6 ko', !bref && long && !manque.length && texte.length < 6000 && bouton === 'COPIÉ', `bref ${bref}, long ${long}, manque ${manque}, ${texte.length} caractères, bouton « ${bouton} »`);
    console.log(texte);
    // en solo la partie attend derrière le rapport
    const temps = () => g(() => window.__game.cars.length && JSON.stringify([window.__game.ai?.[0]?.st, window.__game.peds?.[0]?.st]));
    const avantP = await temps(); await wait(1500); const apresP = await temps();
    ctl('rapport iPhone : en solo la partie attend (voiture et promeneur immobiles)', long && avantP === apresP && avantP.length > 10, `${avantP}`.slice(0, 120));
    if (long) await p.getByRole('button', { name: 'FERMER' }).click();
    await wait(1500); ctl('rapport iPhone : fermé, la partie reprend', (await temps()) !== apresP);
    ctl('rapport iPhone : FERMER le retire', !(await panneau()));
  }
  ctl('aucune erreur de page (1)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await p.context().close();
}

// --- 2) toucher avant la fin du préchauffage ---
if (!PARTIE || PARTIE === '2') {
  const { p, errs, phase, g } = await page();
  const t = await g(() => { const G = window.__game, pret = G.pret?.() ?? null; window.__gel = true; document.getElementById('go').click(); const e = document.getElementById('charge'), a = e?.firstElementChild?.nextElementSibling?.getAnimations?.()[0] ?? e?.querySelector('div')?.getAnimations?.()[0];
    return { pret, parti: G.started(), indicateur: !!e && getComputedStyle(e).display !== 'none', texte: e?.textContent ?? '', t: performance.now(), anneau: a ? a.constructor.name + ' ' + a.animationName + ' ' + a.playState : 'aucune animation' }; });
  ctl('anneau de l\'indicateur : animation CSS (@keyframes) en cours', t.anneau === 'CSSAnimation charge-tour running', t.anneau);
  await p.screenshot({ path: process.cwd() + '/../qa/t34-chargement.png' });
  const fige = { indicateur: await indic(p), parti: await g(() => window.__game.started()) };
  await g(() => { window.__gel = false; window.__tDegel = performance.now(); });
  await g(() => document.getElementById('go')?.click());   // second toucher pendant l'attente : toujours un seul départ
  ctl('toucher avant la fin du préchauffage : indicateur affiché (encore à la capture), jeu pas encore parti', t.pret === false && !t.parti && t.indicateur && /Chargement/.test(t.texte) && fige.indicateur && !fige.parti, JSON.stringify({ ...t, capture: fige }));
  let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 60000 }); } catch { parti = false; }
  const apres = await g(() => ({ dt: Math.round(performance.now() - performance.getEntriesByName('obelisque:fin')[0].startTime), pret: window.__game.pret?.() ?? null, accueil: getComputedStyle(document.getElementById('start')).display }));
  ctl('le jeu part seul une fois prêt, l\'indicateur et l\'accueil disparaissent', parti && apres.pret === true && !(await indic(p)) && apres.accueil === 'none', `prêt ${await g(() => Math.round(performance.getEntriesByName('obelisque:pret')[0].startTime - window.__tDegel))} ms après la reprise de la page (constructions différées finies d'une traite, puis préchauffage)`);
  await p.waitForTimeout(600); await p.screenshot({ path: process.cwd() + '/../qa/t34-depart.png' });   // caméra du jeu, juste après le départ
  { const e = await g(() => window.__game.perfEtat()), dt = await g(() => Math.round(performance.getEntriesByName('obelisque:pret')[0].startTime - window.__tDegel));
    // (machine très chargée : au-delà de 10 s d'attente, le départ est forcé sans calibrage, c'est le comportement voulu)
    ctl('toucher tôt : finesse calibrée derrière l\'indicateur avant le départ, un seul départ malgré deux touchers', (dt >= 9500 || (!!e.calib && e.pixelRatio === e.calib.finesse)) && e.departs === 1, `${dt} ms d'attente ; ${JSON.stringify(e)}`); }
  // garde-fou laissé actif : en émulation il coupe l'ombre au bout de 3 s, sans rien lier
  await phase('toucher tôt, garde-fou actif, marche et regard 16 s', async () => { await p.evaluate(n => { window.__lent = n; }, LENT); await marche(p, 16000); return await g(() => { window.__lent = 0; return !window.__game.perfEtat().shadowsOn; }); });
  ctl('aucune erreur de page (2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await p.context().close();   // sinon cette partie continue de tourner et ralentit les pages suivantes
}
// --- 3) attente bornée, erreur dans une construction différée, calibrage à horloge simulée ---
if (!PARTIE || PARTIE === '3') {
  { // les constructions différées ne finissent jamais (« #boucle-fige ») : SOLO touché, indicateur, départ quand même au bout de 10 s
    const { p, errs, avis, g } = await page({ hash: '#boucle-fige' });
    await p.waitForTimeout(1500); await g(() => { window.__tTouche = performance.now(); document.getElementById('solo').click(); });
    const pendant = { indicateur: await indic(p), parti: await g(() => window.__game.started()) };
    await p.waitForTimeout(8000); const a8 = await g(() => window.__game.started());
    let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 15000 }); } catch { parti = false; }
    const dt = await g(() => Math.round((performance.getEntriesByName('obelisque:pret')[0]?.startTime ?? 1e9) - window.__tTouche)), e = await g(() => window.__game.perfEtat());
    ctl('attente bornée : sans fin de préchauffage, le jeu part quand même entre 9,9 et 10,5 s après le toucher, une fois, indicateur retiré', pendant.indicateur && !pendant.parti && !a8 && parti && dt >= 9900 && dt <= 10500 && !(await indic(p)) && e.departs === 1 && avis.some(a => /Chargement trop long/.test(a)), `départ ${dt} ms après le toucher ; ${JSON.stringify({ pendant, a8, departs: e.departs, avis: avis.length })}`);
    ctl('aucune erreur de page (3)', errs.length === 0, errs.slice(0, 3).join(' | '));
    await p.context().close(); }
  { // une construction différée lève une erreur (computeBoundingSphere des maillages instanciés saboté une fois, dès que la page répond ; la construction des figures en est un appelant) : erreur notée, le jeu est prêt et part
    const { p, errs, g } = await page();
    const reste = await g(() => { const G = window.__game, im = G.scene.children.find(c => c.isInstancedMesh), P = Object.getPrototypeOf(im), cbs = P.computeBoundingSphere; P.computeBoundingSphere = function (...a) { P.computeBoundingSphere = cbs; window.__panne = true; throw new Error('panne voulue'); }; return G.pret(); });
    await g(() => { window.__tTouche = performance.now(); document.getElementById('go').click(); });
    let parti = true; try { await p.waitForFunction(() => window.__game.started(), null, { timeout: 30000 }); } catch { parti = false; }
    const e = await g(() => ({ ...window.__game.perfEtat(), panne: window.__panne === true, dt: Math.round((performance.getEntriesByName('obelisque:pret')[0]?.startTime ?? 1e9) - window.__tTouche) }));
    ctl('construction différée en erreur : erreur notée, le jeu part quand même, calibré, une fois', reste === false && e.panne && errs.some(x => /panne voulue/.test(x)) && parti && (!!e.calib || e.dt >= 9500) && e.departs === 1 && !(await indic(p)), JSON.stringify({ pretAuSabotage: reste, panne: e.panne, erreurs: errs.map(x => x.slice(0, 400)), parti, dt: e.dt, departs: e.departs, calib: e.calib, indicateur: await indic(p) }));
    await p.context().close(); }
  { // calibrage à horloge simulée, facteur d'échelle 2 : coût 6 + 9 r² ms, donc 1,125 tient (57 i/s) et 1,25 non (49,8 i/s)
    const lire = async P => { await P.p.waitForFunction(() => window.__game.pret(), null, { timeout: 120000 }); return P.g(() => ({ ...window.__game.perfEtat(), memo: localStorage.getItem('obelisque.finesse') })); };
    const P1 = await page({ echelle: 2, faux: true }), e1 = await lire(P1);
    ctl('calibrage simulé (première visite, départ à x2) : essais 2 · 0,75 · 1,375 · 1,125 · 1,25 puis 2 à nouveau, finesse 1,125 retenue', JSON.stringify(e1.calib?.essais.map(e => e[0])) === '[2,0.75,1.375,1.125,1.25,2]' && e1.pixelRatio === 1.125 && e1.memo === '1.125', JSON.stringify(e1));
    await P1.p.close();
    const P2 = await page({ echelle: 2, faux: true, ctx: P1.ctx }), e2 = await lire(P2);
    ctl('visite suivante : part du niveau retenu (1,125 tient), essaie le plus fin puis par moitiés (2 · 1,625 · 1,375 · 1,25 ne tiennent pas), reste à 1,125', JSON.stringify(e2.calib?.essais.map(e => e[0])) === '[1.125,2,1.625,1.375,1.25,2]' && e2.pixelRatio === 1.125 && e2.memo === '1.125', JSON.stringify(e2));
    await P2.p.close();
    const P3 = await page({ echelle: 2, faux: true, ctx: P1.ctx, avant: () => { if (!sessionStorage.getItem('fait')) { sessionStorage.setItem('fait', '1'); localStorage.setItem('obelisque.finesse', '1d'); } } }), e3 = await lire(P3);
    // (flou, 20 déc.) le cliquet « d » est retiré : un ancien « 1d » n'est qu'un point de départ, la recherche va jusqu'au plus fin
    ctl('ancien niveau « 1d » (descente en jeu) : point de départ seulement, la visite cherche plus fin et retrouve 1,125', JSON.stringify(e3.calib?.essais.map(e => e[0])) === '[1,2,1.5,1.25,1.125,2]' && e3.pixelRatio === 1.125 && e3.memo === '1.125', JSON.stringify(e3));
    await P3.p.close();
    const P4 = await page({ echelle: 1, faux: true, acoup: [9, 40] }), e4 = await lire(P4);
    ctl('un à-coup isolé (+40 ms, une image sur neuf, au plus un par essai) pendant le calibrage (x1 : 15 ms, 66 i/s) : non compté, x1 tient', JSON.stringify(e4.calib?.essais.map(e => e[0])) === '[1]' && e4.pixelRatio === 1, JSON.stringify(e4));
    await P4.p.close();   // une page restée ouverte continue de dessiner et affame la suivante (plus de 120 s au lieu de 45 en rendu logiciel)
    const P5 = await page({ echelle: 1, faux: true, acoup: [4, 25] }), e5 = await lire(P5);
    ctl('à-coups répétés (+25 ms une image sur quatre, 47 i/s en moyenne à x1) : tous comptés, x1 ne tient pas, 0,875 retenu', JSON.stringify(e5.calib?.essais.map(e => e[0])) === '[1,0.75,0.875,1]' && e5.pixelRatio === 0.875, JSON.stringify(e5));
    await P5.ctx.close();
    await P4.ctx.close();
    ctl('aucune erreur de page (calibrage simulé)', P1.errs.length + P2.errs.length + P3.errs.length + P4.errs.length + P5.errs.length === 0, [...P1.errs, ...P2.errs, ...P3.errs, ...P4.errs, ...P5.errs].slice(0, 3).join(' | '));
    await P1.ctx.close(); }
}
await b.close();
const bad = ctls.filter(x => !x).length;
console.log(`${ctls.length - bad}/${ctls.length} contrôles`);
process.exit(bad ? 1 : 0);
