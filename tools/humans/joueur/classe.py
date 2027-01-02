"""À qui ressemble un rendu ? (T1456) Les repères du détecteur sur chaque rendu et sur chaque portrait, ramenés à la même pose, au même écart des yeux et à un visage au repos, puis comparés : le portrait de la personne visée doit sortir premier.
  classe.py <rang> <dossier des portraits NN*.png> <rendu.jpg|png> …   après `ressemble.py etalon` ; seuls des rangs et des distances sont imprimés, les relevés restent dans le dossier de travail (classe/)."""
import sys,os,glob,shutil,json,numpy as np
from PIL import Image
from scipy.optimize import least_squares
import ressemble as R
R.prepare()
# ni contour de mâchoire (barbe), ni sourcils (dessinés), ni iris
GARDE=np.setdiff1d(np.arange(468),[*R.MACHOIRE,*R.SOURCILS]);HUMEUR=R.BK[R.nI:]
def propre(f):
    """écart de chaque repère à celui du visage moyen dans la même pose et avec la même expression, redressé, en parts de l'écart des yeux"""
    r=json.load(open(f));q=np.array(r['p'])[:468,:2];h,w=r['taille'];c=(w/2,h/2);io=np.hypot(*(q[33]-q[263]));f=io/9.2*110;n=len(HUMEUR)
    forme=lambda x:R.B0[:468]+np.tensordot(x[6:],HUMEUR[:,:468],1)
    g=lambda x:np.r_[((R.proj(forme(x),x[:6],f,c)[:,:2]-q)/io*100)[GARDE].ravel(),x[6:]*6.]
    m=q.mean(0)-c;x=least_squares(g,np.r_[0,0,0,m[0]/f*110,-m[1]/f*110,np.log(110),np.zeros(n)],loss='soft_l1',f_scale=4.).x
    p=R.proj(forme(x),x[:6],f,c);return ((q-p[:,:2])/io*100)
def main(rang,dos,rendus):
    os.makedirs('classe',exist_ok=True);[os.remove(f) for f in glob.glob('classe/r-*')];vis=sorted(glob.glob(dos+'/[0-9][0-9]*.png'))
    neuf=[f for f in vis if not os.path.exists('classe/'+os.path.basename(f)[:-4]+'.json')]
    for f in neuf: shutil.copy(f,'classe')
    for i,f in enumerate(rendus): Image.open(f).convert('RGB').save(f'classe/r-{i}.png')
    R.detecte('classe');[os.remove('classe/'+os.path.basename(f)) for f in neuf]
    V={os.path.basename(f)[:-4]:propre('classe/'+os.path.basename(f)[:-4]+'.json')[GARDE] for f in vis if os.path.exists('classe/'+os.path.basename(f)[:-4]+'.json')};S=np.std(list(V.values()),0)+.4
    dist=lambda a,b:float(np.sqrt((((a-b)/S)**2).mean()))
    def rang_de(a,sauf=()):
        d={};[d.__setitem__(k[:2],min(dist(a,v),d.get(k[:2],9e9))) for k,v in V.items() if k not in sauf];o=sorted(d,key=d.get);return o.index(rang)+1 if rang in o else None,len(o),[(k,round(d[k],2)) for k in o[:3]],round(d.get(rang,np.nan),2)
    print('témoin, chaque portrait contre les autres photos (rang de la même personne) :',{k:(lambda o:o.index(k[:2])+1)([j[:2] for j in sorted((j for j in V if j!=k),key=lambda j:dist(V[k],V[j]))]) for k in V if sum(j[:2]==k[:2] for j in V)>1})
    for i,f in enumerate(rendus):
        a=propre(f'classe/r-{i}.json')[GARDE];print(f'{f} : rang {rang_de(a)}',{k:round(dist(a,V[k]),2) for k in V if k[:2]==rang})
if __name__=='__main__': main(sys.argv[1],sys.argv[2],sys.argv[3:])
