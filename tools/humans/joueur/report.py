"""Porte les peaux MakeHuman (CC0) dans la carte de la tête : la tête est couchée sur celle de l'homme MakeHuman, puis chaque texel lit la peau au point le plus proche.
Usage : MPFB_DATA=… python report.py <nom> <peau.png> …  ->  <nom>-peaux.npz (visage 2048, crâne 1024, en linéaire)"""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
import corps,scipy.sparse as sp,scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
from PIL import Image
# repères lus sur une vue de face de l'homme MakeHuman (px, 22 cm pour 1000, axe à x = 500, y = 320 à -2 cm) : rang des 68 -> place
REP={36:(303,240),37:(335,225),38:(375,226),39:(413,247),40:(375,256),41:(335,253),45:(697,240),44:(665,225),43:(625,226),42:(587,247),47:(625,256),46:(665,253),27:(500,222),28:(500,285),29:(500,345),30:(500,398),31:(437,432),33:(500,441),35:(563,432),48:(394,557),54:(606,557),51:(500,524),57:(500,598),62:(500,549),66:(500,550)}
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def coucher(P,Q,L,cib,S,SN):
    """similitude sur les repères, puis déplacement lisse vers la surface"""
    k=list(cib);a=P[[L[i] for i in k]];b=np.array([cib[i] for i in k]);ca,cb=a.mean(0),b.mean(0);U,s,Vt=np.linalg.svd((a-ca).T@(b-cb));D=np.diag([1,1,np.sign(np.linalg.det(U@Vt))]);R=(U@D@Vt).T;e=(s*np.diag(D)).sum()/((a-ca)**2).sum();x0=e*(P-ca)@R.T+cb
    n=len(P);E=np.unique(np.sort(quads(Q,n)[0],1),axis=0);A=sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(n,n));A=(A+A.T).tocsr();M=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A;La=M-sp.eye(n);K=(La.T@La).tocsc();x=x0.copy();T=tri(Q);kd=cKDTree(S);r=np.zeros(n);rg=[L[i] for i in k]
    for it,a_ in enumerate((3000,800,200,60,20,8,4)):
        for _ in range(3):
            nx=normales(x,T);d,f=kd.query(x,k=12,workers=-1);ok=(nx[:,None]*SN[f]).sum(-1)>.4;d=np.where(ok,d,9);j=d.argmin(1);ar=np.arange(n);c=S[f[ar,j]];w=(d[ar,j]<np.interp(it,[0,6],[2.5,.8]))*sm(-14,-11,x[:,1]);r[:]=0;r[rg]=30 if it<5 else 10
            B=w[:,None]*(c-x0);B[rg]+=r[rg,None]*(b-x0[rg]);x=x0+sl.splu((K*a_+sp.diags(w+r)+sp.eye(n)*1e-6).tocsc()).solve(B)
    print('écart moyen (cm)',d[ar,j][w>.5].mean().round(3));return x
if __name__=='__main__':
    nom=sys.argv[1];F=np.load(f'{nom}-forme.npz');t=np.load('topo.npz');P=F['brut'];Lr=F['rang']
    import forme;Q,_,_,_=forme.maille()
    X,QM,QTM,VT,J=corps.charge();T=tri(QM);TT=tri(QTM);k=X[T].mean(1)[:,1]>-18;T,TT=T[k],TT[k]
    # semis serré de la surface MakeHuman avec sa place de carte
    r=np.random.default_rng(1);ar=np.linalg.norm(np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]),axis=1);fi=r.choice(len(T),5_000_000,p=ar/ar.sum());b=r.dirichlet([1,1,1],len(fi)).astype(np.float32);S=np.einsum('nk,nkj->nj',b,X[T[fi]]).astype(np.float32);U=np.einsum('nk,nkj->nj',b,VT[TT[fi]]).astype(np.float32);N=normales(X,T);SN=np.einsum('nk,nkj->nj',b,N[T[fi]]).astype(np.float32)
    # les repères, relevés de face : le point le plus en avant
    av=SN[:,2]>.15;k2=cKDTree(S[av][:,:2]);cib={}
    for i,(x,y) in REP.items(): d,j=k2.query([(x-500)*.022,(320-y)*.022-2],k=60);q=S[av][j];cib[i]=q[q[:,2].argmax()].astype(float)
    sous=r.choice(len(S),400000,False);x=coucher(P,Q,Lr,cib,S[sous],SN[sous])
    S2,_=catmull(Q,len(P));x2=S2@x;T2=tri(F['Q']);TV=tri(F['QT']);M=np.concatenate([F['M'],F['M'][F['Q'][:,2]!=F['Q'][:,3]]]);nx=normales(x2,T2);kd=cKDTree(S);out={}
    for m,taille in((0,2048),(1,1024)):
        I,w=raster(F['V'],TV[M==m],taille);p=porte(I,w,T2[M==m],x2);q=porte(I,w,T2[M==m],nx);v=I>=0
        d,f=kd.query(p[v],k=6,workers=-1);ok=(q[v][:,None]*SN[f]).sum(-1)>-.1;g=np.where(ok,1/(d**2+1e-5),1e-9);g/=g.sum(1,keepdims=True)
        for n_,chem in enumerate(sys.argv[2:]):
            im=lin(np.asarray(Image.open(chem).convert('RGB'))/255.).astype(np.float32);px=np.clip(U[f]*[2048,-2048]+[0,2048]-.5,0,2046.99);i0=px.astype(int);fr=(px-i0)[...,None] if 0 else px-i0
            g_=lambda a,b_:im[i0[...,1]+b_,i0[...,0]+a];c=(g_(0,0)*(1-fr[...,:1])+g_(1,0)*fr[...,:1])*(1-fr[...,1:])+(g_(0,1)*(1-fr[...,:1])+g_(1,1)*fr[...,:1])*fr[...,1:]
            o=np.zeros((taille,taille,3),np.float32);o[v]=(c*g[...,None]).sum(1);out[f'p{n_}m{m}']=comble(o,v)
    np.savez(f'{nom}-peaux.npz',**out)
    s=lambda a:(np.clip(a,0,1)**(1/2.2)*255).astype(np.uint8)
    Image.fromarray(np.hstack([s(out[f'p{i}m0'][::2,::2]) for i in range(len(sys.argv)-2)])).save(f'out/{nom}-peaux.jpg',quality=90)
