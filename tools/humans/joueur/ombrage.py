"""La forme d'un visage lue dans les ombres de ses photos (T1458) : ressemble.py ombrage <rang>, après ajuste.
Les repères ne disent rien de face sur l'arête du nez, le creux des orbites ni le plan des joues : la clarté de la peau, si. Pour chaque vue, clarté de la peau = teinte d'une zone × lumière inconnue (seize coefficients) filtrée par ce que chaque point voit du ciel ; l'écart à la photo s'ajoute aux repères et à la silhouette dans la même somme de carrés.
Seuls des coefficients de forme en sortent. Teinte et lumière retrouvées servent à l'image de contrôle, puis sont jetées.
Essai à blanc non concluant (LISEZMOI.md) : le résultat va dans fit-<rang>-ombres.npz, que `ecrit` ne lit pas."""
import time,numpy as np,cv2
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree
from outils import _z,normales,nm,porte,sm
from cuit import decor,hemisphere
SIGMA,RAYONS,ORDRE,REBOND,LUM,SURE=.06,192,3,1,(1.6,0,-1),3.
def sh(d):
    """harmoniques sphériques réelles, ordre 3, sans constantes : la lumière est libre"""
    x,y,z=d[...,0],d[...,1],d[...,2];o=[np.ones_like(x),x,y,z,x*y,x*z,y*z,x*x-y*y,3*z*z-1]
    if ORDRE>2: o+=[x*(x*x-3*y*y),y*(3*x*x-y*y),z*(x*x-y*y),x*y*z,x*(5*z*z-1),y*(5*z*z-1),z*(5*z*z-3)]
    return np.stack(o,-1)
def lin(a): a=np.asarray(a,np.float32)/255;return np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
class Peau:
    """sommets de peau lisibles, leurs voisins et leurs zones de teinte, communs à toutes les vues"""
    def __init__(s,G,rang,x,P=None):
        import visages
        s.G=G;B,F,L=G.B,G.F,G.L68;T=F[np.isin(G.M,(0,1))];P=B+np.tensordot(x,G.BAS[:G.nI],1) if P is None else P
        ligne=lambda I:np.concatenate([np.linspace(B[L[a]],B[L[b]],9) for a,b in zip(I[:-1],I[1:])]);loin=lambda I:cKDTree(ligne(I)).query(B)[0]
        w=np.zeros(len(B));w[np.unique(F[G.M==0])]=1;w*=sm(-7.2,-6.2,B[:,1])*sm(7.0,6.4,np.abs(B[:,0]))*sm(1.,2.5,B[:,2]-np.clip(-B[:,1]-1,0,1.5))*(1-sm(-4,-4.6,B[:,1])*sm(-.3,-.6,normales(B,G.TV)[:,1]))
        w*=sm(.5,.8,loin([*range(48,60),48]))*sm(.5,.8,loin([*range(60,68),60]));[w.__imul__(sm(.16,.34,loin(I))) for I in([36,37,38,39,40,41,36],[42,43,44,45,46,47,42])]
        u=np.concatenate(G.NEZ['narine']);w*=sm(.25,.5,cKDTree(B[u]).query(B)[0])
        for q,a,b in(('cheveux',.005,.1),('barbe',.005,.1),('sourcils',.005,.06)):
            if visages.trace(rang,q): w*=1-sm(a,b,visages.dessin(rang,q,P)[0])
        s.I=np.flatnonzero(w>.02);s.w=w[s.I];t=T[np.isin(T,s.I).any(1)];s.V=np.unique(t);r=np.full(len(B),-1);r[s.V]=np.arange(len(s.V));s.t=r[t];s.pos=r[s.I]
        n=len(s.V);s.somme=csr_matrix((np.ones(3*len(t)),(s.t.ravel(),np.tile(np.arange(len(t))[:,None],3).ravel())),(n,len(t)))[s.pos].astype(np.float32)
        s.BV=G.BAS[:,s.V].astype(np.float32)
        # zones de teinte, aux bords fondus : nez, tour des yeux, joues ; le front sert de référence
        b=B[s.I];nez=sm(1.9,1.3,cKDTree(ligne([27,30,33])).query(b)[0]);yeux=sm(1.5,.9,np.minimum(loin([36,37,38,39,40,41,36]),loin([42,43,44,45,46,47,42]))[s.I])*(1-nez);joues=sm(3.2,2.,b[:,1])*(1-nez)*(1-yeux);s.zones=np.stack([nez,yeux,joues],1)
        s.H=hemisphere(RAYONS,2)
    def aire(s,X): e=X[s.V][s.t];return s.somme@(np.linalg.norm(np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]),axis=1)/6)
    def normale(s,X):
        e=X[s.V][s.t];a,b=e[:,1]-e[:,0],e[:,2]-e[:,0];U=s.somme @ np.cross(a,b);l=np.linalg.norm(U,axis=1,keepdims=True);return U/l,l,a,b
    def derivee(s,X):
        """dérivée de chaque normale par rapport à chaque coefficient : (coefficients, sommets, 3)"""
        n,l,a,b=s.normale(X);a,b,n_,l=(v.astype(np.float32) for v in(a,b,n,l));o=np.empty((len(s.BV),len(s.I),3),np.float32)
        for k,D in enumerate(s.BV): e=D[s.t];d=s.somme@(np.cross(e[:,1]-e[:,0],b)+np.cross(a,e[:,2]-e[:,0]))/l;o[k]=d-n_*(d*n_).sum(1,keepdims=True)
        return n,o
    def ciel(s,X,n):
        return ciel(decor((X,s.G.TV)),X[s.I],n,s.H)
def ciel(scene,X,n,H):
    """M (sommets, 16, 3) : la lumière reçue vaut M·n tant que l'horizon ne change pas ; et part de ciel libre"""
    a=np.where(np.abs(n[:,[1]])<.9,[[0,1.,0]],[[1.,0,0]]);t=nm(np.cross(a,n));b=np.cross(n,t);o=(X+n*.03).astype(np.float32);nl=sh(n[:1]).shape[1];M=np.zeros((len(X),nl,3),np.float32);li=np.zeros(len(X))
    for h in H: d=t*h[0]+b*h[1]+n*h[2];v=scene.run(o,d.astype(np.float32),query='DISTANCE')>1e8;li+=v;M+=(v/max(h[2],.12))[:,None,None]*sh(d)[:,:,None]*d[:,None]
    return M/len(H),li/len(H)
def charge(V,G,peau,px):
    """clarté de la photo au niveau voulu (px pour un visage), floutée sur la peau seule"""
    if 'lum' not in V:
        im=np.array(G.photo(V));ca=np.float32(V.get('canal',LUM));V['sature']=(im[...,ca!=0].max(2)>=250);V['lum']=lin(im)@ca;h,w=V['lum'].shape;V['hors']=np.zeros((h,w),np.uint8);[cv2.fillPoly(V['hors'],[np.round(np.array(z)).astype(np.int32)],1) for z in V.get('masque',())]
    f=V['f']/np.exp(V['p'][5]);V['flou']=max(16.*f/px,.6);[V.pop(k,None) for k in('I','rob')]
def lit(V,G,peau,X):
    """masque de peau vu dans la photo, clarté floutée sous ce masque, ses pentes, et points visibles"""
    p,f,c=V['p'],V['f'],V['c'];lum=V['lum'];h,w=lum.shape;q=G.proj(X,p,f,c);S=max(h,w);I,W=_z(q,G.TV.astype(np.int64),S);a=np.zeros(len(X));a[peau.I]=peau.w;m=porte(I,W,G.TV,a)[:h,:w]*(~V['sature'])*(V['hors']==0);s=V['flou'];g=lambda a:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
    d=g(m);L=g(lum*m)/np.maximum(d,1e-3);gx,gy=np.gradient(L,axis=1),np.gradient(L,axis=0);uv=q[peau.I];z=np.full((S,S),-1e9);k=I>=0;z[k]=(W[k]*q[G.TV[I[k]],2]).sum(1)
    x,y=(uv[:,0]-.5).astype(np.float32)[None],(uv[:,1]-.5).astype(np.float32)[None];r=lambda a,mo=cv2.INTER_LINEAR:cv2.remap(a.astype(np.float32),x,y,mo,borderMode=cv2.BORDER_CONSTANT)[0]
    vu=(uv[:,2]>r(z,cv2.INTER_NEAREST)-.25);return r(L),np.stack([r(gx),r(gy)],1),vu*sm(.35,.8,r(d)),uv
def ombre(V,G,peau,x,tout,poids,jac=True):
    """lignes des ombres pour G.ajuste : écart relatif de clarté, lumière et teintes éliminées (projection)"""
    X=tout;L,gr,vu,uv=lit(V,G,peau,X);n,dn=peau.derivee(X) if jac else(peau.normale(X)[0],None);R=G.rot(V['p'][:3]);vers=nm(R.T @ np.array([-V['p'][3],-V['p'][4],np.exp(V['p'][5])])+[0,0,4.]-X[peau.I]);face=(n*vers).sum(1)
    w=peau.w*vu*sm(.15,.5,face);ok=w>.02;M,li=peau.ciel(X,n);w=w*sm(.12,.35,li);ok&=w>.02;med=np.median(L[ok]);L=L/med;gr=gr/med;T=np.einsum('nkj,nj->nk',M,n);nl=T.shape[1]+REBOND;T=np.c_[T,1-li] if REBOND else T
    a=peau.aire(X)*w*np.clip(face,0,1);rob=V.get('rob',np.ones(len(L)));te=V.get('teinte',np.zeros(3))
    for _ in range(6):
        al=1+peau.zones@te;I0=V.get('I',L);W=np.sqrt(a*rob*ok)*np.sqrt(poids*.13)/SIGMA/(.25+np.clip(I0,0,2))
        pr=np.diag(np.r_[np.full(nl,.02),np.full(3,np.sqrt(.13*poids*SURE)/.06)]);y=np.r_[L*W,np.zeros(nl+3)];C2=np.r_[np.c_[T*al[:,None],peau.zones*(I0/al)[:,None]]*W[:,None],pr]
        y[-3:]=-te*np.diag(pr)[nl:];s=np.linalg.lstsq(C2,y,rcond=None)[0];lum=s[:nl];te=np.clip(te+s[nl:],-.25,.25);V['I']=(T@lum)*(1+peau.zones@te);e=(L-V['I'])/(.25+np.clip(V['I'],0,2));rob=1/(1+(e/(2.5*SIGMA))**2)
    V['teinte'],V['rob'],V['lumiere']=te,rob,lum;al=1+peau.zones@te;I0=V['I'];V['L']=L;V['W']=W;V['relatif']=float(np.sqrt((e**2*a*ok).sum()/(a*ok).sum()))
    if not jac: return
    # dérivées : la normale change la lumière reçue, le déplacement change le point de photo lu
    g=np.einsum('k,nkj->nj',lum[:M.shape[1]],M)*al[:,None];Ji=np.einsum('knj,nj->nk',dn,g)
    def dep(D): q=np.einsum('ij,knj->kni',R,D);z=np.exp(V['p'][5])-uvz;return np.stack([V['f']/z*(q[...,0]+X_[:,0]/z*q[...,2]),-V['f']/z*(q[...,1]+X_[:,1]/z*q[...,2])],-1)
    qc=(X[peau.I]-[0,0,4.])@R.T;uvz=qc[:,2];X_=qc[:,:2]+V['p'][3:5];Jl=np.einsum('kni,ni->nk',dep(G.BAS[:,peau.I]),gr)
    uv2=uv[:,:2];Jp=np.stack([((G.proj(X[peau.I],V['p']+1e-4*(np.arange(6)==j),V['f']*(np.exp(1e-4) if j==5 else 1),V['c'])[:,:2]-uv2)/1e-4*gr).sum(1) for j in range(6)],1);Jf=((uv2-V['c'])*gr).sum(1)[:,None]
    D=Ji-Jl;J=np.c_[D[:,:G.nI],-Jp,-Jf,D[:,G.nI:]]*W[:,None];r=np.r_[(L-I0)*W,np.zeros(nl+3)];J=np.r_[J,np.zeros((nl+3,J.shape[1]))]
    Q,_=np.linalg.qr(C2);k=np.r_[ok,np.ones(nl+3,bool)];r=r-Q@(Q.T@r);J=J-Q@(Q.T@J);return r[k],J[k]
def cale(G,VV,rang,x,poids=10.,paliers=((96,5),(192,5),(384,5)),lam=.3):
    """fait descendre la somme repères + silhouette + ombres, du flou au net"""
    for px,tours in paliers:
        peau=Peau(G,rang,x)
        for V in VV: charge(V,G,peau,px)
        x=G.ajuste(VV,tours,lam=lam,x=x,plus=lambda V,x,tout,it:ombre(V,G,peau,x,tout,poids*V.get('ombres',1)))
        print('palier',px,'écart de clarté',*[f"{V['nom']} {V['relatif']*100:.1f} %" for V in VV],'| plus grands coefficients',np.abs(x[:100]).max().round(2),np.abs(x[100:]).max().round(2),flush=True)
    return x
def reprend(G,VV,rang):
    """état laissé par ajuste : pose, champ, expression et cible corrigée de chaque vue"""
    d=np.load(f'fit-{rang}.npz');G.ajuste(VV,0)
    for V in VV: V['p'],V['f'],V['w'],V['cib']=(d[V['nom']+'_'+k].copy() for k in('p','f','w','cib'));V['f']=float(V['f'])
    return d['x']
def montre(G,V,X,lum,S=620):
    """argile sous une lumière retrouvée, dans la pose et le champ de la photo"""
    n=normales(X,G.TV);c,k=G.cadre(V);k*=S/620;I,W=_z(G.proj(X,V['p'],V['f']*k,tuple((np.array(V['c'])-c)*k+S/2)),G.TV.astype(np.int64),S);u=np.unique(G.TV[np.unique(I[I>=0])]);M,li=ciel(decor((X,G.TV)),X[u],n[u],hemisphere(RAYONS,2));e=np.zeros(len(X));e[u]=(np.c_[np.einsum('nkj,nj->nk',M,n[u]),1-li]@lum)
    return (np.where(I>=0,np.clip(porte(I,W,G.TV,e)*.5,0,1)**(1/2.2),.25)*255).astype(np.uint8)
def planche(G,rang,VV,x0,x1):
    """ombrage-<rang>.jpg, interne : photo | argile des repères | argile des ombres, même pose, même lumière retrouvée ; puis les deux profils"""
    from PIL import Image
    L=[]
    for V in VV:
        c,k=G.cadre(V);r=310/k;ph=np.array(G.photo(V).crop(tuple(int(a) for a in(*(c-r),*(c+r)))).resize((620,620)).convert('L'));L.append(np.hstack([ph]+[montre(G,V,G.B+np.tensordot(np.r_[x,V['w']],G.BAS,1),V['lumiere']) for x in(x0,x1)]))
    Image.fromarray(np.vstack(L)).save(f'ombrage-{rang}.jpg',quality=90)
def ombrage(G,rang,S):
    t=time.time()
    VV=G.charge(S);x0=reprend(G,VV,rang);x=cale(G,VV,rang,x0)
    # le détecteur relit l'argile neuve : son biais a changé avec elle
    for _ in range(2):
        print('écart des repères (% de l\'écart des yeux, médiane et 90e)',G.relit(VV,x,'tour'))
        for V in VV: V['cib']=V['q']-.5*((V['q']-V['cib'])+V['ren']-G.proj(G.B0+np.tensordot(np.r_[x,V['w']],G.BK,1),V['p'],V['f'],V['c'])[:,:2])
        x=cale(G,VV,rang,x,paliers=((384,4),))
    print('écart des repères',G.relit(VV,x,'tour'));np.savez(f'fit-{rang}-ombres.npz',x=x,**{V['nom']+'_'+k:V[k] for V in VV for k in('p','f','w','cib')});planche(G,rang,VV,x0,x);print('ombrage',rang,round(time.time()-t),'s')
