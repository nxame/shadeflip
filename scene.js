// The eclipse over water, one fragment shader. Drag the moon, or press it to
// step on. `s` runs from 0 (Light) over 1 (Dark) to 2 (Off).
const SCENE = `precision highp float;uniform vec2 r;uniform float t,s,k,u;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}
const float R=.44;const vec2 C=vec2(0.,.1);const float H=-.47;
vec3 sky(vec2 p){
 float d=smoothstep(0.,1.,min(s,1.)),o=smoothstep(1.,2.,s),l=1.-d;d*=1.-o;
 float y=clamp((p.y-H)/1.4,0.,1.);
 vec3 day=mix(vec3(.80,.92,1.),vec3(.40,.70,.97),y),ngt=mix(vec3(.05,.14,.40),vec3(.008,.02,.075),pow(y,.6)),fog=mix(vec3(.90,.91,.93),vec3(.68,.71,.75),y);
 ngt=mix(ngt*.45,ngt*1.55+.012,k);
 vec3 c=day*l+ngt*d+fog*o;
 float cl=smoothstep(.45,.85,fb(vec2(p.x*1.3+t*.012,p.y*4.)));c+=cl*(vec3(.16)*l+vec3(.02,.04,.10)*d+vec3(.05)*o)*smoothstep(.75,.2,p.y);
 vec2 g=p*38.;vec2 id=floor(g);float st=h(id);vec2 q=fract(g)-.5;c+=d*step(.965,st)*smoothstep(.16,.0,length(q))*(.5+.5*sin(t*1.3+st*90.))*smoothstep(.62,.45,p.y);
 vec2 v=p-C;float e=length(v),a=atan(v.y,v.x);
 float mx=s<1.?mix(-1.9,-.125,smoothstep(0.,1.,s)):mix(-.125,0.,o);vec2 mv=v-vec2(mx,0.);float me=length(mv);
 float px=1.2/u;
 // light spilling out from behind
 float out1=max(e-R,0.);
 float ray=.72+.28*fb(vec2(a*2.2+3.,t*.05))+.18*sin(a*7.+t*.07)*fb(vec2(a*3.,2.));
 vec3 cor=vec3(.62,.80,1.)*exp(-out1*5.5)*.75*ray+vec3(1.,.93,.80)*exp(-out1*24.)*.9;
 cor*=mix(.55,1.35,smoothstep(-1.,1.,v.x/R));
 c+=cor*d+(1.-c)*exp(-out1*4.5)*.8*l;
 // sun
 vec3 sun=mix(vec3(1.,.90,.72),vec3(1.,.985,.94),smoothstep(R,.05,e));sun=mix(sun,mix(vec3(1.,.955,.85),vec3(1.),smoothstep(R,R*.35,e)),l);
 sun=mix(sun,vec3(.80,.82,.85),o);
 c=mix(c,sun,smoothstep(R+px,R-px,e));
 // moon, clipped to the ring in Dark so the lit edge reads as the logo
 float inside=smoothstep(R+px,R-px,me)*smoothstep(0.,.3,s)*mix(1.,smoothstep(R+px,R-px,e),smoothstep(.7,1.,s));
 vec2 mp=mv/R;float z=sqrt(max(0.,1.-dot(mp,mp)));
 vec3 nn=normalize(vec3(mp,z)+.10*vec3(fb(mp*4.)-.5,fb(mp*4.+9.)-.5,0.));
 float cr=fb(mp*3.2+2.)*.6+fb(mp*8.)*.4;
 float rim=pow(1.-z,3.)*smoothstep(-.2,.9,mp.x);
 vec3 mdark=vec3(.010,.016,.035)+vec3(.045,.075,.14)*max(dot(nn,normalize(vec3(-.6,.6,.6))),0.)*(.35+cr)*mix(.6,2.4,k)+vec3(1.,.86,.62)*rim*.55;
 vec3 mday=vec3(.62,.70,.82)*(.55+.6*max(dot(nn,normalize(vec3(.8,.4,.5))),0.))*(.75+.4*cr);
 vec3 moff=vec3(.20,.22,.26)*(.5+.9*max(dot(nn,normalize(vec3(-.5,.8,.6))),0.))*(.8+.3*cr);
 vec3 mc=mix(mix(mday,mdark,smoothstep(.45,1.,s)),moff,o);
 c=mix(c,mc,inside);
 // Off: the bar across
 vec2 b=vec2(v.x+v.y,v.y-v.x)*.7071;float bar=max(abs(b.x)-R*.62*o,abs(b.y)-.026);c=mix(c,vec3(.97)-.18*smoothstep(.0,.026,-b.y),smoothstep(px,-px,bar)*step(.01,o));
 // ring
 float rg=abs(e-R-.035);float lit=.5+.5*sin(a+.8+v.x);vec3 rc=mix(vec3(.55,.75,.98)*.75+.25*lit,vec3(.10,.17,.36)+vec3(.55,.65,.85)*pow(lit,5.),d);rc=mix(rc,vec3(.62,.65,.70)+.25*lit,o);
 c=mix(c,rc,smoothstep(.013+px,.013-px,rg));
 return c;}
void main(){vec2 p=(gl_FragCoord.xy-.5*r)/u;p.y-=.03;
 vec3 c;if(p.y>H)c=sky(p);else{float dp=H-p.y;float w=fb(vec2(p.x*3./(dp+.14),1./(dp+.10)*2.4+t*.35))-.5;float w2=n(vec2(p.x*16.,dp*110.-t*1.1))-.5;
  vec2 q=vec2(p.x+w*dp*.55+w2*.03,H+dp*1.55+w2*.05);c=sky(q);float d=smoothstep(0.,1.,s)*(1.-smoothstep(1.,2.,s));c=mix(mix(c*vec3(.88,.95,1.),c*.95,smoothstep(1.,2.,s)),c*vec3(.55,.68,.95),d);c+=max(w2,0.)*.10*(1.-d*.6);}
 c+=(h(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}`;

// Returns show(want, level): move the scene there.
function eclipse({ canvas, disc, onPick, onStep }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = 2, soft = 0;           // what to show
  let pos = null, softPos = 0;       // what is shown now, easing to it
  let drag = null, moved = false;
  let raf = 0, was = 0, slow = 0, sharp = 2;

  disc.onpointerdown = (e) => {
    if (disc.disabled || e.button) return;
    drag = { x: e.clientX, from: pos ?? state };
    moved = false;
    disc.setPointerCapture(e.pointerId);
  };
  disc.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) moved = true;
    if (!moved) return;
    pos = Math.min(2, Math.max(0, drag.from + dx / 130));
    wake();
  };
  disc.onpointerup = () => {
    if (drag && moved && Math.round(pos) !== state) onPick(WANTS[Math.round(pos)]);
    drag = null;
    wake();
  };
  disc.onpointercancel = () => { drag = null; wake(); };
  disc.onclick = () => {
    if (moved) moved = false; // the end of a drag
    else onStep();
  };

  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  const at = gl && program(gl);
  if (!at) document.documentElement.classList.add('flat');

  function draw(now) {
    raf = 0;
    if (!at || pos === null) return;
    const dt = (now - was) / 1000;
    was = now;
    // Too slow for this computer: fewer pixels first, then no waves.
    if (dt > .045 && dt < .5) slow++;
    else if (slow) slow--;
    if (slow > 20 && sharp > .5) { sharp /= 2; slow = 0; }
    const ease = still ? 1 : 1 - Math.exp(-Math.min(dt, .05) * 6);
    if (!drag) pos += (state - pos) * ease;
    softPos += (soft - softPos) * ease;
    const q = Math.min(devicePixelRatio || 1, sharp);
    const w = Math.round(canvas.clientWidth * q), h = Math.round(canvas.clientHeight * q);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(at.r, w, h);
    gl.uniform1f(at.u, 180 * q);
    gl.uniform1f(at.t, still ? 8 : (now / 1000 + 8) % 3600);
    gl.uniform1f(at.s, pos);
    gl.uniform1f(at.k, softPos);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const waves = !still && !(sharp <= .5 && slow > 20);
    if (waves || Math.abs(state - pos) > .002 || Math.abs(soft - softPos) > .002) wake();
  }
  function wake() { raf ||= requestAnimationFrame(draw); }
  addEventListener('resize', wake);

  return (want, level = 0) => {
    state = WANTS.indexOf(want);
    soft = level / 2;
    if (pos === null) { pos = state; softPos = soft; } // first time: be there
    wake();
  };
}

function program(gl) {
  const p = gl.createProgram();
  const add = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(p, s);
  };
  add(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}');
  add(gl.FRAGMENT_SHADER, SCENE);
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return Object.fromEntries(['r', 't', 's', 'k', 'u'].map((n) => [n, gl.getUniformLocation(p, n)]));
}
