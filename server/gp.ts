// Le Grand Prix à plusieurs (T764), côté serveur : le salon d'attente, les places, qui conduit les concurrents automatiques, l'instant
// du départ, les arrivées, et le relais des voitures entre les seuls pilotes d'une course. Aucune physique : shared/gp-salon.ts dit les
// messages, les téléphones simulent (shared/gp-enligne.ts). Rien n'est écrit en base.
import { randomBytes } from 'node:crypto';
import { LONGUEUR, TOURS } from '../shared/gp';
import { AVANCE_MS, CHOC_M, classer, CLOTURE_MS, COURSE_MAX_MS, ecartLignes, ecritTrame, FIN_M, HUMAINS_MIN, ligneValide, MAIN_MS, metres, PREPA_MS, RELEVE_MS, RESTE_MS, RETOUR_MS, SALON_MUET_MS, SIEGES, TEMPS_MIN_S, type Place } from '../shared/gp-salon';
import { cadence } from './garde';

export interface Pilote { id: number; name: string; ready: boolean; vu: number; actif: number; cd: Record<string, number> }
/** Une place : son joueur (absent : concurrent automatique, parti, ou coupé depuis `coupe`), le secret qui la lui rend, sa dernière ligne. */
interface Siege<P> { p: P | null; cle: string; coupe: number; pret: boolean; l: number[] | null; ms: number; neuf: boolean; sauts: number }
interface Course<P> { n: number; sieges: Siege<P>[]; places: Place[]; ia: number; vuIa: number; debut: number; vert: number; premier: number; fini: number; cl?: number[] }
export interface Fils<P> { texte(p: P, o: object): void; trame(p: P, t: Uint8Array): void }

const nombre = (v: unknown, max: number): number => typeof v === 'number' && Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0;

export function ouvrirGp<P extends Pilote>(fils: Fils<P>): { message(p: P, m: Record<string, unknown>, now: number): void; quitte(p: P, now: number): void; tour(now: number): void } {
  let salon: P[] = [], numero = 0;
  const courses = new Set<Course<P>>(), ou = new Map<P, Course<P>>();
  const siegeDe = (c: Course<P>, p: P): number => c.sieges.findIndex(s => s.p === p);

  // qui a la main, à deux ou plus, et jusqu'à quand sans un geste de lui
  let main: P | null = null, echeance = 0;
  function direSalon(now: number): void {
    const hote = salon.length >= HUMAINS_MIN ? salon[0] : null;
    if (hote !== main) { main = hote; echeance = now + MAIN_MS; }
    const o = { t: 'gp', e: 'salon', l: salon.map(p => [p.id, p.name]), ...(main && { r: Math.max(0, echeance - now) }) };
    for (const p of salon) fils.texte(p, o);
  }
  const quitteSalon = (p: P, now: number): void => { if (salon.includes(p)) { salon = salon.filter(q => q !== p); direSalon(now); } };
  function dire(c: Course<P>): void {
    c.sieges.forEach((s, i) => { if (s.p) fils.texte(s.p, { t: 'gp', e: 'course', n: c.n, s: i, k: s.cle, l: c.places, ia: c.ia, d: c.vert, ...(c.cl && { cl: c.cl }) }); });
  }
  function lancer(now: number): void {
    const humains = salon; salon = []; main = null;
    const c: Course<P> = {
      n: ++numero, ia: 0, vuIa: now, debut: now, vert: 0, premier: 0, fini: 0,
      sieges: Array.from({ length: SIEGES }, (_, i) => ({ p: humains[i] ?? null, cle: humains[i] ? randomBytes(8).toString('hex') : '', coupe: 0, pret: false, l: null, ms: 0, neuf: false, sauts: 0 })),
      places: Array.from({ length: SIEGES }, (_, i): Place => humains[i] ? [humains[i].id, humains[i].name, 0, 0] : [-1, '', 0, 0]),
    };
    courses.add(c); for (const p of humains) ou.set(p, c);
    dire(c);
  }
  /** Il quitte la course pour de bon : sa voiture disparaît chez les autres. */
  function abandonne(c: Course<P>, i: number, now: number): void {
    const s = c.sieges[i]; if (s.p) ou.delete(s.p);
    s.p = null; s.cle = ''; c.places[i][2] = 1;
    if (c.sieges.every(q => !q.cle)) { courses.delete(c); return; }
    if (c.ia === i) releve(c, now);
    dire(c);
  }
  /** Les concurrents automatiques passent au suivant des humains présents ; personne d'autre : on garde le même. */
  function releve(c: Course<P>, now: number): boolean {
    for (let k = 1; k < SIEGES; k++) { const i = (c.ia + k) % SIEGES, p = c.sieges[i].p; if (p && now - p.vu < RELEVE_MS) { c.ia = i; c.vuIa = now; return true; } }
    return false;
  }
  function cloture(c: Course<P>, now: number): void { c.fini = now; c.cl = classer(c.places, c.sieges.map(s => s.l ? metres(s.l) : -1e4)); }

  function voitures(c: Course<P>, i: number, v: unknown, now: number): void {
    if (!Array.isArray(v) || !c.vert) return;
    for (const l of v.slice(0, SIEGES)) {
      if (!ligneValide(l)) continue;
      const k = l[0], s = c.sieges[k], auto = c.places[k][0] < 0;
      if (k !== i && !(auto && c.ia === i)) continue;
      // un bond isolé est ignoré ; s'il persiste (retour d'une coupure), la position est acceptée, comme pour un joueur de la place
      if (s.l && ecartLignes(s.l, l) > 95 * (now - s.ms) / 1000 + 12 && ++s.sauts < 5) continue;
      s.sauts = 0; s.l = l; s.ms = now; s.neuf = true;
      if (auto) c.vuIa = now;
    }
  }

  return {
    message(p, m, now) {
      if (!p.ready) return;
      const c = ou.get(p), i = c ? siegeDe(c, p) : -1;
      switch (m.a) {
        case 'entre':
          // chaque demande fait répondre tout le salon ou la course : bornée dans tous les cas
          if (!cadence(p.cd, 'gpEntre', now, 4, 1000)) return;
          // revenu d'une coupure, il se croit encore au salon : la course est partie sans qu'il le sache
          if (c && m.r === 1 && !c.cl) { dire(c); return; }
          if (salon.includes(p)) { direSalon(now); return; }
          if (c) abandonne(c, i, now);
          p.actif = now; salon.push(p); direSalon(now);
          if (salon.length === SIEGES) lancer(now);
          break;
        case 'sort': quitteSalon(p, now); if (c) abandonne(c, i, now); break;
        case 'la': if (salon[0] === p && cadence(p.cd, 'gpLa', now, 2, 1000)) { p.actif = now; echeance = now + MAIN_MS; direSalon(now); } break;
        case 'lance': if (salon[0] === p && salon.length >= HUMAINS_MIN) { p.actif = now; lancer(now); } break;
        case 'pret': if (c) c.sieges[i].pret = true; break;
        case 'heure': if (cadence(p.cd, 'gpHeure', now, 12, 400)) fils.texte(p, { t: 'gp', e: 'heure', c: nombre(m.c, 1e13), s: now }); break;
        case 'revient': {
          if (!cadence(p.cd, 'gpRevient', now, 4, 1000)) return;
          const d = [...courses].find(q => q.n === m.n), k = d && typeof m.k === 'string' && m.k ? d.sieges.findIndex(s => s.cle === m.k) : -1;
          if (!d || k < 0) { fils.texte(p, { t: 'gp', e: 'perdue', n: nombre(m.n, 1e9) }); return; }
          const s = d.sieges[k]; if (s.p) ou.delete(s.p);
          s.p = p; s.coupe = 0; ou.set(p, d); d.places[k][0] = p.id; dire(d);
          break;
        }
        case 'v': if (c && cadence(p.cd, 'gpV', now, 8, 50)) { p.actif = now; voitures(c, i, m.v, now); } break;
        case 'choc': {
          const s = nombre(m.s, SIEGES - 1), d = nombre(m.d, SIEGES - 1);
          if (!c || !c.sieges[s] || !c.sieges[d] || s === d || (d !== i && !(c.places[d][0] < 0 && c.ia === i)) || !cadence(p.cd, 'gpChoc', now, 8, 150)) return;
          const vu = c.sieges[s].l, moi = c.sieges[d].l;
          if (vu && moi && ecartLignes(vu, moi) > CHOC_M) return;
          const q = c.sieges[c.places[s][0] < 0 ? c.ia : s].p;
          if (q && q !== p) fils.texte(q, { t: 'gp', e: 'choc', s, d, x: nombre(m.x, 15), y: nombre(m.y, 15) });
          break;
        }
        case 'fin': {
          const s = nombre(m.s, SIEGES - 1), f = nombre(m.f, 1e4);
          if (!c || !c.vert || c.cl || !c.places[s] || c.places[s][3] || c.places[s][2] || (s !== i && !(c.places[s][0] < 0 && c.ia === i))) return;
          const l = c.sieges[s].l;
          // le téléphone redit son arrivée chaque seconde : une position en retard ne la perd pas
          if (f < TEMPS_MIN_S || f > (now - c.vert) / 1000 + 1 || !l || metres(l) < TOURS * LONGUEUR - FIN_M) return;
          c.places[s][3] = Math.round(f * 1000) / 1000;
          if (c.places[s][0] >= 0 && !c.premier) c.premier = now;
          dire(c);
          break;
        }
      }
    },
    /** Sa connexion est fermée : il sort du salon ; en course, sa place l'attend RETOUR_MS. */
    quitte(p, now) {
      quitteSalon(p, now);
      const c = ou.get(p); if (!c) return;
      const i = siegeDe(c, p); ou.delete(p); c.sieges[i].p = null; c.sieges[i].coupe = now;
      if (c.ia === i && releve(c, now)) dire(c);
    },
    tour(now) {
      // muet : sorti, et dit à lui aussi (sa liaison tient peut-être : sa page reviendra dans le salon) ; qui répond n'est pas un absent
      for (const p of salon) if (now - p.vu > SALON_MUET_MS) { quitteSalon(p, now); fils.texte(p, { t: 'gp', e: 'salon', l: [] }); } else p.actif = now;
      if (main && now >= echeance) { salon.push(salon.shift()!); direSalon(now); }
      for (const c of courses) {
        let change = false;
        const presents = c.sieges.filter(s => s.p);
        if (!c.vert && (presents.every(s => s.pret) || now - c.debut > PREPA_MS)) { c.vert = now + AVANCE_MS; c.vuIa = c.vert; change = true; }
        if (c.vert && c.places.some(l => l[0] < 0) && now - c.vuIa > RELEVE_MS && releve(c, now)) change = true;
        // tous les humains encore en course sont arrivés, ou les derniers ont eu leur temps ; un pilote coupé est attendu
        if (c.vert && !c.cl && (c.places.every(l => l[0] < 0 || l[2] || l[3]) || (c.premier && now - c.premier > CLOTURE_MS) || now - c.debut > COURSE_MAX_MS)) { cloture(c, now); change = true; }
        if (change) dire(c);
        for (let i = 0; i < SIEGES; i++) if (c.sieges[i].coupe && now - c.sieges[i].coupe > RETOUR_MS) { c.sieges[i].coupe = 0; abandonne(c, i, now); }
        if (c.fini && now - c.fini > RESTE_MS) { for (const s of c.sieges) if (s.p) ou.delete(s.p); courses.delete(c); continue; }
        // les voitures des autres, à chacun ; jamais les siennes
        c.sieges.forEach((s, i) => {
          if (!s.p) return;
          const l: number[][] = [];
          c.sieges.forEach((q, k) => { if (q.neuf && q.l && k !== i && !(c.places[k][0] < 0 && c.ia === i)) l.push(q.l); });
          if (l.length) fils.trame(s.p, ecritTrame(l));
        });
        for (const s of c.sieges) s.neuf = false;
      }
    },
  };
}
