// Z up. Rigid tracks from Blender, sampled at 4 Hz over the full 192 s period.
const vert=`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 id;
uniform vec4 q[52], shift[52];
uniform vec3 eye, F, U, X;
uniform vec2 lens;
uniform int pass;
out vec3 P,N,L;
flat out int kind;
vec3 turn(vec3 p,vec4 a){return p+2.*cross(a.xyz,cross(a.xyz,p)+a.w*p);}
void main(){
 int i=int(id.x);
 kind=int(id.y);
 L=pos/(kind<=5?448.:20.);
 P=L;N=normal;
 if(i!=0){P=turn(L,q[i])+shift[i].xyz;N=turn(normal,q[i]);}
 P.z+=80.;
 vec3 d=P-eye;
 float z=dot(d,F);
 vec2 xy=vec2(dot(d,X),dot(d,U))*lens;
 gl_Position=pass==2?vec4(xy,z/110.,1.):vec4(xy,z*1.0002-.30003,z);
}`
const quad=`
out vec2 xy;
void main(){xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(xy,1.,1.);}
`
const common=`
uniform vec3 eye,F,U,X,home;
uniform vec2 lens;
uniform sampler2D highMap,lowMap,sky;
const vec3 lower=vec3(0,0,32);
const float PI=3.14159265;
vec2 polar(vec3 d){
 return vec2(.5+atan(d.x,d.y)*.159154943,.5-atan(d.z,length(d.xy))*.318309886);
}
float hash(vec2 p){
 vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 b=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(b),hash(b+vec2(1,0)),u.x),mix(hash(b+vec2(0,1)),hash(b+1.),u.x),u.y);
}
`
const horizon=common+`
in vec2 xy;out vec4 color;
void main(){
 vec3 ray=normalize(F+xy.x/lens.x*X+xy.y/lens.y*U);
 vec3 d=ray+vec3(eye.xy,eye.z-88.)*(1.-smoothstep(.08,.24,abs(ray.z)))/2140.;
 vec3 col=textureLod(sky,polar(d),.12).rgb;
 if(ray.z<-.00001){
  vec3 p=eye-ray*((eye.z+.24)/ray.z);
  vec3 sun=normalize(vec3(-.966,-.093,.242));
  float gloss=pow(max(dot(reflect(ray,vec3(0,0,1)),sun),0.),120.);
  float ripple=(noise(p.xy*vec2(1.5,.25))-.5)*.07;
  vec3 w=textureLod(sky,polar(p-vec3(0,0,88)),.38).rgb;
  w=mix(w,vec3(.26,.31,.389)+vec3(.64,.46,.36)*gloss+ripple,.48);
  if(length(p.xy)<246.){
    vec3 lo=textureLod(lowMap,polar(p-lower),.45).rgb;
    vec3 hi=textureLod(highMap,polar(p-home),.15).rgb;
    w=mix(hi,lo,.13*smoothstep(35.,140.,distance(home,eye)));
  }else{
    w=mix(w,textureLod(sky,polar(p-vec3(0,0,88)),.28).rgb,.72);
  }
  col=mix(col,w,1.-smoothstep(1180.,1880.,length(p.xy)));
 }
 color=vec4(col,1.);
}`
const surface=common+`
uniform highp samplerCube d0,d1;
uniform highp sampler2D shadow;
uniform vec3 lightX,lightU,lightF;
uniform int pass;
in vec3 P,N,L;
flat in int kind;
out vec4 color;
float seen(highp samplerCube map,vec3 v,vec3 n){
 vec3 a=abs(v);
 float z=max(a.x,max(a.y,a.z));
 float nearest=.150015/max(.00001,1.0001-textureLod(map,v,0.).r);
 float err=abs(z-nearest)*max(.13,abs(dot(normalize(v),n)));
 return 1.-smoothstep(.22+z*.002,.63+z*.006,err);
}
float occlude(vec3 p,float rad){
 vec3 v=p-vec3(0,0,80);
 vec2 uv=vec2(dot(v,lightX),dot(v,lightU))/132.+.5;
 if(any(greaterThan(abs(uv-.5),vec2(.499))))return 0.;
 float d=.5+dot(v,lightF)/220.-.0015;
 float occ=0.;
 for(int i=0;i<16;i++){
  float j=float(i),ang=j*2.39996;
  vec2 o=vec2(cos(ang),sin(ang))*sqrt((j+.5)/16.)*rad;
  float z=texture(shadow,uv+o).r;
  occ+=z<.99999?smoothstep(.0,.002,d-z):0.;
 }
 return occ/16.;
}
vec3 building(vec3 n,vec3 v){
 float r=length(P.xy);
 float u=atan(P.y,P.x)/6.2831853;
 float y=(P.z-10.64)/(kind==8?12.7:11.75);
 vec2 grid=vec2(u*78.+.456*floor(y),y);
 if(kind==6)grid=vec2(u*32.+floor(r/15.75)*.456,r/15.75);
 vec2 g=abs(fract(grid+.5)-.5);
 float seam=kind==8?g.y:min(g.x*2.,g.y);
 float grain=noise((P.xy+P.z*.45)*.32)-.5;
 float lit=dot(n,normalize(vec3(-.966,-.093,.242)));
 vec3 col=vec3(.225,.217,.261)+n.z*vec3(.048,.05,.055);
 col+=max(0.,lit)*vec3(.16,.097,.052)*smoothstep(0.,130.,P.z);
 col+=.028*grain;
 if(kind==7||kind==8)col*=.93+.12*smoothstep(.001,.017,seam);
 if(kind==8)col*=1.12;
 if(kind==11)col*=.55;
 if(kind==6)col=vec3(.11,.119,.166)*(.68+.32*smoothstep(.001,.012,seam))+.01*grain;
 vec3 d=P-home,b=P-lower;
 float a=seen(d0,d,n),c=seen(d1,b,n);a=mix(1.,a,smoothstep(.05,32.,distance(eye,home)));
 float x=abs(dot(n,normalize(d))),y2=abs(dot(n,normalize(b)));
 vec3 high=textureLod(highMap,polar(d),clamp(log2(max(length(v),1.)/length(d))+.05,0.,4.)).rgb;
 vec3 low=textureLod(lowMap,polar(b),clamp(log2(max(length(v),1.)/length(b)),0.,4.)).rgb;
 col=mix(col,low,c*smoothstep(.025,.14,y2));
 col=mix(col,high,a*mix(1.,smoothstep(.018,.105,x),smoothstep(.05,20.,distance(eye,home))));
 if(kind==6){
  float shade=occlude(P,.027);
  col*=1.-.66*shade;
  col*=1.-.105*exp(-.00038*dot(P.xy,P.xy));
 }else if(kind!=11){
  col+=.015*grain+.007*(noise((P.xy+P.z)*5.)-.5);
 }
 return col;
}
vec3 compass(vec3 n,vec3 v){
 vec3 l=normalize(vec3(-27.,-105.,158.)-P);
 vec3 b=normalize(vec3(5.,77.,122.)-P);
 vec3 fill=normalize(vec3(58.,-32.,63.)-P);
 vec3 h=normalize(l+v);
 float sh=occlude(P+n*.095,.003);
 vec3 R=reflect(-v,n);
 float facing=abs(dot(n,v));
 float edge=pow(1.-facing,3.);
 float key=max(dot(l,n),0.);
 float rim=max(dot(b,n),0.);
 float eyeLight=max(dot(n,fill),0.);
 vec3 light=vec3(.264,.284,.318)+n.z*.077+
   vec3(.53,.497,.437)*key*(1.-sh*.78)+vec3(.247,.213,.183)*rim
   +vec3(.168,.18,.191)*eyeLight+edge*.07;
 float grain=noise(L.xy*.8+L.z*vec2(.8,1.2))-.5;
 if(kind==4||kind==5){
  vec3 env=textureLod(lowMap,polar(R),3.55).rgb;
  vec3 tint=kind==4?vec3(1.,.905,.789):vec3(.98,.816,.633);
  vec3 glint=vec3(.87,.75,.63)*pow(max(dot(R,l),0.),22.)+vec3(.93,.792,.64)*pow(max(dot(R,b),0.),24.);
  glint+=vec3(.34,.38,.44)*pow(max(dot(R,fill),0.),9.);
  vec3 c=tint*(.11+env*.70+light*.36+edge*.20+glint);
  return c+.018*grain;
 }
 float spec=pow(max(dot(h,n),0.),22.);
 vec3 stone=kind==2?vec3(1.035,.989,.96):vec3(.958,.991,1.013);
 if(kind==3)stone*=1.008;
 return stone*light+grain*.049+spec*.075;
}
void main(){
 vec3 n=normalize(N);
 vec3 v=eye-P;
 if(dot(v,n)<0.)n=-n;
 color=vec4(kind<=5?compass(n,normalize(v)):building(n,v),kind<=5?1.:0.);
}`
const finish=`
in vec2 xy;out vec4 color;
uniform sampler2D imageMap;
uniform highp sampler2D zMap;
uniform vec2 pixel;
float depth(vec2 p){return .150015/max(.00001,1.0001-texture(zMap,p).r);}
void main(){
 vec2 uv=xy*.5+.5;
 vec4 a=texture(imageMap,uv);
 vec3 c=a.rgb;
 float z=depth(uv);
 if(z<800.){
  float ao=0.;
  float sz=clamp(.6/z,.001,.018);
  for(int i=0;i<8;i++){
   float w=3.14159*(float(i)/8.);
   vec2 dir=vec2(cos(w)*pixel.x/pixel.y,sin(w))*sz*(.25+mod(float(i)*.41,.87));
   float x=(z-depth(uv+dir)),y=(z-depth(uv-dir));
   ao+=clamp((x+y)*1.6,0.,1.)*(1.-smoothstep(.4,5.,max(abs(x),abs(y))));
  }
  c*=1.-ao*(.020+.029*a.a);
 }
 vec3 n=texture(imageMap,uv+vec2(0,pixel.y)).rgb,s=texture(imageMap,uv-vec2(0,pixel.y)).rgb;
 vec3 w=texture(imageMap,uv-vec2(pixel.x,0)).rgb,e=texture(imageMap,uv+vec2(pixel.x,0)).rgb;
 vec3 h=abs(w-e),v=abs(n-s);
 float diff=length(h+v);
 vec3 smoothcol=dot(h,h)>dot(v,v)?(n+s)*.5:(w+e)*.5;
 c=mix(c,smoothcol,.29*smoothstep(.17,.56,diff));
 color=vec4(c,1.);
}`
const $=s=>document.querySelector(s),can=$('canvas'),stage=$('figure')
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]),norm=v=>v.map(x=>x/Math.hypot(...v)),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],clamp=(a,x,b)=>Math.max(a,Math.min(b,x)),rad=Math.PI/180
async function init(){
 const gl=can.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
 if(!gl)throw Error('浏览器没有开启 WebGL 2')
 const [data,...maps]=await Promise.all([fetch('dusk/mesh.bin').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),...['court.jpg','low.jpg','sky.jpg'].map(async url=>{let img=new Image();img.src='dusk/'+url;await img.decode();return img})])
 const [K,steps,nv,architecture]=new Uint32Array(data,0,4),info=new Float32Array(data,16,8),home=Array.from(info.slice(0,3)),tracks=new Int16Array(data,48,K*steps*7),off=48+tracks.byteLength
 const counts=(data.byteLength-off-nv*12)/4
 const program=(vs,fs)=>{
  let p=gl.createProgram()
  for(let [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   let sh=gl.createShader(t)
   gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(p,sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  p.loc={};return p
 }
 const fill=program(vert,'void main(){}'),scene=program(vert,surface),bg=program(quad,horizon),post=program(quad,finish)
 let bound
 function use(p){gl.useProgram(p);bound=p}
 const loc=k=>(bound.loc[k]??=gl.getUniformLocation(bound,k)),u=(k,v)=>gl.uniform3fv(loc(k),v),i=(k,x)=>gl.uniform1i(loc(k),x)
 for(let p of [scene,bg,post]){
  use(p)
  ;['highMap','lowMap','sky','d0','d1','shadow','imageMap','zMap'].forEach((key,index)=>i(key,index))
  u('home',home)
 }
 const array=gl.createVertexArray();gl.bindVertexArray(array)
 function buf(t,bytes){let b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,bytes,gl.STATIC_DRAW)}
 buf(gl.ARRAY_BUFFER,new Uint8Array(data,off,nv*12))
 buf(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(data,off+nv*12))
 for(let [j,n,t,normalize,start] of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,2,gl.UNSIGNED_BYTE,false,9]]){
  gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,n,t,normalize,12,start)
 }
 const T=gl.TEXTURE_2D,C=gl.TEXTURE_CUBE_MAP,FB=gl.FRAMEBUFFER,DEP=gl.DEPTH_ATTACHMENT
 function tex(unit,target,filter=gl.NEAREST){
  gl.activeTexture(gl.TEXTURE0+unit);let t=gl.createTexture();gl.bindTexture(target,t)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  return t
 }
 maps.forEach((img,j)=>{
  tex(j,T,gl.LINEAR)
  gl.texImage2D(T,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.generateMipmap(T)
 })
 const trans=new Float32Array(K*4),rot=new Float32Array(K*4)
 function pose(t){
  let k=t*4,m=Math.floor(k),f=k-m
  for(let j=0;j<K;j++){
   let a=(m%steps*K+j)*7,b=((m+1)%steps*K+j)*7,dp=0
   for(let l=3;l<7;l++)dp+=tracks[a+l]*tracks[b+l]
   for(let l=0;l<3;l++)trans[4*j+l]=((1-f)*tracks[a+l]+f*tracks[b+l])/256
   let h=0
   for(let l=0;l<4;l++){let v=(1-f)*tracks[a+l+3]+(dp<0?-f:f)*tracks[b+l+3];rot[4*j+l]=v;h+=v*v}
   h=1/Math.sqrt(h)
   for(let l=0;l<4;l++)rot[4*j+l]*=h
  }
 }
 function view(p,f,x,y,lx,ly){
  u('eye',p);u('F',f);u('X',x);u('U',y);gl.uniform2f(loc('lens'),lx,ly)
 }
 function send(){gl.uniform4fv(loc('q[0]'),rot);gl.uniform4fv(loc('shift[0]'),trans)}
 function draw(first,n){gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,4*first)}
 function depthOnly(){
  let f=gl.createFramebuffer();gl.bindFramebuffer(FB,f);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return f
 }
 function check(){if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('帧缓冲不可用')}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
 use(fill);i('pass',1);pose(0);send()
 for(let j=0;j<2;j++){
  const size=1024,texCube=tex(3+j,C)
  gl.texStorage2D(C,1,gl.DEPTH_COMPONENT24,size,size)
  const cubefb=depthOnly()
  gl.viewport(0,0,size,size)
  for(let face=0;face<6;face++){
   gl.framebufferTexture2D(FB,DEP,gl.TEXTURE_CUBE_MAP_POSITIVE_X+face,texCube,0);check()
   gl.clear(gl.DEPTH_BUFFER_BIT)
   let f=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][face]
   let y=f[1]?[0,0,f[1]]:[0,-1,0]
   view(j?[0,0,32]:home,f,cross(f,y),y,1,1);draw(0,architecture)
  }
  gl.deleteFramebuffer(cubefb)
 }
 const size=1024,sun=tex(5,T)
 gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,size,size)
 const depth=depthOnly();gl.framebufferTexture2D(FB,DEP,T,sun,0);check()
 const lightF=norm([.275,.54,-1]),lightX=norm(cross(lightF,[0,0,1])),lightU=cross(lightX,lightF)
 use(scene);u('lightX',lightX);u('lightU',lightU);u('lightF',lightF)
 let fb=gl.createFramebuffer(),color=tex(6,T,gl.LINEAR),z=tex(7,T)
 let w=0,h=0
 function resize(){
  const d=Math.min(Math.max(devicePixelRatio,1.6),2,2560/can.clientWidth,1500/can.clientHeight)
  let width=Math.round(can.clientWidth*d),height=Math.round(can.clientHeight*d)
  if(w===width&&h===height)return
  can.width=w=width;can.height=h=height
  gl.bindFramebuffer(FB,fb)
  gl.activeTexture(gl.TEXTURE6);gl.texImage2D(T,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,T,color,0)
  gl.activeTexture(gl.TEXTURE7);gl.texImage2D(T,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
  gl.framebufferTexture2D(FB,DEP,T,z,0);check()
 }
 function render(p,yaw,pitch,t,orbit=false){
  resize()
  const f=[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)],x=[Math.cos(yaw),-Math.sin(yaw),0],y=cross(x,f)
  const scale=1/Math.tan((orbit?41:38)*rad),camera=[p,f,x,y,scale*h/w,scale]
  gl.bindVertexArray(array)
  gl.bindFramebuffer(FB,depth);gl.viewport(0,0,size,size);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
  use(fill);i('pass',2);view([0,0,80],lightF,lightX,lightU,1/66,1/66)
  pose(t);send();draw(architecture,counts-architecture)
  gl.bindFramebuffer(FB,fb);gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  use(bg);view(...camera);gl.drawArrays(gl.TRIANGLES,0,3)
  use(scene);i('pass',0);view(...camera);send();draw(0,counts)
  gl.bindFramebuffer(FB,null);gl.disable(gl.DEPTH_TEST)
  use(post);gl.uniform2f(loc('pixel'),1/w,1/h);gl.drawArrays(gl.TRIANGLES,0,3)
 }
 // Find the actual extreme points of the two fixed needle segments.
 const raw=new DataView(data,off,nv*12)
 let tips=[[0,0,80],[0,0,80]]
 for(let j=0;j<nv*12;j+=12)if(raw.getUint8(j+10)===5){
  let z=80+raw.getInt16(j+4,true)/448
  if(z<tips[0][2]||z>tips[1][2])tips[Number(z>80)]=[raw.getInt16(j,true)/448,raw.getInt16(j+2,true)/448,z]
 }
 controls(render,tips,home,Math.atan2(info[3],info[4]),Math.asin(info[5]))
}
function controls(render,tips,home,az,el){
 let p=home.slice(),yaw=az,pitch=el,orbit=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,t=0,last=performance.now(),dirty=true,drag=null,keys=new Set(),touch=[0,0],stick=null
 const pivot=[0,0,80],mag=v=>Math.hypot(...v),direction=()=>[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)]
 const focus=()=>can.focus({preventScroll:true})
 function orbitView(){
  // Keep both ends of the tilted needle in view when circling at the starting distance.
  const angles=tips.map(tip=>{
   const d=add(tip,p,-1)
   return Math.atan2(d[2],Math.sin(yaw)*d[0]+Math.cos(yaw)*d[1])
  })
  let strength=clamp(0,(mag(add(p,pivot,-1))-55)/20,1)
  const middle=(angles[0]+angles[1])*.5
  return clamp(-1.56,pitch+strength*clamp(-.24,middle-pitch,.24),1.56)
 }
 function mode(b){
  if(orbit===b){focus();return}
  touch=[0,0];stick=null;drag=null;can.classList.remove('drag');if(b)keys.clear()
  if(!b)pitch=orbitView()
  orbit=b;$('#free').ariaPressed=String(!b);$('#orbit').ariaPressed=String(b)
  if(b){
   let d=add(pivot,p,-1)
   if(mag(d)<3){p=home.slice();d=add(pivot,p,-1)}
   yaw=Math.atan2(d[0],d[1]);pitch=Math.asin(d[2]/mag(d))
  }
  dirty=true;focus()
 }
 function reset(){
  clear();mode(false);dirty=true;p=home.slice();yaw=az;pitch=el;t=0
 }
 function pause(){
  playing=!playing;$('#pause').textContent=playing?'暂停':'播放';dirty=true;focus()
 }
 $('#free').onclick=()=>mode(false);$('#orbit').onclick=()=>mode(true)
 $('#reset').onclick=reset;$('#pause').onclick=pause
 $('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}catch{document.body.classList.toggle('wide')}focus()}
 const keylist=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','KeyR','Space']
 addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey||!keylist.includes(e.code)||e.code==='Space'&&e.target.tagName==='BUTTON')return
  e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyR')reset()
  else if(e.code==='Space')pause()
  else{keys.add(e.code);if(e.code.startsWith('Key')&&orbit)mode(false)}
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 function clear(){keys.clear();drag=null;stick=null;touch=[0,0];can.classList.remove('drag');last=performance.now()}
 addEventListener('blur',clear);addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('wide')});document.addEventListener('visibilitychange',clear)
 can.addEventListener('webglcontextlost',e=>{e.preventDefault();clear();$('#waiting').hidden=false;$('#waiting').innerHTML='<span>正在恢复画面…</span>'})
 can.addEventListener('webglcontextrestored',()=>location.reload())
 can.onpointerdown=e=>{
  if(e.button!==0)return
  focus();can.setPointerCapture(e.pointerId)
  if(!orbit && e.pointerType==='touch' && e.clientX-can.getBoundingClientRect().left<can.clientWidth*.32 && !stick){
   stick=[e.pointerId,e.clientX,e.clientY];return
  }
  if(!drag){drag=[e.pointerId,e.clientX,e.clientY];can.classList.add('drag')}
 }
 can.onpointermove=e=>{
  if(stick&&stick[0]===e.pointerId){
   touch=[clamp(-1,(e.clientX-stick[1])/40,1),clamp(-1,(stick[2]-e.clientY)/40,1)];return
  }
  if(!drag||e.pointerId!==drag[0])return
  const speed=2.25/Math.max(285,can.clientHeight)
  yaw+=(e.clientX-drag[1])*speed*(orbit?-1:1)
  pitch=clamp(-1.54,pitch-(e.clientY-drag[2])*speed*(orbit?-1:1),1.54)
  if(orbit){let r=mag(add(p,pivot,-1));pitch=Math.min(Math.asin(Math.min(.999,78.2/r)),pitch);p=add(pivot,direction(),-r)}
  drag[1]=e.clientX;drag[2]=e.clientY;dirty=true
 }
 can.onpointerup=can.onpointercancel=can.onlostpointercapture=e=>{
  if(drag&&e.pointerId===drag[0]){drag=null;can.classList.remove('drag')}
  if(stick&&e.pointerId===stick[0]){stick=null;touch=[0,0]}
 }
 can.onwheel=e=>{
  e.preventDefault()
  let d=clamp(-9,e.deltaY*(e.deltaMode===1 ? .48 : .032),9)
  if(orbit){let r=clamp(9,mag(add(p,pivot,-1))+d,270);pitch=Math.min(Math.asin(Math.min(.999,78.2/r)),pitch);p=add(pivot,direction(),-r)}
  else p=add(p,direction(),-d)
  dirty=true
 }
 const size=new ResizeObserver(()=>dirty=true);size.observe(can)
 function frame(now){
  let dt=clamp(0,(now-last)/1000,.08);last=now
  const key=c=>Number(keys.has('Key'+c))
  let x=key('D')-key('A')+touch[0],y=key('W')-key('S')+touch[1],z=key('E')-key('Q')
  if(x||y||z){
   let speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?58:20)*dt/Math.max(1,Math.hypot(x,y,z))
   p=add(add(p,direction(),y*speed),[Math.cos(yaw)*x,-Math.sin(yaw)*x,z],speed);dirty=true
  }
  if(playing||dirty){
   if(!orbit){
    p[2]=clamp(1.8,p[2],320)
    let r=Math.hypot(p[0],p[1]);if(r>380){p[0]*=380/r;p[1]*=380/r}
   }
   render(p,yaw,orbit?orbitView():pitch,t,orbit);dirty=false
   $('#pos').textContent='距轴心 '+mag(add(p,pivot,-1)).toFixed(1)+' m'
  }
  if(playing)t=(t+dt)%192
  requestAnimationFrame(frame)
 }
 render(p,yaw,pitch,0);$('#waiting').hidden=true;can.hidden=false
 $('#pause').textContent=playing?'暂停':'播放'; last=performance.now();requestAnimationFrame(frame)
}
init().catch(e=>{console.error(e);$('#waiting').innerHTML='实时预览启动失败，请用支持 WebGL 2 的浏览器打开，或<a href="dusk/movie.mp4">查看成片 ↗</a>'})
