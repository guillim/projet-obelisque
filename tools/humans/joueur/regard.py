"""Regard d'un joueur (T1459) : paupières, pli, blanc et limbe réglés par rang dans REGARD (joueurs.py). Un rang absent de REGARD passe sans rien changer.
Tout se compte en angles autour du globe : a vers la tempe, e vers le haut, en degrés ; t est la hauteur au-dessus du bord de la paupière haute."""
import numpy as np
from scipy.spatial import cKDTree
# bord libre des paupières d'un œil sur la maille ICT, du milieu haut vers la tempe puis par le bas ; l'autre œil est son miroir
HAUT=[1570,1571,1572,1573,1931,1574,1539,1961,1575,1576,1577,1578,1579,1932,1580,1581,1547];COIN=1547
BAS=[1547,2242,1622,1548,1549,1550,1551,1552,1553,1554,1555,1556,1557,1558,1559,1560,1561,1562,1563,1564,1565,2241,1566,1567,1568,1569,1570]
A=np.arange(-90.,91.)
def sm(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1);return t*t*(3-2*t)
def angles(q,c): r=np.linalg.norm(q,axis=-1);return np.degrees(np.arctan2(q[...,0]*c,q[...,2])),np.degrees(np.arcsin(np.clip(q[...,1]/np.maximum(r,1e-6),-1,1))),r
def point(a,e,r,c): a,e=np.radians(a),np.radians(e);return np.stack([np.sin(a)*np.cos(e)*c,np.sin(e),np.cos(a)*np.cos(e)],-1)*r[...,None]
def largeur(a,nez=(-34,-8)): return sm(*nez,a)*sm(86,58,a)
def paupieres(P,G,R,base,M,F):
    """naturel : 1 garde le creux et le pli de la forme ajustée, seul le bord descend (arcade déjà profonde, T1460).
    P : sommets ICT du visage ; G : globes. Rend P et, par œil, le bord haut, le bord bas et la hauteur du pli selon a."""
    P=P.copy();mir=cKDTree(base).query(base*[-1,1,1])[1];oeil=np.zeros(len(P),bool);oeil[np.unique(F[np.isin(M,(4,5,6,7))])]=True;peau=np.zeros(len(P),bool);peau[np.unique(F[M==0])]=True;O=[]
    for g in G:
        c=np.sign(g[0]);ids=lambda l:np.array(l) if P[l[0],0]*c>0 else mir[l]
        # amande : le coin externe glisse vers la tempe, et avec lui ce qui l'entoure
        k=P[ids([COIN])[0]].copy();w=np.exp(-.5*(((P-k)/[.55,.42,.9])**2).sum(1))*~oeil;P=P+w[:,None]*[c*R.get('etire',0),R.get('leve',0),0]
        q=P-g[:3];a,e,r=angles(q,c);pres=(~oeil)&(r<3.4)&(q[:,2]>-.2)&(np.abs(P[:,0])>.6);cour=lambda l:(lambda i:np.interp(A,a[i][np.argsort(a[i])],e[i][np.argsort(a[i])]))(ids(l))
        eu,el=cour(HAUT),cour(BAS);u=sm(-50,-22,A)*sm(72,42,A);H=R.get('pli',13.)*(.45+.55*sm(-48,-15,A))*(1-.30*sm(25,75,A));eu2=eu-R.get('couvre',0)*u;el2=el+R.get('monte',0)*u
        f=lambda C:np.interp(a,A,C);T0=13.;t=e-f(eu);b=e-f(el);L=largeur(a)
        dec=np.where(t<=0,0,np.where(t<T0,(f(H)-T0)*np.clip(t,0,T0)/T0,(f(H)-T0)*sm(46,T0,t)))*L*(1-R.get('naturel',0))
        # le bord descend, la bande de paupière s'allonge jusqu'au pli, et tout se rattrape sous le sourcil ; en bas l'inverse, sur 25 degrés
        haut=e>f((eu+el)/2);e2=np.where(haut,e-f(eu-eu2)*np.where(t>0,sm(46,0,t),sm(-26,0,t))+dec,e+f(el2-el)*np.where(b<0,sm(-25,0,b),1))
        t2=e2-f(eu2);b2=e2-f(el2);d=r-g[3];Hf=np.maximum(f(H),1);x=np.clip(t2/Hf,0,1);dehors=peau&(d>.06)|(peau&(np.abs(np.where(haut,t,b))<5)&(d>-.09))
        # bombé : la bande suit le globe ; au pli elle rentre, puis la peau du dessus retombe en lèvre
        bande=.085+(R.get('fond',.30)-.085)*np.sin(np.pi/2*x**.75)-.06*np.exp(-((t2-Hf)/1.8)**2);v=L*R.get('bombe',1)*(1-R.get('naturel',0))*sm(Hf+4.5,Hf+.3,t2)*(t2>-1);d2=np.where(haut&dehors,d*(1-v)+np.minimum(bande,d+.05)*v,d)
        # rien ne passe sous le globe au bord libre : c'était le bord en dents de scie
        bord=np.where(haut,t2,-b2);d2=np.where(dehors&(bord<7)&(bord>-6),np.maximum(d2,.032+.008*np.clip(bord,0,5)),d2)
        P[pres]=g[:3]+point(a[pres],e2[pres],g[3]+d2[pres],c);O.append([eu2,el2,H])
    return P,np.array(O)
def releve(P,G,O):
    """(a, t, b, pli, œil) de points quelconques : t au-dessus du bord haut, b au-dessus du bord bas ; loin des yeux, t est hors de portée"""
    s=(P[...,0]*G[1][0]>0).astype(int);a=np.zeros(P.shape[:-1]);t,b,H=(np.full(a.shape,99.) for _ in range(3))
    for k,g in enumerate(G): m=s==k;q=P[m]-g[:3];x,e,r=angles(q,np.sign(g[0]));ok=(r<3.6)&(q[:,2]>-.2);f=lambda C:np.interp(x,A,C);a[m]=x;t[m]=np.where(ok,e-f(O[k][0]),99);b[m]=np.where(ok,e-f(O[k][1]),99);H[m]=f(O[k][2])
    return a,t,b,H
def teinte(Pl,F,R):
    """facteur de couleur de la peau : pli tracé, paupière qui prend la lumière, ourlet au-dessus"""
    a,t,_,H=releve(Pl,F['globes'],F['regard']);L=largeur(a,(-46,-22));p=R.get('trait',.6)*np.exp(-((t-H-.4)/1.25)**2)*L+.35*R.get('trait',.6)*np.exp(-((t-H+1.6)/2.)**2)*L;x=np.clip(t/H,0,1)
    l=R.get('lumiere',.3)*np.sin(np.pi*x**.9)*(t>0)*(t<H)*L+.5*R.get('lumiere',.3)*np.exp(-((t-H-3.2)/1.6)**2)*L
    return ((1-p)*(1+l))[...,None].astype(np.float32)**np.array([.92,1.,1.06],np.float32)
def ombre(D,k,F,R):
    """ombre posée sur l'œil, fixe à la tête : sous la paupière haute, un peu au ras de la basse, et vers les coins. Calculée d'après les bords : cuite, elle laissait des dents de scie entre les colonnes de la grille"""
    g=F['globes'][k];P=g[:3]+D*(g[3]+.03);a,t,b,_=releve(P,F['globes'],F['regard']);return .96*(1-R.get('ombre',.4)*np.exp(-(np.minimum(t,0)/7.)**2))*(1-.22*np.exp(-np.maximum(b,0)/2.5))*(1-R.get('coins',.25)*np.maximum(sm(24,58,a),sm(-20,-46,a)))
def blanc(R,rayon,S=256):
    """blanc de l'œil propre au joueur : le blanc veiné commun, teinté, et le limbe sombre qui élargit l'iris (cm), peint dans la même carte"""
    import iris,cv2
    B=cv2.resize(iris.blanc().astype(np.float32),(S,S),interpolation=cv2.INTER_AREA);y,x=(np.mgrid[0:S,0:S]+.5)/S*2-1;r=np.hypot(x,y)*rayon;m=sm(R['limbe'],R['limbe']+.10,r)[...,None];return np.clip(B*np.array(R['blanc'])*m+np.array([.016,.010,.007])*(1-m),0,1).astype(np.float32)
