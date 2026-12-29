(() => {
  const root=document.querySelector('#penguins');
  const get=s=>root.querySelector(s);
  const stage=get('.pg-stage'), canvas=get('canvas'), labels=get('#pg-labels'), models=get('#pg-models');
  const full=get('#pg-full'), lab=get('#pg-lab'), photo=get('#pg-photo');
  const tabs=[...get('#pg-groups').children];
  const samples=[null,
    [12345,30,256,296982,'30.16'],
    [2830066706,5,256,313076,'27.30'],
    [2830066706,30,256,316308,'27.29'],
    [2830066706,30,128,78968,'13.66'],
    [2830066706,30,384,712312,'61.79']
  ];
  const groups=[
    {ids:[2,3],key:1,info:'几何分辨率 256　·　种子 2830066706',
      note:'把 30 步减到 5 步，企鹅的肚子皱了，牌子上的字也糊了。最意外的是，这两次都花了约 27 秒。'},
    {ids:[4,3,5],key:2,info:'30 步　·　种子 2830066706',
      note:'放大看嘴边和眼睛。分辨率从 128 提到 256，轮廓顺了很多。再到 384，三角面翻了一倍多，乍看却很难分清。'},
    {ids:[1,3],key:0,info:'30 步　·　几何分辨率 256',
      note:'原图里看不到牌子背面。换个种子再转过去看，一只的杆子贴着牌背，另一只的牌背却是平的。'}
  ];
  let group, gl, program, camera, offset, request, active=false, failed=false;
  let yaw=.28, pitch=.065, zoom=1, dx=0, dy=0;
  const cache=new Map(), pointers=new Map();
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  function init(){
    if(!window.DecompressionStream)return false;
    gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!gl)return false;
    program=gl.createProgram();
    function attach(type,src){
      const s=gl.createShader(type);
      gl.shaderSource(s,src); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
      gl.deleteShader(s);
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in float ao;
      uniform vec4 cam;
      uniform vec2 pan;
      out vec3 n;
      out float occ;
      vec3 turn(vec3 p){
        float c=cos(cam.x),s=sin(cam.x),u=cos(cam.y),v=sin(cam.y);
        vec3 q=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
        return vec3(q.x,u*q.y-v*q.z,v*q.y+u*q.z);
      }
      void main(){
        vec3 pt=turn(position);
        gl_Position=vec4((pt.xy+pan)*cam.zw,-pt.z*.47,1.);
        n=turn(normal);occ=ao;
      }`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec3 n;
      in float occ;
      out vec4 frag;
      void main(){
        vec3 a=normalize(n);
        if(!gl_FrontFacing)a=-a;
        float d=max(dot(a,normalize(vec3(-.66,.88,.72))),0.);
        float rim=pow(max(0.,1.-abs(a.z)),3.);
        float fill=max(0.,dot(a,normalize(vec3(.95,.35,-.42))));
        vec3 col=vec3(.33,.39,.46)+d*vec3(.65,.60,.53)+.085*a.y+fill*vec3(.29,.3,.31)+rim*vec3(.15,.18,.22);
        frag=vec4(col*(.42+.60*occ),1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST);
    camera=gl.getUniformLocation(program,'cam'); offset=gl.getUniformLocation(program,'pan');
    return true;
  }
  // The three byte planes contain positions, normals with visibility, and triangle indices.
  async function load(id,signal){
    const res=await fetch('penguins/'+id+'.bin',{signal});
    if(!res.ok)throw Error('mesh '+res.status);
    const buf=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(signal.aborted || !active)return;
    const [nv,ni]=new Uint32Array(buf,0,2);
    if(ni!==samples[id][3]*3 || buf.byteLength!==8+nv*10+ni*4)throw Error('mesh size');
    let cursor=8;
    function plane(count,width){
      const unwrapped=new Uint8Array(count*width);
      const bytes=new Uint8Array(buf);
      for(let b=0;b<width;b++)for(let k=b;k<unwrapped.length;k+=width)unwrapped[k]=bytes[cursor++];
      return unwrapped.buffer;
    }
    const v=new Int16Array(plane(nv,6)),n=new Uint8Array(plane(nv,4)),ix=new Uint32Array(plane(ni,4));
    for(let i=3;i<v.length;i++)v[i]+=v[i-3];
    for(let i=1;i<ix.length;i++)ix[i]+=ix[i-1];
    const vao=gl.createVertexArray(),buffers=[];
    gl.bindVertexArray(vao);
    function upload(data,target=gl.ARRAY_BUFFER){
      const b=gl.createBuffer(); buffers.push(b);
      gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    upload(v);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,0,0);
    upload(n);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,4,0);
    gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,true,4,3);
    upload(ix,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);
    cache.set(id,{vao,buffers,ni});
    redraw();
  }
  let frame=0;
  function redraw(){
    if(!active||failed||frame)return;
    frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    if(!active||failed)return;
    const ratio=Math.min(2,devicePixelRatio||1);
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.scissor(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const step=w/group.ids.length;
    const scale=Math.min(step*1.26,h)*.91*zoom;
    gl.uniform4f(camera,yaw,pitch,scale/step,scale/h);
    gl.uniform2f(offset,dx,dy-.025/zoom);
    group.ids.forEach((id,k)=>{
      const item=cache.get(id);
      if(!item)return;
      const x=Math.round(k*step),sw=Math.round((k+1)*step)-x;
      gl.viewport(x,0,sw,h);gl.scissor(x,0,sw,h);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES,item.ni,gl.UNSIGNED_INT,0);
    });
    stage.style.setProperty('--ground',Math.max(0,(.4875-.5*scale/h/zoom)*100)+'%');
    stage.style.setProperty('--shadow',Math.max(0,1-Math.abs(pitch)*1.4-Math.abs(zoom-1)*8));
  }
  function setGroup(i){
    group=groups[i];
    request?.abort();request=new AbortController();
    const signal=request.signal;
    stage.classList.toggle('three',group.ids.length===3);
    tabs.forEach((tab,k)=>tab.setAttribute('aria-pressed',i===k));
    labels.replaceChildren();models.replaceChildren();
    get('#pg-note').textContent=failed&&i===2?'换个种子后，牌子背面的两根杆子接法也变了。这里展示两个结果的背面。':group.note;
    get('#pg-constants').innerHTML=group.info+'<span>'+(failed?'静态预览':matchMedia('(pointer: coarse)').matches?'拖动旋转，双指缩放':'拖动旋转，滚轮缩放')+'</span>';
    group.ids.forEach(id=>{
      const data=samples[id],label=document.createElement('div'),slot=document.createElement('div');
      const title=data[group.key]+(group.key===1?' 步':'');
      label.innerHTML='<strong>'+title+'</strong><small>'+data[3].toLocaleString('en-US')+' 面 <span>·</span> '+data[4]+' 秒</small>';
      labels.append(label);models.append(slot);
      if(failed){
        slot.innerHTML='<img alt="'+title+' 的企鹅白模" src="penguins/'+id+(i===2?'-back':'')+'.webp">';
      }else if(!cache.has(id)){
        slot.innerHTML='<span>载入中…</span>';
        load(id,signal).then(()=>{if(!signal.aborted)slot.replaceChildren()}).catch(e=>{
          if(!signal.aborted){console.warn(e);fallback()}
        });
      }
    });
    redraw();
  }
  function fallback(){
    failed=true;canvas.hidden=true;stage.classList.add('still');
    get('#pg-help').textContent='静态预览';
    get('#pg-nav').querySelectorAll('button').forEach(b=>b.disabled=true);
    setGroup(Math.max(0,groups.indexOf(group)));
  }
  function reset(angle=.28){
    yaw=angle;pitch=angle===.28 ? .065 : 0;zoom=1;dx=dy=0;redraw();
  }
  function rotate(x,y){yaw+=x;pitch=clamp(pitch+y,-Math.PI/2,Math.PI/2);redraw()}
  function scalePx(){return Math.min(canvas.clientWidth/group.ids.length*1.26,canvas.clientHeight)*.455*zoom}
  function magnify(f,x,y){
    const before=scalePx();
    zoom=clamp(zoom*f,.74,4.8);
    const after=scalePx();
    if(x!==undefined){
      const rect=canvas.getBoundingClientRect(),sw=rect.width/group.ids.length;
      dx+=((x-rect.left)%sw-sw/2)*(1/after-1/before);
      dy+=(rect.height*.5125-y+rect.top)*(1/after-1/before);
    }
    const margin=Math.max(0,1-1/zoom);
    dx=clamp(dx,-margin,margin);dy=clamp(dy,-margin,margin);redraw();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId);
    if(!last)return;
    pointers.set(e.pointerId,e);
    const x=e.clientX-last.clientX,y=e.clientY-last.clientY;
    if(pointers.size===2){
      const other=[...pointers.values()].find(o=>o.pointerId!==e.pointerId);
      const dist=a=>Math.hypot(a.clientX-other.clientX,a.clientY-other.clientY);
      if(dist(last)>1)magnify(dist(e)/dist(last),(other.clientX+e.clientX)/2,(other.clientY+e.clientY)/2);
      dx+=x/(scalePx()*2);dy-=y/(scalePx()*2);
    }else if(e.shiftKey&&zoom>1){dx+=x/scalePx();dy-=y/scalePx();redraw()}
    else rotate(x*.012,y*.012);
  };
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey)return;
    e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-120,120)*.002),e.clientX,e.clientY);
  },{passive:false});
  canvas.onkeydown=e=>{
    const action={ArrowLeft:()=>rotate(-.2,0),ArrowRight:()=>rotate(.2,0),ArrowUp:()=>rotate(0,-.15),ArrowDown:()=>rotate(0,.15),'+':()=>magnify(1.2),'-':()=>magnify(.83),'0':()=>reset()}[e.key];
    if(action){e.preventDefault();e.stopPropagation();action()}
  };
  get('#pg-nav').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.zoom)magnify(+b.dataset.zoom);
    else reset(b.dataset.view===undefined ? .28 : +b.dataset.view*Math.PI/180);
  };
  tabs.forEach((tab,i)=>tab.onclick=()=>setGroup(i));
  get('#pg-origin').onclick=()=>photo.showModal();
  photo.onclick=e=>{if(e.target===photo)photo.close()};
  const expand=get('#pg-expand');
  expand.onclick=()=>{
    if(full.open)return full.close();
    full.append(lab);full.showModal();expand.querySelector('span').textContent='收起';expand.focus();redraw();
  };
  full.onclick=e=>{if(e.target===full)full.close()};
  full.onclose=()=>{
    get('#pg-slot').append(lab);expand.querySelector('span').textContent='放大';
    if(active)expand.focus({preventScroll:true});redraw();
  };
  new ResizeObserver(redraw).observe(canvas);
  canvas.onwebglcontextlost=e=>{e.preventDefault();if(active)fallback()};
  canvas.onwebglcontextrestored=()=>{program=null;cache.clear();if(active){active=false;route()}};
  function route(){
    if(location.hash==='#007'){
      if(active)return;
      active=true;
      try{
        if(!program&&!init())return fallback();
        failed=false; canvas.hidden=false;stage.classList.remove('still');
        get('#pg-nav').querySelectorAll('button').forEach(b=>b.disabled=false);
        get('#pg-help').textContent='拖动同步旋转';
        setGroup(Math.max(0,groups.indexOf(group)));
      }catch(e){console.warn(e);fallback()}
    }else if(active){
      active=false;request?.abort();photo.close();full.close();
      cache.forEach(({vao,buffers})=>{
        gl.deleteVertexArray(vao);buffers.forEach(b=>gl.deleteBuffer(b));
      });
      cache.clear();
    }
  }
  window.addEventListener('hashchange',route);
  route();
})();
