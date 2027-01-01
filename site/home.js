(() => {
  const one = sel => document.querySelector(sel);
  const body = document.body;
  const ink = '#212120';
  const red = '#ff6149';
  const dial = one('.ticks');
  let ticks = '';
  for(let i=0;i<200;i++){
    const angle = 1.8*i;
    const major = !(i%20), medium = !(i%5);
    const length = major?20:medium?13:6;
    const color = major?ink:medium?'#89867e':'#bbb7ae';
    ticks += '<path transform="rotate('+angle+')" stroke="'+color+'" stroke-width="'+(major?2:1)+'" d="M0 -350v'+length+'"/>';
    if(major){
      const x=Math.sin(angle*Math.PI/180)*370, y=-Math.cos(angle*Math.PI/180)*370;
      ticks += '<text x="'+x+'" y="'+(y+(i===100?14:i?4:-5))+'">'+(i?i/2:'100')+'</text>';
    }
  }
  dial.innerHTML = ticks;
  // 同一条缓动曲线驱动三层，远处的罗盘比百格移动得少。
  const layers = [
    [one('.instrument'), .6],
    [one('.grid-motion'), 1],
    [one('.splinters'), 1.22]
  ];
  const clamp = n => Math.max(-4,Math.min(4,n*.012));
  let frame=0, lastTime=0, originReady=false;
  let tx=0, ty=0, x=0, y=0, leadX=0, leadY=0;

  function setOrigin(){
    const r=board.getBoundingClientRect();
    const origin=(innerWidth/2-r.left)+'px '+(innerHeight/2-r.top)+'px';
    for(const [node] of layers)node.style.transformOrigin=origin;
    originReady=true;
  }
  function draw(now){
    if(!originReady)setOrigin();
    const dt=lastTime ? Math.min(50,Math.max(0,now-lastTime)) : 8;
    lastTime=now;
    // 两级缓动。前一级使换向平顺，后一级带出惯性，按真实帧间隔计算。
    const fast=Math.exp(-dt/50), slow=Math.exp(-dt/330);
    const carry=50/(330-50)*(slow-fast);
    x=tx+(x-tx)*slow+(leadX-tx)*carry;
    y=ty+(y-ty)*slow+(leadY-ty)*carry;
    leadX=tx+(leadX-tx)*fast;
    leadY=ty+(leadY-ty)*fast;
    if(Math.hypot(x-tx,y-ty,leadX-tx,leadY-ty)<.003){
      x=leadX=tx;
      y=leadY=ty;
      frame=lastTime=0;
    }else{
      frame=requestAnimationFrame(draw);
    }
    for(const [node,depth] of layers){
      node.style.transform='translate3d('+x*depth+'px,'+y*depth+'px,0) scale('+(1+x*depth/400)+')';
    }
  }
  function stop(){
    cancelAnimationFrame(frame);
    frame=lastTime=x=y=leadX=leadY=tx=ty=0;
    originReady=false;
    for(const [node] of layers){
      node.style.removeProperty('transform');
      node.style.removeProperty('transform-origin');
    }
  }
  // 整个视口共用同一个坐标系。移出窗口也让百格自然停在最后的位置。
  document.addEventListener('pointermove', e=>{
    if(reduce.matches||narrow.matches||e.pointerType!=='mouse'||selected)return;
    if(body.classList.contains('playing') && performance.now()-startedAt<1440)return;
    const nextX=clamp(e.clientX-innerWidth/2), nextY=clamp(e.clientY-innerHeight/2);
    if(nextX===tx&&nextY===ty)return;
    tx=nextX;
    ty=nextY;
    if(!frame)frame=requestAnimationFrame(draw);
  },{passive:true});
  window.addEventListener('resize',stop);
  window.addEventListener('scroll',()=>{if(originReady)setOrigin()},{passive:true});
  reduce.addEventListener('change',stop);
  const picks = [...days.querySelectorAll('a')];
  const pick = one('.pick'), sheet = one('.sheets'), cover = one('.cover');
  let current = -1;
  function choose(n){
    n=(n+works.length)%works.length;
    if(n===current)return;
    current=n;
    const item=works[n];
    sheet.href=pick.href=item.url||'#'+pad(item.day);
    const deck=pick.closest('.deck');
    if(item.special) deck.dataset.newyear=item.part;
    else delete deck.dataset.newyear;
    pick.querySelector('small').textContent='DAY '+pad(item.day)+(item.special?' · '+item.special:'');
    pick.querySelector('strong').textContent=item.name;
    cover.innerHTML=image(item.day);
    if(!reduce.matches) {
      cover.animate([{opacity:.5,transform:'translate(-8%,-5%) rotate(-7deg)'},{opacity:1,transform:'rotate(3deg)'}],{duration:320,easing:fade});
      pick.animate([{opacity:.38,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:225});
    }
  }
  choose(works.length-1);
  picks.forEach((tile,n)=>{
    tile.addEventListener('pointerenter',e=>{if(!selected&&e.pointerType==='mouse')choose(n)});
    tile.addEventListener('focus',()=>{if(!selected)choose(n)});
    tile.removeAttribute('title');
  });
  one('.deck').addEventListener('pointerenter',()=>picks[current].classList.add('picked'));
  one('.deck').addEventListener('pointerleave',()=>picks.forEach(el=>el.classList.remove('picked')));
  one('.deck').addEventListener('click', e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    picks[current].classList.remove('picked');
    choose(current+(btn.matches(':first-child')?-1:1));
    if(btn.matches(':hover'))picks[current].classList.add('picked');
  });
  // 刀口和红色笔画共用端点，交点按线段插值，确保断面严丝合缝。
  const along=y=>[996-691*y/579,y];
  const a=[0,0], b=[197,0], c=[485,0], d=along(0);
  const e=[0,231], f=[123,190], g=[328,234], h=along(201);
  const i=[0,415], j=[191,332], k=along(375), l=along(579);
  const shapes=[
    [a,b,f,e],[e,f,i],[f,j,i],[i,j,l,[0,579]],
    [b,g,f],[f,g,j],[b,c,g],[g,k,j],[j,k,l],
    [c,d,h],[c,h,g],[g,h,k],
    [d,[1000,0],[1000,184],h],[h,[1000,184],[828,263]],
    [h,[828,263],k],[[828,263],[1000,184],[1000,360]],
    [k,[828,263],[1000,360],[656,425]],[k,[656,425],l],
    [l,[656,425],[1000,360],[1000,579]]
  ];
  const shards=one('.fragments');
  shapes.forEach((shape,n)=>{
    const cx=shape.reduce((sum,p)=>sum+p[0],0)/shape.length;
    const cy=shape.reduce((sum,p)=>sum+p[1],0)/shape.length;
    const dir=cx<along(cy)[0]?-1:1;
    const part=document.createElement('div');
    part.append(one('.word .mark').cloneNode(true));
    part.style.clipPath='polygon('+shape.map(([x,y])=>x/10+'% '+y/5.8+'%').join(',')+')';
    part.style.transformOrigin=cx/10+'% '+cy/5.8+'%';
    const vars={
      inX:((n%3-1)*6)+'%', inY:((n%2?1:-1)*(7+n%5*3))+'%',
      dx:dir*(12+n*7%21)+'%',dy:dir*(27+n*13%49)+'%',
      roll:dir*(n%2?1:-1)*(7+n*13%22)+'deg',
      when:Math.round(cx*.19+n%3*16)+'ms',
      burst:Math.round(907+Math.abs(cx-along(cy)[0])*.09)+'ms'
    };
    for(const [name,value] of Object.entries(vars))part.style.setProperty('--'+name,value);
    shards.append(part);
  });
  // 复用开场的碎片和时间线，回放时只在第三格的卡片内播放。
  const stage=one('.signature-stage');
  const viewer=one('#study-view');
  const studies=[...document.querySelectorAll('.studies button')];
  const [prev,next,close]=viewer.querySelectorAll('button');
  let study=0;
  function showStudy(n){
    study=(n+studies.length)%studies.length;
    const sample=studies[study].querySelector('img');
    const full=viewer.querySelector('img');
    full.alt=sample.alt;
    full.src=sample.src;
    viewer.querySelector('output').textContent=(study+1)+' / '+studies.length;
  }
  studies.forEach((button,n)=>button.addEventListener('click',()=>{
    showStudy(n);
    viewer.showModal();
  }));
  prev.addEventListener('click',()=>showStudy(study-1));
  next.addEventListener('click',()=>showStudy(study+1));
  close.addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')showStudy(study-1);
    if(e.key==='ArrowRight')showStudy(study+1);
  });
  function endPreview(){
    stage.classList.remove('playing');
    stage.querySelector('.opening')?.remove();
  }
  function stageMotion(){
    endPreview();
    stage.disabled=reduce.matches;
  }
  reduce.addEventListener('change',stageMotion);
  stageMotion();
  stage.addEventListener('click',()=>{
    if(reduce.matches)return;
    endPreview();
    const animation=one('body > .opening').cloneNode(true);
    animation.addEventListener('animationend',e=>{
      if(e.target===animation && e.animationName==='clearStage')endPreview();
    });
    stage.append(animation);
    stage.classList.add('playing');
  });
  window.addEventListener('hashchange',()=>{
    endPreview();
    if(viewer.open)viewer.close();
  });
  let timer, startedAt=0;
  function skip(){body.classList.remove('playing');clearTimeout(timer)}
  function start(){
    if(reduce.matches||selected)return;
    stop();skip();
    void body.offsetWidth;
    startedAt=performance.now();
    body.classList.add('playing');
    timer=setTimeout(skip,1920);
  }
  Array.from(days.children).forEach((item,i)=>item.style.setProperty('--at',(1.059+(i%10+9-Math.floor(i/10))*.016)+'s'));
  window.addEventListener('hashchange',()=>{
    stop();skip();
    picks.forEach(el=>el.classList.remove('picked'));
    if(selected)choose(works.indexOf(selected));

  });
  window.addEventListener('keydown',skip);
  window.addEventListener('pointerdown',skip);
  window.addEventListener('wheel',skip,{passive:true});
  one('.replay').addEventListener('click',()=>{
    window.scrollTo(0,0);start();
  });
  document.documentElement.classList.remove('boot');
  if(!location.hash||location.hash==='#home')start();
  if(selected)choose(works.indexOf(selected));
})();