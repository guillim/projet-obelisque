"""Cartes de peau (couleur, normales, occlusion et rugosité et barbe), maillage et expressions, dans le dossier courant (page/*.png, cuit.npz, maille.json, ex.npy)."""
import os
os.makedirs('page',exist_ok=True)
# cartes de peau (2048) + maillage + mèches
from ident import *
import trimesh,json,base64,io,sys
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT
from PIL import Image,ImageDraw
rng=np.random.default_rng(7)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
# --- bruit de valeur 3D
def bruit(p,seed):
    r=np.random.default_rng(seed).random((64,64,64),dtype=np.float32);i=np.floor(p).astype(np.int32);f=(p-i).astype(np.float32);f=f*f*(3-2*f);o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                o=o+r[(i[:,0]+a)&63,(i[:,1]+b)&63,(i[:,2]+c)&63]*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return o
def fbm(p,fr,n,seed): return sum(bruit(p*fr*2.03**k+k*7.3,seed+k)*.5**k for k in range(n))/sum(.5**k for k in range(n))
# --- rasterisation UV
def raster(m,S,du):
    f=M==m;fi=F[f];uv=(VT[FT[f]]-[du,0])*[1,-1]+[0,1];q=uv*S-.5;I=np.full((S,S),-1,np.int32);B=np.zeros((S,S,3),np.float32)
    for k,(a,b,c) in enumerate(q):
        x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,S-1);y1=min(y1,S-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        l=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;n=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;o=1-l-n;k_=(l>=-1e-3)&(n>=-1e-3)&(o>=-1e-3)
        I[Y[k_],X[k_]]=k;B[Y[k_],X[k_]]=np.stack([l,n,o],-1)[k_]
    return I,B,fi
def comble(img,I):
    _,(a,b)=EDT(I<0,return_indices=True);return img[a,b]
# --- normales et occlusion par sommet
FS=F[M<2]
def nrm(P):
    n=np.zeros_like(P);t=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3): np.add.at(n,F[:,k],t)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
N=nrm(P)
def occl(pts,n,mesh,dist=9,nb=96):
    u=rng.normal(size=(nb,3));u/=np.linalg.norm(u,axis=1,keepdims=True);o=np.zeros(len(pts))
    for d in u:
        v=n+d*.98;v/=np.linalg.norm(v,axis=1,keepdims=True);h=mesh.ray.intersects_first(pts+n*.03,v);loc=h>=0
        o+=loc
    return 1-o/nb
tete=trimesh.Trimesh(P,FS,process=False);A=occl(P,N,tete).astype(np.float32)
# ---------- visage
S=int(sys.argv[1]) if len(sys.argv)>1 else 2048
def masque(poly,flou):
    im=Image.new('L',(1024,1024));d=ImageDraw.Draw(im)
    for q in poly: d.polygon([(x*10.24,y*10.24) for x,y in q],fill=255)
    a=G(np.asarray(im,np.float32)/255,flou*10.24);return np.asarray(Image.fromarray(a).resize((S,S),Image.BICUBIC))
mir=lambda q:[q,[(100-x,y) for x,y in q]]
I,B,fi=raster(0,S,0);ok=I>=0
aire=lambda V:comble(np.einsum('ijk,ijkc->ijc',B,V[fi[np.maximum(I,0)]]),I)
X=aire(P);ao=aire(A[:,None])[...,0]
yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S*100;ax=np.abs(xx-50)
Q=X.reshape(-1,3).astype(np.float32);im=lambda a:a.reshape(S,S)
tache=lambda x,y,rx,ry:np.exp(-(((ax-(x-50))/rx)**2+((yy-y)/ry)**2))
levh=[(39.3,57.2),(41.5,54.6),(44.5,52.6),(47.8,51.3),(50,51.9),(52.2,51.3),(55.5,52.6),(58.5,54.6),(60.7,57.2),(58,62),(42,62)]
levb=[(39.6,57),(42,60),(45.5,61.9),(50,62.7),(54.5,61.9),(58,60),(60.4,57),(58,55),(42,55)]
n1=im(fbm(Q,.9,4,1));n2=im(fbm(Q,4.5,3,21));n3=im(fbm(Q,16,3,41));n4=im(fbm(Q,60,2,61))
ond=(n2-.5)*.8
lev=masque([levh,levb],.35)
b1=[(89,44),(85.5,46),(84,51),(79,54.5),(72,55.5),(66,54.0),(62.5,50.5),(60,46.8),(56,46.0),(52.5,46.8),(50,47.4),(50,50.6),(55,51.6),(59.8,55.4),(60.6,58.5),(58.4,61.5),(54.5,65),(50,65.5),(50,83),(60,83.5),(70,82),(80,79),(88,71),(90.5,60)]
barbe=np.maximum(masque(mir(b1),.75),0)
vide=masque(mir([(52.4,62.2),(58,62.2),(57.5,66.5),(54.5,66.3),(52.8,64.6)]),.5)
# le haut de la barbe, sur la joue, se clairsème sans ligne : bord large, mangé par le bruit ; la bouche garde le sien
large=np.maximum(masque(mir(b1),2.6),0);clair=sm(.16,1.02,large+(n1-.5)*.55+(n2-.5)*.45)**1.4;cote=sm(9.5,14,ax);barbe=barbe*(1-cote)+clair*cote
barbe*=1-.8*vide;barbe=np.clip(barbe,0,1)*(1-lev)
sourc=masque(mir([(56.0,25.4),(56.2,22.0),(62,20.9),(68,20.3),(73,21.3),(77,24.2),(72.5,23.3),(67.5,22.9),(62,23.7)]),.35)
chevP=[(0,0),(100,0),(100,30),(92,31),(88,46),(84.3,45),(84,34),(82.6,26),(80,19),(80.5,12),(77,8.6),(69,6.2),(60,5.6),(50,6.2),(40,5.6),(31,6.2),(23,8.6),(19.5,12),(20,19),(17.4,26),(16,34),(15.7,45),(12,46),(8,31),(0,30)]
chev=masque([chevP],.7)
# teinte (linéaire)
lin=lambda *c:np.array([((v/255+.055)/1.055)**2.4 for v in c],np.float32)
base=lin(206,152,126);C=np.ones((S,S,3),np.float32)*base
def teinte(m,mul):
    global C;C=C*(1+m[...,None]*(np.array(mul,np.float32)-1))
rouge=(1.02,.70,.66)
sang=1.15*tache(50,39.5,5.5,4)+.75*tache(57.5,42.5,3,3)+.55*tache(50,33,4,6)+.72*tache(68.5,39,9,6.5)+.35*tache(50,71,9,5)+.9*tache(97,42,6,16)+.35*tache(60,28.6,3,3)+.25*tache(50,18,9,4)
sang*=.55+.9*sm(.3,.72,n1);teinte(np.clip(sang,0,1.3),rouge)
teinte(tache(50,10,28,7),(1.03,.99,.90))
teinte(np.clip(tache(65,31.2,7.5,2.0)*1.0+tache(59,28.5,2.2,2.2)*.8,0,1),(.80,.70,.74))      # cernes
teinte(np.clip(tache(65,25,8,1.6),0,1),(.92,.78,.76))         # paupière
teinte((n1-.5)*1.1,(.86,.74,.70));teinte((n2-.5)*1.2,(.90,.72,.70));teinte(sm(.52,.74,n3)*.55,(.93,.78,.76));teinte((n4-.5)*.8,(.90,.86,.85))
# couperose fine
fil=np.exp(-((n3-.5)/.018)**2)*np.clip(tache(68,40,7,5)+tache(56.5,41,3,3),0,1)*sm(.45,.65,n2);teinte(fil*.35,(1.0,.66,.66))
# --- pores : points semés sur la surface
Px=np.linalg.norm(np.gradient(X,axis=1),axis=-1);Py=np.linalg.norm(np.gradient(X,axis=0),axis=-1);ar=(Px*Py*ok).ravel();ar=np.minimum(ar,np.quantile(ar,.999))
s=rng.choice(S*S,size=210000,p=ar/ar.sum());pt=Q[s]+rng.normal(size=(len(s),3))*.004;tr=cKDTree(pt)
pr=tr.query_pairs(.055,output_type='ndarray');mort=np.zeros(len(pt),bool);np.logical_or.at(mort,pr.max(1),True);pt=pt[~mort];s=s[~mort]
d,j=cKDTree(pt).query(Q,k=2,workers=-1);d1=im(d[:,0]);d2=im(d[:,1]);j=im(j[:,0])
zone=np.clip(tache(50,40,8,6)*1.5+tache(62,38,9,9)*1.25+.75*tache(50,14,26,9)+.6*tache(50,69,10,6)+.35*tache(75,42,12,14),0,1.35)*(1-lev)*(1-.85*tache(65,29,9,3.5))
taille=rng.random(len(pt)).astype(np.float32)[j]
rp=.016+.018*taille;pore=np.exp(-(d1/rp)**2)*(taille>.35)*zone
sil=np.exp(-((d2-d1)/.016)**2)
H=-.0052*pore-.00115*sil*(1-lev)*(.4+.8*np.clip(zone,0,1))+.0016*(n4-.5)+.007*(n3-.5)*.55
teinte(pore*.75,(.78,.62,.58));teinte(sil*.16,(.92,.86,.84))
# rides
ride=lambda e,l:-np.exp(-(e/l)**2)
xw=X[...,0];yw=X[...,1]
f=0
for y0,a in ((9.2,.55),(12.3,1.),(15.2,.9)): f=f+a*ride(yy-y0-.45*np.cos(ax*.16)-1.4*(im(bruit(Q*np.array([.55,.05,.05],np.float32)+y0,5))-.5)-.3*ond,.20)
f*=(1-sm(15,27,ax))*(.35+.9*sm(.35,.6,n1));H+=.0085*f
gl=ride(ax-3.1-.12*(yy-21),.28)*sm(17,20,yy)*(1-sm(22.5,25,yy));H+=.013*gl
xa=xx.copy();an=np.arctan2(yy-28,ax-23.5);rr=np.hypot(yy-28,ax-23.5)
po=sum(ride(an-t-.05*np.sin(rr*1.3),.05)*a for t,a in ((-.42,.8),(-.08,1),(.25,.9),(.55,.6)))*sm(3,4.2,rr)*(1-sm(6,10,rr))*(ax>24);H+=.0065*po
so=sum(ride(yy-30.6-.9*k-.02*(ax-15)**2*(1+.2*k)-.25*ond,.17)*a for k,a in ((0,1),(1.15,.7)))*sm(5,9,ax)*(1-sm(19,24,ax));H+=.0055*so
R_=np.clip(-(f+gl+po*.7+so*.8),0,1);teinte(R_*.35,(.80,.62,.58))
# lèvres : plis verticaux
pl=im(bruit(np.stack([xw*13+.6*np.sin(yw*5),yw*1.7,xw*0],-1).reshape(-1,3).astype(np.float32),90))*.6+im(bruit(np.stack([xw*31,yw*3,xw*0],-1).reshape(-1,3).astype(np.float32),91))*.4
H+=lev*(.012*(sm(.25,.6,pl)-.5)+.004*n4)
bord=np.clip(G(lev,S*.004)-lev,0,1);H+=.012*G(lev*(1-lev)*4,S*.0012)*.35
Cl=base*np.array([.90,.44,.47],np.float32)*(0.82+.36*n2[...,None])*(1-.22*sm(.55,.2,pl)[...,None]);mb=(lev*.86)[...,None];C=C*(1-mb)+Cl*mb
teinte(lev*np.exp(-((yy-57)/1.3)**2),(.62,.46,.46))
teinte(np.exp(-(((ax-10.6)/1.3)**2+((yy-57.2)/.9)**2)),(.72,.58,.56))
# taches de rousseur et grains de beauté
def pose(n,ctr,sig,ray,col,force):
    k=0
    for _ in range(n):
        a,b=ctr[rng.integers(len(ctr))];x=a+rng.normal()*sig[0];y=b+rng.normal()*sig[1];r=rng.uniform(*ray)
        i=int(np.clip(y/100*S,2,S-3));l=int(np.clip(x/100*S,2,S-3));c=X[i,l];z=int(r*4/max(Px[i,l],.004))+3;sl=np.s_[max(0,i-z):i+z,max(0,l-z):l+z]
        dd=np.linalg.norm(X[sl]-c,axis=-1)*(1+.5*(n3[sl]-.5));m=(1-sm(r*.55,r*1.25,dd))*force*rng.uniform(.4,1);C[sl]*=1+m[...,None]*(np.array(col,np.float32)-1)
        if force>.8: H[sl]+=.012*(1-sm(0,r*1.2,dd))
pose(420,[(50,33),(67,36),(33,36),(70,33),(30,33),(50,14)],(9,4.5),(.025,.07),(.72,.56,.46),.62)
pose(60,[(50,10),(80,40),(20,40)],(20,9),(.04,.09),(.72,.58,.50),.5)
for c,r in (((71.5,43.5),.085),((36.5,35),.05),((61.5,12.5),.055),((27,46.5),.05),((56,86),.09),((81,31),.05)): pose(1,[c],(0,0),(r,r),(.30,.20,.16),1.)
# creux : narines, commissures
cr=sm(.62,.18,ao);teinte(cr*(1-lev)*.8,(.80,.56,.50))
# ombre des poils sous la peau
pt2=np.exp(-(d1/.013)**2)
teinte(np.clip(barbe*(.60+.4*n2),0,1),(.58,.47,.40));teinte(np.clip(chev*.97,0,1),(.34,.21,.14));teinte(np.clip(sourc*.5,0,1),(.72,.60,.52))
teinte(np.clip(pt2*G(barbe,S*.012)*.6,0,1),(.46,.38,.33))
# rugosité, normales
ru=.56-.10*np.clip(tache(50,38,7,9)+.7*tache(50,14,18,8)+.5*tache(68,35,8,4),0,1)+.07*(n2-.5)+.10*np.clip(pore,0,1)-.20*lev+.12*barbe
def norm(H,X):
    gx=np.gradient(X,axis=1);gy=np.gradient(X,axis=0);lx=np.linalg.norm(gx,axis=-1)+1e-4;ly=np.linalg.norm(gy,axis=-1)+1e-4
    a=-np.gradient(H,axis=1)/lx;b=-np.gradient(H,axis=0)/ly;n=np.stack([a,-b,np.ones_like(a)],-1);n[~ok_]=[0,0,1];return n/np.linalg.norm(n,axis=-1,keepdims=True)
ok_=ok;NN=norm(H,X)
def srgb(a): a=np.clip(a,0,1);return (np.where(a<.0031308,a*12.92,1.055*a**(1/2.4)-.055)*255+.5).astype(np.uint8)
def ecrit(nom,a): Image.fromarray(a).save(f'page/{nom}.png')
C=comble(C,I)
ecrit('peau_c',srgb(C));ecrit('peau_n',((NN*.5+.5)*255+.5).astype(np.uint8));ecrit('peau_r',(np.clip(np.stack([ao,ru,barbe],-1),0,1)*255).astype(np.uint8))
# ---------- arrière du crâne et cou
S0=S;S=S//2;I,B,fi=raster(1,S,1);ok_=I>=0;X2=comble(np.einsum('ijk,ijkc->ijc',B,P[fi[np.maximum(I,0)]]),I);Q2=X2.reshape(-1,3).astype(np.float32);ao2=comble(np.einsum('ijk,ijk->ij',B,A[fi[np.maximum(I,0)]]),I)
im=lambda a:a.reshape(S,S)
m1=im(fbm(Q2,.9,4,1));m2=im(fbm(Q2,4.5,3,21));m3=im(fbm(Q2,16,3,41));m4=im(fbm(Q2,60,2,61))
C=np.ones((S,S,3),np.float32)*base;teinte((m1-.5)*1.1,(.86,.74,.70));teinte((m2-.5)*1.2,(.90,.72,.70));teinte(sm(.52,.74,m3)*.55,(.93,.78,.76));teinte((m4-.5)*.8,(.90,.86,.85));teinte(sm(-9,-15,X2[...,1])*.5,(1.02,.86,.82))
# racine des cheveux derrière : au-dessus d'une ligne de nuque
nuq=sm(-5.2,-3.6,X2[...,1]+.35*(m2-.5)*2)*sm(4.6,2.6,X2[...,2]);nuq=np.maximum(nuq,sm(6,8,X2[...,1]))
teinte(nuq*.97,(.34,.21,.14));H2=.0016*(m4-.5)+.004*(m3-.5)
ecrit('dos_c',srgb(C));ecrit('dos_n',((norm(H2,X2)*.5+.5)*255+.5).astype(np.uint8));ecrit('dos_r',(np.repeat(np.clip(ao2,0,1)[...,None],3,-1)*255).astype(np.uint8))
np.savez('cuit.npz',X=X[::2,::2],barbe=barbe[::2,::2],chev=chev[::2,::2],sourc=sourc[::2,::2],lev=lev[::2,::2],N=N,A=A)
b=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
# ---------- maillage : un sommet par couple (point, uv)
def mix(d): return sum((z[k] if k in z.files else z[k+'_L']+z[k+'_R'])*v for k,v in d.items())
LR=lambda n,v,d=None:{n+'_L':v,n+'_R':v if d is None else d}
# `EX` ne sert qu'à alléger la maille et à ranger ses sommets : la changer changerait la forme des têtes livrées. Les expressions livrées sont `EL`.
EX=[mix(LR('eyeBlink',1)),
 mix({**LR('mouthSmile',.72),**LR('cheekSquint',.55),**LR('eyeSquint',.22),**LR('mouthUpperUp',.42),**LR('mouthDimple',.25),**LR('browOuterUp',.12),'jawOpen':.03}),
 mix({'browInnerUp':.75,**LR('browOuterUp',.75),**LR('eyeWide',.8),'jawOpen':.34,'mouthFunnel':.10}),
 mix({'browInnerUp':.95,**LR('browDown',.35),**LR('eyeWide',.75),**LR('mouthStretch',.6),**LR('mouthLowerDown',.35),**LR('mouthFrown',.25),'jawOpen':.14}),
 mix({**LR('browDown',.95),**LR('eyeSquint',.55),**LR('noseSneer',.42),**LR('mouthPress',.7),**LR('mouthFrown',.4),'mouthShrugLower':.6,'mouthRollUpper':-.15,'jawForward':.2})]
# T1340, les expressions livrées (rangs : tete-heros.ts, HUMEURS) : clignement, sourire (un côté plus fort), surprise, peur, colère, douleur, tristesse.
# La douleur ne ferme pas les paupières : le clignement le fait, à l'ouverture de chaque visage (`clin`).
EL=[mix(LR('eyeBlink',1)),
 mix({**LR('mouthSmile',1.,.84),**LR('cheekSquint',.74,.60),**LR('eyeSquint',.15,.11),**LR('mouthUpperUp',.38,.30),**LR('mouthDimple',.35,.22),**LR('browOuterUp',.14,.06),'jawOpen':.04}),
 mix({'browInnerUp':.85,**LR('browOuterUp',.90,.78),**LR('eyeWide',.85),'jawOpen':.32,'mouthFunnel':.12}),
 mix({'browInnerUp':1.25,**LR('browDown',.50),**LR('eyeWide',1.15),**LR('mouthStretch',1.05,.90),**LR('mouthLowerDown',.55),**LR('mouthFrown',.35),**LR('mouthUpperUp',.12),'jawOpen':.15}),
 mix({**LR('browDown',1.22,1.12),**LR('eyeSquint',.05),**LR('noseSneer',.66,.56),**LR('mouthPress',1.15),**LR('mouthFrown',.55),'mouthShrugLower':.45,'jawForward':.25}),
 mix({**LR('browDown',1.05,.85),'browInnerUp':.45,**LR('eyeSquint',.90,1.),**LR('cheekSquint',1.,1.1),**LR('noseSneer',.75,.85),**LR('mouthUpperUp',.50,.56),**LR('mouthLowerDown',.50,.56),**LR('mouthStretch',.72,.80),**LR('mouthSmile',.10,.14),'jawOpen':.02}),
 mix({'browInnerUp':1.30,**LR('browDown',.25),**LR('eyeSquint',.30),**LR('mouthFrown',1.10,.95),'mouthShrugLower':.60,**LR('mouthPress',.25),**LR('mouthStretch',.18),**LR('cheekSquint',.15)})]
# le crâne (`dos`) ne bouge pas : le visage s'immobilise à leur couture du front et des tempes, sinon une fente s'y ouvre. Ailleurs `dos` passe aussi derrière les paupières et les lèvres : ne jamais s'y fier pour immobiliser.
dv,vv=np.unique(F[M==1]),np.unique(F[M==0]);co=vv[cKDTree(P[dv]).query(P[vv])[0]<1e-4];co=co[P[co,1]>4];fr=np.ones(len(P));fr[vv]=sm(0,3,cKDTree(P[co]).query(P[vv])[0]);EL=[e*fr[:,None] for e in EL];print('couture du front',len(co),'points')
dt=np.unique(F[np.isin(M,[2,3])])
# le clignement passe devant le globe, cornée comprise : sur un visage à l'œil saillant, l'iris perçait la paupière fermée (T1340)
for m in (4,6):
    c=P[np.unique(F[M==m])];c=(c.min(0)+c.max(0))/2;q=P[vv]+EL[0][vv]-c;r_=np.linalg.norm(q,axis=1);d=np.linalg.norm(EL[0][vv],axis=1);EL[0][vv]+=q/r_[:,None]*(.09*sm(.1,.4,d)*sm(3.4,2.4,r_)*(P[vv,1]>3.3))[:,None]
# lèvres serrées (colère, tristesse) : les dents reculent et chaque rangée s'écarte de la fente, sinon elles se voient entre les lèvres des visages à bouche entrouverte ; seul le fond, sombre, y reste
hd=np.where(np.linalg.norm(EX[2][dt],axis=1)>.2,-1.,1.)[:,None]
for k,re,ec in ((4,2.2,1.1),(6,1.,.7)): EL[k][dt]=EL[k][dt]-P[dt]*[.22,0,0]-[0,0,re]+hd*[0,ec,0]
# et la peau des commissures descend d'un bloc : repliée sur elle-même, elle faisait une arête claire (T1340)
for k in (4,6):
    for g in (1,-1):
        co=vv[(P[vv,0]*g>0)&(np.abs(P[vv,1]+3.1)<1)&(P[vv,2]>6.7)];co=P[co[np.argmin(np.abs(np.abs(P[co,0])-2.45)+np.abs(P[co,1]+3.3))]];ic=vv[np.linalg.norm(P[vv]-co,axis=1)<2.4];w=np.exp(-((P[ic][:,None]-P[ic][None])**2).sum(-1)/(2*.42**2));m_=(w@EL[k][ic])/w.sum(1)[:,None];l=sm(1.9,.8,np.linalg.norm(P[ic]-co,axis=1))[:,None];EL[k][ic]=EL[k][ic]*(1-l)+m_*l
# commissures : la peau s'y plie vers le haut et prenait le ciel de face, un éclat clair ; là où l'occlusion la dit cachée, sa normale reste tournée vers le bas
NL=[nrm(P+e) for e in EL];cm_=vv[(np.abs(P[vv,0])<4)&(np.abs(P[vv,1]+3.1)<2.2)&(P[vv,2]>6.7)];mi=sm(1.1,1.6,np.abs(P[cm_,0]));po=sm(.60+.37*mi,.40+.35*mi,A[cm_]);pc=sm(1.1,.5,np.hypot(np.abs(P[cm_,0])-2.55,P[cm_,1]+3.4))
for k in (4,6): n_=NL[k][cm_];n_[:,1]+=(np.minimum(n_[:,1],-.55)-n_[:,1])*po;NL[k][cm_]=n_/np.linalg.norm(n_,axis=1,keepdims=True)
peau_=np.zeros(len(P));peau_[vv]=1
# paupière fermée : sa normale tournait vers le bas, sous l'arcade, et n'y prenait que le rebond brun du sol ; fermée, elle suit le globe qu'elle couvre. En douleur le clignement est déjà là : l'expression n'y ajoute rien (T1340)
for m in (4,6):
    c=P[np.unique(F[M==m])];c=(c.min(0)+c.max(0))/2;q=P+EL[0]-c;d=np.linalg.norm(EL[0],axis=1)
    w=(sm(1.9,1.2,np.abs(q[:,0]))*sm(1.9,1.,q[:,1])*sm(-1.3,-.9,q[:,1])*np.maximum(sm(.1,.3,d),sm(.3,.6,q[:,1]))*sm(-.2,.1,N[:,2])*peau_)[:,None]
    n_=q*[.8,.6,1]+[0,.5,0];n_/=np.linalg.norm(n_,axis=1,keepdims=True)+1e-9;n_=NL[0]*(1-w)+n_*w;NL[0]=n_/(np.linalg.norm(n_,axis=1,keepdims=True)+1e-9);NL[5]=NL[5]*(1-w)+N*w
# l'écart de normale sert à neuf visages : là où le dessous de la lèvre du haut et la commissure de l'un regardaient déjà vers le ciel, un éclat clair ; l'écart y penche donc vers le bas et vers l'avant (l'autre moitié du remède : passants.py, `levre`)
ha=sm(-.1,-.45,N[cm_,1])*(np.linalg.norm(EX[2][cm_],axis=1)<.9)*sm(-4.2,-3.9,P[cm_,1])*sm(-2.2,-2.6,P[cm_,1])
for k,g in ((1,.7),(3,.9),(4,.9),(5,.9),(6,.7)): q_=g*np.maximum(ha,pc);NL[k][cm_,1]-=.45*q_;NL[k][cm_,2]+=.6*q_
G_=[]
for nom,ms in (('visage',[0]),('dos',[1]),('gencive',[2]),('dents',[3])):
    f=np.isin(M,ms);k=np.stack([F[f].ravel(),FT[f].ravel()],1);u,inv=np.unique(k,axis=0,return_inverse=True);v=u[:,0];uv=VT[u[:,1]].copy()
    if nom=='dos': uv[:,0]-=1
    o=dict(nom=nom,n=len(v),p=b(P[v],'<f4'),no=b(np.round(N[v]*127),'i1'),uv=b(uv,'<f4'),i=b(inv.ravel(),'<u2'),ao=b(np.clip(A[v],0,1)*255,'u1'))
    if nom!='dos': o['m']=[b(np.round(e[v]*8000),'<i2') for e in EX];o['l']=[b(np.round(e[v]*8000),'<i2') for e in EL];o['ln']=[b(np.round((n_[v]-N[v])*63),'i1') for n_ in NL]
    G_.append(o)
oe=[]
for m in (4,6):
    v=np.unique(F[M==m]);q=P[v];AA=np.c_[2*q,np.ones(len(q))];s_=np.linalg.lstsq(AA,(q**2).sum(1),rcond=None)[0];c=s_[:3];oe.append([*map(float,c),float(np.sqrt(s_[3]+c@c))])
print('yeux',oe,'dents',P[np.unique(F[M==3])].max(0))
np.save('ex.npy',np.array(EX));np.save('el.npy',np.array(EL))
json.dump(dict(g=G_,yeux=oe),open('maille.json','w'))
