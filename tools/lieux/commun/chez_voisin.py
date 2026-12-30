"""T821, `style.chez_voisin` [noms] : ce qu'un brouillon dresse dans l'aire d'un de ces lieux est à ce lieu, qui le dessine (ou y laisse la
rue) : les triangles en sont ôtés, avec les solides qui resteraient sans dessin (`client/test/t715-murs.test.mjs`)."""
import math

import numpy as np

import fiches

# enfoncement dans l'aire voisine à partir duquel on ôte (m), sous les 0,6 de l'essai ; hauteur sous laquelle c'est du sol
BORD, SOL = 0.5, 0.6


def dans(boites, P):
    """Pour chaque point [x, y] de P, est-il dans une de ces boîtes de `aire`, à plus de BORD du bord ?"""
    r = np.zeros(len(P), bool)
    for x, y, a, b, *t in boites:
        c, s = math.cos(math.radians(t[0] if t else 0)), math.sin(math.radians(t[0] if t else 0)); d = P - (x, y)
        r |= (np.abs(d @ (c, s)) <= a - BORD) & (np.abs(d @ (-s, c)) <= b - BORD)
    return r


def oter(lieux, mailles, solides, aire):
    """(maillages, solides) sans ce qui est chez `lieux` ; `aire` : celle du brouillon, repère du jeu."""
    F = fiches.fiches(); B = [b for n in lieux for b in F[n]['catalogue']['aire']]
    u = np.linspace(0, 1, 17); W = np.array([(a, b, 1 - a - b) for a in u for b in u if a + b <= 1 + 1e-9])
    for e in mailles:
        m = e['m']
        if e.get('modele') or not m.idx or e['nom'] in ['fermee-' + n for n in lieux]: continue      # la barrière qui ferme leur porte est à nous
        P = np.asarray(m.a['position'], float).reshape(-1, 3); T = np.asarray(m.idx).reshape(-1, 3); Q = P[T]
        sol = np.stack([Q[:, :, 0], -Q[:, :, 2]], 2)
        chez = dans(B, np.einsum('pk,tkc->tpc', W, sol).reshape(-1, 2)).reshape(len(T), len(W)).any(1)
        garde = T[~(chez & (Q[:, :, 1].max(1) > SOL))]
        if len(garde) == len(T): continue
        sert, idx = np.unique(garde, return_inverse=True); m.idx = idx.reshape(-1).tolist()
        for k, v in m.a.items(): m.a[k] = np.asarray(v).reshape(-1, m.attrs[k])[sert].reshape(-1).tolist()
    mien = lambda s: any(abs((s['x'] - x) * math.cos(math.radians(t[0] if t else 0)) + (s['y'] - y) * math.sin(math.radians(t[0] if t else 0))) <= a
                         and abs((s['y'] - y) * math.cos(math.radians(t[0] if t else 0)) - (s['x'] - x) * math.sin(math.radians(t[0] if t else 0))) <= b for x, y, a, b, *t in aire)
    solides = [s for s in solides if mien(s) or not dans(B, np.array([[s['x'], s['y']]]))[0]]
    return [e for e in mailles if e.get('modele') or e['m'].tri()], solides
