// GLSL shared by every material, so the sky, the sea and the metal all agree on the light.
export const COMMON = /* glsl */`
precision highp float;
uniform float uT, uP, uLamp;
uniform vec3 uA, uB, uDisc;        // state weights (light, dark, off): from, to
uniform float uR, uFlash, uBlue;
// In the blue palette every warm light turns to clear daylight or moonlight.
vec3 cool(vec3 c){ float l=dot(c,vec3(.3,.5,.2)); return mix(c, l*vec3(.86,1.02,1.22), uBlue); }
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s; }
// The change of state is a wave. It starts at the horizon and reaches the viewer last.
float front(float k){ return smoothstep(k-.1, k+.1, uP*1.24-.12); }
float nearK(vec3 p){ return 1.-clamp(length(p.xz-cameraPosition.xz)/380., 0., 1.); }
vec3 modeW(vec3 p){ return mix(uA, uB, front(nearK(p))); }
vec3 modeS(vec3 rd){ return mix(uA, uB, front(clamp(acos(clamp(dot(rd, normalize(uDisc)),-1.,1.))*.42, 0., 1.))); }
#define LO mix(vec3(.98,.54,.26), vec3(.36,.66,1.04), uBlue)
#define LZ mix(vec3(.085,.25,.55), vec3(.022,.17,.66), uBlue)
#define DO_ mix(vec3(.008,.028,.088), vec3(.010,.052,.190), uBlue)
#define DZ mix(vec3(.0012,.0028,.010), vec3(.0014,.0062,.030), uBlue)
const vec3 OO = vec3(.50,.53,.57), OZ = vec3(.15,.17,.205);
vec3 horizon(vec3 m){ return m.x*LO + m.y*DO_ + m.z*OO; }
vec3 skyBase(vec3 rd, vec3 m){
  float y = max(rd.y, 0.);
  vec3 c = m.x*mix(LO, LZ, pow(y,.42)) + m.y*mix(DO_, DZ, pow(y,.34)) + m.z*mix(OO, OZ, pow(y,.55));
  float a = max(dot(rd, normalize(uDisc)), 0.);
  c += m.x*cool(vec3(1.,.62,.28))*(pow(a,9.)*.32 + pow(a,40.)*.3);
  c += m.y*(vec3(.03,.10,.30)*pow(a,14.)*.45 + cool(vec3(.95,.55,.24))*pow(a,60.)*.05);
  c += m.z*vec3(.8,.85,.9)*pow(a,14.)*.12;
  return c;
}
vec3 fogged(vec3 c, vec3 p, vec3 m){ float d = length(p-cameraPosition);
  vec3 rd = normalize(p-cameraPosition); rd.y = .015; return mix(c, skyBase(normalize(rd), m), 1.-exp(-d*d*(1.1e-6*m.x+.7e-6*m.y+1.3e-6*m.z) - d*.0003)); }
`;
export const V = /* glsl */`
varying vec3 vP, vN; varying vec2 vUv;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;

export const SKY = COMMON + /* glsl */`
varying vec3 vP;
void main(){
  vec3 rd = normalize(vP-cameraPosition), m = modeS(rd), c = skyBase(rd, m);
  vec3 dd = uDisc-cameraPosition; float dl = length(dd); dd /= dl;
  float up = smoothstep(-.02,.05,rd.y);
  // Streaks of high cloud, lit from the disc.
  vec2 q = rd.xz/(rd.y+.16); q.x += uT*.012;
  float f = fbm(q*vec2(.85,1.7)+3.), g = fbm(q*vec2(1.7,3.4)+f*1.6-uT*.006);
  float cl = smoothstep(.44,.86,f*.62+g*.5)*up;
  float near = pow(max(dot(rd,dd),0.),6.);
  vec3 cc = m.x*mix(cool(vec3(.70,.55,.58)), cool(vec3(1.5,.98,.55)), near) + m.y*mix(vec3(.010,.020,.052), vec3(.050,.052,.082), near) + m.z*mix(vec3(.44,.46,.49), vec3(.86,.88,.9), near);
  // Stars, only in the dark.
  if (m.y > .01) {
    vec3 s = rd*210.; vec3 id = floor(s); float r = h31(id);
    if (r > .9895) { vec3 o = fract(s)-.5; float t = .65+.35*sin(uT*(1.+3.*fract(r*917.))+r*4e3);
      c += m.y*up*smoothstep(.34,.0,length(o))*pow(fract(r*7919.),4.)*vec3(2.7,2.9,3.6)*t*smoothstep(0.,.22,rd.y); }
    float band = exp(-pow(dot(rd, normalize(vec3(.58,-.55,.6)))*4.2,2.));
    c += m.y*up*band*vec3(.045,.055,.10)*pow(fbm(rd.xy*5.+rd.z*3.),1.6)*2.2;
  }
  c = mix(c, cc, cl*(m.x*.75+m.y*.8+m.z*.6));
  // Corona: threads of light around the covered disc.
  float ang = acos(clamp(dot(rd,dd),-1.,1.)), edge = ang-asin(clamp(uR/dl,0.,.99));
  if (edge > -.02) {
    vec3 rt = normalize(cross(dd,vec3(0,1,0))), uu = cross(rt,dd); float th = atan(dot(rd,uu),dot(rd,rt));
    float n = vn(vec2(cos(th),sin(th))*4.5+uT*.04+9.)*.55 + vn(vec2(cos(th),sin(th))*13.-uT*.05+40.)*.45, e = max(edge,0.);
    c += m.y*up*(cool(vec3(1.,.80,.56))*exp(-e*44.)*.62 + vec3(.55,.68,1.)*exp(-e*(8.+15.*n))*n*n*.40)*(1.+uFlash*3.);
    c += m.x*cool(vec3(1.4,.8,.36))*exp(-e*12.)*.45;
  }
  gl_FragColor = vec4(c,1.);
}`;

export const SEA = COMMON + /* glsl */`
uniform sampler2D uRefl; uniform mat4 uVP; uniform vec4 uRip[12]; varying vec3 vP;
vec2 wave(vec2 p, float d){
  vec2 n = vec2(0.); float fade = 1./(1.+d*.012);
  float t = uT; const float e=.09;
  // big swell
  n += .040*vec2(cos(p.x*.10+t*.45+sin(p.y*.05)), cos(p.y*.16-t*.6+sin(p.x*.07)*1.3));
  mat2 R = mat2(.8,.6,-.6,.8); float a=.115, f=.34;
  for(int i=0;i<4;i++){ vec2 q=p*f+vec2(t*.23,t*.31)*(1.+float(i)*.5);
    float v=vn(q); n += a*fade*vec2(vn(q+vec2(e,0.))-v, vn(q+vec2(0.,e))-v)/e*.55; p=R*p; f*=2.15; a*=.72; }
  return n;
}
void main(){
  vec3 V = cameraPosition-vP; float d=length(V); V/=d; vec3 m = modeW(vP);
  vec2 n = wave(vP.xz, d);
  for(int i=0;i<12;i++){ vec2 q=vP.xz-uRip[i].xy; float r=length(q), t=uRip[i].z; if(t<4.&&t>0.){ float x=r-t*5.5;
    n += q/max(r,.1)*cos(x*2.4)*exp(-x*x*.22)*exp(-t*1.1)*uRip[i].w*.34/(1.+r*.06); } }
  vec3 N = normalize(vec3(-n.x,1.,-n.y));
  vec4 q = uVP*vec4(vP,1.); vec2 uv = q.xy/q.w*.5+.5;
  // Reflections stretch towards the viewer, as they do on real water.
  vec2 off = vec2(n.x*.10, n.y*.30)*min(1., 26./d+.32); vec3 r = vec3(0.);
  for(int i=0;i<5;i++){ float k=float(i)/4.; vec2 u = uv+off*(.35+k*1.05)+vec2(0.,(k-.5)*.012); r += min(texture2D(uRefl, clamp(u,.002,.998)).rgb, vec3(6.)); }
  r /= 5.;
  float fr = .03+.97*pow(1.-max(dot(N,V),0.),4.2);
  vec3 deep = m.x*mix(vec3(.075,.21,.33),vec3(.02,.17,.42),uBlue) + m.y*vec3(.0025,.007,.022) + m.z*vec3(.10,.115,.135);
  vec3 c = mix(deep, r*(m.x*.93+m.y*.95+m.z*.9), clamp(fr,.0,.96));
  // Glitter on the path below the disc.
  vec3 Ld = normalize(uDisc*vec3(1.,.55,1.)-vP), Hh = normalize(Ld+V); float gl = pow(max(dot(normalize(N*vec3(1.6,1.,1.)),Hh),0.),420.);
  c += gl*(m.x*cool(vec3(3.6,2.4,1.3))+m.y*cool(vec3(1.3,.95,.65))*uLamp*3.+m.z*vec3(.3));
  // The front of the wave as it crosses the water.
  float w = front(nearK(vP)); w = w*(1.-w)*4.;
  c += w*uB.x*cool(vec3(1.4,.8,.35))*(.25+max(n.y,0.)*5.) ; c *= 1.-w*uB.y*.45; c += w*uB.y*vec3(.10,.22,.6)*max(n.x+n.y,0.)*5.;
  gl_FragColor = vec4(fogged(c,vP,m),1.);
}`;

// Brushed steel and dark enamel. uC: base colour, uM: how metallic, uE: own light.
export const METAL = COMMON + /* glsl */`
uniform vec3 uC; uniform float uM, uE; varying vec3 vP, vN; varying vec2 vUv;
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 m=modeW(vP);
  vec3 R=reflect(-V,N); vec3 e = R.y>0. ? skyBase(normalize(R),m) : skyBase(normalize(vec3(R.x,-R.y*.6+.02,R.z)),m)*.38;
  // A soft key light behind the camera, so fronts are never flat black.
  float key = pow(max(dot(R, normalize(vec3(-.45,.62,.64))),0.),5.);
  e *= m.x*.62+m.y*1.5+m.z*.75; e += key*(m.x*vec3(1.1,1.06,1.)+m.y*vec3(.46,.48,.62)+m.z*vec3(.7));
  e += pow(max(dot(R,normalize(vec3(uDisc.x-vP.x,40.,uDisc.z-vP.z))),0.),9.)*cool(vec3(1.5,.86,.38))*(m.x*.5+m.y*.62);
  float fr = pow(1.-max(dot(N,V),0.),4.); 
  float hemi = .5+.5*N.y;
  vec3 amb = (m.x*cool(vec3(.95,.82,.70))+m.y*vec3(.075,.085,.13)+m.z*vec3(.52,.54,.58))*hemi;
  vec3 c = uC*amb*(1.-uM*.7) + e*mix(vec3(.05)+fr*.6, uC*1.15+fr*.4, uM);
  gl_FragColor = vec4(fogged(c+uC*uE,vP,m),1.);
}`;

// The lamp. The shadow plate slides across it; "off" adds the bar.
export const LAMP = COMMON + /* glsl */`
uniform float uX, uBar, uCream; varying vec2 vUv; varying vec3 vP;
void main(){
  vec2 p=(vUv-.5)*2.; float r=length(p); vec3 m=modeW(vP);
  float grain=.97+.05*vn(p*90.)+.03*vn(p*vec2(8.,240.));
  float hot = 1.-smoothstep(0.,1.15,length(p-vec2(-.22,.3)));
  vec3 lamp = mix(cool(vec3(2.0,1.15,.46)), cool(vec3(3.1,2.45,1.55)), hot)*grain;
  lamp += cool(vec3(1.3,.75,.3))*smoothstep(.80,1.,r)*smoothstep(-.3,1.,dot(normalize(p+1e-4),normalize(vec2(.6,-.8))))*.7;
  lamp *= mix(1.,1.15,m.y)*(1.+uFlash*2.5);
  // The toolbar button has the cream of the logo
  lamp = mix(lamp, mix(vec3(.80,.52,.27), vec3(1.30,1.02,.70), hot), uCream);
  float s = length(p-vec2(uX, uX*.12))-.965, aa=fwidth(s);
  float cover = 1.-smoothstep(-aa,aa,s);
  lamp *= mix(1., .55+.45*smoothstep(0.,.13,s), step(-1.6,uX)*step(uX,1.6));      // contact shadow
  float sheen = pow(max(1.-length(p-vec2(-.7,.75))*.62,0.),2.);
  vec3 plate = (m.x*vec3(.05,.06,.09)+m.y*vec3(.0025,.004,.010)+m.z*vec3(.020,.024,.032))*(.55+1.6*sheen)*grain;
  plate += cool(vec3(1.,.55,.2))*exp(-max(-s,0.)*42.)*.16*(m.y+m.x*.6)*smoothstep(0.,.05,abs(uX));
  vec3 c = mix(lamp, plate, cover);
  vec2 q = mat2(.7071,-.7071,.7071,.7071)*p; q.x-=clamp(q.x,-.70*uBar,.70*uBar); float b=length(q)-.062, ab=fwidth(b);
  float on=step(.02,uBar);
  c *= 1.-on*.55*smoothstep(.09,0.,length(q+vec2(.02,.03))-.062);
  vec3 bar = vec3(.86,.83,.77)*(1.02+q.y*5.)*(m.x+m.y*.5+m.z*1.12);
  c = mix(c, bar, on*(1.-smoothstep(-ab,ab,b)));
  gl_FragColor=vec4(mix(c,horizon(m),.07*(1.-smoothstep(0.,120.,vP.y))),1.);
}`;

// A lit page. uG is how hard it glares when the world around it is dark.
export const PAGE = COMMON + /* glsl */`
uniform sampler2D uMap; uniform float uG, uHover, uAsp, uCut, uFade, uInk; varying vec2 vUv; varying vec3 vP, vN;
void main(){
  vec2 p=(vUv-.5)*vec2(1.,uAsp); vec2 b=vec2(.5,.5*uAsp)-.045; float s=length(max(abs(p)-b,0.))-.045; 
  if(s>0. && uCut>.5) discard;
  vec4 t=texture2D(uMap,vUv); if(t.a*uFade<.02) discard; vec3 m=modeW(vP);
  vec3 c=mix(t.rgb, vec3(.010,.016,.040), uInk*(1.-m.y))*(m.x*.98+m.y*uG+m.z*.9);
  c += uHover*smoothstep(-.03,0.,s)*cool(vec3(1.3,.85,.4));
  gl_FragColor=vec4(fogged(c,vP,m), t.a*uFade);
}`;

// Parrots by day and owls at night. uKind picks which of the two this flock is.
// Birds. vF is the place on the feather: along, across, and what kind of surface it is.
// Small birds far away, as flat shapes
export const BIRD = /* glsl */`precision highp float; varying vec3 vC; varying float vS; void main(){ gl_FragColor=vec4(vC,vS); }`;
export const BIRDV = /* glsl */`uniform float uT, uP; uniform vec3 uA, uB; attribute vec4 aB; varying vec3 vC; varying float vS;
void main(){ vec3 m=mix(uA,uB,smoothstep(.35,.85,uP)); float beat=uT*5.2*aB.w+aB.x, glide=smoothstep(-.3,.5,sin(uT*.45+aB.x)); float up=(sin(beat)*.42*glide+.16)*abs(position.x);
  float x=mod(uT*3.2*aB.w-aB.x+120.,420.)-210.; vec3 c=vec3(x, 104.+aB.y+sin(uT*.25+aB.x)*3., -215.+aB.z);
  vec3 p=vec3(position.z*1.5, up, position.x)*3.1; p.x*=-1.; p.xz=mat2(.80,-.60,.60,.80)*p.xz; vS=.55*smoothstep(210.,170.,abs(x)); vC=m.x*vec3(.10,.20,.38)+m.y*vec3(.16,.24,.44)+m.z*vec3(.22,.24,.28);
  gl_Position=projectionMatrix*viewMatrix*vec4(c+p,1.); }`;

const Q = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA, tB, tC; uniform vec2 uPx; uniform vec4 uK; uniform float uT;`;
export const QV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const DOWN = Q + `void main(){ vec3 c=texture2D(tA,vUv).rgb*4.; c+=texture2D(tA,vUv+uPx*vec2(-1,-1)).rgb+texture2D(tA,vUv+uPx*vec2(1,-1)).rgb+texture2D(tA,vUv+uPx*vec2(-1,1)).rgb+texture2D(tA,vUv+uPx*vec2(1,1)).rgb; c/=8.;
  if(uK.x>0.){ c=min(c,vec3(12.)); float l=max(c.r,max(c.g,c.b)); c*=max(l-uK.x,0.)/max(l,1e-3); } gl_FragColor=vec4(c,1.); }`;
export const UP = Q + `void main(){ vec2 o=uPx; vec3 c=texture2D(tA,vUv+vec2(-o.x*2.,0.)).rgb+texture2D(tA,vUv+vec2(o.x*2.,0.)).rgb+texture2D(tA,vUv+vec2(0.,o.y*2.)).rgb+texture2D(tA,vUv-vec2(0.,o.y*2.)).rgb;
  c+=2.*(texture2D(tA,vUv+o).rgb+texture2D(tA,vUv-o).rgb+texture2D(tA,vUv+vec2(o.x,-o.y)).rgb+texture2D(tA,vUv+vec2(-o.x,o.y)).rgb); gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/12.*uK.x,1.); }`;
// Shafts of light: smear the bright parts away from the disc.
export const RAYS = Q + `void main(){ vec2 d=(vUv-uK.xy)*uK.z/18.; vec2 u=vUv; vec3 c=vec3(0.); float w=1.,s=0.; for(int i=0;i<18;i++){ c+=texture2D(tA,clamp(u,0.,1.)).rgb*w; s+=w; w*=.94; u-=d; } gl_FragColor=vec4(c/s,1.); }`;
export const FINAL = Q + `float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tone(vec3 c){ return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); }
uniform sampler2D tG; uniform vec4 uGl[4]; uniform float uGo[4]; uniform vec3 uTint; uniform float uTA, uPr; uniform vec2 uRes;
float seen(vec3 c){ return max(c.r,max(c.g,c.b)); }
vec3 grade(vec2 u, float soft){ vec3 c = mix(texture2D(tA,u).rgb, texture2D(tG,u).rgb, soft); c += texture2D(tB,u).rgb*uK.x+texture2D(tC,u).rgb*uK.y; return c; }
void main(){ vec2 q=vUv-.5; float r=dot(q,q); vec2 o=q*r*.010; vec3 c=vec3(texture2D(tA,vUv+o).r,texture2D(tA,vUv).g,texture2D(tA,vUv-o).b);
  c+=texture2D(tB,vUv).rgb*uK.x+texture2D(tC,vUv).rgb*uK.y; float inside=0., rim=0., shade=1., wet=0.;
  // Liquid glass: each panel bends, softens and tints what is behind it, and splits the colours at its edge.
  for(int i=0;i<4;i++){ vec2 h=uGl[i].zw; float O=uGo[i]; if(h.x<1.||O<.01) continue; vec2 p=gl_FragCoord.xy/uPr-uGl[i].xy; float R=min(30.,h.y);
    vec2 a=abs(p)-h+R; float d=length(max(a,0.))+min(max(a.x,a.y),0.)-R;
    if(d>0.) shade*=1.-.20*O*exp(-d/20.); else {
      vec2 n = max(a.x,a.y)>0. ? normalize(max(a,0.)+1e-4)*sign(p) : (a.x>a.y?vec2(sign(p.x),0.):vec2(0.,sign(p.y)));
      float e=clamp(1.+d/26.,0.,1.), b=e*e*e; vec2 k=-n*b*64./uRes; float soft=.96-.55*b;
      c=mix(c,vec3(grade(vUv+k*.88,soft).r, grade(vUv+k,soft).g, grade(vUv+k*1.12,soft).b),O);
      inside=(1.-b*.55)*O; float l=dot(n,normalize(vec2(-.5,.86))); rim=(smoothstep(-2.2,-.6,d)*(.30+.70*l*l)+b*b*.10)*O; } }
  c*=(1.-r*.55)*shade; c=tone(c*uK.z); c=pow(c,vec3(1./2.2)); c=mix(c,uTint,uTA*inside); c+=rim*vec3(.62,.66,.72);
  c+=(h(gl_FragCoord.xy+fract(uT)*571.)-.5)*.022; gl_FragColor=vec4(c*uK.w,1.); }`;

// The rainbow bridge. A road of colored light runs over the water, and a beam of the same light
// stands in the arch. Everything flows into the play button.
const SPEC = /* glsl */`
uniform float uE, uShow;
vec3 spec(float h){ vec3 c=.5+.5*cos(6.28318*(h+vec3(0.,.67,.33))); c*=c; return c/max(max(c.r,c.g),c.b)*vec3(1.,.82,1.15); }
// Many thin threads side by side, each with its own color, speed and brightness
vec3 threads(float x, float s, float n, float seed){ float i=floor(x*n), f=fract(x*n)-.5, r=h21(vec2(i,seed)), sp=.5+1.4*h21(vec2(i,seed+4.));
  float run=vn(vec2(s*(.9+r)+uT*sp*1.5, i*7.3+seed)), hot=pow(run,3.5); return spec(x*.9+r*.22+uT*.03+s*.05)*exp(-f*f*(14.+30.*r))*(.12+2.1*hot)*(.35+r); }
vec4 lay(vec3 c, vec3 m, float a){ float day=m.x+m.z*.6; float l=max(max(c.r,c.g),c.b), al=clamp((1.-exp(-l*2.6))*a,0.,.95); vec3 flat_=pow(c/max(l,.001),vec3(1.35))*mix(.8,1.1,clamp(l-.4,0.,1.))+vec3(.5)*clamp(l-1.6,0.,1.);
  return vec4(mix(c,flat_*al,min(day,1.)), mix(clamp(l*.35,0.,.75),al,min(day,1.))); }
// The rainbow sits 10% back, and in Off (m.z) it turns to a pale, nearly grey sheen
vec3 calm(vec3 c, vec3 m){ float g=dot(c,vec3(.3,.5,.2)); return mix(vec3(g),c,mix(.9,.2,m.z))*mix(.9,.46,m.z); }
`;
export const BEAM = COMMON + SPEC + /* glsl */`
varying vec3 vP; void main(){ if(uShow<.01) discard; vec3 m=modeW(vP); float x=vP.x, d=vP.y-84., s=abs(d)/60.;
  vec2 q=vec2(x,vP.y-uDisc.y)/uR; float in_=smoothstep(.955,.925,length(q));
  // The threads gather towards the button, from above and from below
  float w=mix(9.,50.,smoothstep(0.,1.5,s)); float sway=(vn(vec2(s*1.3-uT*.25,3.))-.5)*7.*s; float u=(x+sway)/w;
  float body=exp(-u*u*1.5); vec3 c=(threads(u*.5+.5,s,15.,1.)*1.1+threads(u*.5+.53,s*1.3,37.,9.)*.8)*body;
  c+=spec(u*.42+.5+uT*.03)*exp(-u*u*2.6)*(.16+.14*vn(vec2(u*3.,s*2.+uT*1.6)));
  // Curtains of color fill the rest of the arch
  float v=x/95.+(fbm(vec2(x*.022,vP.y*.006-uT*.10))-.5)*.9; float cur=pow(fbm(vec2(v*7.,vP.y*.012-uT*.20)),2.6); float s2=s*.8+abs(x)*.004; vec3 side=(spec(v*.62+.5+uT*.02)*cur*.42+(threads(v*.45+.5,s2,31.,5.)*.55+threads(v*.45+.52,s2*1.4,83.,12.)*.42)*(.4+cur*1.6))*(.55+.5*uE)*in_*smoothstep(0.,1.,abs(u)+.25);
  float up=vP.y>uDisc.y+uR*.93?1.-smoothstep(150.,430.,vP.y):1.; float col=mix(exp(-u*u*3.)*up,1.,in_)*(in_>.01||vP.y>uDisc.y?1.:.0);
  c=(c*(.7+.75*uE)*col+side)*uShow; c+=vec3(1.,1.05,1.2)*exp(-u*u*26.)*(.20+.5*uE)*col*uShow;
  gl_FragColor=lay(calm(c,m),m,.95); }`;
export const ROAD = COMMON + SPEC + /* glsl */`
varying vec2 vUv; varying vec3 vP; void main(){ if(uShow<.01) discard; vec3 m=modeW(vP); float u=vUv.x*2.-1., z=(vP.z+255.)/60.;
  vec3 c=threads(vUv.x*.92+.04,z*1.1,13.,2.)*1.05+threads(vUv.x*.92+.05,z*1.6,41.,6.)*.7; c+=spec(vUv.x*.9+uT*.03)*.16;
  // Cut like crystal: facets that light up one after another
  vec2 g=vec2(vUv.x*8.,vP.z*.30); g.x+=.5*mod(floor(g.y),2.); vec2 id=floor(g), f=abs(fract(g)-.5); float px=fwidth(g.y); float line=smoothstep(.42,.5,max(f.x,f.y))*(1.-smoothstep(.25,1.,px)); float tw=pow(h21(id+floor(uT*1.4+h21(id)*9.)),7.);
  c+=spec(vUv.x*.9+uT*.03)*(line*.26+tw*.7*(1.-smoothstep(.3,1.2,px)));
  float pulse=pow(.5+.5*sin(z*5.+uT*5.),10.); c*=1.+pulse*(.6+uE);
  float edge=smoothstep(1.,.93,abs(u)), rim=exp(-pow((abs(u)-.95)*26.,2.)); c+=mix(spec(vUv.x*.9+uT*.03),vec3(1.),.6)*rim*1.0;
  c*=edge*(.6+.7*uE)*uShow*smoothstep(119.,96.,vP.z);
  gl_FragColor=lay(calm(c,m),m,.85); }`;

// The glossy dome: clear glass that splits the light behind it into colors, with a solid play mark inside.
export const DOME = COMMON + SPEC + /* glsl */`
uniform float uPush; varying vec2 vUv; varying vec3 vP, vN; uniform mat3 uLoc;
float tri(vec2 p){ p.x+=.05; const float k=1.7320508; p=vec2(p.y,p.x); float s=.30; p.x=abs(p.x)-s; p.y=-p.y+s/k-.06; p.y=-p.y; p.y+=.0; p.y=p.y; 
  if(p.x+k*p.y>0.) p=vec2(p.x-k*p.y,-k*p.x-p.y)/2.; p.x-=clamp(p.x,-2.*s,0.); return -length(p)*sign(p.y)-.085; }
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), l=uLoc*N, lv=uLoc*V; vec2 p=l.xy; vec3 m=modeW(vP); float r=length(p);
  vec3 R=reflect(-V,N), e=R.y>0.?skyBase(normalize(R),m):skyBase(normalize(vec3(R.x,-R.y+.02,R.z)),m)*.45;
  float fr=.05+.95*pow(1.-max(dot(N,V),0.),3.2);
  vec2 q=p*.92-lv.xy*.20;                                   // refraction: the inside slides against the surface
  vec3 deep=mix(vec3(.05,.06,.12),vec3(.012,.014,.04),smoothstep(0.,1.,r)); float bend=q.x+(vn(vec2(q.x*2.,q.y*1.4-uT*.5))-.5)*.5;
  deep+=threads(bend*.42+.5,q.y*1.2,9.,3.)*(.55+.45*uE)+threads(bend*.42+.52,q.y*1.6,23.,5.)*(.4+.4*uE)+spec(bend*.42+.5+uT*.03)*(.20+.25*r*r);
  float t=tri(q*.80), sh=tri((q+vec2(-.035,.055))*.80); deep*=1.-.72*smoothstep(.22,-.05,sh);
  vec3 mark=mix(vec3(1.5,1.55,1.7),vec3(2.4,2.45,2.6),smoothstep(-.5,.5,q.y+.1)); deep=mix(deep,mark,smoothstep(.012,-.012,t)); deep+=vec3(.9,.95,1.1)*exp(-max(t,0.)*16.)*(.06+.16*uE);
  // Window-shaped highlight and a bright lower lip, as on polished glass
  float win=smoothstep(.66,.74,r)*smoothstep(.95,.88,r)*smoothstep(.45,.9,dot(normalize(p+1e-4),normalize(vec2(-.35,1.))));
  float lip=smoothstep(.70,.93,r)*smoothstep(1.,.95,r)*pow(max(dot(normalize(p+1e-4),normalize(vec2(.25,-1.))),0.),3.);
  vec3 c=deep+e*fr*(m.x*.7+m.y*1.6+m.z)+win*vec3(.95,1.05,1.2)*(m.x*.75+m.y*.42+m.z*.6)+lip*spec(p.x*.5+.5)*1.6;
  c=mix(c,mix(vec3(dot(c,vec3(.3,.5,.2))),c,.38),m.z);
  gl_FragColor=vec4(c*(1.-uPush*.25),1.);
}`;

// What the magnifying glass shows: its own picture, bent and split a little at the rim.
export const LENS = COMMON + /* glsl */`
uniform sampler2D uL; varying vec2 vUv; varying vec3 vP; void main(){ vec2 p=vUv*2.-1.; float r=length(p); vec2 q=p*(1.-.10*pow(r,6.)); vec2 d=p*.012*pow(r,4.);
  vec3 c=vec3(texture2D(uL,(q-d)*.5+.5).r,texture2D(uL,q*.5+.5).g,texture2D(uL,(q+d)*.5+.5).b); c*=1.-.35*smoothstep(.80,1.,r);
  float arc=smoothstep(.80,.86,r)*smoothstep(.95,.91,r)*smoothstep(.75,.97,dot(p/max(r,.001),normalize(vec2(-.6,1.)))); gl_FragColor=vec4(c+arc*.5,1.); }`;
