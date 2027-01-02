"""Ce qui tient les cheveux (T1469) : queue ou chignon avec son élastique (clé attache), bandeau (clé bandeau) ; réglages dans coiffures.json, mode d'emploi dans LISEZMOI.md, « Attacher, mettre un bandeau ».
Rien de neuf à lire : le chignon part un brin à la fois dans la sorte cheveux2 (F, W, P, N, G, comme les têtes a et b), l'élastique et le bandeau sont des brins larges rangés avec les cils (R, P, N, G), sans matière ni appel de dessin en plus."""
import numpy as np
from outils import *
from coiffure import dirige,tang,RAYON
from visages import CENTRE
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
# grosseur des brins rangés avec les cils quand ils portent un tissu : les cils sont livrés d'autant plus fins
GROS=5.
# hasards (en octets) d'un brin de tissu : le tirage de la nuance ne l'écarte jamais de loin, et sa clarté reste voisine de celle du brin d'à côté
_o=np.arange(256);FIDELES=_o[((_o/255*13.37)%1<.06)&(np.abs((_o/255*57.31)%1-.45)<.30)]
def bezier(X):
    """points (n, k, 3) à pas égaux -> trois derniers points de la cubique qui passe au plus près, bouts tenus"""
    t=np.linspace(0,1,X.shape[1]);B=np.stack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3],1);Y=X-B[None,:,:1]*X[:,:1]-B[None,:,3:]*X[:,-1:];c=np.einsum('kt,ntj->nkj',np.linalg.pinv(B[:,1:3]),Y);return np.stack([c[:,0],c[:,1],X[:,-1]],1)
def rangs(C,N,rayon,r,pas):
    """tissu : des brins larges couchés côte à côte. C (v, u, 3) : v rangs de u points, fermés sur eux-mêmes ; un brin va en s'amincissant, donc chaque rang est doublé dans l'autre sens"""
    v,u=C.shape[:2];o=[]
    for s in(1,-1):
        # joints décalés d'un rang à l'autre, comme des briques : alignés, ils rayaient le ruban
        for k in range(v): d=np.arange(0,u,pas)+(pas//2 if s<0 else 0)+k*7%pas;i=(d[:,None]+np.arange(0,pas+5)[None])%u;i=i if s>0 else i[:,::-1];X=C[k][i];B=bezier(X);R=X[:,0];n=nm(N[k][i].mean(1));o.append(np.c_[R,(B-R[:,None]).reshape(-1,9),n,np.full(len(i),rayon),r.choice(FIDELES,len(i))/255])
    return np.concatenate(o)
def ligne_bandeau(K,P,N,u=240):
    """bandeau tendu : points du crâne sous la ligne, lissés le long du tour"""
    b=K['bandeau'];l=np.array(b['ligne'],float);az=np.linspace(-180,180,u,endpoint=False);el=np.interp(np.abs(az),l[:,0],l[:,1]);el=gaussian_filter1d(el,3,mode='wrap');d=dirige(np.c_[az,el]);a=cKDTree(nm(P-CENTRE));_,i=a.query(d,k=6)
    return az,CENTRE+d*gaussian_filter1d(np.linalg.norm(P[i]-CENTRE,axis=-1).mean(1),2.5,mode='wrap')[:,None],nm(gaussian_filter1d(nm(N[i].sum(1)),4,axis=0,mode='wrap'))
def bandeau(K,P,N,g):
    """un ruban souple : bords rentrés, largeur qui varie, un pli couché qui court le long"""
    b=K['bandeau'];r=np.random.default_rng(g+31);az,c,n=ligne_bandeau(K,P,N);h=np.array(b['haut'],float);h=np.interp(np.abs(az),h[:,0],h[:,1]);t=nm(np.roll(c,-2,0)-np.roll(c,2,0));w=nm(np.cross(t,n));w*=np.sign(w[:,1:2].mean());a=np.radians(az);L=b['large']*(1+.07*np.sin(2*a+.7)+.05*np.sin(5*a+g))
    V=np.linspace(-1,1,b.get('rangs',18));pli=.35*np.sin(a*1.5+.4);C=[];M=[]
    for v in V:
        creux=b.get('pli',.05)*np.exp(-((v-pli)/.16)**2);z=h+b.get('epais',.10)*((1-v**4)-.35)-creux+.012*np.sin(a*9+v*2+g);C.append(c+n*z[:,None]+w*(v*L/2)[:,None]);q=1.15*v**3+b.get('pli',.05)*9*(v-pli)/.16*np.exp(-((v-pli)/.16)**2)*.6;M.append(nm(n+w*np.clip(q,-1.3,1.3)[:,None]))
    return rangs(np.array(C),np.array(M),b.get('brin',.0092),r,10)
def noeud(K,P,N):
    """où les cheveux se rassemblent : point au-dessus du crâne, et sens dans lequel la queue sort"""
    a=K['attache'];d=dirige(a['point']);i=(nm(P-CENTRE) @ d).argsort()[-12:];n=nm(N[i].mean(0));return P[i].mean(0)+n*a.get('haut',.45),nm(n+np.array([0,a.get('penche',-.25),0]))
def repere(A): x=nm(np.cross([0,1.,0],A));return x,np.cross(A,x)
def elastique(K,P,N,g):
    a=K['attache'];T,A=noeud(K,P,N);x,y=repere(A);r=np.random.default_rng(g+33);u=48;w=np.linspace(0,2*np.pi,u,endpoint=False);d=x*np.cos(w)[:,None]+y*np.sin(w)[:,None];C=[];M=[]
    for f in np.linspace(-np.pi*.55,np.pi*.55,9): C.append(T+A*(a.get('recul',.25)+.13*np.sin(f))+d*(a['rayon']+.13*np.cos(f)));M.append(nm(d*np.cos(f)+A*np.sin(f)))
    return rangs(np.array(C),np.array(M),.0085,r,6)
def chignon(K,P,N,g):
    """cheveux enroulés derrière l'élastique : des arcs autour d'un petit tore, puis les pointes qui dépassent ; rend (racine, trois points, normale, rayon, hasard, creux)"""
    a=K['attache'];c=a['chignon'];T,A=noeud(K,P,N);x,y=repere(A);r=np.random.default_rng(g+35);n=c['brins'];R,q=c['tour'],c['gros'];O=T+A*(a.get('recul',.25)+.15+q*.9);s=np.linspace(0,1,9)[None]
    # mèches du chignon : quelques torons qui se chevauchent, chacun avec son relief
    m=c.get('torons',7);k=r.integers(0,m,n);f0=(k+.5)/m*2*np.pi+r.normal(0,.30,n);ep=np.abs(((f0/(2*np.pi)*m)%1)-.5)*2;w=r.uniform(0,2*np.pi,n)[:,None]+s*r.uniform(1.5,2.3,n)[:,None];f=f0[:,None]+.55*(w-np.pi)+.25*np.sin(w*2+k[:,None]);e=(q*(1-.20*ep**2)*(1-.25*r.random(n)**3))[:,None]*(1+.06*np.sin(w*3+g))
    d=x*np.cos(w)[...,None]+y*np.sin(w)[...,None];X=O+d*(R+e*np.cos(f))[...,None]+A*(e*np.sin(f)*c.get('plat',.8))[...,None];M=nm(d*np.cos(f)[...,None]+A*np.sin(f)[...,None]);X+=np.cumsum(r.normal(0,.004,X.shape),1);o=[(X,M[:,4],r.uniform(.0018,.0040,n),.45+.5*(1-ep))]
    # pointes : elles sortent du milieu et retombent
    p=c.get('pointes',0);j=r.integers(0,3,p);l=c.get('long',3.)*r.uniform(.5,1.1,p);b=np.array([.5,-.35,.1])[j]+r.normal(0,.16,p);v=nm(A*.7+x*b[:,None]+r.normal(0,.10,(p,3)));z=O+A*.25+x*(b*.5)[:,None]+y*r.normal(-.1,.25,p)[:,None];X=z[:,None]+v[:,None]*(l[:,None]*s*(1-.35*s))[...,None]+np.array([0,-1.,0])*(l[:,None]*.75*s**2)[...,None]+x*(.18*np.sin(s*4+j[:,None]))[...,None];o.append((X,nm(v+y*.6),r.uniform(.0014,.0034,p),np.full(p,.9)))
    return [np.concatenate(v) for v in zip(*o)]
def folles(K,G,p,n,dens,g):
    """petits cheveux fous de la lisière : fins, à peine levés, dans le sens du peigne"""
    q=K.K['attache'].get('folles');r=np.random.default_rng(g+37)
    if not q: return None
    b=K.bord(p);i=np.flatnonzero((b>-.05)&(b<.55)&(dens>.05)&(p[:,1]>1.5));i=r.choice(i,q['brins']);l=q['long']*r.uniform(.3,1.1,len(i))**1.3;d=nm(G[i,0]+1e-9);t=nm(np.cross(n[i],d));k=r.normal(0,.28,len(i))[:,None];z=r.uniform(.05,.35,len(i))[:,None];s=np.linspace(0,1,9)[None,:,None]
    a=p[i]+r.normal(0,.10,(len(i),3));X=a[:,None]+(d[:,None]*s+(t*k)[:,None]*s**2+(n[i]*z)[:,None]*np.sin(s*2.4))*l[:,None,None]+nm(G[i,2]-G[i,0])[:,None]*(s**2*.15*l[:,None,None]);return X,n[i],r.uniform(.0011,.0020,len(i)),np.full(len(i),.9)
def range_cheveux(U,so,X,M,R,creux,p,n,tg,I,g,cle='cheveux2'):
    """livre des brins un à un, rangés par triangle comme leger.py"""
    r=np.random.default_rng(g+39);c=cKDTree(p[I].mean(1));_,f=c.query(X[:,0]);o=np.argsort(f,kind='stable');X,M,R,creux,f=X[o],M[o],R[o],creux[o],f[o];B=bezier(X);k=len(f);W=np.full((k,2),66/200);w=np.c_[1-W.sum(1),W];me=lambda v:(v[I[f]]*w[...,None]).sum(1);z=me(p);a=nm(me(n));t=me(tg);t=nm(t-a*(t*a).sum(1,keepdims=True));rep=np.stack([t,np.cross(a,t),a],1);E=np.einsum('nij,nkj->nki',rep,np.concatenate([X[:,:1],B],1)-z[:,None]).reshape(k,-1)
    U.met(cle+'F',np.diff(f,prepend=0),'u2');U.met(cle+'W',W,'u1',1/200);U.met(cle+'P',E,'i2',.0005);U.met(cle+'N',M,'i1',1/127);U.met(cle+'G',np.c_[R/.01,r.random(k),creux,np.zeros(k)],'u1',1/255);so[cle]=dict(pas=8,large=1.35,n=k);return k*15
