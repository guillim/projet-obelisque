"""Décor lumineux du stade pour les gros plans (T1402) : ciel de jour, tribunes pleines, pelouse, tout calculé ; aucune photo.
Usage : python stade.py <sortie> ; écrit fond.jpg (panorama flou, racine carrée de la lumière sur 2), reflets.bin (6 niveaux de flou, demi-flottants) et ciel.json (harmoniques d'ordre 2)."""
import os,sys,json,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
from PIL import Image
W,H=4096,2048;r=np.random.default_rng(12)
def dirs(L,K): a=(np.arange(L)+.5)/L*2*np.pi-np.pi;e=np.pi/2-(np.arange(K)+.5)/K*np.pi;a,e=np.meshgrid(a,e);return np.stack([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)],-1),a,e
def panorama(soleil):
    d,a,e=dirs(W,H);o=np.zeros((H,W,3),np.float32);el=np.degrees(e)
    # ciel : bleu lavé près du toit, nuages hauts et fins
    k=np.clip(np.sin(np.clip(e,0,None)),0,1)[...,None];c=np.array([.62,.80,1.05])*(1-k**.45)+np.array([.15,.33,.78])*k**.45;n=sm(-.05,.75,fbm(d*[1.2,3.4,1.2],1.6,5,4))[...,None];c=c*(1-n*.75)+np.array([1.25,1.25,1.28])*n*.75;g=np.clip(d@soleil,0,1)[...,None];c=c+np.array([1.4,1.25,1.])*g**24*.6+np.array([1.,.95,.85])*g**4*.22;o[:]=c*1.05
    # gradins : stade ovale, deux étages, toit ; la hauteur d'angle suit la distance
    R=1/np.sqrt((np.sin(a)/62)**2+(np.cos(a)/78)**2);h=np.tan(e)*R
    toit=28+1.2*np.sin(a*2);occ=(h>1.1)&(h<toit);ecl=.35+.65*sm(.9,-.2,np.sin(a)*soleil[0]+np.cos(a)*soleil[2]);ombre=np.where(h>toit-10*sm(-.6,.8,np.sin(a)*soleil[0]+np.cos(a)*soleil[2])-4,.16,ecl)
    o[occ]=(np.array([.070,.072,.085])*(ombre*1.0)[...,None])[occ]
    # spectateurs : taches de vêtements et de visages, rangées
    n=150000;x=r.integers(0,W,n);hh=r.uniform(1.6,24.5,n);hh=np.round(hh/.78)*.78+r.normal(0,.08,n);b=(hh>11.2)&(hh<13.6);x,hh=x[~b],hh[~b];y=((np.pi/2-np.arctan(hh/R[0,x]))/np.pi*H).astype(int);pal=np.array([[.55,.56,.60],[.035,.045,.10],[.04,.04,.045],[.45,.05,.06],[.12,.16,.30],[.32,.20,.14],[.62,.60,.55],[.50,.33,.24],[.07,.08,.09]]);c=pal[r.choice(9,len(x),p=[.13,.20,.22,.10,.08,.08,.06,.07,.06])]*r.gamma(1.6,.62,(len(x),1))*ombre[y,x][:,None]*1.25
    for i in range(3):
        for j in range(4): o[np.clip(y+j,0,H-1),(x+i)%W]=c
    m=(h>11.2)&(h<12.9);o[m]=(np.array([.30,.31,.34])*ombre[...,None])[m];m=(h>toit-1.8)&(h<toit);o[m]=[.42,.43,.46]
    # panneaux de bord de pelouse, sans texte : aplats bleu nuit, rouge et blanc
    m=(h>-.55)&(h<1.1);s=(a*9).astype(int)%4;p=np.array([[.04,.06,.20],[.05,.07,.24],[.50,.50,.53],[.34,.03,.05]])[s];o[m]=(p*ecl[...,None])[m]
    # pelouse : bandes de tonte
    m=h<=-.55;dist=1.7/np.maximum(np.tan(-e),1e-3);b=(np.floor((np.cos(a)*np.minimum(dist,90))/5.5)%2)[...,None];v=np.array([.055,.135,.030])*(1+.35*b)*1.55;o[m]=v[m];return o
def flou(o,px):
    """disque : le fond d'un portrait à grande ouverture"""
    R=int(px);y,x=np.mgrid[-R:R+1,-R:R+1];k=np.clip(R+.5-np.hypot(x,y),0,1).astype(np.float32);k*=1+.5*np.clip(np.hypot(x,y)/R,0,1)**6;k/=k.sum();q=np.concatenate([o[:,-R*2:],o,o[:,:R*2]],1);return cv2.filter2D(q,-1,k,borderType=cv2.BORDER_REPLICATE)[:,R*2:-R*2]
def harmoniques(o):
    K,L=o.shape[:2];d,a,e=dirs(L,K);w=(np.cos(e)*(np.pi/K)*(2*np.pi/L))[...,None];x,y,z=np.moveaxis(d,-1,0);B=[.282095*np.ones_like(x),.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];A=[np.pi]+[2*np.pi/3]*3+[np.pi/4]*5
    return [[float(v) for v in (o*b[...,None]*w).sum((0,1))*k/np.pi] for b,k in zip(B,A)]
def reflets(o,n=6,L=128):
    """panorama réduit puis flouté pour chaque rugosité : lobe GGX intégré sur 2 300 directions"""
    K=L//2;s=cv2.resize(o,(L,K),interpolation=cv2.INTER_AREA);ds,_,es=dirs(L,K);q=ds.reshape(-1,3);c=(s*np.cos(es)[...,None]).reshape(-1,3);po=np.cos(es).ravel();out=[s]
    for i in range(1,n):
        al=(i/(n-1)*.8+.03)**2;nh2=(1+np.clip(q@q.T,-1,1))/2;D=(al*al/(nh2*(al*al-1)+1)**2)*np.clip(q@q.T,0,1);out.append(((D@c)/(D@po)[:,None]).reshape(K,L,3))
    return np.concatenate(out)
if __name__=='__main__':
    S=sys.argv[1];so=nm(np.array([-.56,.66,.62]));o=panorama(so);f=flou(o,15);Image.fromarray((np.sqrt(np.clip(f/2,0,1))*255+r.random(f.shape)*.99).clip(0,255).astype(np.uint8)).resize((2048,1024),Image.LANCZOS).save(f'{S}/fond.jpg',quality=92)
    # lumière reçue : la pelouse rend moins de vert qu'elle n'en montre, le fond reste vert
    k=(dirs(W,H)[0][...,[1]]<0)*.5;o=o*(1-k)+o.mean(-1,keepdims=True)*[1.06,1.02,.84]*k
    e=reflets(o);np.concatenate([e,np.ones(e.shape[:2]+(1,))],-1).astype(np.float16).tofile(f'{S}/reflets.bin');json.dump(dict(soleil=so.tolist(),harmoniques=harmoniques(cv2.resize(o,(512,256),interpolation=cv2.INTER_AREA)),reflets=[128,64,6]),open(f'{S}/ciel.json','w'));print('moyenne du ciel',o.mean((0,1)).round(3))
