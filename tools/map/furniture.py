#!/usr/bin/env python3
"""Place de la Concorde : mobilier urbain (T16 D-3), extraction hors ligne.

Lit les positions dérivées de tools/map/data-details/ (déjà dans le repère du jeu) :
  - bornes_in.csv        plan de voirie de la Ville de Paris, couche BORNE (Licence Ouverte v2) ;
  - signals_paris_in.csv signalisation tricolore de la Ville de Paris (musoirs, bornes hautes) ;
  - osm_points_in.csv    OpenStreetMap (ODbL) : corbeilles, arceaux vélos, bouches de métro, caméras.
Plus quelques positions relevées à la main dans docs/details-concorde.md §5 (colonnes Morris d'après la couche
CONCESSIONS de Paris, poteaux et abri de bus d'après OSM + Paris TRANSPORT), recopiées ici avec leur source.
Écrit shared/furniture-data.ts (généré, ne pas modifier à la main). Positions seulement : aucun texte, aucune image.
  python3 furniture.py
Le filtrage « jouable » (hors chaussée, hors files, hors monuments) se fait dans shared/world.ts, qui connaît les surfaces.
"""
import csv, json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
DD = os.path.join(HERE, 'data-details')
OUT = os.path.join(HERE, '..', '..', 'shared', 'furniture-data.ts')
HALF_W, HALF_H = 106.5, 172          # aire jouable (shared/world.ts, WORLD)

# Relevés à la main (docs/details-concorde.md §5) : sources citées dans le document.
MORRIS = [(-55.6, 21.4), (11.6, 170.9)]                     # Paris CONCESSIONS
BUS_POLES = [(-83.0, 155.3), (-67.0, 155.2), (-50.5, 155.2), (-75.9, -15.4)]   # OSM + Paris TRANSPORT ; le dernier est temporaire
BUS_SHELTER = [(-27.0, 119.0, 90.0)]                       # x, y, cap (°) : abri vitré le long de la chaussée, y 117..121


def rows(name):
    return list(csv.DictReader(open(os.path.join(DD, name), encoding='utf-8')))


def merge(pts, d):
    """Fusionne les points à moins de d mètres (moyenne), ordre stable."""
    out = []
    for x, y in pts:
        for q in out:
            if math.hypot(q[0] / q[2] - x, q[1] / q[2] - y) < d: q[0] += x; q[1] += y; q[2] += 1; break
        else: out.append([x, y, 1])
    return [(round(a / n, 2), round(b / n, 2)) for a, b, n in out]


def inbox(p, m=0):
    return abs(p[0]) <= HALF_W - m and abs(p[1]) <= HALF_H - m


def main():
    bornes = merge([(float(r['x']), float(r['y'])) for r in rows('bornes_in.csv') if r['layer'] == 'BORNE'], 0.35)
    bornes = sorted(p for p in bornes if inbox(p, 0.3))
    sig = rows('signals_paris_in.csv')
    mus = sorted(p for p in merge([(float(r['x']), float(r['y'])) for r in sig if r['ouvrage'] == 'Musoir'], 0.5) if inbox(p))
    bh = sorted(p for p in merge([(float(r['x']), float(r['y'])) for r in sig if r['ouvrage'] == 'Borne Haute'], 0.5) if inbox(p))
    osm = rows('osm_points_in.csv')
    cat = lambda c, f=lambda r: True: sorted((float(r['x']), float(r['y'])) for r in osm if r['category'] == c and f(r))
    bins = cat('waste_basket')
    bikes = cat('bicycle_parking')
    metro = cat('metro_entrance')
    # Caméras dôme sur mât, feu ou candélabre (celles posées sur le socle de l'obélisque ne sont pas reprises).
    cams = [p for p in cat('manhole_etc', lambda r: 'man_made=surveillance' in r['tags'] and 'camera:mount=building' not in r['tags'])]
    J = lambda v: json.dumps([list(p) for p in v], separators=(',', ':'))
    L = ['// GÉNÉRÉ par tools/map/furniture.py — ne pas modifier à la main.',
         '// Bornes, musoirs, bornes hautes : Ville de Paris, opendata.paris.fr, Licence Ouverte v2.',
         '// Corbeilles, arceaux, bouches de métro, caméras : © les contributeurs d\'OpenStreetMap, licence ODbL.',
         '// Colonnes Morris, arrêts et abri de bus : relevés dans docs/details-concorde.md §5.',
         '// Repère du jeu (mètres, origine = obélisque, y vers la rue Royale), comme shared/map-data.ts.', '',
         f'export const PARIS_BORNES: [number, number][] = {J(bornes)};   // bornes noires (plan de voirie, fusionnées à 0,35 m)',
         f'export const PARIS_MUSOIRS: [number, number][] = {J(mus)};   // caissons lumineux en nez d\'îlot',
         f'export const PARIS_BORNES_HAUTES: [number, number][] = {J(bh)};',
         f'export const OSM_BINS: [number, number][] = {J(bins)};',
         f'export const OSM_BIKE_RACKS: [number, number][] = {J(bikes)};',
         f'export const OSM_METRO: [number, number][] = {J(metro)};',
         f'export const OSM_CAMERAS: [number, number][] = {J(cams)};',
         f'export const MORRIS: [number, number][] = {J(MORRIS)};',
         f'export const BUS_POLES: [number, number][] = {J(BUS_POLES)};',
         f'export const BUS_SHELTERS: [number, number, number][] = {J(BUS_SHELTER)};   // x, y, cap en degrés']
    open(OUT, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print(len(bornes), 'bornes,', len(mus), 'musoirs,', len(bh), 'bornes hautes,', len(bins), 'corbeilles,', len(bikes), 'arceaux,',
          len(metro), 'métro,', len(cams), 'caméras →', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
