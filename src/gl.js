// Coordinates everywhere outside this file: x in 0..aspect, y in 0..1 pointing down, already mirrored like a mirror.
const HEAD = '#version 300 es\nprecision highp float;\n';
const FULL = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1);} `;

const BOLT_V = HEAD + `
layout(location=0) in vec4 seg; layout(location=1) in vec3 props; // width, intensity, layer
uniform float uAspect; out vec2 p; flat out vec4 s; flat out vec3 pr;
void main(){
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  vec2 d=seg.zw-seg.xy; float l=length(d); d=l>1e-6?d/l:vec2(1,0);
  float r=props.x*7.;
  p=(seg.xy+seg.zw)*.5+d*q.x*(l*.5+r)+vec2(-d.y,d.x)*q.y*r; s=seg; pr=props;
  gl_Position=vec4(p.x/uAspect*2.-1.,1.-p.y*2.,0,1);
}`;
const BOLT_F = HEAD + `
in vec2 p; flat in vec4 s; flat in vec3 pr; out vec4 o;
void main(){
  vec2 ab=s.zw-s.xy; float t=clamp(dot(p-s.xy,ab)/max(dot(ab,ab),1e-9),0.,1.);
  float d=length(p-s.xy-ab*t)/pr.x;
  float i=pr.y*(exp(-d*d*1.2)*2.6+exp(-d*.75)*.34*smoothstep(7.,3.,d));
  o=vec4(pr.z<.5?i:0., pr.z>.5&&pr.z<1.5?i:0., pr.z>1.5?i:0., 1.);
}`;
const NOISE = `
float h21(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;
// The energy buffer remembers itself. For fire it also rises, curls and cools, which is what makes real-looking flames.
const FADE_F = HEAD + `in vec2 uv; uniform sampler2D uT; uniform vec3 uK; uniform vec4 uFlow; uniform float uAspect,uDt; out vec4 o;` + NOISE + `
float psi(vec2 p){ return noise(p*4.5-vec2(0,uFlow.w*2.6))+.45*noise(p*11.-vec2(0,uFlow.w*4.6)); }
void main(){
  vec3 c=texture(uT,uv).rgb; float cool=.0015;
  if(uFlow.x>0.){
    vec2 p=vec2(uv.x*uAspect,uv.y); float e=.02, h=max(c.r,c.g);
    vec2 v=vec2(psi(p+vec2(0,e))-psi(p-vec2(0,e)),psi(p-vec2(e,0))-psi(p+vec2(e,0)))/(2.*e)*uFlow.y;
    v.y+=uFlow.x*(.55+.6*min(h,1.5));
    c.rg=texture(uT,uv-v*uDt/vec2(uAspect,1.)).rg;
    cool=uFlow.z*uDt*(.35+1.3*noise(p*9.-vec2(0,uFlow.w*5.)));
  }
  o=vec4(max(c*uK-vec3(cool,cool,.0015),0.),1.);
}`;
const DOWN_F = HEAD + `in vec2 uv; uniform sampler2D uT; out vec4 o;
void main(){ vec2 e=1./vec2(textureSize(uT,0)); vec3 c=vec3(0);
  for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; c+=min(texture(uT,uv+k*e).rgb,vec3(6.)); } o=vec4(c*.25,1.);} `;
const UP_F = HEAD + `in vec2 uv; uniform sampler2D uT; out vec4 o;
void main(){ vec2 e=1./vec2(textureSize(uT,0)); vec3 c=texture(uT,uv).rgb*4.;
  for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; c+=texture(uT,uv+k*e).rgb*2.; }
  c+=texture(uT,uv+vec2(e.x*1.5,0)).rgb+texture(uT,uv-vec2(e.x*1.5,0)).rgb+texture(uT,uv+vec2(0,e.y*1.5)).rgb+texture(uT,uv-vec2(0,e.y*1.5)).rgb;
  o=vec4(c/16.,1.);} `;

const MAIN_F = HEAD + `
in vec2 uv; out vec4 o;
uniform sampler2D uVideo,uMask,uFx,uBloom,uText;
uniform float uAspect,uTime,uDark,uFreeze,uBand,uFlash,uRim;
uniform vec2 uCover,uShake; uniform vec4 uHand[2]; uniform vec3 uCam; // centre xy, zoom
uniform vec4 uShock; uniform vec3 uFace;
uniform vec3 VIOLET,PALE,EMBER,VOID;                        // palette of the current element
uniform int uEl; uniform vec3 uHole,uEclipse; uniform float uFrost,uShatter,uSpike,uShrine,uTwist;
uniform sampler2D uHair; uniform float uGold,uWish; uniform vec3 uHead,uVsM; uniform vec4 uVsA,uVsB; // golden hair, night sky, beam clash
uniform vec3 uBall; uniform vec4 uBeam,uCut[3]; uniform vec2 uBeamSize; // beam: origin, direction. size: width, reach
` + NOISE + `
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
vec2 vid(vec2 p){ vec2 c=(vec2(p.x/uAspect,p.y)-.5)*uCover+.5; return vec2(1.-c.x,c.y); }
float mask(vec2 p,float lod){ return textureLod(uMask,vid(p),lod).r; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 ramp(float i){ if(uEl==1){ i=max(i-.03,0.)*1.15; return vec3(i*1.7,i*i*.78,i*i*i*.26); } return VIOLET*i*1.15+PALE*smoothstep(.35,1.7,i)*i*.9; }

vec4 voro(vec2 p){ // cell id xy, distance, gap to the next cell
  vec2 n=floor(p),f=fract(p),id=vec2(0); float a=9.,b=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),k=n+g; vec2 o=vec2(h21(k),h21(k+71.3)); float d=length(g+o-f);
    if(d<a){ b=a; a=d; id=k; } else if(d<b) b=d; }
  return vec4(id,a,b-a);
}
vec4 blackHole(vec2 d,float R){ // light around it, and how much it hides
  float r=length(d)/R; if(r>6.) return vec4(0);
  float ca=cos(-.32),sa=sin(-.32); vec2 q=mat2(ca,-sa,sa,ca)*d/R; float side=q.x/max(length(q),.01); vec2 k=vec2(q.x,q.y*4.2); float rr=length(k);
  float a2=atan(q.y,q.x)-uTime*2.4, tex=0.;
  for(int i=0;i<2;i++){ float ph=fract(uTime*.22+float(i)*.5), a=atan(k.y,k.x)-ph*9./max(rr,.8)-uTime*.6; // two overlapping swirls, so it never winds up too tight
    tex+=fbm(vec2(cos(a),sin(a))*rr*1.5+vec2(rr*1.4,float(i)*13.))*(1.-abs(2.*ph-1.)); }
  float tex2=fbm(vec2(cos(a2),sin(a2))*2.5+r*5.);
  float hide=smoothstep(1.03,.97,r), front=step(0.,k.y);
  float disk=smoothstep(1.15,1.6,rr)*smoothstep(4.4,1.7,rr)*pow(tex*1.55,2.4)*(1.-hide*(1.-front));
  float arc=smoothstep(1.04,1.14,r)*smoothstep(1.85,1.16,r)*(.35+1.1*tex2);
  float ring=exp(-pow((r-1.07)/.035,2.))*1.6;
  float beam=1.-.45*side;                                   // the side turning towards you is brighter
  float e=(disk*2.1+arc*1.0)*beam+ring+exp(-r*.9)*.12*(1.-hide);
  return vec4(VIOLET*e*.95+PALE*smoothstep(.45,2.2,e)*e*.8, hide*(1.-clamp(disk*front*1.5,0.,1.)));
}
vec3 kiBall(vec2 d,float R){ // a small sun
  float r=length(d)/R, a=atan(d.y,d.x); if(r>9.) return vec3(0);
  float boil=fbm(d/R*2.2+vec2(uTime*1.3,-uTime*2.1)), edge=1.+.10*(boil-.5);
  float body=smoothstep(edge,edge-.35,r), halo=exp(-max(r-.8,0.)*1.5)*smoothstep(9.,5.,r);
  float rays=pow(noise(vec2(cos(a),sin(a))*3.2+uTime*vec2(.5,.8))*noise(vec2(cos(a),sin(a))*7.-uTime*.6),1.6)*exp(-r*.42)*smoothstep(.7,1.3,r)*smoothstep(9.,4.,r);
  float shell=exp(-pow((r-edge)/.07,2.));
  if(uEl==7){ float veins=pow(1.-abs(2.*fbm(d/R*3.4+vec2(-uTime*.5,uTime*.8))-1.),5.);        // bigger, calmer, more like a planet
    return VIOLET*(halo*.9+rays*2.2+body*(.55+.5*boil))+PALE*(body*(.16+.75*veins+.45*smoothstep(.7,.0,r))+shell*.8+rays*.4); }
  return VIOLET*(halo*1.1+rays*3.2+body*.5)+PALE*(body*(.75+.9*smoothstep(.9,.0,r))+shell*.5+rays*.7);
}
vec4 rasengan(vec2 d,float R){ // wind wound into a ball
  float r=length(d)/R; if(r>4.) return vec4(0); float e=0.;
  if(r<1.){ vec3 n=vec3(d/R,sqrt(1.-r*r));
    for(int i=0;i<4;i++){ float f=float(i),t=uTime*(7.+f*2.3)*(mod(f,2.)<.5?1.:-1.), c=cos(f*1.1+.4),s=sin(f*1.1+.4);
      vec3 q=vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z); float a=atan(q.z,q.x)+t+q.y*2.5;       // each layer spins on its own axis
      float l=noise(vec2(cos(a)*1.4+f*7.,q.y*9.+sin(a)*1.4)); e+=pow(1.-abs(2.*l-1.),9.)*.85; }
    e*=.45+.55*n.z; }
  float core=exp(-r*r*9.)*1.9, shell=exp(-pow((r-1.)/.045,2.))*1.1, halo=exp(-max(r-1.,0.)*3.)*.45;
  return vec4(VIOLET*(e*1.1+halo+shell+core)+PALE*(e*e*.55+core+shell*.65),smoothstep(1.03,.9,r)*.35);
}
float hairAt(vec2 p){ return texture(uHair,vid(p)).r; }
vec3 golden(float t){ return mix(mix(vec3(.30,.09,.002),vec3(.95,.46,.02),smoothstep(.05,.38,t)),vec3(1.,.74,.14),smoothstep(.35,.62,t))+vec3(.5,.5,.42)*smoothstep(.62,.95,t); }
vec2 ray(vec2 d,vec2 dir,float width,float tip){ // coloured light, white light
  float al=dot(d,dir), pe=d.x*dir.y-d.y*dir.x;
  float W=width*(1.+.22*(noise(vec2(al*7.-uTime*22.,1.))-.5)+.35*exp(-max(al,0.)*9.)+.10*al);
  float over=max(max(-al,al-tip),0.), q=length(vec2(pe,over))/W;                       // a capsule from your hands outwards
  float run=noise(vec2(al*4.-uTime*26.,pe/W*5.)), core=smoothstep(.95,.35,q+.25*(run-.5)), halo=exp(-max(q-.7,0.)*1.6);
  float coil=exp(-pow((pe/W-.95*sin(al*16.-uTime*24.))/.10,2.))*step(0.,al)*step(al,tip);
  return vec2(halo*1.35+core,core*(1.1+.7*run)+coil*.8);
}
vec3 duel(vec2 p,vec4 s,vec3 c,vec3 pale){ // one player's ball, and beam up to the point where the two meet
  vec3 a=vec3(0); vec2 d=p-s.xy;
  if(s.z>.002){ float r=length(d)/s.z, e=1.+.12*(noise(d/s.z*3.+uTime*vec2(2,-3))-.5), b=smoothstep(e,e-.4,r); a+=c*(exp(-max(r-.8,0.)*1.5)*1.1+b*.5)+pale*b*(.8+.7*smoothstep(.9,0.,r)); }
  if(s.w>.002){ vec2 t=uVsM.xy-s.xy; float L=length(t); vec2 b=ray(d,t/max(L,.001),s.w,L); a+=c*b.x*1.1+pale*b.y*.42; }
  return a;
}
float orb(vec2 q,float seed){
  if(uEl==8||uEl==9) return exp(-dot(q,q)*6.)*.4*step(float(uEl),8.5);
  if(uEl==4||uEl==5||uEl==7) return 0.;
  if(uEl==6){ float r=length(q); return exp(-r*r*7.)*.35; }
  if(uEl==1){ return exp(-dot(q,q)*9.)*.3; }
  if(uEl==3) return 0.;
  if(uEl==2){ float r=length(q); if(r>1.3) return 0.; vec4 c=voro(q*3.2+seed+uTime*.12);
    return (smoothstep(.09,.0,c.w)*.55+h21(c.xy+floor(uTime*3.))*.22)*smoothstep(1.05,.25,r)+exp(-r*r*14.)*.7; } // ridged, twisting filaments held in a ball
  float r=length(q); if(r>1.6) return 0.;
  float a=1.7*(1.-r)+uTime*2.2; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  vec2 w=vec2(fbm(q*2.2+uTime*1.7+seed),fbm(q*2.2-uTime*1.4+7.+seed));
  float n=1.-abs(2.*fbm(q*2.6+w*2.4)-1.);
  float fil=pow(clamp(n,0.,1.),14.);
  return fil*1.35*smoothstep(1.25,.2,r)+exp(-r*r*16.)*.8+exp(-r*r*2.5)*.10;
}

void main(){
  vec2 scr=vec2(uv.x*uAspect,1.-uv.y);                       // screen space
  vec2 p=(scr-uCam.xy)/uCam.z+uCam.xy+uShake;                // world space
  vec2 sd=p-uShock.xy; float sl=length(sd)+1e-5, ring=exp(-pow((sl-uShock.z)/.055,2.))*uShock.w;
  p-=sd/sl*ring*.09;
  vec4 crack=vec4(0); float broke=0.;
  if(uShatter>.004){ crack=voro(scr*3.4+3.7); p+=(vec2(h21(crack.xy+5.),h21(crack.xy+9.))-.5)*uShatter*.22; broke=smoothstep(.022,.0,crack.w)*uShatter; }
  float gash=0.;
  for(int i=0;i<3;i++){ vec4 c=uCut[i]; if(abs(c.w)<.0006) continue;   // the picture really is cut: both sides slide along the wound
    float s=dot(scr-vec2(uAspect*.5,.5),c.xy)-c.z; p+=vec2(-c.y,c.x)*sign(s)*c.w; gash+=smoothstep(.0045,.0,abs(s))*min(abs(c.w)*30.,1.); }
  if(uTwist>.003){ vec2 d=p-uBall.xy; float an=uTwist*exp(-dot(d,d)*5.); p=uBall.xy+mat2(cos(an),-sin(an),sin(an),cos(an))*d; }
  vec2 world=p;
  float frost=0.; vec4 cr=vec4(0);
  if(uFrost>.01){ // frost creeps in from the edges of the glass
    float ed=min(min(scr.x,uAspect-scr.x),min(scr.y,1.-scr.y)); cr=voro(scr*30.+fbm(scr*9.)*4.);
    vec2 fw=scr*8.+vec2(fbm(scr*5.),fbm(scr*5.+4.))*3.; float fern=pow(1.-abs(2.*fbm(fw)-1.),4.);
    frost=smoothstep(0.,.24,uFrost*.21-ed+(fern-.35)*.24*uFrost); cr.w=max(fern,smoothstep(.10,.0,cr.w)*.55);
    p+=(vec2(h21(cr.xy),h21(cr.xy+3.))-.5)*.022*frost;
  }
  if(uHole.z>.002){ vec2 d=p-uHole.xy; float r=length(d)+1e-4,b=uHole.z*uHole.z*2.3/r,an=1.1*uHole.z*uHole.z/(r*r+uHole.z*uHole.z*.4);
    d*=1.-min(b/r,1.9); d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; p=uHole.xy+d; }
  vec2 fuv=vec2(world.x/uAspect,1.-world.y);
  if(uEl==1){ vec3 hb=texture(uBloom,fuv-vec2(0,.06)).rgb; p+=(vec2(noise(world*vec2(26,15)+vec2(0,uTime*7.)),noise(world*vec2(20,13)+vec2(9,uTime*6.)))-.5)*.02*min(hb.r+hb.g,1.); }

  // --- the room and you ---
  float m=smoothstep(.35,.7,mask(p,0.));
  vec2 e=vec2(.014,0);
  vec2 g=vec2(mask(p+e.xy,3.5)-mask(p-e.xy,3.5), mask(p+e.yx,3.5)-mask(p-e.yx,3.5));
  float ab=(.0012+.010*ring+.006*uFlash)*(uDark*.6+ring+uFlash);
  vec2 away=normalize(p-vec2(uAspect*.5,.5)+1e-4)*ab;
  float m0=m; vec2 bp=p;
  if(uEclipse.z>.004){ vec2 d=p-uEclipse.xy; float r2=dot(d,d)+1e-4; bp=mix(uEclipse.xy+d*(1.-min(uEclipse.z*uEclipse.z*1.5/r2,1.9)),p,m); }
  p=bp;
  vec3 v=lin(vec3(texture(uVideo,vid(p+away)).r,texture(uVideo,vid(p)).g,texture(uVideo,vid(p-away)).b));
  float lum=dot(v,vec3(.25,.6,.15));
  float lx=dot(textureLod(uVideo,vid(p+e.xy*.35),1.).rgb,vec3(.333))-dot(textureLod(uVideo,vid(p-e.xy*.35),1.).rgb,vec3(.333));
  float ly=dot(textureLod(uVideo,vid(p+e.yx*.35),1.).rgb,vec3(.333))-dot(textureLod(uVideo,vid(p-e.yx*.35),1.).rgb,vec3(.333));
  // Fake surface: the silhouette puffs up, brightness adds small relief.
  vec3 N=normalize(vec3(-g*3.2-vec2(lx,ly)*1.1,.75));

  vec3 cool=mix(v,lum*vec3(.55,.5,1.25),uDark*.75);
  vec3 col=cool*mix(1.,mix(.035,.20,m),uDark);
  vec3 alb=mix(v,vec3(lum),.45)+.012;
  for(int i=0;i<2;i++){ if(uHand[i].z<.01) continue;
    vec3 L=vec3(uHand[i].xy-p,.16); float d2=dot(L,L);
    float at=uHand[i].z*(.11/(.02+d2));
    float df=max(dot(N,normalize(L)),0.);
    col+=alb*mix(VIOLET,PALE,.34)*at*mix(.16,.05+1.0*df*df,m);
  }
  float edge=smoothstep(.15,.9,length(g)*1.7)*m;
  col+=mix(VIOLET,PALE,.55)*edge*uRim*(.35+.65*smoothstep(.5,-.6,normalize(g+1e-5).y*-1.));

  // --- behind you ---
  if(uEclipse.z>.004){ vec4 bh=blackHole(world-uEclipse.xy,uEclipse.z); col=mix(col,col*(1.-bh.a)+bh.rgb,1.-m); }
  if(uShrine>.01){
    float S=min(1.,uAspect*.72); vec2 q=vec2(world.x-uAspect*.5,1.02-world.y)/S; q.y+=(1.-uShrine)*.5; float ax=abs(q.x);
    float moon=smoothstep(.325,.318,length(q-vec2(0,.60)));
    vec3 sky=VIOLET*(.05+.42*exp(-3.2*length(q-vec2(0,.6))))*(.45+1.1*fbm(q*3.+vec2(uTime*.12,-uTime*.05)))+moon*(VIOLET*.95+PALE*.10*fbm(q*7.));
    float roof=.80+.16*q.x*q.x, gate=0.;
    gate=max(gate,step(abs(ax-.50-.05*(.8-q.y)),.036)*step(q.y,roof));               // pillars
    gate=max(gate,step(abs(q.y-.665),.022)*step(ax,.64));                              // lower beam
    gate=max(gate,step(abs(q.y-roof-.03),.036)*step(ax,.76+.25*(q.y-roof)));           // curved top
    gate=max(gate,step(ax,.028)*step(.66,q.y)*step(q.y,roof));
    sky=mix(sky,VOID*.4+VIOLET*.05*smoothstep(.3,.9,q.y),gate);
    col=mix(col,sky,uShrine*(1.-m)*.96); }
  if(uWish>.01){ // a night sky behind you
    vec2 g2=scr*34., id=floor(g2); float s1=h21(id); vec2 sp=fract(g2)-vec2(.3+.4*h21(id+3.),.3+.4*h21(id+7.));
    float st=step(.86,s1)*exp(-dot(sp,sp)*180.)*(.5+.5*sin(uTime*(2.+5.*h21(id+1.))+s1*40.));
    vec3 sky=VOID*1.2+VIOLET*(.015+.06*(1.-scr.y))*(.35+1.2*fbm(scr*2.6+uTime*.03))+PALE*st*1.4;
    col=mix(col,sky,uWish*(1.-m)*.96); }
  if(uGold>.01){ // the aura: your outline, burning upwards
    float n=fbm(vec2(world.x*6.,world.y*3.5+uTime*3.2)), n2=noise(vec2(world.x*14.,world.y*7.+uTime*6.)), a=0.;
    for(int i=0;i<4;i++){ float f=float(i); a=max(a,mask(p+vec2((n-.5)*.08,f*.055*(.5+n)),4.2)*(1.-f*.17)); }
    float au=smoothstep(.22,.85,a+(n-.5)*.55+(n2-.5)*.25)*(1.-m);
    col+=(vec3(1.,.42,.02)*au*.95+vec3(1.,.85,.4)*au*au*au*.6+vec3(1.,.6,.12)*edge*.5)*uGold; }
  if(uSpike>.01){ // ice bursting out of the floor
    for(int i=0;i<15;i++){ float f=float(i),h1=h21(vec2(f,3.)),h2=h21(vec2(f,8.));
      float x=(f+.5+(h1-.5)*.8)/15.*uAspect, off=x/uAspect-.5, H=(.28+.55*h2+.5*abs(off))*uSpike, t=(1.06-world.y)/H; if(t<0.||t>1.) continue;
      float w=(.045+.055*h1)*(1.-t), dx=world.x-(x+off*H*1.1*t); if(abs(dx)>w) continue;
      float u=dx/w, ridge=.25*(h2-.5), lit=u<ridge?.32:.85; lit*=.55+.6*t+.35*noise(vec2(u*3.+f,t*14.));
      vec3 ice=VIOLET*lit*.75+PALE*pow(lit,2.)*.55+PALE*smoothstep(.88,1.,abs(u))*.9+PALE*smoothstep(.08,.0,abs(u-ridge))*.5;
      col=mix(col,ice,.9*(1.-m)); } }

  // --- energy ---
  vec3 fx=texture(uFx,fuv).rgb, bl=texture(uBloom,fuv).rgb;
  if(uEl==1) bl*=.55;
  float back=1.-m0;
  float E=fx.r+fx.g*back, G=bl.r+bl.g*mix(.3,1.,back); G=G/(1.+G*.55);   // white stays in the cores, glow stays violet
  col+=ramp(E)+mix(VIOLET,PALE,.12)*G*.62;
  col+=EMBER*(fx.b*1.5+bl.b*.8)+PALE*smoothstep(.8,2.,fx.b)*.8;
  for(int i=0;i<2;i++) if(uHand[i].z>.01){ vec2 q=(p-uHand[i].xy)/uHand[i].w; col+=ramp(orb(q,float(i)*9.)*min(uHand[i].z,1.3)); }

  // --- time stops: ink and light ---
  if(uFreeze>0.){
    vec2 r=p-uFace.xy; float an=atan(r.y,r.x), rays=smoothstep(.62,.9,noise(vec2(an*22.,floor(uTime*14.))))*smoothstep(.25,1.1,length(r));
    vec3 bg=VOID+VIOLET*rays*.55;
    vec4 kan=texture(uText,vec2(uv.x,(1.-uv.y)*.5)); bg+=VIOLET*kan.a*.42;
    float l2=sqrt(lum), tone=smoothstep(.36,.42,l2)*.5+smoothstep(.62,.68,l2)*.5;
    vec3 ink=mix(VOID*1.5,mix(VIOLET*.55,PALE,tone),smoothstep(.2,.26,l2)*.35+tone*.65);
    vec3 fr=mix(bg,ink,m);
    float mk=mask(p,1.); fr+=PALE*2.2*(1.-smoothstep(.05,.42,abs(mk-.5)))+VIOLET*(smoothstep(0.,.5,mask(p,4.))*(1.-m))*1.3;
    float en=0.; for(int i=0;i<2;i++) if(uHand[i].z>.01) en+=orb((p-uHand[i].xy)/uHand[i].w*1.25,float(i)*9.);
    fr+=ramp(en*1.3+fx.r*.9);
    col=mix(col,fr,uFreeze);
  }
  if(uGold>.01&&uHead.z>.01){ // real hair, turned gold and standing on end
    float S=uHead.z, ph=(p.x-uHead.x)/S, up=0., h=smoothstep(.35,.65,hairAt(p)), rise=(uHead.y-p.y)/S;
    float fan=ph/(1.+.45*max(rise,0.)), H=0., f0=1.;                                // locks fan out from the head, two rows overlapping
    for(int j=0;j<2;j++){ float cell=fan*(3.4+1.7*float(j))+.5+.37*float(j), c0=floor(cell), f=abs(fract(cell)-.5)*2., len=.55+.45*h21(vec2(c0,4.+float(j)));
      float hj=(.34+.66*pow(1.-f,.85))*len*(j==0?.80:.58); if(hj>H){ H=hj; f0=f; } }
    H*=S*exp(-fan*fan*2.2)*smoothstep(.15,.7,rise)*(.96+.04*sin(uTime*8.+fan*9.))*uGold;
    if(H>.002&&abs(ph)<1.5) for(int i=0;i<12;i++){ float k=(float(i)+h21(gl_FragCoord.xy))/12.; up=max(up,smoothstep(.35,.6,hairAt(p+vec2(-ph*.45,1.)*H*k))); }
    float near=dot(textureLod(uVideo,vid(p),0.).rgb,vec3(.333)), wide=dot(texture(uVideo,vid(p+vec2(.012,0))).rgb+texture(uVideo,vid(p-vec2(.012,0))).rgb,vec3(.1667));
    float strand=noise(vec2(fan*46.,rise*2.5))*.6+noise(vec2(fan*110.,rise*4.))*.4, real=clamp(.34+near*.7+(near-wide)*.8,0.,1.);
    float tone=mix(strand*.95+.10-.25*f0*f0,real*.45+strand*.52,h*.8);                                          // your own strands, where there are any
    col=mix(col,golden(tone)*(1.-.18*uDark),max(h,up*(1.-m0))*min(uGold*1.2,1.)); }
  if(frost>0.){ float spk=pow(h21(cr.xy+floor(uTime*2.)),14.); vec3 fc=VIOLET*.10+PALE*(dot(col,vec3(.33))*.55+.03+.34*cr.w+spk*.45); col=mix(col,fc,frost*.8); }
  col+=PALE*broke*1.3;
  if(uHole.z>.002){ vec4 bh=blackHole(world-uHole.xy,uHole.z); col=col*(1.-bh.a)+bh.rgb; }
  if(uTwist>.003){ vec2 d=world-uBall.xy; float r=length(d)+1e-4,a=atan(d.y,d.x);      // the wind it throws off
    float arm=pow(.5+.5*cos(a*4.+log(r)*7.+uTime*17.),7.)*(.4+.9*noise(vec2(a*3.,r*9.-uTime*7.)))*exp(-r*1.7)*smoothstep(uBall.z*.8,uBall.z*2.,r);
    col+=(VIOLET*1.2+PALE*.7)*arm*min(uTwist,1.4)*(1.-.55*m0); }
  if(uBall.z>.002){ if(uEl==4) col+=kiBall(world-uBall.xy,uBall.z); else if(uEl==7) col+=kiBall(world-uBall.xy,uBall.z)*(1.-.88*m0); else { vec4 b=rasengan(world-uBall.xy,uBall.z); col=col*(1.-b.a)+b.rgb; } }
  if(uBeamSize.x>.002){
    vec2 b=ray(world-uBeam.xy,uBeam.zw,uBeamSize.x,uBeamSize.y); col+=VIOLET*b.x+PALE*b.y; }
  if(uVsA.z+uVsB.z>.004){
    col+=duel(world,uVsA,vec3(.04,.27,1.),vec3(.78,.93,1.))+duel(world,uVsB,vec3(1.,.13,.02),vec3(1.,.80,.55));
    if(uVsM.z>.01){ vec2 d=world-uVsM.xy; float r=length(d)/(.10*uVsM.z), a=atan(d.y,d.x); vec2 k=vec2(cos(a),sin(a));  // where they grind together
      float rays=pow(noise(k*4.+uTime*vec2(3,-4))*noise(k*9.-uTime*5.),1.5)*exp(-r*.35)*4.;
      col+=vec3(1.,.95,.9)*(exp(-r*r*2.2)*2.+rays*.7)+vec3(.6,.3,1.)*exp(-r*1.1)*.5; } }
  col+=PALE*gash*2.2;
  if(uBand>0.){ // the cut-in: your eyes, slashed across the screen
    vec2 c=vec2(uAspect*.5,.5), q=scr-c; float sl2=.13; float y=q.y+q.x*sl2;
    float half_=.155*min(uBand*1.0,1.), grow=smoothstep(0.,1.,uBand);
    float x=q.x/uAspect+.5;
    float reveal=step(x,grow*1.3);
    float inside=step(abs(y),half_)*reveal;
    float zoom=uFace.z*1.02/.31;                             // fit the face to the band
    vec2 fp=uFace.xy+vec2(q.x+(uAspect<1.?0.:uAspect*.20)-(1.-grow)*.5,y)*zoom;
    vec3 fv=lin(texture(uVideo,vid(fp)).rgb); float fl=sqrt(dot(fv,vec3(.3,.55,.15)));
    vec3 face=mix(VOID,mix(VIOLET*.8,vec3(1.),smoothstep(.35,.85,fl)),smoothstep(.10,.5,fl)); face=mix(face,fv*1.5,.30); if(uGold>.01) face=mix(face,golden(fl*1.5),smoothstep(.35,.65,hairAt(fp))*uGold);
    float fm=smoothstep(.35,.7,mask(fp,0.));
    float sp=smoothstep(.70,.95,noise(vec2(q.x*1.3+uTime*16.,y*90.)));
    vec3 bb=mix(VIOLET*.42,PALE,sp*.8);
    vec3 band=mix(bb,face,fm);
    vec4 tx=texture(uText,vec2(uv.x,.5+(1.-uv.y)*.5));
    col=mix(col,band,inside);
    col+=PALE*2.*reveal*(1.-smoothstep(.002,.006,abs(abs(y)-half_)))*step(.02,half_);
    col=mix(col,tx.rgb*tx.rgb,tx.a*smoothstep(.55,.8,uBand));
  }

  col+=mix(VIOLET,vec3(1),.6)*ring*.35;
  col*=1.-uDark*.45*smoothstep(.45,1.1,length((scr-vec2(uAspect*.5,.5))/vec2(uAspect*.62,.62)));
  col=col*(1.+uFlash*2.5)+mix(VIOLET,PALE,uFlash)*uFlash*uFlash*1.5; // overexposure, not fog
  col=mix(col,.6+.4*(1.-exp(-(col-.6)/.4)),step(.6,col));    // soft shoulder, camera picture untouched below it
  col=pow(max(col,0.),vec3(1./2.2));
  col+=(h21(gl_FragCoord.xy+fract(uTime*7.3)*517.)-.5)*.045*uDark;
  o=vec4(col,1.);
}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2. Try a current version of Chrome.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw the effects. Try Chrome on another computer.');
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); const k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    this.bolt = prog(BOLT_V, BOLT_F); this.fade = prog(FULL, FADE_F); this.down = prog(FULL, DOWN_F); this.up = prog(FULL, UP_F); this.main = prog(FULL, MAIN_F);
    this.empty = gl.createVertexArray();
    this.max = 9000; this.segs = new Float32Array(this.max * 7); this.n = 0;
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.segs.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(1, 1);
    this.video = this.tex(); this.mask = this.tex(true); this.hair = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)); this.texts = new Map(); this.move = null;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  tex(mip) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  target(w, h) {
    const gl = this.gl, t = this.tex(), f = gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h };
  }
  resize(w, h) {
    const gl = this.gl;
    this.canvas.width = w; this.canvas.height = h; this.aspect = w / h;
    for (const r of [...(this.fx || []), ...(this.mips || [])]) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); }
    this.fx = [this.target(w, h), this.target(w, h)];
    this.mips = []; for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(this.target(a, b)); }
    this.clearText();
  }
  clearText() { for (const t of this.texts.values()) this.gl.deleteTexture(t); this.texts.clear(); if (this.move) this.setMove(this.move); }
  setMove(m) { const id = m.id ?? m.key; this.move = m; if (!this.texts.has(id)) this.texts.set(id, this.drawText(m)); this.text = this.texts.get(id); }
  // Top half: the kanji behind you. Bottom half: the move name on the cut-in band.
  drawText(move) {
    const w = this.canvas.width, h = this.canvas.height, c = new OffscreenCanvas(w, h * 2), g = c.getContext('2d'), a = w / h;
    const F = '"Dela Gothic One"'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = `${a < 1 ? w * .62 : Math.min(h * .62, w * .27)}px ${F}`;
    const tall = a < 1;
    g.fillText(move.kanji[0], w * (tall ? .5 : .17), h * (tall ? .17 : .5)); g.fillText(move.kanji[1], w * (tall ? .5 : .83), h * (tall ? .85 : .5));
    g.save(); g.translate(w * .5, h * 1.5); g.rotate(-Math.atan(.13)); g.textAlign = 'right';
    const fs = tall ? w * .15 : Math.min(h * .118, w * .066); g.font = `${fs}px ${F}`; g.letterSpacing = `${-fs * .035}px`;
    g.lineJoin = 'round'; g.lineWidth = fs * .2; g.strokeStyle = move.ink;
    move.name.forEach((s, i) => { const y = (i - .5) * fs * 1.02 + (tall ? h * .155 + fs * 1.25 : 0), x = w * .43 - (1 - i) * fs * .25 - (tall ? y * .13 : 0); g.strokeText(s, x, y); g.fillText(s, x, y); });
    for (let k = 0; k < (move.stars ?? 0); k++) { // rarity
      const r = fs * .24, y = fs * 1.35 + (tall ? h * .155 + fs * 1.25 : 0), x = w * .42 - k * r * 2.3 - (tall ? y * .13 : 0); g.beginPath();
      for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.closePath(); g.lineWidth = fs * .13; g.stroke(); g.fillStyle = move.stars > 4 ? '#ffd23f' : move.stars > 3 ? '#d9a6ff' : '#9fd4ff'; g.fill(); }
    g.restore();
    const gl = this.gl, t = this.tex();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    return t;
  }
  upload(src) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.video); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src.image);
    if (src.mask) { gl.bindTexture(gl.TEXTURE_2D, this.mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, src.mask.width, src.mask.height, 0, gl.RED, gl.UNSIGNED_BYTE, src.mask.data); gl.generateMipmap(gl.TEXTURE_2D); }
    if (src.hair) { gl.bindTexture(gl.TEXTURE_2D, this.hair); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, src.hair.width, src.hair.height, 0, gl.RED, gl.UNSIGNED_BYTE, src.hair.data); }
  }
  seg(ax, ay, bx, by, w, i, layer) {
    if (this.n >= this.max || i < .01) return;
    this.segs.set([ax, ay, bx, by, w, i, layer], this.n++ * 7);
  }
  pass(pr, tex, dst, blend) {
    const gl = this.gl; gl.useProgram(pr.p); gl.bindVertexArray(this.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u.uT, 0);
    if (blend) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render(s, dt) {
    const gl = this.gl, [src, dst] = this.fx;
    gl.useProgram(this.fade.p); gl.uniform3f(this.fade.u.uK, ...s.fade.map(k => Math.exp(-dt * k)));
    gl.uniform4f(this.fade.u.uFlow, ...s.flow, s.uTime); gl.uniform1f(this.fade.u.uAspect, this.aspect); gl.uniform1f(this.fade.u.uDt, dt);
    this.pass(this.fade, src.t, dst);
    if (this.n) {
      gl.useProgram(this.bolt.p); gl.uniform1f(this.bolt.u.uAspect, this.aspect);
      gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.segs, 0, this.n * 7);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); // MAX, so joints never bead
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); this.n = 0;
    }
    this.fx.reverse();
    let t = dst.t; for (const m of this.mips) { this.pass(this.down, t, m); t = m.t; }
    for (let i = this.mips.length - 1; i > 0; i--) this.pass(this.up, this.mips[i].t, this.mips[i - 1], true);

    const { p, u } = this.main; gl.useProgram(p); gl.bindVertexArray(this.empty); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    [[this.video, 'uVideo'], [this.mask, 'uMask'], [dst.t, 'uFx'], [this.mips[0].t, 'uBloom'], [this.text, 'uText'], [this.hair, 'uHair']].forEach(([x, k], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[k], i); });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uAspect, this.aspect);
    for (const k of ['uTime', 'uDark', 'uFreeze', 'uBand', 'uFlash', 'uRim', 'uFrost', 'uShatter', 'uSpike', 'uShrine', 'uTwist', 'uGold', 'uWish']) gl.uniform1f(u[k], s[k]);
    gl.uniform1i(u.uEl, s.uEl); for (const k of ['VIOLET', 'PALE', 'EMBER', 'VOID', 'uHole', 'uEclipse', 'uBall', 'uHead', 'uVsM']) gl.uniform3fv(u[k], s[k]);
    gl.uniform4fv(u.uVsA, s.uVsA); gl.uniform4fv(u.uVsB, s.uVsB);
    gl.uniform4fv(u.uBeam, s.uBeam); gl.uniform4fv(u.uCut, s.uCut); gl.uniform2fv(u.uBeamSize, s.uBeamSize);
    gl.uniform2fv(u.uCover, s.uCover); gl.uniform2fv(u.uShake, s.uShake); gl.uniform4fv(u.uHand, s.uHand);
    gl.uniform3fv(u.uCam, s.uCam); gl.uniform4fv(u.uShock, s.uShock); gl.uniform3fv(u.uFace, s.uFace);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
