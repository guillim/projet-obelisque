// Les commandes de l'Assaut (T1435) : au doigt (manche flottant à gauche, regard à droite, boutons) et au clavier et à la
// souris. Elles tiennent le cap et le site du regard et remplissent la `Commande` de chaque pas.
import { commandeVide, type ArticleId, type Commande, type GrenadeId, type ObjetId } from '@shared/assaut/types';
import { acceleration, DOIGT, EN_LUNETTE, EN_VISANT, MANCHE, manche, SOURIS, type Marche } from './gestes';
import type { Reglages } from './reglages';

export type Touche = 'feu' | 'feug' | 'viser' | 'saut' | 'bas' | 'recharger' | 'utiliser' | 'arme' | 'explosive' | 'fumigene' | 'aveuglante';
export interface Regard { yaw: number; pitch: number; viser: boolean; lunette: boolean }
/** Ce que le mode fait des appuis qui ne sont pas des commandes. */
export interface Suites { pause(): void; echap(): void; boutique(): void; tableau(on: boolean): void; arme(): ObjetId | null; cran(c: number): ObjetId | null; grenade(): GrenadeId | null; toucher(): void }

export interface Manettes {
  readonly regard: Regard;
  /** Regard et frein de l'aide à la visée appliqués aux mouvements du doigt. */
  frein: number;
  /** La commande du prochain pas (objet réutilisé) ; les appuis brefs sont consommés. */
  commande(): Commande;
  acheter(a: ArticleId): void;
  tire(): boolean;
  actif(): boolean;
  /** Lâche tout (pause, panneau, sortie). */
  lacher(): void;
  monter(couche: HTMLElement): void;
  demonter(): void;
}

export function creerManettes(r: () => Reglages, suites: Suites): Manettes {
  const regard: Regard = { yaw: 0, pitch: 0, viser: false, lunette: false };
  const cmd = commandeVide(), m: Marche = { avant: 0, cote: 0, marche: false };
  /** Doigts posés : leur rôle et leur dernière place. */
  const doigts = new Map<number, { role: Touche | 'manche' | 'regard'; x: number; y: number; ox: number; oy: number; t: number; el: HTMLElement | null }>();
  const clavier = new Set<string>(), achats: ArticleId[] = [];
  let sautV = false, recharge = false, arme: ObjetId | null = null, grenade: GrenadeId | null = null, basV = false, lache = false;
  let sourisTir = false, sourisVise = false, couche: HTMLElement | null = null, socle: HTMLElement | null = null, pouce: HTMLElement | null = null;

  const tient = (t: Touche): boolean => { for (const d of doigts.values()) if (d.role === t) return true; return false; };
  const tire = (): boolean => sourisTir || tient('feu') || tient('feug');

  function tourner(dx: number, dy: number, k: number): void {
    const s = r(), v = regard.viser || regard.lunette;
    const f = k * (v ? s.sensViser * (regard.lunette ? EN_LUNETTE : EN_VISANT) : s.sens) * manettes.frein;
    regard.yaw -= dx * f;
    regard.pitch = Math.max(-1.45, Math.min(1.45, regard.pitch - dy * f));
    if (regard.yaw > Math.PI) regard.yaw -= 2 * Math.PI; else if (regard.yaw < -Math.PI) regard.yaw += 2 * Math.PI;
  }
  function placerManche(ox: number, oy: number, x: number, y: number): void {
    if (!socle || !pouce) return;
    const dx = x - ox, dy = y - oy, l = Math.sqrt(dx * dx + dy * dy), k = l > MANCHE ? MANCHE / l : 1;
    socle.style.transform = `translate(${ox}px,${oy}px)`; pouce.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    socle.classList.add('on'); socle.classList.toggle('lent', m.marche);
  }
  function appui(role: Touche): void {
    if (role === 'viser') regard.viser = !regard.viser;
    else if (role === 'bas') basV = !basV;
    else if (role === 'saut') { sautV = true; basV = false; }
    else if (role === 'recharger') recharge = true;
    else if (role === 'arme') arme = suites.arme();
    else if (role === 'explosive' || role === 'fumigene' || role === 'aveuglante') grenade = role;
    couche?.querySelector('[data-b=viser]')?.classList.toggle('actif', regard.viser);
    couche?.querySelector('[data-b=bas]')?.classList.toggle('actif', basV);
  }

  function bas(e: PointerEvent): void {
    e.preventDefault(); e.stopPropagation();
    suites.toucher();
    if (e.pointerType === 'mouse') {
      if (!document.pointerLockElement) { verrouiller(); return; }
      if (e.button === 0) sourisTir = true; else if (e.button === 2) sourisVise = true;
      return;
    }
    const cible = (e.target as HTMLElement).closest<HTMLElement>('[data-b]');
    const role: Touche | 'manche' | 'regard' = cible ? cible.dataset.b as Touche : e.clientX < innerWidth * 0.42 ? 'manche' : 'regard';
    if (role === 'manche') for (const d of doigts.values()) if (d.role === 'manche') return;
    doigts.set(e.pointerId, { role, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: e.timeStamp, el: cible });
    try { couche!.setPointerCapture(e.pointerId); } catch { /* pointeur déjà levé */ }
    cible?.classList.add('tenu');
    if (role === 'manche') { manche(m, 0, 0); placerManche(e.clientX, e.clientY, e.clientX, e.clientY); } else if (role !== 'regard') appui(role);
  }
  function bouge(e: PointerEvent): void {
    const d = doigts.get(e.pointerId); if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(8, e.timeStamp - d.t) / 1000;
    d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp;
    if (d.role === 'manche') {
      // le pouce qui dépasse emmène le socle : on revient en arrière sans retraverser toute la course
      const vx = e.clientX - d.ox, vy = e.clientY - d.oy, l = Math.sqrt(vx * vx + vy * vy), trop = MANCHE * 1.5;
      if (l > trop) { d.ox += vx * (1 - trop / l); d.oy += vy * (1 - trop / l); }
      manche(m, e.clientX - d.ox, e.clientY - d.oy); placerManche(d.ox, d.oy, e.clientX, e.clientY);
    } else if (d.role === 'regard' || d.role === 'feu' || d.role === 'feug') tourner(dx, dy, DOIGT * acceleration(Math.sqrt(dx * dx + dy * dy) / dt));
  }
  function leve(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { if (e.button === 0) sourisTir = false; else if (e.button === 2) sourisVise = false; }
    const d = doigts.get(e.pointerId); if (!d) return;
    doigts.delete(e.pointerId); d.el?.classList.remove('tenu');
    if (d.role === 'manche') { manche(m, 0, 0); socle?.classList.remove('on'); }
  }
  function souris(e: MouseEvent): void { if (document.pointerLockElement) tourner(e.movementX, e.movementY, SOURIS); }
  function verrouiller(): void { try { const p = couche?.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* refusé */ } }
  function change(): void { if (!document.pointerLockElement) { sourisTir = sourisVise = false; if (couche && clavierVu) suites.pause(); } }

  let clavierVu = false;
  const prises = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyR', 'KeyE', 'KeyB', 'KeyG', 'KeyX', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'KeyC', 'Space', 'Tab', 'Escape'];
  let lancer: GrenadeId | null = null;
  function enfonce(e: KeyboardEvent): void {
    if (e.metaKey || !prises.includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation(); clavierVu = true;
    if (e.repeat) return;
    suites.toucher();
    clavier.add(e.code);
    switch (e.code) {
      case 'Space': sautV = true; basV = false; break;
      case 'KeyR': recharge = true; break;
      case 'KeyB': suites.boutique(); break;
      case 'KeyG': grenade = lancer ?? suites.grenade(); break;
      case 'KeyX': lache = true; break;
      case 'Digit1': case 'Digit2': case 'Digit3': arme = suites.cran(+e.code.slice(5) - 1); break;
      case 'Digit4': lancer = suites.grenade(); break;
      case 'Tab': suites.tableau(true); break;
      case 'Escape': suites.echap(); break;
    }
  }
  function releve(e: KeyboardEvent): void {
    if (!prises.includes(e.code)) return;
    e.stopImmediatePropagation(); clavier.delete(e.code);
    if (e.code === 'Tab') suites.tableau(false);
  }
  const menu = (e: Event): void => e.preventDefault();

  function lacher(): void {
    for (const d of doigts.values()) d.el?.classList.remove('tenu');
    doigts.clear(); clavier.clear(); socle?.classList.remove('on'); manche(m, 0, 0);
    sourisTir = sourisVise = sautV = recharge = lache = false; arme = grenade = null;
  }

  const manettes: Manettes = {
    regard, frein: 1, tire, lacher,
    actif: () => doigts.size > 0 || clavier.size > 0 || sourisTir,
    acheter: a => { achats.push(a); },
    commande() {
      const k = (a: string, b: string): boolean => clavier.has(a) || clavier.has(b);
      const av = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0), co = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
      const l = av || co ? Math.sqrt(av * av + co * co) : 1, clav = av !== 0 || co !== 0;
      cmd.avant = clav ? av / l : m.avant; cmd.cote = clav ? co / l : m.cote;
      cmd.marche = clav ? k('ShiftLeft', 'ShiftRight') : m.marche;
      cmd.yaw = regard.yaw; cmd.pitch = regard.pitch;
      cmd.tir = tire(); cmd.viser = regard.viser || sourisVise;
      cmd.accroupi = basV || k('ControlLeft', 'KeyC');
      cmd.saut = sautV; cmd.recharger = recharge; cmd.utiliser = tient('utiliser') || clavier.has('KeyE');
      cmd.arme = arme; cmd.grenade = grenade; cmd.achat = achats.shift() ?? null; cmd.lacher = lache;
      sautV = recharge = lache = false; arme = grenade = null;
      return cmd;
    },
    monter(c) {
      couche = c; socle = c.querySelector('#as-manche'); pouce = socle!.firstElementChild as HTMLElement;
      c.addEventListener('pointerdown', bas); c.addEventListener('pointermove', bouge);
      c.addEventListener('pointerup', leve); c.addEventListener('pointercancel', leve); c.addEventListener('contextmenu', menu);
      addEventListener('keydown', enfonce, true); addEventListener('keyup', releve, true); addEventListener('blur', lacher);
      document.addEventListener('mousemove', souris); document.addEventListener('pointerlockchange', change);
    },
    demonter() {
      lacher(); achats.length = 0; couche = null;
      if (document.pointerLockElement) document.exitPointerLock();
      removeEventListener('keydown', enfonce, true); removeEventListener('keyup', releve, true); removeEventListener('blur', lacher);
      document.removeEventListener('mousemove', souris); document.removeEventListener('pointerlockchange', change);
    },
  };
  return manettes;
}
