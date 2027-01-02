// T1431 : la carte de l'Assaut des Invalides : coque étanche, départs, délais, vues longues.
import { describe, expect, it } from 'vitest';
import { BOITES, COULOIR_TIREUR, DEPARTS, EMPRISE, SITES, zoneDe } from '../../shared/assaut/carte';
import { HAUT_DEBOUT, SOUS_YEUX, chevauche, creerMonde, mondeAssaut, visible, rayon } from '../../shared/assaut/collision';
import { creerChemin, navigation } from '../../shared/assaut/chemins';
import type { Boite, Camp, NomSite, Vec3 } from '../../shared/assaut/types';

const m = mondeAssaut(), nav = navigation(), YEUX = HAUT_DEBOUT - SOUS_YEUX;

// Remplissage d'une tranche horizontale depuis un départ : atteint-on le bord de l'emprise ?
function fuit(boites: readonly Boite[], z: number): boolean {
  const P = 0.4, nx = Math.ceil((EMPRISE.x1 - EMPRISE.x0) / P), ny = Math.ceil((EMPRISE.y1 - EMPRISE.y0) / P);
  const plein = new Uint8Array(nx * ny);
  for (const b of boites) {
    if (b.z0 > z || b.z1 < z) continue;
    for (let j = Math.max(0, Math.ceil((b.y0 - EMPRISE.y0) / P - 0.5)); j < ny && EMPRISE.y0 + (j + 0.5) * P <= b.y1; j++)
      for (let i = Math.max(0, Math.ceil((b.x0 - EMPRISE.x0) / P - 0.5)); i < nx && EMPRISE.x0 + (i + 0.5) * P <= b.x1; i++) plein[j * nx + i] = 1;
  }
  const d = DEPARTS.attaque[0], file = [Math.floor((d.y - EMPRISE.y0) / P) * nx + Math.floor((d.x - EMPRISE.x0) / P)];
  plein[file[0]] = 1;
  for (let t = 0; t < file.length; t++) {
    const c = file[t], i = c % nx, j = (c / nx) | 0;
    if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) return true;
    for (const v of [c - 1, c + 1, c - nx, c + nx]) if (!plein[v]) { plein[v] = 1; file.push(v); }
  }
  return false;
}

describe('carte de l\'Assaut', () => {
  it('coque étanche jusqu\'à 12 m', () => {
    for (let z = 0.2; z <= 12; z += 0.5) expect(fuit(BOITES, z), `z ${z}`).toBe(false);
    // Témoin : sans le mur qui borde la galerie ouest, la fuite se voit.
    expect(fuit(BOITES.filter(b => !(b.genre === 'mur' && b.x0 === EMPRISE.x0 && b.y0 < 0 && b.y1 > 0)), 1)).toBe(true);
  });

  it('au plus 300 boîtes bien formées, au plus 55 couverts isolés', () => {
    expect(BOITES.length).toBeLessThanOrEqual(300);
    for (const b of BOITES) expect(b.x0 < b.x1 && b.y0 < b.y1 && b.z0 < b.z1).toBe(true);
    const couverts = BOITES.filter(b => ['caisse', 'bloc', 'muret', 'sacs', 'canon'].includes(b.genre) && b.nom !== 'depot' && b.nom !== 'statue');
    expect(couverts.length).toBeLessThanOrEqual(55);
  });

  it('aucun vide de moins de 1,6 m entre deux obstacles : ils se touchent ou l\'on passe', () => {
    const vides = (boites: readonly Boite[]) => {
      const s = boites.filter(b => b.z0 < 1.8 && b.z1 > 0.45), out: string[] = [];
      for (const a of s) for (const b of s) for (const [u, v] of [['x', 'y'], ['y', 'x']] as const) {
        const u0 = a[`${u}1`], u1 = b[`${u}0`], v0 = Math.max(a[`${v}0`], b[`${v}0`]), v1 = Math.min(a[`${v}1`], b[`${v}1`]);
        if (u1 - u0 <= 0.05 || u1 - u0 >= 1.59 || v1 - v0 <= 0.05) continue;
        // Déjà bouché par une troisième boîte ?
        if (!s.some(c => c[`${u}0`] < u1 - 0.01 && c[`${u}1`] > u0 + 0.01 && c[`${v}0`] < v1 - 0.01 && c[`${v}1`] > v0 + 0.01)) out.push(`${u} ${(u1 - u0).toFixed(2)} à (${u0}, ${v0}) sur ${u}`);
      }
      return out;
    };
    expect(vides(BOITES)).toEqual([]);
    expect(vides([...BOITES, { x0: 21.2, y0: -9, z0: 0, x1: 22, y1: -8, z1: 2, matiere: 'bois', genre: 'caisse' }, { x0: 23, y0: -9, z0: 0, x1: 24, y1: -8, z1: 2, matiere: 'bois', genre: 'caisse' }]).length).toBeGreaterThan(0);
  });

  it('cinq départs libres au moins par camp, sites nommés', () => {
    for (const camp of ['attaque', 'defense'] as Camp[]) {
      expect(DEPARTS[camp].length).toBeGreaterThanOrEqual(5);
      for (const d of DEPARTS[camp]) expect(chevauche(m, d.x, d.y, 0, HAUT_DEBOUT)).toBe(false);
      // T1435 : la vue porte à 8 m au moins devant chaque départ
      for (const d of DEPARTS[camp]) expect(rayon(m, { x: d.x, y: d.y, z: YEUX }, { x: Math.cos(d.yaw), y: Math.sin(d.yaw), z: 0 }, 8), `${camp} ${d.x} ${d.y}`).toBe(-1);
    }
    for (const s of ['A', 'B'] as NomSite[]) expect(zoneDe((SITES[s].x0 + SITES[s].x1) / 2, (SITES[s].y0 + SITES[s].y1) / 2)).toBe(`SITE ${s}`);
  });

  it('aucun départ ne voit un départ adverse', () => {
    for (const a of DEPARTS.attaque) for (const d of DEPARTS.defense) expect(visible(m, { x: a.x, y: a.y, z: YEUX }, { x: d.x, y: d.y, z: YEUX })).toBe(false);
  });

  it('les deux sites sont atteints des deux camps dans les délais (5,2 m/s)', () => {
    const bornes = { attaque: { A: [13, 16], B: [17, 21] }, defense: { A: [8, 11], B: [5, 8] } } as const;
    const ch = creerChemin();
    for (const camp of ['attaque', 'defense'] as const) for (const s of ['A', 'B'] as const) {
      const q = SITES[s], temps: number[] = [];
      for (const d of DEPARTS[camp]) {
        let court = Infinity;
        for (let x = q.x0 + 0.5; x < q.x1; x += 2) for (let y = q.y0 + 0.5; y < q.y1; y += 2)
          if (nav.chemin({ x: d.x, y: d.y, z: 0 }, { x, y, z: 0 }, ch)) court = Math.min(court, ch.longueur);
        temps.push(court / 5.2);
      }
      console.log(`${camp} → ${s} : ${Math.min(...temps).toFixed(1)} à ${Math.max(...temps).toFixed(1)} s`);
      expect(Math.min(...temps)).toBeGreaterThanOrEqual(bornes[camp][s][0]);
      expect(Math.max(...temps)).toBeLessThanOrEqual(bornes[camp][s][1]);
    }
  });

  it('hauteur libre de 2,4 m partout où l\'on marche', () => {
    const p: Vec3 = { x: 0, y: 0, z: 0 };
    let bas = 0;
    for (let k = 0; k < nav.haut.length; k++) {
      if (nav.haut[k] !== nav.haut[k]) continue;
      nav.position(k, p);
      if (chevauche(m, p.x, p.y, p.z, 2.4)) bas++;
    }
    expect(bas).toBe(0);
  });

  it('hors du couloir du tireur, les vues de plus de 60 m sont rares et bornées', () => {
    // Un point tous les 2 m sur tout ce qui se marche.
    const pts: Vec3[] = [], p: Vec3 = { x: 0, y: 0, z: 0 };
    for (let k = 0; k < nav.haut.length; k++) {
      if (nav.haut[k] !== nav.haut[k]) continue;
      nav.position(k, p);
      if (Math.floor((p.x - EMPRISE.x0) / 0.5) % 4 === 0 && Math.floor((p.y - EMPRISE.y0) / 0.5) % 4 === 0) pts.push({ x: p.x, y: p.y, z: p.z + YEUX });
    }
    const couloir = (q: Vec3) => q.x >= COULOIR_TIREUR.x0 && q.x <= COULOIR_TIREUR.x1;
    const compte = (monde: typeof m) => {
      let longues = 0, paires = 0, max = 0, ligne = 0;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        paires++;
        if (d <= 3600 || !visible(monde, a, b)) continue;
        if (couloir(a) && couloir(b)) { ligne = Math.max(ligne, Math.sqrt(d)); continue; }
        longues++; max = Math.max(max, Math.sqrt(d));
      }
      return { part: longues / paires, max, ligne };
    };
    const r = compte(m);
    console.log(`vues > 60 m hors couloir : ${(r.part * 100).toFixed(3)} % des paires, la plus longue ${r.max.toFixed(0)} m ; couloir ${r.ligne.toFixed(0)} m`);
    expect(r.part).toBeLessThan(0.01);
    expect(r.max).toBeLessThan(100);
    expect(r.ligne).toBeGreaterThan(60);
    // Témoin : sans les masses (atelier, dépôt, brèche, statue), les vues longues reviennent.
    expect(compte(creerMonde(BOITES.filter(b => !b.nom || b.nom === 'eglise'))).part).toBeGreaterThan(r.part * 1.5);
  });
});
