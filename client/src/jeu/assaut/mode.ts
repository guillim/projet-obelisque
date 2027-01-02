// L'Assaut des Invalides (T1435) : son entrée, sa sortie et son image. Il a sa scène, sa caméra, son pas fixe de 1/60 s et
// son affichage ; pendant ce temps Paris ne fait plus ni pas ni image (boucle.ts). Rien n'est construit avant la porte.
import * as THREE from 'three';
import { ARMES } from '@shared/assaut/armes';
import { SITES } from '@shared/assaut/carte';
import { SOUS_YEUX } from '@shared/assaut/collision';
import { commandeVide, type Commande, type Evenement, type GrenadeId, type ObjetId } from '@shared/assaut/types';
import { muteAudio, sonCommun, unlockAudio } from '../../audio';
import { garde, seconde } from '../../finesse';
import { releaseAll } from '../../input';
import { prechauffer } from '../../prechauffe';
import { t } from '../langue';
import { DT, PR_MAX, PR_MIN, pixelRatio, renderer, resize } from '../monde';
import { creerActeurs, creerDecor, creerSons, type Acteurs, type Decor, type Sons } from './branchements';
import { picto } from './pictos';
import { creerManettes, type Manettes, type Suites, type Touche } from './commandes';
import { bouton, creerEcrans, type Ecrans } from './ecrans';
import { carteDeFin } from './fin';
import { actionIci, creerHud, HUD, type Hud } from './hud';
import { nomObjet } from './noms';
import { chargerReglages, garderReglages, type Reglages } from './reglages';
import { partieLocale, type SourcePartie } from './source';
import { compter, rejoindre, salon, type SourceEnLigne } from './enligne';
import { STYLE } from './style';
import { aider, aideVide, TRACTION } from './visee';
import { CHAMP, creerVue, type Vue } from './vue';
import type { Carte } from '../carte-resultat';

export type Chargement = 'non' | 'charge' | 'pret' | 'echec';
/** Au-delà (s), on dit que le chargement continue et on laisse quitter ; il n'est pas jeté (téléphone lent). */
const DELAI = 15;
const GRENADES_ID: readonly GrenadeId[] = ['explosive', 'fumigene', 'aveuglante'];

interface Session {
  racine: HTMLElement; scene: THREE.Scene; camera: THREE.PerspectiveCamera; decor: Decor; acteurs: Acteurs; sons: Sons | null;
  hud: Hud; ecrans: Ecrans; manettes: Manettes; vue: Vue; source: SourcePartie; reglages: Reglages;
  /** La source quand la partie est en ligne ; `demande` : abandonne une demande de place en cours. */
  ligne: SourceEnLigne | null; demande: (() => void) | null;
  boutons: Record<Touche, HTMLButtonElement>; achats: HTMLButtonElement; pause: HTMLButtonElement; tact: HTMLElement;
  /** Panneau d'avant-partie montré ; partie lancée ; carte de fin. */
  montre: boolean; joue: boolean; carte: Carte | null; finDans: number;
  acc: number; temps: number; dernierTir: boolean;
}

let chargement: Chargement = 'non', session: Session | null = null, numero = 0, raison = '';
let quitter: () => void = () => {};
export const brancherAssaut = (f: () => void): void => { quitter = f; };
export const etatChargement = (): Chargement => chargement;
export const enAssaut = (): boolean => chargement !== 'non';

const aide = aideVide(), lot: Evenement[] = [];
// fait à la première image : à la lecture du module, rien ne touche à jeu/monde (passage.ts l’importe dès le départ)
let gardien: ReturnType<typeof garde> | null = null;
let finesse = 1, images = 0, depuis = 0, ips = 0;

const style = (): void => { if (document.getElementById('as-style')) return; const s = document.createElement('style'); s.id = 'as-style'; s.textContent = STYLE; document.head.append(s); };
function avis(texte: string): void {
  const e = document.createElement('div'); e.id = 'as-avis'; e.textContent = texte; document.body.append(e); setTimeout(() => e.remove(), 4500);
}

function boutonsDeJeu(dans: HTMLElement): Record<Touche, HTMLButtonElement> {
  const noms: Record<Touche, string> = { feu: t('asFeu'), feug: t('asFeu'), viser: t('asViser'), saut: t('asSaut'), bas: t('asBas'), recharger: t('asRecharger'), utiliser: '', arme: t('asChanger'), explosive: t('asExplosive'), fumigene: t('asFumigene'), aveuglante: t('asAveuglante') };
  const out = {} as Record<Touche, HTMLButtonElement>;
  for (const k of Object.keys(noms) as Touche[]) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.b = k;
    // « utiliser » garde son mot, qui change avec le geste ; les autres montrent leur pictogramme
    if (k !== 'utiliser') { b.innerHTML = picto(k === 'feug' ? 'feu' : k); b.setAttribute('aria-label', noms[k]); }
    dans.append(b); out[k] = b;
  }
  return out;
}

async function preparer(n: number): Promise<void> {
  style();
  const decor = await creerDecor(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(CHAMP, innerWidth / innerHeight, 0.05, 400);
  // le brouillard du décor posé avant les acteurs : sans quoi leurs programmes se recompilent en pleine partie
  decor.installer(scene);
  const acteurs = await creerActeurs(renderer).catch((e: unknown) => { decor.liberer(); throw e; });
  if (n !== numero) { decor.liberer(); acteurs.liberer(); return; }
  // la grille de soleil du décor dit qui est à l'ombre, mieux qu'un rayon contre les boîtes
  acteurs.groupe.userData.soleil = decor.groupe.userData.soleil;
  camera.add(acteurs.enMain); scene.add(decor.groupe, acteurs.groupe, camera);
  const reglages = chargerReglages(), source = partieLocale(reglages.niveau, Date.now() | 0);
  const racine = document.createElement('div'); racine.id = 'assaut'; racine.innerHTML = HUD; document.body.append(racine);
  const tact = racine.querySelector<HTMLElement>('#as-tact')!, boutonsE = racine.querySelector<HTMLElement>('#as-boutons')!;
  const boutons = boutonsDeJeu(boutonsE);

  const moi = () => session!.source.etat.soldats[session!.source.moi];
  const cran = (c: number): ObjetId | null => { const s = moi(); return c === 0 ? s.principale?.id ?? null : c === 1 ? s.secondaire?.id ?? null : 'couteau'; };
  const suites: Suites = {
    cran,
    arme: () => {
      const s = moi(), rang = s.enMain === s.principale?.id ? 0 : s.enMain === s.secondaire?.id ? 1 : 2;
      for (let i = 1; i <= 3; i++) { const a = cran((rang + i) % 3); if (a) return a; }
      return null;
    },
    grenade: () => GRENADES_ID.find(g => moi().grenades[g] > 0) ?? null,
    pause: () => { const q = session!; if (q.joue && !q.carte && q.ecrans.ouvert === null) { q.ecrans.ouvrir('pause'); q.manettes.lacher(); document.exitPointerLock?.(); } else if (q.ecrans.ouvert === 'pause') q.ecrans.ouvrir(null); },
    boutique: () => {
      const q = session!;
      if (q.ecrans.ouvert === 'achats') q.ecrans.ouvrir(null);
      else if (q.joue && q.source.etat.phase === 'achat' && moi().vivant && q.ecrans.ouvert === null) { q.ecrans.ouvrir('achats'); q.manettes.lacher(); document.exitPointerLock?.(); }
    },
    // Échap : ferme le panneau ouvert, sinon met en pause
    echap: () => { const q = session!; if (q.ecrans.ouvert === 'achats' || q.ecrans.ouvert === 'scores') q.ecrans.ouvrir(null); else suites.pause(); },
    tableau: on => { const q = session!; if (on && q.joue && q.ecrans.ouvert === null) q.ecrans.ouvrir('scores'); else if (!on && q.ecrans.ouvert === 'scores') q.ecrans.ouvrir(null); },
    toucher: () => { unlockAudio(); const q = session!; if (q.joue && !moi().vivant) q.vue.suivant(); },
  };
  const manettes = creerManettes(() => session!.reglages, suites);
  const ecrans = creerEcrans(racine, {
    jouer: () => { unlockAudio(); commencer(); },
    enLigne: () => { unlockAudio(); demanderPlace(); },
    reprendre: () => { session!.ecrans.ouvrir(null); },
    quitter: () => quitter(),
    acheter: a => manettes.acheter(a),
    fermer: () => session!.ecrans.ouvrir(null),
    reglages: () => session!.reglages,
    regler: r => { Object.assign(session!.reglages, r); garderReglages(session!.reglages); },
  });
  const pause = bouton(boutonsE, 'II', () => suites.pause()); pause.id = 'as-pause';
  bouton(boutonsE, '', () => { const q = session!; if (q.ecrans.ouvert === 'scores') q.ecrans.ouvrir(null); else suites.tableau(true); }).id = 'as-score';
  const achats = bouton(boutonsE, t('asBoutique'), () => suites.boutique()); achats.id = 'as-achats';
  // un toucher sur le tableau des scores le referme
  racine.querySelector('.as-ecran')!.addEventListener('pointerdown', () => { if (session?.ecrans.ouvert === 'scores') session.ecrans.ouvrir(null); });
  const clavier = matchMedia('(hover:hover) and (pointer:fine)').matches;
  tact.classList.toggle('clavier', clavier);
  manettes.monter(tact);

  const ac = sonCommun();
  session = {
    racine, scene, camera, decor, acteurs, sons: ac ? creerSons(ac.ctx as AudioContext, ac.ctx.destination) : null,
    hud: creerHud(racine), ecrans, manettes, vue: creerVue(camera), source, reglages, boutons, achats, pause, tact,
    montre: false, joue: false, carte: null, finDans: 0, ligne: null, demande: null, acc: 0, temps: 0, dernierTir: false,
  };
  session.vue.noter(source.etat.soldats[source.moi], true);
  acteurs.pas(0, source.etat, [], source.moi, camera);
  orbite(session, 0);
  // tous les programmes et tampons avant de montrer quoi que ce soit (l'écran du titre couvre cette image)
  await renderer.compileAsync(scene, camera);
  if (n !== numero) return;
  prechauffer(renderer, scene, camera);
  chargement = 'pret'; oterLent();
}

/** Une partie neuve : JOUER et REJOUER (seul), ou la place que le serveur vient de donner. */
function commencer(ligne: SourceEnLigne | null = null): void {
  const q = session!;
  q.demande?.(); q.demande = null;
  q.ligne?.quitter(); q.ligne = ligne;
  q.carte?.fermer(); q.carte = null;
  q.source = ligne ?? partieLocale(q.reglages.niveau, Date.now() | 0);
  q.joue = true; q.acc = 0; q.finDans = 0;
  q.hud.vider(); q.manettes.lacher(); q.ecrans.ouvrir(null);
  q.vue.noter(q.source.etat.soldats[q.source.moi], true);
  nouvelleManche(q);
  q.hud.evenement({ type: 'debutManche', manche: q.source.etat.manche }, q.source.etat, q.source.moi, q.manettes.regard.yaw);
  if (ligne?.attente) avis(t('asAttente'));
}

function demanderPlace(): void {
  const q = session!;
  if (q.demande || !salon.ouvert) return;
  const abandon = rejoindre(q.reglages.niveau, (source, pourquoi) => {
    if (session !== q || q.demande !== abandon) return;
    q.demande = null;
    if (source) commencer(source);
    else avis(t(pourquoi === 'complet' ? 'asComplet' : pourquoi === 'quota' ? 'asQuota' : 'asRefus'));
  });
  q.demande = abandon;
}

function nouvelleManche(q: Session): void {
  const s = q.source.etat.soldats[q.source.moi], r = q.manettes.regard;
  r.yaw = s.yaw; r.pitch = 0; r.viser = false;
  q.vue.noter(s, true);
  q.ecrans.nouvelleManche();
  // les morts et les armes au sol de la manche passée s'en vont
  q.acteurs.vider();
  if (q.source.etat.phase === 'achat' && q.ecrans.ouvert !== 'pause') { q.ecrans.ouvrir(null); q.ecrans.ouvrir('achats'); q.manettes.lacher(); document.exitPointerLock?.(); }
}

let lent: HTMLElement | null = null;
const oterLent = (): void => { lent?.remove(); lent = null; };
function direLent(n: number): void {
  if (n !== numero || chargement !== 'charge') return;
  lent = document.createElement('div'); lent.id = 'as-avis'; lent.textContent = t('asLent'); document.body.append(lent);
  // le titre du passage cesse d'attendre, et le retour se fait comme pour un chargement manqué, sans message
  bouton(lent, t('quitter'), () => { numero++; chargement = 'echec'; raison = ''; oterLent(); });
}

export function entrerAssaut(): void {
  chargement = 'charge'; raison = '';
  document.body.classList.add('assaut');
  const n = ++numero;
  const manque = (e: unknown): void => { if (n !== numero || chargement !== 'charge') return; console.error(e); raison = String(e instanceof Error ? e.message : e).slice(0, 120); chargement = 'echec'; oterLent(); };
  preparer(n).catch(manque);
  setTimeout(() => direLent(n), DELAI * 1000);
}

export function sortirAssaut(): void {
  numero++; chargement = 'non'; lot.length = 0; oterLent();
  session?.demande?.(); session?.ligne?.quitter();
  document.body.classList.remove('assaut');
  const q = session; session = null;
  if (!q) return;
  q.carte?.fermer(); q.manettes.demonter(); q.sons?.liberer(); q.acteurs.vider(); q.acteurs.liberer(); q.decor.liberer(); q.racine.remove();
  releaseAll();
  renderer.setPixelRatio(pixelRatio); resize();
}

/** Avant la partie : la caméra tourne lentement au-dessus des deux sites. */
function orbite(q: Session, temps: number): void {
  const a = temps * 0.07 - 1.2, x = (SITES.A.x0 + SITES.B.x0) / 4, y = (SITES.A.y0 + SITES.B.y1) / 2;
  q.camera.position.set(x + Math.cos(a) * 30, 17, -y + Math.sin(a) * 38);
  q.camera.lookAt(x, 2, -y);
}

/** La finesse de cette scène : le garde-fou de la cadence, qui ne touche ici qu'au rapport de pixels. */
function regulerFinesse(now: number): void {
  images++;
  if (now - depuis < 1000) return;
  ips = images * 1000 / (now - depuis); const saut = now - depuis > 1500; images = 0; depuis = now;
  if (saut) return;
  const a = seconde(gardien ??= garde(PR_MAX), ips, { r: finesse, min: PR_MIN, hd: false, ombre: false, foule: false });
  if (a?.type === 'finesse') finesse = a.r;
}

const serrer = (v: number, m: number): number => Math.max(-m, Math.min(m, v));

function unPas(q: Session): void {
  const src = q.source, s = src.etat.soldats[src.moi];
  let cmd: Commande = q.manettes.commande();
  // en ligne, la partie ne s'arrête pas pour un panneau de pause : on n'y fait rien
  if (q.carte || q.ecrans.ouvert === 'pause') { const r = q.manettes.regard; cmd = commandeVide(); cmd.yaw = r.yaw; cmd.pitch = r.pitch; }
  if (q.reglages.tirAuto && s.vivant && aide.dessus) {
    // une arme au coup par coup veut des appuis séparés
    cmd.tir = s.enMain in ARMES && ARMES[s.enMain as keyof typeof ARMES].auto ? true : !q.dernierTir;
  }
  q.dernierTir = cmd.tir;
  src.pas(cmd);
  q.vue.noter(src.etat.soldats[src.moi]);
  for (const e of src.evenements) {
    lot.push(e); q.vue.evenement(e, src.moi);
    if (e.type === 'debutManche') {
      // en ligne, la partie suivante commence d'elle-même
      if (q.carte) { q.carte.fermer(); q.carte = null; }
      q.finDans = 0; nouvelleManche(q);
    }
    else if (e.type === 'finPartie') q.finDans = 2.5;
  }
}

function boutonsVisibles(q: Session): void {
  const etat = q.source.etat, s = etat.soldats[q.source.moi], b = q.boutons, libre = q.joue && !q.carte && s.vivant;
  q.pause.hidden = !q.joue || !!q.carte;
  for (const k of ['feu', 'viser', 'saut', 'bas', 'recharger', 'arme'] as const) b[k].hidden = !libre;
  b.feug.hidden = !libre || !q.reglages.feuGauche;
  for (const g of GRENADES_ID) b[g].hidden = !libre || s.grenades[g] < 1;
  const act = libre ? actionIci(etat, s) : null;
  b.utiliser.hidden = act === null;
  if (act) {
    const txt = t(act);
    if (b.utiliser.textContent !== txt) b.utiliser.textContent = txt;
    const c = etat.charge, part = c.duree > 0 && (c.porteur === q.source.moi || c.desamorceur === q.source.moi) ? c.progression / c.duree : 0;
    b.utiliser.style.setProperty('--k', part.toFixed(3));
  }
  q.achats.hidden = !libre || etat.phase !== 'achat' || q.ecrans.ouvert !== null;
}

/** Une image, appelée par la boucle à la place de celle de Paris une fois le passage fini. */
export function imageAssaut(now: number, dt: number): void {
  if (chargement === 'echec') { if (raison) avis(t('asEchec', { r: raison })); chargement = 'charge'; quitter(); return; }
  const q = session;
  if (chargement !== 'pret' || !q) return;
  if (!q.montre) {
    q.montre = true; muteAudio(); releaseAll(); finesse = pixelRatio;
    const s = q.source.etat.soldats[q.source.moi];
    q.ecrans.avant(s.camp, q.tact.classList.contains('clavier'));
  }
  const debout = innerWidth >= innerHeight;
  // écran quitté ou téléphone redressé : la partie seule attend
  if (q.joue && !q.carte && q.ecrans.ouvert === null && (document.hidden || !debout)) { q.ecrans.ouvrir('pause'); q.manettes.lacher(); }
  const ouvert = q.ecrans.ouvert;
  q.temps += dt; lot.length = 0;
  const src0 = q.source, avant = src0.etat.soldats[src0.moi];
  // aide à la visée : frein et légère traction, coupée en difficile
  aider(aide, avant, q.manettes.regard.yaw + avant.reculYaw, q.manettes.regard.pitch + avant.reculPitch, src0.etat.soldats, src0.etat.fumees);
  const aidee = q.reglages.niveau !== 'difficile' && avant.vivant && ouvert === null;
  q.manettes.frein = aidee ? aide.frein : 1;
  if (aidee && aide.cible && q.manettes.actif()) {
    const r = q.manettes.regard, m = TRACTION * dt * (1 - aide.frein) * 2;
    r.yaw += serrer(aide.dyaw, m); r.pitch += serrer(aide.dpitch, m);
  }
  if (q.joue && (q.ligne || (!q.carte && ouvert !== 'pause' && src0.etat.phase !== 'finPartie'))) {
    q.acc += Math.min(dt, 0.1); let n = 0;
    while (q.acc >= DT && n++ < 5) { unPas(q); q.acc -= DT; }
    if (n > 5) q.acc = 0;
  }
  // liaison ou place perdue : la partie continue seule
  if (q.ligne?.perdue) { avis(t(q.ligne.quota ? 'asQuota' : 'asCoupe')); commencer(); }
  // pendant une demande de place, rien d’autre n’écoute le serveur
  if (!q.joue) { if (!q.demande) compter(now); q.ecrans.salle(salon.ouvert, salon.nombre, !!q.demande); }
  const src = q.source, etat = src.etat, moi = src.moi, s = etat.soldats[moi], r = q.manettes.regard;
  if (q.ecrans.ouvert === 'achats' && etat.phase !== 'achat') q.ecrans.ouvrir(null);
  const zoom = s.vivant && r.viser && s.enMain in ARMES ? ARMES[s.enMain as keyof typeof ARMES].zoom[0] ?? 1 : 1;
  const lunette = s.enMain === 'precision' && r.viser && s.vivant;
  r.lunette = lunette;
  if (q.joue) q.vue.voir(dt, Math.min(1, q.acc / DT), etat.soldats, moi, r, lunette ? zoom : 1);
  else orbite(q, q.temps);
  if (Math.abs(q.camera.aspect - innerWidth / innerHeight) > 1e-3) { q.camera.aspect = innerWidth / innerHeight; q.camera.updateProjectionMatrix(); }
  q.acteurs.enMain.visible = q.joue && s.vivant && !lunette;
  // après la mort, les acteurs et les sons sont ceux de l'équipier suivi
  const voit = !s.vivant && q.vue.suivi() >= 0 ? q.vue.suivi() : moi;
  q.acteurs.pas(dt, etat, lot, voit, q.camera);
  q.decor.pas(dt, q.camera);
  q.sons?.jouer(lot, etat, voit, q.camera);
  for (const e of lot) q.hud.evenement(e, etat, moi, r.yaw);
  q.racine.querySelector<HTMLElement>('#as-hud')!.style.display = q.joue && !q.carte ? '' : 'none';
  if (q.joue) {
    const eMire = Math.tan(Math.min(0.5, s.dispersion)) / Math.tan(q.camera.fov * Math.PI / 360) * innerHeight / 2;
    q.hud.voir(dt, etat, moi, r.yaw, eMire, lunette, aide.dessus, q.vue.suivi());
  }
  q.ecrans.voir(etat, moi);
  boutonsVisibles(q);
  if (q.finDans > 0 && (q.finDans -= dt) <= 0) {
    q.ecrans.ouvrir(null); q.manettes.lacher(); document.exitPointerLock?.();
    // en ligne, REJOUER ferme seulement la carte : le serveur relance la partie
    q.carte = carteDeFin(etat, moi, q.reglages, () => { if (q.ligne) { q.carte?.fermer(); q.carte = null; } else commencer(); }, () => quitter());
  }
  regulerFinesse(now);
  if (renderer.getPixelRatio() !== finesse) { renderer.setPixelRatio(finesse); renderer.setSize(innerWidth, innerHeight, false); }
  renderer.render(q.scene, q.camera);
}

/** Pour les tests : où en est l'Assaut. */
export function etatAssaut() {
  const q = session;
  if (!q) return { chargement, session: false as const };
  const e = q.source.etat, s = e.soldats[q.source.moi], i = renderer.info.render;
  return {
    chargement, session: true as const, joue: q.joue, ouvert: q.ecrans.ouvert, carte: !!q.carte, phase: e.phase, manche: e.manche, score: [...e.score], charge: { ...e.charge },
    moi: { x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), yaw: +q.manettes.regard.yaw.toFixed(3), vivant: s.vivant, pv: s.pv, argent: s.argent, enMain: s.enMain, camp: s.camp, porteCharge: s.porteCharge, arme: nomObjet(s.enMain), yeux: +(s.z + s.hauteur - SOUS_YEUX).toFixed(2) },
    appels: i.calls, triangles: i.triangles, ips: +ips.toFixed(1),
  };
}
/** Pour les tests : la source (état modifiable) et le regard. */
export const essaiAssaut = () => session && { source: session.source, regard: session.manettes.regard, lancer: () => commencer() };
