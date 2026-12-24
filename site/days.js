const works = [
  {day: 1, name: '终端博客', icon: 'terminal.svg', panel: document.querySelector('#work')},
  {day: 2, name: '一天一格', mini: true, panel: document.querySelector('#layout')}
];
const days = document.querySelector('#days');
const board = document.querySelector('.board');
const intro = document.querySelector('.intro');
const back = document.querySelector('.back');
const pad = n => String(n).padStart(3, '0');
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
    ctx.fillStyle = '#535357';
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
    tile.href = '#' + pad(item.day);
    tile.setAttribute('aria-controls',item.panel.id);
    const label = pad(item.day) + ' ' + item.name;
    tile.setAttribute('aria-label',label);
    tile.title = label;
    if (item.mini) {
      tile.classList.add('mini');
      tinyGrid(face);
    } else {
      tile.style.setProperty('--icon','url(' + item.icon + ')');
      const icon = new Image();
      icon.alt = '';
      icon.draggable = false;
      icon.src = item.icon;
      face.append(icon);
    }
  } else {
    tile.setAttribute('aria-hidden','true');
  }
  tile.append(face);
  days.append(tile);
}

// 在不移动的外层测量坐标，只旋转里面的图案，避免鼠标停在边缘时反复触发。
let active;
function reset() {
  if (active) active.classList.remove('lit');
  active = null;
}
function reflect(e) {
  const tile = e.target.closest('.tile');
  if (!tile || e.pointerType === 'touch') return reset();
  if (tile !== active) {
    reset();
    active = tile;
    tile.classList.add('lit');
  }
  const r = tile.getBoundingClientRect();
  let x = (e.clientX - r.left) / r.width - .5;
  let y = (e.clientY - r.top) / r.height - .5;
  const clamp = n => Math.max(-.5,Math.min(.5,n));
  x = clamp(x); y = clamp(y);
  tile.style.setProperty('--x', (50 + 100*x) + '%');
  tile.style.setProperty('--y', (50 + 100*y) + '%');
  tile.style.setProperty('--rx', (-14*y) + 'deg');
  tile.style.setProperty('--ry', (14*x) + 'deg');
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
  if (e.key === 'Escape' && !e.isComposing && selected?.day === 2) back.click();
});
let selected;
const narrow = matchMedia('(max-width:760px)');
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
  const after = days.getBoundingClientRect();
  const start = 'translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+before.width/after.width+')';
  play(days,[{transform:start},{transform:'none'}],620,opening ? 0 : 65,glide);
}

function render(animate = true) {
  const next = works.find(w => location.hash === '#' + pad(w.day));
  if (animate && next === selected) return;
  const old = selected;
  const open = Boolean(next);
  const changing = Boolean(old) !== open;
  const motion = animate && !reduce.matches;
  const mobile = narrow.matches;
  const before = days.getBoundingClientRect();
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
  back.setAttribute('aria-label',open ? '返回百格首页' : 'AI 百日计划首页');
  for (const w of works) {
    days.children[w.day-1].setAttribute('aria-expanded',String(w === next));
  }
  document.title = open ? next.name + ' · AI 百日计划' : 'AI 百日计划';
  if (next?.day === 1) {
    showWork();
  } else if (next?.day === 2) {
    next.panel.hidden = false;
    fold(false);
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
