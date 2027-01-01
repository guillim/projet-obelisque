// Sons de l'Assaut (T1434), tous synthétisés (sons-synthese.ts) : calculés par petites tranches à l'entrée, puis joués par 24 voix au plus.
// La distance assourdit (passe-bas), retarde un peu et baisse le niveau ; un mur entre la source et l'oreille étouffe davantage.
import type * as THREE from 'three';
import { mondeAssaut, rayon } from '@shared/assaut/collision';
import type { EtatPartie, Evenement, Matiere } from '@shared/assaut/types';
import { rangBip, RECETTES } from './sons-synthese';

export interface Sons { jouer(evenements: readonly Evenement[], etat: EtatPartie, moi: number, cam: THREE.PerspectiveCamera): void; liberer(): void }
const VOIX = 24, FE = 32000, SON_PAS: Record<Matiere, string> = { pierre: 'pierre', bois: 'bois', metal: 'metal', sable: 'sable', toile: 'toile', bronze: 'metal' };
/** Portée (m) où le niveau a baissé de moitié, selon la force du bruit. */
const PRES_TIR = 16, PRES = 5;

export function creerSons(ctx: AudioContext, sortie: AudioNode): Sons {
  const noms = Object.keys(RECETTES), sons = new Map<string, AudioBuffer>(), monde = mondeAssaut(), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
  // assourdissement de l'aveuglante : tout passe par ce filtre
  const sourd = ctx.createBiquadFilter(), total = ctx.createGain(), lim = ctx.createDynamicsCompressor(); sourd.type = 'lowpass'; sourd.frequency.value = 18000; total.gain.value = 0.85; lim.threshold.value = -12; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.14; sourd.connect(total); total.connect(lim); lim.connect(sortie);
  const net = ctx.createGain(); net.connect(lim);
  const voix = Array.from({ length: VOIX }, () => { const f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.connect(g); g.connect(p); p.connect(sourd); return { f, g, p, s: null as AudioBufferSourceNode | null, fin: 0, rang: 0 }; });
  const fabriquer = (nom: string): AudioBuffer => { const a = RECETTES[nom](FE), b = ctx.createBuffer(1, a.length, FE); b.copyToChannel(a, 0); sons.set(nom, b); return b; };
  let etourdi = 0, fini = false, k = 0, tour = 0, bip = 0, alterne = 0, minuterie = 0;
  const tranche = () => { if (fini) return; const t0 = performance.now(); while (k < noms.length && performance.now() - t0 < 5) { if (!sons.has(noms[k])) fabriquer(noms[k]); k++; } if (k < noms.length) minuterie = window.setTimeout(tranche, 20); }; minuterie = window.setTimeout(tranche, 0);

  /** Bruit de l'interface ou du joueur lui-même : sans position. `x` absent = au centre. */
  function partir(nom: string, niveau: number, aigu: number, pan: number, retard: number, vitesse: number, rang: number, direct = false): void {
    const t = ctx.currentTime, b = sons.get(nom); if (!b || niveau < 0.004 || ctx.state !== 'running') return;
    // voix libre, sinon la moins importante
    let v = voix[0]; for (let i = 0; i < VOIX; i++) { const w = voix[i]; if (w.fin <= t) { v = w; break; } if (w.rang < v.rang || w.rang === v.rang && w.fin < v.fin) v = w; } if (v.fin > t && v.rang > rang) return;
    if (v.s) { v.s.stop(); v.s.disconnect(); }
    const s = ctx.createBufferSource(), d0 = t + retard; s.buffer = b; s.playbackRate.value = vitesse; v.f.frequency.setValueAtTime(aigu, t); v.g.gain.setValueAtTime(niveau, t); v.p.pan.setValueAtTime(pan, t); v.p.disconnect(); v.p.connect(direct ? net : sourd); s.connect(v.f); s.start(d0); v.s = s; v.fin = d0 + b.duration / vitesse; v.rang = rang;
  }
  function loin(nom: string, x: number, y: number, z: number, niveau: number, demi: number, cam: THREE.PerspectiveCamera, rang: number, vitesse = 1): void {
    const m = cam.matrixWorld.elements, dx = x - m[12], dy = z - m[13], dz = -y - m[14], r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01, n = niveau / (1 + (r / demi) * (r / demi)); if (n < 0.004) return;
    o.x = m[12]; o.y = -m[14]; o.z = m[13]; d.x = dx / r; d.y = -dz / r; d.z = dy / r; const mur = r > 1.5 && rayon(monde, o, d, r - 0.3, undefined, false) >= 0; const cote = (dx * m[0] + dy * m[1] + dz * m[2]) / r;
    partir(nom, n * (mur ? 0.55 : 1), Math.max(320, 19000 / (1 + r * 0.055) * (mur ? 0.2 : 1)), cote * Math.min(0.85, r * 0.4), r / 343, vitesse, rang);
  }
  const varie = () => { alterne = (alterne * 73 + 41) % 997; return 0.96 + alterne / 997 * 0.08; }, plat = (nom: string, n: number, rang = 3, retard = 0) => partir(nom, n, 20000, 0, retard, 1, rang, true);

  return {
    jouer(ev, e, moi, cam) {
      const t = ctx.currentTime; let tireur = -1;
      for (let i = 0; i < ev.length; i++) {
        const a = ev[i];
        switch (a.type) {
          case 'tir': {
            // les plombs d'une cartouche sont un seul coup
            if (tireur === a.tireur) break; tireur = a.tireur; const nom = a.arme === 'couteau' ? 'lame' : 'tir_' + a.arme;
            if (a.tireur === moi) { partir(nom, a.arme === 'couteau' ? 0.6 : 0.8, 20000, 0, 0, varie(), 9); if (a.arme === 'pompe') partir('pompe', 0.5, 9000, 0.1, 0.34, 1, 4); else if (a.arme === 'precision') partir('culasse', 0.5, 9000, 0.1, 0.5, 1, 4); else if (a.arme !== 'couteau') partir('douille', 0.5, 16000, 0.4, 0.42, varie(), 1); }
            else loin(nom, a.x, a.y, a.z, a.arme === 'couteau' ? 0.3 : 1, a.arme === 'couteau' ? PRES : PRES_TIR, cam, 7, varie()); break;
          }
          case 'impact': tour++; loin('choc_' + SON_PAS[a.matiere] + tour % 3, a.x, a.y, a.z, 0.4, PRES, cam, 2, varie()); break;
          case 'touche':
            if (a.cible === moi) partir('blesse', 0.8, 9000, 0, 0, 1, 8); else loin('chair', a.x, a.y, a.z, 0.6, PRES, cam, 4);
            if (a.tireur === moi && a.cible !== moi) plat(a.zone === 'tete' ? 'tete' : 'marqueur', 0.9, 8); break;
          case 'mort': { const s = e.soldats[a.victime]; if (s && a.victime !== moi) loin('chute', s.x, s.y, s.z + 0.3, 0.6, PRES, cam, 4); if (a.tueur === moi && a.victime !== moi) plat('tue', 0.8, 8, 0.06); break; }
          case 'rechargement': {
            const s = e.soldats[a.soldat]; if (!s) break; const total2 = Math.max(0.6, s.recharge), coups = a.arme === 'pompe';
            if (a.soldat === moi) { if (coups) for (let j = 0; j < 4; j++) partir('cartouche', 0.55, 12000, -0.15, total2 * (0.12 + j * 0.2), varie(), 5); else { partir('chargeur_sort', 0.6, 12000, -0.15, total2 * 0.18, 1, 5); partir('chargeur_entre', 0.7, 12000, -0.15, total2 * 0.62, 1, 5); } partir(coups ? 'pompe' : 'culasse', 0.5, 12000, 0.1, total2 * 0.84, 1.1, 5); }
            else loin('chargeur_sort', s.x, s.y, s.z + 1.3, 0.5, PRES, cam, 2); break;
          }
          case 'achat': case 'ramassage': if (a.soldat === moi) plat('achat', 0.8); break;
          case 'pas': { const s = e.soldats[a.soldat]; if (!s) break; tour++; const nom = 'pas_' + SON_PAS[a.matiere] + tour % 3; if (a.soldat === moi) partir(nom, 0.26, 7000, tour & 1 ? 0.12 : -0.12, 0, varie(), 1); else loin(nom, a.x, a.y, a.z, s.camp === e.soldats[moi]?.camp ? 0.45 : 0.85, 7, cam, 3, varie()); break; }
          case 'atterrissage': if (a.soldat === moi) partir('pas_pierre0', Math.min(0.9, 0.2 + a.vitesse * 0.08), 3500, 0, 0, 0.75, 3); else loin('pas_pierre0', a.x, a.y, a.z, 1, 7, cam, 3, 0.75); break;
          case 'abandon': loin('rebond', a.x, a.y, a.z + 0.1, 0.7, 7, cam, 3, 0.7); break;
          case 'pose': case 'desamorcage': { const s = e.soldats[a.soldat]; if (s) loin('touches', s.x, s.y, s.z + 0.3, 1, 6, cam, 6); break; }
          case 'poseFin': loin('pose', a.x, a.y, a.z, 1, 25, cam, 8); break;
          case 'desamorcageFin': loin('desamorce', e.charge.x, e.charge.y, e.charge.z, 1, 25, cam, 8); break;
          case 'explosion': if (a.source === 'charge') loin('grande_explosion', a.x, a.y, a.z, 1.6, 60, cam, 10); else loin('explosion', a.x, a.y, a.z, 1.3, 26, cam, 9, varie()); break;
          case 'grenade':
            if (a.phase === 'lancee') loin('goupille', a.x, a.y, a.z, 0.8, PRES, cam, 4); else if (a.phase === 'rebond') loin('rebond', a.x, a.y, a.z, 0.7, 7, cam, 4, varie());
            else if (a.phase === 'eclat') { if (a.genre === 'fumigene') loin('fumigene', a.x, a.y, a.z, 0.9, 10, cam, 6); else if (a.genre === 'aveuglante') loin('eclair', a.x, a.y, a.z, 1.2, 22, cam, 9); } break;
          case 'debutManche': plat('debut', 0.7, 8); break;
          case 'finManche': { const s = e.soldats[moi]; plat(s && s.equipe === a.vainqueur ? 'gagne' : 'perdu', 0.7, 9, 0.5); break; }
        }
      }
      // aveuglé : monde étouffé et sifflement, qui reviennent doucement
      const s = e.soldats[moi], av = s && s.vivant ? s.aveugle : 0; if (av > etourdi + 0.4) plat('sifflement', Math.min(1, av / 2.5), 9); if (av > 0 || etourdi > 0) sourd.frequency.setTargetAtTime(av > 0.05 ? 18000 * Math.pow(0.02, Math.min(1, av / 1.6)) : 18000, t, 0.06); etourdi = av;
      const c = e.charge; if (c.etat === 'posee') { const b = rangBip(c.restant); if (b !== bip) { bip = b; loin('bip', c.x, c.y, c.z + 0.15, 0.8, 14, cam, 6, c.restant < 5 ? 1.19 : 1); } }
    },
    liberer() { fini = true; clearTimeout(minuterie); for (const v of voix) { if (v.s) { v.s.stop(); v.s.disconnect(); } v.f.disconnect(); v.g.disconnect(); v.p.disconnect(); } sourd.disconnect(); total.disconnect(); net.disconnect(); lim.disconnect(); sons.clear(); },
  };
}
