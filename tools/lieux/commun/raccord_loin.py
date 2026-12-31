"""T681 : le raccord de deux lieux en chaîne que rien ne sépare (une avenue qui débouche sur une place ronde), écrit dans la fiche.

Même entrée que `voisin.raccorder` (T402), qui reste celle des fiches sans `vue`. Avec `vue`, les triangles sortent du paquet du voisin par
`vue_lointaine.poser` : à leur place, avec leurs matériaux, leurs images réduites `k` fois. `r` (`style.voisin` du parent, `style.repli` de
l'enfant) : { `nom`, `sol` [profondeur du sol pris au voisin depuis la porte, 0], `vue` { `x`, `y` : où l'on se tient (mètres du jeu), `caps` :
écarts (degrés) au cap qui vise la porte, `pixels` (plus petit triangle gardé ; quatre fois plus à moins de `pres` m de la porte, où l'on
n'attend qu'un chargement en retard), `k`, `k_sol`, `sans` (débuts de noms laissés), `zone` [x0, y0, x1, y1], `en`, `modeles` [[modèle, copies]],
`entiers`, `arbres` (lots de copies du voisin posés en images `arbre-loin`), `fondre` [[lot versé, lot qui le reçoit]] (noms sans le préfixe),
`plafond` (triangles : `pixels` monte de 15 % jusqu'à le tenir), `sol_plat` (T685 : le sol du voisin sans ce qui dépasse de sa feuille, bordures de
pelouse 2 cm plus haut et masses pleines : 1 164 triangles du Rond-Point qu'on ne distingue pas de l'avenue), `silhouettes` (T702,
`rue_de_loin.py` : réverbères et voitures garées, en plus du `plafond`) } }."""
import math

import numpy as np

import rue_de_loin as RL
import voisin as VS
import vue_lointaine as VL


def raccorder(B, mailles, textures, mats, nom, porte, pre, sens, r, copies):
    """Rend le nombre de triangles posés (None par l'ancienne voie)."""
    if 'vue' not in r: return VS.raccorder(B, mailles, textures, mats, nom, porte, pre, sens, r)
    u = r['vue']; q = VS.Porte(porte, sens); gx, gy = q.jeu(0, 0); fx, fy = q.jeu(0, r['sol'][0]); pres = u.get('pres', 20)
    if abs(fy - gy) > 0.01: raise SystemExit('raccord_loin : porte en biais, le sol du voisin se coupe par plans x (%s)' % porte)
    poses = [(x, y, math.degrees(math.atan2(gy - y, gx - x)) + c, 4 if abs(q.lieu(x, y)[1]) < pres else 1) for x in u['x'] for y in u['y'] for c in u['caps']]
    def poser(px):
        M, T, K = [], [], []; n = VL.poser(M, T, K, nom, pre, [(*p[:3], p[3] * px) for p in poses], k=u.get('k', 4), sans=tuple(u.get('sans', ())), zone=u.get('zone'), sol=(min(gx, fx), max(gx, fx)), k_sol=u.get('k_sol', 4),
                                           modeles=[tuple(m) for m in u.get('modeles', [])], en=u.get('en', ''), entiers=tuple(u.get('entiers', ())))
        for m in (e['m'] for e in M if u.get('sol_plat') and e['nom'] == pre + '-sol'):
            P = np.asarray(m.a['position'], float).reshape(-1, 3); idx = np.asarray(m.idx).reshape(-1, 3); s, inv = np.unique(idx[P[idx][:, :, 1].max(1) < max(0.0, P[:, 1].min()) + 0.01], return_inverse=True)
            m.a = {a: np.asarray(v, float).reshape(len(P), -1)[s].reshape(-1).tolist() for a, v in m.a.items()}; m.idx = [int(i) for i in inv.reshape(-1)]
        return M, T, K, n
    px = u.get('pixels', 12); M, T, K, n = poser(px)
    while 'plafond' in u and sum(e['m'].tri() for e in M) > u['plafond']: px *= 1.15; M, T, K, n = poser(px)      # le plafond de triangles de la fiche : de plus gros triangles seulement
    N = {e['nom']: e for e in M}
    for a, b in u.get('fondre', []):                                              # un lot versé dans un autre de même image : un appel de moins
        if pre + '-' + a in N and pre + '-' + b in N: VS.joindre(N[pre + '-' + b]['m'], N[pre + '-' + a]['m'], 'ombre' in a and b.endswith('-dos')); M.remove(N[pre + '-' + a])
    pris = {e['mat'] for e in M}; K = [m for m in K if m['nom'] in pris]; lues = {t for m in K for t in m.get('tex', {}).values()}; T = [t for t in T if t['nom'] in lues]
    if 'silhouettes' in u: print('  %s-volumes : %d réverbères et %d voitures garées en silhouettes' % (pre, *RL.verser(N[pre + '-volumes']['m'], nom, u['silhouettes'])))
    mailles += M; textures += T; mats += K; copies += [VL.arbres_loin(nom, lot, pre + '-arbres') for lot in u.get('arbres', [])]
    print('  %s : %d triangles pris à %s (%d poses, %.1f pixels) : %s' % (pre, sum(e['m'].tri() for e in M), nom, len(poses), px, ' '.join('%s %d' % (e['nom'], e['m'].tri()) for e in M))); return n
