// 首页只在指向作品时显示作品名，离开后恢复站名。
(() => {
  const headline = document.querySelector('.masthead h1');
  const original = headline.textContent;
  const links = [...days.querySelectorAll('a')];
  let pointed = null;
  let keyboard = null;
  let motion;

  function updateHeading() {
    if (document.body.classList.contains('reading')) return;
    const name = (pointed || keyboard)?.dataset.name || original;
    if (headline.textContent === name) return;
    headline.textContent = name;
    headline.classList.toggle('previewing',name !== original);
    motion?.cancel();
    if (!reduce.matches) motion = headline.animate(
      [{opacity:.3, transform:'translateY(7px)'},{opacity:1,transform:'none'}],
      {duration:180, easing:'ease-out'}
    );
  }

  for (const tile of links) {
    tile.dataset.name = byDay.get(Number(tile.hash.slice(1))).name;
    tile.removeAttribute('title');
    tile.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      pointed = tile;
      updateHeading();
    });
    tile.addEventListener('pointerleave', () => {
      pointed = null;
      updateHeading();
    });
    tile.addEventListener('focus', () => {
      if (!tile.matches(':focus-visible')) return;
      keyboard = tile;
      updateHeading();
    });
    tile.addEventListener('blur', () => {
      keyboard = null;
      updateHeading();
    });
  }
  window.addEventListener('hashchange', () => {
    if (!document.body.classList.contains('reading')) {
      pointed = keyboard = null;
      headline.textContent = original;
      headline.classList.remove('previewing');
    }
  });
})();
