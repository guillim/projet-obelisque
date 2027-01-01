"""Yeux des joueurs (T1402) : iris de fibres et blanc veiné, calculés. Usage : python iris.py <sortie> ; écrit iris-a.jpg, iris-b.jpg (512) et blanc.jpg (1024)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from outils import *
import cv2
from PIL import Image
def iris(c0,c1,c2,g,S=512):
    """c0 bord, c1 corps, c2 collerette ; rayon 1 au bord de l'image"""
    y,x=(np.mgrid[0:S,0:S]+.5)/S*2-1;r=np.hypot(x,y);a=np.arctan2(y,x);p=lambda f,q:np.stack([np.cos(a+.10*np.sin(r*9+f))*f,np.sin(a+.10*np.sin(r*9+f))*f,r*q],-1)
    fi=.5*fbm(p(9,1.6),1.,2,g)+.35*fbm(p(23,2.2),1.,2,g+1)+.25*fbm(p(46,3.),1.,1,g+2);cr=sm(.25,.8,-fbm(np.stack([x*3.2,y*3.2,x*0],-1),1.,2,g+3))*sm(.5,.62,r)*sm(.93,.8,r);col=np.exp(-((r-.46-.03*bruit(p(6,0),g+4))/.085)**2);c=np.array(c1)*(1-col[...,None])+np.array(c2)*col[...,None]
    l=np.clip(1+1.25*fi,.25,2.4)*(1-.45*cr);c=c*l[...,None];b=sm(.78,1.0,r+.03*bruit(p(7,0),g+5))[...,None];c=c*(1-b)+np.array(c0)*b;return c*(.55+.45*sm(.30,.45,r))[...,None]
def blanc(S=1024,g=3):
    """projection azimutale du globe : centre = avant ; veines plus denses vers les coins"""
    rg=np.random.default_rng(g);A=np.zeros((S,S),np.float32)
    def vei(x,y,a,w,n,al):
        for _ in range(n):
            a+=rg.normal(0,.30);x2=x+np.cos(a)*7;y2=y+np.sin(a)*7
            if np.hypot(x2-S/2,y2-S/2)<S*.20: return
            o=np.zeros_like(A[:1,:1]);cv2.line(A,(int(x*16),int(y*16)),(int(x2*16),int(y2*16)),float(al),max(1,int(round(w))),cv2.LINE_AA,4);x,y=x2,y2;w*=.985;al*=.985
            if rg.random()<.10: vei(x,y,a+rg.choice([-1,1])*.7,w*.7,int(n*.5),al*.75)
    for _ in range(46):
        a=rg.choice([0,np.pi])+rg.normal(0,.55);R=S*.49;vei(S/2+R*np.cos(a),S/2+R*np.sin(a),a+np.pi+rg.normal(0,.25),rg.uniform(1,2.4),rg.integers(14,38),rg.uniform(.25,.8))
    A=cv2.GaussianBlur(A,(0,0),1.1);B=cv2.GaussianBlur(A,(0,0),16)*2;y,x=(np.mgrid[0:S,0:S]+.5)/S*2-1;r=np.hypot(x,y);c=np.array([.68,.63,.58])*(1+.03*fbm(np.stack([x*4,y*4,x*0],-1),1,3,9))[...,None];c=c*(1-sm(.45,1,np.abs(x))[...,None]*np.array([.06,.24,.30]));return c*(1-np.clip(A+B*.5,0,1)[...,None]*np.array([.22,.62,.62]))
if __name__=='__main__':
    s=lambda c:(np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8);S=sys.argv[1]
    Image.fromarray(s(iris((.010,.006,.004),(.060,.026,.011),(.085,.038,.016),5))).save(S+'/iris-a.jpg',quality=94);Image.fromarray(s(iris((.028,.036,.040),(.155,.190,.175),(.26,.19,.085),6))).save(S+'/iris-b.jpg',quality=94);Image.fromarray(s(blanc())).save(S+'/blanc.jpg',quality=94)
