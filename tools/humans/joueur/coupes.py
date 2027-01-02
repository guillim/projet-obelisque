"""Cheveux, barbe et sourcils d'un joueur en petites cartes (T1450) : la page en fait naître les poils (page/coupe.js), rien n'est livré poil par poil sauf les cils.
Pour chaque sorte : densité sur la peau (cartes 512 devant, 256 derrière) et, à chaque sommet de la maille commune, un poil guide peigné sur le crâne (trois points de courbe, en cm depuis la racine).
Usage : python coupes.py <jNN> <plein> <sortie> [aperçu.jpg] ; lit <jNN>-forme.npz et <plein>/<jNN>-tete ; écrit <sortie>/<jNN>-tete et <jNN>-poils."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
import peau as pe
from leger import Paquet,tetes,ecrit_tete
from joueurs import COIFFES
from visages import trace,dessin
from coiffure import coiffure,couvre
import attaches
from scipy.spatial import cKDTree
def reperes(F,nom):
    """bas, haut et bord avant de l'oreille, comme ceux mesurés sur les têtes a et b"""
    b=np.load('b-forme.npz');o=np.flatnonzero((pe.oreille(b['P'],b)>.5)&(b['P'][:,0]>0));q=F['P'][o];y,z=np.percentile(q[:,1],[2,98]),np.percentile(q[:,2],98);pe.OREILLE[nom]=(y[0]-.05,y[1]-.10,z-.10);return float(F['globes'][:,1].mean())
def pavillon(p,F):
    """le pavillon validé de la tête b, lu au même endroit de sa maille : il suit l'oreille quelle que soit la largeur du crâne"""
    b=np.load('b-forme.npz');q=p.reshape(-1,3);d,i=cKDTree(F['P']).query(q,k=6,workers=2);w=1/(d+.02);w/=w.sum(1,keepdims=True);return pe.pavillon(q+((b['P']-F['P'])[i]*w[...,None]).sum(1),b).reshape(p.shape[:-1])
def ovale(F):
    """contour de chaque pavillon vu de profil (x positif, x négatif) : centres et demi-axes (y, z)"""
    b=np.load('b-forme.npz');q=F['P'][pe.oreille(b['P'],b)>.5];lo,hi=(np.array([np.percentile(q[q[:,0]*s>0][:,1:],k,axis=0) for s in(1,-1)]) for k in(2,98));return (lo+hi)/2,(hi-lo)/2+.03
def hors_ovale(p,ov):
    """distance (cm) au contour de l'oreille vu de profil, négative dedans, et sens qui s'en éloigne (y, z)"""
    c,l=(a[(p[...,0]<0).astype(int)] for a in ov);q=(p[...,1:]-c)/l;r=np.linalg.norm(q,axis=-1)+1e-6;d=np.linalg.norm(p[...,1:]-c,axis=-1)*(1-1/r);return np.where(np.abs(p[...,0])>4.5,d,9.),nm(q/l+1e-9)
def degrade(p,nom,C): return np.clip(pe.fondu(p,nom)*1.-C['deg']/6.6,0,1)
def implant(p,nom,C,yg,peigne=True,cuir=False):
    """densité des cheveux, de 0 à 1 : ligne du front irrégulière, tempes, patte devant l'oreille, nuque ; bords étalés sur un centimètre"""
    x,y,z=np.moveaxis(p,-1,0);ax=np.abs(x);bas,haut,av=pe.OREILLE[nom];g=int(nom[1:])*7;b=bruit(p*1.3,77+g)*.30+bruit(p*5,78+g)*.20;d=yg-3.79;mi=bas+(haut-bas)*(.30 if C['barbe'] else .48)
    nuque=np.interp(z,[-8.,-6.,-4.2,-3.,-2.2,av-.9,av],[-5.6,-5.3,-3.6,bas+.4,bas+1.3,bas+1.5,bas+.3]);nuque=sm(-.75,.95,y-nuque+b*1.3)
    if 'nuque' in C: dr=sm(-1.,-2.5,z);nuque=nuque*(1-dr)+dr*sm(-.05,.45,y-bas-C['nuque']+b*.3);u,v=C.get('derriere',(-3.2,-1.2));nuque=nuque*(1-sm(u-.5,u,z+b*.3)*sm(v+.6,v,z)*sm(haut+.3,haut-.9,y))
    if 'lisiere' in C: p=p+(b*C['lisiere']*sm(4.,6.5,z))[...,None]*np.array([0,1.,0])
    if peigne and coiffure(nom) and 'nuque' in coiffure(nom).K: return coiffure(nom).densite(p,cuir)*coiffure(nom).nuque(p)
    if peigne and coiffure(nom): return coiffure(nom).densite(p,cuir)*nuque
    if trace(g//7,'cheveux'): return dessin(g//7,'cheveux',p)[0]*nuque*(sm(0,C['peau'],degrade(p,nom,C)) if 'peau' in C else 1)
    front=yg+7.10+C['front']-.013*ax**2-C['pointe']*np.exp(-(x/1.1)**2)+C['golfe']*np.exp(-((ax-4.3)/1.5)**2)*1.3+.22*np.cos(x*1.1+g)+b*.9;f=sm(-.5,.7,y-front)
    zt=np.interp(y,[bas,haut-1.,haut,max(haut+.3,5.4+d),6.4+d,7.2+d,8.2+d,9.2+d,10.2+d,12.+d],[av+1.2,av+1.7,av+2.0,av+2.6,av+3.7,av+4.25,av+4.3,av+4.6,av+5.6,av+8.])-C['golfe']*.5*sm(6.,8.5,y-d)+b*.55
    c=sm(.42,-.55,z-zt)*np.maximum(sm(4.6,5.4,ax+.10*np.maximum(y,0)),sm(0,-2,z));c=c*(1-sm(av-.9,av-.4,z)*sm(mi+1.3,mi-1.1,y+b*1.4));return np.maximum(f,c)*nuque
def patte(p,nom,C,ov):
    """ce que la barbe ajoute devant l'oreille pour prolonger la patte"""
    x,y,z=np.moveaxis(p,-1,0);bas,haut,av=pe.OREILLE[nom];b=bruit(p*1.6,int(nom[1:])+40)*.35;e=hors_ovale(p,ov)[0];return (.8 if C['barbe'][0]=='courte' else .45)*sm(.10,.45,e)*sm(av+.08,av+.5,z)*sm(av+1.9,av+.9,z+b)*sm(haut,haut-1.5,y+b)*sm(bas-2.2,bas-.6,y+b)*(np.abs(x)>4.5)
def longueur(p,n,nom,C):
    fo=degrade(p,nom,C);ge=C['genre'];D,c=C['dessus'],C['cotes'];av=sm(2.,7.5,p[...,2])
    if ge=='ras': return c+(D-c)*fo
    if ge=='crepu': return c+(D-c)*fo**1.2
    if ge=='boucle': return c+(D-c)*sm(.18,.85,fo)
    if ge=='long':
        # devant l'oreille une patte courte : les côtés passent au-dessus du pavillon
        bas,haut,a=pe.OREILLE[nom];t=sm(a-1.2,a-.3,p[...,2])*sm(haut+2.2,haut+.2,p[...,1]);return (c+(D-c)*sm(.15,.75,fo))*(1-t)+.42*t
    if C['sens'] in('releve','vague'): h=sm(.45,.95,fo)*sm(.0,.66,n[...,1]);return c*(.45+.55*sm(0,.5,fo))*(1-h)+h*D*(.82+.26*av)*(1+.16*bruit(p*.8,64))
    h=sm(.50,.98,fo)*sm(.22,.76,n[...,1]);return (c+.42*D*fo**1.4)*(1-h)+h*D*(.80+.28*av)*(1+.18*bruit(p*.8,64))
def frange(C,nom,p):
    """mèches qui retombent sur le front : part de chute (0 à 1) et longueur en cm ; nées un demi-centimètre en arrière de la lisière, elles tombent tant qu'elles sont au-dessous d'elle"""
    d=lambda y:dessin(int(nom[1:]),'cheveux',p+[0,y,0])[0];t=np.zeros(len(p));l=np.zeros(len(p));b=sm(.995,.80,d(-.5))*sm(6.,7.,p[:,2])
    for x,w,k in C['frange']: a=b*np.exp(-((p[:,0]-x)/w)**4);l=np.where(a>t,k,l);t=np.maximum(t,a)
    return np.maximum(t,sm(.12,.04,d(0))*sm(6.,7.,p[:,2])),l
def sens(C,nom,yg,ov=None):
    """sens du peigne en un point x du cuir, de normale nq"""
    bas,haut,av=pe.OREILLE[nom];s=C['sens'];g=int(nom[1:])
    def f(x,nq):
        X,Y,Z=x.T;k=len(x);tour=1.1*bruit(x*.5,61+g)+.7*bruit(x*1.4,63+g);co=np.c_[X*0,np.full(k,-.95),.40*sm(-5.,0,Z)-.05];o=np.zeros(k);S=np.sign(X)
        if s in('avant','libre'): a,b=X*.35-.3,Z+6.2;d=np.c_[a*np.cos(tour)+b*np.sin(tour),o,b*np.cos(tour)-a*np.sin(tour)]
        elif s in('droite','gauche'): i=-1. if s=='droite' else 1.;d=np.c_[i*(.9+.1*Z*0),o,.55-.12*(6-Z)+.35*tour]
        elif s=='releve': d=np.c_[C.get('penche',.55)+.12*tour,1.3*sm(4.,8.,Z),-.45-.55*sm(8.,4.,Z)]
        elif s=='vague':
            # masse souple : un départ côté « raie », le devant monte, passe par-dessus et retombe de l'autre côté ; à gauche du départ les cheveux redescendent vers la tempe
            e=np.tanh((X-C['raie'])/1.5);d=np.c_[e*.85,(.55+.5*e)*sm(4.5,8.5,Z)*sm(5.,1.,X)-.25*sm(2.,5.,np.abs(X)),-.30-.35*sm(6.,0.,Z)+.18*tour]
            # remous : mèches qui ne partent pas toutes dans le même sens
            if 'remous' in C: d=d+C['remous']*np.c_[.8*bruit(x*1.1,71+g)+.5*bruit(x*2.7,73+g),.5*bruit(x*1.3,75+g),.6*bruit(x*1.9,77+g)]
        elif s=='haut': d=np.c_[X*.12+.5*tour,1.6*sm(3,8,Z),.9*sm(7.5,5,Z)-1.5*sm(6.2,8,Z)-.25]
        elif s=='arriere': d=np.c_[X*.07+.15*tour,-.3*sm(0,-6,Z)-.05,np.full(k,-1.)]
        elif s=='cote': d=np.c_[.55+.1*tour,-.2*sm(0,-6,Z),np.full(k,-.85)]
        elif s=='raie': e=np.where(X>3.1,1.,-1.);d=np.c_[e*1.,-.15+o,(.25 if C['genre']=='court' else -.45)+.25*tour]
        elif s=='milieu': d=np.c_[np.where(X>.15,1.,-1.),-.15+o,-.38+.2*tour]
        if 'frange' in C: t=(sm(.25,.6,frange(C,nom,x)[0])*.97)[:,None];d=nm(d+1e-6)*(1-t)+t*np.c_[.50+.5*tour,np.full(k,-1.),np.full(k,.28)]
        c=sm(.80,.12,nq[:,1])
        if s=='vague': t=sm(av+1.,av+3.2,Z);co=np.c_[X*0,-.9+.75*t,-.2-.2*sm(av,av-2.,Z)-.7*t];c=sm(.62,.10,nq[:,1])
        if s=='releve': co=np.c_[X*0,-.35-.5*sm(haut+1.,haut-1.,Y)+.35*sm(haut+2.,haut+5.,Y),np.full(k,-.75)];c=sm(.62,.05,nq[:,1])
        if C['genre']=='long':
            # les côtés filent vers l'arrière par-dessus l'oreille, puis tombent sur la nuque
            r=sm(-1.5,1.,Z);co=np.c_[X*0,-.55-.5*(1-r),-.95*r*(1. if s in('arriere','cote') else .62)];c=sm(.62,.10,nq[:,1]);t=sm(av-1.2,av-.3,Z)*sm(haut+2.2,haut+.2,Y);co=co*(1-t)[:,None]+np.array([0,-1.,-.12])*t[:,None];c=np.maximum(c,t)
        c=c[:,None];d=nm(nm(d+1e-6)*(1-c)+co*c)
        if ov:
            # un obstacle que le peigne contourne : ce qui entrerait dans l'oreille glisse le long de son bord, vers l'arrière au-dessus d'elle
            e,w=hors_ovale(x,ov);pres=sm(1.3,.3,e);v=d[:,1:];v=v-w*(np.minimum((v*w).sum(1),0)*pres)[:,None]+np.c_[w[:,1],-w[:,0]]*(.9*pres*sm(-.1,.5,w[:,0])*(1-t))[:,None]+w*(.12*pres)[:,None];d=nm(np.c_[d[:,0],v])
        return d
    return f
def couche(p,n,dir_,L,haut,arbre,P,N,nb=10,leve=.5,mou=.34):
    """poil guide couché : pousse de la racine puis suit le peigne à une hauteur donnée au-dessus du crâne, sans jamais y entrer ; rend trois points de courbe depuis la racine"""
    d=nm(n*leve[:,None]+dir_(p,n)*(1-leve[:,None]));q=p.copy();tr=[q.copy()];pas=(L/nb)[:,None];tang=lambda d,n:nm(d-n*(d*n).sum(-1,keepdims=True)+1e-9)
    for i in range(nb):
        q=q+d*pas;_,j=arbre.query(q,k=3);nq=nm(N[j].sum(1));pq=P[j].mean(1);h=((q-pq)*nq).sum(1);f=(haut*np.sin(np.pi*min(.25+.72*(i+1)/nb,1.))**.5+.05-h)[:,None];d=nm(d*(1-mou)+(tang(dir_(q,nq),nq)+nq*np.clip(f*1.1,-.9,.9))*mou);tr.append(q.copy())
    X=np.stack(tr,1)
    for i in range(1,nb+1): _,j=arbre.query(X[:,i]);h=((X[:,i]-P[j])*N[j]).sum(1);X[:,i]+=N[j]*np.maximum(.06-h,0)[:,None]
    t=np.linspace(0,1,nb+1);B=np.stack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3],1);Y=X-B[None,:,:1]*X[:,:1]-B[None,:,3:]*X[:,-1:];c=np.einsum('kt,ntj->nkj',np.linalg.pinv(B[:,1:3]),Y);return np.stack([c[:,0]-p,c[:,1]-p,X[:,-1]-p],1)
def coupe_oreille(G,p,ov,d):
    """raccourcit tout guide qui entrerait encore dans l'oreille ; ceux dont la racine y est déjà ne servent qu'à leurs voisins : courts, dans le sens du peigne et tournés vers le dehors"""
    t=np.linspace(0,1,41)[None,:,None];c=p[:,None]+3*(1-t)**2*t*G[:,:1]+3*(1-t)*t*t*G[:,1:2]+t**3*G[:,2:];e=hors_ovale(c,ov)[0];dans=e[:,0]<.15;e=e<np.where(p[:,2]<ov[0][0,1],.30,.15)[:,None];k=np.where(e.any(1),e.argmax(1),40);u=np.maximum(k/40,.06)[:,None]
    a,b,z=G[:,0],G[:,1],G[:,2];ab,az=a*(1-u)+b*u,b*(1-u)+z*u;q=a*u;r=q*(1-u)+ab*u;s=r*(1-u)+(ab*(1-u)+az*u)*u;G=np.stack([q,r,s],1)
    court=nm(d+np.c_[np.sign(p[:,0])*.15,hors_ovale(p,ov)[1]*.9])[:,None]*np.array([.12,.24,.34])[None,:,None];return np.where(dans[:,None,None],court,G)
def carte_barbe(nom,C,F):
    """densité de la barbe (carte de 1024) selon sa forme"""
    if not C['barbe']: return np.zeros((1024,1024),np.float32)
    ge,fo,_=C['barbe'];crepu=C['genre'] in('crepu','boucle','ras');a=pe._barbe('a' if crepu else 'b').astype(np.float32);y,x=(np.mgrid[0:1024,0:1024]+.5)*100/1024;e=np.abs(x-50)
    if fo=='bouc': a=a*(.28+.72*sm(17.5,10.5,e+.06*(70-y)))
    if fo=='collier': a=a*(1-.72*sm(66,60,y)*sm(17,13,e))*(1-.5*sm(60,50,y)*sm(18,24,e))
    if fo=='legere': a=a*(.62+.25*fbm(np.stack([x*.11,y*.11,x*0],-1),1,3,int(nom[1:])+90))
    u=np.minimum(x[0],100-x[0]);return np.clip(pe.fl(a,14 if crepu else 18)*nue(F)*sm(10.,15.5,u)[None,:],0,1)
def nue(F): return 1-np.clip(pe.zone(pe.levres(F,1.10),.35,mir=False)*1.15,0,1)
def pose_barbe(nom,C,F,q):
    """densité de la barbe aux points q de la carte du visage : contours du visage s'il en a, sinon la forme de la table"""
    k=int(nom[1:]);f=(lambda a:pe.up(a,len(q))) if len(q)!=1024 else (lambda a:a)
    return np.clip(dessin(k,'barbe',q)[0]*f(nue(F).astype(np.float32))*np.maximum(sm(-8.3,-7.5,q[...,1]),sm(7.5,8.5,q[...,2])),0,1) if trace(k,'barbe') else f(carte_barbe(nom,C,F))*pe.cou(q,nom)
def pose_sourcil(nom,C,q):
    k=int(nom[1:]);return dessin(k,'sourcils',q)[0] if trace(k,'sourcils') else carte_sourcil(C) if len(q)==1024 else pe.up(carte_sourcil(C),len(q))
def carte_sourcil(C):
    ep,arc,ec=C['sourcil'];u=(np.arange(1024)+.5)*100/1024;u=np.minimum(u,100-u);d=.35;c=np.array([(43,22.1),(38.5,21.2),(33,20.15),(29,20.3),(26.2,21.3)])+[0,d];c[2:4,1]-=arc*1.0;c[:,0]-=ec*1.6*np.array([1,.5,0,0,0]);e=np.array([.62,.72,.58,.38,.08])*ep
    return pe.zone(list(c-np.c_[e*0,e])+list((c+np.c_[e*0,e])[::-1]),.4)*((.25+.75*sm(42.8,38.2,u))*(.18+.82*sm(26.2,32.5,u)))[None,:]
def cils(nom,G,r,sup=1.,inf=1.):
    """rangée au bord des paupières, retrouvée sur les bandes ICT (même tracé que poils.py)"""
    Q=np.load(f'{nom}-cils.npz')['P'];R=[]
    for g in G:
        c=Q[np.sign(Q[:,0])==np.sign(g[0])];e=np.linalg.norm(c-g[:3],axis=1)-g[3];rac=c[e<max(.13,np.percentile(e,22))];x0,x1=rac[:,0].min(),rac[:,0].max();x=np.linspace(x0,x1,15);my=np.interp(rac[:,0],[x0,x1],[rac[rac[:,0]<x0+.15][:,1].mean(),rac[rac[:,0]>x1-.15][:,1].mean()])
        for haut in(1,0):
            q=rac[(rac[:,1]>my)==bool(haut)];li=np.array([q[np.argsort(np.abs(q[:,0]-a))[:6]].mean(0) for a in x]);li[1:-1]=(li[:-2]+li[1:-1]*2+li[2:])/4;m=170 if haut else round(80*min(inf*1.4,1));u=np.sort(r.random(m))*.94+.03;a=np.stack([np.interp(u,np.linspace(0,1,15),li[:,i]) for i in range(3)],1)+r.normal(0,.012,(m,3));nn=nm(a-g[:3]);f=(a[:,0]-g[0])/1.5;ev=np.c_[f*.55,np.zeros(m),np.zeros(m)];l=((.56*sup if haut else .26*inf)*(1-.35*np.abs(u-.5)*2)*r.uniform(.65,1.1,m))[:,None];y=np.array([0,1.,0])*(1 if haut else -1)
            b=nm(nn+ev+y*(-.25 if haut else .1));R.append(np.concatenate([a-nn*.02,b*l*.35,(b+y*.12)*l*.72,(nm(b+y*.62))*l+r.normal(0,.03,(m,3)),nn,r.uniform(.0030,.0044,m)[:,None],r.random((m,1))],1))
    return np.concatenate(R)
# ce que la page tire pour chaque poil : par = racines au cm2 ; epais = rayon ; lg = tirage de la longueur ; jit = écart de sens, part de la longueur ; lift = cm de hauteur en plus ; frise = (rayon, tours au cm) ; meche = (poils par mèche, serrage min, max)
def sortes(C):
    ge=C['genre'];cr=ge in('ras','crepu','boucle');v=C['volume'];o={}
    if ge=='ras': o['cheveux']=dict(pas=1,large=1.5,par=240,epais=(.0036,.0050),lg=(.7,1.15),jit=.45,lift=0,frise=(0,0),meche=(0,0,0))
    if ge=='crepu':
        o['cheveux']=dict(pas=3,large=1.35,par=105,epais=(.0038,.0056),lg=(.7,1.12),jit=.42,lift=0,frise=(.050,3.9),meche=(0,0,0),min=.42);o['cheveux2']=dict(pas=1,large=1.5,par=230,epais=(.0036,.0052),lg=(.7,1.15),jit=.45,lift=0,frise=(0,0),meche=(0,0,0),max=.42)
    if ge=='crepu' and C['dessus']>1.3:
        o['cheveux']=dict(pas=5,large=1.5,par=80,epais=(.0036,.0052),lg=(.65,1.1),jit=.36,lift=0,frise=(.10,1.5),meche=(10,.25,.6),min=.5);o['cheveux2']=dict(pas=1,large=1.5,par=230,epais=(.0036,.0052),lg=(.6,1.15),jit=.45,lift=0,frise=(0,0),meche=(0,0,0),court=.6)
    if ge=='boucle':
        # au-delà de 3 cm : un tour un quart au plus sur sept segments, sinon la boucle devient un zigzag
        g=C['dessus']>3;o['cheveux']=dict(pas=7,large=1.5,par=46,epais=(.0036,.0050),lg=(.55,1.) if g else (.55,1.12),jit=.15 if g else .26,lift=.12*v,frise=(.22,1.2/C['dessus']) if g else (.25,min(.85,1.9/C['dessus'])),meche=(30,.5,.9) if g else (26,.35,.75),min=.7);o['cheveux2']=dict(pas=1,large=1.5,par=230,epais=(.0036,.0052),lg=(.6,1.15),jit=.42,lift=0,frise=(0,0),meche=(0,0,0),court=.8)
    if ge=='court':
        o['cheveux']=dict(pas=2,large=1.35,par=118,epais=(.0029,.0041),lg=(.6,1.12),jit=.13 if C['sens']!='releve' else .05,lift=(.42 if C['sens']!='releve' else .12)*v,frise=(0,0),meche=(26,.25,.70) if C['sens']!='releve' else (34,.45,.88),min=1.15);o['cheveux2']=dict(pas=1,large=1.9,par=175,epais=(.0029,.0041),lg=(.6,1.12),jit=.12,lift=.10,frise=(0,0),meche=(22,.05,.35),court=.85)
    if ge=='long':
        o['cheveux']=dict(pas=5,large=1.6,par=52,epais=(.0030,.0042),lg=(.72,1.1),jit=.05,lift=.10*v,frise=(.05,.12),meche=(30,.35,.85))
        if C.get('contourne'): o['cheveux']['min']=.75;o['cheveux2']=dict(pas=1,large=1.9,par=150,epais=(.0029,.0041),lg=(.6,1.12),jit=.16,lift=.03,frise=(0,0),meche=(0,0,0),max=.75)
    # boucles dessinées : un duvet à part, avec ses guides, sa densité et sa couleur, remplace celui qui suit les cheveux
    if 'duvet' in C.get('brins',{}): del o['cheveux2'];o['duvet']=dict(pas=1,large=1.5,par=150,epais=(.0036,.0052),lg=(.6,1.15),jit=.42,lift=0,frise=(0,0),meche=(0,0,0))
    if C['barbe']:
        c=C['barbe'][0]=='courte';o['barbe']=dict(pas=2 if c else 1,large=1.7 if c else 2.,par=80 if c else 115,epais=(.0036,.0056) if cr else (.0027,.0043),lg=(.6,1.2) if c else (.45,1.2),jit=.26 if c else .2,lift=0,frise=(.016,3.2) if cr and c else (0,0),meche=(0,0,0))
    db,ds=C.get('dense',(1,1));o.get('barbe',{}).update(par=(80 if C['barbe'][0]=='courte' else 115)*db if C['barbe'] else 0)
    o['sourcils']=dict(pas=3,large=1.15,par=480*ds,epais=(.0024,.0033),lg=(.65,1.2),jit=.12,lift=0,frise=(0,0),meche=(0,0,0))
    for k,v in C.get('brins',{}).items(): o[k].update(v)
    return o
PLAFOND=160000
def budget(so,I,p,D,L,plafond=PLAFOND):
    """ramène poils et cils sous plafond triangles : la sorte la plus chère (brins à plusieurs pas) s'éclaircit et s'élargit, le duvet court reste"""
    q=p[I];aire=.5*np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);l=L[I].mean(1);tr={}
    for k,c in so.items(): d=D[k.replace('2','')];ok=(l>=c.get('min',0))*(l<c.get('max',1e9)) if k[:7]=='cheveux' else 1;tr[k]=float((aire*d[I].mean(1)*ok).sum()*c['par']*(2*c['pas']-1))
    k='cheveux';reste=plafond-3500-sum(v for a,v in tr.items() if a!=k)
    if reste<.25*plafond: f=(plafond*.97-3500-tr['barbe']-tr['sourcils'] if 'barbe' in so else plafond*.97-3500-tr['sourcils'])/(tr[k]+tr.get('cheveux2',0)+tr.get('duvet',0));qui=[a for a in('cheveux','cheveux2','duvet') if a in so]
    else: f=reste/max(tr[k],1);qui=(k,)
    if f<1:
        for a in qui: so[a]['par']=round(so[a]['par']*f,1);so[a]['large']=round(so[a]['large']*min(f**-.5,1.5),2)
def place(a,q): return a[np.clip((1-q[:,1])*len(a),0,len(a)-1).astype(int),np.clip(q[:,0]*len(a),0,len(a)-1).astype(int)]/255.
def guides(U,I,cle,g,dens,pas=1):
    """un poil guide à chaque sommet des triangles où il pousse quelque chose, et à leurs voisins"""
    ok=dens>.01
    for _ in range(2): t=ok[I].any(1);ok[I[t]]=True
    # pas : écart entre deux valeurs livrées, 1 au plus fin ; plus grand, le fichier serré est plus petit
    i=np.flatnonzero(ok);e=np.abs(g[i]).max()/(127//pas*pas);U.met(cle+'I',np.diff(i,prepend=0),'u2');U.met(cle+'P',np.rint(g[i].reshape(-1,9)/e/pas)*pas*e,'i1',float(e))
def main(nom,plein,out,vue=None):
    os.makedirs(out,exist_ok=True);C=COIFFES[int(nom[1:])];r=np.random.default_rng(int(nom[1:])+300);F,j,d,p,n,tg,uv,libre,cuit,I,visage,org=tetes(nom,plein);yg=reperes(F,nom);P,N=F['P'],F['N'];arbre=cKDTree(P);pav=lambda q:1-pavillon(q,F)
    K=coiffure(nom);L=K.longueur(p) if K else longueur(p,n,nom,C);ge=C['genre'];L=L*np.minimum(1+.45*C['remous']*(bruit(p*1.3,81)+.6*bruit(p*3.1,83)),1.08)*(.42+.58*sm(.05,.75,implant(p,nom,C,yg))) if 'remous' in C and not K else L;ov=ovale(F) if C.get('contourne') else None;se=sens(C,nom,yg,ov)
    if ge in('ras','crepu'):
        bas=nm(np.c_[p[:,0]*.1,np.full(len(p),-.6),np.full(len(p),.5)]);k=.25 if ge=='crepu' else .55;G=nm(n+bas*k)[:,None]*(L*(.62 if ge=='crepu' else .85))[:,None,None]*np.array([.34,.7,1.])[None,:,None]
    else:
        if 'frange' in C: t_,l=frange(C,nom,p);t_=sm(.25,.6,t_)*(l>0);L=L*(1-t_)+t_*l
        plat=sm(.30,1.4,L);haut={'boucle':.30+.22*L,'court':.05+(.16*L*(1-plat)+plat*(.30+.16*L)),'long':.25+.45*sm(.3,.9,n[:,1])}[ge]*C['volume'];leve={'boucle':.72,'court':.34+.30*plat*(1.25 if C['sens'] in('haut','releve') else 1),'long':.42}[ge]*np.ones(len(p));nu=hors_ovale(P,ov)[0]>.1 if ov else np.ones(len(P),bool)
        if C['sens']=='releve': cote=sm(.45,.05,n[:,1]);leve=leve*(1-.6*cote)*(.55+.45*sm(3.,8.,p[:,2]));haut=haut*(1-.55*cote)*(.75+.45*sm(1.,8.,p[:,2]))
        if C['sens']=='vague': cote=sm(.55,.10,n[:,1]);leve=leve*(1-.75*cote)*(.6+.5*sm(3.,8.,p[:,2]));haut=haut*(1-.72*cote)*(.72+.45*sm(1.,8.,p[:,2]))
        if 'frange' in C: leve=leve*(1-.55*t_);haut=haut*(1-.5*t_)
        if 'nuque' in C:
            dr=sm(-1.,-2.5,p[:,2]);L=np.minimum(L,np.maximum(p[:,1]-pe.OREILLE[nom][0]-C['nuque'],0)+.9+(1-dr)*9);L=np.where((p[:,2]>-3.5)&(p[:,2]<-.5),np.minimum(L,np.maximum(p[:,1]-pe.OREILLE[nom][1]+.9,0)+.5),L)
        if ov and not K:
            # autour de l'oreille les cheveux sont plus courts et collent au crâne : aucune mèche ne flotte derrière elle
            pres=sm(1.9,.3,hors_ovale(p,ov)[0]);L=L*(1-.5*pres*sm(1.,2.,L));haut=haut*(1-.85*pres)
        G=K.ressorts(p,n,arbre,P,N) if K and K.B else K.peigne(p,n,L,cKDTree(P[nu]),P[nu],N[nu]) if K else couche(p,n,se,L,haut,cKDTree(P[nu]),P[nu],N[nu],leve=leve,mou=C.get('mou',.34))
        oc=ov
        if ov and K and 'oreille' in K.K: G,oc=couvre(G,p,ov,P,K.K['oreille'])
        if ov: G=coupe_oreille(G,p,oc,se(p,n))
    # cartes de densité et places
    U=Paquet();S=1024;carte={};vis=visage//3
    def texels(m): w=raster(uv,I[:vis] if m==0 else I[vis:],S);T_=I[:vis] if m==0 else I[vis:];v=w[0]>=0;return comble(porte(*w,T_,p),v),comble(porte(*w,T_,n),v)
    for m in(0,1):
        q,_=texels(m);h=implant(q,nom,C,yg)*pav(q);h=h*(1 if K.B else K.sillons(q)) if K else sm(*C['net'],h) if 'net' in C else h;h=h*sm(.05,.35,hors_ovale(q,ov)[0]) if ov else h;carte[f'cheveuxD{m}']=reduit8(h,2 if m==0 else 4,14 if K else 42)
        if K and K.B: carte[f'duvetD{m}']=carte[f'cheveuxD{m}'];carte[f'cheveuxD{m}']=reduit8(K.part_boucles(q,P)*pav(q),2 if m==0 else 4,14)
        if m==0: ba=pose_barbe(nom,C,F,q)*(1 if trace(int(nom[1:]),'barbe') else 1-.4*sm(-3,1,q[...,1]));ba=sm(*C['net'],ba) if 'net' in C else ba;ba=ba*pav(q) if C.get('oreille_nue') else ba;carte['barbeD0']=reduit8(np.maximum(ba,patte(q,nom,C,ov)) if ov and C.get('patte',1) else ba,2,14 if K else 42);carte['sourcilsD0']=reduit8(np.clip(pose_sourcil(nom,C,q),0,1)**1.3,2)
    dos=np.zeros(len(p),bool);dos[I[vis:]]=True
    so=sortes(C);dh=np.where(dos,place(carte['cheveuxD1'],uv),place(carte['cheveuxD0'],uv));guides(U,I,'cheveux',G,dh,2 if K else 1);U.met('cheveuxD0',carte['cheveuxD0']/255.,'u1',1/255);U.met('cheveuxD1',carte['cheveuxD1']/255.,'u1',1/255)
    if K and K.B: dd=np.where(dos,place(carte['duvetD1'],uv),place(carte['duvetD0'],uv));guides(U,I,'duvet',K.duvet(p,n),dd,3);U.met('duvetD0',carte['duvetD0']/255.,'u1',1/255);U.met('duvetD1',carte['duvetD1']/255.,'u1',1/255)
    if K and K.R:
        # même densité que les longs, livrée une seule fois ; seuls leurs guides et leur couleur sont à part
        dd=dh;guides(U,I,'duvet',K.duvet_couche(p,n),dh,3);U.l.update(duvetD0=U.l['cheveuxD0'],duvetD1=U.l['cheveuxD1']);cuit=cuit.copy();cuit[:,0]=K.ombrage(p,cuit[:,0]) if K.R.get('tons') else cuit[:,0]
    tang=lambda d:nm(d-n*(d*n).sum(-1,keepdims=True)+1e-9);k=len(p)
    if 'barbe' in so:
        men=sm(-5.5,-7.5,p[:,1])*sm(3.5,1.5,np.abs(p[:,0]));l=(C['barbe'][2]*(.75+.55*men*(C['barbe'][0]=='courte')) if not trace(int(nom[1:]),'barbe') else dessin(int(nom[1:]),'barbe',p)[1]*(1-C.get('sous_menton',0)*sm(0,-.5,n[:,1])*np.maximum(sm(.95,.6,place(carte['barbeD0'],uv)),sm(1.5,3.2,np.abs(p[:,0])))))[:,None];b=nm(np.c_[p[:,0]*.05,np.full(k,-1.),np.full(k,.12)]);e=nm(tang(b)*.78+n*C.get('barbe_leve',.55));g=np.stack([nm(n+e)*l*.33,e*l*.70,e*l*.95-n*l*.10],1);guides(U,I,'barbe',g,np.where(dos,0,place(carte['barbeD0'],uv)),(7 if l.max()<.3 else 3) if K else 1);U.met('barbeD0',carte['barbeD0']/255.,'u1',1/255)
    ls,le,mo=C.get('poil_sourcil',(.52,.10,.62));s=np.sign(p[:,0]);t=np.clip((np.abs(p[:,0])-1.4)/3.6,0,1);e=tang(np.c_[s*(.55+t*.9),mo-1.0*t,-.25*t]);l=(ls*(1-.45*t)*(.6+.4*sm(0,.3,t)))[:,None];g=np.stack([nm(n*.5+e)*l*.33,(e+n*le)*l*.68,(e+n*(le-.085))*l+[0,-.02,0]],1);guides(U,I,'sourcils',g,np.where(dos,0,place(carte['sourcilsD0'],uv)),3 if K else 1);U.met('sourcilsD0',carte['sourcilsD0']/255.,'u1',1/255)
    at=K.K.get('attache') if K else None;tenu=at or (K and K.K.get('bandeau'));pris=0;gr=int(nom[1:])*7
    if at:
        # le chignon et les cheveux fous prennent la place du duvet long : pas un appel de dessin de plus
        b=[attaches.chignon(K.K,P,N,gr),attaches.folles(K,G,p,n,dh,gr)];del so['cheveux2'];B_=[np.concatenate(v) for v in zip(*[a for a in b if a is not None])];extra={};pris=attaches.range_cheveux(U,extra,*B_,p,n,tg,I,gr)
    budget(so,I,p,dict(cheveux=dh,duvet=dd if K and (K.B or K.R) else None,barbe=np.where(dos,0,place(carte['barbeD0'],uv)),sourcils=np.where(dos,0,place(carte['sourcilsD0'],uv))),np.linalg.norm(np.diff(G,axis=1,prepend=0),axis=-1).sum(1),PLAFOND-(1500 if K else 0)-pris-(6000 if tenu else 0))
    if at: so.update(extra)
    c=cils(nom,F['globes'],r,*C.get('cils',(1.,1.)))
    # un tissu est rangé avec les cils, déjà sombres : brins larges, et cils d'autant plus fins
    if tenu: c[:,15]/=attaches.GROS;c=np.concatenate([c]+([attaches.elastique(K.K,P,N,gr)] if at else [])+([attaches.bandeau(K.K,P,N,gr)] if 'bandeau' in K.K else []))
    U.met('cilsR',c[:,:3],'i2',.001);U.met('cilsP',c[:,3:12],*(('i2',.0005) if tenu else ('i1',.006)));U.met('cilsN',c[:,12:15],'i1',1/127);U.met('cilsG',np.c_[c[:,15]/.01,c[:,16]],'u1',1/255);so['cils']=dict(pas=4,large=1.1,n=len(c))
    U.ecrit(f'{out}/{nom}-poils',brins=so)
    # hauteur de la coupe, pour l'ombre : celle des guides là où il pousse des cheveux
    if K and K.B: t=np.linspace(0,1,9);h=np.einsum('kt,nk->nt',np.stack([3*(1-t)**2*t,3*(1-t)*t*t,t**3]),np.einsum('nkj,nj->nk',G,n)).max(1)*sm(.15,.7,dh)*K.B.get('ombre',.6)
    else: h=np.max([(G[:,i]*n).sum(1) for i in range(3)],0)*sm(.15,.7,dh)*.85+(.12*C['volume'] if ge in('court','long') else 0)*sm(.3,.9,dh)*sm(.8,1.6,L)
    hh=np.zeros(len(P));nb=np.zeros(len(P));np.add.at(hh,org,np.clip(h,0,2.5));np.add.at(nb,org,1);ecrit_tete(f'{out}/{nom}-tete',j,d,p,n,libre,cuit,I,org,hh/np.maximum(nb,1))
    if vue:
        from PIL import Image
        Co=np.ones((len(P),3))*[.8,.68,.6];D=implant(P,nom,C,yg)*pav(P);l=longueur(P,N,nom,C);a=D[:,None];Co=Co*(1-a)+a*(np.array([.5,.25,.08])*(1-np.clip(l/C['dessus'],0,1))[:,None]+np.array([.03,.03,.10])*np.clip(l/C['dessus'],0,1)[:,None]);T=tri(F['Q']);cy=float(P[:,1].max())-13
        Image.fromarray(np.hstack([rendu(P,T,y,0,500,28,(0,cy,0),N=N,C=Co) for y in(0,-38,-90)])).save(vue,quality=88)
def reduit8(a,k,n=42): h=a.shape[0]//k;a=np.clip(a.reshape(h,k,h,k).mean((1,3)),0,1);return (np.rint(a*n)*(252//n)).astype(np.uint8)
if __name__=='__main__': main(*sys.argv[1:])
