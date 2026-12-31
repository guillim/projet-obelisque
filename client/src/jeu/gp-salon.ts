// Le Grand Prix à plusieurs, côté page (T764) : la session de ce téléphone (shared/gp-enligne.ts) branchée sur la connexion, et l'écran
// de la salle d'attente. Le premier entré décide : attendre jusqu'à huit, partir dès deux, ou courir seul ; les autres peuvent courir
// seuls ou s'en aller. Hors ligne, ou face à un serveur d'avant, rien de tout cela : la course part seule, comme toujours.
import { SessionGp } from '@shared/gp-enligne';
import { HUMAINS_MIN, SIEGES } from '@shared/gp-salon';
import { ding } from '../audio';
import { net, sendGp } from '../net';
import { t as texte } from './langue';

export const session = new SessionGp(o => sendGp(o), () => performance.now());
/** Peut-on courir à plusieurs : connecté, à un serveur qui connaît les courses. */
export const aPlusieurs = (): boolean => net.online && net.gp;

/** Secondes avant que la main passe, telles qu'affichées (-1 : pas de compte). */
let secondes = -1;
let salle: HTMLElement, titre: HTMLElement, liste: HTMLElement, note: HTMLElement, lancer: HTMLButtonElement, vue = -1, liaison = 0, monde = 0;
/** `hote` : l'écran du Grand Prix ; `trame` : les voitures des autres viennent d'arriver. */
export function brancherSalon(hote: HTMLElement, quitter: () => void, trame: (t: Uint8Array) => void): void {
  net.onGp = m => session.recevoir(m); net.onGpTrame = trame;
  // quitté pendant une coupure : redit dès la liaison revenue, même hors du Grand Prix
  net.onGpLiaison = () => { if (session.ou === 'dehors') session.reliee(); };
  const bouton = (cle: 'gpSeul' | 'quitter', f: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.onclick = f; b.textContent = texte(cle); return b; };
  salle = document.createElement('div'); salle.id = 'gpSalon';
  salle.onpointerdown = () => session.present();
  titre = document.createElement('b'); liste = document.createElement('ol'); note = document.createElement('p');
  lancer = document.createElement('button'); lancer.className = 'or'; lancer.onclick = () => session.lancer();
  const boutons = document.createElement('div'); boutons.append(lancer, bouton('gpSeul', () => session.sortir()), bouton('quitter', quitter));
  salle.append(titre, liste, note, boutons); hote.append(salle);
}
/** À chaque pas du Grand Prix : la liaison tombée ou revenue, l'heure du serveur, et l'écran de la salle quand il a changé. */
export function pasSalon(hote: HTMLElement): void {
  if (session.ou !== 'dehors') {
    const la = aPlusieurs();
    // page gelée puis rendue : la coupure et le retour ont pu se faire entre deux pas
    if (!session.coupe && (!la || liaison !== net.liaisons)) session.coupee();
    if (session.coupe && la) { liaison = net.liaisons; session.reliee(); }
    session.sonder();
  }
  const reste = session.ou === 'salon' && session.mainFin && !session.coupe ? Math.max(0, Math.ceil((session.mainFin - performance.now()) / 1000)) : -1;
  if (vue === session.version && secondes === reste) return;
  vue = session.version; secondes = reste; hote.classList.toggle('salon', session.ou === 'salon');
  if (session.ou !== 'salon') { monde = 0; return; }
  const l = session.salon, n = l.length, hoteId = l[0]?.[0], moi = hoteId === net.id;
  if (n > monde && monde) ding(false); monde = n;
  titre.textContent = texte('gpSalon', { a: n, b: SIEGES });
  liste.replaceChildren(...l.map(([id, nom]) => { const li = document.createElement('li'); li.textContent = nom; if (id === net.id) li.className = 'moi'; return li; }));
  const main = reste < 0 ? '' : ' ' + texte(moi ? 'gpMain' : 'gpMainAutre', { s: reste });
  note.textContent = session.coupe ? texte('gpCoupe') : !n ? '' : (moi ? texte(n < HUMAINS_MIN ? 'gpHoteSeul' : 'gpHote', { m: SIEGES }) : texte('gpInvite', { nom: l[0][1], m: SIEGES })) + main;
  lancer.hidden = !moi || session.coupe; lancer.disabled = n < HUMAINS_MIN; lancer.textContent = texte('gpLancer', { n: Math.max(n, HUMAINS_MIN) });
}
export function entrerSalon(): void { liaison = net.liaisons; session.coupe = false; session.entrer(); }
/** Le nom du pilote local k. */
export function nomPilote(k: number): string {
  const s = session.ou === 'course' ? session.placeDe(k) : k, p = session.etat?.l[s];
  return k === 0 ? texte('gpVous') : p && p[0] >= 0 ? p[1] : texte('gpPilote', { k: s });
}
