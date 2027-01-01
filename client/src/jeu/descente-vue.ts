// T1253 : la descente à ski de la Butte à l'écran et sous les doigts : le bouton CHAUSSER au portillon, S'ÉLANCER, ABSORBER, VUE, le chrono,
// l'écran de note, les trois caméras, les skis et les bâtons, les sons, et le joueur posé sur la neige (sans les collisions du marcheur).
// Les étapes sont dans descente.ts, la règle dans shared/bosses.ts. Notice : docs/domaines/jeu/bosses.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { altitudeNeige, BOSSES, CLE_RECORD, EVT, lireRecordBosses, profil, versJeu, versLieu, type Entree, type Note } from '@shared/bosses';
import { debut as debutTrace, finir as finirTrace, makeTrace, noter as suivre } from '@shared/trace/trace';
import { tumble } from '../audio';
import { finSonSki, reception, sonSki } from '../audio-ski';
import { box, colored, vcFlat } from '../decor/outils';
import { readStick, touchesTenues } from '../input';
import type { Pose } from '../people';
import { B } from '../personnages/squelette';
import { groundSmooth } from '@shared/world';
import { brancherSki, chausser, DUREES, elancer, ou, passer, pasSki, PORTILLON, rejouer, ski, skiTient, sortir, SORTIE, type Etape } from './descente';
import { setAbri, setVerrou } from './etat';
import { icone } from './icones';
import { bloc, t } from './langue';
import { camera, DT, meBody, people, scene, SLOT_ME, walker } from './monde';
import { arreterNeige, brancherNeige, enNeige, mettreSurEpaule, neigeButte, surEpaule } from './neige-butte';
import { libre } from './neige-butte-vue';
import { arreterPolice, figePolice, policeTient } from './police';
import { montrerCarte, type Carte, type Resultat } from './carte-resultat';
import { envois, faceA, noter as inscrire } from './records';
import { mode, type UsageMonter } from './voiture';

// ------------------------------------------------------------------ page
const style = document.createElement('style');
style.textContent = `body.descente .pedal:not(.ski){display:none!important}
.pedal.ski{display:none;right:calc(18px + var(--sr));bottom:calc(30px + var(--sb));width:104px;height:104px;font-size:9px;--d:90px}
#ski-vue{bottom:calc(150px + var(--sb));right:calc(32px + var(--sr));width:74px;height:74px;--d:60px}
#ski-hud{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:4;display:none;text-align:center;color:#fff;font-weight:800;text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none}
#ski-hud b{display:block;font-size:26px;font-variant-numeric:tabular-nums}#ski-hud i{display:block;width:150px;height:6px;margin:3px auto;border-radius:3px;background:rgba(0,0,0,.45);overflow:hidden}
#ski-hud i s{display:block;height:100%;width:100%;background:#ffb020;transform-origin:left;transform:scaleX(0)}#ski-hud em{display:block;height:20px;font-style:normal;font-size:17px;letter-spacing:.1em}
#ski-passer{position:fixed;inset:0;z-index:5;display:none;border:0;background:none;color:#fff;font:800 14px inherit;text-align:right;padding:0 calc(20px + var(--sr)) calc(20px + var(--sb)) 0;touch-action:none;text-shadow:0 1px 3px rgba(0,0,0,.8)}
#ski-passer span{position:absolute;right:calc(20px + var(--sr));bottom:calc(20px + var(--sb))}`;
document.head.append(style);

function creer<K extends keyof HTMLElementTagNameMap>(balise: K, id: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(balise); e.id = id; e.innerHTML = html; document.body.append(e); return e;
}
function pedale(id: string, texte: string, aria: string, ico: string, couleur: string): HTMLButtonElement {
  const e = creer('button', id, `${icone(ico)}<b>${texte}</b>`); e.className = 'pedal ski'; e.setAttribute('aria-label', aria); e.style.setProperty('--c', couleur); return e;
}
/** Un appui : `pointerdown`, sans passer par le registre des actions (le verrou y ferait la sourde oreille). */
const appui = (e: HTMLElement, fait: () => void): void => e.addEventListener('pointerdown', ev => { ev.preventDefault(); fait(); });

const bElancer = pedale('ski-elancer', t('elancer'), t('elancerAria'), 'skis', 'rgba(214,52,32,.96)');
const bAbsorber = pedale('ski-absorber', t('absorber'), t('absorberAria'), 'skis', 'rgba(38,168,98,.96)');
const bVue = pedale('ski-vue', t('vue'), t('vueAria'), 'oeil', 'rgba(56,132,214,.94)');
const hud = creer('div', 'ski-hud', '<b></b><i><s></s></i><em></em>'), bPasser = creer('button', 'ski-passer', `<span>${t('passerRalenti')} ▸▸</span>`);
const chrono = hud.querySelector('b')!, jauge = hud.querySelector('s') as HTMLElement, mot = hud.querySelector('em')!;

let carte: Carte | null = null, bilan: Omit<Resultat, 'absolu'> | null = null;
let tenu = false, vue = false, quand = 0, motFin = 0, affiche = -1, desequilibre = -1;
bAbsorber.addEventListener('pointerdown', ev => { ev.preventDefault(); tenu = true; bAbsorber.setPointerCapture?.(ev.pointerId); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) bAbsorber.addEventListener(n, () => { tenu = false; });
addEventListener('blur', () => { tenu = false; });
// la prise a pu tomber après le dernier pas de la descente : S'ÉLANCER n'agit plus
appui(bElancer, () => { if (!policeTient()) elancer(); montrer(); });
appui(bVue, () => { vue = !vue; bVue.classList.toggle('on', vue); });
appui(bPasser, () => { if (passer()) montrer(); });
/** Ce que l'étape montre à l'écran. */
function montrer(): void {
  const e = ski.etape, course = e === 'depart' || e === 'course';
  bElancer.style.display = e === 'pret' ? 'flex' : 'none'; bAbsorber.style.display = bVue.style.display = course ? 'flex' : 'none';
  hud.style.display = course ? 'block' : 'none'; bPasser.style.display = e === 'ralenti' ? 'block' : 'none'; if (e === 'note') montrerNote(); else { carte?.fermer(); carte = null; }
}

// ------------------------------------------------------------------ skis et bâtons : un seul maillage, réécrit à chaque image
/** Un ski à plat, spatule vers +x, sous la cheville (origine à son aplomb, à la semelle) ; un bâton vers -y depuis la poignée. */
const patronSki = (): THREE.BufferGeometry => colored([[box(1.55, 0.022, 0.085, 0.06, 0.011), 0x2f6fc4], [box(0.2, 0.02, 0.078).rotateZ(0.42).translate(0.91, 0.05, 0), 0xe2342c], [box(0.3, 0.05, 0.09, 0, 0.042), 0x15181e]]);
const patronBaton = (): THREE.BufferGeometry => colored([[box(0.018, 1.08, 0.018, 0, -0.54), 0xc9ced8], [box(0.032, 0.13, 0.032, 0, 0.02), 0x15181e], [box(0.09, 0.012, 0.09, 0, -0.98), 0x15181e]]);
let materiel: THREE.Mesh | null = null, patrons: { p: Float32Array; n: Float32Array }[] = [];
function fabriquer(): THREE.Mesh {
  const g = [patronSki(), patronSki(), patronBaton(), patronBaton()].map(x => (x.index ? x.toNonIndexed() : x));
  patrons = g.map(x => ({ p: (x.getAttribute('position').array as Float32Array).slice(), n: (x.getAttribute('normal').array as Float32Array).slice() }));
  const m = new THREE.Mesh(mergeGeometries(g)!, vcFlat); m.name = 'butte-skieur'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; return m;
}
const M = new THREE.Matrix4(), P = new THREE.Matrix4(), N = new THREE.Matrix3(), R = new THREE.Vector3(), H = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), V = new THREE.Vector3();
/** Écrit la pièce `i`, placée par `M` ; rend le premier sommet de la suivante. */
function poser(i: number, debut: number, m: THREE.Matrix4): number {
  const g = materiel!.geometry, p = g.getAttribute('position').array as Float32Array, n = g.getAttribute('normal').array as Float32Array, q = patrons[i];
  N.getNormalMatrix(m);
  for (let k = 0; k < q.p.length; k += 3) {
    V.set(q.p[k], q.p[k + 1], q.p[k + 2]).applyMatrix4(m); p[debut + k] = V.x; p[debut + k + 1] = V.y; p[debut + k + 2] = V.z;
    V.set(q.n[k], q.n[k + 1], q.n[k + 2]).applyMatrix3(N).normalize(); n[debut + k] = V.x; n[debut + k + 1] = V.y; n[debut + k + 2] = V.z;
  }
  return debut + q.p.length;
}
/** Montée de la neige par mètre dans le sens du skieur. */
function pente(): number {
  const dx = Math.cos(walker.h) * 0.8, dy = Math.sin(walker.h) * 0.8;
  versLieu(walker.x + dx, walker.y + dy, lieu); const devant = altitudeNeige(lieu.x, lieu.y);
  versLieu(walker.x - dx, walker.y - dy, lieu); return (devant - altitudeNeige(lieu.x, lieu.y)) / 1.6;
}
/** Les skis suivent les os des pieds, les bâtons partent des mains vers l'arrière et le bas. */
function equiper(): void {
  const m = materiel; if (!m) return;
  m.visible = skiTient(); if (!m.visible) return;
  let o = 0;
  for (let s = 0; s < 2; s++) {
    if (!people.os(SLOT_ME, s ? B.foot_l : B.foot_r, M, R)) { m.visible = false; return; }
    // repère de repos du corps : avant +x, droite +z ; la semelle est au sol sous la cheville
    P.copy(M).multiply(N_POSE.makeTranslation(R.x, 0.004, R.z));
    // sur la neige, les spatules restent parallèles, dans le sens du skieur et de la pente ; en l'air et à terre, les skis suivent les pieds
    if (ski.d.phase !== 'air' && ski.d.phase !== 'chute') {
      H.setFromMatrixPosition(P); X.set(Math.cos(walker.h), pente(), -Math.sin(walker.h)).normalize(); Z.set(Math.sin(walker.h), 0, Math.cos(walker.h)); Y.crossVectors(Z, X).normalize(); P.makeBasis(X, Y, Z).setPosition(H);
    }
    o = poser(s, o, P);
  }
  for (let s = 0; s < 2; s++) {
    if (!people.os(SLOT_ME, s ? B.hand_l : B.hand_r, M, R)) { m.visible = false; return; }
    H.copy(R).applyMatrix4(M);
    Y.set(Math.cos(walker.h), 0, -Math.sin(walker.h)).multiplyScalar(0.55); Y.y = 0.84; Y.normalize(); Z.set(Math.sin(walker.h), 0, Math.cos(walker.h)); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
    o = poser(2 + s, o, P.makeBasis(X, Y, Z).setPosition(H));
  }
  const g = m.geometry; g.getAttribute('position').needsUpdate = true; g.getAttribute('normal').needsUpdate = true;
}
const N_POSE = new THREE.Matrix4();

// ------------------------------------------------------------------ le joueur sur la neige
/** La place posée au pas précédent et à ce pas : x, y du jeu, hauteur de la neige, hauteur au-dessus. */
const A = { x: 0, y: 0, sol: 0, air: 0 }, C = { x: 0, y: 0, sol: 0, air: 0 };
const ici = { u: 0, v: 0, sol: 0, air: 0 }, q = { x: 0, y: 0 }, q2 = { x: 0, y: 0 }, lieu = { x: 0, y: 0 };
/** Où j'attendais au portillon (jeu), et l'étape du pas précédent. */
const porte = { x: 0, y: 0 };
let avant: Etape = 'non', pose = false, plie = 0.2, temps = 0;

/** Cap (jeu) d'une direction donnée dans le repère du lieu. */
function cap(du: number, dv: number): number { versJeu(10, 0, q); versJeu(10 + du, dv, q2); return Math.atan2(q2.y - q.y, q2.x - q.x); }
function placer(): void {
  Object.assign(A, C);
  // chausser et attendre se font sur place, hors du manteau, à portée des policiers ; la ligne de départ se rejoint en s'élançant
  if (ski.etape === 'chausse' || ski.etape === 'pret') {
    C.x = porte.x; C.y = porte.y; C.sol = solAttente(C.x, C.y); C.air = 0;
  } else {
    ou(ski.etape === 'ralenti' ? ski.reste * 60 : 1, ici); versJeu(ici.u, ici.v, q); C.x = q.x; C.y = q.y; C.sol = ici.sol; C.air = ici.air;
    if (ski.etape === 'depart' && ski.t < DUREES.glisse) {
      const k = ski.t / DUREES.glisse, d = k * k * (3 - 2 * k);
      C.x = porte.x + (q.x - porte.x) * d; C.y = porte.y + (q.y - porte.y) * d; C.sol = solAttente(C.x, C.y);
    }
  }
  if (!pose) { Object.assign(A, C); pose = true; }
  walker.x = C.x; walker.y = C.y; walker.vx = walker.vy = 0; walker.h = cap(-Math.sin(ski.d.cap), -Math.cos(ski.d.cap));
}

/** Au portillon et jusqu'au départ, on marche sur ce qui est dessiné : la terrasse, ou le manteau où il la recouvre. */
const solAttente = (x: number, y: number): number => { versLieu(x, y, lieu); return Math.max(altitudeNeige(lieu.x, lieu.y), groundSmooth(x, y)); };

/** La pose de ce pas (registre des actions) : la couche `skieur` fait le reste. */
export function poseDescente(p: Pose): void {
  if (!skiTient() || !pose) return;
  const d = ski.d, dx = C.x - A.x, dy = C.y - A.y, l = dx * dx + dy * dy, k = l > 1e-8 ? Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.y - A.y) * dy) / l)) : 1;
  const sol = A.sol + (C.sol - A.sol) * k, air = A.air + (C.air - A.air) * k;
  p.h = walker.h; p.speed = 0; p.phase = 0; p.near = true; p.batte = undefined; p.tilt = undefined; p.floor = sol - groundSmooth(p.x, p.y); p.lift = air;
  p.ski = true; p.skiPlie = plie; p.skiCarre = Math.max(-1, Math.min(1, d.cap / 1.1)); p.skiFig = d.phase === 'air' ? d.figure : 0; p.skiFaite = d.faite; p.skiChute = d.phase === 'chute' ? d.tChute : undefined;
}

// ------------------------------------------------------------------ caméra
/** 0 : derrière le skieur ; 1 : devant lui, la basilique dans son dos. */
let az = 0, camPrete = false, champ = 0;
const oeil = new THREE.Vector3(), vise = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3(), cible = new THREE.Vector3(), but = new THREE.Vector3();
/** La place lissée de ma caméra : celle du jeu est recalculée avant la mienne à chaque image. */
const suivie = new THREE.Vector3();
/** Le ralenti : la caméra reste en aval des sauts, en hauteur pour passer le mur de soutènement, la basilique entière derrière le skieur (repère du lieu : u, v, hauteur au-dessus de la neige ; visée ; champ vertical). */
export const RALENTI = { u: 12.6, v: 76, h: 15, vu: 10, vv: 150, vz: 59, champ: 56 } as const;
const enScene = (u: number, v: number, z: number, out: THREE.Vector3): THREE.Vector3 => { versJeu(u, v, q); return out.set(q.x, z, -q.y); };
/** Le stick est relatif à l'écran : vue de face, la droite de l'image est la gauche du skieur. */
const face = (): boolean => az > 0.5;

function filmer(dt: number): void {
  if (!skiTient() || !pose) {
    camPrete = false; if (champ) { camera.fov = champ; champ = 0; camera.updateProjectionMatrix(); }
    return;
  }
  const d = ski.d, k0 = ski.etape === 'depart' ? (ski.t < DUREES.bas ? 1 : 0) : ski.etape === 'note' ? 1 : ski.etape === 'course' && vue ? 1 : 0;
  // le passage de derrière à devant prend 0,6 s ; au départ et à la note, la vue est prise d'emblée
  if (!camPrete || (ski.etape === 'depart' && ski.t < DUREES.bas) || ski.etape === 'note') az = k0; else az += Math.max(-dt / 0.6, Math.min(dt / 0.6, k0 - az));
  if (ski.etape === 'ralenti') {
    if (!champ) champ = camera.fov;
    // écran plus haut que large : le champ s'ouvre, la basilique reste entière
    const f = camera.aspect < 1.3 ? Math.min(84, 2 * Math.atan(Math.tan(RALENTI.champ * Math.PI / 360) * 1.3 / Math.max(0.5, camera.aspect)) * 180 / Math.PI) : RALENTI.champ;
    if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
    enScene(RALENTI.u, RALENTI.v, altitudeNeige(RALENTI.u, RALENTI.v) + RALENTI.h, camera.position); camera.lookAt(enScene(RALENTI.vu, RALENTI.vv, RALENTI.vz, vise));
    camPrete = false; return;
  }
  if (champ) { camera.fov = champ; champ = 0; camera.updateProjectionMatrix(); }
  const d1 = ski.etape === 'depart', e = az * az * (3 - 2 * az), a = e * Math.PI;
  // le skieur à l'image (position dessinée), l'aval et sa droite
  cible.set(walker.x, C.sol + C.air, -walker.y);
  enScene(10, 0, 0, F).sub(enScene(10, 1, 0, but)).normalize(); S.set(-F.z, 0, F.x);
  // en attendant au portillon : plus près et plus haut, par-dessus la balustrade de la terrasse restée dans le dos
  const attente = ski.etape === 'chausse' || ski.etape === 'pret';
  const r = attente ? 3.4 : d1 ? 5.6 - 1 * e : 5.6 + 2.6 * e, haut = attente ? 4.4 : d1 ? 2.7 - 2.2 * e : 2.7 - 0.9 * e;
  oeil.copy(cible).addScaledVector(F, -Math.cos(a) * r).addScaledVector(S, Math.sin(a) * r); oeil.y += haut;
  versLieu(oeil.x, -oeil.z, lieu); oeil.y = Math.max(oeil.y, (d.phase === 'air' ? profil(lieu.y) : altitudeNeige(lieu.x, lieu.y)) + 0.45);
  vise.copy(cible).addScaledVector(F, 6 * (1 - e)); vise.y += 0.5 * (1 - e) + (d1 ? 1.8 : ski.etape === 'note' ? 1.6 : 3) * e - 1.2 * (1 - e);
  // à la note, le panneau tient à droite : le skieur passe à gauche de l'image
  if (ski.etape === 'note') vise.addScaledVector(S, -2.2);
  const suit = camPrete ? 1 - Math.exp(-12 * dt) : 1;
  // au chaussage, la caméra part de celle du jeu et la rejoint sans saut
  if (!camPrete) suivie.copy(ski.etape === 'chausse' ? camera.position : oeil);
  suivie.lerp(oeil, ski.etape === 'chausse' ? suit : Math.max(suit, 0.35)); camera.position.copy(suivie); camera.lookAt(vise); camPrete = true;
}

// ------------------------------------------------------------------ record, trace, note
const trace = makeTrace();
/** Le temps du tableau attend la sortie de la note. Il part sans demander le pseudo, dont la fiche couvrirait la descente suivante :
 *  `pasDescente` le demande une fois le joueur sorti et lâché par la police (`dette`). */
let dette = false, attendu: { t: number; trace: ReturnType<typeof finirTrace> } | null = null;
function envoyer(): void { if (attendu) inscrire('bosses', attendu.t, attendu.trace, true); attendu = null; }
const garde = (): Note | null => { try { return lireRecordBosses(localStorage.getItem(CLE_RECORD)); } catch { return null; } };
/** Mon meilleur temps : le record gardé ci-dessus est celui de la meilleure note, pas du plus vite. */
const CLE_TEMPS = 'obelisque.bosses.temps';
function monTemps(note: Note | null): number | null { let v = NaN; try { v = parseFloat(localStorage.getItem(CLE_TEMPS) ?? ''); } catch { /* ignoré */ } return v > 0 ? v : note?.t ?? null; }
/** À la ligne : les records gardés, et ce que la carte dira. */
function ecrireNote(): void {
  const n = ski.note, avantLui = garde(), neuf = !avantLui || n.total > avantLui.total, perso = monTemps(avantLui);
  try { if (neuf) localStorage.setItem(CLE_RECORD, JSON.stringify(n)); localStorage.setItem(CLE_TEMPS, String(Math.min(n.t, perso ?? n.t))); } catch { /* ignoré */ }
  const sur = (v: number, max: number) => bloc(`${v} / ${max}`);
  bilan = {
    jeu: t('skiDescente'), lieu: 'Butte Montmartre', mesure: 'temps', sens: 'bas', score: n.t, legende: t('carteTemps'), perso,
    sceau: { texte: String(n.total), sous: bloc('/ 100') },
    details: [{ nom: t('skiVirages'), valeur: sur(n.virages, 60) }, { nom: t('skiSauts'), valeur: sur(n.sauts, 20) }, { nom: t('skiVitesse'), valeur: sur(n.vitesse, 20) }, { nom: t('carteNote'), valeur: String(neuf ? n.total : avantLui!.total) }],
  };
}
/** La carte, après le ralenti. Le temps de cette descente ne part qu'en la quittant : `faceA` rend bien le record d'avant elle. */
function montrerNote(): void {
  if (carte || !bilan) return;
  carte = montrerCarte({ ...bilan, absolu: faceA('bosses', ski.note.t, attendu?.trace ?? null) }, { boutons: [
    { texte: t('rejouerSki'), principal: true, fait: () => { if (rejouer()) montrer(); } }, { texte: t('quitter'), fait: quitter }] });
}
/** QUITTER : le joueur au pied de la piste, hors du manteau, et l'été revient. */
export function quitter(): void {
  if (ski.etape !== 'note') return;
  sortir(); versJeu(SORTIE.u, SORTIE.v, q); walker.x = q.x; walker.y = q.y; walker.h = cap(0, -1);
  // la police part avant le fondu de sortie : ses rondes ne reprennent pas sous le voile
  if (arreterNeige()) arreterPolice();
}

brancherSki({
  course() { versJeu(ski.d.u, ski.d.v, q); debutTrace(trace, q.x, q.y); },
  pas() {
    const d = ski.d; versJeu(d.u, d.v, q);
    if (d.phase !== 'fini') suivre(trace, d.t, q.x, q.y); else attendu = { t: d.t, trace: finirTrace(trace, d.t, q.x, q.y) };
  },
  arrivee() { ecrireNote(); },
  rejoue() { envoyer(); arreterPolice(); az = 0; tenu = vue = false; bVue.classList.remove('on'); },
  sortie() {
    // un policier qui me tient garde son verrou
    setAbri(false); setVerrou(figePolice()); document.body.classList.remove('descente'); tenu = vue = false; bVue.classList.remove('on'); finSonSki(); montrer(); filmer(0);
    if (materiel) materiel.visible = false;
    if (enNeige()) mettreSurEpaule(true);
    pose = false; envoyer(); dette = true;
  },
});
brancherNeige({
  *preparer() { materiel = fabriquer(); scene.add(materiel); yield; },
  fin() { abandonner(); materiel?.removeFromParent(); materiel?.geometry.dispose(); materiel = null; },
});
/** Tout s'arrête : avant le départ, je retrouve ma place au portillon. */
function abandonner(): void {
  const aLaPorte = ski.etape === 'chausse' || ski.etape === 'pret', loin = pose && (Math.abs(walker.x - C.x) > 3 || Math.abs(walker.y - C.y) > 3);
  if (!sortir()) return;
  if (!loin) { if (aLaPorte) { walker.x = porte.x; walker.y = porte.y; } else { versJeu(SORTIE.u, SORTIE.v, q); walker.x = q.x; walker.y = q.y; } }
}
// l'écran éteint ou la page quittée en pleine descente : l'été revient, rien ne reste verrouillé
addEventListener('visibilitychange', () => { if (document.hidden && skiTient()) { abandonner(); arreterNeige(true); } });

// ------------------------------------------------------------------ le pas et l'image
const auPortillon = (): boolean => { versLieu(walker.x, walker.y, lieu); return Math.abs(lieu.x - PORTILLON.u) < PORTILLON.du && Math.abs(lieu.y - PORTILLON.v) < PORTILLON.dv; };
const pretAuPortillon = (): boolean => !skiTient() && neigeButte.phase === 'hiver' && surEpaule() && libre() && !policeTient() && auPortillon();
function prendre(): boolean {
  if (!pretAuPortillon() || !chausser()) return false;
  porte.x = walker.x; porte.y = walker.y; C.x = walker.x; C.y = walker.y; versLieu(walker.x, walker.y, lieu); C.sol = altitudeNeige(lieu.x, lieu.y); C.air = 0; pose = false;
  mettreSurEpaule(false); setVerrou(true); document.body.classList.add('descente'); montrer();
  return true;
}
/** Le bouton du contexte, au portillon (actions/descente.ts). */
export const usageChausser: UsageMonter = { pret: pretAuPortillon, prend: prendre, libelle: () => t('chausserSkis'), aria: () => t('chausserSkisAria'), icone: 'skis' };

const entree: Entree = { x: 0, y: 0, absorber: false };
export function pasDescente(): void {
  if (!skiTient()) { if (dette && !figePolice()) { dette = false; envois.relancer(); } return; }
  // téléporté (carte, traîneau, autre quartier), ou plus à pied : tout s'arrête là où je suis
  if (mode !== 'foot' || !enNeige() || (pose && (Math.abs(walker.x - C.x) > 3 || Math.abs(walker.y - C.y) > 3))) { abandonner(); return; }
  const st = readStick(), e = ski.etape;
  entree.x = face() ? -st.x : st.x; entree.y = st.y; entree.absorber = tenu || touchesTenues(SAUT);
  // au portillon, un policier peut encore me saisir, au sol ou debout : la prise annule le départ
  const debout = meBody.down <= 0 && meBody.stag <= 0 && meBody.duo === 0 && !policeTient();
  pasSki(entree, DT, debout);
  if (!skiTient()) { if ((e === 'chausse' || e === 'pret') && meBody.duo === 0) { walker.x = porte.x; walker.y = porte.y; } return; }
  if (ski.etape !== avant) { avant = ski.etape; montrer(); }
  // à l'abri dès le départ ; au portillon, on peut encore me plaquer
  setAbri(ski.etape !== 'chausse' && ski.etape !== 'pret'); setVerrou(true);
  placer();
  const d = ski.d; temps += DT;
  // genoux : ramassé quand on absorbe, sur chaque crête, à la réception
  const bosse = d.phase === 'course' ? Math.max(0, Math.min(1, (altitudeNeige(d.u, d.v) - profil(d.v)) / BOSSES.creux + 0.5)) : 0;
  plie = d.phase === 'air' ? (entree.absorber ? 0.6 : 0.2) : entree.absorber && ski.etape === 'course' ? 1 : ski.etape === 'chausse' ? 0.8 : ski.etape === 'course' || ski.etape === 'ralenti' ? 0.25 + 0.4 * bosse : 0.15;
  const roule = (ski.etape === 'course' || ski.etape === 'ralenti') && (d.phase === 'course' || d.phase === 'fini');
  sonSki(roule ? d.vitesse : 0, Math.min(1, Math.abs(d.cap)));
  if (ski.evts & EVT.reception) reception();
  if (ski.evts & EVT.chute) tumble(0.7, 0.2);
  if (ski.evts & (EVT.parfait | EVT.correct)) { mot.textContent = t(ski.evts & EVT.parfait ? 'parfait' : 'bienSki'); motFin = temps + 0.6; } else if (motFin && temps > motFin) { mot.textContent = ''; motFin = 0; }
  // le chrono et la jauge ne touchent la page que s'ils changent
  const dixiemes = Math.floor(d.t * 10); if (dixiemes !== affiche) { affiche = dixiemes; chrono.textContent = (dixiemes / 10).toFixed(1); }
  const g = Math.round(d.desequilibre * 30); if (g !== desequilibre) { desequilibre = g; jauge.style.transform = `scaleX(${g / 30})`; }
}
const SAUT = ['Space'];

/** À chaque image, corps posés : la caméra, puis les skis et les bâtons. */
export function imageDescente(): void {
  const maintenant = performance.now(), dt = Math.min(0.1, (maintenant - quand) / 1000); quand = maintenant;
  if (!skiTient()) return;
  filmer(dt); equiper();
}
export const etatDescente = () => ({ etape: ski.etape, t: ski.t, d: ski.d, note: ski.note, az, pret: pretAuPortillon(), portillon: versJeu(PORTILLON.u, PORTILLON.v, { x: 0, y: 0 }), chausser: prendre, elancer: () => { const ok = elancer(); montrer(); return ok; }, passer, rejouer: () => { const ok = rejouer(); montrer(); return ok; }, quitter, tenir: (v: boolean) => { tenu = v; } });
