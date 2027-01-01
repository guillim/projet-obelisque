"""Homme athlétique MakeHuman (CC0) : maille de base et cibles de morphologie, en centimètres, milieu des yeux à l'origine. MPFB_DATA : dossier de données de mpfb2."""
import os,sys,numpy as np
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
def charge(ethnie='caucasian',muscle=.55):
    import mh
    V,VT,F,G=mh.load_obj();m='macrodetails/'
    V=V+mh.target(f'{m}{ethnie}-male-young')+mh.target(f'{m}universal-male-young-averagemuscle-averageweight')*(1-muscle)+mh.target(f'{m}universal-male-young-maxmuscle-averageweight')*muscle
    f=[i for i,g in enumerate(G) if g=='body'];Q=np.array([[c[0] for c in F[i]]+([F[i][-1][0]] if len(F[i])==3 else []) for i in f]);QT=np.array([[c[1] for c in F[i]]+([F[i][-1][1]] if len(F[i])==3 else []) for i in f])
    o=(mh.cube(V,'joint-l-eye')+mh.cube(V,'joint-r-eye'))/2
    return (V-o)*10,Q,QT,VT,lambda n:(mh.cube(V,n)-o)*10
