// T1201 : les recherches de zones ne lisent plus que les voisines d'un point (`shared/zones.ts`) et les places assises que les solides proches
// (`shared/siege.ts`) : mêmes réponses, au bit près, que le balayage de tout le catalogue, réécrit ici.
import { describe, expect, it } from 'vitest';
import { placesDe } from '@shared/siege';
import { boiteAire, dansZone, empriseBoite, enVue, PLACE, porteProche, PORTES, NIVEAU, rangEn, VUE_M, zoneEn, ZONES } from '@shared/zones';
import * as det from '@shared/maths';
import { WALKER_R } from '@shared/walker';

const BOITES = ZONES.map(z => z.aire.map(boiteAire));
const dansPlace = (x, y) => Math.abs(x) <= PLACE.halfW && Math.abs(y) <= PLACE.halfH;
function zoneSimple(x, y, voiture) {
  if (dansPlace(x, y)) return null;
  let pied = null;
  for (let k = 0; k < ZONES.length; k++) if (dansZone(x, y, 0, BOITES[k])) { if (!voiture || !ZONES[k].pietons) return ZONES[k]; pied ??= ZONES[k]; }
  return pied;
}
function delaPorte(k, x, y, avant) {
  for (let i = 0; i < PORTES.length; i++) {
    const p = PORTES[i], autre = p.a === k ? p.b : p.b === k ? p.a : -1; if (autre < 0 || porteProche(i, x, y) !== i) continue;
    if (((x - p.x) * p.nx + (y - p.y) * p.ny > (avant === p.b ? -1 : 0)) !== (k === p.b) && dansZone(x, y, 0, BOITES[autre])) return true;
  }
  return false;
}
function rangSimple(x, y, avant) {
  if (dansPlace(x, y)) return -1;
  let r = -2;
  for (let k = 0; k < ZONES.length; k++) if ((r < 0 || NIVEAU[k] > NIVEAU[r]) && dansZone(x, y, 0, BOITES[k]) && !delaPorte(k, x, y, avant)) r = k;
  return r === -2 ? avant : r;
}
function vueSimple(px, py, x, y) {
  const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy; if (d2 >= VUE_M * VUE_M) return false;
  const n = Math.ceil(Math.sqrt(d2) / 2);
  for (let i = 1; i < n; i++) { const qx = px + dx * i / n, qy = py + dy * i / n; if (!dansPlace(qx, qy) && !zoneSimple(qx, qy, false)) return false; }
  return true;
}

/** Tirage fixe. */
const tirage = graine => () => (graine = (graine * 48271) % 2147483647) / 2147483647;
/** Le point (u, v) du repère d'une boîte. */
const dans = (b, u, v) => { const c = b.ca ?? 1, s = b.sa ?? 0, n = c * c + s * s; return [b.x + (u * c - v * s) / n, b.y + (u * s + v * c) / n]; };

/** Coins, milieux des bords et bords tirés de chaque boîte, à ±3 mm ; portes ; grille de chaque emprise ; la place et le dehors. */
function points() {
  const R = tirage(1201), P = [[0, 0], [NaN, 0], [0, NaN], [Infinity, 0], [1e9, -1e9], [-3400, 3400]], E = 0.003;
  for (const b of BOITES.flat()) {
    for (const u of [-1, -R(), 0, R(), 1]) for (const v of [-1, -R(), 0, R(), 1]) for (const du of [-E, E]) for (const dv of [-E, E]) if (Math.abs(u) === 1 || Math.abs(v) === 1) P.push(dans(b, u * b.hw + du, v * b.hh + dv));
    const [x0, x1, y0, y1] = empriseBoite(b); for (let x = x0 - 2; x < x1 + 2; x += 7.3) for (let y = y0 - 2; y < y1 + 2; y += 7.7) P.push([x, y]);
  }
  for (const p of PORTES) for (const s of [-4, -1.2, -0.99, -E, 0, E, 0.99, 4]) for (const d of [-9, -E, 0, E, 9]) P.push([p.x + s * p.nx - d * p.ny, p.y + s * p.ny + d * p.nx]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const e of [-E, E]) P.push([sx * PLACE.halfW + e, sy * PLACE.halfH + e]);
  return P;
}

describe('T1201 : zones voisines seules', () => {
  const P = points();
  it('chaque emprise contient sa boîte, tournée ou non', () => {
    const dehors = [];
    // une boîte de demi-largeur négative est vide (rien n'y est) : son emprise n'a rien à contenir
    for (const b of BOITES.flat().filter(b => b.hw >= 0 && b.hh >= 0)) {
      const [x0, x1, y0, y1] = empriseBoite(b);
      for (const u of [-b.hw, b.hw]) for (const v of [-b.hh, b.hh]) { const [x, y] = dans(b, u, v); if (!(x > x0 && x < x1 && y > y0 && y < y1)) dehors.push([b.x, b.y, x, y]); }
    }
    expect(BOITES.flat().length).toBeGreaterThan(ZONES.length);
    expect(dehors.slice(0, 5)).toEqual([]);
  });
  it('zoneEn et rangEn répondent comme le balayage de tout le catalogue', () => {
    const faux = []; let dedans = 0;
    for (const [x, y] of P) {
      const a = zoneSimple(x, y, false); if (a) dedans++;
      if (zoneEn(x, y) !== a) faux.push(['zoneEn', x, y]);
      if (zoneEn(x, y, true) !== zoneSimple(x, y, true)) faux.push(['voiture', x, y]);
      const k = a ? ZONES.indexOf(a) : -1;
      for (const avant of [-1, k, k < 0 ? 0 : PORTES[k].a]) if (rangEn(x, y, avant) !== rangSimple(x, y, avant)) faux.push(['rangEn', x, y, avant]);
    }
    expect(P.length).toBeGreaterThan(10_000);
    expect(dedans).toBeGreaterThan(P.length / 4);
    expect(dedans).toBeLessThan(P.length);
    expect(faux.slice(0, 5)).toEqual([]);
  });
  it('enVue répond comme le balayage, vu et caché', () => {
    const R = tirage(36), faux = []; let vus = 0, caches = 0;
    for (let i = 0; i < P.length; i += 3) {
      const [px, py] = P[i]; if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      const a = 2 * Math.PI * R(), d = VUE_M * 1.05 * R(), x = px + d * Math.cos(a), y = py + d * Math.sin(a), bon = vueSimple(px, py, x, y);
      if (bon) vus++; else caches++;
      if (enVue(px, py, x, y) !== bon) faux.push([px, py, x, y]);
    }
    expect(vus).toBeGreaterThan(500);
    expect(caches).toBeGreaterThan(500);
    expect(faux.slice(0, 5)).toEqual([]);
  });
});

describe('T1201 : places assises, solides proches seuls', () => {
  it('mêmes places qu’en relisant tous les solides, ronds et boîtes tournées au bord de la portée', () => {
    const DEBOUT = [0.75, 0.85, 1.0], R = tirage(7), faux = [];
    const jeu = (s, x, y) => {
      if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) - s.r;
      const dx = x - s.x, dy = y - s.y, du = Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) - s.hw, dv = Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) - s.hh;
      return du > 0 && dv > 0 ? det.hypot(du, dv) : Math.max(du, dv);
    };
    let places = 0, debouts = new Set(), sans = 0;
    for (let essai = 0; essai < 4000; essai++) {
      const l = { x: R() * 40 - 20, y: R() * 40 - 20, h: R() * 7, z: 0.44, dossier: true, places: 1 + Math.floor(R() * 8), ecart: R() };
      const solides = Array.from({ length: 6 }, () => {
        const x = l.x + R() * 24 - 12, y = l.y + R() * 24 - 12, a = R() * 7;
        return R() < 0.5 ? { kind: 'circle', x, y, r: R() * 4, z: 1 } : { kind: 'box', x, y, hw: R() * 8, hh: R() * 2, ca: det.cos(a), sa: det.sin(a), z: 1 };
      });
      const c = det.cos(l.h), s = det.sin(l.h), bon = [];
      for (let k = 0; k < l.places; k++) {
        const t = (k - (l.places - 1) / 2) * l.ecart, x = l.x - s * t, y = l.y + c * t;
        const i = DEBOUT.findIndex(d => solides.every(o => jeu(o, x + c * d, y + s * d) >= WALKER_R + 0.02));
        if (i < 0) sans++; else { debouts.add(i); bon.push({ x, y, h: l.h, z: l.z, dx: x + c * DEBOUT[i], dy: y + s * DEBOUT[i] }); }
      }
      places += bon.length;
      if (JSON.stringify(placesDe([l], solides)) !== JSON.stringify(bon)) faux.push(essai);
    }
    expect(places).toBeGreaterThan(1000);
    expect(sans).toBeGreaterThan(1000);
    expect(debouts.size).toBe(3);
    expect(faux.slice(0, 5)).toEqual([]);
  });
});
