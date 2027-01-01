// T1323 : le jeu du pigeon côté téléphone. On est perché sur la branche d'un platane de la rue de Maubeuge ; la règle est dans shared/pigeon.ts,
// les formes dans pigeon-modele.ts, les sons dans audio-pigeon.ts. Ici : l'écran (deux commandes, score, aide, carte), l'œil, et ce qu'on voit
// bouger. Tout se construit à l'entrée, écran noir, et se défait à la sortie ; rien n'est alloué par image entre les deux.
import * as THREE from 'three';
import { A, ACCROUPI, ABRI, ARRET, appuyer, avancer, BRANCHE_Z, CLE_RECORD_PIGEON, COMBO_MAX, COUPS, COUPS_GARDES, FACADE, flaner, lireRecordPigeon, nouvellePartie, noterRecord, PARAPLUIE, PASSANTS, REACTION, recommencer, restant, SOL, SUR_TETE, SUR_TOILE, V, versRue, type Partie } from '@shared/pigeon';
import { REAC_PROTEGE, REAC_PROTESTE, REAC_SURSAUT } from '@shared/comportements/reaction-genres';
import { groundSmooth } from '@shared/world';
import { ecrase, fin as sonFin, lache, pousse, rale, roucoule } from '../audio-pigeon';
import { rng, vcSmooth } from '../decor/outils';
import { penteVue } from '../decor/pente';
import { matierePhares } from '../decor/phares';
import { viserSujet } from '../decor/efface';
import { readStick, touchesTenues } from '../input';
import { placeDe } from '../personnages/sosies';
import { B } from '../personnages/squelette';
import { HAUTS_REPLI } from '../personnages/tenues';
import { brancheGeo, COU, CROUPION, dessus, feuillageGeo, goutteGeo, parapluieGeo, pigeonGeo, tacheGeo } from '../pigeon-modele';
import { nowMs } from './etat';
import { montrerCarte, type Carte } from './carte-resultat';
import { icone } from './icones';
import { bloc, t } from './langue';
import { camera, people, scene, SLOT_ME, SLOT_PED } from './monde';
import { EPREUVE_PIGEON } from '@shared/records';
import { filmPigeon, noterAppui, noterAttente, noterCote, preuvePigeon, reprendreFilmPigeon } from '@shared/trace/jeux';
import { envois, noterJeu } from './records';
import { enPigeon, fixerPigeon, PREMIERE } from './pigeon-etat';
import { posee } from './poses';
import { cacherPassants } from './vie-zones';

// ------------------------------------------------------------------ écran
const STYLE = `body.pigeon #rotate{display:none!important}body.pigeon .pedal:not(#pigeon-lacher),body.pigeon #emote,body.pigeon #coins,body.pigeon #tag{display:none!important}
#pigeon-ecran{display:none;position:fixed;inset:0;z-index:4;pointer-events:none;color:#fff;font-weight:800;text-shadow:0 1px 3px rgba(0,0,0,.75)}body.pigeon:not(.passage) #pigeon-ecran{display:block}
#pigeon-haut{position:absolute;left:calc(14px + var(--sl));top:calc(10px + var(--st));text-align:left;font-variant-numeric:tabular-nums}
#pigeon-haut b{display:block;font-size:34px;line-height:1}#pigeon-haut span{display:block;font-size:15px;margin-top:3px}#pigeon-haut em{display:inline-block;min-height:22px;font-style:normal;font-size:19px;color:#ffd34d;transform-origin:0 50%}
#pigeon-haut em.bat{animation:pgBat .3s}@keyframes pgBat{0%{transform:scale(1.7)}100%{transform:none}}
#pigeon-haut .presse{color:#ffb0a0}
#pigeon-quitter{position:absolute;right:calc(12px + var(--sr));top:calc(10px + var(--st));pointer-events:auto;border:1px solid #fff6;border-radius:999px;background:rgba(14,20,32,.72);color:#fff;font:700 13px inherit;font-family:inherit;padding:11px 16px;touch-action:none}
#pigeon-lacher{display:none;right:calc(18px + var(--sr));bottom:calc(30px + var(--sb));width:104px;height:104px;font-size:9px;--d:90px;--c:rgba(94,112,140,.96);pointer-events:auto}
#pigeon-lacher.la{display:flex}#pigeon-lacher.vide{opacity:.5}
#pigeon-ventre{position:absolute;right:calc(18px + var(--sr));bottom:calc(138px + var(--sb));width:104px;display:flex;justify-content:center;gap:7px}
#pigeon-ventre i{width:20px;height:9px;border-radius:5px;background:rgba(14,20,32,.6);overflow:hidden;box-shadow:0 0 0 1px #fff8}#pigeon-ventre s{display:block;height:100%;background:#fff;transform-origin:left}
.pigeon-pts{position:absolute;left:0;top:0;opacity:0;font-size:25px;white-space:nowrap;will-change:transform}.pigeon-pts span{display:block;transform:translate(-50%,-50%)}
.pigeon-pts.va{animation:pgPts 1.1s ease-out forwards}@keyframes pgPts{0%{opacity:0;margin-top:0}12%{opacity:1;margin-top:-16px}70%{opacity:1}100%{opacity:0;margin-top:-58px}}
.pigeon-pts.or{color:#ffd34d;font-size:31px}.pigeon-pts.peu{font-size:17px;color:#dfe5ee}
#pigeon-aide{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;box-sizing:border-box;width:min(310px,82vw);max-height:calc(100% - 20px);overflow:auto;padding:16px 18px;border-radius:18px;background:rgba(14,20,32,.9);text-align:center;text-shadow:none;font-weight:600;font-size:15px;line-height:1.35;pointer-events:auto}
#pigeon-aide p{margin:8px 0;text-align:start}
#pigeon-aide button{margin-top:10px;padding:13px 18px;border:0;border-radius:12px;font:800 14px inherit;font-family:inherit;color:#fff;background:#d7343c;touch-action:none}
#pigeon-voile{position:absolute;inset:0;background:#10131a;opacity:0}#pigeon-voile.va{animation:pgVoile .45s}@keyframes pgVoile{0%{opacity:1}100%{opacity:0}}
@media (max-height:430px){#pigeon-aide{padding:10px 18px;font-size:13px}#pigeon-aide p{margin:4px 0}}`;
const HTML = (): string => `<div id="pigeon-voile"></div>${'<div class="pigeon-pts"><span></span></div>'.repeat(5)}<div id="pigeon-haut"><b>0</b><span></span><em></em></div><button type="button" id="pigeon-quitter">${t('quitter')}</button><div id="pigeon-ventre">${'<i><s></s></i>'.repeat(COUPS)}</div><button type="button" id="pigeon-lacher" class="pedal" aria-label="${t('pigeonLacherAria')}">${icone('fiente')}<b>${t('pigeonLacher')}</b></button><div id="pigeon-aide"></div>`;
let ecran: HTMLElement | null = null, voile: HTMLElement, eScore: HTMLElement, eTemps: HTMLElement, eCombo: HTMLElement, bouton: HTMLElement, aide: HTMLElement, sortie: HTMLElement, eVentre: HTMLElement, pips: HTMLElement[], bulles: HTMLElement[];
/** L'écran du jeu naît à la première entrée, pas avec la page. */
function monter(): void {
  if (ecran) return;
  const style = document.createElement('style'); style.textContent = STYLE; document.head.append(style);
  const e = ecran = document.createElement('div'); e.id = 'pigeon-ecran'; e.innerHTML = HTML(); document.body.append(e);
  const un = (q: string): HTMLElement => e.querySelector<HTMLElement>(q)!, tous = (q: string): HTMLElement[] => Array.from(e.querySelectorAll<HTMLElement>(q));
  voile = un('#pigeon-voile'); eScore = un('#pigeon-haut b'); eTemps = un('#pigeon-haut span'); eCombo = un('#pigeon-haut em'); bouton = un('#pigeon-lacher'); aide = un('#pigeon-aide'); sortie = un('#pigeon-quitter'); eVentre = un('#pigeon-ventre');
  pips = tous('#pigeon-ventre s'); bulles = tous('.pigeon-pts');
  appui(bouton, lacher); appui(sortie, () => partir());
}
/** Un appui : `pointerdown`, hors du registre des actions, que le verrou rend sourd. */
const appui = (e: HTMLElement, fait: () => void): void => e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); fait(); });
const relance = (e: HTMLElement, classe: string): void => { e.classList.remove(classe); void e.offsetWidth; e.classList.add(classe); };

type Etape = 'aide' | 'jeu' | 'fin';
let etape: Etape = 'aide', p: Partie | null = null, graine = 1, lu = 0, repos = 0, tenu = true;
/** La carte de fin, tant qu'elle est ouverte. */
let carte: Carte | null = null;
function fermerCarte(): void { carte?.fermer(); carte = null; }
let partir: () => void = () => {};
// T1370 : les gestes de la manche, la preuve du score envoyé au tableau de tous
const film = filmPigeon();
/** `quitter` : ce que fait QUITTER (jeu/passage.ts : l'écran s'éteint, on ressort de la cabine). */
export function brancherPigeon(quitter: () => void): void { partir = quitter; }

const garde = () => { let s: string | null = null; try { s = localStorage.getItem(CLE_RECORD_PIGEON); } catch { /* privé */ } return lireRecordPigeon(s); };
const garder = (r: ReturnType<typeof garde>): void => { try { localStorage.setItem(CLE_RECORD_PIGEON, JSON.stringify(r)); } catch { /* privé */ } };
function aller(e: Etape): void {
  etape = e; aide.style.display = e === 'aide' ? 'block' : 'none'; sortie.style.display = e === 'fin' ? 'none' : 'block'; bouton.classList.toggle('la', e === 'jeu'); eVentre.style.display = e === 'jeu' ? 'flex' : 'none';
  // le doigt qui martelait LÂCHER ne valide pas la carte qui vient de paraître
  repos = e === 'fin' ? 0.6 : 0; tenu = true;
}
function aider(): void {
  aide.innerHTML = [1, 2, 3].map(k => `<p>${t(`pigeonAide${k as 1 | 2 | 3}`)}</p>`).join('') + `<button type="button">${t('pigeonPartir')}</button>`;
  appui(aide.querySelector('button')!, commencer); aller('aide');
}
function commencer(): void {
  if (!p || repos > 0) return;
  const r = garde(); if (!r.vu) garder({ ...r, vu: true });
  if (etape === 'fin') { recommencer(p, ++graine); reprendreFilmPigeon(film); oublier(); relance(voile, 'va'); }
  fermerCarte(); aller('jeu'); roucoule(0.8);
}
function conclure(): void {
  const avant = garde(), fin = p!; garder(noterRecord(avant, fin).r); sonFin(); fermerCarte();
  carte = montrerCarte({
    jeu: t('cartePigeon'), lieu: 'Rue de Maubeuge', mesure: 'points', sens: 'haut', score: fin.score, legende: t('carteScore'),
    absolu: noterJeu(EPREUVE_PIGEON, fin.score, preuvePigeon(film, fin)), perso: avant.joue ? avant.score : null,
    details: [{ nom: t('pigeonTetes'), valeur: String(fin.tetes) }, { nom: t('pigeonEpaules'), valeur: String(fin.epaules) }, { nom: t('pigeonSerie'), valeur: bloc(`×${Math.max(1, fin.meilleur)}`) }],
  }, { boutons: [{ texte: t('rejouerSki'), principal: true, fait: () => { repos = 0; commencer(); } }, { texte: t('quitter'), fait: () => partir() }] });
  aller('fin');
}
function lacher(): void { if (etape === 'jeu' && p && appuyer(p)) { noterAppui(film); pousse(); relacher = false; } }

// ------------------------------------------------------------------ objets
interface Objets { groupe: THREE.Group; corps: THREE.InstancedMesh; tete: THREE.InstancedMesh; queue: THREE.InstancedMesh; pattes: THREE.InstancedMesh; feuilles: THREE.InstancedMesh; gouttes: THREE.InstancedMesh; taches: THREE.InstancedMesh; toiles: THREE.InstancedMesh[]; ombre: THREE.Mesh; ombreMat: THREE.MeshBasicMaterial }
let o: Objets | null = null;
const TACHES_N = 14, TACHE_S = 14, TOILES = [0x8c2f2a, 0x24405f, 0x2f5d46, 0x2a2b31, 0xc08a2e];
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), C0 = new THREE.Matrix4(), R0 = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), S = new THREE.Vector3(), xy = { x: 0, y: 0 };
const CAP_V = Math.atan2(V.y, V.x), CAP_A = Math.atan2(A.y, A.x);
/** Hauteur du trottoir (m), lue une fois à l'entrée. */
let sol = 0;
const lieu = (s: number, d: number, z: number, out: THREE.Vector3): THREE.Vector3 => { versRue(s, d, xy); return out.set(xy.x, sol + z, -xy.y); };
function construire(): Objets {
  const groupe = new THREE.Group(), g = pigeonGeo();
  const inst = (nom: string, geo: THREE.BufferGeometry, n: number): THREE.InstancedMesh => { const m = new THREE.InstancedMesh(geo, vcSmooth, n); m.name = 'pigeon-' + nom; m.frustumCulled = false; m.userData.devant = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0)); groupe.add(m); return m; };
  versRue(0, 0, xy); sol = groundSmooth(xy.x, xy.y);
  const branche = inst('branche', brancheGeo(), 1); branche.setMatrixAt(0, M.makeRotationY(CAP_A).setPosition(lieu(0, 0, BRANCHE_Z, P0)));
  // l'ombre à l'aplomb : un disque au bord fondu ; la matière des phares, donc son programme ; seul le mélange change, pour assombrir
  const disque = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), pos = disque.getAttribute('position'), col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) col[i * 4 + 3] = i ? 0 : 1;
  disque.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const ombreMat = matierePhares(); ombreMat.setValues({ blending: THREE.NormalBlending, opacity: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ombre = new THREE.Mesh(disque, ombreMat); ombre.name = 'pigeon-ombre'; ombre.frustumCulled = false; ombre.userData.devant = false; groupe.add(ombre);
  // un maillage par teinte, toujours visible même à zéro exemplaire (rien n'est alors tracé) : le premier parapluie ne fait rien naître en pleine partie
  const toiles = TOILES.map((teinte, k) => { const m = inst('parapluies-' + k, parapluieGeo(PARAPLUIE.r, 0.92, teinte), PASSANTS); m.count = 0; return m; });
  return { groupe, corps: inst('corps', g.corps, 1), tete: inst('tete', g.tete, 1), queue: inst('queue', g.queue, 1), pattes: inst('pattes', g.patte, 2), feuilles: inst('feuilles', feuillageGeo(rng(1315)), 1), gouttes: inst('gouttes', goutteGeo(), 4), taches: inst('taches', tacheGeo(), TACHES_N + PASSANTS), toiles, ombre, ombreMat };
}
const autour = (x: number, y: number): boolean => { const dx = x - xyArbre.x, dy = y - xyArbre.y, s = dx * A.x + dy * A.y, d = dx * V.x + dy * V.y; return s > -2.5 && s < FACADE + 1 && d > -9 && d < 17; };
const xyArbre = versRue(0, 0, { x: 0, y: 0 });

/** Dans la cabine, écran noir : tout se construit, la rue se remplit. */
export function entrerPigeon(): void {
  if (enPigeon()) return;
  monter(); graine = (Date.now() ^ (Math.floor(performance.now()) << 8)) >>> 0; if (p) recommencer(p, graine); else p = nouvellePartie(graine);
  reprendreFilmPigeon(film);
  o = construire(); scene.add(o.groupe); oublier(); fixerPigeon(true); cacherPassants(autour); document.body.classList.add('pigeon');
  camS = p.s; eTemps.textContent = ''; if (garde().vu) { aller('jeu'); } else aider();
}
export function sortirPigeon(): void {
  if (!enPigeon()) return;
  fixerPigeon(false); cacherPassants(null); document.body.classList.remove('pigeon'); bouton.classList.remove('la'); fermerCarte(); aide.style.display = 'none'; camera.up.set(0, 1, 0);
  // en quittant pour de bon, jamais sur REJOUER : la carte du pseudo ne couvre pas la carte de résultat
  envois.relancer();
  for (let i = 0; i < PASSANTS; i++) { const q = placeDe(PREMIERE + i); people.look(SLOT_PED + PREMIERE + i, (q * 7 + 3) % 10, HAUTS_REPLI[(q * 5) % HAUTS_REPLI.length]); }
  if (o) { o.groupe.removeFromParent(); for (const m of o.groupe.children) { (m as THREE.Mesh).geometry.dispose(); if (m instanceof THREE.InstancedMesh) m.dispose(); } o.ombreMat.dispose(); o = null; }
}

// ------------------------------------------------------------------ un pas de simulation
/** Passant dessiné à chaque place (son numéro d'entrée), phase de sa foulée, son cap. */
const qui = new Int32Array(PASSANTS).fill(-1), phase = new Float32Array(PASSANTS), phase0 = new Float32Array(PASSANTS), cap = new Float32Array(PASSANTS), cap0 = new Float32Array(PASSANTS), profil = new Uint8Array(PASSANTS);
/** Les taches au sol et sur les toiles : âge, place, taille, tour ; `sur` : la toile qui la porte, -1 au sol. */
const taches = Array.from({ length: TACHES_N }, () => ({ age: 1e9, s: 0, d: 0, z: 0, r: 0, tour: 0, sur: -1 }));
const salie = new Float32Array(PASSANTS).fill(-1);
let tacheSuiv = 0, bulle = 0, relacher = false, temps = 0, roucoulera = 5;
let h = 1;
/** Un tirage pour ce qui ne compte pas (regard, sons) : la partie a les siens. */
const sort = (): number => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
/** La tête : où elle regarde, où elle va. */
const regard = { lacet: 0, tangage: 0, versL: 0, versT: 0, quand: 0 };
/** Les deux pattes : prises sur l'écorce, ou en train de faire un pas. */
const pattes = [{ s: 0, de: 0, a: 0, k: 1 }, { s: 0, de: 0, a: 0, k: 1 }], ECART = 0.033, PAS_S = 0.065, TRAINE = 0.045;
function oublier(): void {
  lu = 0; qui.fill(-1); for (const x of taches) x.age = 1e9; salie.fill(-1); relacher = false; roucoulera = 4 + 4 * sort(); queueV = queueA = corpsV = corpsA = 0;
  const s = p ? p.s : 2; for (let k = 0; k < 2; k++) { const f = pattes[k]; f.s = f.de = f.a = s + (k ? -ECART : ECART); f.k = 1; }
  scoreVu = tempsVu = comboVu = -1; ventreVu.fill(-1);
}
function tacher(s: number, d: number, z: number, r: number, sur: number): void { const x = taches[tacheSuiv++ % TACHES_N]; x.age = 0; x.s = s; x.d = d; x.z = z; x.r = r; x.sur = sur; x.tour = 6.28 * sort(); }
function marquer(points: number, combo: number, s: number, d: number, z: number): void {
  lieu(s, d, z, P0); P0.y += penteVue(P0.x, -P0.z, camera); P0.project(camera); if (P0.z > 1) return;
  const e = bulles[bulle++ % bulles.length]; e.style.left = `${((P0.x + 1) * 50).toFixed(2)}%`; e.style.top = `${((1 - P0.y) * 50).toFixed(2)}%`;
  e.firstElementChild!.textContent = bloc(combo > 1 && points > 25 ? `+${points} ×${combo}` : `+${points}`); e.classList.toggle('or', points >= 200); e.classList.toggle('peu', points <= 25); relance(e, 'va');
}
export function pasPigeon(dt: number): void {
  if (!p || !o) return;
  arrete = false; temps += dt; repos = Math.max(0, repos - dt);
  const k = touchesTenues(ESPACE); if (k && !tenu) { if (etape === 'jeu') lacher(); else commencer(); } tenu = k;
  if (etape === 'jeu') {
    // la droite de l'écran est le côté du tronc
    avancer(p, dt, noterCote(film, -readStick().x));
    if (p.lache && p.geste >= 0 && !relacher) { relacher = true; lache(); queueV += 9; corpsV -= 1.2; }
    if (p.fini) conclure();
    if ((roucoulera -= dt) < 0) { roucoulera = 7 + 8 * sort(); roucoule(0.45, 0.94 + 0.12 * sort()); regard.quand = 0; }
  } else { if (etape === 'aide') noterAttente(film); flaner(p, dt); }
  for (; lu < p.nCoups; lu++) {
    const c = p.coups[lu % COUPS_GARDES];
    if (c.quoi === SOL) { tacher(c.s, c.d, 0.006, 0.13, -1); ecrase(0.45); }
    else if (c.quoi === SUR_TOILE) { const q = p.passants[c.qui]; tacher(c.s - q.s, c.d - q.d, 0, 0.12, c.qui); ecrase(0.6); }
    else { salie[c.qui] = 0; marquer(c.points, c.combo, c.s, c.d, c.z + 0.15); ecrase(c.quoi === SUR_TETE ? 1 : 0.7); if (c.quoi === SUR_TETE) rale(0.85 + 0.5 * ((p.passants[c.qui].look >> 3) % 8) / 8); }
  }
  for (let j = 0; j < TACHES_N; j++) taches[j].age += dt;
  for (let i = 0; i < PASSANTS; i++) {
    const q = p.passants[i]; if (!q.la) { qui[i] = -1; salie[i] = -1; continue; }
    const neuf = qui[i] !== q.n, vs = (q.s - q.s0) / dt, vd = (q.d - q.d0) / dt;
    if (salie[i] >= 0) salie[i] += dt; if (neuf) { salie[i] = -1; for (let j = 0; j < TACHES_N; j++) if (taches[j].sur === i) taches[j].age = 1e9; }
    phase0[i] = phase[i]; cap0[i] = cap[i];
    // marche : vers où il va ; arrêté devant la façade il se tourne vers elle ; servi, il finit par faire face au pigeon
    let but = q.va > 0.3 && !neuf ? Math.atan2(A.y * vs + V.y * vd, A.x * vs + V.x * vd) : q.sens > 0 ? CAP_V : CAP_V + Math.PI;
    if (q.touche >= REACTION.cheveux * 0.6) but = CAP_V + Math.PI; else if (q.genre === ARRET && q.reste > 0.3 && q.ligne > 2.4) but = CAP_A;
    if (neuf) { qui[i] = q.n; phase[i] = phase0[i] = (q.look % 97) / 97 * 6.28; cap[i] = cap0[i] = but; profil[i] = q.look % 10; people.look(SLOT_PED + PREMIERE + i, profil[i], HAUTS_REPLI[(q.look >> 4) % HAUTS_REPLI.length]); }
    else { let e = but - cap[i]; e = Math.atan2(Math.sin(e), Math.cos(e)); cap[i] += e * (1 - Math.exp(-dt * 6)); phase[i] += q.va * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (q.va - 2.2) / 3))); }
  }
  animer(dt); afficher();
}
const ESPACE = ['Space', 'Enter'];
/** Ressorts de la queue et du corps, tête, pattes. */
let queueA = 0, queueV = 0, corpsA = 0, corpsV = 0, plie = 0;
function animer(dt: number): void {
  const g = p!.geste, effort = g >= 0 && !p!.lache ? Math.min(1, g / (ACCROUPI * 0.45)) : 0, pousseK = effort * Math.max(0, (g - ACCROUPI * 0.45) / (ACCROUPI * 0.55));
  queueV += ((effort * 0.85 - queueA) * 260 - queueV * 19) * dt; queueA += queueV * dt;
  corpsV += ((effort * -0.24 - corpsA) * 240 - corpsV * 22) * dt; corpsA += corpsV * dt; plie += (effort - plie) * (1 - Math.exp(-dt * 18)); tremble = pousseK;
  const r = regard; r.quand -= dt;
  if (g >= 0) { r.versL = 0; r.versT = 0.25; r.quand = 0.25; }
  else if (Math.abs(p!.vs) > 0.3) { r.versL = -Math.sign(p!.vs) * 0.75; r.versT = -0.1; r.quand = 0.2; }
  else if (r.quand < 0) { r.quand = 0.35 + 1.3 * sort(); r.versL = (sort() - 0.5) * 1.9; r.versT = -0.15 - 0.45 * sort(); }
  const a = 1 - Math.exp(-dt * 24); r.lacet += (r.versL - r.lacet) * a; r.tangage += (r.versT - r.tangage) * a;
  // les pattes : l'une puis l'autre, dans le sens du déplacement
  for (let k = 0; k < 2; k++) {
    const f = pattes[k], autre = pattes[1 - k], voulu = p!.s + (k ? -ECART : ECART);
    if (f.k < 1) { f.k = Math.min(1, f.k + dt / PAS_S); f.s = f.de + (f.a - f.de) * f.k * f.k * (3 - 2 * f.k); }
    else if (autre.k >= 1 || autre.k > 0.6) { const e = voulu - f.s, seuil = Math.abs(p!.vs) > 0.1 ? 0.05 : 0.012; if (Math.abs(e) > seuil && Math.abs(e) >= Math.abs(p!.s + (k ? ECART : -ECART) - autre.s) - 0.02) { f.de = f.s; f.a = voulu + p!.vs * PAS_S * 1.5; f.k = 0; } }
    // une patte ne reste jamais derrière le corps
    f.s = Math.max(voulu - TRAINE, Math.min(voulu + TRAINE, f.s));
  }
}
let tremble = 0, scoreVu = -1, tempsVu = -1, comboVu = -1; const ventreVu = new Int8Array(COUPS).fill(-1);
function afficher(): void {
  const q = p!; if (q.score !== scoreVu) { scoreVu = q.score; eScore.textContent = String(q.score); }
  const s = restant(q); if (s !== tempsVu) { tempsVu = s; eTemps.textContent = t('pigeonTemps', { s }); eTemps.classList.toggle('presse', s <= 10); }
  if (q.combo !== comboVu) { eCombo.textContent = q.combo > 1 ? bloc(`×${q.combo}${q.combo === COMBO_MAX ? ' !' : ''}`) : ''; if (q.combo > 1) relance(eCombo, 'bat'); comboVu = q.combo; }
  for (let i = 0; i < COUPS; i++) { const k = Math.round(20 * Math.max(0, Math.min(1, q.ventre - i))); if (k !== ventreVu[i]) { ventreVu[i] = k; pips[i].style.transform = `scaleX(${k / 20})`; pips[i].style.opacity = k < 20 ? '.55' : '1'; } }
  bouton.classList.toggle('vide', q.ventre < 1);
}

// ------------------------------------------------------------------ une image
/** L'œil : recul derrière le pigeon, hauteur au-dessus de la branche, plongée (rad), champ vertical (degrés) ; en hauteur puis en largeur. */
export const OEIL = { portrait: { recul: 0.78, haut: 1.02, plongee: 1.24, champ: 74 }, paysage: { recul: 0.95, haut: 1.25, plongee: 1.2, champ: 61 } };
let camS = 2;
const entre = (a: number, b: number, k: number): number => a + (b - a) * k;
function poserPassants(alpha: number): void {
  const toiles = o!.toiles; for (let k = 0; k < toiles.length; k++) toiles[k].count = 0;
  for (let i = 0; i < PASSANTS; i++) {
    const q = p!.passants[i], slot = SLOT_PED + PREMIERE + i, tete = TACHES_N + i;
    if (!q.la || qui[i] !== q.n) { people.hide(slot); o!.taches.setMatrixAt(tete, N.makeScale(0, 0, 0)); continue; }
    versRue(entre(q.s0, q.s, alpha), entre(q.d0, q.d, alpha), xy);
    const c = posee(slot), dc = Math.atan2(Math.sin(cap[i] - cap0[i]), Math.cos(cap[i] - cap0[i]));
    c.x = xy.x; c.y = xy.y; c.h = cap0[i] + dc * alpha; c.phase = phase0[i] + (phase[i] - phase0[i]) * alpha; c.speed = q.va; c.near = false; c.loin = true;
    const u = q.touche;
    if (u >= 0) {
      c.angry = true; c.reacW = 1; c.reacVers = CAP_V + Math.PI;
      if (u < REACTION.sursaut) { c.reac = REAC_SURSAUT; c.reacT = u; c.reacD = REACTION.sursaut; }
      else if (u < REACTION.cheveux) { c.reac = REAC_PROTEGE; c.reacT = u - REACTION.sursaut; c.reacD = REACTION.cheveux - REACTION.sursaut; }
      else { c.reac = REAC_PROTESTE; c.reacT = u - REACTION.cheveux; c.reacD = REACTION.poing - REACTION.cheveux; }
    } else if (q.genre === ABRI || (q.genre === ARRET && q.reste > 0 && q.ligne <= 2.4)) c.tel = true;
    people.pose(slot, c, nowMs / 1000);
    // parapluie : la pointe au-dessus de la tête, le manche dans la main ; servi sous sa toile il ne peut pas l'être
    if (q.genre === ABRI && people.os(slot, B.hand_r, M, R0)) {
      P0.copy(R0).applyMatrix4(M); P1.set(xy.x, sol + PARAPLUIE.z + 0.16, -xy.y); Y.subVectors(P1, P0).normalize(); X.set(Math.cos(c.h), 0, -Math.sin(c.h)); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
      N.makeBasis(X, Y, Z).setPosition(P1); const m = toiles[q.look % TOILES.length]; m.setMatrixAt(m.count++, N); m.instanceMatrix.needsUpdate = true;
    }
    // la tache suit le crâne ou l'épaule
    const a = salie[i];
    if (a >= 0 && q.tache && people.os(slot, q.tache === 1 ? B.head : B.clavicle_r, M, R0)) {
      const r = Math.min(1, a / 0.1) * (q.tache === 1 ? 0.085 : 0.06) * (1 + 0.25 * Math.exp(-a * 9));
      if (q.tache === 1) N.makeTranslation(R0.x + 0.01, people.height(slot) - 0.028, R0.z); else N.makeTranslation(R0.x, R0.y + 0.055, R0.z + 0.07);
      M.multiply(N).multiply(C0.makeScale(r, r * 1.1, r)); o!.taches.setMatrixAt(tete, M);
    } else o!.taches.setMatrixAt(tete, N.makeScale(0, 0, 0));
  }
}
function poserOiseau(alpha: number): void {
  const g = o!, s = entre(p!.s0, p!.s, alpha), vit = p!.vs, marche = Math.min(1, Math.abs(vit) / 1.2);
  const dh = dessus(s), balance = marche * 0.05 * Math.sin(s / 0.11 * Math.PI), souffle = 1 + 0.008 * Math.sin(temps * 4.2), tr = tremble * 0.006 * Math.sin(temps * 95);
  const bas = -0.03 * plie - 0.006 * marche * Math.abs(Math.sin(s / 0.11 * Math.PI));
  // repère de l'oiseau : avant vers V ; le corps bascule autour des pattes
  lieu(s, 0, BRANCHE_Z + dh + bas, P0); E.set(balance, CAP_V - Math.sign(vit) * marche * 0.22, corpsA); C0.compose(P0, Q.setFromEuler(E), S.set(souffle, souffle, souffle + tr * 3));
  g.corps.setMatrixAt(0, C0);
  const coup = marche * 0.014 * Math.sin(s / 0.055 * Math.PI), respire = 0.002 * Math.sin(temps * 4.2);
  N.compose(P1.set(COU.x + coup - 0.012 * plie, COU.y + respire - 0.012 * plie, 0), Q.setFromEuler(E.set(0, regard.lacet * 0.9, regard.tangage - corpsA * 0.7)), S.set(1, 1, 1));
  g.tete.setMatrixAt(0, M.multiplyMatrices(C0, N));
  N.compose(P1.set(CROUPION.x, CROUPION.y, 0), Q.setFromEuler(E.set(0, tr * 6, -queueA + 0.02 * Math.sin(temps * 1.7))), S.set(1, 1, 1 + 0.35 * Math.max(0, queueA)));
  g.queue.setMatrixAt(0, M.multiplyMatrices(C0, N));
  for (let k = 0; k < 2; k++) { const f = pattes[k]; lieu(f.s, 0, BRANCHE_Z + dessus(f.s) + 0.022 * Math.sin(Math.PI * f.k) - 0.002, P0); g.pattes.setMatrixAt(k, M.compose(P0, Q.setFromEuler(E.set(0, CAP_V, 0)), S.set(1, 1 - 0.3 * plie, 1))); }
  g.corps.instanceMatrix.needsUpdate = g.tete.instanceMatrix.needsUpdate = g.queue.instanceMatrix.needsUpdate = g.pattes.instanceMatrix.needsUpdate = true;
  lieu(s, -0.02, 0.02, P0); g.ombre.position.copy(P0); g.ombre.rotation.y = CAP_V; g.ombre.scale.set(0.24, 1, 0.17);
}
function poserFientes(alpha: number): void {
  const g = o!;
  for (let i = 0; i < p!.fientes.length; i++) {
    const f = p!.fientes[i], k = Math.min(1, f.vz / 5);
    if (f.la) { lieu(f.s, -0.1 * Math.max(0, 1 - f.vz / 1.6), entre(f.z0, f.z, alpha), P0); M.makeScale(0.034 - 0.005 * k, 0.034 + 0.022 * k, 0.034 - 0.005 * k).setPosition(P0); } else M.makeScale(0, 0, 0);
    g.gouttes.setMatrixAt(i, M);
  }
  for (let i = 0; i < TACHES_N; i++) {
    const x = taches[i], q = x.sur >= 0 ? p!.passants[x.sur] : null;
    const r = x.age > TACHE_S || (q && (!q.la || q.touche >= 0)) ? 0 : x.r * Math.min(1, x.age / 0.09) * Math.min(1, (TACHE_S - x.age) / 1.5);
    if (q) lieu(entre(q.s0, q.s, alpha) + x.s, entre(q.d0, q.d, alpha) + x.d, PARAPLUIE.z + 0.15 - 0.55 * (x.s * x.s + x.d * x.d), P0); else lieu(x.s, x.d, x.z, P0);
    g.taches.setMatrixAt(i, M.makeRotationY(x.tour).multiply(N.makeScale(r, r * 0.5, r)).setPosition(P0));
  }
  g.gouttes.instanceMatrix.needsUpdate = true; g.taches.instanceMatrix.needsUpdate = true;
}
/** Aucun pas de simulation ne vient plus : le passage de sortie est engagé. */
let arrete = false;
export function figerPigeon(): void { arrete = true; }
/** À chaque image, après la caméra du jeu et avant le tracé des corps : la mienne, les passants, l'oiseau. */
export function imagePigeon(alpha: number, dt: number): void {
  if (!p || !o) return;
  // T1331 : plus de pas depuis QUITTER (jeu/passage.ts), alors l'image reste sur le dernier, jusqu'au noir
  if (arrete) { alpha = 1; dt = 0; }
  people.hide(SLOT_ME); poserPassants(alpha); poserOiseau(alpha); poserFientes(alpha);
  // le vent : tout le feuillage du cadre, d'un bloc, à peine
  lieu(0, 0, BRANCHE_Z, P0); o.feuilles.setMatrixAt(0, M.compose(P0, Q.setFromEuler(E.set(0.006 * Math.sin(temps * 1.3), CAP_A + 0.004 * Math.sin(temps * 0.9), 0.005 * Math.sin(temps * 1.9))), S.set(1, 1, 1))); o.feuilles.instanceMatrix.needsUpdate = true;
  const s = entre(p.s0, p.s, alpha), k = Math.max(0, Math.min(1, (camera.aspect - 0.6) / 0.9)), a = OEIL.portrait, b = OEIL.paysage;
  camS += (s - camS) * (1 - Math.exp(-dt * 9));
  const recul = entre(a.recul, b.recul, k), haut = entre(a.haut, b.haut, k), pl = entre(a.plongee, b.plongee, k), champ = entre(a.champ, b.champ, k);
  lieu(camS, -recul, BRANCHE_Z + haut, camera.position); P0.set(V.x, 0, -V.y).multiplyScalar(Math.cos(pl)); P0.y = -Math.sin(pl); P0.add(camera.position); camera.up.set(V.x, 0, -V.y); camera.lookAt(P0); camera.up.set(0, 1, 0);
  if (Math.abs(camera.fov - champ) > 0.01) { camera.fov = champ; camera.updateProjectionMatrix(); }
  lieu(s, 0, BRANCHE_Z, P0); viserSujet(P0.x, P0.y, P0.z, 0.12, 0.2);
}

/** Pour les tests. */
export const etatPigeon = () => ({ la: enPigeon(), etape, partie: p, oeil: OEIL, sol, tirer: lacher, commencer, partir: () => partir(), record: garde() });
