const works = catalog.map(item => ({...item, panel:document.getElementById(item.panelId)}));
const fromIndex = new URLSearchParams(location.search).get('from')==='archive';
const days = document.querySelector('#days');
const board = document.querySelector('.board');
const intro = document.querySelector('.intro');
const back = document.querySelector('.back');
const byDay = new Map(works.map(w => [w.day, w]));
// 按设备像素绘制等大的十行十列，避免缩放时出现粗细不一的线条。
function tinyGrid(face) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  face.append(canvas);
  function draw() {
    const ratio = window.devicePixelRatio || 1;
    const available = Math.round(face.clientWidth * ratio);
    if (!available) return;
    const pitch = Math.max(2, Math.floor((available + 3) / 10));
    const side = Math.max(1, Math.round(pitch * .61));
    const size = pitch * 9 + side;
    canvas.width = canvas.height = size;
    canvas.style.width = canvas.style.height = size / ratio + 'px';
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#282726';
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) ctx.fillRect(x*pitch,y*pitch,side,side);
    }
  }
  new ResizeObserver(draw).observe(face);
  window.addEventListener('resize',draw);
}

for (let i = 0; i < 100; i++) {
  const item = byDay.get(i + 1);
  const tile = document.createElement(item ? 'a' : 'span');
  tile.className = 'tile';
  const face = document.createElement('span');
  face.className = 'face';
  if (item) {
    tile.href = item.url || '#' + pad(item.day);
    if (item.panel) tile.setAttribute('aria-controls',item.panel.id);
    if (item.special) tile.dataset.newyear = item.part;
    const label = pad(item.day) + ' ' + item.name + (item.special ? ' · '+item.special+' 第'+item.part+'天' : '');
    tile.setAttribute('aria-label',label);
    tile.title = label;
    if (item.mini) {
      tile.classList.add('mini');
      tinyGrid(face);
    } else {
      const mask = location.protocol === 'file:' && item.day === 1 ? 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MiA1MiIgZmlsbD0ibm9uZSI+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9Im1ldGFsIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+CiAgICAgIDxzdG9wIHN0b3AtY29sb3I9IiM2NTY1NjYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyOTI5MmIiLz4KICAgIDwvbGluZWFyR3JhZGllbnQ+CiAgPC9kZWZzPgogIDxyZWN0IHk9IjUiIHdpZHRoPSI1MiIgaGVpZ2h0PSI0MiIgcng9IjQiIGZpbGw9InVybCgjbWV0YWwpIi8+CiAgPHBhdGggZD0iTTQgNWg0NGE0IDQgMCAwIDEgNCA0djNIMFY5YTQgNCAwIDAgMSA0LTRaIiBmaWxsPSIjNzQ3NDc1Ii8+CiAgPHBhdGggZD0iTTQgNWgxM3Y3SDBWOWE0IDQgMCAwIDEgNC00WiIgZmlsbD0iI2UyZTJlMiIvPgogIDxwYXRoIGQ9Ik0xNyA1aDE3djdIMTd6IiBmaWxsPSIjYjBiMGIxIi8+CiAgPHBhdGggZD0ibTEwIDIxIDkgOS05IDlNMjcgMzloMTMiIHN0cm9rZT0iIzE2MTYxNyIgb3BhY2l0eT0iLjQiIHN0cm9rZS13aWR0aD0iNS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8cGF0aCBkPSJtMTAgMTkgOSA5LTkgOU0yNyAzN2gxMyIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjUuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+Cjwvc3ZnPg0K' : item.icon;
      tile.style.setProperty('--icon','url(' + mask + ')');
      const icon = new Image();
      icon.alt = '';
      icon.draggable = false;
      icon.src = item.icon;
      face.append(icon);
      if(item.day===4){
        const line=new Image();
        line.alt='';line.src='dial-icon.svg';
        face.append(line);
      }
    }
  } else {
    tile.setAttribute('aria-hidden','true');
  }
  tile.append(face);
  days.append(tile);
}

// 每帧只用最新的指针位置。先读坐标，再更新高光，避免读写交替触发布局。
let active, hoverFrame = 0, pointer, candidate;
function reset() {
  if (hoverFrame) cancelAnimationFrame(hoverFrame);
  hoverFrame = 0;
  pointer = candidate = null;
  if (active) active.classList.remove('lit');
  active = null;
}
function paintHover() {
  hoverFrame = 0;
  const {tile,clientX,clientY} = pointer;
  // 掠过一格就离开时，不让沿途的每一格都弹起。
  if (!selected && tile !== active && candidate !== tile) {
    active?.classList.remove('lit');
    active = null;
    candidate = tile;
    hoverFrame = requestAnimationFrame(paintHover);
    return;
  }
  candidate = null;
  pointer = null;
  const r = tile.getBoundingClientRect();
  if (!r.width || !r.height) return reset();
  const clamp = n => Math.max(-.5,Math.min(.5,n));
  const x = clamp((clientX-r.left)/r.width-.5);
  const y = clamp((clientY-r.top)/r.height-.5);
  if (tile !== active) {
    active?.classList.remove('lit');
    active = tile;
    tile.classList.add('lit');
  }
  const strength = selected ? 14 : 8;
  tile.style.setProperty('--x', (50+100*x).toFixed(1)+'%');
  tile.style.setProperty('--y', (50+100*y).toFixed(1)+'%');
  tile.style.setProperty('--rx', (-strength*y).toFixed(2)+'deg');
  tile.style.setProperty('--ry', (strength*x).toFixed(2)+'deg');
}
function reflect(e) {
  const tile = e.target.closest('.tile');
  if (!tile || e.pointerType === 'touch') return reset();
  pointer = {tile,clientX:e.clientX,clientY:e.clientY};
  if (!hoverFrame) hoverFrame = requestAnimationFrame(paintHover);
}
days.addEventListener('pointermove', reflect);
days.addEventListener('pointerleave', reset);
days.addEventListener('pointercancel', reset);
window.addEventListener('blur',reset);

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const matrix = document.querySelector('.matrix');
const toggle = document.querySelector('.toggle');
for (let i = 0; i < 100; i++) {
  const dot = document.createElement('span');
  dot.style.setProperty('--dx',(4.5 - i%10) * 23 + '%');
  dot.style.setProperty('--dy',(4.5 - Math.floor(i/10)) * 23 + '%');
  matrix.append(dot);
}
function fold(merged) {
  matrix.classList.toggle('merged',merged);
  toggle.textContent = merged ? '拆成百格' : '合成一格';
  matrix.setAttribute('aria-label',toggle.textContent);
}
for (const control of [matrix,toggle]) {
  control.addEventListener('click',() => fold(!matrix.classList.contains('merged')));
}
window.addEventListener('keydown',e => {
  if (e.key === 'Escape' && !e.isComposing && (selected?.day === 2 || ([5,6,7,8,9].includes(selected?.day) && !document.querySelector('dialog[open]')) || (selected?.day === 4 && !document.querySelector("#compass dialog").open) || (selected?.day === 3 && !document.querySelector('#study-view').open))) back.click();
});
let selected;
const narrow = matchMedia('(max-width:760px),(min-width:761px) and (max-width:1000px) and (max-aspect-ratio:9/10)');
const glide = 'cubic-bezier(.32,0,.14,1)';
const fade = 'cubic-bezier(.22,.75,.2,1)';
let animations = [];
let leaving;

function play(node, frames, duration, delay = 0, easing = fade) {
  const animation = node.animate(frames,{duration,delay,easing,fill:'backwards'});
  animations.push(animation);
  return animation;
}

function finishExit() {
  if (!leaving) return;
  leaving.hidden = leaving !== board && leaving !== intro;
  leaving.inert = false;
  leaving.classList.remove('leaving');
  leaving.removeAttribute('style');
  leaving = null;
}

function exit(node, mobileBoard = false, opacity = 1) {
  const box = node.getBoundingClientRect();
  leaving = node;
  node.inert = true;
  node.classList.add('leaving');
  Object.assign(node.style, {
    left:box.left+'px',top:box.top+'px',width:box.width+'px',display:'block'
  });
  const end = mobileBoard ? 'translateX(-18%) scale(.83)' :
    node === intro ? 'translateX(-24px)' : 'translateX(min(4vw,30px))';
  const animation = play(node, [{opacity},{opacity:0,transform:end}],mobileBoard ? 300 : 190);
  animation.onfinish = () => { if (leaving === node) finishExit(); };
}

// 同一块百格在首页和详情之间平移缩放。
function moveBoard(before, opening) {
  const end = getComputedStyle(days).transform;
  days.style.transform = 'none';
  const after = days.getBoundingClientRect();
  days.style.removeProperty('transform');
  const start = 'translate('+(before.left-after.left+(before.width-after.width)/2)+'px,'+
    (before.top-after.top+(before.height-after.height)/2)+'px) scale('+before.width/after.width+')';
  play(days,[{transform:start,transformOrigin:'center'},{transform:end,transformOrigin:'center'}],620,opening ? 0 : 65,glide);
}

function render(animate = true) {
  const next = works.find(w => location.hash === '#' + pad(w.day));
  if (next?.url) { location.replace(next.url + (fromIndex ? '?from=archive' : '')); return; }
  if (animate && next === selected) {
    if(!next && location.hash==='#home')window.scrollTo(0,0);
    return;
  }
  const old = selected;
  const open = Boolean(next);
  const changing = Boolean(old) !== open;
  const motion = animate && !reduce.matches && window.scrollY < 48;
  const mobile = narrow.matches;
  const before = days.getBoundingClientRect();
  days.style.removeProperty('transform');
  const oldOpacity = old ? getComputedStyle(old.panel).opacity : 0;
  for (const animation of animations) animation.cancel();
  animations = [];
  finishExit();
  reset();
  if (demo.classList.contains('expanded')) collapseDemo();
  if (old) {
    if (motion && !open) exit(old.panel,false,oldOpacity);
    else old.panel.hidden = true;
  }
  if (motion && changing && open) exit(mobile ? board : intro,mobile);
  selected = next;
  document.body.classList.toggle('reading',open);
  const toIndex = open && fromIndex;
  back.href = toIndex ? 'archive.html#day-'+pad(next.day) : '#home';
  back.lastChild.textContent = toIndex ? '作品索引' : 'AI 百日计划';
  back.setAttribute('aria-label', toIndex ? '返回作品索引' : '返回百格首页');
  for (const w of works) {
    days.children[w.day-1].setAttribute('aria-expanded',String(w === next));
  }
  document.title = open ? next.name + ' · AI 百日计划' : 'AI 百日计划';
  if (next?.day === 1) {
    showWork();
  } else if (next) {
    next.panel.hidden = false;
    if(next.day === 2)fold(false);
  } else {
    if (old) {
      days.children[old.day-1].focus({preventScroll:true});
    }
  }
  window.scrollTo(0,0);
  if (!motion) return;
  if (changing && !mobile) moveBoard(before,open);
  if (open) {
    const start = changing ? 'translateX(min(4vw,42px))' : 'translateY(10px)';
    play(next.panel, [{opacity:0,transform:start},{opacity:1,transform:'none'}],
      changing ? 360 : 210, changing ? (mobile ? 165 : 375) : 0);
  } else if (mobile) {
    play(board,[{opacity:0,transform:'translateX(-18%) scale(.83)'},{opacity:1,transform:'none'}],360,90);
  } else {
    play(intro,[{opacity:0,transform:'translateX(-24px)'},{opacity:1,transform:'none'}],290,390);
  }
}
window.addEventListener('hashchange', () => render());
render(false);