"""Petits outils communs aux têtes de joueurs (T1402) : lissage, bruit, remplissage de triangles, subdivision, rayons."""
import numpy as np, numba as nb
nm=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
def sm(a,b,x):
    t=np.clip((np.asarray(x,float)-a)/(b-a),0,1)
    return t*t*(3-2*t)
@nb.njit(cache=True,parallel=True)
def _bruit(p,g):
    """bruit de valeur 3D lisse, grille périodique de 64"""
    o=np.empty(len(p),np.float32)
    for i in nb.prange(len(p)):
        x,y,z=p[i];xi,yi,zi=int(np.floor(x)),int(np.floor(y)),int(np.floor(z));fx,fy,fz=x-xi,y-yi,z-zi
        fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);fz=fz*fz*fz*(fz*(fz*6-15)+10);s=0.
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    s+=g[(xi+a)&63,(yi+b)&63,(zi+c)&63]*(fx if a else 1-fx)*(fy if b else 1-fy)*(fz if c else 1-fz)
        o[i]=s
    return o
def bruit(p,graine):
    """bruit centré, entre -1 et 1, de longueur d'onde 1"""
    g=np.random.default_rng(graine).uniform(-1,1,(64,64,64)).astype(np.float32)
    return _bruit(np.asarray(p,np.float64).reshape(-1,3),g).reshape(np.shape(p)[:-1])
def fbm(p,freq,octaves,graine):
    s=0;n=0
    for k in range(octaves): s=s+bruit(np.asarray(p)*freq*2.03**k+k*7.3,graine+k)*.5**k;n+=.5**k
    return s/n
@nb.njit(cache=True)
def _cellules(p,pts,tete,suiv,org,pas,dims,k):
    o=np.full((len(p),k),1e9,np.float32);q=np.full(len(p),-1,np.int32)
    for i in range(len(p)):
        c=((p[i]-org)/pas).astype(np.int64)
        for a in range(-1,2):
            for b in range(-1,2):
                for d in range(-1,2):
                    x,y,z=c[0]+a,c[1]+b,c[2]+d
                    if x<0 or y<0 or z<0 or x>=dims[0] or y>=dims[1] or z>=dims[2]: continue
                    j=tete[x,y,z]
                    while j>=0:
                        r=np.sqrt(((p[i]-pts[j])**2).sum())
                        for m in range(k):
                            if r<o[i,m]:
                                for l in range(k-1,m,-1): o[i,l]=o[i,l-1]
                                o[i,m]=r
                                if m==0: q[i]=j
                                break
                        j=suiv[j]
    return o,q
@nb.njit(cache=True,parallel=True)
def _raster(uv,T,C,S,H):
    """remplit les triangles : indice et poids par texel (couture comprise, 1 texel)"""
    I=np.full((H,S),-1,np.int32);W=np.zeros((H,S,3),np.float32)
    for t in range(len(T)):
        a,b,c=uv[T[t,0]],uv[T[t,1]],uv[T[t,2]];d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-12: continue
        x0=max(int(min(a[0],b[0],c[0])-1),0);x1=min(int(max(a[0],b[0],c[0])+2),S);y0=max(int(min(a[1],b[1],c[1])-1),0);y1=min(int(max(a[1],b[1],c[1])+2),H)
        for y in range(y0,y1):
            for x in range(x0,x1):
                px,py=x+.5,y+.5;u=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/d;v=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/d;w=1-u-v
                if u>=-1e-4 and v>=-1e-4 and w>=-1e-4: I[y,x]=t;W[y,x,0]=w;W[y,x,1]=u;W[y,x,2]=v
    return I,W
def raster(uv,T,S,H=None):
    """uv en 0..1, v vers le haut ; image rangée haut en premier"""
    H=H or S;q=np.stack([uv[:,0]*S,(1-uv[:,1])*H],1).astype(np.float64)
    return _raster(q,T.astype(np.int64),0,S,H)
def porte(I,W,T,A):
    """valeurs de sommets portées sur les texels remplis"""
    A=np.asarray(A,np.float32);m=I>=0;o=np.zeros(I.shape+A.shape[1:],np.float32);w=W[m];t=T[I[m]];o[m]=np.einsum('nk,nk...->n...',w,A[t]);return o
def comble(a,m):
    """étale les valeurs hors des îlots (bord des UV)"""
    from scipy.ndimage import distance_transform_edt as d
    i=d(~m,return_distances=False,return_indices=True);return a[tuple(i)]
def quads(Q,n):
    """arêtes d'une maille de faces (4 indices, le 4e répété pour un triangle)"""
    e=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]);f=np.tile(np.arange(len(Q)),4);k=e[:,0]!=e[:,1];return e[k],f[k]
def catmull(Q,nv):
    """une subdivision de Catmull-Clark : matrice creuse (nouveaux sommets <- anciens) et quadrilatères"""
    import scipy.sparse as sp
    nf=len(Q);e,f=quads(Q,nv);se=np.sort(e,1);u,inv=np.unique(se,axis=0,return_inverse=True);inv=inv.ravel();ne=len(u)
    tri=Q[:,3]==Q[:,2];nc=np.where(tri,3,4);R=np.repeat(np.arange(nf),4);C=Q.ravel();V=np.repeat(1/nc,4);V=np.where(np.tile([0,0,0,1],nf).astype(bool)&np.repeat(tri,4),0,V)
    F=sp.csr_matrix((V,(R,C)),(nf,nv));nfe=np.bincount(inv,minlength=ne);bord=nfe==1
    E0=sp.csr_matrix((np.full(2*ne,.5),(np.repeat(np.arange(ne),2),u.ravel())),(ne,nv));EF=sp.csr_matrix((1/nfe[inv],(inv,f)),(ne,nf))
    E=sp.diags(np.where(bord,1.,.5))@E0+sp.diags(np.where(bord,0.,.5))@(EF@F)
    val=np.bincount(u.ravel(),minlength=nv).astype(float);vf=np.bincount(C[V>0],minlength=nv).astype(float)
    VF=sp.diags(1/np.maximum(vf,1))@sp.csr_matrix((np.ones((V>0).sum()),(C[V>0],R[V>0])),(nv,nf))@F
    VE=sp.diags(1/np.maximum(val,1))@sp.csr_matrix((np.ones(2*ne),(u.ravel(),np.repeat(np.arange(ne),2))),(nv,ne))@E0
    n=np.maximum(val,3);P=sp.diags(1/n)@VF+sp.diags(2/n)@VE+sp.diags((n-3)/n)
    ub=u[bord];vb=np.zeros(nv,bool);vb[ub.ravel()]=True
    B=sp.csr_matrix((np.full(2*len(ub),.125),(ub.ravel(),ub[:,::-1].ravel())),(nv,nv))+sp.diags(np.full(nv,.75));P=sp.diags((~vb).astype(float))@P+sp.diags(vb.astype(float))@B
    M=sp.vstack([P,E,F]).tocsr()
    k=inv.reshape(-1) if False else None
    ide=np.full(4*nf,-1);a=np.concatenate([np.arange(nf)*4+i for i in range(4)]);ok=np.concatenate([Q[:,i]!=Q[:,(i+1)%4] for i in range(4)]);ide[a[ok]]=inv;ide=ide.reshape(nf,4)
    N=[]
    for i in range(4):
        pre=ide[:,(i-1)%4].copy()
        if i==0: pre=np.where(tri,ide[:,2],pre)
        q=np.stack([Q[:,i],nv+ide[:,i],nv+ne+np.arange(nf),nv+pre],1)
        N.append(q[~tri] if i==3 else q)
    return M,np.concatenate(N)
def normales(P,T):
    f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);n=np.zeros_like(P)
    for j in range(3): np.add.at(n,T[:,j],f)
    return nm(n)
def tri(Q):
    a=Q[:,[0,1,2]];b=Q[:,[0,2,3]];return np.concatenate([a,b[Q[:,2]!=Q[:,3]]])
def rendu(P,T,yaw=0,pitch=0,S=600,ech=30,cen=(0,-1,0),C=None,N=None):
    """aperçu d'argile hors ligne, pour choisir une forme (jamais une image livrée)"""
    y,p=np.radians([yaw,pitch]);R=np.array([[np.cos(y),0,-np.sin(y)],[0,1,0],[np.sin(y),0,np.cos(y)]]);Rx=np.array([[1,0,0],[0,np.cos(p),-np.sin(p)],[0,np.sin(p),np.cos(p)]]);q=(P-np.array(cen))@R.T@Rx.T
    N=normales(P,T) if N is None else N;n=N@R.T@Rx.T;zb=_z(np.stack([S/2+q[:,0]*S/ech,S/2-q[:,1]*S/ech,q[:,2]],1),T.astype(np.int64),S);I,W=zb;m=I>=0
    nn=nm(porte(I,W,T,n));l=nm(np.array([.55,.5,.67]));l2=nm(np.array([-.8,.3,.4]));d=np.clip(nn@l,0,1)*.75+np.clip(nn@l2,0,1)*.22+.12;h=np.clip(nn@nm(l+[0,0,1]),0,1)**30*.2
    a=(np.ones(I.shape+(3,))*[.8,.68,.6] if C is None else porte(I,W,T,C))*d[...,None]+h[...,None];return (np.clip(np.where(m[...,None],a,.25),0,1)**(1/2.2)*255).astype(np.uint8)
@nb.njit(cache=True)
def _z(q,T,S):
    I=np.full((S,S),-1,np.int32);W=np.zeros((S,S,3),np.float32);Z=np.full((S,S),-1e9)
    for t in range(len(T)):
        a,b,c=q[T[t,0]],q[T[t,1]],q[T[t,2]];d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if d>=0: continue
        for y in range(max(int(min(a[1],b[1],c[1])),0),min(int(max(a[1],b[1],c[1]))+2,S)):
            for x in range(max(int(min(a[0],b[0],c[0])),0),min(int(max(a[0],b[0],c[0]))+2,S)):
                u=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/d;v=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/d;w=1-u-v
                if u>=0 and v>=0 and w>=0:
                    z=w*a[2]+u*b[2]+v*c[2]
                    if z>Z[y,x]: Z[y,x]=z;I[y,x]=t;W[y,x,0]=w;W[y,x,1]=u;W[y,x,2]=v
    return I,W
