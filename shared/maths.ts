// T85 / B150 : sinus, cosinus, arc tangente, exponentielle et hypoténuse identiques au bit près sur toute machine et tout moteur.
// `Math.sin`, `cos`, `atan2` et `exp` de V8 sont du C++ compilé par plateforme : sur arm64 le compilateur fusionne multiplication et addition,
// le dernier bit change, et la simulation des promeneurs divergeait d'un Mac à Linux ; la norme laisse aussi chaque moteur (Safari) libre.
// Ici : portage de fdlibm en JavaScript, dont l'arithmétique est en IEEE 754 strict ; il rend ce que V8 rend sur x86-64.
// Tout `shared/` passe par ce module (`test/maths.test.ts` le contrôle) ; `Math.sqrt`, `abs`, `min`, `floor` sont exacts partout.
// Plage : à 1 ulp près de `Math` pour |x| ≤ 1e6 (sin, cos, tan, asin, atan, atan2, exp, hypot) ; au-delà de 1e6 la réduction de
// `sin`/`cos` passe par `x % 2π` (à quelques ulp près, non contrôlé) et les bits restent identiques d'une machine à l'autre, pas exacts.
// Les bits de référence du test ont été pris sur des arguments de ±100 : hors de cette plage, rien n'est promis.
const f = new Float64Array(1), u = new Uint32Array(f.buffer);
const hi = (x: number) => { f[0] = x; return u[1] | 0; }, lo = (x: number) => { f[0] = x; return u[0]; };
const set = (h: number, l: number) => { u[1] = h; u[0] = l; return f[0]; };
function ksin(x: number, y: number, iy: number) {
  const S1=-1.66666666666666324348e-01,S2=8.33333333332248946124e-03,S3=-1.98412698298579493134e-04,S4=2.75573137070700676789e-06,S5=-2.50507602534068634195e-08,S6=1.58969099521155010221e-10;
  const z=x*x, v=z*x, r=S2+z*(S3+z*(S4+z*(S5+z*S6)));
  return iy===0 ? x+v*(S1+z*r) : x-((z*(0.5*y-v*r)-y)-v*S1);
}
function kcos(x: number, y: number) {
  const C1=4.16666666666666019037e-02,C2=-1.38888888888741095749e-03,C3=2.48015872894767294178e-05,C4=-2.75573143513906633035e-07,C5=2.08757232129817482790e-09,C6=-1.13596475577881948265e-11;
  const ix=hi(x)&0x7fffffff, z=x*x, r=z*(C1+z*(C2+z*(C3+z*(C4+z*(C5+z*C6)))));
  if (ix<0x3FD33333) return 1-(0.5*z-(z*r-x*y));
  const qx = ix>0x3fe90000 ? 0.28125 : set(ix-0x00200000,0);
  const hz=0.5*z-qx, a=1-qx; return a-(hz-(z*r-x*y));
}
const Y=[0,0];
function rem(x: number) {
  const invpio2=6.36619772367581382433e-01,p1=1.57079632673412561417e+00,p1t=6.07710050650619224932e-11,p2=6.07710050630396597660e-11,p2t=2.02226624879595063154e-21,p3=2.02226624871116645580e-21,p3t=8.47842766036889956997e-32;
  const t=Math.abs(x), n=(t*invpio2+0.5)|0, fn=n; let r=t-fn*p1, w=fn*p1t;
  const j=(hi(x)&0x7fffffff)>>20; let y0=r-w;
  if (j-((hi(y0)>>20)&0x7ff)>16) { let a=r; w=fn*p2; r=a-w; w=fn*p2t-((a-r)-w); y0=r-w;
    if (j-((hi(y0)>>20)&0x7ff)>49) { a=r; w=fn*p3; r=a-w; w=fn*p3t-((a-r)-w); y0=r-w; } }
  const y1=(r-y0)-w;
  if (x<0) { Y[0]=-y0; Y[1]=-y1; return -n; } Y[0]=y0; Y[1]=y1; return n;
}
export function sin(x: number): number { const ix=hi(x)&0x7fffffff; if (ix<=0x3fe921fb) return ix<0x3e400000?x:ksin(x,0,0); if (ix>=0x7ff00000) return NaN; const n=rem(Math.abs(x)>1e6?x%6.283185307179586:x), a=Y[0], b=Y[1];
  switch(n&3){case 0:return ksin(a,b,1);case 1:return kcos(a,b);case 2:return -ksin(a,b,1);default:return -kcos(a,b);} }
export function cos(x: number): number { const ix=hi(x)&0x7fffffff; if (ix<=0x3fe921fb) return ix<0x3e400000?1:kcos(x,0); if (ix>=0x7ff00000) return NaN; const n=rem(Math.abs(x)>1e6?x%6.283185307179586:x), a=Y[0], b=Y[1];
  switch(n&3){case 0:return kcos(a,b);case 1:return -ksin(a,b,1);case 2:return -kcos(a,b);default:return ksin(a,b,1);} }
const ahi=[4.63647609000806093515e-01,7.85398163397448278999e-01,9.82793723247329054082e-01,1.57079632679489655800e+00];
const alo=[2.26987774529616870924e-17,3.06161699786838301793e-17,1.39033110312309984516e-17,6.12323399573676603587e-17];
const aT=[3.33333333333329318027e-01,-1.99999999998764832476e-01,1.42857142725034663711e-01,-1.11111104054623557880e-01,9.09088713343650656196e-02,-7.69187620504482999495e-02,6.66107313738753120669e-02,-5.83357013379057348645e-02,4.97687799461593236017e-02,-3.65315727442169155270e-02,1.62858201153657823623e-02];
export function atan(x: number): number { const hx=hi(x), ix=hx&0x7fffffff; let id;
  if (ix>=0x44100000) { if (x!==x) return x; return hx>0?ahi[3]+alo[3]:-ahi[3]-alo[3]; }
  if (ix<0x3fdc0000) { if (ix<0x3e400000) return x; id=-1; }
  else { x=Math.abs(x); if (ix<0x3ff30000) { if (ix<0x3fe60000) { id=0; x=(2*x-1)/(2+x); } else { id=1; x=(x-1)/(x+1); } } else if (ix<0x40038000) { id=2; x=(x-1.5)/(1+1.5*x); } else { id=3; x=-1/x; } }
  const z=x*x, w=z*z, s1=z*(aT[0]+w*(aT[2]+w*(aT[4]+w*(aT[6]+w*(aT[8]+w*aT[10]))))), s2=w*(aT[1]+w*(aT[3]+w*(aT[5]+w*(aT[7]+w*aT[9]))));
  if (id<0) return x-x*(s1+s2); const r=ahi[id]-((x*(s1+s2)-alo[id])-x); return hx<0?-r:r; }
const PI=3.1415926535897931160e+00, PI_O_2=1.5707963267948965580e+00, PI_O_4=7.8539816339744827900e-01, PI_LO=1.2246467991473531772e-16, TINY=1e-300;
export function atan2(y: number, x: number): number {
  if (x!==x||y!==y) return x+y;
  const hx=hi(x), lx=lo(x), ix=hx&0x7fffffff, hy=hi(y), ly=lo(y), iy=hy&0x7fffffff;
  if (((hx-0x3ff00000)|lx)===0) return atan(y);
  const m=((hy>>31)&1)|((hx>>30)&2);
  if ((iy|ly)===0) switch(m){case 0:case 1:return y;case 2:return PI+TINY;default:return -PI-TINY;}
  if ((ix|lx)===0) return hy<0?-PI_O_2-TINY:PI_O_2+TINY;
  if (ix===0x7ff00000) { if (iy===0x7ff00000) return [PI_O_4,-PI_O_4,3*PI_O_4,-3*PI_O_4][m]; return [0,-0,PI,-PI][m]; }
  if (iy===0x7ff00000) return hy<0?-PI_O_2:PI_O_2;
  const k=(iy-ix)>>20; let z, mm=m;
  if (k>60) { z=PI_O_2+0.5*PI_LO; mm&=1; } else if (hx<0&&k<-60) z=0; else z=atan(Math.abs(y/x));
  switch(mm){case 0:return z;case 1:return -z;case 2:return PI-(z-PI_LO);default:return (z-PI_LO)-PI;}
}
export function exp(x: number): number {
  const o=7.09782712893383973877e+02,un=-7.45133219101941108420e+02,ln2HI=6.93147180369123816490e-01,ln2LO=1.90821492927058770002e-10,invln2=1.44269504088896338700e+00,P1=1.66666666666666019037e-01,P2=-2.77777777770154933936e-03,P3=6.61375632143793436117e-05,P4=-1.65339022054652515390e-06,P5=4.13813679705723846039e-08,E=2.718281828459045;
  if (x!==x) return x; if (x>o) return Infinity; if (x<un) return 0;
  const hx=hi(x)&0x7fffffff, neg=x<0; let h=0,l=0,k=0;
  if (hx>0x3fd62e42) { if (hx<0x3FF0A2B2) { if (x===1) return E; h=neg?x+ln2HI:x-ln2HI; l=neg?-ln2LO:ln2LO; k=neg?-1:1; } else { k=(invln2*x+(neg?-0.5:0.5))|0; h=x-k*ln2HI; l=k*ln2LO; } x=h-l; }
  else if (hx<0x3e300000) return 1+x;
  const t=x*x, c=x-t*(P1+t*(P2+t*(P3+t*(P4+t*P5))));
  if (k===0) return 1-((x*c)/(c-2)-x);
  const y=1-((l-(x*c)/(2-c))-h);
  return k>=-1021 ? y*set((0x3ff00000+(k<<20)),0) : y*set((0x3ff00000+((k+1000)<<20)),0)*set(0x01700000,0);
}
/** Même calcul que `Math.hypot` de V8 (mise à l'échelle par le plus grand, somme compensée), mais sur tout moteur. */
export function hypot(x: number, y: number): number {
  const a = Math.abs(x), b = Math.abs(y), max = a > b ? a : b;
  if (max === Infinity) return Infinity;
  if (x !== x || y !== y) return NaN;
  if (max === 0) return 0;
  const p = a / max, q = b / max;
  return Math.sqrt(p * p + q * q) * max;
}
/** Comme `Math.tan`, à l'arrondi près : le quotient suffit (braquage des voitures). */
export const tan = (x: number) => sin(x) / cos(x);
/** Comme `Math.asin`, à l'arrondi près (penché du corps pendant le câlin). */
export const asin = (x: number) => atan2(x, Math.sqrt((1 - x) * (1 + x)));
