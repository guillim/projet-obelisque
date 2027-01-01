// Nuances de la maquette T1402. Un tronc commun (soleil, ciel, ombre, ton) et cinq matières : peau, œil, brin, tissu, fond.
export const TRONC = /* glsl */ `
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec3 uCam,uSol,uSolC;uniform vec3 uHar[9];uniform mat4 uOmbM;uniform sampler2DShadow uOmb;uniform sampler2D uRef;uniform float uExpo,uGrain;uniform vec2 uTaille;uniform vec3 uRenvoi;
float bruitEcran(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 ciel(vec3 n){return max(uHar[0]*.282095+.488603*(uHar[1]*n.y+uHar[2]*n.z+uHar[3]*n.x)+1.092548*(uHar[4]*n.x*n.y+uHar[5]*n.y*n.z+uHar[7]*n.x*n.z)+uHar[6]*.315392*(3.*n.z*n.z-1.)+uHar[8]*.546274*(n.x*n.x-n.y*n.y),vec3(0.));}
vec3 reflet(vec3 d,float r){vec2 u=vec2(atan(d.x,d.z)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.14159265);float l=clamp((r-.03)/.8,0.,1.)*5.,a=floor(min(l,4.)),f=l-a;float v=clamp(u.y,.5/64.,1.-.5/64.);
 return mix(textureLod(uRef,vec2(u.x,(a+v)/6.),0.).rgb,textureLod(uRef,vec2(u.x,(a+1.+v)/6.),0.).rgb,f);}
// Ombre du soleil : disque de Vogel tourné par pixel ; rayon en centimètres.
float ombre(vec3 p,float ray,float biais,int n){vec4 q=uOmbM*vec4(p,1.);vec3 s=q.xyz*.5+.5;s.z-=biais;float a0=bruitEcran(gl_FragCoord.xy)*6.2831853,o=0.;float k=ray/52.;
 for(int i=0;i<n;i++){float r=sqrt((float(i)+.5)/float(n))*k,a=a0+float(i)*2.3999632;o+=texture(uOmb,vec3(s.xy+r*vec2(cos(a),sin(a)),s.z));}return o/float(n);}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159265*d*d);}
float vis(float nl,float nv,float a){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec2 dfg(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
// Courbe douce de film (AgX) avec un peu de contraste et de couleur, vignette et grain de capteur.
vec3 ton(vec3 c){c*=uExpo;vec2 q=gl_FragCoord.xy/uTaille-.5;c*=1.-.42*dot(q,q);
 const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
 const mat3 B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
 c=A*c;c=clamp((log2(max(c,1e-7))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.16));l=pow(max(l,0.),1.16);c=l+(c-l)*1.22;c=B*c;c=clamp(c,0.,1.);
 float g=fract(sin(dot(gl_FragCoord.xy+uGrain,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy+uGrain,vec2(39.346,11.135)))*24634.6345)-1.;return c+g*.014*(1.-.6*l);}
`;
const TETE_S = /* glsl */ `
in vec3 position,normal,tangente,libre,cuit;in vec2 uv;uniform mat4 projectionMatrix,viewMatrix;out vec3 vP,vN,vT,vL,vC;out vec2 vU;
void main(){vP=position;vN=normal;vT=tangente;vL=libre;vC=cuit;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const PEAU = {s: TETE_S, f: TRONC + /* glsl */ `
in vec3 vP,vN,vT,vL,vC;in vec2 vU;out vec4 oC;uniform sampler2D uCoul,uRelief,uDiff;uniform float uDiffus,uPoil,uHuile,uForce;
vec3 pente(float b){vec3 m=texture(uRelief,vU,b).xyz;return m;}
vec3 tourne(vec2 m,vec3 T,vec3 B,vec3 N,float k){vec2 g=(m*2.-1.)*k;return normalize(T*g.x+B*g.y+N*sqrt(max(1.-dot(g,g),.05)));}
vec3 rebonds(float a,vec3 c){vec3 x=2.0404*c-.3324,y=-4.7951*c+.6417,z=2.7552*c+.6903;return max(vec3(a),((a*x+y)*a+z)*a);}
void main(){if(!gl_FrontFacing){oC=vec4(ton(vec3(.012,.004,.003)),1.);return;}vec3 N=normalize(vN),T=normalize(vT-N*dot(vT,N)),B=cross(N,T),V=normalize(uCam-vP),L=uSol;
 vec3 c=texture(uCoul,vU).rgb;c*=mix(vec3(.05,.02,.018),vec3(1.),smoothstep(.06,.30,vC.x));vec3 m0=pente(-.5);float lod=max(textureQueryLod_(vU),0.);
 vec3 n0=tourne(m0.xy,T,B,N,uForce),n1=tourne(pente(1.).xy,T,B,N,uForce),n2=tourne(pente(2.6).xy,T,B,N,uForce);
 float ao=vC.x,cr=clamp(vC.y*uDiffus,0.,1.);
 // diffusion : le rouge lit un relief plus doux et une ombre plus large
 vec3 nl=vec3(dot(mix(n2,N,.55),L),dot(mix(n1,n2,.5),L),dot(mix(n0,n1,.6),L));
 vec3 d=vec3(texture(uDiff,vec2(nl.r*.5+.5,cr)).r,texture(uDiff,vec2(nl.g*.5+.5,cr)).g,texture(uDiff,vec2(nl.b*.5+.5,cr)).b);
 vec3 po=vP+N*.05;float s0=ombre(po,.05,.0012,10),s1=ombre(po,.34*uDiffus,.004,14);vec3 om=vec3(s1,mix(s0,s1,.28),s0);
 vec3 sol=uSolC*d*om;
 // oreilles et ailes du nez : la lumière traverse
 vec3 tr=exp(-vC.z*vec3(1.5,5.5,8.5))*uSolC*pow(clamp(dot(-N,L)*.6+.4,0.,1.),1.5)*.55*uDiffus*smoothstep(.12,.5,vC.x);
 vec3 nb=normalize(mix(n1,vL,.45));vec3 amb=ciel(nb)*rebonds(ao,c*1.3+vec3(.06,0.,0.));
 amb+=uRenvoi*clamp(.35-N.y*.75,0.,1.)*smoothstep(4.,-9.,vP.y)*(.35+.65*ao);
 vec3 o=c*(sol+amb+tr);
 // brillance : deux lobes, sueur, rugosité élargie quand le relief n'est plus lisible
 float nv=clamp(dot(n0,V),.02,1.);vec3 dx=dFdx(n0),dy=dFdy(n0);float r=m0.z*uHuile,a=r*r;a=clamp(sqrt(a*a+min((dot(dx,dx)+dot(dy,dy))*.25,.10)+.006*min(lod,4.)),.02,1.);r=sqrt(a);
 vec3 H=normalize(L+V);float nh=clamp(dot(n0,H),0.,1.),nL=clamp(dot(n0,L),0.,1.),vh=clamp(dot(V,H),0.,1.),F=.028+.972*pow(1.-vh,5.);
 float sp=(ggx(nh,a)*.78+ggx(nh,a*.42)*.22)*vis(nL,nv,a)*F*nL*s0*smoothstep(0.,.25,dot(N,L));
 vec3 R=reflect(-V,n0);vec2 e=dfg(r,nv);float so=clamp(pow(nv+ao,exp2(-16.*a-1.))-1.+ao,0.,1.)*smoothstep(-.35,.45,dot(R,vL));
 o+=uSolC*sp+reflet(R,r)*(.034*e.x+e.y)*so*1.2;
 // duvet à contre-jour
 o+=(ciel(N)*.5+uSolC*.16*clamp(dot(N,L)*.6+.4,0.,1.)*s1)*c*pow(1.-clamp(dot(N,V),0.,1.),3.5)*.55*ao;
 oC=vec4(ton(o),1.);}`.replace('void main()', /* glsl */ `float textureQueryLod_(vec2 u){vec2 s=vec2(textureSize(uRelief,0));vec2 a=dFdx(u)*s,b=dFdy(u)*s;return .5*log2(max(dot(a,a),dot(b,b)));}
void main()`)};
export const OEIL = {s: /* glsl */ `
in vec3 position;in vec2 creux;uniform mat4 projectionMatrix,viewMatrix;uniform vec4 uGlobe[2];uniform mat3 uRegard[2];out vec3 vP,vQ;out vec2 vC;
void main(){int i=int(creux.x+.5);vec4 g=uGlobe[i];vec3 q=position*uRegard[i];float r=length(q.xy)*g.w,R=g.w;float h=sqrt(R*R-.36),cz=h-.529;float k=R;if(q.z>0.&&r<.62){float s=q.z*cz;k=mix(R,s+sqrt(max(s*s-cz*cz+.64,0.)),smoothstep(.62,.56,r));}
 vP=g.xyz+position*k;vQ=q*k;vC=creux;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, f: TRONC + /* glsl */ `
in vec3 vP,vQ;in vec2 vC;out vec4 oC;uniform sampler2D uIris,uBlanc;uniform mat3 uRegard[2];uniform vec4 uGlobe[2];uniform float uPupille,uIntensite;
void main(){int i=int(vC.x+.5);float R=uGlobe[i].w,h=sqrt(R*R-.36),cz=h-.529,r=length(vQ.xy);vec3 V=normalize(uCam-vP),L=uSol;mat3 M=uRegard[i];
 vec3 ns=normalize(vQ),nc=normalize(vQ-vec3(0.,0.,cz));float k=smoothstep(.66,.56,r)*step(0.,vQ.z);vec3 nq=normalize(mix(ns,nc,k));vec3 n=M*nq;
 vec3 b=texture(uBlanc,vQ.xy/R*.5+.5).rgb*.38;vec3 v=V*M,l=L*M;
 // iris en creux : rayon réfracté par la cornée jusqu'au plan de l'iris
 vec3 t=refract(-v,nq,1./1.336);float zi=h-.10,u=(zi-vQ.z)/min(t.z,-.15);vec2 p=(vQ+t*u).xy;float q=length(p)/.60;vec3 c=texture(uIris,p/.60*.5+.5).rgb*uIntensite;
 float pu=smoothstep(uPupille-.03,uPupille+.035,q+.012*sin(atan(p.y,p.x)*5.));c*=pu;
 float s0=ombre(vP+n*.03,.05,.0012,10),s1=ombre(vP+n*.03,.16,.002,12);float ao=vC.y*vC.y*.85+vC.y*.1,cil=mix(.28,1.,smoothstep(.25,.86,vC.y));s0*=cil;s1*=cil;
 float nl=clamp(dot(ns,l),0.,1.),w=clamp((dot(ns,l)+.25)/1.25,0.,1.);
 // la cornée concentre le soleil du côté opposé de l'iris
 float ca=.30+1.0*pow(clamp(dot(normalize(vec3(p,.25)),-normalize(vec3(l.xy,-.35))),0.,1.),2.);
 vec3 amb=ciel(normalize(n+vec3(0.,.15,0.)))*ao;vec3 om=vec3(s1,mix(s0,s1,.5),mix(s0,s1,.3));
 vec3 oi=c*(uSolC*w*ca*s1+amb*.75);vec3 ob=b*(uSolC*mix(vec3(nl),vec3(w),vec3(.8,.45,.35))*om+amb*vec3(1.03,.98,.95));
 float li=smoothstep(.505,.64,r);vec3 o=mix(oi,ob,li);o*=1.-.45*exp(-pow((r-.585)/.045,2.))*step(0.,vQ.z);
 // film de larme
 vec3 nf=normalize(n+(1.-k)*.045*vec3(sin(vQ.x*41.+sin(vQ.y*23.)*2.),sin(vQ.y*47.+sin(vQ.x*31.)),0.));vec3 H=normalize(L+V);float nv=clamp(dot(nf,V),.03,1.),vh=clamp(dot(V,H),0.,1.),a=mix(.10,.032,k);float F=.025+.975*pow(1.-vh,5.);
 float sp=min(ggx(clamp(dot(nf,H),0.,1.),a)*vis(max(dot(nf,L),0.),nv,a)*F*max(dot(nf,L),0.),14.);vec3 Rr=reflect(-V,nf);float oc=smoothstep(.15,.75,vC.y)*mix(.35,1.,smoothstep(.95,.35,Rr.y));
 o+=uSolC*sp*s0+reflet(Rr,mix(.16,.03,k))*(.025+.975*pow(1.-nv,5.)*.6)*oc*1.3;
 oC=vec4(ton(o),1.);}`};
// Bord humide : bourrelet de larme au ras de la paupière, seulement des reflets.
export const LARME = {s: /* glsl */ `
in vec3 position,normal;uniform mat4 projectionMatrix,viewMatrix;out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position+normal*.006,1.);}`, f: TRONC + /* glsl */ `
in vec3 vP,vN;out vec4 oC;void main(){vec3 n=normalize(vN),V=normalize(uCam-vP),H=normalize(uSol+V);n=dot(n,V)<0.?-n:n;float nv=clamp(dot(n,V),.05,1.),s=ombre(vP+n*.04,.05,.0015,6);float f=.03+.97*pow(1.-nv,5.);
 vec3 o=uSolC*s*min(ggx(clamp(dot(n,H),0.,1.),.11)*.05,3.)+reflet(reflect(-V,n),.12)*f*1.3;oC=vec4(max(ton(o)-ton(vec3(0.)),0.)*.38,1.);}`};
// Brins : un ruban face à la caméra par poil ; la courbe (quatre points, frisure) est tracée par la carte graphique.
const COURBE = /* glsl */ `
in vec2 position;in vec3 p0,p1,p2,p3,nr;in vec4 g;in vec2 h;
vec3 lieu(float t){float s=1.-t;vec3 p=s*s*s*p0+3.*s*s*t*p1+3.*s*t*t*p2+t*t*t*p3;if(g.y>0.){vec3 a=normalize(p3-p0+1e-5),b=normalize(cross(a,abs(a.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),c=cross(a,b);float w=t*g.z*6.2831853+g.w*40.;p+=(b*cos(w)+c*sin(w)-b*cos(g.w*40.)-c*sin(g.w*40.))*g.y*smoothstep(0.,.25,t);}return p;}`;
export const BRIN = {s: COURBE + /* glsl */ `
uniform mat4 projectionMatrix,viewMatrix;uniform vec3 uCam;uniform float uPixel,uEpais,uGros,uRas;out vec3 vP,vT,vN;out vec4 vD;out float vX;
void main(){float t=position.x;vec3 p=lieu(t),q=lieu(min(t+.02,1.)),o=lieu(max(t-.02,0.));vec3 T=normalize(q-o+1e-6),V=uCam-p;float d=length(V);vec3 S=normalize(cross(T,V)+1e-6);float r=g.x*uGros*mix(1.,uEpais,t),px=uPixel*d,w=max(r,px*.27);if(fract(g.w*13.37)>(r/w+.02)*mix(1.,.12+.88*smoothstep(.05,.6,dot(nr,V)/d),uRas))w=0.;
 p+=S*position.y*w;vP=p;vT=T;vN=nr;vX=position.y;vD=vec4(t,0.,g.w,h.x);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, f: TRONC + /* glsl */ `
in vec3 vP,vT,vN;in vec4 vD;in float vX;out vec4 oC;uniform vec3 uTeinte,uPointe;uniform float uBrille,uRacine;
void main(){float e=fract(vD.z*57.31);
 vec3 T=normalize(vT),N=normalize(vN),V=normalize(uCam-vP),L=uSol;vec3 c=mix(uTeinte,uPointe,vD.x*.7+e*.3)*(.65+.7*e);
 float s=ombre(vP+N*.02,.09,.0022,7);float tl=dot(T,L),tv=dot(T,V),sl=sqrt(max(1.-tl*tl,0.)),sv=sqrt(max(1.-tv*tv,0.));
 float w=clamp(dot(N,L)*.7+.3,0.,1.);float ao=vD.w*mix(uRacine,1.,smoothstep(0.,.8,vD.x));
 float sh=(e-.5)*.14;float c1=sl*sv-(tl+.07+sh)*(tv+.07+sh),c2=sl*sv-(tl-.13+sh)*(tv-.13+sh);
 vec3 sp=vec3(.055)*pow(clamp(c1,0.,1.),90.)+c*.9*pow(clamp(c2,0.,1.),22.);
 vec3 Q=normalize(V-T*tv);vec3 o=uSolC*s*(c*sl*w*.62+sp*uBrille*smoothstep(-.2,.35,dot(N,L)))+ao*(c*ciel(N)*.9+reflet(normalize(reflect(-V,normalize(mix(Q,N,.55)))),.55)*.035*uBrille*(.3+c*4.));
 oC=vec4(ton(o),1.);}`};
export const TISSU = {s: TETE_S, f: TRONC + /* glsl */ `
in vec3 vP,vN,vT,vL,vC;in vec2 vU;out vec4 oC;uniform sampler2D uMaille;uniform vec3 uFond,uCol;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(!gl_FrontFacing)N=-N;vec3 T=normalize(vT-N*dot(vT,N)),B=cross(N,T),L=uSol;
 float col=step(.5,vC.y),co=vU.x*28.6;vec4 m=texture(uMaille,vU/1.2);vec2 fw=fwidth(vU)*8.;float net=1.-smoothstep(.13,.44,max(fw.x,fw.y));m=mix(vec4(.5,.5,.55,1.),m,net);vec2 g=(m.xy*2.-1.)*1.15;float cs=fwidth(vC.z)+1e-4,co2=exp(-pow(vC.z/max(.07,cs),2.)),pi=(smoothstep(.10,.14,vC.z)*smoothstep(.30,.24,vC.z));m.z-=co2*.9*min(1.,.07/cs)+pi*.35*step(.45,fract((vU.x+vU.y)*3.2))*(1.-smoothstep(.02,.1,cs));if(col>.5){float fi=1.-smoothstep(.5,1.6,fwidth(co));g=vec2(-sin(co)*.55*fi,0.);m.z=mix(.65,.5+.5*cos(co),fi);}vec3 n=normalize(N+T*g.x+B*g.y);
 vec3 c=mix(uFond,uCol,col)*(.74+.36*m.z);float s=ombre(vP+N*.06,.10,.002,10),nl=dot(n,L),ao=vC.x,nv=clamp(dot(n,V),.03,1.);
 vec3 o=c*(uSolC*clamp((nl+.12)/1.12,0.,1.)*s*.96+ciel(normalize(mix(n,vL,.4)))*ao);
 vec3 H=normalize(L+V);o+=uSolC*s*clamp(nl,0.,1.)*(ggx(clamp(dot(n,H),0.,1.),.55)*.03*.5+pow(1.-clamp(dot(n,H),0.,1.),2.)*.05*(c+.04));o+=reflet(reflect(-V,n),.6)*ao*(.02+.18*pow(1.-nv,4.))*.5*(c*.6+.4)*(.5+.5*m.z);
 oC=vec4(ton(o),1.);}`};
export const FOND = {s: /* glsl */ `
in vec3 position;uniform mat4 projectionMatrix,viewMatrix;out vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`, f: TRONC + /* glsl */ `
in vec3 vD;out vec4 oC;uniform sampler2D uFond;void main(){vec3 d=normalize(vD);vec2 u=vec2(atan(d.x,d.z)/6.2831853+.5,1.-acos(d.y)/3.14159265);vec3 c=textureLod(uFond,u,0.).rgb;oC=vec4(ton(c*c*2.),1.);}`};
// Passe d'ombre : maille nue, et brins grossis au texel.
export const OMBRE = {s: /* glsl */ `in vec3 position;uniform mat4 uOmbM;void main(){gl_Position=uOmbM*vec4(position,1.);}`, f: /* glsl */ `precision highp float;void main(){}`};
export const OMBREBRIN = {s: COURBE + /* glsl */ `uniform mat4 uOmbM;uniform vec3 uSol;uniform float uEpais;void main(){float t=position.x;vec3 p=lieu(t),T=normalize(lieu(min(t+.02,1.))-lieu(max(t-.02,0.))+1e-6);p+=normalize(cross(T,uSol)+1e-6)*position.y*max(g.x,.0125);gl_Position=uOmbM*vec4(p,1.);}`, f: OMBRE.f};
