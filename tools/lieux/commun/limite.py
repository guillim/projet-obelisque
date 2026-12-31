"""Deux lieux en chaîne qui se voient par-dessus leur porte (T625, docs/lieux/garnier.md) : le tour de l'Opéra longe le boulevard sur 150 m, et
chacun des deux paquets dessine ce qui est chez l'autre (le dos de la banque, l'arrière du palais, le sol, les platanes). Une ligne les départage.
Chaque paquet garde sous son nom ce qui est de son côté, et range le reste dans une vue de l'autre (`loin-<enfant>-*` chez le parent, `repli-*`
chez l'enfant), que le moteur cache quand l'autre lieu est montré : rien n'est dessiné deux fois à la même place, rien ne manque.

`style.limite` (ou une liste : un lieu entre son parent et son enfant, T789) { `repere` [x, y, cap] : le repère où la ligne est dite ; `ligne` [[y, x], …] : la limite, x en fonction de y, y croissant ;
`sol` [[y jusqu'où, x], …] : la même en marches droites, pour tailler le sol ; `cote` : "sud" (ce lieu est du côté des x plus grands) ou "nord" ;
`pre` : le préfixe de la vue ; `entiers` : matériaux dont le maillage reste entier sous son nom (l'autre lieu le nomme dans `remplace`) ; `sans` : matériaux qui ne vont pas dans la vue (T710 : trois glaces de vitrine, un appel ; la vitrine peinte reste derrière) ; `rendre` (T854) : maillages d'une autre vue lointaine (`loin-<troisième lieu>-*`) dont les triangles du côté de l'enfant sont rangés à la fin des indices, sous la clé `<enfant>/voisin` (`coupes`) : le moteur ne les dessine plus quand l'enfant est montré, sans un appel de plus ; `tronc` (T789) : hauteur des troncs de la vue, en mètres, au moins (sous des couronnes relevées, ils s'arrêtaient en l'air) ; `barriere` [x0, x1] : celle de la porte de l'enfant, dans le repère de cette porte }. Les deux fiches disent la même ligne.
`vue` (T789) { `nom` : l'autre lieu, `yeux` [[distance à la porte, travers], …], `caps`, `pixels`, `plafond`, `modeles`, `sans`, `zone`, `k`, `k_sol`, `garde`,
`cuits`, `siens`, `sol` [x0, x1], `tenu` [maillage d'ici, x0, y0, x1, y1] (ce que l'autre dessine là, versé dans ce maillage et toujours montré), `portee` { volumes, feuilles } (m de leur boîte : au-delà, ce morceau n'est plus dessiné) } : la vue n'est plus ce que ce lieu-ci croyait trouver là-bas, mais les triangles mêmes de l'autre paquet (`vue_lointaine.poser`), ceux
qu'on voit des `yeux` : à l'ouverture, rien ne change de place ni de hauteur. `garde` : les morceaux d'ici conservés (le sol, déjà commun) ; `cuits` :
matériaux de l'autre versés dans les volumes à leur teinte (un appel de moins) ; `siens` : ceux dont la feuille est la même ici ; `propres` : versés à la
teinte de leur propre matériau ; `tour` : voir `tourner` ; `fonds` [[x0, y0, x1, y1, hauteur, couleur], …] : un pan plein derrière une façade dont les plus
petits triangles ne passent pas le tri (sans lui, le ciel au travers), vu en ayant (x0 ; y0) à gauche, dans le repère du jeu ;
`photo` : les façades de l'autre cuites en une image sur quelques pans (`elevation.py`), et ce qu'elles cachent s'en va ; `simples` { `repere`, `copies` } : des rangs entiers d'ifs, de troncs, de lampadaires (même fichier) ; `pieds`, `fins` : ceux de `VL.poser`, dans le repère de la ligne. Construire l'autre d'abord.
"""
import io, math

import numpy as np
from PIL import Image

import vue_lointaine as VL
from elevation import Elevation, simples
from repere import RepereLieu
from voisin import K7, Paquet, cuire, joindre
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
        if reste.tri(): raise SystemExit('limite.sol : %d triangles de sol au-delà de la dernière marche (y = %s), ils seraient jetés : ajouter une marche à `style.limite.sol`' % (reste.tri(), y))      # B1272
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


def teindre(F, P, mat, m):
    """Verse `m` dans `F`, chaque triangle à la moyenne de ce qu'il montrait de sa feuille, par la couleur de son propre matériau : un monument porte déjà
    son ombre dans trois matériaux (`-soleil`, `-ombre`, `-ciel`), que `cuire` ramenait à celui du soleil ; de loin, la façade nord virait au blanc."""
    N = next(n for n in P.doc['mats'] if n['nom'] == mat); t = next(t for t in P.doc['tex'] if t['nom'] == N['tex']['map']); im = np.asarray(Image.open(io.BytesIO(P.octets(t))).convert('RGB')) if not t['c'] else P.image(t)[..., :3]
    im = im / 255.0; im = np.where(im <= 0.04045, im / 12.92, ((im + 0.055) / 1.055) ** 2.4) * (N.get('coul') or [1, 1, 1]); H, W, _ = im.shape; idx = np.array(m.idx); uv = np.array(m.a['uv'], float).reshape(-1, 2)[idx].reshape(-1, 3, 2)
    s = np.mod(np.einsum('kc,ncd->nkd', K7, uv), 1.0); c = im[np.minimum((s[..., 1] * H).astype(int), H - 1), np.minimum((s[..., 0] * W).astype(int), W - 1)].mean(1); q = Maille(F.attrs)
    q.a = {'position': np.array(m.a['position'], float).reshape(-1, 3)[idx].reshape(-1).tolist(), 'normal': np.array(m.a['normal'], float).reshape(-1, 3)[idx].reshape(-1).tolist(), 'color': np.repeat(c, 3, 0).reshape(-1).tolist()}
    q.idx = list(range(len(idx))); joindre(F, q)


def tourner(F, P, maillage, x, y, pans, profil):
    """Un corps rond de l'autre lieu (le Dôme), fait de triangles trop petits pour passer un par un le tri de `VL.poser` : la vue le perdait. Il devient
    un tour de `pans` pans sur le `profil` [[rayon, hauteur], …], chaque face à la teinte moyenne de ce qu'elle remplace ; ses triangles pris un à un s'en vont."""
    c = np.asarray(F.a['position'], float).reshape(-1, 3)[np.array(F.idx).reshape(-1, 3)].mean(1); F = morceau(F, ~((np.hypot(c[:, 0] - x, -c[:, 2] - y) < profil[0][0] + 1) & (c[:, 1] > profil[0][1])))
    A, i = P.maille(maillage); i = i.reshape(-1, 3); t = A['position'][i].astype(float); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); aire = np.linalg.norm(n, axis=1); c = t.mean(1) - (x, 0, -y); teinte = A['color'][i].astype(float).mean(1)
    dehors = (n[:, 0] * c[:, 0] + n[:, 2] * c[:, 2] > 0) & (np.hypot(c[:, 0], c[:, 2]) < profil[0][0] + 1.5); az = np.arctan2(-c[:, 2], c[:, 0]); q = Maille(F.attrs); q.a = {k: [] for k in ('position', 'normal', 'color')}
    for (r0, z0), (r1, z1) in zip(profil, profil[1:]):
        for k in range(pans):
            a, b = 2 * math.pi * k / pans, 2 * math.pi * (k + 1) / pans; m = (a + b) / 2; pris = dehors & (c[:, 1] > z0 - 0.5) & (c[:, 1] < z1 + 0.5); pres = pris & (np.cos(az - m) > math.cos(2 * math.pi / pans)); pris = pres if pres.any() else pris
            if not pris.any(): raise SystemExit('limite, tour : rien de %s entre %s et %s m' % (maillage, z0, z1))
            ton = np.average(teinte[pris], axis=0, weights=aire[pris] + 1e-6); d = np.array([math.cos(m) * (z1 - z0), r0 - r1, -math.sin(m) * (z1 - z0)]); d /= np.linalg.norm(d)
            e = lambda r, w, z: (x + r * math.cos(w), z, -(y + r * math.sin(w)))
            for tri in [(e(r0, a, z0), e(r0, b, z0), e(r1, b, z1)), (e(r0, a, z0), e(r1, b, z1), e(r1, a, z1))][:2 if r1 else 1]:
                for s in tri: q.a['position'] += s; q.a['normal'] += d.tolist(); q.a['color'] += ton.tolist()
    q.idx = list(range(len(q.a['position']) // 3)); joindre(F, q); return F


def vue(B, l, mailles, copies, textures, mats):
    """Remplace la vue `pre-*` de `partager` par ce que l'autre paquet dessine vraiment (`style.limite.vue`, plus haut)."""
    u, pre = l['vue'], l['pre']; r = RepereLieu(*l['repere']); sens = -1 if l['cote'] == 'nord' else 1; garde = {'%s-%s' % (pre, n) for n in u.get('garde', ())}
    for e in mailles:
        # le sol gardé perd l'écran dressé à son bord : la vue continue
        if e['nom'] == pre + '-sol' and 'sol' in u: p = np.array(e['m'].a['position']).reshape(-1, 3)[np.array(e['m'].idx)].reshape(-1, 3, 3); e['m'].idx = np.array(e['m'].idx).reshape(-1, 3)[np.ptp(p[:, :, 1], axis=1) < DRESSE].ravel().tolist()
    mailles[:] = [e for e in mailles if not e['nom'].startswith(pre + '-') or e['nom'] in garde]; poses = []
    for d, t in u['yeux']:
        x, y = r.jeu(sens * d, t); g = math.degrees(math.atan2(r.y - y, r.x - x)); poses += [(x, y, g + c) for c in u['caps']]
    px = u['pixels']; photo = Elevation(Paquet(u['nom']), u['photo']) if 'photo' in u else None; murs = photo.ecrans() if photo else (); pieds = [r.jeu(*q) for q in u.get('pieds', ())]; fins = [(*r.jeu(x, y), a, b) for x, y, a, b in u.get('fins', ())]
    while True:
        M, T, K = [], [], []; VL.poser(M, T, K, u['nom'], pre, [(*p, px) for p in poses], k=u.get('k', 4), k_sol=u.get('k_sol', 4), sans=tuple(u.get('sans', ())), zone=u.get('zone'), entiers=tuple(u.get('entiers', ())), sol=u.get('sol'), modeles=[tuple(m) for m in u.get('modeles', ())], murs=murs, pieds=pieds, fins=fins)
        if sum(e['m'].tri() for e in M if not e['nom'].endswith('-sol')) <= u['plafond']: break
        px *= 1.15
    P = Paquet(u['nom']); V = next(e for e in M if e['mat'] == 'vcFlat')
    for e in list(M):
        court = 'z' + e['mat'][len(pre) + 2:]
        if e['nom'] == pre + '-sol' and pre + '-sol' in garde: e['nom'] = pre + '-fond'
        if e['mat'] == 't38-seine': e['nom'] = pre + '-seine'
        elif court == 'z-monument-quai' or e['mat'] == 't111-quai': joindre(V['m'], e['m']); M.remove(e)      # déjà en couleurs de sommet
        elif court in u.get('propres', ()): teindre(V['m'], P, court, e['m']); M.remove(e)
        elif court in u.get('cuits', ()): next(m for m in P.doc['mats'] if m['nom'] == court)['coul'] = [1, 1, 1]; cuire(B, V['m'], P, court, e['m'], r, 1e9); M.remove(e)
        elif court in u.get('siens', ()): e['mat'] = court
    for x0, y0, x1, y1, h, rgb in u.get('fonds', ()):
        d = math.hypot(x1 - x0, y1 - y0); n = ((y1 - y0) / d, 0, (x1 - x0) / d); q = Maille(V['m'].attrs); q.a = {'position': [x0, 0, -y0, x1, 0, -y1, x1, h, -y1, x0, h, -y0], 'normal': [*n] * 4, 'color': [((c / 255 + 0.055) / 1.055) ** 2.4 for c in rgb] * 4}; q.idx = [0, 1, 2, 0, 2, 3]; joindre(V['m'], q)
    if 'tour' in u: V['m'] = tourner(V['m'], P, **u['tour'])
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
    if 'simples' in u: simples(V['m'], P, RepereLieu(*u['simples']['repere']), u['simples']['copies'])
    if photo: photo.poser(mailles, textures, mats, pre)
    mailles += M; mats += K; textures += [t for t in T if t['nom'] in lues]
    print('limite, %s : pris à %s à %.1f pixels, %s' % (pre, u['nom'], px, ', '.join('%s %d' % (e['nom'], e['m'].tri()) for e in M)))
