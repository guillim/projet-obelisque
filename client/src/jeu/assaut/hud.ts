// L'affichage de l'Assaut (T1435) : il lit l'état et les évènements, et n'écrit dans la page que ce qui change.
import { SITES, dansRect, zoneDe } from '@shared/assaut/carte';
import { ARMES, CHARGE, SECONDAIRES } from '@shared/assaut/armes';
import type { EtatPartie, Evenement, Soldat } from '@shared/assaut/types';
import * as det from '@shared/maths';
import { bloc, t } from '../langue';
import { heure, nomObjet, nomSoldat } from './noms';
import { picto } from './pictos';
import { creerRadar } from './radar';
import { tour } from './visee';

export type Action = 'asPoser' | 'asDesamorcer' | 'asRamasser' | null;
/** Ce qu'« utiliser » ferait ici, pour le bouton contextuel. */
export function actionIci(etat: EtatPartie, s: Soldat): Action {
  if (!s.vivant) return null;
  const c = etat.charge;
  if (s.porteCharge && etat.phase === 'action' && (dansRect(SITES.A, s.x, s.y) || dansRect(SITES.B, s.x, s.y))) return 'asPoser';
  if (c.etat === 'posee' && s.camp === 'defense' && det.hypot(c.x - s.x, c.y - s.y) < CHARGE.portee && Math.abs(c.z - s.z) < 1.2) return 'asDesamorcer';
  for (const a of etat.armesSol) if (!SECONDAIRES.has(a.arme.id) && s.principale && det.hypot(a.x - s.x, a.y - s.y) < 1.6 && Math.abs(a.z - s.z) < 1.2) return 'asRamasser';
  return null;
}

export const HUD = `<div id="as-sang" class="plein"></div><div id="as-gris" class="plein"></div><div id="as-blanc" class="plein"></div><div id="as-lunette" class="plein"></div>
<div id="as-tact"><div id="as-manche"><i></i></div><div id="as-boutons"></div></div>
<div id="as-hud"><div id="as-mire"><i></i><i></i><i></i><i></i></div><div id="as-marque"><i></i><i></i><i></i><i></i></div><div id="as-coup"><i></i></div>
<div id="as-haut"><span class="as-vies" id="as-vies0"></span><b id="as-s0"></b><span id="as-heure"></span><b id="as-s1"></b><span class="as-vies" id="as-vies1"></span></div>
<canvas id="as-radar"></canvas><div id="as-zone"></div><div id="as-fil"></div><div id="as-titre"><b></b><span></span></div><div id="as-suivi"></div><div id="as-porteur"></div>
<div id="as-bas"><div><b id="as-pv"></b><small id="as-armure"></small></div><div id="as-argent"><b></b></div><div><b id="as-balles"></b><small id="as-arme"></small></div></div></div>`;

export interface Hud {
  evenement(e: Evenement, etat: EtatPartie, moi: number, yaw: number): void;
  /** `eMire` : demi-écart de la mire (px) ; `suivi` : équipier suivi après la mort. */
  voir(dt: number, etat: EtatPartie, moi: number, yaw: number, eMire: number, lunette: boolean, dessus: boolean, suivi: number): void;
  vider(): void;
}

const ecrits = new WeakMap<Element, string>();
/** Écrit le texte d'un élément s'il change. */
export function ecrire(e: Element, v: string): void { if (ecrits.get(e) !== v) { ecrits.set(e, v); e.textContent = v; } }

export function creerHud(racine: HTMLElement): Hud {
  const q = <T extends HTMLElement = HTMLElement>(s: string): T => racine.querySelector<T>(s)!;
  const score = [q('#as-s0'), q('#as-s1')], vies = [q('#as-vies0'), q('#as-vies1')], horloge = q('#as-heure');
  const pv = q('#as-pv'), armure = q('#as-armure'), argent = q('#as-argent b'), balles = q('#as-balles'), arme = q('#as-arme'), zone = q('#as-zone'), porteur = q('#as-porteur'), suiviE = q('#as-suivi');
  const mire = q('#as-mire'), marque = q('#as-marque'), coup = q('#as-coup'), sang = q('#as-sang'), blanc = q('#as-blanc'), gris = q('#as-gris'), lunetteE = q('#as-lunette');
  const titre = q('#as-titre'), fil = q('#as-fil'), radar = creerRadar(q<HTMLCanvasElement>('#as-radar'));
  const styles = new Map<HTMLElement, Record<string, string>>();
  const regle = (e: HTMLElement, prop: string, v: string): void => {
    let s = styles.get(e); if (!s) styles.set(e, s = {});
    if (s[prop] !== v) { s[prop] = v; e.style.setProperty(prop, v); }
  };
  for (const v of vies) for (let i = 0; i < 4; i++) v.append(document.createElement('i'));
  let tMarque = 0, tCoup = 0, tTitre = 0, capCoup = 0, kSang = 0;
  const lignes: { el: HTMLElement; t: number }[] = [];

  function annoncer(a: string, b = '', duree = 2.6): void { titre.firstElementChild!.textContent = a; titre.lastElementChild!.textContent = b; titre.classList.add('on'); tTitre = duree; }

  return {
    evenement(e, etat, moi, yaw) {
      const s = etat.soldats[moi];
      if (e.type === 'touche') {
        if (e.tireur === moi && e.cible !== moi) { tMarque = 0.22; marque.classList.toggle('tete', e.zone === 'tete'); }
        if (e.cible === moi) {
          const a = etat.soldats[e.tireur]; tCoup = e.tireur === moi ? 0 : 0.9; kSang = Math.min(1, kSang + e.degats / 70);
          if (a) capCoup = tour(det.atan2(a.y - s.y, a.x - s.x) - yaw);
        }
      } else if (e.type === 'mort') {
        const l = document.createElement('div'), em = document.createElement('em');
        em.innerHTML = picto(e.cause) + (e.tete ? picto('tete') : ''); em.title = nomObjet(e.cause);
        l.append(e.tueur === null || e.tueur === e.victime ? '' : nomSoldat(etat.soldats[e.tueur], moi), em, nomSoldat(etat.soldats[e.victime], moi));
        fil.append(l); lignes.push({ el: l, t: 5 });
        if (lignes.length > 4) lignes.shift()!.el.remove();
      } else if (e.type === 'debutManche') annoncer(t('asManche', { n: bloc(String(e.manche)) }), t(s.camp === 'attaque' ? 'asAttaque' : 'asDefense'), 2);
      else if (e.type === 'poseFin') annoncer(t('asPosee', { s: e.site }), '', 2.2);
      else if (e.type === 'miTemps') annoncer(t('asMiTemps'), '', 3);
      else if (e.type === 'finManche') annoncer(t(e.vainqueur === s.equipe ? 'asGagnee' : 'asPerdue'),
        t(e.raison === 'elimination' ? 'asElimination' : e.raison === 'temps' ? 'asTemps' : e.raison === 'explosion' ? 'asExplosion' : 'asDesamorcage'), 4);
    },
    voir(dt, etat, moi, yaw, eMire, lunette, dessus, suivi) {
      const s = etat.soldats[moi], c = etat.charge;
      ecrire(score[0], String(etat.score[s.equipe])); ecrire(score[1], String(etat.score[1 - s.equipe]));
      ecrire(horloge, heure(etat.phase === 'posee' ? c.restant : etat.restant)); horloge.classList.toggle('charge', etat.phase === 'posee');
      let a = 0, b = 0;
      for (const o of etat.soldats) if (o.vivant) { if (o.equipe === s.equipe) a++; else b++; }
      for (let i = 0; i < 4; i++) { vies[0].children[i].classList.toggle('on', i < a); vies[1].children[i].classList.toggle('on', i < b); }
      const v = suivi >= 0 && !s.vivant ? etat.soldats[suivi] : s;
      ecrire(pv, `✚ ${bloc(String(Math.max(0, Math.ceil(v.pv))))}`);
      ecrire(armure, v.armure > 0 ? `${t(v.casque ? 'asCasque' : 'asArmure')} ${Math.ceil(v.armure)}` : '—');
      ecrire(argent, `${s.argent} €`);
      const m = v.enMain === v.principale?.id ? v.principale : v.enMain === v.secondaire?.id ? v.secondaire : null;
      ecrire(balles, m ? `${m.chargeur} / ${m.reserve}` : v.enMain in ARMES ? '—' : String(v.grenades[v.enMain as keyof typeof v.grenades]));
      ecrire(arme, v.recharge > 0 ? `${nomObjet(v.enMain)} …` : nomObjet(v.enMain));
      const z = zoneDe(v.x, v.y); ecrire(zone, z);
      ecrire(porteur, s.vivant && s.porteCharge ? t('asPorteur') : '');
      ecrire(suiviE, !s.vivant && suivi >= 0 ? t('asSuivi', { n: nomSoldat(etat.soldats[suivi], moi) }) : '');
      regle(mire, 'display', !s.vivant || lunette || etat.phase === 'finPartie' ? 'none' : '');
      regle(mire, '--e', `${Math.round(eMire)}px`); mire.classList.toggle('dessus', dessus);
      regle(lunetteE, 'display', lunette && s.vivant ? 'block' : 'none');
      tMarque = Math.max(0, tMarque - dt); regle(marque, 'opacity', tMarque > 0 ? '1' : '0');
      tCoup = Math.max(0, tCoup - dt); regle(coup, 'opacity', Math.min(1, tCoup * 2).toFixed(1));
      if (tCoup > 0) regle(coup, 'transform', `rotate(${Math.round(-capCoup * 180 / Math.PI)}deg)`);
      kSang = Math.max(0, kSang - dt * 1.4); regle(sang, 'opacity', (s.vivant ? kSang : 0).toFixed(2));
      regle(blanc, 'opacity', s.vivant ? Math.min(1, s.aveugle / 1.4).toFixed(2) : '0');
      let fumee = 0;
      const ez = s.z + s.hauteur;
      for (const f of etat.fumees) { const dx = s.x - f.x, dy = s.y - f.y, dz = ez - f.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < f.rayon) fumee = Math.max(fumee, Math.min(0.92, (f.rayon - d) / 1.2)); }
      regle(gris, 'opacity', (s.vivant ? fumee : 0).toFixed(2));
      if (tTitre > 0 && (tTitre -= dt) <= 0) titre.classList.remove('on');
      for (let i = lignes.length - 1; i >= 0; i--) if ((lignes[i].t -= dt) <= 0) { lignes[i].el.remove(); lignes.splice(i, 1); }
      radar.dessiner(etat, moi, v.x, v.y, yaw);
    },
    vider() { for (const l of lignes) l.el.remove(); lignes.length = 0; titre.classList.remove('on'); tMarque = tCoup = tTitre = kSang = 0; },
  };
}
