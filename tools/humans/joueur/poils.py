"""Poils d'une tête de joueur (T1402) : cheveux, barbe, sourcils, cils. Chaque poil part d'un point de la peau ; quatre points de courbe, normale, épaisseur, frisure.
Usage : python poils.py <nom> <sortie> ; lit <nom>-forme.npz et <nom>-cils.npz ; écrit <sortie>/<nom>-poils.bin (21 nombres par poil)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
from cuit import Paquet,ciel,decor
from peau import barbe,sourcil,cheveux,pavillon,fondu,cou
from scipy.spatial import cKDTree
nom,sortie=sys.argv[1:3];F=np.load(f'{nom}-forme.npz');P,N=F['P'],F['N'];T,TV=tri(F['Q']),tri(F['QT']);M=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);r=np.random.default_rng(41 if nom=='a' else 43);AI=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)/2;arbre=cKDTree(P);G=F['globes']
def graines(n,f):
    """n racines sur la peau, gardées selon une densité f(place, normale, carte, visage)"""
    t=r.choice(len(T),n,p=AI/AI.sum());u=r.random((n,2));m=u.sum(1)>1;u[m]=1-u[m];w=np.c_[1-u.sum(1),u];p=np.einsum('nk,nkj->nj',w,P[T[t]]);nn=nm(np.einsum('nk,nkj->nj',w,N[T[t]]));q=np.einsum('nk,nkj->nj',w,F['V'][TV[t]]);k=r.random(n)<f(p,nn,q,M[t]==0);return p[k],nn[k],q[k]
def lis(a,q): S=a.shape[0];return a[np.clip((1-q[:,1])*S,0,S-1).astype(int),np.clip(q[:,0]*S,0,S-1).astype(int)]
tang=lambda d,n:nm(d-n*(d*n).sum(-1,keepdims=True)+1e-9)
SC=decor((P,T))
def range_(p0,p1,p2,p3,n,ray,fr=0,tours=0):
    k=len(p0);c=lambda a:np.broadcast_to(a,k);_,i=arbre.query(p0);ao=AO[i];return np.column_stack([p0-n*.02,p1,p2,p3,n,c(ray),c(fr),c(tours),r.random(k),ao,r.random(k)]).astype(np.float32)
AO,_=ciel(SC,P,N,48)
def couche(p,n,dir_,L,haut,nb=9,leve=.6,mou=.4,meche=None):
    """poil couché : pousse de la racine puis suit le sens du peigne à une hauteur donnée au-dessus du crâne ; meche = (centres, serrage)"""
    d=nm(n*leve+dir_*(1-leve)+r.normal(0,.10,p.shape));q=p.copy();tr=[q.copy()];pas=(L/nb)[:,None];alea=r.normal(0,.16,p.shape)
    for i in range(nb):
        q=q+d*pas;_,j=arbre.query(q);nq=N[j];h=((q-P[j])*nq).sum(1);f=(haut*np.sin(np.pi*min(.25+.75*(i+1)/nb,1.))**.5+.05-h)[:,None];di=dir_(q,nq) if callable(dir_) else dir_;d=nm(d*(1-mou)+(tang(di,nq)+alea+nq*np.clip(f*1.1,-.9,.9))*mou);tr.append(q.copy())
    X=np.stack(tr,1)
    for i in range(1,nb+1):
        _,j=arbre.query(X[:,i]);h=((X[:,i]-P[j])*N[j]).sum(1);X[:,i]+=N[j]*np.maximum(.05+.01*r.random(len(p))-h,0)[:,None]
    if meche is not None:
        c,s=meche;_,j=cKDTree(p[c]).query(p);t=np.linspace(0,1,nb+1)[None,:,None];X=X+(X[c][j]-X)*(s*t**1.4)
    t=np.linspace(0,1,nb+1);B=np.stack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3],1);Y=X-B[None,:,:1]*X[:,:1]-B[None,:,3:]*X[:,-1:];C=np.einsum('kt,ntj->nkj',np.linalg.pinv(B[:,1:3]),Y);return X[:,0],C[:,0],C[:,1],X[:,-1]
o={}
def dh(p,n,q,v): return cheveux(p,n,nom)*(1-pavillon(p,F))*(n[:,1]>-.8)*(.50+.50*sm(0,.40,fondu(p,nom)))
if nom=='a':
    # crépu court : ressorts serrés qui sortent droit de la peau ; longueur de dix millimètres au sommet à rien au-dessus de l'oreille
    p,n,q=graines(165000,dh);fo=fondu(p,nom);bord=cheveux(p,n,nom);L=(.07+.88*fo**1.3)*r.uniform(.7,1.12,len(p))*(.45+.55*bord)
    garde=r.random(len(p))<np.clip(.55+.45*fo,0,1)
    for cle,m in(('cheveux',L>.30),('cheveux2',L<=.30)):
        m=m&garde;k=m.sum();a,b,l=p[m],n[m],L[m][:,None]*.62;d=nm(b+r.normal(0,.42,(k,3)));e=r.normal(0,.30,(k,3))*l;o[cle]=(range_(a,a+b*l*.35,a+d*l*.7+e,a+d*l+e*.6,b,r.uniform(.0038,.0056,k),np.clip(L[m]*.075,0,.050)*r.uniform(.7,1.3,k),L[m]*r.uniform(3.2,4.6,k)),14 if cle=='cheveux' else 4)
    B=barbe('a',F);p,n,q=graines(190000,lambda p,n,q,v:lis(B,q)*v*.95*cou(p,nom)*(1-.35*sm(-3,1,p[:,1])));k=len(p);bas=nm(np.c_[p[:,0]*.05,np.full(k,-1.),np.full(k,.12)]);men=sm(-5.5,-7.5,p[:,1])*sm(3.5,1.5,np.abs(p[:,0]));L=(.20+.20*men+.06*sm(8,10,p[:,2]))*r.uniform(.6,1.2,k)*(.35+.65*lis(B,q)*cou(p,nom));d=nm(tang(bas,n)*.75+n*.55+r.normal(0,.30,(k,3)));l=L[:,None]
    o['barbe']=(range_(p,p+nm(n+d)*l*.33,p+d*l*.72,p+d*l*.9-n*l*.15+r.normal(0,.10,(k,3))*l,n,r.uniform(.0038,.0058,k),.017*r.uniform(.4,1.5,k),L*r.uniform(2.,4.5,k)),6)
else:
    # coupe d'aujourd'hui : côtés en dégradé, dessus court et texturé, mèches de sens et de longueurs variés
    p,n,q=graines(300000,dh);fo=fondu(p,nom);haut_=sm(.52,.98,fo)*sm(.22,.76,n[:,1]);av=sm(2.,7.5,p[:,2]);bord=cheveux(p,n,nom);L=(.12+1.0*fo**1.4)*(1-haut_)+haut_*(1.9+.9*av)*(1+.30*bruit(p*1.1,64));L*=r.uniform(.55,1.12,len(p))*(.35+.65*bord);garde=r.random(len(p))<.80+.20*haut_;p,n,L,cote,av=p[garde],n[garde],L[garde],1-haut_[garde],av[garde]
    def sens(x,nq):
        # épi au sommet de l'arrière : tout en part, l'avant vers le front, l'arrière vers la nuque
        c=sm(.80,.12,nq[:,1])[:,None];tour=1.2*bruit(x*.55,61)+1.0*bruit(x*1.6,63)+.25;a,b_=x[:,0]*.45-.4,x[:,2]+6.;a,b_=a*np.cos(tour)+b_*np.sin(tour),b_*np.cos(tour)-a*np.sin(tour);de=nm(np.c_[a,np.zeros(len(x)),b_]);co=np.c_[x[:,0]*0,np.full(len(x),-.95),.42*sm(-5.,0,x[:,2])-.05];return nm(de*(1-c)+co*c)
    for cle,m in(('cheveux',L>1.25),('cheveux2',L<=1.25)):
        a,b,l,ct=p[m],n[m],L[m],cote[m];k=len(a);ce=r.choice(k,max(k//26,1),replace=False);ha=(.04+.14*l)*ct+(1-ct)*(.45+.55*av[m]+.45*r.random(k)**2);x=couche(a,b,sens(a,b),l,ha,leve=.34 if cle=='cheveux2' else .60,mou=.30,meche=(ce,(np.minimum(.62*(1-ct)+.10,.72)*r.uniform(.5,1,k))[:,None,None]));bon=np.linalg.norm(np.stack(x[1:],1)-x[0][:,None],axis=2).max(1)<l*1.25;x=[a[bon] for a in x];b=b[bon];k=len(b);o[cle]=(range_(*x,b,r.uniform(.0029,.0041,k)),12 if cle=='cheveux' else 5)
    B=barbe('b',F);p,n,q=graines(230000,lambda p,n,q,v:np.clip(lis(B,q)*1.25,0,1)*v*cou(p,nom)*(1-.4*sm(-3,1,p[:,1])));k=len(p);bas=nm(np.c_[p[:,0]*.04,np.full(k,-1.),np.full(k,.10)]);L=r.uniform(.06,.15,k)[:,None];d=nm(tang(bas,n)*.8+n*.55+r.normal(0,.22,(k,3)));o['barbe']=(range_(p,p+nm(n+d)*L*.33,p+d*L*.68,p+d*L-n*L*.08,n,r.uniform(.0026,.0042,k)*(.6+.4*cou(p,nom))),2)
# sourcils : couchés vers la tempe, dressés près du nez
B=sourcil(nom);p,n,q=graines(1700000 if nom=='a' else 1000000,lambda p,n,q,v:np.clip(lis(B,q),0,1)**1.3*v*.9);k=len(p);s=np.sign(p[:,0]);t=np.clip((np.abs(p[:,0])-1.4)/3.6,0,1);d=nm(np.c_[s*(.55+t*.9),.62-1.0*t,-.25*t]);d=nm(tang(d,n)+r.normal(0,.12,(k,3)));L=(r.uniform(.38,.70,k)*(1-.45*t)*(.6+.4*sm(0,.3,t)))[:,None];x=(p,p+nm(n*.5+d)*L*.33,p+(d+n*.10)*L*.68,p+(d+n*.015)*L+[0,-.02,0]);o['sourcils']=(range_(*x,n,r.uniform(.0024,.0034,k)*(1-.3*t)),6)
# cils : rangée au bord des paupières, retrouvée sur les bandes ICT
C=np.load(f'{nom}-cils.npz')['P'];R=[]
for g in G:
    c=C[np.sign(C[:,0])==np.sign(g[0])];e=np.linalg.norm(c-g[:3],axis=1)-g[3];rac=c[e<.13];x0,x1=rac[:,0].min(),rac[:,0].max();x=np.linspace(x0,x1,15);my=np.interp(rac[:,0],[x0,x1],[rac[rac[:,0]<x0+.15][:,1].mean(),rac[rac[:,0]>x1-.15][:,1].mean()]);
    for haut in(1,0):
        q=rac[(rac[:,1]>my)==bool(haut)];li=np.array([q[np.argsort(np.abs(q[:,0]-a))[:6]].mean(0) for a in x]);li[1:-1]=(li[:-2]+li[1:-1]*2+li[2:])/4;m=170 if haut else 80;u=np.sort(r.random(m))*.94+.03;a=np.stack([np.interp(u,np.linspace(0,1,15),li[:,i]) for i in range(3)],1)+r.normal(0,.012,(m,3));nn=nm(a-g[:3]);f=(a[:,0]-g[0])/1.5;ev=np.c_[f*.55,np.zeros(m),np.zeros(m)];l=((.56 if haut else .26)*(1-.35*np.abs(u-.5)*2)*r.uniform(.65,1.1,m))[:,None];y=np.array([0,1.,0])*(1 if haut else -1)
        b=nm(nn+ev+y*(-.25 if haut else .1));R.append(range_(a,a+b*l*.35,a+(b+y*.12)*l*.72,a+(nm(b+y*.62))*l+r.normal(0,.03,(m,3)),nn,r.uniform(.0030,.0044,m)))
o['cils']=(np.concatenate(R),7)
K=Paquet()
for k,(a,s) in o.items(): K.met(k,a)
K.ecrit(f'{sortie}/{nom}-poils',brins={k:dict(pas=s) for k,(a,s) in o.items()});print(nom,{k:(len(a),s) for k,(a,s) in o.items()},'triangles',sum(len(a)*s*2 for a,s in o.values()))
