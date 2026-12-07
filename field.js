let HOME=document.body.dataset.page==='home';
const $=id=>document.getElementById(id);
const TT=window.trustedTypes?.createPolicy('field',{createHTML:s=>s,
  createScriptURL:u=>{const url=new URL(u,location.href);if(url.origin===location.origin&&/^\/[a-z-]+\.js$/.test(url.pathname))return url.href;throw new TypeError('script url')}})
  ??{createHTML:s=>s,createScriptURL:s=>s};
const html=(el,s)=>{el.innerHTML=TT.createHTML(s)};

const R=(a,b)=>(a+Math.random()*(b-a)).toFixed(4);
const BACK_DRIFT=(a=>[Math.cos(a)*(6+Math.random()*7),Math.sin(a)*(4+Math.random()*6)])(Math.random()*Math.PI*2);
const SHADERS={common:`
const vec2 SEED=vec2(${R(-400,400)},${R(-400,400)});
const float ROT=${R(.3,1.3)}, LAC=${R(1.85,2.25)}, WARP=${R(1.2,2.4)}, SCALE=${R(1.7,2.9)};
const vec4 DRIFT=vec4(${R(-.06,.06)},${R(-.06,.06)},${R(-.05,.05)},${R(-.05,.05)});
const vec2 DRIFT2=vec2(${R(-.035,.035)},${R(-.035,.035)});
const vec4 FOC=vec4(${R(.15,.85)},${R(.15,.85)},${R(.15,.85)},${R(.15,.85)});
const vec4 WOB=vec4(${R(.03,.09)},${R(.03,.09)},${R(0,6.283)},${R(0,6.283)});
const float MORPH=${R(.008,.022)};
vec3 syn(int k){ return k==1?vec3(.78,.74,1.):k==2?vec3(.66,.96,.8):k==3?vec3(1.,.74,.84):k==4?vec3(.46,.56,.68):k==5?vec3(.5,.83,1.):k==6?vec3(.99,.9,.64):k==7?vec3(.6,.7,.84):vec3(.9,.95,1.); }
uniform vec4 uPanel;
uniform float uPanelR, uPanelA;
float sdPanel(vec2 q){ vec2 d=abs(q-uPanel.xy)-uPanel.zw+uPanelR; return length(max(d,0.))+min(max(d.x,d.y),0.)-uPanelR; }
vec3 panelWarp(vec2 q, float t, float h){ if(uPanelA<=0.) return vec3(0,0,1e5); float d=sdPanel(q), e=2.;
  vec2 n=normalize(vec2(sdPanel(q+vec2(e,0))-sdPanel(q-vec2(e,0)),sdPanel(q+vec2(0,e))-sdPanel(q-vec2(0,e)))+1e-5);
  vec2 tg=vec2(-n.y,n.x); float R=h*.13, fall=exp(-max(d,0.)/R)*smoothstep(-h*.09,0.,d);
  float pull=h*.2*uPanelA*fall*(1.+.06*sin(t*.7));
  float swirl=h*.07*uPanelA*fall*fall*sin(t*.23+1.3);
  return vec3(-n*pull+tg*swirl,d); }
vec2 wander(float t, float k){ return vec2(sin(t*WOB.x*k+WOB.z),cos(t*WOB.y*k+WOB.w)); }
const int RAMP[10] = int[10](0,14,26,13,29,11,10,3,5,32);
const int G_DOT=14, G_COLON=26, G_NONE=255;
float h21(vec2 p){ vec3 q=fract((p+SEED).xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; mat2 m=mat2(cos(ROT),sin(ROT),-sin(ROT),cos(ROT))*LAC; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=m*p+vec2(13.7,7.3); a*=.5; } return s; }
vec3 pal(float v){ v=clamp(v,0.,1.);
  vec3 a=vec3(.035,.063,.106), b=vec3(.212,.38,.58), c=vec3(.62,.82,1.), d=vec3(.92,.97,1.);
  if(v<1./3.) return mix(a,b,v*3.); if(v<2./3.) return mix(b,c,v*3.-1.); return mix(c,d,v*3.-2.); }
int hexGlyph(vec2 c, float t){ int n=int(h21(c+floor(t*.8+h21(c.yx+.7)*40.))*16.); return n<10?16+n:55+n; }
float calm(vec4 r, vec2 c){ vec2 d=max(max(r.xy-c,c-r.zw),0.); return 1.-smoothstep(0.,6.,length(d*vec2(.5,1.))); }
vec4 cellOut(int idx, vec3 col){ return vec4(float(idx)/255.,clamp(col,0.,1.)); }
vec3 boosted(vec3 c, float b){ float l=dot(c,vec3(.3,.59,.11)); return max(mix(vec3(l),c,1.+.22*b),0.)*(1.+.14*b); }
vec2 fov(vec2 d, float z){ float r=length(d)*.37*max(z,0.); return d*(1.+.5*z)*(r>1e-4?atan(r)/r:1.); }
`,front:`
uniform sampler2D uLabel, uCode;
uniform float uH, uTime, uIntro, uUi, uOver, uDraw, uMouseDraw, uWakeR;
uniform vec2 uSigma;
uniform vec2 uOrigin;
uniform float uLabelVis;
uniform vec4 uBar;
uniform float uViewer;
uniform float uBoxLift;
uniform ivec2 uLabelShift;
uniform float uRipple;
uniform float uBoost;
uniform float uZoom;
uniform vec2 uPar;
uniform float uQuiet;
uniform float uTone;
uniform ivec2 uCell, uGrid;
uniform vec4 uBox;
uniform vec4 uReveal;
uniform vec4 uCalm0, uCalm1;
uniform vec3 uMouse;
uniform vec4 uNav[12];
uniform vec2 uNavPad[12];
uniform float uNavA[12];
uniform vec4 uWake[16];
uniform float uWakeS[16];
uniform int uNavN, uHover, uPrimary;
out vec4 outColor;

float taper(float along, float side, float o){ return 1.-.6*clamp((along-side)/max(o,1.),0.,1.); }
float segH(vec2 p, float cx, float y, float ext, float side, float o, vec2 s){
  float a=abs(p.x-cx), k=taper(a,side,o); vec2 d=vec2(max(a-ext,0.)/s.x,(p.y-y)/(s.y*k)); return k*exp(-dot(d,d)); }
float segV(vec2 p, float x, float cy, float ext, float side, float o, vec2 s){
  float a=abs(p.y-cy), k=taper(a,side,o); vec2 d=vec2((p.x-x)/(s.x*k),max(a-ext,0.)/s.y); return k*exp(-dot(d,d)); }
float boxDensity(vec2 p, vec4 b, float o, float dr, vec2 s){
  if(dr<=0.) return 0.;
  float hx=(b.z+o)*dr, hy=(b.w+o)*dr;
  float r=max(segH(p,b.x,b.y-b.w,hx,b.z,o,s),segH(p,b.x,b.y+b.w,hx,b.z,o,s));
  return max(r,max(segV(p,b.x-b.z,b.y,hy,b.w,o,s),segV(p,b.x+b.z,b.y,hy,b.w,o,s))); }
float lineDensity(vec2 p, vec4 b, float o, float dr, vec2 s){
  return max(.8*boxDensity(p,b,o,dr,s),.55*(1.-uTone)*boxDensity(p,b,o,dr,s*vec2(4.6,4.4))); }
void lineGlyph(vec2 c, float dn, float flow, float lift, inout int idx, inout vec3 col){
  dn*=(.45+.75*flow)*(1.-.4*uTone);
  if(dn<.03||h21(c+floor(uTime*2.+h21(c)*7.))>dn) return;
  float b=clamp(dn*(1.+lift),0.,1.);
  idx=b>.6&&uTone<.5?hexGlyph(c,uTime*1.5):b>.32?G_COLON:G_DOT; col=pal(.15+.7*b*(1.-.3*uTone)); }

void main(){
  ivec2 cell=ivec2(gl_FragCoord.xy);
  vec2 c=vec2(cell), g=vec2(uGrid), pc=(c+.5)*vec2(uCell);
  float t=uTime;
  int idx=0; vec3 col=vec3(0);

  vec3 pw=panelWarp(pc,t,uH);
  vec2 disp=vec2(0); float wake=0.;
  for(int i=0;i<16;i++){
    if(uWakeS[i]<=0.) continue;
    vec2 d=pc-uWake[i].xy; float f=uWakeS[i]*exp(-dot(d,d)/(uWakeR*uWakeR));
    disp+=uWake[i].zw*f; wake+=f*min(1.,length(uWake[i].zw)/1500.);
  }

  float aspect=g.x*float(uCell.x)/(g.y*float(uCell.y));
  vec2 p0=vec2(c.x/g.x*aspect, c.y/g.y), ctr=vec2(.5*aspect,.5);
  vec2 p=(ctr+.5*fov(2.*(p0-ctr),uZoom)+uPar*.025*(1.+.5*uZoom)-disp*.12/uH+pw.xy/uH)*SCALE;
  vec2 q=vec2(fbm(p+t*DRIFT.xy+.9*wander(t,1.)), fbm(p+vec2(5.2,1.3)+t*DRIFT.zw+.9*wander(t,1.37).yx));
  float th=.42+.2*(2.*fbm(p*.45+t*MORPH*vec2(cos(ROT*5.),sin(ROT*5.))+SEED*.013)-1.);
  float fv=fbm(p+WARP*q+t*DRIFT2), v=pow(smoothstep(th,th+.42,fv),1.25), flow=smoothstep(.3,.75,fv);
  vec2 uv=c/g;
  vec2 f1=(uv-FOC.xy-.22*wander(t,.6))*vec2(aspect,1.), f2=(uv-FOC.zw-.22*wander(t,.45).yx)*vec2(aspect,1.);
  float focus=max(exp(-dot(f1,f1)*2.6),exp(-dot(f2,f2)*2.6));
  v*=mix(.4,1.,focus)*(1.-.4*dot(uv-.5,uv-.5))*(1.-.15*uTone);
  if(uPanelA>0.){ float pdd=abs(pw.z), psq=exp(-pdd/(uH*.13)), prim=exp(-pdd/(uH*.022));
    v=min(1.,v*(1.+.85*uPanelA*psq)+uPanelA*.14*prim*(.75+.25*sin(t*1.3+pc.x*.01+pc.y*.007))); }
  v=min(1.,v+.32*min(wake,1.));

  ivec2 lc=clamp(cell-uLabelShift,ivec2(0),uGrid-1);
  vec2 lab=texelFetch(uLabel,lc,0).rg;
  float L=lab.r;
  float dx=abs(c.x-uReveal.x), inY=step(abs(c.y-uReveal.y),uReveal.w+1.);
  float k=inY*clamp((uReveal.z-dx)/6.+(h21(c+7.7)-.5)*.5,0.,1.), rv=clamp((uReveal.z-dx)/10.,0.,1.)*uLabelVis;
  v*=1.-.55*lab.g*rv;
  float edge=min(uBox.z-abs(pc.x-uBox.x),uBox.w-abs(pc.y-uBox.y))/float(uCell.y), vq=uViewer*smoothstep(.5,3.5,edge);
  if(uDraw>0.&&abs(pc.x-uBox.x)<uBox.z&&abs(pc.y-uBox.y)<uBox.w){
    v*=mix(.75,.07,vq);
    v=max(v,.2*uBoxLift*(.55+.45*flow));
  }
  float quiet=uUi*uQuiet*max(calm(uCalm0,c),calm(uCalm1,c));
  v*=1.-.85*quiet;
  v=min(1.,v*(1.+.12*uBoost));

  float md=length(pc-uMouse.xy), mR=uMouse.z*uMouseDraw, mR0=mR*.7;
  bool inMouse=mR>1.&&md<mR&&h21(c+floor(t*5.))>(md-mR0)/(mR-mR0);
  if(mR>1.&&!inMouse&&md<mR*1.5) v=max(v,(1.-max(0.,md-mR)/(mR*.5))*.42*(1.-quiet));
  if(inMouse) v*=.25;
  if(v>.1){ idx=v<.22?G_DOT:v<.34?G_COLON:hexGlyph(c,t); col=pal(v); }
  if(inMouse){
    vec2 cd=texelFetch(uCode,cell,0).rg; int cg=int(cd.r*255.+.5), ck=int(cd.g*255.+.5);
    float vis=uMouseDraw*(1.-quiet);
    if(cg>0&&vis>.02){ idx=cg; col=syn(ck)*vis; }
  }

  bool shown=h21(c+6.6)<uLabelVis;
  if(k>0.&&k<1.&&shown&&L>.08){ idx=hexGlyph(c,t*20.); col=pal(.7+.3*k); }

  bool inBox=abs(pc.x-uBox.x)<uBox.z&&abs(pc.y-uBox.y)<uBox.w;
  if(uBar.x>0.&&abs(pc.x-uBox.x)<=uBox.z+.5*float(uCell.x)&&abs(pc.y-uBox.y)<=uBox.w+.5*float(uCell.y)&&h21(c+4.4)<uBar.x){
    float along=(pc.x-uBox.x+uBox.z)/(2.*uBox.z), ahead=along-uBar.y;
    if(ahead<-.006){ idx=RAMP[clamp(int((.4+.6*flow)*9.99),4,9)]; col=mix(vec3(.3,.56,.88),vec3(.62,.83,1.),flow); }
    else if(ahead<.006){ idx=hexGlyph(c,t*25.); col=vec3(.9,.96,1.); }
    if(uBar.z>=0.&&abs(along-uBar.z)<.018){ idx=hexGlyph(c,t*25.); col=vec3(.93,.97,1.); }
  }

  lineGlyph(c,lineDensity(pc,uBox,uOver,uDraw,uSigma)*(1.+.45*uBoxLift),flow,.1+.6*uBoxLift,idx,col);

  for(int i=0;i<12;i++){
    if(i>=uNavN) break;
    float dr=clamp(uUi*1.8-float(i)*.08,0.,1.)*uNavA[i];
    vec4 b=uNav[i];
    if(dr<=0.||(abs(pc.x-b.x)<b.z-uNavPad[i].x*.55&&abs(pc.y-b.y)<b.w-uNavPad[i].y*.45)) continue;
    float lift=i==uHover?.6:i==uPrimary?.15:0.;
    lineGlyph(c,lineDensity(pc,b,uOver*.35,dr,uSigma*.85),flow,lift,idx,col);
  }
  if(idx==0&&inBox&&h21(c+8.8)<vq){ outColor=cellOut(G_NONE,vec3(0)); return; }

  float boot=uRipple-length((pc-uOrigin)/uH)*.85-h21(c+3.1)*.05;
  if(boot<0.){ outColor=cellOut(G_NONE,vec3(0)); return; }
  if(boot<.04){ outColor=cellOut(h21(c+9.2)<.4?hexGlyph(c,t*30.):G_NONE,pal(.72)); return; }
  col*=smoothstep(.04,.45,boot);
  outColor=cellOut(idx==0&&inMouse?G_NONE:idx,boosted(col,uBoost));
}
`,back:`
uniform float uH, uTime, uIntro, uUi, uRipple, uBoost, uZoom, uQuiet;
uniform vec2 uPar;
uniform vec2 uRes;
uniform ivec2 uCell, uBackCell, uBack0;
uniform vec2 uDrift, uOrigin;
uniform vec4 uCalm0, uCalm1;
out vec4 outColor;
void main(){
  vec2 bc=vec2(ivec2(gl_FragCoord.xy)+uBack0), bs=vec2(uBackCell);
  vec2 sp=(bc+.5)*bs-uDrift, c=floor(sp/vec2(uCell));
  float t=uTime, quiet=uUi*uQuiet*max(calm(uCalm0,c),calm(uCalm1,c));
  float boot=uRipple-length((sp-uOrigin)/uH)*.85;
  vec2 bq0=bc*bs/uH*3.2, bctr=(uDrift+uRes*.5)/uH*3.2, bq=bctr+1.6*fov((bq0-bctr)/1.6,uZoom)+uPar*.051*(1.+.5*uZoom);
  vec3 bw=panelWarp(sp,t,uH); bq+=bw.xy/uH*3.2;
  float bv=smoothstep(.45,.82,fbm(bq+t*DRIFT2.yx*1.4+.8*vec2(fbm(bq*.7-t*.02),0.)))*(1.-.9*quiet);
  if(boot<.04||bv<.08||h21(bc+1.7)>.35+bv){ outColor=vec4(0); return; }
  int bi=bv<.3?G_DOT:bv<.55?G_COLON:hexGlyph(bc+500.,t);
  outColor=cellOut(bi,boosted(pal(.05+.25*bv)*smoothstep(.04,.45,boot),uBoost));
}
`,out:`
uniform sampler2D uAtlas, uAtlasBack, uFront, uBackTex;
uniform float uH;
uniform ivec2 uCell, uBackCell, uBack0;
uniform vec2 uDrift;
out vec4 outColor;
void main(){
  ivec2 px=ivec2(int(gl_FragCoord.x), int(uH-gl_FragCoord.y));
  ivec2 cell=px/uCell, lp=px-cell*uCell;
  vec4 f=texelFetch(uFront,cell,0); int idx=int(f.r*255.+.5);
  outColor=vec4(0,0,0,1);
  if(idx==G_NONE) return;
  if(idx>0){ outColor.rgb=f.gba*texelFetch(uAtlas,ivec2(idx*uCell.x+lp.x,lp.y),0).r; return; }
  vec2 bp=vec2(px)+uDrift, bc=floor(bp/vec2(uBackCell)); ivec2 blp=ivec2(bp-bc*vec2(uBackCell));
  vec4 b=texelFetch(uBackTex,ivec2(bc)-uBack0,0); int bi=int(b.r*255.+.5);
  if(bi>0) outColor.rgb=b.gba*texelFetch(uAtlasBack,ivec2(bi*uBackCell.x+blp.x,blp.y),0).r;
}
`};

const LUA_SNIPS=[`local v1 = game
local v2 = v1:getservice("players")
local v3 = v2.localplayer
local v4 = {}
local v5 = 0

local function fn1(v6, ...)
    return v4[v6] or v6
end

local v7
v7 = hookmetamethod(v1, "__namecall", function(v8, ...)
    local v9 = getnamecallmethod()
    if v9 == "fireserver" and not checkcaller() then
        v5 = v5 + 1
    end
    return v7(v8, ...)
end)

local v10
v10 = hookfunction(print, newcclosure(function(...)
    return v10(fn1(...))
end))`,
`-- fn2: merge tables into the cache
local function fn2(v11)
    for v12, v13 in pairs(v11) do
        v4[v12] = v13
    end
    return v11
end

local function fn3()
    local v14 = fn2({ a = 1, b = 2, c = 3 })
    return #v14 + v5
end

local v15
v15 = hookmetamethod(v1, "__index", function(v16, v17)
    if v17 == "walkspeed" then
        return 16
    end
    return rawget(v4, v17) or v15(v16, v17)
end)

task.spawn(fn3)`,
`local v18 = getrawmetatable(game)
local v19 = v18.__newindex
setreadonly(v18, false)

v18.__newindex = newcclosure(function(v20, v21, v22)
    if checkcaller() then
        return v19(v20, v21, v22)
    end
    if v21 == "jumppower" then
        v22 = math.clamp(v22, 0, 50)
    end
    return v19(v20, v21, v22)
end)

setreadonly(v18, true)`,
`local v23 = getgenv()
v23.fn4 = v23.fn4 or {}

local function fn5(v24, v25)
    local v26 = string.format("%s:%d", v24, v25)
    v23.fn4[#v23.fn4 + 1] = v26
    return v26
end

for v27 = 1, 10 do
    fn5("tick", v27 * 0x10)
    task.wait(0.25)
end

local v28 = hookfunction(warn, function(...)
    return fn5("warn", select("#", ...))
end)`,
`local v29 = workspace.currentcamera
local v30 = v3.character or v3.characteradded:wait()
local v31 = v30:waitforchild("humanoidrootpart")

local function fn6(v32)
    local v33 = (v32 - v31.position).magnitude
    if v33 > 250 then
        return nil, "too far"
    end
    return v33, nil
end

while task.wait(1 / 30) do
    local v34, v35 = fn6(v29.cframe.position)
    if not v34 then
        warn("fn6:", v35)
        break
    end
end`,
`local v36 = {}
v36.__index = v36

function v36.new(v37)
    return setmetatable({ id = v37, hits = 0, last = os.clock() }, v36)
end

function v36:fn7(v38)
    self.hits += v38 or 1
    self.last = os.clock()
    return self.hits >= 3 and true or false
end

local v39 = v36.new("0xdeadbeef")
local v40 = hookmetamethod(v39, "__tostring", function()
    return ("v36<%s>"):format(v39.id)
end)`,
`local v41 = {
    [1] = "hookfunction",
    [2] = "hookmetamethod",
    [3] = "newcclosure",
    [4] = "getnamecallmethod",
}

local function fn8(v42)
    local v43 = 0
    for v44 = 1, #v42 do
        v43 = bit32.bxor(v43 * 31, string.byte(v42, v44)) % 2 ^ 32
    end
    return v43
end

for v45, v46 in ipairs(v41) do
    print(v45, v46, fn8(v46))
end`,
`local v47 = coroutine.wrap(function()
    local v48 = 0
    repeat
        v48 = v48 + 1
        coroutine.yield(v48)
    until v48 >= 100
end)

local v49 = pcall(function()
    return v47() .. "" == nil
end)

if not v49 then
    -- fallback path
    local v50 = loadstring("return 1 + 1")
    print(v50 and v50() or 0)
end`];
for(let i=LUA_SNIPS.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[LUA_SNIPS[i],LUA_SNIPS[j]]=[LUA_SNIPS[j],LUA_SNIPS[i]]}
const LUA=LUA_SNIPS.join('\n\n').split('\n');
const LUA_KW=new Set(['and','break','do','else','elseif','end','false','for','function','if','in','local','nil','not','or','repeat','return','then','true','until','while','self']);
const LUA_FN=new Set(['game','workspace','print','warn','pairs','ipairs','select','rawget','setmetatable','getrawmetatable','setreadonly','pcall','loadstring','task','math','string','coroutine','bit32','os','hookfunction','hookmetamethod','newcclosure','checkcaller','getnamecallmethod','getgenv']);
function luaClasses(line){const out=new Uint8Array(line.length);let i=0;
  while(i<line.length){const ch=line[i],rest=line.slice(i);let m;
    if(rest.startsWith('--')){out.fill(4,i);break}
    if(ch==='"'||ch==="'"){let j=i+1;while(j<line.length&&line[j]!==ch)j+=line[j]==='\\'?2:1;out.fill(2,i,j+1);i=j+1;continue}
    if((m=/^(0x[0-9a-f]+|\d+(\.\d+)?)/i.exec(rest))&&!/[\w]/.test(line[i-1]||'')){out.fill(3,i,i+m[0].length);i+=m[0].length;continue}
    if((m=/^[a-z_]\w*/i.exec(rest))){const w=m[0],call=/^\s*[(:"{]/.test(line.slice(i+w.length));
      out.fill(LUA_KW.has(w)?1:LUA_FN.has(w)?5:call?6:0,i,i+w.length);i+=w.length;continue}
    if(/[=+\-*/%#<>~^.,:;()[\]{}]/.test(ch))out[i]=7;
    i++}
  return out}
const LUA_CLS=LUA.map(luaClasses);
const LUA_W=64+Math.floor(Math.random()*20),LUA_SHIFT=[...Array(64)].map(()=>Math.floor(Math.random()*LUA.length));
const LABEL='aquabeary';
const GLYPHS=[...Array(95)].map((_,i)=>String.fromCharCode(32+i));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,phone=matchMedia('(max-width:640px)');

function springAt(t,w,z=.8){if(t<=0)return 0;
  if(z>=1)return 1-Math.exp(-w*t)*(1+w*t);
  const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))}
class Spring{
  constructor(v=0,w=12,z=.8){this.v=v;this.vel=0;this.to=v;this.w=w;this.z=z}
  set(v){this.v=this.to=v;this.vel=0}
  step(dt){for(let left=dt;left>1e-6;left-=1/240){const h=Math.min(left,1/240);
    this.vel+=(-this.w*this.w*(this.v-this.to)-2*this.z*this.w*this.vel)*h;this.v+=this.vel*h}return this.v}
}
function cssSpring(name,span,w,z){const end=springAt(span,w,z);
  document.documentElement.style.setProperty(name,`linear(${Array.from({length:41},(_,i)=>(springAt(i/40*span,w,z)/end).toFixed(4)).join(',')})`)}
cssSpring('--spring',.6,11,.78);cssSpring('--spring-soft',.7,7,1);cssSpring('--spring-crit',.6,11,1);
const q=new URLSearchParams(location.search),FREEZE=q.has('t')?parseFloat(q.get('t')):null,OG=q.has('og');
const cv=$('field');
const gl=q.has('nogl')?null:cv.getContext('webgl2',{antialias:false,alpha:false});
const S={focus:-1,lock:null,mouse:null,lens:null,lensDraw:0,scroll:0,poke:0};
let boxEls=[],scroller=null;

const HEAD='#version 300 es\nprecision highp float;\nprecision highp int;\n';
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function program(id){
  const prog=gl.createProgram();
  gl.attachShader(prog,shader(gl.VERTEX_SHADER,HEAD+'in vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,HEAD+SHADERS.common+SHADERS[id]));
  gl.bindAttribLocation(prog,0,'p');gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
  const locs={};return{prog,u:n=>locs[n]??=gl.getUniformLocation(prog,n)};
}
function texture(unit){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  for(const p of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for(const p of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);return t}
function upload(unit,w,h,fmt,type,data){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,S.tex[unit]);
  const[internal,format]=fmt;gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,data)}
function target(unit,w,h,old){if(old)gl.deleteFramebuffer(old);upload(unit,w,h,[gl.RGBA8,gl.RGBA],gl.UNSIGNED_BYTE,null);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,S.tex[unit],0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return fb}

function setupGL(){
  S.F=program('front');S.B=program('back');S.O=program('out');
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  S.tex=[0,1,2,3,4,5].map(texture);
  gl.useProgram(S.F.prog);gl.uniform1i(S.F.u('uLabel'),1);gl.uniform1i(S.F.u('uCode'),2);
  gl.useProgram(S.O.prog);gl.uniform1i(S.O.u('uAtlas'),0);gl.uniform1i(S.O.u('uAtlasBack'),3);
  gl.uniform1i(S.O.u('uFront'),4);gl.uniform1i(S.O.u('uBackTex'),5);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
}

function buildAtlas(unit,cw,ch,fsDev){
  const a=document.createElement('canvas');a.width=GLYPHS.length*cw;a.height=ch;
  const x=a.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,a.width,a.height);
  x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`${fsDev}px "Geist Mono",ui-monospace,monospace`;
  GLYPHS.forEach((g,i)=>x.fillText(g,i*cw+cw/2,ch/2+1));
  upload(unit,a.width,a.height,[gl.R8,gl.RED],gl.UNSIGNED_BYTE,a);
}

function buildLabel(){
  const{cols,rows,cw,ch,dpr}=S,SS=4,W=innerWidth,H=innerHeight;
  const o=document.createElement('canvas');o.width=cols*SS;o.height=rows*SS;const x=o.getContext('2d',{willReadFrequently:true});
  const font=F=>`800 semi-expanded ${F}px "Martian Mono"`;
  const lines=W/H<.8?['aqua','beary']:[LABEL];
  x.font=font(100);x.fontStretch='semi-expanded';
  const widest=Math.max(...lines.map(l=>x.measureText(l).width)),F=100*Math.min(W*(lines.length>1?.74:.62),1100)/widest;
  x.font=font(F);x.fontStretch='semi-expanded';const m=x.measureText(LABEL);
  const A=m.actualBoundingBoxAscent,D=m.actualBoundingBoxDescent,lh=F*.92,blockH=A+D+lh*(lines.length-1);
  const base=(lh-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2+m.fontBoundingBoxAscent;
  const over=Math.max(14,F*.24),padY=F*.32,cx=W/2,cy=Math.max(H*.33,blockH/2+padY+over+96),top=cy-blockH/2;let half=0;
  x.setTransform(SS*dpr/cw,0,0,SS*dpr/ch,0,0);x.fillStyle='#fff';
  lines.forEach((l,i)=>{const lm=x.measureText(l),w=lm.actualBoundingBoxRight-lm.actualBoundingBoxLeft;
    half=Math.max(half,w/2);x.fillText(l,cx-w/2+lm.actualBoundingBoxLeft,top+A+i*lh)});
  const img=x.getImageData(0,0,o.width,o.height).data,den=new Float32Array(cols*rows);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let s=0;for(let j=0;j<SS;j++)for(let i=0;i<SS;i++)s+=img[((r*SS+j)*o.width+c*SS+i)*4];den[r*cols+c]=s/(SS*SS*255)}
  const halo=blur(blur(den,cols,rows,8,0),cols,rows,0,3),data=new Uint8Array(cols*rows*2);
  for(let i=0;i<den.length;i++){data[i*2]=den[i]*255;data[i*2+1]=Math.min(1,halo[i]*3.5)*255}
  upload(1,cols,rows,[gl.RG8,gl.RG],gl.UNSIGNED_BYTE,data);
  S.L={cx,cy,half,bx:half+F*.4,by:blockH/2+padY,over,F,lines,lh,top:top+A-base};
}
function placeHome(){const L=S.L,u=$('under'),st=$('stage'),h=$('label');if(!u||!st)return;
  u.style.top=`${L.cy+L.by+L.over+28}px`;
  if(h){h.classList.add('shown');h.replaceChildren(...L.lines.flatMap((l,i)=>{const at=l.indexOf('.gg'),tld=document.createElement('span');
      tld.className='tld';tld.textContent='.gg';return[...(i?[document.createElement('br')]:[]),...(at<0?[l]:[l.slice(0,at),tld,l.slice(at+3)])]}));
    L.pad=Math.round(L.F*.3);Object.assign(h.style,{left:`${L.cx}px`,top:`${L.top-L.pad}px`,padding:`${L.pad}px`,
      fontSize:`${L.F}px`,lineHeight:`${L.lh}px`});
    L.tw=h.offsetWidth;L.th=h.offsetHeight;L.shown=''}
  Object.assign(st.style,{left:`${L.cx-L.bx}px`,top:`${L.cy-L.by}px`,width:`${L.bx*2}px`,height:`${L.by*2}px`});
}
function placeLabel(cy,hx,hy,draw){const L=S.L,h=$('label');if(!h||!L.tw)return;
  const cell=S.cw/S.dpr,rx=Math.max(0,hx*draw+(8*clamp01(hx*draw/L.bx)-6)*cell),ry=hy*draw,dy=cy-L.cy,top=L.top-L.pad+dy;
  const side=Math.max(0,L.tw/2-rx),ins=[Math.max(0,cy-ry-top),side,Math.max(0,top+L.th-cy-ry),side];
  const s=`${clamp01(SP.label.v).toFixed(3)}|${dy.toFixed(1)}|${ins.map(v=>v.toFixed(1)).join(' ')}`;if(s===L.shown)return;L.shown=s;
  Object.assign(h.style,{opacity:OG?1:clamp01(SP.label.v),transform:`translate(-50%,${dy}px)`,
    clipPath:OG||draw>0&&ins.every(v=>v<.5)?'none':draw>0?`inset(${ins.map(v=>v+'px').join(' ')})`:'inset(50%)'});
}
function blur(a,cols,rows,rx,ry){const o=new Float32Array(a.length);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let s=0,n=0;
    for(let j=-ry;j<=ry;j++)for(let i=-rx;i<=rx;i++){const cc=c+i,rr=r+j;if(cc<0||rr<0||cc>=cols||rr>=rows)continue;s+=a[rr*cols+cc];n++}
    o[r*cols+c]=s/n}return o}

function buildCode(){
  const{cols,rows}=S,data=new Uint8Array(cols*rows*2);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const page=Math.floor(c/LUA_W),li=(r+LUA_SHIFT[page%LUA_SHIFT.length])%LUA.length,line=LUA[li],k=c%LUA_W-2,o=2*(r*cols+c);
    const ch=k>=0&&k<line.length?line.charCodeAt(k):32;data[o]=ch>=32&&ch<127?ch-32:0;data[o+1]=k>=0&&k<line.length?LUA_CLS[li][k]:0}
  upload(2,cols,rows,[gl.RG8,gl.RG],gl.UNSIGNED_BYTE,data);
}

function snapBox(cx,cy,hx,hy){const{dpr,cw,ch}=S;
  return[(Math.round(cx*dpr/cw-.5)+.5)*cw,(Math.round(cy*dpr/ch-.5)+.5)*ch,Math.round(hx*dpr/cw)*cw,Math.round(hy*dpr/ch)*ch]}

const MAXBOX=12,boxSp=new WeakMap();
function buildBoxes(){
  const data=new Float32Array(MAXBOX*4),pads=new Float32Array(MAXBOX*2);let n=0;
  S.primary=-1;S.boxIndex=new Map();S.boxIn=[];S.boxEl=[];
  for(const el of boxEls){const fixed=!scroller?.contains(el);if(fixed)el.style.transform='';
    const b=el.getBoundingClientRect();if(!b.width||b.bottom<-60||b.top>innerHeight+60||n>=MAXBOX)continue;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden'||(el.id==='nav'?!phone.matches:phone.matches&&el.closest('#nav')))continue;
    const cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2,box=snapBox(cx,cy,b.width/2,b.height/2);
    if(fixed)el.style.transform=`translate(${box[0]/S.dpr-cx}px,${box[1]/S.dpr-cy}px)`;
    data.set(box,n*4);pads.set([parseFloat(cs.paddingLeft)*S.dpr,parseFloat(cs.paddingTop)*S.dpr],n*2);S.boxIn[n]=!fixed;
    if(!boxSp.has(el))boxSp.set(el,new Spring(el.dataset.boxGone||S.started?0:1,12,1));
    if(el.hasAttribute('data-primary')||el.hasAttribute('aria-current'))S.primary=n;S.boxIndex.set(el,n);S.boxEl[n]=el;n++}
  S.nav=data;S.navPad=pads;S.navN=n;S.navA??=new Float32Array(MAXBOX).fill(1);
}
function trackBoxes(ms){S.trackUntil=Math.max(S.trackUntil||0,performance.now()+ms)}
function calmRect(el){const b=el.getBoundingClientRect(),{dpr,cw,ch}=S;
  return[b.left*dpr/cw-2,b.top*dpr/ch-1,b.right*dpr/cw+2,b.bottom*dpr/ch+1]}
function calmColumn(el){const r=calmRect(el);return[r[0],-2,r[2],S.rows+2]}

function resize(){
  S.dpr=Math.min(devicePixelRatio||1,2);
  const fs=Math.max(5,Math.min(10,innerWidth/200));
  const m=document.createElement('canvas').getContext('2d');m.font=`${fs}px "Geist Mono"`;
  S.cw=Math.max(3,Math.round(m.measureText('M').width*S.dpr));S.ch=Math.max(5,Math.round(fs*1.18*S.dpr));
  cv.width=Math.floor(innerWidth*S.dpr);cv.height=Math.floor(innerHeight*S.dpr);
  cv.style.width=innerWidth+'px';cv.style.height=innerHeight+'px';
  S.cols=Math.ceil(cv.width/S.cw);S.rows=Math.ceil(cv.height/S.ch);
  S.bw=Math.max(2,Math.round(S.cw*.62));S.bh=Math.max(4,Math.round(S.ch*.62));
  S.bcols=Math.ceil(cv.width/S.bw)+2;S.brows=Math.ceil(cv.height/S.bh)+2;
  buildAtlas(0,S.cw,S.ch,fs*S.dpr);buildAtlas(3,S.bw,S.bh,fs*.62*S.dpr);buildLabel();buildCode();
  S.fbFront=target(4,S.cols,S.rows,S.fbFront);S.fbBack=target(5,S.bcols,S.brows,S.fbBack);
  S.calm0=S.calm1=null;S.drawn=0;layoutPage();
  if(viewer&&viewer.style.display==='grid')placeViewer();
}
function layoutPage(){if(!gl)return;
  placeHome();buildBoxes();
  const b=document.querySelector('.top .brand'),brand=b?calmRect(b):[-99,-99,-98,-98],nav=document.body.classList.contains('menu-open')&&calmRect($('nav'));
  S.calm0T=nav?[brand[0],brand[1],Math.max(brand[2],nav[2]),Math.max(brand[3],nav[3])]:brand;S.calm0??=[...S.calm0T];
  const u=$('under'),d=document.querySelector('.doc');
  if(u!==S.watched){underWatch.disconnect();if(u)underWatch.observe(u);S.watched=u}
  S.calm1T=u?underCalm(u):d?calmColumn(d):[-99,-99,-98,-98];S.calm1??=[...S.calm1T];
}
const underWatch=new ResizeObserver(()=>trackBoxes(300));
function underCalm(u){const r=calmRect(u),o=document.body.classList.contains('choosing')&&$('swhome');if(!o)return r;
  const s=calmRect(o);return[Math.min(r[0],s[0]),r[1],Math.max(r[2],s[2]),Math.max(r[3],s[3])]}

const parX=new Spring(0,5,1),parY=new Spring(0,5,1),scrollSp=new Spring(0,7,1),SCROLL_PAR=7.2;
function stepPar(dt){const m=reduce?null:S.mouse,h=innerHeight/2;
  parX.to=m?(m.x-innerWidth/2)/h:0;parY.to=m?(m.y-h)/h:0;
  return[parX.step(dt),parY.step(dt)+scrollSp.step(dt)/innerHeight*SCROLL_PAR]}
const LENS=80,lensX=new Spring(0,18,.9),lensY=new Spring(0,18,.9),lensSize=new Spring(0,12,.75);
function overText(){const m=S.mouse,r=S.calm1;if(HOME||!m||!r)return false;
  const x=m.x*S.dpr/S.cw;return x>r[0]-4&&x<r[2]+4}
function stepLens(dt,live){
  if(S.mouse&&(!S.lens||lensSize.v<.01)){lensX.set(S.mouse.x);lensY.set(S.mouse.y)}
  if(S.mouse){lensX.to=S.mouse.x;lensY.to=S.mouse.y}
  lensSize.to=live&&S.mouse&&!S.lock&&!overText()?1:0;
  S.lens=[lensX.step(dt),lensY.step(dt)];S.lensDraw=Math.max(0,lensSize.step(dt));
}

const WAKE=16,WAKE_MS=40,WAKE_LIFE=WAKE*WAKE_MS,trail=[];let lastSample=null,vel=[0,0];
function stepWake(now){
  const m=S.mouse;
  if(m&&(!lastSample||now-lastSample.t>=WAKE_MS)){
    if(lastSample){const k=1000/(now-lastSample.t);vel=[vel[0]+((m.x-lastSample.x)*k-vel[0])*.35,vel[1]+((m.y-lastSample.y)*k-vel[1])*.35]}
    lastSample={x:m.x,y:m.y,t:now};
    if(Math.hypot(vel[0],vel[1])>60){trail.push({x:m.x,y:m.y,t:now,vx:vel[0],vy:vel[1]});if(trail.length>WAKE)trail.shift()}
  }
  const pos=new Float32Array(WAKE*4),str=new Float32Array(WAKE);
  trail.forEach((s,i)=>{const age=(now-s.t)/WAKE_LIFE;if(age>=1)return;
    const cap=Math.min(1,2500/Math.max(1,Math.hypot(s.vx,s.vy))),rise=clamp01(age/.15);
    pos.set([s.x*S.dpr,s.y*S.dpr,s.vx*cap*S.dpr,s.vy*cap*S.dpr],i*4);str[i]=rise*rise*(3-2*rise)*(1-age)*(1-age)});
  return[pos,str];
}

let say,viewer,fileIn,statusEl,SAY_IDLE;
const APP={state:'idle',since:0,file:null,req:null,why:'',shimmer:-1,shown:false,peek:0,place:null};
const FOV_IDLE=2,FOV_START=-.8,FOV_READ=.8;
const SP={label:new Spring(1,10,.9),bar:new Spring(0,11,.9),center:new Spring(0,15,1),box:new Spring(0,16,1),
  prog:new Spring(0,12,.95),lift:new Spring(0,14,.65),boost:new Spring(0,12,.75),zoom:new Spring(HOME?FOV_IDLE:FOV_READ,8,1),
  shade:new Spring(0,5,1),quiet:new Spring(1,9,1),present:new Spring(HOME?1:0,13,1),tone:new Spring(HOME?0:1,8,1)};
const BUSY=['loading','decompiling','opening'];
function go(state){APP.state=state;APP.since=performance.now()}
function tell(text){if(!say||say.dataset.to===text)return;const same=say.textContent===text;say.dataset.to=text;
  if(!same)morphText(say,text,420)}
function morphText(node,to,ms){const from=node.textContent,t0=performance.now(),id=node._morph=(node._morph||0)+1;
  const tick=now=>{if(node._morph!==id)return;const k=Math.min(1,(now-t0)/ms),n=Math.floor(k*to.length);
    const len=Math.max(n,Math.round(from.length+(to.length-from.length)*k));let s=to.slice(0,n);
    for(let i=n;i<len;i++){const c=to[i]??from[i]??'';s+=c===' '?' ':'0123456789abcdef'[Math.random()*16|0]}
    node.textContent=k<1?s:to;if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}

const FREE_PER_DAY=100,utcDay0=()=>Math.floor(Date.now()/864e5);
const FREE={left:null,day:-1},freeLeft=()=>FREE.day===utcDay0()?FREE.left:null;
const resetIn=()=>{const m=new Date();m.setUTCHours(24,0,0,0);const h=Math.ceil((m-Date.now())/36e5);return h<=1?'under an hour':`${h} h`};
const knownOut=()=>!isMember()&&freeLeft()===0;
const DAY_OF=t=>new Date(t).toLocaleDateString('en',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function showQuota(){const el=$('quota');if(!el)return;const left=freeLeft();
  const t=isMember()?`Member until ${DAY_OF(ME.until)} · your decompiles aren't counted`
    :left==null?`${FREE_PER_DAY} free decompiles a day`:left>0?`${left} of ${FREE_PER_DAY} free decompiles left today`
    :`No free decompiles left today · more in ${resetIn()}`;
  if(el.textContent!==t)morphText(el,t,380)}

const API_ORIGIN='';
const ME={known:false,in:false,until:null};
const isMember=()=>!!ME.until&&Date.parse(ME.until)>Date.now();
function api(path,{method='GET',body}={}){
  const init={method,credentials:'include',cache:'no-store',headers:{}};
  if(body!==undefined){init.headers['Content-Type']='application/json';init.body=JSON.stringify(body)}
  return fetch(API_ORIGIN+path,init).then(async r=>({status:r.status,body:r.status===204?null:await r.json().catch(()=>null)}),()=>({status:0,body:null}))}
let sessionAsk=null;
function loadSession(again){if(sessionAsk&&!again)return sessionAsk;
  return sessionAsk=api('/v1/session').then(a=>{ME.known=a.status===200||a.status===401;ME.in=a.status===200;
    ME.until=ME.in?a.body?.paidUntil??null:null;if(ME.in&&a.body?.settings)seedChoice(a.body.settings);showQuota();return a})}

const API=`${API_ORIGIN}/v1/decompile`;
const wantOf=o=>JSON.stringify(o);
const base64Of=file=>new Promise((ok,fail)=>{const r=new FileReader();
  r.onload=()=>{const u=String(r.result),i=u.indexOf(',');ok(i<0?'':u.slice(i+1))};r.onerror=()=>fail(r.error);r.readAsDataURL(file)});
const SWITCHES={"switches":[{"name":"free-lines","api":"freeLines","label":"Readable layout"},{"name":"line-notes","api":"lineNotes","label":"Function line numbers"},{"name":"inferred-types","api":"inferredTypes","label":"Inferred types"},{"name":"fold-constants","api":"foldConstants","label":"Fold constants"},{"name":"model-names","api":"modelNames","label":"Model names"},{"name":"drop-dead-code","api":"dropDeadCode","label":"Drop dead code"},{"name":"upvalue-notes","api":"upvalueNotes","label":"Upvalue notes"},{"name":"upvalue-notes-own-line","api":"upvalueNotesOwnLine","label":"Upvalue notes on own line"},{"name":"compound-everywhere","api":"compoundEverywhere","label":"Compound assignment"},{"name":"positive-branches","api":"positiveBranches","label":"Positive conditions"},{"name":"early-exits","api":"earlyExits","label":"Early returns"},{"name":"paragraph-breaks","api":"paragraphBreaks","label":"Paragraph breaks"},{"name":"inline-calls","api":"inlineCalls","label":"Inline small calls"},{"name":"reroll-loops","api":"rerollLoops","label":"Roll up loops"},{"name":"unfold-math","api":"unfoldMath","label":"Math constants"},{"name":"const-locals","api":"constLocals","label":"Const locals"},{"name":"field-functions","api":"fieldFunctions","label":"Field functions"},{"name":"mutable-globals","api":"mutableGlobals","label":"Mutable globals"}],"presets":[{"name":"faithful","on":[]},{"name":"balanced","on":["free-lines","line-notes","inferred-types","model-names","upvalue-notes","upvalue-notes-own-line","compound-everywhere","positive-branches","early-exits","paragraph-breaks","reroll-loops","const-locals","field-functions","mutable-globals"]},{"name":"readable","on":["free-lines","line-notes","inferred-types","fold-constants","model-names","drop-dead-code","upvalue-notes","upvalue-notes-own-line","compound-everywhere","positive-branches","early-exits","paragraph-breaks","inline-calls","reroll-loops","unfold-math","const-locals","field-functions","mutable-globals"]}]};
const CHOICE={preset:'balanced',over:{}};
const presetOn=(name,s)=>(SWITCHES.presets.find(p=>p.name===name)??{on:[]}).on.includes(s.name);
const switchOn=(c,s)=>c.over[s.api]??presetOn(c.preset,s);
const optionsOf=c=>({preset:c.preset,...Object.fromEntries(SWITCHES.switches.filter(s=>s.api in c.over).map(s=>[s.api,c.over[s.api]]))});
function settingOf(r,fallback){const s=r?.setting;if(!s||typeof s!=='object')return{choice:structuredClone(fallback),on:{},implied:{}};
  return{choice:{preset:String(s.preset),over:{...(s.overrides??{})}},on:s.switches??{},implied:s.implied??{}}}
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const STREAM_STATUS={'out-of-credits':402,'rate-limited':429,'unavailable':503};
function streamAnswer(last,x){if(last?.stage==='done'){const{stage,freeRemaining,memberUntil,...body}=last;return{status:200,body}}
  if(last?.stage!=='error')return{status:0};const code=last.error?.code;
  return{status:STREAM_STATUS[code]??500,body:{error:last.error},retry:x.getResponseHeader('Retry-After')}}
function send(file,options){const x=new XMLHttpRequest(),req={sent:0,answer:null,want:wantOf(options),renaming:null};
  x.open('POST',API);x.withCredentials=true;x.setRequestHeader('Content-Type','application/json');
  x.setRequestHeader('Accept','application/x-ndjson, application/json');x.responseType='text';x.timeout=420000;
  x.upload.onprogress=e=>{if(e.lengthComputable&&e.total)req.sent=e.loaded/e.total};
  x.upload.onload=()=>req.sent=1;
  let seen=0,last=null;const streamed=()=>/ndjson/i.test(x.getResponseHeader('Content-Type')||'');
  const read=all=>{const t=x.responseText,end=all?t.length:t.lastIndexOf('\n')+1;if(end<=seen)return;
    for(const line of t.slice(seen,end).split('\n')){const ev=line.trim()&&parse(line);if(!ev)continue;
      if(ev.stage==='renaming')req.renaming={done:ev.done,total:ev.total};else if(ev.stage==='done'||ev.stage==='error')last=ev}
    seen=end};
  x.onprogress=()=>{if(streamed())read(false)};
  x.onload=()=>{const left=x.getResponseHeader('Free-Remaining'),until=x.getResponseHeader('Member-Until');req.sent=1;
    if(left!=null&&left!==''){FREE.left=+left;FREE.day=utcDay0()}
    if(until&&!isNaN(Date.parse(until))){ME.in=true;ME.until=until}
    if(streamed()){read(true);if(typeof last?.freeRemaining==='number'){FREE.left=last.freeRemaining;FREE.day=utcDay0()}
      req.answer=streamAnswer(last,x);return}
    req.answer={status:x.status,body:parse(x.responseText),retry:x.getResponseHeader('Retry-After')}};
  x.onerror=x.ontimeout=()=>req.answer={status:0};
  base64Of(file).then(b=>x.send(JSON.stringify({bytecode:b,options})),()=>req.answer={status:0});return req}
const FAILED={'too-large':'That file is over the size limit','missing-bytecode':'That file is empty',
  'not-luau-bytecode':"That file isn't Luau bytecode",'container':"That's a place or model file, not one script",'unsupported-version':"That bytecode version isn't read yet",
  'damaged-bytecode':'That bytecode is damaged or cut short','too-many-at-once':'Wait for one of your other decompiles to finish',
  'timed-out':'That file took too long to decompile'};
function failure({status,body,retry}){const code=body?.error?.code;
  if(!status)return"Couldn't reach the decompiler · try again";
  if(code==='rate-limited')return`Too many this minute · try again in ${retry||60} s`;
  if(code==='unavailable')return+retry>600?'The decompiler is off until midnight UTC':'The decompiler is busy · try again shortly';
  return FAILED[code]??'Something failed on our side · try again'}
function land(){const{answer:a,want}=APP.req;APP.req=null;showQuota();
  if(a.status===200&&typeof a.body?.source==='string'){APP.madeWith=want;APP.made=settingOf(a.body,CHOICE).choice;return openViewer(a.body)}
  if(a.status===402){FREE.left=0;FREE.day=utcDay0();showQuota();document.body.classList.add('wall');return go('turned')}
  APP.why=failure(a);go('failed')}
function stepApp(now,dt){
  const e=(now-APP.since)/1000,name=APP.file?.name??'';
  let label=1,bar=0,box=0,center=0,lift=0,boost=0,prog=SP.prog.to;APP.shimmer=-1;
  switch(APP.state){
    case 'idle':tell(SAY_IDLE);lift=S.overStage?.35:0;prog=0;break;
    case 'drag':lift=1;boost=1;tell('Drop it anywhere to decompile');break;
    case 'wall':lift=.35;prog=0;tell("That's today's free decompiles");break;
    case 'turned':prog=0;lift=.35;label=e>.3?1:0;tell("That's today's free decompiles");if(e>1)go('wall');break;
    case 'failed':prog=0;lift=.35;label=e>.3?1:0;tell(APP.why);break;
    case 'place':prog=0;lift=.35;tell(APP.why);break;
    case 'loading':
      label=0;center=1;bar=e>.15?1:0;prog=APP.req.sent;
      stage('upload',`uploading ${name}…`,`${Math.round(SP.prog.v*100)}%`);
      if(e>.6&&APP.req.answer&&APP.req.answer.status!==200)land();
      else if(e>.6&&SP.prog.v>.995){stage('upload',`uploading ${name}…`,'100%');go('decompiling')}break;
    case 'decompiling':{
      label=0;center=1;bar=1;prog=1;APP.shimmer=(e/.6)%1;stage('decompile','decompiling…','');
      const rn=APP.req.renaming;if(rn){RENAMED.to=rn.done;RENAMED.step(dt)}
      if(rn&&e>.35)stage('rename','renaming…',`${Math.round(RENAMED.v)} / ${rn.total}`);
      const counted=!rn||RENAMED.v>rn.done-.5||e>8;
      if(e>(rn?.95:.6)&&counted&&APP.req.answer)land();break}
    case 'opening':
      label=0;center=1;prog=1;box=1;
      if(!APP.shown&&SP.box.v>.55){APP.shown=true;viewer.classList.add('show');V.start=now}
      if(SP.box.v>.97&&Math.abs(SP.box.vel)<.3)go('viewer');break;
    case 'viewer':label=0;center=1;box=1;
      if(APP.redo?.answer)relanded();else if(APP.redo&&APP.redo.renaming!==APP.redo.told){
        APP.redo.told=APP.redo.renaming;showChoice()}break;
    case 'closing':
      label=e>.2?1:0;tell(SAY_IDLE);
      if(APP.shown){APP.shown=false;viewer.classList.remove('show');APP.redo=null;viewer.classList.remove('redoing')}
      if(e>.18&&viewer.style.display==='grid')viewer.style.display='none';
      if(e>.22)document.body.classList.remove('viewing');
      if(SP.box.v<.02&&e>.4){APP.file=null;go('idle');homeSwitches(true);showChoice()}break;
  }
  const home=S.goal??HOME,base=home?FOV_IDLE:FOV_READ,present=home?1:0,tone=home?0:1;
  const zoom=base+({drag:1,loading:2,decompiling:2,opening:-1,viewer:-1}[APP.state]??0)*(1+.5*base);
  const opening=APP.state==='opening'||APP.state==='viewer';
  SP.box.w=opening?11:16;SP.zoom.w=opening?SP.box.w:8;
  const shade=['opening','viewer'].includes(APP.state)?.9:0;
  const cl=document.body.classList;cl.toggle('busy',BUSY.includes(APP.state));
  const away=cl.contains('busy')||cl.contains('viewing'),quiet=away||S.goal!=null?0:1;
  SP.quiet.w=S.goal!=null?18:9;
  const to={label,bar,box,center,prog,lift,boost,zoom,shade,quiet,present,tone};
  for(const k in SP){SP[k].to=to[k];SP[k].step(dt)}
  if(APP.state==='idle'&&SP.prog.v>0&&SP.bar.v<.01)SP.prog.set(0);
  statusEl?.classList.toggle('on',APP.state==='loading'&&e>.25||APP.state==='decompiling');
  cl.toggle('drop',APP.state==='drag');
  if(APP.shown)decodeViewer(now);
  for(let i=0;i<S.navN;i++){const el=S.boxEl[i],sp=boxSp.get(el);sp.w=S.goal!=null?20:12;
    sp.to=away||S.goal!=null&&S.boxIn[i]||el.dataset.boxGone?0:1;S.navA[i]=clamp01(sp.step(dt))}
}
let stages=[];const RENAMED=new Spring(0,4,1);
function stage(key,text,pct){let line=stages.find(l=>l.key===key);
  if(!line){const p=document.createElement('p'),pct=document.createElement('span');p.className='stage';pct.className='pct';
    p.append(document.createElement('span'),pct);
    statusEl.append(p);line={key,el:p};stages.push(line);stages.forEach((l,i)=>{const up=stages.length-1-i;l.el.style.setProperty('--up',up);l.el.classList.toggle('past',up>0)})}
  const[t,n]=line.el.children;if(t.textContent!==text)t.textContent=text;if(n.textContent!==pct)n.textContent=pct}
function clearStages(){stages=[];RENAMED.set(0);if(statusEl)statusEl.textContent=''}

function viewRect(){const W=innerWidth,H=innerHeight,m=Math.max(20,Math.min(W,H)*.035);return[W/2,H/2,W/2-m,H/2-m]}
function placeViewer(){const[cx,cy,hx,hy]=viewRect();
  Object.assign(viewer.style,{left:`${cx-hx}px`,top:`${cy-hy}px`,width:`${hx*2}px`,height:`${hy*2}px`})}
function openViewer(result){
  homeSwitches(false);fillViewer(APP.file,result);document.body.classList.add('viewing');
  viewer.style.display='grid';placeViewer();go('opening');
}

const fmtSize=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(1)} MB`;
const VERDICTS=['decompiled-unverified','marked','refused'],UNMARKED=['function-refused','spelling','unverifiable','names-partial','names-unavailable'];
function namesLine(notes){const n=(Array.isArray(notes)?notes:[]).find(x=>x?.code==='names-partial'||x?.code==='names-unavailable');if(!n)return'';
  const m=/naming (\d+) of (\d+)/.exec(n.message??''),num=s=>(+s).toLocaleString('en');
  if(n.code==='names-partial'&&m)return`Named ${num(m[1])} of ${num(m[2])} values; the rest keep default names.`;
  return n.code==='names-unavailable'?'The naming model didn’t answer, so values keep their default names.':String(n.message??'')}
function verdictNote({verdict,notes}){const all=Array.isArray(notes)?notes:[],s=n=>n===1?'':'s';
  const refused=all.filter(n=>n?.code==='function-refused').length,marked=all.filter(n=>!UNMARKED.includes(n?.code)).length,parts=[];
  if(refused)parts.push(`${refused} function${s(refused)} refused`);
  if(marked)parts.push(`${marked} marked place${s(marked)}`);
  if(verdict==='refused')parts.push('not counted');
  return parts.join(' · ')}
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const KW=new Set('and break continue do else elseif end for function if in local not or repeat return then until while'.split(' '));
const CON=new Set(['nil','true','false','self']);
const GL=new Set(('_G shared game workspace script Instance Enum loadstring require getfenv setfenv print warn error assert '+
  'type typeof pairs ipairs next select tostring tonumber pcall xpcall rawget rawset rawequal setmetatable getmetatable '+
  'math string table task coroutine bit32 buffer utf8 os debug').split(' '));
const LEX=/(--\[(=*)\[)|(--.*)|(\[(=*)\[)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)|(0[xX][\da-fA-F_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|(:\s+)(?=[A-Za-z_{(])/g;
const LOUD=/^-- note:|^--   (fix: |[^\s\d])/,MARK=/^\s*(-- note:|--   (fix: |[^\s\d]))/;
const span=(k,t)=>k?`<span class="${k}">${esc(t)}</span>`:esc(t);
const RUN=100,CUT='</span><span class="run">';
function highlight(line,st){let h='',at=0,ty=false,m,lit=0;
  const close=(eq,from)=>{const j=line.indexOf(`]${'='.repeat(eq)}]`,from);return j<0?-1:j+eq+2};
  if(st){const e=close(st.eq,0);h=span(st.com?'com':'str',e<0?line:line.slice(0,e));if(e<0)return[h,st];at=e;st=null}
  LEX.lastIndex=at;
  while((m=LEX.exec(line))){h+=esc(line.slice(at,m.index));let t=m[0],k='';
    if(m[1]||m[4]){const eq=(m[2]??m[5]).length,e=close(eq,m.index+t.length);k=m[1]?'com':'str';
      if(e<0){st={com:!!m[1],eq};t=line.slice(m.index)}else t=line.slice(m.index,e)}
    else if(m[3])k=LOUD.test(t)?'note':'com';
    else if(m[6])k='str';
    else if(m[7])k='num';
    else if(m[8])k=KW.has(t)?'kw':CON.has(t)?'con':ty?'ty':GL.has(t)&&!/(^|[^.])[.:]$/.test(line.slice(Math.max(0,m.index-2),m.index))?'gl':
      /^\s*\(/.test(line.slice(m.index+t.length))?'fn':'';
    ty=!!m[9];
    h+=span(k,t);if(k&&++lit%RUN===0)h+=CUT;at=LEX.lastIndex=m.index+t.length}
  h+=esc(line.slice(at));
  return[lit<RUN?h:`<span class="run">${h}</span>`,st]}
const V={rows:[],next:0,lines:[],start:0,text:'',st:null},DECODE_LINES=150,BLOCK=200;
function fillViewer(file,r){
  $('fname').textContent=file?.name??'';$('fsize').textContent=file?fmtSize(file.size):'';
  const verdict=String(r.verdict),vd=$('verdict');
  vd.className=`verdict v-${VERDICTS.includes(verdict)?verdict:'marked'}`;vd.firstChild.textContent=verdict;vd.lastChild.textContent=verdictNote(r);
  V.made=settingOf(r,CHOICE);V.notes=r.notes;showChoice();
  V.text=r.source;V.rows=r.source.replace(/\n$/,'').split('\n').map(l=>l.replace(/^\t+/,t=>'    '.repeat(t.length)));
  V.next=0;V.lines=[];V.st=null;
  V.lnw=Math.max(4,String(V.rows.length).length+1);
  const src=$('vsrc');src.textContent='';src.style.setProperty('--ln',`${V.lnw}ch`);appendDecoded(src);
}
const viewing=()=>['viewer','opening'].includes(APP.state);
let CHOSEN=false,saveT=0;
function showChoice(){const made=V.made??settingOf(null,CHOICE),busy=!!APP.redo,mo=Object.keys(CHOICE.over).length;
  document.querySelectorAll('.seg [data-preset],.plist [data-preset]').forEach(b=>{const on=b.dataset.preset===CHOICE.preset;
    b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;b.disabled=busy});
  document.querySelectorAll('.vsw .over').forEach(e=>e.textContent=mo?` +${mo}`:'');  $('swreset').hidden=!mo;
  for(const s of SWITCHES.switches){const row=document.querySelector(`#switches [data-switch="${s.api}"]`);if(!row)continue;
    row.querySelector('input').checked=switchOn(CHOICE,s);
    row.classList.toggle('changed',s.api in CHOICE.over);
    const by=SWITCHES.switches.find(x=>x.api===made.implied[s.api]);
    row.lastChild.textContent=by&&!busy&&viewing()?`On in this output: ${by.label} turns it on.`:''}
  const dirty=viewing()&&wantOf(optionsOf(CHOICE))!==APP.madeWith,ap=$('vapply');
  const k=APP.made?SWITCHES.switches.filter(s=>switchOn(CHOICE,s)!==switchOn(APP.made,s)).length:0;
  ap.disabled=!dirty||busy;ap.textContent=dirty&&k?`re-run · ${k} change${k===1?'':'s'}`:'re-run';
  const rn=APP.redo?.renaming,state=rn?`renaming… ${rn.done} / ${rn.total}`:busy?'decompiling…'
    :APP.redoWhy||(isMember()?'':dirty?'re-run uses one free decompile':'each change uses one free decompile');
  const st=$('vstate');if(st.dataset.to!==state){st.dataset.to=state;morphText(st,state,380)}
  st.classList.toggle('why',!busy&&!!APP.redoWhy);$('vnote').textContent=busy?'':namesLine(V.notes)}
function choose(change,run){change();CHOSEN=true;APP.redoWhy='';saveChoice();if(run)redo();showChoice()}
function saveChoice(){if(!ME.in)return;clearTimeout(saveT);
  saveT=setTimeout(()=>api('/v1/session/settings',{method:'PUT',
    body:{preset:CHOICE.preset,switches:Object.fromEntries(SWITCHES.switches.map(s=>[s.api,switchOn(CHOICE,s)]))}}),800)}
function seedChoice(s){if(CHOSEN||!SWITCHES.presets.some(p=>p.name===s?.preset))return;CHOICE.preset=s.preset;CHOICE.over={};
  for(const x of SWITCHES.switches){const v=s.switches?.[x.api];if(typeof v==='boolean'&&v!==presetOn(s.preset,x))CHOICE.over[x.api]=v}
  if($('switches'))showChoice()}
function redo(){if(APP.redo||!APP.file||!viewing())return;
  const options=optionsOf(CHOICE);if(wantOf(options)===APP.madeWith)return showChoice();
  APP.redo=send(APP.file,options);APP.redo.choice=structuredClone(CHOICE);APP.redoWhy='';viewer.classList.add('redoing');showChoice()}
function relanded(){const r=APP.redo,a=r.answer;APP.redo=null;viewer.classList.remove('redoing');showQuota();
  if(a.status===200&&typeof a.body?.source==='string'){APP.madeWith=r.want;APP.made=settingOf(a.body,r.choice).choice;
    fillViewer(APP.file,a.body);V.start=performance.now();return}
  if(a.status===402){FREE.left=0;FREE.day=utcDay0()}
  APP.redoWhy=a.status===402?"That's today's free decompiles":failure(a);showChoice()}
const panelOf=()=>viewing()?{cl:viewer.classList,on:'panel',host:$('drawer'),btn:document.querySelector('.vbar .vsw')}
  :{cl:document.body.classList,on:'choosing',host:$('swhome'),btn:document.querySelector('.under .opts')};
const panelOpen=()=>{const p=panelOf();return p.cl.contains(p.on)};
function setPanel(open,refocus){const sw=$('switches'),p=panelOf();if(!sw||!p.host||p.cl.contains(p.on)===open)return;
  if(open&&sw.parentElement!==p.host)p.host.append(sw);
  const above=p.host.querySelector('.plist')?.offsetHeight??0;
  sw.style.maxHeight=open&&!viewing()?`${Math.max(180,innerHeight-p.host.getBoundingClientRect().top-above-72)}px`:'';
  const from=viewing()?null:$('swap')?.offsetHeight;
  p.cl.toggle(p.on,open);p.btn?.setAttribute('aria-expanded',open);
  if(from!=null)swapHeight(from,open);
  const first=viewing()?sw.querySelector('input'):p.host.querySelector('.plist [aria-checked=true]');
  if(open)first?.focus({preventScroll:true});else if(refocus)p.btn?.focus()}
function swapHeight(from,open){const w=$('swap'),to=w.querySelector(open?'.swfold':'.blurb').offsetHeight;
  w.style.height=`${from}px`;w.offsetHeight;w.style.height=`${to}px`;trackBoxes(700);
  const done=e=>{if(e.target!==w||e.propertyName!=='height')return;w.style.height='';w.removeEventListener('transitionend',done)};
  w.addEventListener('transitionend',done)}
function homeSwitches(home){const sw=$('switches'),to=$(home?'swhome':'drawer');if(!sw||!to)return;
  $('swap')?.style.removeProperty('height');document.body.classList.remove('choosing');viewer.classList.remove('panel');to.append(sw);
  document.querySelectorAll('.vsw,.opts').forEach(b=>b.setAttribute('aria-expanded',false))}
function bindPicker(){
  document.querySelectorAll('.seg,.plist').forEach(seg=>{const radios=[...seg.querySelectorAll('[data-preset]')];
    const pick=b=>{if(b.dataset.preset!==CHOICE.preset||Object.keys(CHOICE.over).length)choose(()=>{CHOICE.preset=b.dataset.preset;CHOICE.over={}},viewing())};
    radios.forEach((b,i)=>{b.addEventListener('click',()=>pick(b));
      b.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();
        const to=radios[(i+d+radios.length)%radios.length];to.focus();if(!viewing())pick(to)})})});
  $('switches').addEventListener('change',e=>{const s=SWITCHES.switches.find(x=>x.api===e.target.dataset.api);if(!s)return;
    choose(()=>{if(e.target.checked===presetOn(CHOICE.preset,s))delete CHOICE.over[s.api];else CHOICE.over[s.api]=e.target.checked})});
  $('swreset').addEventListener('click',()=>choose(()=>CHOICE.over={}));
  $('vapply').addEventListener('click',()=>redo());
  document.querySelectorAll('.vsw,.opts').forEach(b=>b.addEventListener('click',()=>setPanel(!panelOpen())));
  showChoice()}
function rowHtml(i,code){const text=V.rows[i];
  if(!MARK.test(text))return`<span><span class="ln">${i+1}</span><span>${code}</span></span>\n`;
  const hang=V.lnw+3+text.search(/\S/);
  return`<span class="wrap mark" style="padding-left:${hang}ch;text-indent:-${hang}ch"><span class="ln">${i+1}</span><span>${code}</span></span>`}
function nextLine(){const[html,st]=highlight(V.rows[V.next],V.st);V.st=st;return html}
function appendDecoded(src){const f=document.createElement('span');f.className='rows';let h='',done=[];
  for(const end=Math.min(V.rows.length,DECODE_LINES);V.next<end;V.next++){done.push(nextLine());h+=rowHtml(V.next,'')}
  html(f,h);src.append(f);
  [...f.children].forEach((row,i)=>V.lines.push({el:row.lastChild,text:V.rows[i],html:done[i],done:false}))}
function appendBlock(src){const f=document.createElement('span');f.className='rows far';let h='',n=0;
  for(const end=Math.min(V.rows.length,V.next+BLOCK);V.next<end;V.next++,n++)h+=rowHtml(V.next,nextLine());
  f.style.setProperty('--n',n);html(f,h);src.append(f)}
const scramble=s=>[...s].map(c=>c===' '?c:'0123456789abcdef:.'[Math.random()*18|0]).join('');
function decodeViewer(now){
  const ms=now-V.start;
  V.lines.forEach((l,i)=>{const s=ms-i*20;if(l.done||s<0)return;
    if(s<200){const n=Math.floor(s/200*l.text.length);l.el.textContent=l.text.slice(0,n)+scramble(l.text.slice(n))}
    else{l.done=true;html(l.el,l.html)}});
  for(const until=performance.now()+6;V.next<V.rows.length&&performance.now()<until;)appendBlock($('vsrc'));
}
const clamp01=v=>v<0?0:v>1?1:v;
const BOX_AT=.25,UI_AT=.35,PLAYED=3;
let t0=performance.now(),start=t0,last=t0;
const settled=s=>Math.abs(s.v-s.to)<1e-3&&Math.abs(s.vel)<1e-3,RESTING=[...Object.values(SP),parX,parY,scrollSp,lensX,lensY,lensSize];
function atRest(now,intro){
  return intro>PLAYED&&APP.state==='idle'&&S.goal==null&&now>(S.trackUntil||0)&&now-S.poke>400&&
    !trail.some(s=>now-s.t<WAKE_LIFE)&&S.calm0.every((v,i)=>Math.abs(v-S.calm0T[i])<.01)&&S.calm1.every((v,i)=>Math.abs(v-S.calm1T[i])<.01)&&
    RESTING.every(settled)&&S.boxEl.slice(0,S.navN).every(el=>settled(boxSp.get(el)))}
const PANEL={el:null,a:0,box:[0,0,0,0],r:0};
function stepPanel(dt){PANEL.el??=document.querySelector('[data-warp]');const el=PANEL.el;if(!el)return;
  const open=!el.classList.contains('closed'),k=1-Math.exp(-dt*(open?4:7));PANEL.a+=((open?1:0)-PANEL.a)*k;
  if(PANEL.a<.002&&!open){PANEL.a=0;return}
  const b=el.getBoundingClientRect(),d=S.dpr;if(!b.width)return;
  PANEL.box=[(b.left+b.right)/2*d,(b.top+b.bottom)/2*d,b.width/2*d,b.height/2*d];
  PANEL.r=Math.min(PANEL.box[2],PANEL.box[3],(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0)*d)}
function setPanel(P){gl.uniform4f(P.u('uPanel'),...PANEL.box);gl.uniform1f(P.u('uPanelR'),PANEL.r);gl.uniform1f(P.u('uPanelA'),PANEL.a)}
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const intro=reduce?10:FREEZE??(now-start)/1000,time=reduce?20:FREEZE??(now-t0)/1000;
  if(now<(S.trackUntil||0)){buildBoxes();const u=$('under');if(u)S.calm1T=underCalm(u)}
  stepApp(now,dt);stepPanel(dt);
  const L=S.L,s0=L.by*.25,pr=clamp01(SP.present.v),draw=clamp01(springAt(intro-BOX_AT,16,.9))*clamp01(pr*3.2-.1);
  const hy=s0+(L.by-s0)*springAt(intro-BOX_AT,10,.72)*pr,hx=s0+(L.bx-s0)*springAt(intro-BOX_AT,6,.82)*pr;
  const cy=L.cy+(innerHeight/2-L.cy)*SP.center.v;
  const VR=viewRect(),k=SP.box.v,box=[L.cx,cy,hx,hy].map((v,i)=>v+(VR[i]-v)*k);
  const shift=[0,Math.round((cy-L.cy)*S.dpr/S.ch)];
  if(HOME)placeLabel(cy,hx,hy,draw);
  if(statusEl)statusEl.style.top=`${box[1]-box[3]-L.over-14}px`;
  const ui=clamp01(springAt(intro-UI_AT,7,1));
  document.body.classList.toggle('ui',intro>UI_AT);
  stepLens(dt,intro>UI_AT+.3&&APP.state==='idle');
  const{dpr,cw,ch}=S,ml=S.lens||[-1e4,-1e4],origin=[L.cx*dpr,L.cy*dpr];
  const drift=[time*BACK_DRIFT[0]*dpr,time*BACK_DRIFT[1]*dpr],back0=[Math.floor(drift[0]/S.bw),Math.floor(drift[1]/S.bh)];
  const gap=APP.state==='viewer'&&SP.box.v>.98?45:atRest(now,intro)?(reduce?250:28):0;
  if(now-(S.drawn||0)<gap){requestAnimationFrame(frame);return}
  S.drawn=now;

  let P=S.F;gl.useProgram(P.prog);gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbFront);gl.viewport(0,0,S.cols,S.rows);setPanel(P);
  gl.uniform1f(P.u('uH'),cv.height);gl.uniform1f(P.u('uTime'),time);gl.uniform1f(P.u('uIntro'),intro);gl.uniform1f(P.u('uUi'),ui);
  gl.uniform1f(P.u('uOver'),L.over*dpr);gl.uniform2f(P.u('uSigma'),cw*.7,ch*.5);
  gl.uniform2i(P.u('uCell'),cw,ch);gl.uniform2i(P.u('uGrid'),S.cols,S.rows);
  gl.uniform1f(P.u('uDraw'),draw);gl.uniform4f(P.u('uBox'),...snapBox(...box));
  const rx=draw>0?hx*draw*dpr/cw+8*clamp01(hx*draw/L.bx):-9,ry=draw>0?hy*draw*dpr/ch:-9;
  gl.uniform4f(P.u('uReveal'),L.cx*dpr/cw,L.cy*dpr/ch+shift[1],rx,ry);gl.uniform2i(P.u('uLabelShift'),...shift);
  gl.uniform1f(P.u('uLabelVis'),OG?0:clamp01(SP.label.v));gl.uniform4f(P.u('uBar'),clamp01(SP.bar.v),clamp01(SP.prog.v),APP.shimmer,0);
  gl.uniform1f(P.u('uViewer'),clamp01(Math.min(SP.shade.v,k)));gl.uniform1f(P.u('uBoxLift'),Math.max(0,SP.lift.v));
  const ripple=intro<PLAYED?2.6*springAt(intro,3.2,1):1e4,boost=Math.max(0,SP.boost.v);
  const zoom=SP.zoom.v+(FOV_START-FOV_IDLE)*(1-springAt(intro,6,1)),par=stepPar(dt);
  gl.uniform1f(P.u('uRipple'),ripple);gl.uniform1f(P.u('uBoost'),boost);gl.uniform1f(P.u('uZoom'),zoom);
  gl.uniform2f(P.u('uPar'),...par);
  const{calm0,calm1}=S,quiet=clamp01(SP.quiet.v),ease=1-Math.exp(-dt*14);calm0.forEach((v,i)=>calm0[i]+=(S.calm0T[i]-v)*ease);
  const ease1=1-Math.exp(-dt*8);calm1.forEach((v,i)=>calm1[i]+=(S.calm1T[i]-v)*ease1);
  gl.uniform4f(P.u('uCalm0'),...calm0);gl.uniform4f(P.u('uCalm1'),...calm1);gl.uniform1f(P.u('uQuiet'),quiet);
  gl.uniform1f(P.u('uTone'),clamp01(SP.tone.v));
  gl.uniform3f(P.u('uMouse'),ml[0]*dpr,ml[1]*dpr,LENS*dpr);gl.uniform1f(P.u('uMouseDraw'),S.lensDraw<.01?0:S.lensDraw);
  gl.uniform4fv(P.u('uNav'),S.nav);gl.uniform2fv(P.u('uNavPad'),S.navPad);gl.uniform1fv(P.u('uNavA'),S.navA);gl.uniform1i(P.u('uNavN'),S.navN);
  gl.uniform1i(P.u('uPrimary'),S.primary);gl.uniform1i(P.u('uHover'),S.lock?S.boxIndex.get(S.lock)??-1:S.focus);
  const[wp,ws]=stepWake(now);gl.uniform4fv(P.u('uWake'),wp);gl.uniform1fv(P.u('uWakeS'),ws);gl.uniform1f(P.u('uWakeR'),90*dpr);
  gl.uniform2f(P.u('uOrigin'),...origin);
  gl.drawArrays(gl.TRIANGLES,0,3);

  P=S.B;gl.useProgram(P.prog);gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbBack);gl.viewport(0,0,S.bcols,S.brows);setPanel(P);
  gl.uniform1f(P.u('uH'),cv.height);gl.uniform1f(P.u('uTime'),time);gl.uniform1f(P.u('uIntro'),intro);gl.uniform1f(P.u('uUi'),ui);
  gl.uniform1f(P.u('uRipple'),ripple);gl.uniform1f(P.u('uBoost'),boost);gl.uniform1f(P.u('uZoom'),zoom);
  gl.uniform2f(P.u('uPar'),...par);gl.uniform2f(P.u('uRes'),cv.width,cv.height);
  gl.uniform2i(P.u('uCell'),cw,ch);gl.uniform2i(P.u('uBackCell'),S.bw,S.bh);gl.uniform2i(P.u('uBack0'),...back0);
  gl.uniform2f(P.u('uDrift'),...drift);gl.uniform2f(P.u('uOrigin'),...origin);
  gl.uniform4f(P.u('uCalm0'),...calm0);gl.uniform4f(P.u('uCalm1'),...calm1);gl.uniform1f(P.u('uQuiet'),quiet);
  gl.drawArrays(gl.TRIANGLES,0,3);

  P=S.O;gl.useProgram(P.prog);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);
  gl.uniform1f(P.u('uH'),cv.height);gl.uniform2i(P.u('uCell'),cw,ch);gl.uniform2i(P.u('uBackCell'),S.bw,S.bh);
  gl.uniform2i(P.u('uBack0'),...back0);gl.uniform2f(P.u('uDrift'),...drift);
  gl.drawArrays(gl.TRIANGLES,0,3);
  requestAnimationFrame(frame);
}

addEventListener('pointermove',e=>{if(e.pointerType==='mouse')S.mouse={x:e.clientX,y:e.clientY}});
for(const ev of['pointermove','pointerdown','wheel','keydown','scroll','focusin'])
  addEventListener(ev,()=>S.poke=performance.now(),{capture:true,passive:true});
document.documentElement.addEventListener('pointerleave',()=>{S.mouse=null;S.lock=null});

const hasFiles=e=>HOME&&!!fileIn&&!!e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
let dragDepth=0;
const PLACE_HEAD=[60,114,111,98,108,111,120],isPlace=(b,name)=>PLACE_HEAD.every((c,i)=>b[i]===c)||/\.rbx[lm]x?$/i.test(name);
function begin(file){if(!['idle','drag','wall','failed','place'].includes(APP.state)||APP.place?.busy)return;const n=++APP.peek;
  file.slice(0,PLACE_HEAD.length).arrayBuffer().then(b=>{if(n!==APP.peek)return;if(isPlace(new Uint8Array(b),file.name))openPlace(file);else single(file)},
    ()=>{if(n===APP.peek){APP.why="Couldn't read that file";go('failed')}})}
function openPlace(file){if(APP.state==='place')closePlace();leaveWall();setPanel(false);document.body.classList.add('placing');APP.why=`Opening ${file.name}…`;go('place');
  const host={panel:$('place'),say:t=>APP.why=t,close:closePlace,options:optionsOf(CHOICE),freePerDay:FREE_PER_DAY,freeLeft,member:isMember,
    worker:()=>new Worker(TT.createScriptURL('/place-worker.js'),{type:'module'}),onFree:n=>{FREE.left=n;FREE.day=utcDay0();showQuota()}};
  import('/place-page.js').then(m=>{if(APP.state==='place')APP.place=m.showPlace(file,host)},()=>APP.why="The place file reader didn't load · try again")}
function closePlace(){APP.place?.close();APP.place=null;document.body.classList.remove('placing');if(APP.state==='place')go('idle')}
function single(file){if(!['idle','drag','wall','failed','place'].includes(APP.state))return;if(APP.state==='place')closePlace();APP.file=file;
  const out=knownOut();document.body.classList.toggle('wall',out);showQuota();if(out)return go('wall');
  setPanel(false);APP.redo=null;APP.redoWhy='';clearStages();APP.req=send(file,optionsOf(CHOICE));go('loading')}
function leaveWall(){if(APP.state==='place'&&!APP.place?.busy)return closePlace();if(APP.state!=='wall'&&APP.state!=='failed')return;document.body.classList.remove('wall');go('idle')}
addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();dragDepth++;
  leaveWall();if(APP.state==='idle')go('drag')});
addEventListener('dragover',e=>{if(hasFiles(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
addEventListener('dragleave',e=>{if(!hasFiles(e))return;dragDepth=Math.max(0,dragDepth-1);if(!dragDepth&&APP.state==='drag')go('idle')});
addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();dragDepth=0;
  const f=e.dataTransfer.files[0];if(f)begin(f);else if(APP.state==='drag')go('idle')});
const pick=e=>{if(!HOME)return;e.preventDefault();setMenu(false);fileIn.click()};
const closeViewer=()=>{if(APP.state==='viewer'||APP.state==='opening')go('closing')};
const source=()=>V.text;
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(viewer&&panelOpen())return setPanel(false,true);
  closeViewer();leaveWall();setMenu(false)});
function setMenu(open){const cl=document.body.classList,btn=document.querySelector('.menu'),nav=$('nav');if(!nav)return;
  if(cl.contains('menu-open')===open&&btn?.dataset.ready)return;if(btn)btn.dataset.ready='1';
  cl.toggle('menu-open',open);btn?.setAttribute('aria-expanded',open);
  if(open||!phone.matches)delete nav.dataset.boxGone;else nav.dataset.boxGone='1';
  if(S.dpr){layoutPage();trackBoxes(600)}}
document.querySelector('.menu')?.addEventListener('click',()=>setMenu(!document.body.classList.contains('menu-open')));
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.top'))setMenu(false)});
phone.addEventListener('change',()=>{document.querySelector('.menu')?.removeAttribute('data-ready');setMenu(false)});
setMenu(false);
let rt;addEventListener('resize',()=>{if(gl){clearTimeout(rt);rt=setTimeout(resize,120)}});

const once=(el,key)=>el.dataset[key]?false:(el.dataset[key]='1');
function paintLua(){document.querySelectorAll('pre.lua:not([data-lit])').forEach(p=>{let st=null;p.dataset.lit='1';
  const lines=p.textContent.replace(/\n$/,'').split('\n'),num=!!p.closest('.panes2');
  if(num)p.style.setProperty('--ln',`${Math.ceil((String(lines.length).length+2)/4)*4}ch`);
  html(p,lines.map((l,i)=>{const[h,s]=highlight(l,st);st=s;return num?`<span class="ln">${i+1}</span>${h}`:h}).join('\n'))})}
function bindPage(){
  say=$('say');viewer=$('viewer');fileIn=$('file');statusEl=$('status');stages=[];
  SAY_IDLE=say?.textContent;boxEls=[...document.querySelectorAll('[data-box],#nav')];scroller=document.querySelector('main');
  S.scroll=0;S.scrollBase=0;scrollSp.to=0;S.overStage=false;S.lock=null;
  for(const el of boxEls)if(once(el,'boxed')){
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')S.lock=el});
    el.addEventListener('pointerleave',()=>{if(S.lock===el)S.lock=null});
    el.addEventListener('focus',()=>S.focus=S.boxIndex.get(el)??-1);
    el.addEventListener('blur',()=>S.focus=-1)}
  document.querySelectorAll('[data-pick]').forEach(a=>{if(once(a,'picks'))a.addEventListener('click',pick)});
  scroller?.addEventListener('scroll',e=>{if(e.target!==scroller)return;
    S.scroll=scroller.scrollTop;scrollSp.set(S.scroll-S.scrollBase);if(S.dpr)buildBoxes()},{passive:true});
  paintLua();if(HOME)bindHome();else bindReading();
}
function bindHome(){
  showQuota();
  if(matchMedia('(hover:none)').matches&&say.dataset.touch)say.textContent=SAY_IDLE=say.dataset.touch;
  if(OG){document.body.classList.add('og');say.textContent=SAY_IDLE='Decompile Luau bytecode back into source'}
  if(!fileIn)return;
  loadSession();
  const stage=$('stage');
  stage.addEventListener('pointerenter',()=>S.overStage=true);
  stage.addEventListener('pointerleave',()=>S.overStage=false);
  stage.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileIn.click()}});
  fileIn.addEventListener('change',()=>{if(fileIn.files[0])begin(fileIn.files[0]);fileIn.value=''});
  bindPicker();
  $('close').addEventListener('click',e=>{e.preventDefault();closeViewer()});
  $('copy').addEventListener('click',e=>{e.preventDefault();const a=e.currentTarget;
    navigator.clipboard?.writeText(source()).then(()=>{a.textContent='copied';setTimeout(()=>a.textContent='copy',1400)})});
  $('download').addEventListener('click',e=>{e.preventDefault();
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([source()],{type:'text/plain;charset=utf-8'}));
    a.download=(APP.file?.name??'output').replace(/\.[^.]*$/,'')+'.luau';a.hidden=true;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)});
}
let tocPin=-1;
for(const ev of['wheel','touchmove','keydown'])addEventListener(ev,()=>tocPin=-1,{passive:true});
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.toc'))tocPin=-1});
const byHash=h=>h?document.getElementById(decodeURIComponent(h.slice(1))):null;
function bindReading(){
  const links=[...document.querySelectorAll('.toc a')],heads=links.map(a=>byHash(a.hash));
  if(scroller&&links.length){
    const mark=on=>links.forEach((a,i)=>a.classList.toggle('on',i===on));
    const track=()=>{if(tocPin>=0)return mark(tocPin);
      const y=scroller.scrollTop+scroller.clientHeight*.3,end=scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2;
      let on=0;heads.forEach((h,i)=>{if(h&&h.offsetTop<=y)on=i});mark(end?links.length-1:on)};
    links.forEach((a,i)=>a.addEventListener('click',()=>{tocPin=i;mark(i)}));
    tocPin=-1;scroller.addEventListener('scroll',track,{passive:true});track()}
  document.querySelectorAll('.code .copy').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();
    const pre=a.parentElement.querySelector('pre.on')??a.parentElement.querySelector('pre');
    navigator.clipboard?.writeText(pre.innerText).then(()=>{a.textContent='copied';setTimeout(()=>a.textContent='copy',1400)})}));
  document.querySelectorAll('.code.tabs').forEach(bindTabs);
  document.querySelectorAll('.code .os button').forEach(b=>b.addEventListener('click',()=>setOS(b.textContent)));
  setOS(document.documentElement.dataset.os||OS_GUESS);
  document.querySelectorAll('.act').forEach(bindActivity);
}
const OS_GUESS=(()=>{const p=(navigator.userAgentData?.platform||navigator.platform||navigator.userAgent||'').toLowerCase();
  return/mac|iphone|ipad/.test(p)?'macos':/win/.test(p)?'windows':'linux'})();
function setOS(os){document.documentElement.dataset.os=os;
  document.querySelectorAll('.code .os button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===os))}
const DAY=864e5,MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const utcDay=s=>Date.UTC(+s.slice(0,4),s.slice(5,7)-1,+s.slice(8,10));
const dayName=t=>{const d=new Date(t);return`${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`};
function bindActivity(fig){
  const grid=fig.querySelector('.act-grid'),say=fig.querySelector('.act-say'),said=say.textContent;
  const from=utcDay(fig.dataset.from),to=utcDay(fig.dataset.to),counts=fig.dataset.counts.split(',').map(Number);
  const count=t=>t<from||t>to?0:counts[(t-from)/DAY]||0;
  const lit=counts.filter(Boolean).sort((a,b)=>a-b),q=k=>lit[Math.floor((lit.length-1)*k)];
  const level=n=>!n?0:n<=q(.25)?1:n<=q(.5)?2:n<=q(.75)?3:4;
  const rels=new Map();for(const h of document.querySelectorAll('.log h2[id]')){
    const m=/^(\d{4})\.(\d\d)\.(\d\d)-/.exec(h.id),t=m&&Date.UTC(m[1],m[2]-1,m[3]);if(m&&!rels.has(t))rels.set(t,h.id)}
  let weeks=0;
  const draw=()=>{const w=Math.max(13,Math.min(53,Math.floor((grid.clientWidth-30)/11)));if(w===weeks)return;
    const first=!weeks;weeks=w;
    const lastMon=to-(new Date(to).getUTCDay()+6)%7*DAY,mon=c=>lastMon-(w-1-c)*7*DAY,month=c=>new Date(mon(c)).getUTCMonth();
    const named=[];for(let c=0;c<w-1;c++)if(!c||month(c)!==month(c-1)){if(named.length&&c-named.at(-1)<3)named.pop();named.push(c)}
    let h=named.map(c=>`<span class="mo" style="grid-column:${c+2}/span 3">${MONTHS[month(c)]}</span>`).join('')
      +['mon','wed','fri'].map((d,i)=>`<span class="wd" style="grid-row:${i*2+2}">${d}</span>`).join('');
    for(let c=0;c<w;c++)for(let r=0;r<7;r++){const t=mon(c)+r*DAY;if(t>to)break;
      h+=`<i class="l${level(count(t))}${rels.has(t)?' rel':''}" style="grid-area:${r+2}/${c+2};--w:${c}" data-t="${t}"></i>`}
    grid.style.setProperty('--weeks',w);grid.classList.toggle('in',first);html(grid,h);trackBoxes(600)};
  draw();new ResizeObserver(draw).observe(grid);
  grid.addEventListener('pointerover',e=>{const t=+e.target.dataset.t;if(!t)return;const n=count(t),rel=rels.get(t);
    say.textContent=`${dayName(t)} · ${n||'no'} change${n===1?'':'s'}${rel?` · release ${rel}`:''}`});
  grid.addEventListener('pointerleave',()=>say.textContent=said);
  grid.addEventListener('click',e=>{const rel=rels.get(+e.target.dataset.t);if(!rel)return;
    const a=document.querySelector(`.toc a[href="#${rel}"]`);if(a&&a.offsetParent)return a.click();
    byHash('#'+rel).scrollIntoView({behavior:'smooth'});history.replaceState(null,'','#'+rel)});
}
function bindTabs(box){
  const tabs=[...box.querySelectorAll('[role=tab]')],panes=[...box.querySelectorAll('.tabpanes pre')],wrap=box.querySelector('.tabpanes');
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
    if(panes[i].classList.contains('on'))return;
    wrap.style.height=wrap.offsetHeight+'px';
    tabs.forEach((t,j)=>t.setAttribute('aria-selected',i===j));panes.forEach((p,j)=>p.classList.toggle('on',i===j));
    box.classList.toggle('shell',panes[i].hasAttribute('data-shell'));
    const from=wrap.offsetHeight,to=panes[i].offsetHeight;wrap.style.height=to+'px';trackBoxes(700);
    if(from===to)return wrap.style.height='';
    const done=e=>{if(e.target!==wrap)return;wrap.style.height='';wrap.removeEventListener('transitionend',done)};
    wrap.addEventListener('transitionend',done)}));
}

const SWAP_MS=240;let visiting=0;
const pageUrl=a=>{const url=a&&new URL(a.href,location.href);
  return url&&url.origin===location.origin&&!/\.[a-z0-9]+$/i.test(url.pathname)?url:null};
document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;
  if(a.closest('#nav'))setMenu(false);
  const url=pageUrl(a);if(!url)return;
  if(url.pathname===location.pathname){if(!url.hash)e.preventDefault();return}
  e.preventDefault();visit(url,true);
});
const NOT_FOUND='/404';
const pages=new Map(),fetchPage=url=>{const k=url.pathname;
  if(!pages.has(k))pages.set(k,fetch(url).then(r=>r.ok?r.text():r.status===404&&k!==NOT_FOUND?fetchPage(new URL(NOT_FOUND,location.href)):Promise.reject(r))
    .catch(e=>{pages.delete(k);throw e}));return pages.get(k)};
document.addEventListener('pointerover',e=>{const url=pageUrl(e.target.closest?.('a[href]'));
  if(url&&url.pathname!==location.pathname)fetchPage(url).catch(()=>{})});
let shown=location.pathname;
addEventListener('popstate',()=>{if(location.pathname!==shown)visit(new URL(location.href),false)});
async function visit(url,push){
  leaveWall();if(APP.state!=='idle')return;
  const n=++visiting;let text;
  try{text=await fetchPage(url)}catch{location.href=url.href;return}
  const doc=new DOMParser().parseFromString(TT.createHTML(text),'text/html');if(n!==visiting)return;
  if(push)history.pushState(null,'',url);
  S.goal=doc.body.dataset.page==='home';document.body.classList.add('leaving');
  setTimeout(()=>{if(n===visiting)swap(doc,url)},SWAP_MS);
}
function swap(doc,url){
  const b=document.body,top=document.querySelector('.top'),first=b.querySelector('script');
  window.pageLeave?.[b.dataset.page]?.();
  for(const el of[...b.children])if(el!==cv&&el!==top&&el.tagName!=='SCRIPT')el.remove();
  b.classList.remove('choosing');
  for(const el of[...doc.body.children])if(!el.matches('canvas,header.top,script'))b.insertBefore(document.adoptNode(el),first);
  document.title=doc.title;b.dataset.page=doc.body.dataset.page;HOME=b.dataset.page==='home';S.goal=null;shown=url.pathname;
  for(const a of top.querySelectorAll('nav a')){const p=new URL(a.href,location.href).pathname,here=!HOME&&(p===url.pathname||url.pathname.startsWith(p+'/'));
    if(here)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  S.calm1=null;bindPage();paintMarks();layoutPage();runPageScripts(doc,url);
  const target=byHash(url.hash);if(target&&scroller){scroller.scrollTo({top:target.offsetTop-110,behavior:'instant'});S.scrollBase=scroller.scrollTop}
  b.classList.add('entering');b.classList.remove('leaving');void b.offsetWidth;b.classList.remove('entering');
}
const loadedScripts=new Set([...document.scripts].map(s=>s.src).filter(Boolean));
function runPageScripts(doc,url){
  for(const s of doc.querySelectorAll('script[src]')){const src=new URL(s.getAttribute('src'),url).href;
    if(src.endsWith('/field.js'))continue;
    if(loadedScripts.has(src)){window.pageInit?.[document.body.dataset.page]?.();continue}
    loadedScripts.add(src);const e=document.createElement('script');e.src=TT.createScriptURL(src);document.body.append(e)}
}
bindPage();

const LOGO=[':+','+@'];
const PX7={':':['.......','...X...','.......','.......','.......','...X...','.......'],
  '+':['.......','...X...','...X...','.XXXXX.','...X...','...X...','.......'],
  '@':['.XXXXX.','X.....X','X.XXX.X','X.X.X.X','X.XXXXX','X......','.XXXXX.']};
function markCol(d){const t=.12+.88*d,[a,b,k]=t<.5?[[54,97,148],[158,209,255],t*2]:[[158,209,255],[235,247,255],t*2-1];
  return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*k))})`}
function logoPixels(fn){LOGO.forEach((r,j)=>[...r].forEach((g,i)=>{const f=markCol((i+j)/2);
  PX7[g].forEach((line,y)=>[...line].forEach((p,x)=>{if(p==='X')fn(i*8+x,j*8+y,f)}))}))}
let MARK_SVG='';logoPixels((x,y,f)=>{MARK_SVG+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${f}"/>`});
function paintMarks(){document.querySelectorAll('.mk').forEach(m=>{if(!m.firstChild)html(m,MARK_SVG)})}
paintMarks();

function frameNoGL(now){const dt=Math.min(.05,(now-last)/1000);last=now;stepApp(now,dt);requestAnimationFrame(frameNoGL)}
Promise.all([document.fonts.load('800 100px "Martian Mono"'),document.fonts.load('10px "Geist Mono"')]).then(()=>{
  if(!gl){document.body.classList.add('ui','nogl');requestAnimationFrame(frameNoGL);return}
  setupGL();resize();S.started=true;start=performance.now()-(HOME?0:PLAYED*1000);requestAnimationFrame(frame);
  trackBoxes(1200);document.fonts.ready.then(()=>layoutPage());
});
