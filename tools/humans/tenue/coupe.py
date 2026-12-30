"""Patron de la tenue (T1161) : surface décalée du corps au repos, haut à manches remontées et pantalon droit."""
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
PAS=0.006
def echantillons(pos,idx,W,pas=0.007):
    a,b,c=pos[idx[:,0]],pos[idx[:,1]],pos[idx[:,2]]; n=np.cross(b-a,c-a); ar=np.linalg.norm(n,axis=1)/2; rg=np.random.default_rng(1)
    k=np.maximum(1,np.ceil(ar/(pas*pas*0.6)).astype(int)); t=np.repeat(np.arange(len(idx)),k); u=rg.random((len(t),2)); s=u.sum(1)>1; u[s]=1-u[s]
    return t,np.c_[1-u.sum(1),u]
def champ(P):
    lo=P.min(0)-0.16; hi=P.max(0)+0.16; dim=np.ceil((hi-lo)/PAS).astype(int); V=np.zeros(dim,bool); q=((P-lo)/PAS).astype(int); V[q[:,0],q[:,1],q[:,2]]=1
    V=nd.binary_closing(np.pad(V,4),iterations=2)[4:-4,4:-4,4:-4]
    V=nd.binary_fill_holes(V); 
    for ax in(1,):   # tranches horizontales : bouche les ouvertures du corps (cou, poignets)
        for k in range(V.shape[1]): V[:,k,:]=nd.binary_fill_holes(V[:,k,:])
    d=(nd.distance_transform_edt(~V)-nd.distance_transform_edt(V))*PAS+PAS*0.5
    return lo,d
def grille(lo,d):
    return [lo[k]+PAS*(np.arange(d.shape[k])+0.5) for k in range(3)]
def surface(lo,f,pas):
    k=int(round(pas/PAS)); 
    if k>1: f=nd.gaussian_filter(f,k*0.5)[::k,::k,::k]
    v,t,_,_=marching_cubes(f,0.0); return v*PAS*k+lo+PAS*0.5,t
def propre(v,t,garde):
    """ne garde que les faces retenues, la plus grande composante, et renumérote"""
    t=t[garde]; import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    n=len(v); A=sp.coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n,n)); _,l=connected_components(A,False); g=np.bincount(l[t[:,0]]).argmax(); t=t[l[t[:,0]]==g]
    u,t=np.unique(t,return_inverse=True); return v[u],t.reshape(-1,3)
def voisins(n,t):
    import scipy.sparse as sp
    e=np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]; A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); A.data[:]=1; return A
def bords(t):
    e=np.sort(np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]],1); u,c=np.unique(e,axis=0,return_counts=True); return u[c==1]
def regulariser(v,t,f_plan=None,it=30):
    """triangles plus réguliers : lissage de Taubin ; les bords se lissent le long d'eux-mêmes"""
    n=len(v); A=voisins(n,t); b=bords(t); B=voisins(n,np.c_[b,b[:,0]]); B.setdiag(0); B.eliminate_zeros(); eb=np.zeros(n,bool); eb[b.ravel()]=1
    D=np.asarray(A.sum(1)).ravel(); Db=np.maximum(1,np.asarray(B.sum(1)).ravel())
    for k in range(it):
        for l in(0.5,-0.52):
            m=np.where(eb[:,None],(B@v)/Db[:,None],(A@v)/D[:,None]); v=v+l*(m-v)
    return v
def poids(v,t,corps,mask,liss=25,os_non=()):
    tr=cKDTree(corps.pos[mask]); d,i=tr.query(v,k=6); w=1/(d+0.004)**2; w/=w.sum(1,keepdims=True); W=(corps.W[mask][i]*w[...,None]).sum(1)
    for o in os_non: W[:,corps.i[o]]=0
    W/=W.sum(1,keepdims=True)
    A=voisins(len(v),t); D=np.asarray(A.sum(1)).ravel()[:,None]
    for _ in range(liss): W=0.5*W+0.5*(A@W)/D
    o=np.argsort(-W,1)[:,4:]; np.put_along_axis(W,o,0,1); W/=W.sum(1,keepdims=True); return W
def tour(d,lo,axes,y0,y1,zmax):
    """tour de taille (m) par tranche horizontale du buste (|z| < zmax)"""
    X,Y,Z=axes; out=np.zeros(len(Y)); zz=np.abs(Z)<zmax
    for k in range(len(Y)):
        s=d[:,k,:][:,zz]<0; out[k]=2*np.sqrt(np.pi*s.sum()*PAS*PAS)
    return out
def haut(c,P,H):
    lo,d=champ(P); X,Y,Z=grille(lo,d); J=c.J; I=c.i; ep=J[I['upperarm_l']]; ze=abs(ep[2])
    T=tour(d,lo,(X,Y,Z),0,0,ze-0.02); py=lambda y:np.clip(np.searchsorted(Y,y),0,len(Y)-1)
    aiss=ep[1]-0.12; Tref=T[py(aiss)]*H['droit']
    # ampleur : air autour du buste, plus là où le corps se creuse, pour un tombé droit
    offy=np.full(len(Y),H['air']); bas=Y<aiss; offy[bas]=np.maximum(H['air'],H['air']+(Tref-T[bas])/(2*np.pi)); offy=nd.gaussian_filter1d(np.clip(offy,0,0.075),8)
    hautE=np.clip((Y-(ep[1]-0.1))/0.12,0,1); offy=offy*(1-hautE)+H['epaule']*hautE
    # bord-côte : le bas du haut serre la hanche, le tissu en trop se casse au-dessus, à la taille
    k=np.clip((Y-H['ourlet']-0.02)/0.05,0,1); offy=H['serre']*(1-k)+offy*k
    G=np.stack(np.meshgrid(X,Y,Z,indexing='ij'),-1); az=np.abs(G[...,2])
    # le long du bras : longueur depuis l'épaule, en suivant le coude
    co=J[I['lowerarm_r']]; ma=J[I['hand_r']]; ep=J[I['upperarm_r']]; Q=G.copy(); Q[...,2]=az
    u1=(co-ep); L1=np.linalg.norm(u1); u1/=L1; u2=ma-co; L2=np.linalg.norm(u2); u2/=L2
    s2=((Q-co)@u2); s1=((Q-ep)@u1); s=np.where(s2>0,L1+s2,np.minimum(s1,L1)); bras=(az>ze+0.02)
    m=np.clip((az-ze)/0.05,0,1); m=m*m*(3-2*m)
    offb=np.interp(s,[0,L1*0.5,L1*0.95,L1+L2*0.35,L1+L2*H['manche']],[H['epaule']+0.004,H['bras'],H['bras']+0.004,H['bras']+0.004,H['poignet']])
    off=offy[None,:,None]*(1-m)+offb*m
    f=nd.gaussian_filter(d,1.2)-off
    v,t=surface(lo,f,H['pas'])
    c3=v[t].mean(1); caz=np.abs(c3[:,2]); C=c3.copy(); C[:,2]=caz; s2=(C-co)@u2; sv=np.where(s2>0,L1+s2,0); esp=np.linalg.norm(np.cross(C-co,u2),axis=1)<0.16
    # encolure : un rond autour du cou lui-même
    cou=J[I['neck_01']]; pc=P[np.abs(P[:,1]-cou[1]-0.055)<0.01]; pc=pc[np.abs(pc[:,2])<0.09]; xc=pc[:,0].min()+np.abs(pc[:,2]).max();   # la nuque et la largeur du cou : la mâchoire n'y entre pas
    rc=np.hypot(c3[:,0]-xc,c3[:,2])
    garde=~((rc<H['cou'])&(c3[:,1]>cou[1]-0.10))&(c3[:,1]<cou[1]+0.045)
    garde&=~((sv>L1+L2*H['manche'])&(caz>ze+0.08)&esp)
    ourlet=H['ourlet']-H['arrondi']*np.clip(1-(caz/0.17)**2,0,1); garde&=~((c3[:,1]<ourlet)&(caz<ze+0.16))
    v,t=propre(v,t,garde); v=regulariser(v,t); return v,t
def pantalon(c,P,H):
    lo,d=champ(P); X,Y,Z=grille(lo,d); J=c.J; I=c.i; ge=J[I['calf_r']]; che=J[I['foot_r']]; ha=J[I['thigh_r']]
    T=np.zeros(len(Y)); 
    for k in range(len(Y)): T[k]=2*np.sqrt(np.pi*(d[:,k,:][:,Z>0]<0).sum()*PAS*PAS)
    py=lambda y:np.clip(np.searchsorted(Y,y),0,len(Y)-1); Tg=T[py(ge[1]+0.03)]+2*np.pi*H['genou']
    offy=np.interp(Y,[0,ge[1],ha[1]-0.12,ha[1]+0.05,1.2],[H['genou'],H['genou'],H['cuisse'],H['taille'],H['taille']])
    bas=Y<ge[1]+0.03; offy[bas]=np.maximum(0.012,(Tg*H['droit']-T[bas])/(2*np.pi)); offy[Y<0.09]=offy[py(0.10)]; offy=nd.gaussian_filter1d(offy,6)
    f=nd.gaussian_filter(d,1.2)-offy[None,:,None]; ent=ha[1]-H['fourche']
    coup=np.where(Y<ent,0.004,0)[None,:,None]-np.abs(Z)[None,None,:]-1e3*(Y>=ent)[None,:,None]; f=np.maximum(f,coup)
    # sous la cheville : la jambe du pantalon continue droit, sans suivre la chaussure
    kc=py(0.115); f[:,:kc,:]=f[:,kc:kc+1,:]
    v,t=surface(lo,f,H['pas']); c3=v[t].mean(1); garde=(c3[:,1]>H['bas'])&(c3[:,1]<H['hautp'])
    v,t=propre(v,t,garde); v=regulariser(v,t); return v,t

def enveloppe(c,P,non,sigma=1.0,pas=0.006):
    """surface lisse et fermée du corps (sans ses propres coutures) : ce que le tissu touche. Points, normales, poids."""
    lo,d=champ(P); f=nd.gaussian_filter(d,sigma); v,t=surface(lo,f,pas); v,t=propre(v,t,np.ones(len(t),bool))
    n=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); N=np.zeros_like(v)
    for k in range(3): np.add.at(N,t[:,k],n)
    N/=np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True)); 
    g=np.einsum('ij,ij->i',N,v-c.pos[cKDTree(c.pos).query(v)[1]]);  N*=1 if np.median(g[np.abs(g)>1e-4])>0 else -1
    W=poids(v,t,c,np.ones(len(c.pos),bool),1); ok=~np.isin(W.argmax(1),[c.i[o] for o in non]); return v[ok],N[ok],W[ok]
