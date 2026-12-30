"""Deux lieux en chaîne qui se voient par-dessus leur porte (T625, docs/lieux/garnier.md) : le tour de l'Opéra longe le boulevard sur 150 m, et
chacun des deux paquets dessine ce qui est chez l'autre (le dos de la banque, l'arrière du palais, le sol, les platanes). Une ligne les départage.
Chaque paquet garde sous son nom ce qui est de son côté, et range le reste dans une vue de l'autre (`loin-<enfant>-*` chez le parent, `repli-*`
chez l'enfant), que le moteur cache quand l'autre lieu est montré : rien n'est dessiné deux fois à la même place, rien ne manque.

`style.limite` { `repere` [x, y, cap] : le repère où la ligne est dite ; `ligne` [[y, x], …] : la limite, x en fonction de y, y croissant ;
`sol` [[y jusqu'où, x], …] : la même en marches droites, pour tailler le sol ; `cote` : "sud" (ce lieu est du côté des x plus grands) ou "nord" ;
`pre` : le préfixe de la vue ; `entiers` : matériaux dont le maillage reste entier sous son nom (l'autre lieu le nomme dans `remplace`) ; `sans` : matériaux qui ne vont pas dans la vue (T710 : trois glaces de vitrine, un appel ; la vitrine peinte reste derrière) ; `rendre` (T854) : maillages d'une autre vue lointaine (`loin-<troisième lieu>-*`) dont les triangles du côté de l'enfant sont rangés à la fin des indices, sous la clé `<enfant>/voisin` (`coupes`) : le moteur ne les dessine plus quand l'enfant est montré, sans un appel de plus ; `tronc` (T789) : hauteur des troncs de la vue, en mètres, au moins (sous des couronnes relevées, ils s'arrêtaient en l'air) ; `barriere` [x0, x1] : celle de la porte de l'enfant, dans le repère de cette porte }. Les deux fiches disent la même ligne.
`vue` (T789) { `nom` : l'autre lieu, `yeux` [[distance à la porte, travers], …], `caps`, `pixels`, `plafond`, `modeles`, `sans`, `zone`, `k`, `k_sol`, `garde`,
`cuits`, `siens`, `sol` [x0, x1], `tenu` [maillage d'ici, x0, y0, x1, y1] (ce que l'autre dessine là, versé dans ce maillage et toujours montré), `portee` { volumes, feuilles } (m de leur boîte : au-delà, ce morceau n'est plus dessiné) } : la vue n'est plus ce que ce lieu-ci croyait trouver là-bas, mais les triangles mêmes de l'autre paquet (`vue_lointaine.poser`), ceux
qu'on voit des `yeux` : à l'ouverture, rien ne change de place ni de hauteur. `garde` : les morceaux d'ici conservés (le sol, déjà commun) ; `cuits` :
matériaux de l'autre versés dans les volumes à leur teinte (un appel de moins) ; `siens` : ceux dont la feuille est la même ici. Construire l'autre d'abord.
"""
import math

import numpy as np

import vue_lointaine as VL
from repere import RepereLieu
from voisin import Paquet, cuire, joindre
from zones_madeleine import morceau
from zones_outils import Maille, trancher

AU_SOL = ('z-sol', 'z-bordure', 'z-peinture')
DRESSE = 0.5                                                                      # m : au-dessus, un triangle d'une feuille de sol est un pan dressé
PLEIN = ('vcFlat', 'vcFlatP')                                                     # dans un lieu, le même matériau : un seul lot pour la vue


class Limite:
    def __init__(self, l):
        self.l = l; self.r = RepereLieu(*l['repere']); self.retour = RepereLieu(*self.r.lieu(0, 0), 90.0 - math.degrees(self.r.a)); self.sens = 1 if l['cote'] == 'sud' else -1
        self.Y, self.X = np.array(l['ligne'], float).T

    def chez_moi(self, x, y):
        """Ces points du jeu sont-ils de ce côté-ci de la ligne ?"""
        a, b = self.r.lieu(np.asarray(x, float), np.asarray(y, float)); return (a - np.interp(b, self.Y, self.X)) * self.sens > 0

    def sol(self, m):
        """(chez moi, chez l'autre) d'un maillage posé au sol, taillé le long des marches `sol` : ses triangles sont trop grands pour être triés entiers.
        Ses pans dressés (le fond de 6,5 m derrière chaque façade) suivent leur façade, triés par leur milieu comme les volumes : taillé avec le sol,
        le fond de l'immeuble de `garnier` restait debout, gris, contre la vraie banque (vu de (330 ; 1071) cap 60)."""
        haut = np.asarray(m.a['position'], float).reshape(-1, 3)[np.array(m.idx, int).reshape(-1, 3)][:, :, 1].max(1) > DRESSE; haut_moi, haut_lui = self.volumes(morceau(m, haut)); m = morceau(m, ~haut)
        self.retour.maille(m); moi, lui, reste = Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes), m
        for y, x in self.l['sol']:
            tranche, reste = trancher(reste, 'y', y); nord, sud = trancher(tranche, 'x', x)
            joindre(moi, sud if self.sens > 0 else nord); joindre(lui, nord if self.sens > 0 else sud)
        self.r.maille(moi); self.r.maille(lui); joindre(moi, haut_moi); joindre(lui, haut_lui); return moi, lui

    def volumes(self, m, troncs=None):
        """(chez moi, chez l'autre) par le milieu de chaque triangle ; un houppier suit son tronc (`troncs` : x, y du jeu)."""
        if not m.tri(): return m, Maille(m.attrs, m.fixes)
        c = np.asarray(m.a['position'], float).reshape(-1, 3)[np.array(m.idx).reshape(-1, 3)].mean(1); x, y = c[:, 0], -c[:, 2]
        if troncs is not None and len(troncs):
            q = np.concatenate([((x[k:k + 512, None] - troncs[None, :, 0]) ** 2 + (y[k:k + 512, None] - troncs[None, :, 1]) ** 2).argmin(1) for k in range(0, len(x), 512)]); x, y = troncs[q, 0], troncs[q, 1]
        g = self.chez_moi(x, y); return morceau(m, g), morceau(m, ~g)


    def rendre(self, e):
        """T854 : le maillage `e`, ses triangles du côté de l'enfant rangés à la fin sous la clé que le moteur ôte quand l'enfant est montré."""
        m = e['m']; idx = np.array(m.idx, int).reshape(-1, 3); c = np.asarray(m.a['position'], float).reshape(-1, 3)[idx].mean(1); g = self.chez_moi(c[:, 0], -c[:, 2]); n = int((~g).sum())
        if not n: raise SystemExit('limite.rendre : %s n\'a rien du côté de %s' % (e['nom'], self.l['enfant']))
        m.idx = np.concatenate([idx[g], idx[~g]]).reshape(-1).tolist(); print('limite, %s : %d triangles rendus à %s' % (e['nom'], n, self.l['enfant'])); return dict(e, coupes=[[self.l['enfant'] + '/voisin', n]])


def partager(l, mailles, copies, solides, relief, jeu=lambda x, y: (x, y), troncs=None):
    """Les maillages du lieu (repère du jeu), ce qui est chez l'autre rangé dans la vue `pre-*`, un lot par matériau. Les arbres de l'autre côté
    quittent les copies : tronc en prisme et houppier dans la vue. Les solides de l'autre côté s'en vont (`solides`, `copies` : en place)."""
    L = Limite(l); pre = l['pre']; r, vue = [], {}; F = relief(); platanes = [c for c in copies if c.get('modele') == 'platane']
    if troncs is None: troncs = np.array([q for c in platanes for q in c['poses']], float).reshape(-1, 5)
    T = np.stack([troncs[:, 0], -troncs[:, 2]], 1) if len(troncs) else None
    for e in mailles:
        if e['nom'] in l.get('rendre', ()): r.append(L.rendre(e)); continue
        if e.get('modele') or e['nom'].startswith(('porte', 'repli', 'loin-')) or e['mat'] in l.get('entiers', ()): r.append(e); continue
        moi, lui = L.sol(e['m']) if e['mat'].startswith(AU_SOL) else L.volumes(e['m'], T if e['mat'] == 'z-feuilles' else None)
        if moi.tri(): r.append(dict(e, m=moi))
        if not lui.tri() or e['mat'] in l.get('sans', ()): continue
        if e['mat'] in PLEIN: joindre(F, lui)
        elif e['mat'] in vue: joindre(vue[e['mat']]['m'], lui)
        else: vue[e['mat']] = dict(e, nom='%s-%s' % (pre, e['mat'][2:]), m=lui)
    for c in platanes:
        p = np.array(c['poses'], float).reshape(-1, 5); g = L.chez_moi(p[:, 0], -p[:, 2]); c['poses'] = [round(float(v), 4) for v in p[g].reshape(-1)]
        for x, _, z, _, ech in p[~g]: F.prisme(x, -z, 0.24 * ech, 0.16 * ech, 0, max(5.6 * ech, l.get('tronc', 0.0)), 4, (158, 150, 130))
    vides = [c for c in platanes if not c['poses']]; copies[:] = [c for c in copies if c not in vides]; sert = {n for c in copies for n in (c.get('modele'), *(k[0] for k in c.get('niveaux') or []))}
    r = [e for e in r if not e.get('modele') or e['nom'] in sert or not vides]
    solides[:] = [s for s in solides if bool(L.chez_moi(*jeu(s['x'], s['y'])))]
    if F.tri(): vue['vcFlat'] = dict(nom=pre + '-volumes', mat='vcFlat', m=F)
    print('limite, %s : %s' % (pre, ', '.join('%s %d' % (e['nom'], e['m'].tri()) for e in vue.values())))
    return r + list(vue.values())


def vue(B, l, mailles, copies, textures, mats):
    """Remplace la vue `pre-*` de `partager` par ce que l'autre paquet dessine vraiment (`style.limite.vue`, plus haut)."""
    u, pre = l['vue'], l['pre']; r = RepereLieu(*l['repere']); sens = -1 if l['cote'] == 'nord' else 1; garde = {'%s-%s' % (pre, n) for n in u.get('garde', ())}
    for e in mailles:
        # le sol gardé perd l'écran dressé à son bord : la vue continue
        if e['nom'] == pre + '-sol' and 'sol' in u: p = np.array(e['m'].a['position']).reshape(-1, 3)[np.array(e['m'].idx)].reshape(-1, 3, 3); e['m'].idx = np.array(e['m'].idx).reshape(-1, 3)[np.ptp(p[:, :, 1], axis=1) < DRESSE].ravel().tolist()
    mailles[:] = [e for e in mailles if not e['nom'].startswith(pre + '-') or e['nom'] in garde]; poses = []
    for d, t in u['yeux']:
        x, y = r.jeu(sens * d, t); g = math.degrees(math.atan2(r.y - y, r.x - x)); poses += [(x, y, g + c) for c in u['caps']]
    px = u['pixels']
    while True:
        M, T, K = [], [], []; VL.poser(M, T, K, u['nom'], pre, [(*p, px) for p in poses], k=u.get('k', 4), k_sol=u.get('k_sol', 4), sans=tuple(u.get('sans', ())), zone=u.get('zone'), entiers=tuple(u.get('entiers', ())), sol=u.get('sol'), modeles=[tuple(m) for m in u.get('modeles', ())])
        if sum(e['m'].tri() for e in M if not e['nom'].endswith('-sol')) <= u['plafond']: break
        px *= 1.15
    P = Paquet(u['nom']); V = next(e for e in M if e['mat'] == 'vcFlat')
    for e in list(M):
        court = 'z' + e['mat'][len(pre) + 2:]
        if e['nom'] == pre + '-sol' and pre + '-sol' in garde: e['nom'] = pre + '-fond'
        if e['mat'] == 't38-seine': e['nom'] = pre + '-seine'
        elif court == 'z-monument-quai': joindre(V['m'], e['m']); M.remove(e)      # déjà en couleurs de sommet
        elif court in u.get('cuits', ()): next(m for m in P.doc['mats'] if m['nom'] == court)['coul'] = [1, 1, 1]; cuire(B, V['m'], P, court, e['m'], r, 1e9); M.remove(e)
        elif court in u.get('siens', ()): e['mat'] = court
    for e in M:
        p = u.get('portee', {}).get(e['nom'][len(pre) + 1:])
        if p: e['portee'] = p
    if 'tenu' in u:
        cible, x0, y0, x1, y1 = u['tenu']; hote = next(e for e in mailles if e['nom'] == cible)
        for e in P.doc['mailles']:
            if e.get('modele') or e['mat'] not in (hote['mat'], 'z-monument-quai') or e['nom'].startswith(('loin-', 'repli', 'porte')): continue
            A, i = P.maille(e['nom']); i = i.reshape(-1, 3); c = A['position'][i].mean(1); i = i[(c[:, 0] > x0) & (c[:, 0] < x1) & (-c[:, 2] > y0) & (-c[:, 2] < y1)]
            if len(i): s, q = np.unique(i.reshape(-1), return_inverse=True); m = Maille(hote['m'].attrs); m.a = {k: A[k][s].reshape(-1).tolist() for k in m.a}; m.idx = q.reshape(-1).tolist(); joindre(hote['m'], m)
        c = np.asarray(V['m'].a['position'], float).reshape(-1, 3)[np.array(V['m'].idx).reshape(-1, 3)].mean(1); V['m'] = morceau(V['m'], ~((c[:, 0] > x0) & (c[:, 0] < x1) & (-c[:, 2] > y0) & (-c[:, 2] < y1)))      # pas deux fois
    pris = {e['mat'] for e in M}; K = [m for m in K if m['nom'] in pris]; lues = {t for m in K for t in m['tex'].values()}
    mailles += M; mats += K; textures += [t for t in T if t['nom'] in lues]
    print('limite, %s : pris à %s à %.1f pixels, %s' % (pre, u['nom'], px, ', '.join('%s %d' % (e['nom'], e['m'].tri()) for e in M)))
