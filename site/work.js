// 详情和独立页共用本地终端，收起后保留输入和历史。
const workPanel = document.querySelector('#work');
const standalone = document.body.classList.contains('standalone');
const icon = 'terminal.svg';
workPanel.innerHTML = `
    <section class="demo" aria-label="试用第一天的终端博客">
      <header>
        <span class="caption"><img src="${icon}" alt="">终端博客</span>
        <button type="button" aria-pressed="false" id="expand">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path class="out" d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>
            <path class="in" d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>
          </svg>
          <span>全屏试用</span>
        </button>
      </header>
      <div id="terminal" aria-label="可交互的终端博客">
        <noscript>请启用 JavaScript 试用终端。</noscript>
      </div>
      <div id="output" role="status"></div>
    </section>
    <article id="story" tabindex="-1">
      <h2>终端博客</h2>
      <div class="story">
        <p>首页原本只打算写两行字，后来干脆照着 PowerShell 做了个终端。敲 <code>ls</code> 看目录，敲 <code>001</code> 读第一篇。</p>
      </div>
    </article>`;

const demo = document.querySelector('.demo');
const expand = document.querySelector('#expand');
let mounted = false;
function showWork() {
  workPanel.hidden = false;
  if (!mounted) {
    mountBlog();
    mounted = true;
  }
  if (standalone && location.hash === '#story') {
    document.querySelector('#story').focus();
  } else if (matchMedia('(pointer:fine)').matches) {
    document.querySelector('#terminal textarea').focus({preventScroll:true});
  }
}

function setExpanded(on) {
  demo.classList.toggle('expanded', on);
  expand.setAttribute('aria-pressed', String(on));
  expand.querySelector('span').textContent = on ? '退出全屏' : '全屏试用';
  if (on) document.querySelector('#terminal textarea').focus({preventScroll:true});
}
async function collapseDemo() {
  if (document.fullscreenElement === demo) await document.exitFullscreen();
  setExpanded(false);
}
expand.addEventListener('click', async () => {
  if (demo.classList.contains('expanded')) return collapseDemo();
  setExpanded(true);
  if (demo.requestFullscreen && document.fullscreenEnabled) {
    try { await demo.requestFullscreen(); } catch { /* 保留视口全屏 */ }
  }
});
document.addEventListener('fullscreenchange', () => setExpanded(document.fullscreenElement === demo));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.isComposing || workPanel.hidden || document.fullscreenElement) return;
  if (demo.classList.contains('expanded')) setExpanded(false);
  else document.querySelector('.back').click();
}, true);
if (standalone) showWork();

