"""Relever, comparer, peser (T1466) : ce qui entoure ressemble.py, pour n'importe quel rang. Dossier de travail courant ; PHOTOS = dossier des photos, jamais copiées ici ni montrées.
  grille <rang> <sortie> <taille> vue:cx,cy,demi[:gamma] …   extraits quadrillés en pixels de la photo, relevés de sujet-<rang>.json par-dessus (RELEVES=0 : photo seule)
  poses <rang> vues…            vues de studio dans la pose des photos, pour capture.mjs (json)
  paire <rang> <demi> vues…     photo | rendu, même échelle, yeux alignés (demi : en écarts d'yeux) → paire-<rang>.jpg ; à garder pour soi
  planche <rang> <sortie>       face, trois quarts, profil, caméra d'un but : nos images seules
  poids <rang> <dossier>        Ko gzip des six fichiers livrés ; échoue au-dessus du plafond (les triangles de cheveux, coupes.py les borne lui-même à 160 000)"""
import sys,os,json,gzip,glob
import numpy as np
from PIL import Image,ImageDraw
PHOTOS=os.environ.get('PHOTOS','photos');CAP='out/cap';KO=600
lis=lambda f:json.load(open(f));nm=lambda v:v/np.linalg.norm(v);tete=lambda r:'j%02d'%int(r);sujet=lambda r:lis(f'sujet-{int(r)}.json')
def carre(i,t): w,h=i.size;s=min(w,h);return i.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((t,t),1)
def grille(rang,sortie,T,*vues):
    T=int(T);S=sujet(rang) if os.path.exists(f'sujet-{int(rang)}.json') and os.environ.get('RELEVES')!='0' else None;o=Image.new('RGB',(T*len(vues),T))
    for n,a in enumerate(vues):
        k,b,*g=a.split(':');cx,cy,h=map(float,b.split(','));s=T/(2*h);V=(S or {}).get('vues',{}).get(k,{});f=V.get('img');i=Image.open(f'{PHOTOS}/{f}' if f else f'{PHOTOS}/{k}.png').convert('RGB').transform((T,T),Image.AFFINE,(1/s,0,cx-h,0,1/s,cy-h),Image.BICUBIC)
        if g: i=i.point(lambda x:int(255*(x/255)**float(g[0])))
        d=ImageDraw.Draw(i);pas=next(p for p in(2,5,10,20,25,50,100) if p*s>42);e=lambda q:[((x-cx+h)*s,(y-cy+h)*s) for x,y in q]
        for c,w in((cx,0),(cy,1)):
            u=int((c-h)//pas+1)*pas
            while u<c+h: x=(u-c+h)*s;d.line([(x,0),(x,T)] if w==0 else [(0,x),(T,x)],fill=(90,200,255) if u%(pas*5)==0 else (70,110,130),width=1);d.text((x+2,1) if w==0 else (1,x+1),str(u),fill=(255,255,0));u+=pas
        for c in V.get('contour',{}).values(): d.line(e(c),fill=(255,40,40),width=2)
        for _,c,*_ in V.get('bords',()): d.line(e(c),fill=(60,255,60),width=2)
        for c in V.get('points',{}).values():
            if c[0] is not None and c[1] is not None: x,y=e([c[:2]])[0];d.ellipse((x-4,y-4,x+4,y+4),outline=(255,255,0),width=2)
        for c,t in(('cheveux',(255,160,0)),('barbe',(255,0,255)),('sourcils',(0,255,255))):
            for Z in (S or {}).get(c,()):
                if Z['vue']==k and len(Z['pts'])>1: d.line(e(Z['pts']+(Z['pts'][:1] if 'bas' not in Z else [])),fill=t,width=2)
        o.paste(i,(T*n,0))
    o.save(sortie,quality=90)
def cadre(rang):
    import ressemble as R
    n=tete(rang);d=np.load(f'fit-{int(rang)}.npz');g=lis(f'page/d/l/{n}-tete.json')['globes'];return R,n,d,np.array([0,g[0][1]-2.6,1.5])
def champ(R,d,v): p=d[v+'_p'];c=R.rot(p[:3]).T@[0,0,1];D=float(np.exp(p[5]));return p,float(np.degrees(np.arctan2(c[0],c[2]))),float(np.degrees(np.arcsin(c[1]))),D,float(np.degrees(2*np.arctan(14.5/D)))
def poses(rang,*vues):
    R,n,d,_=cadre(rang);o=[]
    for v in vues: _,az,el,D,fov=champ(R,d,v);o.append(dict(studio=1,nom=f'{n}-{v}',tete=n,angle=[az,el],d=D-8,haut=-2.6,fov=fov))
    return o
def normales(rang,but):
    """les quatre vues de toujours : la fin du plan du buteur, au plus serré (1,45 m), et le début du plan du buteur (CADRE de match-visages.ts : distance cm, champ en hauteur)"""
    n=tete(rang);return [dict(nom=f'{n}-{v}',tete=n,angle=[a,2],d=137,fov=18.,haut=-3) for v,a in(('face',0),('troisquarts',-38),('profil',-88))]+[dict(nom=f'{n}-but',tete=n,angle=[-22,2],d=but[0]-8,fov=but[1],haut=-20)]
def paire(rang,demi,*vues):
    """les yeux et le nez du rendu, reprojetés par les deux caméras, donnent l'échelle et l'angle"""
    R,n,d,C=cadre(rang);F=np.load(f'{n}-forme.npz');S=sujet(rang)['vues'];T=1000;o=Image.new('RGB',(2*T,T*len(vues)))
    for j,v in enumerate(vues):
        p,az,el,D,fov=champ(R,d,v);im=Image.open(f'{CAP}/{n}-{v}.jpg').convert('RGB');L=F['brut'][np.array(R.L68)[[36,39,42,45,27,33]]];A,E=np.radians([az,el]);z=np.array([np.sin(A)*np.cos(E),np.sin(E),np.cos(A)*np.cos(E)]);x=nm(np.cross([0,1,0],z));y=np.cross(z,x);q=L-C;t=D-q@z;k=im.height/2/np.tan(np.radians(fov)/2)
        r=lis(f'vues/{v}.json');a=(im.width/2+k*(q@x)/t)+1j*(im.height/2-k*(q@y)/t);b=R.proj(L,p,d[v+'_f'],(r['taille'][1]/2,r['taille'][0]/2))[:,:2]@[1,1j];s=((a-a.mean()).conj()@(b-b.mean()))/(np.abs(a-a.mean())**2).sum();t0=b.mean()-s*a.mean()
        Q=np.array(r['p'])[:,:2];io=np.hypot(*(Q[33]-Q[263]));H=io*float(demi)*2;u,w=Q[[33,263]].mean(0)+[0,io*.42]-H/2;f=lambda X,Y:((X/T*H+u)+1j*(Y/T*H+w)-t0)/s;e,ex,ey=f(0,0),f(1,0)-f(0,0),f(0,1)-f(0,0)
        o.paste(Image.open(f"{PHOTOS}/{S[v]['img']}").convert('RGB').transform((T,T),Image.AFFINE,(H/T,0,u,0,H/T,w),Image.BICUBIC),(0,T*j));o.paste(im.transform((T,T),Image.AFFINE,(ex.real,ey.real,e.real,ex.imag,ey.imag,e.imag),Image.BICUBIC),(T,T*j))
    o.save(f'paire-{int(rang)}.jpg',quality=92)
def planche(rang,sortie):
    n=tete(rang);o=Image.new('RGB',(2000,500));[o.paste(carre(Image.open(f'{CAP}/{n}-{v}.jpg').convert('RGB'),500),(500*i,0)) for i,v in enumerate(('face','troisquarts','profil','but'))];o.save(sortie,quality=90)
def poids(rang,dos):
    n=tete(rang);z={os.path.basename(f)[4:]:len(gzip.compress(open(f,'rb').read(),9,mtime=0))/1024 for f in sorted(glob.glob(f'{dos}/{n}-*'))};t=sum(z.values());return z,t
if __name__=='__main__':
    q,*a=sys.argv[1:]
    if q=='poses': d=[float(x) for x in (os.environ.get('CAMERA_BUT') or '190,29.5').split(',')];print(json.dumps((poses(*a) if len(a)>1 else [])+normales(a[0],d)))
    elif q=='poids': z,t=poids(*a);print(tete(a[0]),' '.join(f'{k} {v:.1f}' for k,v in z.items()),f'total {t:.1f} Ko gzip (plafond {KO})');sys.exit(t>KO)
    else: dict(grille=grille,paire=paire,planche=planche)[q](*a)
