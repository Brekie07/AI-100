(() => {
  const root=document.getElementById('rim'), get=s=>root.querySelector(s);
  const canvas=get('canvas'), pics=get('#rm-pics'), help=get('#rm-help'), toggle=get('#rm-3d');
  const full=get('#rm-full'), lab=get('#rm-lab'), input=get('#rm-input'), big=get('#rm-big');
  const tabs=[...get('#rm-tabs').children], angles=[...get('#rm-views').children];
  const selects=[...root.querySelectorAll('#rm-cap select')];
  const labels={GT:'原模型',A:'A · 两视图',B:'B · 四视图',C:'C · 六视图'};
  const names={GT:'原模型',L:'本地 · 混元 2mv',A:'云端 A · 两视图',B:'云端 B · 四视图',C:'云端 C · 六视图'};
  const localNotes={
    '01':'两次都给了四张图。看柱身的竖槽，云端这根更直，石鼓之间的横缝也清晰了。',
    '02':'沿着罗盘外圈看一圈。混元做出了大致的弧形，Pixal3D 还原了边框和一格格凹下去的装饰。细环的走向还需要修。',
    '03':'两次都给了四张图，两座庭院中央都留下了一个洞。换到六视图，原来消失的圆台会回来吗？',
    '04':'庭院占了画面的大部分，中央的罗盘很容易丢失。点「中心特写」对照原模和云端六视图的结果。'
  };
  const trials={
    '01':['low','从下面看柱底，四视图和六视图都比较平整。把一边换成「云端 A · 两视图」，就能看到柱底的凹陷。'],
    '02':['low','留意罗盘外圈的断口，再沿着内侧的细环看一圈。六视图的整体形状更接近原模，细环的走向仍有偏差。'],
    '03':['top','四视图留了个洞，再补一张斜视和一张仰视，消失的圆台回来了。这个俯视角度，两组都没见过。'],
    '04':['top','建筑中央还有一只罗盘。点「中心特写」，看看六视图找回圆台后，原来那些细环和指针还在不在。']
  };
  const presets={top:[302,62],side:[138,25],low:[326,-38],face:[0,0]};
  const metrics={"A-01": [0.9293, 0.2394, 0.9498], "A-02": [0.8369, 0.7756, 0.7239], "A-03": [0.8445, 0.7218, 0.8767], "A-04": [0.8303, 0.7296, 0.8801], "B-01": [0.9515, 0.2464, 0.9579], "B-02": [0.8606, 0.7968, 0.757], "B-03": [0.8528, 0.7224, 0.8859], "B-04": [0.8543, 0.7164, 0.8872], "C-01": [0.9606, 0.2999, 0.9579], "C-02": [0.9005, 0.8399, 0.7757], "C-03": [0.9137, 0.771, 0.9367], "C-04": [0.9073, 0.7506, 0.9398]}, sizes={"A-01": 6609122, "A-02": 7479996, "A-03": 7226227, "A-04": 7309425, "B-01": 6538604, "B-02": 7777576, "B-03": 6973757, "B-04": 7123062, "C-01": 6775445, "C-02": 7392777, "C-03": 7083742, "C-04": 7469807, "GT-01": 26256, "GT-02": 6719755, "GT-03": 6236102, "GT-04": 12453738, "L-01": 1616601, "L-02": 1125986, "L-03": 2007157, "L-04": 2131233};
  const group={ids:[]}, cache=new Map(), pointers=new Map();
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  let code='01', pair, angle, active=false, moving=false, request, gl, program, camera, offset;
  let yaw,pitch,zoom,dx,dy;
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
        if(a.z<0.)a=-a;
        float d=max(dot(a,normalize(vec3(-.66,.88,.72))),0.);
        float rim=pow(max(0.,1.-abs(a.z)),3.);
        float fill=max(0.,dot(a,normalize(vec3(.95,.35,-.42))));
        vec3 col=vec3(.42,.43,.435)+d*vec3(.65,.60,.53)+.085*a.y+fill*vec3(.29,.3,.31)+rim*vec3(.15,.18,.22);
        frag=vec4(col*(.63+.78*occ),1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST);
    camera=gl.getUniformLocation(program,'cam'); offset=gl.getUniformLocation(program,'pan');
    return true;
  }
  // The three byte planes contain positions, normals with visibility, and triangle indices.
  async function load(id,signal){
    const res=await fetch('rim/'+id+'.bin',{signal});
    if(!res.ok)throw Error('mesh '+res.status);
    const buf=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(signal.aborted || !active)return;
    const [nv,ni]=new Uint32Array(buf,0,2);
    if(ni%3 || nv<1 || ni<3 || buf.byteLength!==8+nv*10+ni*4)throw Error('mesh size');
    let cursor=8;
    function plane(count,width){
      const unwrapped=new Uint8Array(count*width);
      const bytes=new Uint8Array(buf);
      for(let b=0;b<width;b++)for(let k=b;k<unwrapped.length;k+=width)unwrapped[k]=bytes[cursor++];
      return unwrapped.buffer;
    }
    const v=new Int16Array(plane(nv,6)),n=new Uint8Array(plane(nv,4)),ix=new Uint32Array(plane(ni/3,12));
    for(let i=3;i<v.length;i++)v[i]+=v[i-3];
    // Each face stores a delta to the previous first vertex and two relative indices.
    for(let i=0;i<ix.length;i+=3){
      if(i)ix[i]+=ix[i-3];
      ix[i+1]+=ix[i];ix[i+2]+=ix[i];
    }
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
    if(!active||canvas.hidden||frame)return;
    frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    if(!active||canvas.hidden)return;
    const ratio=Math.min(2,devicePixelRatio||1);
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.scissor(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const step=w/group.ids.length;
    const scale=Math.min(step,h)*.94*zoom;
    gl.uniform4f(camera,yaw,pitch,scale/step,scale/h);
    gl.uniform2f(offset,dx,dy);
    group.ids.forEach((id,k)=>{
      const item=cache.get(id);
      if(!item)return;
      const x=Math.round(k*step),sw=Math.round((k+1)*step)-x;
      gl.viewport(x,0,sw,h);gl.scissor(x,0,sw,h);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES,item.ni,gl.UNSIGNED_INT,0);
    });
  }
  function rotate(x,y){markAngle(false);yaw+=x;pitch=clamp(pitch+y,-Math.PI/2,Math.PI/2);redraw()}
  function scalePx(){return Math.min(canvas.clientWidth/group.ids.length,canvas.clientHeight)*.47*zoom}
  function magnify(f,x,y){
    const before=scalePx();
    zoom=clamp(zoom*f,.74,10);
    const after=scalePx();
    if(x!==undefined){
      const rect=canvas.getBoundingClientRect(),sw=rect.width/group.ids.length;
      dx+=((x-rect.left)%sw-sw/2)*(1/after-1/before);
      dy+=(rect.height*.5-y+rect.top)*(1/after-1/before);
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

  function markAngle(on=true){
    angles.forEach(b=>b.setAttribute('aria-pressed',on&&b.dataset.angle===angle));
  }
  function reset(){
    const [az,el]=presets[angle]||presets.top;
    yaw=-az*Math.PI/180;pitch=el*Math.PI/180;zoom=1;dx=dy=0;markAngle();redraw();
  }
  function prune(keep=[]){
    cache.forEach(({vao,buffers},id)=>{
      if(keep.includes(id))return;
      gl.deleteVertexArray(vao);buffers.forEach(b=>gl.deleteBuffer(b));cache.delete(id);
    });
  }
  function interactive(on){
    canvas.hidden=!on;pics.hidden=on;get('#rm-zoom').hidden=!on;
    toggle.textContent=moving?'看静帧':'转动 3D';
    toggle.setAttribute('aria-pressed',moving);
  }
  function fallback(){
    request?.abort();moving=false;interactive(false);prune();
    help.textContent='三维预览暂时无法载入。仍可切换角度查看白模，或点「转动 3D」重试。';
  }
  function describe(){
    const local=pair.includes('L');
    get('#rm-jump').textContent=local?'看云端四图与六图的差别 →':'回看本地和云端的四图结果 →';
    get('#rm-note').textContent=angle==='focus'
      ?'同一个位置放大后，原模型里能看到罗盘的环和指针，六视图结果里只剩下起伏的台面。单独生成罗盘时，这些结构还能辨认。'
      :local?(pair.includes('B')?localNotes[code]:'本地混元用四张图生成。两轮取景不同，白模按主体大小和朝向对齐，仅供观察。'):trials[code][1];
  }
  function showPair(local){
    pair=local?['L','B']:['B','C'];
    angle=local?(code==='03'||code==='04'?'top':'face'):trials[code][0];
    compare();
  }
  get('#rm-jump').onclick=()=>showPair(!pair.includes('L'));
  async function compare(){
    request?.abort();
    group.ids=pair.map(t=>t+'-'+code);
    prune(moving?group.ids:[]);
    const name=tabs.find(t=>t.dataset.id===code).textContent;
    const view=angles.find(b=>b.dataset.angle===angle).textContent;
    selects.forEach((s,i)=>{
      s.value=pair[i];
      pics.children[i].src='rim/'+group.ids[i]+'-'+angle+'.webp';
      pics.children[i].alt=[name,names[pair[i]],view].join('，');
    });
    describe();
    markAngle();interactive(false);
    const mb=(group.ids.reduce((n,id)=>n+sizes[id],0)/1e6).toFixed(1);
    help.textContent=angle==='focus'?'特写取自同一机位。A、B 组的中央是空洞，切到俯视可查看全貌。':
      '点组名切换模型 · 3D 加载量约 '+mb+' MB';
    if(!moving)return;
    if(angle==='focus'){angle='top';return compare()}
    reset();
    request=new AbortController();
    const {signal}=request;
    help.textContent='正在载入两个白模，共 '+mb+' MB…';
    try{
      if(!program&&!init())return fallback();
      if(gl.isContextLost())return fallback();
      await Promise.all(group.ids.map(id=>cache.has(id)?null:load(id,signal)));
      if(signal.aborted)return;
      interactive(true);
      help.textContent=matchMedia('(pointer: coarse)').matches?'单指联动旋转 · 双指缩放和移动 · 点机位复位':'拖动联动旋转 · 滚轮缩放 · 按住 Shift 拖动平移 · 点机位复位';
      redraw();
    }catch(e){if(!signal.aborted)fallback()}
  }
  function choose(id){
    code=id;
    tabs.forEach(t=>t.setAttribute('aria-pressed',t.dataset.id===code));
    get('[data-angle=focus]').hidden=code!=='04';
    const rows=['A','B','C'].map(t=>metrics[t+'-'+code]);
    get('#rm-eval tbody').innerHTML=rows.map((row,i)=>
      '<tr><td>'+labels['ABC'[i]]+'</td>'+row.map((v,j)=>{
        const val=v.toFixed(4);
        return '<td>'+(v===Math.max(...rows.map(r=>r[j]))?'<b>'+val+'</b>':val)+'</td>';
      }).join('')+'</tr>').join('');
    showPair(true);
  }
  selects.forEach((s,i)=>{
    for(const [key,label] of Object.entries(names))s.add(new Option(label,key));
    s.onchange=()=>{
      if(pair[1-i]===s.value)pair[1-i]=pair[i];
      pair[i]=s.value;compare();
    };
  });
  tabs.forEach(t=>t.onclick=()=>choose(t.dataset.id));
  angles.forEach(b=>b.onclick=()=>{
    angle=b.dataset.angle;
    if(angle==='focus'){moving=false;pair=['GT','C']}
    if(!canvas.hidden&&moving)reset();
    else compare();
  });
  toggle.onclick=()=>{moving=!moving;compare()};
  get('#rm-zoom').firstElementChild.onclick=()=>magnify(.8);
  get('#rm-zoom').lastElementChild.onclick=()=>magnify(1.25);
  get('#rm-source').onclick=()=>{
    get('#rm-in-title').textContent=tabs.find(t=>t.dataset.id===code).textContent+' · 输入图';
    const labels=['A 正面','A 左侧','B 新增背面','B 新增右侧','C 新增斜视','C 新增仰视'];
    get('#rm-local').innerHTML=['front','left','back','right'].map((a,i)=>
      '<figure><img src="rim/local-'+code+'-'+a+'.webp" alt="'+['正面','左侧','背面','右侧'][i]+'"></figure>').join('');
    get('#rm-cloud').innerHTML=['front','left','back','right','oblique','underside'].map((a,i)=>
      '<figure><img src="rim/in-'+code+'-'+a+'.webp" alt="'+labels[i]+'"><figcaption>'+labels[i]+'</figcaption></figure>').join('');
    input.showModal();
  };
  for(const d of [input,full])d.onclick=e=>{if(e.target===d)d.close()};
  function expand(on){
    big.querySelector('span').textContent=on?'收起':'放大';
    big.title=on?'收起对照':'放大对照';big.setAttribute('aria-label',big.title);
    if(active)big.focus({preventScroll:true});redraw();
  }
  big.onclick=()=>{
    if(full.open)return full.close();
    get('#rm-slot').style.minHeight=lab.offsetHeight+'px';
    full.append(lab);full.showModal();expand(true);
  };
  full.onclose=()=>{get('#rm-slot').append(lab);get('#rm-slot').style.minHeight='';expand(false)};
  new ResizeObserver(redraw).observe(canvas);
  canvas.onwebglcontextlost=e=>{e.preventDefault();program=null;cache.clear();if(active)fallback()};
  function route(){
    if(location.hash==='#008'){
      if(!active){active=true;choose(code)}
    }else if(active){
      active=moving=false;request?.abort();input.close();full.close();interactive(false);prune();
    }
  }
  window.addEventListener('hashchange',route);route();
})();
