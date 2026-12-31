"""La peau d'une tête du paquet, relue des fichiers livrés, et la topologie sculptée couchée dessus (T1231).
Chaque passant garde son visage : la surface vient de sa géométrie, la couleur de son atlas ; seule la maille change (celle du héros, plus fine, dont les expressions,
les paupières et les yeux sont déjà faits). Repère du visage : centimètres, milieu des yeux à l'origine, x vers sa gauche, z devant."""
import os,sys,glob,base64,numpy as np,scipy.sparse as sp,scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
from PIL import Image
ICI=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.join(ICI,'../../tex'),os.path.join(ICI,'..')]
import foule,pack,astc_encoder as astc
TEX=os.path.join(ICI,'../../../client/public/tex')
# milieu des globes (x, y), au repos
OEIL={'h1':(.0944,1.6861),'f1':(.0259,1.6126),'h2':(.0949,1.6856),'h3':(.0956,1.6863),'f2':(.0258,1.6126),'h4':(.0957,1.6861),'h5':(.0960,1.6861),'f3':(.0249,1.6113)}
# repères lus sur l'atlas de tête (512 px, hommes puis femmes : deux dépliages) : rang parmi les 68 repères usuels -> place ; l'autre moitié en miroir
REP={'h':{36:(208,146.5),37:(215,140.3),38:(226,139.7),39:(237,146.5),40:(226,150.2),41:(215,150.8),27:(256,142),28:(256,152),29:(256,161),31:(246,184.5),32:(251,184.7),33:(256,187),48:(231.5,208),60:(233,207.8),61:(246,206.6),62:(256,206.6),67:(246,207.4),66:(256,207.4)},
     'f':{36:(208,147),37:(215,140.4),38:(228,140),39:(236.5,147),40:(227,149.6),41:(216,150.8),27:(256,142),28:(256,152),29:(256,161),31:(246,185),32:(251,185.4),33:(256,187),48:(231,208),60:(233,208),61:(246,206.9),62:(256,206.9),67:(246,207.7),66:(256,207.7)}}
MIR={36:45,37:44,38:43,39:42,40:47,41:46,31:35,32:34,48:54,60:64,61:63,67:65}
nm=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def carte(m,k):
    """carte livrée (c, n, r) d'un corps, décodée : (h, l, 4) en 0-255"""
    b=base64.b64decode(open(glob.glob(f'{TEX}/p?-{m}-{k}.ktx2.txt')[0]).read());l,h=(int.from_bytes(b[i:i+4],'little') for i in(20,24));o,n=(int.from_bytes(b[i:i+8],'little') for i in(80,88))
    return pack.decode(astc.ASTCContext(astc.ASTCConfig(astc.ASTCProfile.LDR,8,8,1,60.)),b[o:o+n],l,h).reshape(h,l,4).astype(float)
def geometrie(m): f=glob.glob(f'{TEX}/p?-{m}-geo.txt');assert len(f)==1,f;return f[0]
def pt_tri(p,a,b,c):
    """point le plus proche de chaque triangle : place, poids des trois coins, distance"""
    d=lambda x,y:(x*y).sum(-1);e=lambda x:np.where(np.abs(x)<1e-18,1e-18,x);ab,ac=b-a,c-a;d1,d2=d(ab,p-a),d(ac,p-a);d3,d4=d(ab,p-b),d(ac,p-b);d5,d6=d(ab,p-c),d(ac,p-c);va,vb,vc=d3*d6-d5*d4,d5*d2-d1*d6,d1*d4-d3*d2;s=e(va+vb+vc);z=np.zeros_like(va);u=z+1;W=np.stack([1-vb/s-vc/s,vb/s,vc/s],-1)
    for m,x in(((va<=0)&(d4-d3>=0)&(d5-d6>=0),lambda:(z,1-(t:=np.clip((d4-d3)/e(d4-d3+d5-d6),0,1)),t)),((vb<=0)&(d2>=0)&(d6<=0),lambda:(1-(t:=np.clip(d2/e(d2-d6),0,1)),z,t)),((vc<=0)&(d1>=0)&(d3<=0),lambda:(1-(t:=np.clip(d1/e(d1-d3),0,1)),t,z)),
        ((d6>=0)&(d5<=d6),lambda:(z,z,u)),((d3>=0)&(d4<=d3),lambda:(z,u,z)),((d1<=0)&(d2<=0),lambda:(u,z,z))): W[m]=np.stack(x(),-1)[m]
    q=a*W[...,:1]+b*W[...,1:2]+c*W[...,2:];return q,W,np.linalg.norm(p-q,axis=-1)
class Surface:
    """Le point le plus proche d'une maille."""
    def __init__(s,p,T,n=6):
        s.p,s.T=p,T;b=np.array([(i,j,n-i-j) for i in range(n+1) for j in range(n+1-i)])/n;s.k=cKDTree(np.einsum('kj,tjx->tkx',b,p[T]).reshape(-1,3));s.nb=len(b);s.N=nm(np.cross(p[T[:,1]]-p[T[:,0]],p[T[:,2]]-p[T[:,0]]))
    def pres(s,x,k=10):
        f=s.k.query(x,k=k)[1]//s.nb;t=s.T[f];q,W,d=pt_tri(np.repeat(x[:,None],k,1),s.p[t[...,0]],s.p[t[...,1]],s.p[t[...,2]]);j=d.argmin(1);r=np.arange(len(x));return q[r,j],d[r,j],f[r,j],W[r,j]
class Tete:
    """La tête d'origine d'un corps : peau (`T`), triangles où les cheveux dominent (`poil`), sommets à garder quand la peau se retire (`garde`), couleurs."""
    def __init__(s,m):
        s.m=m;_,pos,uv,_,_,L=foule.geo(geometrie(m));zone=(uv[:,1]>2/3)&(uv[:,0]<=.5);s.px=uv*[1024,1536]-[0,1024];s.p=np.stack([-pos[:,2]*100,(pos[:,1]-OEIL[m][1])*100,(pos[:,0]-OEIL[m][0])*100],1).astype(float)
        c=carte(m,'c')[1024:,:512,:3];r=carte(m,'r')[...,0];r=np.asarray(Image.fromarray(r.astype(np.float32)).resize((1024,1536),Image.BILINEAR));s.C=np.dstack([c,r[1024:,:512]])
        T=np.concatenate([t for c,t in L if not c]).astype(int);T=T[zone[T].all(1)];c=s.px[T].mean(1);s.oeuf=T[(c[:,1]>440)&(c[:,0]>100)&(c[:,0]<170)&(np.abs(s.p[T].mean(1)[:,1])<2.5)];s.T=T[~(c[:,1]>425)&~((c[:,0]<175)&(c[:,1]>300)&((s.p[T].mean(1)[:,1]>-8.5)))]
        s.poil=s.chevelu(s.T);s.fond=np.zeros(len(s.T),bool)
        # l'orbite : une étoile de triangles ferme l'œil derrière le globe, ce n'est pas de la peau
        for cx in(219,293): s.fond|=(np.hypot(s.px[s.T][...,0]-cx,s.px[s.T][...,1]-145.7)<1.6).any(1)
        # les anneaux d'oreilles de f3 : deux pièces à part, à garder telles quelles
        anneau=lambda t:(m=='f3')&(np.abs(s.px[t][...,0]-230)<21).all(1)&(np.abs(s.px[t][...,1]-402)<12).all(1);s.fond|=anneau(s.T);s.anneaux=np.zeros(len(pos),bool)
        # les cheveux, à tous les niveaux : les cartes découpées, et tout triangle hors de la peau du visage dont les cheveux dominent
        s.garde=np.zeros(len(pos),bool);so=np.unique(s.p.round(3),axis=0,return_inverse=True)[1].ravel()
        def lisiere(t,g):
            """h4, dont les pattes s'arrêtaient net, h3 et f2, dont le jour perçait au bord du front : une rangée de triangles de plus au bord des cheveux (deux coins communs), nuque exclue ; chez les autres, elle se verrait en dents sombres sur le front"""
            if m not in ('h3','f2','h4'): return g
            b=np.zeros(so.max()+1,bool);b[so[t[g]]]=True;return g|((b[so[t]].sum(1)>1)&(s.px[t].mean(1)[:,1]<262))
        for n in range(3):
            for coupe,t in foule.geo(geometrie(m),n)[-1]:
                t=t.astype(int)
                if not coupe: t=t[zone[t].all(1)];c=s.px[t].mean(1);t=t[lisiere(t,anneau(t)|((c[:,0]>256)&(c[:,1]>300)&s.chevelu(t,False))|(~(c[:,1]>425)&~((c[:,0]<175)&(c[:,1]>300))&s.chevelu(t)))]
                s.garde[t]=True;s.anneaux[t[anneau(t)]]=True
    def lire(s,px): x=np.clip(px,0,510.99);i=x.astype(int);f=x-i;g=lambda a,b:s.C[i[:,1]+b,i[:,0]+a];return (g(0,0)*(1-f[:,:1])+g(1,0)*f[:,:1])*(1-f[:,1:])+(g(0,1)*(1-f[:,:1])+g(1,1)*f[:,:1])*f[:,1:]
    def chevelu(s,T,cou=True):
        """triangles hors du visage (et du cou, dont les mèches qui tombent partagent la place) dont la carte dit surtout « cheveux »"""
        b=np.array([(i,j,4-i-j) for i in range(5) for j in range(5-i)])/4;q=np.einsum('kj,tjx->tkx',b,s.px[T]);c=q.mean(1);visage=(np.hypot((c[:,0]-256)/108,(c[:,1]-190)/85)<1)|(cou&(c[:,1]>262)&(np.abs(c[:,0]-256)<170))
        return ((s.lire(q.reshape(-1,2))[:,3].reshape(q.shape[:2])>127).mean(1)>.6)&~visage
    def lieu(s,u):
        """le point de la peau à la place u (px) de l'atlas"""
        P=s.px[s.T];a,b,c=P[:,0],P[:,1],P[:,2];cr=lambda x,y:x[...,0]*y[...,1]-x[...,1]*y[...,0];d=cr(b-a,c-a);d=np.where(np.abs(d)<1e-9,1e-9,d);o=[]
        for x in np.atleast_2d(u): w1=cr(x-a,c-a)/d;w2=cr(b-a,x-a)/d;w=np.stack([1-w1-w2,w1,w2],1);k=np.argmax(w.min(1));assert w[k].min()>-.05,(s.m,x);o.append(w[k]@s.p[s.T[k]])
        return np.array(o)
    def yeux(s):
        """centre et rayon des deux globes d'origine : la sphère qui passe par leur devant"""
        o=[];t=np.unique(s.oeuf)
        for g in(1,-1): q=s.p[t];q=q[q[:,0]*g>0];q=q[np.hypot(*(q-q.mean(0))[:,:2].T)>.45];x=np.linalg.lstsq(np.c_[2*q,np.ones(len(q))],(q**2).sum(1),rcond=None)[0];o.append([*x[:3],np.sqrt(x[3]+(x[:3]**2).sum())])
        return np.array(o)
    def reperes(s):
        r=dict(REP[s.m[0]]);r.update({MIR[k]:(512-x,y) for k,(x,y) in list(r.items()) if k in MIR});k=list(r);P=s.lieu([r[i] for i in k])
        # le rouge des lèvres, la pointe du nez et le menton : cherchés sur l'axe
        col=s.C[:,254:258,:3].mean(1);g=np.diff(np.convolve(col[:,0]/(col[:,1]+1),[.25,.5,.25],'same'));axe=lambda a,b:s.lieu([(256,y) for y in np.arange(a,b,.5)]);n,m=axe(165,181),axe(222,262)
        return np.array(k+[51,57,30,8]),np.r_[P,s.lieu([(256,195.5+np.argmax(g[195:206])),(256,210.5+np.argmin(g[210:222]))]),n[[n[:,2].argmax()]],m[[(m[:,1]-.6*m[:,2]).argmin()]]]
def dehors(p,T,so):
    """Sommets vus de l'extérieur : ni la poche de la bouche, ni les narines, ni le fond des orbites."""
    n=230;e=30.;vu=np.zeros(len(T),int);b=1-2*(np.arange(60)+.5)/60;ph=np.arange(60)*2.39996;w=np.random.default_rng(1).dirichlet([1,1,1],60)
    for a,y in zip(ph,b):
        if y<-.75: continue
        c=np.sqrt(1-y*y);z=np.array([c*np.cos(a),y,c*np.sin(a)]);xx=nm(np.cross([0,1,.01],z));q=np.stack([(p @ xx/e+.5)*n,(p @ np.cross(z,xx)/e+.62)*n,p @ z],1)[T];u,v=q[:,1]-q[:,0],q[:,2]-q[:,0];cr=u[:,0]*v[:,1]-u[:,1]*v[:,0];zb=np.full(n*n,-1e9);k=lambda x:(np.clip(x[:,1].astype(int),0,n-1)*n+np.clip(x[:,0].astype(int),0,n-1),x[:,2])
        for i in w: c_,z_=k(np.einsum('j,tjx->tx',i,q));np.maximum.at(zb,c_,z_)
        for i in w[:4]: c_,z_=k(np.einsum('j,tjx->tx',i,q));vu+=(cr>0)&(z_>zb[c_]-.06)
    d=np.zeros(len(p),bool);d[T[vu>=12]]=True;g=np.zeros(so.max()+1,bool);np.logical_or.at(g,so,d);return g
def coucher(tete,P,t,DH,rang,ecart):
    """Couche la maille soudée `P`, `t` sur la peau de `tete`. `DH` : sommets du dehors ; `rang`, `ecart` : les 68 repères (sommet, et ce qui l'en sépare). Similitude sur les repères, puis déplacement lisse vers la surface la plus proche, de moins en moins raide.
    Là où les cheveux dominent, la maille passe dessous. Rend les sommets et (échelle, rotation, décalage)."""
    k,cib=tete.reperes();a=P[rang[k]]-ecart[k];ca,cb=a.mean(0),cib.mean(0);U,s,V=np.linalg.svd((a-ca).T@(cib-cb));D=np.diag([1,1,np.sign(np.linalg.det(U@V))]);R=(U@D@V).T;ech=(s*np.diag(D)).sum()/((a-ca)**2).sum();tr=cb-ech*R@ca;x0=ech*P@R.T+tr;cib=cib+ech*ecart[k]@R.T;rg=rang[k];n=len(P)
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);e=np.unique(np.sort(e,1),axis=0);e=e[e[:,0]!=e[:,1]];A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n));A=(A+A.T).tocsr();M=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A;L=M-sp.eye(n);K=(L.T@L).tocsc();x=x0.copy()
    S=Surface(tete.p,tete.T[~tete.fond]);poil=tete.poil[~tete.fond];raide=(3000,800,200,60,20,8,4)
    for it,a in enumerate(raide):
        for _ in range(3):
            f=np.cross(x[t[:,1]]-x[t[:,0]],x[t[:,2]]-x[t[:,0]]);nx=np.zeros_like(x);[np.add.at(nx,t[:,j],f) for j in range(3)];c,d,f,_w=S.pres(x)
            w=((nm(nx)*S.N[f]).sum(1)>.45)&(d<np.interp(it,[0,len(raide)-1],[2.5,.6]))&~poil[f]&DH;w=w*sm(-13.5,-11,x[:,1]);r=np.zeros(n);np.add.at(r,rg,30. if it<5 else 8.);B=w[:,None]*(c-x0);np.add.at(B,rg,(30. if it<5 else 8.)*(cib-x0[rg]));x=x0+sl.splu((K*a+sp.diags(w+r)).tocsc()).solve(B)
    reste=float(d[w>0].mean())
    # sous les cheveux : 2 mm plus bas que la surface d'origine, en pente douce depuis la lisière
    q,d,f,_w=S.pres(x);h=((x-q)*S.N[f]).sum(1);creux=np.where(poil[f]&DH&(d<3),np.maximum(h+.2,0),0);l=creux.copy()
    for _ in range(12): l=np.maximum(M@l,creux)*DH
    x=x-S.N[f]*np.where(d<3,l,0)[:,None]
    # les poches restent sous la peau, de plus en plus loin de leur bord
    an=np.where(DH,0,9)
    for i in range(8): an=np.minimum(an,np.where(A@(an<=i)>0,i+1,9))
    F=DH[t].all(1);S=Surface(x,t[F])
    for _ in range(3): i=np.where(an>1)[0];q,d,f,_w=S.pres(x[i]);h=((x[i]-q)*S.N[f]).sum(1);v=np.minimum(an[i]*.03,.2);b=(h>-v)&(d<.6);x[i[b]]-=S.N[f[b]]*(h[b]+v[b])[:,None]
    print(tete.m,'échelle',round(ech,3),'écart à la peau d’origine (cm)',round(reste,4));return x,(ech,R,tr),an
