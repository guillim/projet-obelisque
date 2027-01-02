"""Le nez et les lèvres (T1468) : relevés denses d'une photo → ancres sur la maille, et la surface la plus lisse qui y passe.
Les 68 repères et les bosses de 8 mm de ressemble.py donnent la place du nez, pas son dessin : ni bout, ni narines, ni ailes, ni arc de la lèvre.
Ici chaque trait relevé tire les sommets qui lui répondent ; le reste suit sans pli (carré du laplacien du déplacement), la tête au-delà ne bouge pas.
  ancres(P, vues, poses)   {sommet: déplacement (cm)}, écrit par ressemble.py ecrit dans visages.json, clé nez
  pose(P, A)               le même déplacement, refait par forme.py : sur ses ancres il est unique, rien d'autre n'est à garder
Relevés, dans une vue de sujet-<rang>.json, clé nez (pixels ; le côté gauche de l'image d'abord) :
  bout [x, y]              centre du reflet du bout, c'est-à-dire son point le plus avancé
  boule [xg, xd]           bords du bout, là où il se détache des ailes, à la hauteur de bout
  narines [contour, contour]   bord visible de chaque ouverture, fermé ; null si cachée
  arete [[xg, xd, y] …]    bords de la bande claire de l'arête, de haut en bas
  bas [x, y]               bas du bout, où la cloison commence ; sous [x, y] : où elle rejoint la lèvre
  ailes [[x, y], [x, y]]   point le plus large de chaque aile ; aile_bas [y, y] : son pied
  haut, fente, bas_levre   bord de la lèvre haute, ligne entre les lèvres, bord de la lèvre basse, d'un coin à l'autre
Réglages, clé nez à la racine du sujet (cm) : saillie (du pied des ailes au bout ; 2,2 dans le modèle, 2,4 à 2,9 chez l'homme), creux (sillon entre bout et ailes), plan (arête : ses deux flancs rentrés), lippe (volume des lèvres, haut puis bas), jour (lèvres entrouvertes),
  symetrie (0 à 1, part de chaque ancre ramenée à sa jumelle : photo de biais, un seul côté relevé),
  bouche {y, demi, haut, fente, bas} : bouche dessinée sans relevé, hauteur et demi-largeur, puis trois traits [part de la demi-largeur, écart à y] du milieu au coin"""
import numpy as np
import scipy.sparse as sp
from functools import lru_cache
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from outils import normales,nm
# sommets, côté gauche du visage (x > 0) ; l'autre côté est leur miroir
NARINE=[5429,5466,5247,5242,5243,5244,5224,5044,5050,5051,5029,5028,5077,5076,5441,5404,5063,5064,5374,5066,5073,5390,5085,5040]
BOUT,BAS,SOUS=4857,4554,1147;PIED=[2309,3485,2308];LARGE=[5200,5203,5211,5212,5223,5214,5208,5313]
# lèvres, de la droite du visage à sa gauche
HAUT=[5708,5695,5720,2081,2069,353,171,0,2412,2594,4263,4275,6225,6200,6213]
ANNEAUX=dict(fente=5533,interieur=5517,bas=5518,charnu_haut=5524,charnu_bas=5514)
@lru_cache(1)
def gabarit():
    """maille au repos, sommets mobiles, laplacien, voisins, miroir"""
    t=np.load('topo.npz');T=t['F'][np.isin(t['M'],range(4))];B=np.load('formes.npz')['base'].astype(float);e=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);n=len(B)
    l=1/np.maximum(np.linalg.norm(B[e[:,0]]-B[e[:,1]],axis=1),.02);A=sp.coo_matrix((l,(e[:,0],e[:,1])),(n,n));A=(A+A.T).tocsr();L=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1e-9)) @ (sp.diags(np.asarray(A.sum(1)).ravel())-A)
    u=np.unique(T);x,y,z=B[u].T;m=u[(np.hypot(x/3.6,(y+1.4)/4.6)<1)&(z>5.5)|((np.abs(x)<2.9)&(np.abs(y+3.3)<1.)&(z>3))];return B,T,L.tocsr(),m,cKDTree(B).query(B*[-1,1,1])[1]
@lru_cache(1)
def anneaux():
    """les tours de bouche, rangée par rangée : on suit les arêtes des quadrilatères sans tourner"""
    from forme import maille
    from collections import defaultdict
    A=defaultdict(set);V=defaultdict(set)
    for i,q in enumerate(maille()[0]):
        for a,b in zip(q,np.roll(q,-1)):
            if a!=b: a,b=int(a),int(b);A[frozenset((a,b))].add(i);V[a].add(b);V[b].add(a)
    def tour(a):
        for b in V[a]:
            o=[a,b]
            while len(o)<90:
                f=A[frozenset(o[-2:])];s=[d for d in V[o[-1]] if d!=o[-2] and not f&A[frozenset((o[-1],d))]]
                if len(s)!=1: break
                if s[0]==a: return o
                o+=s
    return {k:tour(a) for k,a in ANNEAUX.items()}
def moities(a,X):
    """un tour de bouche : moitié du haut, moitié du bas, de gauche à droite"""
    x=X[a,0];i,j=int(x.argmin()),int(x.argmax());t=lambda p,q:[a[k%len(a)] for k in range(p,q+1 if q>=p else q+1+len(a))];u,v=t(i,j),t(j,i)[::-1];return (u,v) if X[u,1].mean()>X[v,1].mean() else (v,u)
def lisse(P,C,D):
    """déplacement le plus lisse qui vaut D aux sommets C"""
    *_,L,m,_=gabarit();m=np.union1d(m,C);q=np.full(len(P),-1);q[m]=np.arange(len(m));K=L[:,m];K=K[np.unique(K.nonzero()[0])];f=np.ones(len(m),bool);f[q[C]]=False;Kc,Kf=K[:,q[C]],K[:,f];o=np.zeros((len(m),3));o[q[C]]=D
    H=(Kf.T @ Kf+1e-7*sp.eye(f.sum())).tocsc();o[f]=spsolve(H,-(Kf.T @ (Kc @ D)));R=np.zeros((len(P),3));R[m]=o;return R
def pose(P,A): return P+lisse(P,np.array([int(k) for k in A]),np.array(list(A.values()),float))
def tourne(r):
    from ressemble import rot
    return rot(r)
def voit(X,c): p,f,C=c;q=(X-[0,0,4.]) @ tourne(p[:3]).T;d=np.exp(p[5])-q[...,2];return np.stack([C[0]+f*(q[...,0]+p[3])/d,C[1]-f*(q[...,1]+p[4])/d],-1)
def sur(ligne,t):
    """point d'un trait à la part t de sa largeur"""
    l=np.array(ligne,float);x=l[0,0]+t*(l[-1,0]-l[0,0]);return np.array([x,np.interp(x,*l.T)])
def releves(P,V,c):
    """(sommet, cible en pixels ou nan) pour chaque trait relevé de la vue"""
    Z=V['nez'];o=[];*_,mir=gabarit();uv=voit(P,c);deux=lambda I:([int(mir[i]) for i in I],list(I))
    if 'bout' in Z: o.append((BOUT,Z['bout']))
    if 'bas' in Z: o.append((BAS,Z['bas']))
    if 'sous' in Z: o.append((SOUS,Z['sous']))
    for I,a in zip(deux(NARINE),Z.get('narines',())):
        # même angle depuis le centre, chaque contour ramené à sa boîte
        if a is None: continue
        q=uv[I];b0=q.min(0);b1=q.max(0);a=np.array(a,float);a0=a.min(0);a1=a.max(0);s=np.linspace(0,len(a),721)[:-1];d=np.stack([np.interp(s,np.arange(len(a)+1),np.r_[a[:,k],a[0,k]]) for k in(0,1)],1);f=(d-(a0+a1)/2)/(a1-a0);g=(q-(b0+b1)/2)/(b1-b0);ang=lambda v:np.exp(1j*np.arctan2(v[:,1],v[:,0]))
        j=np.abs(ang(g)[:,None]-ang(f)[None]).argmin(1);o+=[(i,d[k]) for i,k in zip(I,j)]
    for g,I in enumerate(deux(LARGE)):
        if Z.get('ailes',[None,None])[g] is not None: i=I[(uv[I,0]*(2*g-1)).argmax()];o.append((i,Z['ailes'][g]))
    for g,I in enumerate(deux(PIED)):
        if 'aile_bas' in Z: o.append((I[uv[I,1].argmax()],(np.nan,Z['aile_bas'][g])))
    A=anneaux();mi=lambda k,h:moities(A[k],uv*[1,-1])[h];part=lambda I:(uv[I,0]-uv[I[0],0])/(uv[I[-1],0]-uv[I[0],0]);L=[]
    if 'haut' in Z: L.append((HAUT,Z['haut'],0))
    if 'bas_levre' in Z: L.append((mi('bas',1)[2:-2],Z['bas_levre'],0))
    if 'fente' in Z: L+=[(mi('fente',0),Z['fente'],-1),(mi('interieur',1),Z['fente'],1)]
    for I,l,s in L:
        t=part(I);t=.5+(t-.5)*(1 if s==0 and I is HAUT else .97);o+=[(i,sur(l,a)+[0,s*Z.get('jour',0)*max(0,1-(2*a-1)**4)]) for i,a in zip(I,t)]
    return o
def cloison(P,T,O):
    """l'intérieur des narines reste sous la peau de l'aile (T1496) : un nez rétréci le faisait sortir, trou noir de côté"""
    *_,mir=gabarit();R=np.union1d(NARINE,mir[NARINE]);e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);k=~np.isin(e,R).any(1);c=connected_components(sp.coo_matrix((np.ones(k.sum()),e[k].T),(len(P),)*2),False)[1];peau=c==c[BOUT];b=e[~k].ravel();I=np.flatnonzero(np.isin(c,c[b[~peau[b]&~np.isin(b,R)]]));dehors=np.flatnonzero(peau&(np.abs(P[:,0])<3)&(np.abs(P[:,1]+.5)<2.5)&(P[:,2]>5))
    for _ in range(6):
        Q=P+lisse(P,np.array(list(O)),np.array(list(O.values())));N=normales(Q,T);j=dehors[cKDTree(Q[dehors]).query(Q[I])[1]];h=((Q[I]-Q[j])*N[j]).sum(1)+.07;loin=cKDTree(Q[R]).query(Q[I])[0]>.12;f=np.flatnonzero((h>.01)&loin)
        if not len(f): break
        for a in f: O[int(I[a])]=Q[I[a]]-P[I[a]]-h[a]*N[j[a]]
def ancres(P,vues,poses,Z):
    """relevés de toutes les vues → place voulue de chaque sommet ; la profondeur vient du modèle, étirée à la saillie demandée"""
    _,T,*_=gabarit();zb=P[[3360,1140],2].mean();e=Z.get('saillie',2.5)/(P[BOUT,2]-zb) if Z.get('saillie') else 1.
    nez=lambda i:np.exp(-(max(0,abs(P[i,0])-1.4)/.5)**2) if P[i,1]>P[SOUS,1]-.35 else 0.
    E={}
    for V,c in zip(vues,poses):
        for i,a in releves(P,V,c): E.setdefault(int(i),[]).append((c,np.array(a,float),V.get('poids',1)))
    O={}
    for i,l in E.items():
        X=P[i]+[0,0,(e-1)*max(0,P[i,2]-zb)*nez(i)];X0=X.copy()
        for _ in range(4):
            # un pixel vaut une fraction de centimètre : tout est compté en cm ; la profondeur du modèle pèse peu, une seconde vue l'emporte
            M=np.diag([1e-3,1e-3,.1]);b=M @ (X0-X)
            for c,a,w in l:
                u=voit(X,c);J=np.stack([(voit(X+1e-4*np.eye(3)[k],c)-u)/1e-4 for k in range(3)],1);k=np.exp(c[0][5])/c[1]
                for s in(0,1):
                    if np.isfinite(a[s]): j=J[s]*k;M=M+w*np.outer(j,j);b=b+w*j*(a[s]-u[s])*k
            X=X+np.linalg.solve(M,b)
        O[i]=X-P[i]
    fixe={}
    if 'bouche' in Z:
        # bouche dessinée en cm : symétrique et fermée par construction, à la profondeur du modèle (une photo menton levé échange hauteur et profondeur)
        # haut et bas se lisent sur la maille neutre : sur la tête ajustée, des lèvres closes se croisent
        b=Z['bouche'];B=gabarit()[0];A={k:moities(a,B) for k,a in anneaux().items()};part=lambda I:2*(P[I,0]-P[I[0],0])/(P[I[-1],0]-P[I[0],0])-1;K=A['fente'][1];t=np.abs(part(K));o=np.argsort(t);fond=lambda a:np.interp(a,t[o],P[K,2][o])
        for I,l,creux in((HAUT,b['haut'],None),(A['bas'][1][2:-2],b['bas'],None),*((A[k][h],b['fente'],c) for k,c in(('fente',0),('interieur',.1)) for h in(0,1))):
            l=np.array(l,float)
            for i,a in zip(I,part(I)): fixe[int(i)]=np.array([a*b['demi'],b['y']+np.interp(abs(a),*l.T),P[i,2] if creux is None else fond(abs(a))-creux])-P[i]
        O.update(fixe)
    # dos du nez : suit la saillie, sans relevé
    for i,w in((4942,.55),(4527,.15)): O.setdefault(i,np.array([0,0,(e-1)*(P[BOUT,2]-zb)*w]))
    f=lambda:(np.array(list(O)),np.array(list(O.values())));D=lisse(P,*f());V,c=next((a for a in zip(vues,poses) if 'boule' in a[0]['nez'] or 'arete' in a[0]['nez']),(vues[0],poses[0]));z=V['nez'];uv=voit(P+D,c);face=np.flatnonzero((normales(P+D,T) @ tourne(c[0][:3]).T)[:,2]>.15);face=face[(np.abs(P[face,0])<2.2)&(P[face,1]>P[SOUS,1]-.2)&(P[face,2]>zb)&(P[face,1]<4.2)];n=normales(P+D,T);px=c[1]/np.exp(c[0][5])
    def rentre(x,y,h):
        i=int(face[np.hypot(*(uv[face]-[x,y]).T).argmin()])
        if i not in O: O[i]=D[i]-h*nm(n[i]*[1,.3,1])
    if 'boule' in z:
        for g,x in enumerate(z['boule']):
            for y in(-.10,.30): rentre(x+(2*g-1)*.10*px,z['bout'][1]-y*px,Z.get('creux',.06))
    for xg,xd,y in z.get('arete',()):
        for s,x in((-1,xg),(1,xd)): rentre(x+s*.22*px,y,Z.get('plan',.05))
        i=int(face[np.hypot(*(uv[face]-[(xg+xd)/2,y]).T).argmin()])
        if i not in O: O[i]=D[i]+.35*Z.get('plan',.05)*n[i]
    if Z.get('symetrie'):
        # photo de biais : chaque ancre et sa jumelle se rejoignent à mi-chemin, des deux côtés du visage (P doit y être déjà symétrique, retouche miroir) ; lèvres closes, la jumelle d'un sommet du haut peut être en bas : la bouche dessinée n'y passe pas
        mir=gabarit()[4];M=np.array([-1,1,1]);Q=P+lisse(P,*f());O={i:(1-Z['symetrie'])*(Q[i]-P[i])+Z['symetrie']*((Q[i]+Q[j]*M)/2-P[i]) for k in list(O) for i,j in((int(k),int(mir[k])),(int(mir[k]),int(k)))};O.update(fixe);D=lisse(P,*f())
    # chair des lèvres : la rangée du milieu avance
    A=anneaux();l=Z.get('lippe',(0,0))
    for h,I in zip(l,(moities(A['charnu_haut'],P)[0],moities(A['charnu_bas'],P)[1])):
        t=np.linspace(-1,1,len(I))
        for i,a in zip(I,t):
            if abs(a)<.8 and i not in O: O[i]=D[i]+[0,0,h*(1-(a/.8)**2)]
    cloison(P,T,O)
    return {str(i):np.round(v,3).tolist() for i,v in O.items()}
