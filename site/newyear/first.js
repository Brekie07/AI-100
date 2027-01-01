(() => {
  const page = document.getElementById('newyear');
  const video = page.querySelector('video');
  const zoom = page.querySelector('.ny-zoom');
  const full = zoom.querySelector('img');
  for (const button of page.querySelectorAll('.ny-shots button')) {
    button.addEventListener('click', () => {
      video.pause();
      const source = button.querySelector('img');
      full.src = source.src;
      full.alt = source.alt;
      zoom.querySelector('span').textContent = button.nextElementSibling.textContent;
      zoom.showModal();
    });
  }
  zoom.querySelector('button').addEventListener('click', () => zoom.close());
  zoom.addEventListener('click', event => {
    if (event.target === zoom) zoom.close();
  });
  function sync() {
    if (page.hidden) {
      video.pause();
      if (zoom.open) zoom.close();
    } else if (!video.hasAttribute('src')) {
      video.poster = 'newyear/' + video.dataset.still;
      video.src = 'newyear/' + video.dataset.clip;
    }
  }
  window.addEventListener('hashchange', sync);
  sync();
})();
