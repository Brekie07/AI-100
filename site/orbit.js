(()=>{
"use strict"
// The mesh contains the 53 rigid groups of Compass-29 at frame 675 and their relative poses at 4 Hz.
async function loadMesh(){
  if(!window.DecompressionStream)throw Error('gzip unavailable')
  await new Promise((resolve,reject)=>{
    const s=document.createElement('script')
    s.src='orbit-mesh.js';s.onload=resolve;s.onerror=reject;document.head.append(s)
  })
  const encoded=atob(window.orbitPayload)
  delete window.orbitPayload
  const bytes=new Uint8Array(encoded.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=encoded.charCodeAt(i)
  const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [count,steps,total]=new Uint32Array(data,0,3)
  const tracks=new Int16Array(data,12,count*steps*7)
  let cursor=12+tracks.byteLength,n=0
  const vertices=new Uint8Array(total*10),indices=[],directions=new Float32Array(count*4)
  const view=new DataView(data)
  const word=()=>{cursor+=4;return view.getUint32(cursor-4,true)}
  for(let i=0;i<count;i++){
    const kind=word(),nv=word(),ni=word()
    vertices.set(new Uint8Array(data,cursor,nv*10),n*10)
    let x=0,y=0
    for(let v=0;v<nv;v++,cursor+=10){x+=view.getInt16(cursor,true);y+=view.getInt16(cursor+2,true)}
    const d=Math.hypot(x,y)||1
    directions.set([x/d,y/d,Math.sin(i*26.76),kind],4*i)
    const small=nv<65536
    for(let k=0;k<ni;k++,cursor+=small?2:4)indices.push(n+(small?view.getUint16(cursor,true):view.getUint32(cursor,true)))
    n+=nv
  }
  if(cursor!==data.byteLength||n!==total||count!==53)throw Error('mesh integrity')
  return {vertices,indices:Uint32Array.from(indices),directions,tracks,count,steps}
}

function renderer(gl,{vertices,indices,directions,tracks,count,steps}){
  const shader=(type,code)=>{
    const s=gl.createShader(type)
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    return s
  }
  function program(v,f){
    const p=gl.createProgram()
    gl.attachShader(p,shader(gl.VERTEX_SHADER,v))
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f))
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const scene=program(`
    layout(location=0)in vec3 pos;
    layout(location=1)in vec3 normal;
    layout(location=2)in float group;
    uniform vec4 q[53],t[53],dir[53];
    uniform vec4 anim;
    out vec3 N;
    out float depth;
    mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    vec3 rotateQ(vec3 p,vec4 r){return p+2.*cross(r.xyz,cross(r.xyz,p)+r.w*p);}
    void main(){
      int g=int(group);
      vec3 p=rotateQ(pos/16000.,q[g])+t[g].xyz;
      vec3 n=rotateQ(normal,q[g]);
      vec4 d=dir[g];
      // Sections close individually, before the projection rolls into the Blender view.
      float k=1.-smoothstep(.07*d.w+.04*d.z,.62+.07*d.w+.04*d.z,anim.x);
      float angle=k*(d.w<2.5?.32:(d.w<3.5?-.46:-.78));
      p.xy=turn(angle)*p.xy+k*d.xy*(d.w<2.5?.21:.125);
      n.xy=turn(angle)*n.xy;
      float a=anim.y;
      p.z*=.075+.925*a;
      mat2 az=turn(anim.z), tilt=turn(-1.160644*a+anim.w), roll=turn(-.127409*a);
      p.xy=az*p.xy;n.xy=az*n.xy;
      p.yz=tilt*p.yz;n.yz=tilt*n.yz;
      p.xy=roll*p.xy;n.xy=roll*n.xy;
      vec2 xy=p.xy*mix(.593,12.7186/(19.-p.z),a)-a*vec2(.004,.082);
      N=n;depth=p.z;
      gl_Position=vec4(xy,-p.z*.45,1.);
    }`,`
    in vec3 N;in float depth;
    out vec4 col;
    void main(){
      vec3 n=normalize(N);
      n/=abs(n.x)+abs(n.y)+abs(n.z);
      vec2 enc=n.z>=0.?n.xy:(1.-abs(n.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
      float z=(.5+.215*depth)*255.;
      col=vec4(enc*.5+.5,fract(z),floor(z)/255.);
    }
  `)
  const shade=program(`
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`,`
    in vec2 uv;
    uniform sampler2D tex;
    uniform float amount;
    out vec4 col;
    void main(){
      vec4 here=texture(tex,uv);
      if(here.a==0.) discard;
      vec2 f=here.xy*2.-1.;
      vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));
      n.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),f))*max(0.,-n.z);
      n=normalize(n);
      float z=here.a+here.b/255.;
      vec2 pix=1./vec2(textureSize(tex,0));
      float edge=0.,occ=0.;
      vec2 v=vec2(1.,0.);
      for(int i=0;i<12;i++){
        if(i<4&&amount<.999){
          vec4 adj=texture(tex,uv+pix*round(v));
          edge=max(edge,max(length(here.xy-adj.xy)*2.5,abs(z-adj.a-adj.b/255.)*32.));
        }
        float radius=(.002+.0017*float(i))/pix.x;
        vec4 sampleAt=texture(tex,uv+pix*v*radius);
        float dz=sampleAt.a+sampleAt.b/255.-z;
        float sep=dot(n,vec3(v*radius*pix*.646,dz));
        occ+=smoothstep(.0004,.005,sep)*smoothstep(-.002,.002,dz)*(1.-smoothstep(.026,.12,dz));
        v=mat2(-.737,.676,-.676,-.737)*v;
      }
      float key=max(dot(n,normalize(vec3(-3.75,2.15,.72))),0.);
      float rim=max(dot(n,normalize(vec3(2.2,1.4,-1.6))),0.);
      float fill=max(dot(n,normalize(vec3(1.3,-1.25,2.9))),0.);
      float light=.42+.126*n.y+.424*key+.384*rim+.212*fill+.07*max(n.y,0.);
      light*=1.-.044*occ;
      vec3 white=vec3(light)+vec3(-.012,.001,.018)*(1.-light);
      vec3 line=mix(vec3(.985,.98,.969),vec3(.22,.24,.26),clamp(edge,0.,1.)*.86);
      col=vec4(mix(line,white,amount),1.);
    }`)
  const loc=(p,s)=>gl.getUniformLocation(p,s)
  const lq=loc(scene,'q[0]'),lt=loc(scene,'t[0]'),la=loc(scene,'anim'),ls=loc(shade,'amount')
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  for(const [type,arr] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
    gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,arr,gl.STATIC_DRAW)
  }
  for(const [i,n,type,norm,off] of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,1,gl.UNSIGNED_BYTE,false,9]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,10,off)
  }
  gl.bindVertexArray(null)
  gl.useProgram(scene)
  gl.uniform4fv(loc(scene,'dir[0]'),directions)
  const tex=gl.createTexture(),depth=gl.createRenderbuffer(),fb=gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST)
  const rot=new Float32Array(count*4),off=new Float32Array(count*4)
  let size=0
  return (close,lift,time,yaw,pitch,px)=>{
    if(size!==px){
      size=px;gl.canvas.width=gl.canvas.height=size
      gl.viewport(0,0,size,size)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,size,size)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer')
    }
    const frame=4*time%steps,j=Math.floor(frame),f=frame-j
    for(let i=0;i<count;i++){
      const a=(steps*i+j)*7,b=(steps*i+(j+1)%steps)*7
      let dot=0,norm=0
      for(let m=3;m<7;m++)dot+=tracks[a+m]*tracks[b+m]
      for(let m=0;m<4;m++){
        const u=tracks[a+m+3]*(1-f)+tracks[b+m+3]*(dot<0?-f:f)
        rot[4*i+m]=u;norm+=u*u
        if(m<3)off[4*i+m]=(tracks[a+m]*(1-f)+tracks[b+m]*f)/11000
      }
      norm=Math.sqrt(norm)||1
      for(let m=0;m<4;m++)rot[4*i+m]/=norm
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.enable(gl.DEPTH_TEST)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.useProgram(scene);gl.bindVertexArray(vao)
    gl.uniform4fv(lq,rot);gl.uniform4fv(lt,off);gl.uniform4f(la,close,lift,yaw,pitch)
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
    gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(shade);gl.uniform1f(ls,lift);gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
const dialog=document.querySelector('#orbit')
const open=document.querySelector('.orbit-open'),dial=document.querySelector('.instrument .dial')
const get=s=>dialog.querySelector(s)
const canvas=get('canvas'),video=get('video'),paper=get('.orbit-paper'),night=get('.orbit-night')
const drawing=get('.orbit-drawing'),pause=get('.orbit-pause'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
drawing.innerHTML=dial.outerHTML.replace(/(id="|url\(#)(dots|hatch)/g,'$1orbit-$2')
const tick=get('.ticks'),plate=get('.plate'),planes=get('.planes')
const ease=(t,a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
let slow=false,stalls=0,plan,firstPlan,render,loading,ready=false,fallback=false,paused=false,raf=0,last=0,time=0,origin,drag,yaw=0,pitch=0,px=0
const spin=6.44
// Vector paths traced from the exploded plan projection, grouped by actual assembly.
const paperLayer=document.createElement('canvas')
paperLayer.setAttribute('aria-hidden','true')
paperLayer.className='orbit-pen'
canvas.after(paperLayer)
const pen=paperLayer.getContext('2d')
const tau=2*Math.PI
const clamp=v=>Math.min(1,Math.max(0,v))
let strokes=[],inkReady=false,inkFailed=false
function loadInk(){
  const tag=document.createElement('script')
  tag.src='orbit-lines.js'
  tag.onload=()=>{
    const paths=window.compassLines
    delete window.compassLines
    strokes=paths.map((path,i)=>{
      const k=path[0],pts=[],seed=((i*2654435761)>>>0)/4294967296
      let len=0
      for(let j=1;j<path.length;j+=2){
        if(j>1)len+=Math.hypot(path[j]-path[j-2],path[j+1]-path[j-1])
        pts.push([path[j]-800,path[j+1]-800,len])
      }
      const a=pts[0],b=pts.at(-1),angle=Math.atan2(a[1],a[0]),lead=.073
      const phase=((angle-lead+tau)%Math.PI)/Math.PI
      const short=1-clamp(len/128)
      let start,duration
      if(k<3){
        start=.75+1.22*phase+short*(.05+.27*seed)
        duration=.046+Math.min(.43,len/1510)
      }else if(k===3){
        start=1.02+.54*(1-phase)+.42*short*seed
        duration=.08+Math.min(.68,len/1070)
      }else if(k===4){
        start=1.26+.32*((a[0]-a[1]+510)/1020)+short*(.16+.53*seed)
        duration=.082+Math.min(.47,len/675)
      }else{
        if(a[1]<b[1]){
          pts.reverse()
          for(const p of pts)p[2]=len-p[2]
        }
        start=1.87+.46*clamp((pts[0][0]*.52-pts[0][1]*.854+408)/816)+seed*.042
        duration=.055+Math.min(.12,len/1550)
      }
      return {pts,len,start,duration,k,heavy:len>82}
    }).sort((a,b)=>a.start-b.start)
    inkReady=true
    if(dialog.open){last=performance.now();paint();schedule()}
  }
  tag.onerror=()=>{inkFailed=true;inkReady=true;if(dialog.open)schedule()}
  document.head.append(tag)
}
function ink(t){
  const show=t>.58&&t<2.79&&inkReady&&!inkFailed
  paperLayer.hidden=!show
  if(!show)return
  const res=Math.min(2000,Math.max(900,px))
  if(paperLayer.width!==res)paperLayer.width=paperLayer.height=res
  pen.setTransform(res/1600,0,0,res/1600,res/2,res/2)
  pen.clearRect(-800,-800,1600,1600)
  pen.lineJoin='round';pen.lineCap='round'
  const unit=Math.max(1,1020/Math.min(innerWidth,innerHeight))**.54
  const red='#fb5035'
  const fronts=[]
  for(const heavy of [false,true]){
    pen.beginPath()
    for(const s of strokes){
      if(t<s.start)break
      if(heavy!==s.heavy)continue
      const p=s.pts,limit=s.len*clamp((t-s.start)/s.duration)
      pen.moveTo(p[0][0],p[0][1])
      for(let j=1;j<p.length;j++){
        const [x,y,d]=p[j]
        if(d<=limit){pen.lineTo(x,y);continue}
        const [u,v,l]=p[j-1],r=(limit-l)/(d-l||1)
        const px=u+(x-u)*r,py=v+(y-v)*r
        pen.lineTo(px,py)
        if(heavy&&s.len>145)fronts.push({x:px,y:py,s,j,limit})
        break
      }
    }
    pen.strokeStyle=heavy?'#373d42':'#4f5357'
    pen.lineWidth=(heavy?1.92:1.21)*unit;pen.stroke()
  }
  const dot=(x,y,r)=>{
    pen.beginPath();pen.arc(x,y,r*unit,0,tau);pen.fillStyle=red;pen.fill()
  }
  for(const {x,y,s,j,limit} of fronts){
    if(s.len<410){dot(x,y,2.4);continue}
    const pts=s.pts
    let u=x,v=y
    for(let i=j-1;i>=0;i--){
      const [a,b,d]=pts[i],w=1-(limit-d)/90
      if(w<0)break
      pen.beginPath();pen.moveTo(u,v);pen.lineTo(a,b)
      pen.strokeStyle=red;pen.lineWidth=unit*(.95+2.4*w);pen.stroke()
      u=a;v=b
    }
    dot(x,y,3.7)
  }
  // A compass arm leads the two ink fronts. The rims and details remain after it passes.
  const turn=clamp((t-.75)/1.22)
  const angle=.073+Math.PI*turn
  pen.save();pen.rotate(angle)
  pen.globalAlpha=ease(t,.58,.8)*(1-ease(t,1.98,2.24))
  pen.lineWidth=1.05*unit;pen.strokeStyle='#f7533b88'
  pen.beginPath();pen.moveTo(-773,0);pen.lineTo(773,0);pen.stroke()
  for(let j=0;j<2;j++){
    pen.rotate(Math.PI)
    for(let m=0;m<14;m++){
      const length=.025*Math.min(1,turn*10)
      pen.strokeStyle=red;pen.lineWidth=unit*(3.4-m*.21)
      pen.beginPath();pen.arc(0,0,692,-(m+1)*length,-m*length+.001);pen.stroke()
    }
    pen.beginPath();pen.moveTo(648,0);pen.lineTo(738,0);pen.lineWidth=2.1*unit;pen.stroke()
    pen.shadowBlur=9;pen.shadowColor=red
    dot(692,0,5.4);pen.shadowBlur=0
  }
  pen.restore()
  // The last stroke travels along the projected broken spindle.
  if(t>1.78&&t<2.67){
    const u=clamp((t-1.78)/.646),head=-570+1140*u
    pen.save();pen.rotate(-1.023)
    pen.globalAlpha=1-ease(t,2.36,2.67)
    const trail=pen.createLinearGradient(head-350,0,head,0)
    trail.addColorStop(0,'#fc4b3200');trail.addColorStop(.87,red);trail.addColorStop(1,'#ff6330')
    pen.strokeStyle=trail;pen.lineWidth=3.65*unit
    pen.beginPath();pen.moveTo(-570,0);pen.lineTo(head,0);pen.stroke()
    pen.lineWidth=1.16*unit;pen.strokeStyle='#ff533caa';pen.beginPath();pen.moveTo(-570,0);pen.lineTo(head,0);pen.stroke()
    pen.shadowColor=red;pen.shadowBlur=10;dot(head,0,4.9)
    pen.restore()
  }
  paperLayer.style.opacity=1-ease(t,2.56,2.78)
}
function useVideo(){
  if(fallback)return
  fallback=true;ready=true;render=null
  canvas.hidden=true;video.hidden=false
  plan=document.createElement('img');plan.alt='';plan.src='orbit-plan.webp'
  plan.className='orbit-plan'
  firstPlan=plan.cloneNode()
  firstPlan.src='orbit-start.webp'
  dialog.insertBefore(firstPlan,video)
  dialog.insertBefore(plan,video)
  video.poster='orbit.webp';video.src='orbit.mp4'
  video.muted=true;video.load()
  if(dialog.open){paint();schedule()}
}
async function prepare(){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:false})
  if(!gl)return useVideo()
  const data=await loadMesh()
  if(fallback)return
  render=renderer(gl,data)
  render(0,0,0,0,0,px)
  ready=true
  if(dialog.open){last=performance.now();paint();schedule()}
}
canvas.addEventListener('webglcontextlost',useVideo)
function measure(){
  const width=Math.min(innerHeight,innerWidth)
  if(slow){px=Math.min(870,Math.ceil(width*1.1));return}
  px=Math.min(1550,Math.ceil(width*Math.max(1.55,devicePixelRatio)))
}
function start(first){
  cancelAnimationFrame(raf);raf=0;last=0
  measure()
  time=reduced.matches?spin:(first?0:.74)
  paused=reduced.matches;syncButton()
  drag=null;yaw=pitch=0
  if(fallback){video.pause();video.currentTime=0}
  paint()
  if(!loading)loadInk()
  if(!loading)loading=prepare().catch(e=>{console.warn('使用渲染回放',e);useVideo()})
  schedule()
}
function paint(){
  const t=time,move=ease(t,0,.74),assemble=ease(t,2.62,4.08),lift=ease(t,4.52,6.06)
  const shade=ease(t,4.61,5.88)
  const visible=t>=spin
  const opacity=ease(t,0,.37)
  paper.style.opacity=opacity
  night.style.opacity=shade
  dialog.style.color=shade>.51?'white':'var(--ink)'
  dialog.classList.toggle('grab',visible&&!fallback&&ready)
  get('.orbit-tools').style.opacity=opacity
  drawing.style.opacity=1-ease(t,4.36,5.52)
  drawing.style.visibility=t>=5.52?'hidden':'visible'
  drawing.style.transform='translate('+origin.x*(1-move)+'px,'+origin.y*(1-move)+'px) scale('+(origin.s+(1-origin.s)*move)+')'
  tick.style.transform='rotate('+(-47*assemble)+'deg)'
  plate.style.transform='rotate('+30*assemble+'deg) scale('+(1-.065*assemble)+')'
  plate.style.opacity=1-.56*ease(t,.77,2.38)
  planes.style.transform='rotate('+(-.16*assemble)+'rad)'
  ink(t)
  const solid=ease(t,2.52,2.71)
  canvas.style.opacity=solid
  if(render&&t>=2.50){
    // Start at rest and ease in to the baked angular velocities over 0.8 s.
    const dt=Math.max(0,t-spin),elapsed=dt<.8?dt*dt/1.6:dt-.4
    render(assemble,lift,elapsed,yaw,pitch,px)
  }
  if(fallback){
    firstPlan.style.opacity=solid*(1-ease(assemble,0,.8))
    firstPlan.style.transform='rotate('+(-assemble*14)+'deg) scale('+(1-.105*assemble)+')'
    plan.style.opacity=solid*ease(assemble,.04,.68)*(1-shade)
    plan.style.transform='perspective(1200px) rotateX('+(lift*58)+'deg) rotate('+((1-assemble)*19)+'deg) scale('+(1.12-.12*assemble)+')'
    video.style.opacity=shade
    video.style.transform='perspective(1200px) rotateX('+(-32*(1-lift))+'deg) scale('+(.78+.22*lift)+')'
    if(visible&&!paused&&dialog.open&&!document.hidden&&video.paused)video.play().catch(()=>{})
    if(!visible||paused)video.pause()
  }
}
function schedule(){
  if(!raf&&!paused&&dialog.open&&!document.hidden&&(!fallback||time<spin)&& (ready||time<2.5)&&(inkReady||time<.64))raf=requestAnimationFrame(frame)
}
function frame(now){
  raf=0
  if(paused||!dialog.open)return
  if(last){
    const delta=Math.max(0,now-last)
    if(render&&!slow&&time>2.72&&delta>50&&++stalls>5){slow=true;measure()}
    time+=Math.min(.18,delta/1000)
  }
  last=now
  if(!inkReady)time=Math.min(.64,time)
  if(!ready)time=Math.min(2.5,time)
  paint();schedule()
}
function syncButton(){
  pause.title=paused?'继续':'暂停'
  pause.setAttribute('aria-label',pause.title)
  pause.querySelector('path').setAttribute('d',paused?'M6 4 19 12 6 20Z':'M8 4v16M16 4v16')
}
function toggle(){
  paused=!paused;last=0;syncButton();paint();schedule()
}
function enterOrbit(r){
  if(dialog.open)return
  origin={x:r.left+r.width/2-innerWidth/2,y:r.top+r.height/2-innerHeight/2,s:r.width/(.96525*Math.min(innerWidth,innerHeight))}
  dialog.showModal();start(true)
}
{
  const page=document.getElementById('whiteform')
  const btn=page.querySelector('.five-run')
  btn.addEventListener('click',()=>{
    if(!page.hidden)enterOrbit(page.querySelector('.five-stage img').getBoundingClientRect())
  })
}
open.addEventListener('click',()=>{
  if(dialog.open||document.body.classList.contains('reading'))return
  enterOrbit(dial.getBoundingClientRect())
})
get('.orbit-close').onclick=()=>dialog.close()
get('.orbit-restart').onclick=()=>start(false)
pause.onclick=toggle
dialog.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
})
dialog.addEventListener('close',()=>{
  if(dialog.open)return
  cancelAnimationFrame(raf);raf=0;video.pause();drag=null
})
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close()})
window.addEventListener('resize',()=>{if(dialog.open){measure();paint()}})
document.addEventListener('visibilitychange',()=>{
  if(!dialog.open)return
  last=0
  if(document.hidden){cancelAnimationFrame(raf);raf=0;video.pause()}
  else {paint();schedule()}
})
dialog.addEventListener('pointerdown',e=>{
  if(!dialog.classList.contains('grab')||e.target.closest('button')||e.button!==0||!e.isPrimary)return
  drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId};dialog.setPointerCapture(e.pointerId)
})
dialog.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return
  const s=3.14/Math.min(innerWidth,innerHeight)
  yaw=drag.yaw+(e.clientX-drag.x)*s
  pitch=Math.max(-1.84,Math.min(1.15,drag.pitch+(e.clientY-drag.y)*s))
  if(paused)paint()
})
dialog.addEventListener('lostpointercapture',()=>{drag=null})

})()
