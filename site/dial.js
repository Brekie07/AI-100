(() => {
  const root = document.querySelector('#compass');
  const view = root.querySelector('dialog');
  const stage = view.querySelector('.zoom-stage');
  const [prev, next, close] = view.querySelectorAll('.zoom-nav button');
  const main = root.querySelector('.comparison');
  const steps = [...root.querySelectorAll('.process button')];
  let split = 43, active = 0;

  function update(node, value) {
    split = Number(value);
    const slider = node.querySelector('input');
    slider.value = split;
    slider.setAttribute('aria-valuetext','二维图 '+split+'%，三维渲染 '+(100-split)+'%');
    node.style.setProperty('--split', split+'%');
    node.style.setProperty('--left',split<7?'#fff':'#292928');
    node.style.setProperty('--right',split>93?'#292928':'#fff');
  }
  function bind(node) {
    update(node,split);
    const slider = node.querySelector('input');
    slider.addEventListener('input', () => update(node,slider.value));
    node.querySelector('.flat').onclick = () => update(node,split===100?43:100);
    node.querySelector('.solid').onclick = () => update(node,split===0?43:0);
  }
  function show(index) {
    active = (index+steps.length+1)%(steps.length+1);
    let title = '从平面到立体';
    stage.replaceChildren();
    if (active===0) {
      const expanded = main.cloneNode(true);
      expanded.querySelector('.large').remove();
      bind(expanded);
      stage.append(expanded);
    } else {
      const source = steps[active-1];
      title = source.nextElementSibling.lastChild.textContent;
      for(const image of source.querySelectorAll('img')){
        const copy = image.cloneNode(true);
        copy.loading='eager';
        stage.append(copy);
      }
    }
    view.querySelector('output').textContent = title;
    if(!view.open)view.showModal();
  }
  bind(main);
  main.querySelector('.large').onclick=()=>show(0);
  steps.forEach((button,i)=>button.onclick=()=>show(i+1));
  prev.onclick=()=>show(active-1);
  next.onclick=()=>show(active+1);
  close.onclick=()=>view.close();
  view.addEventListener('close',()=>{update(main,split);stage.replaceChildren()});
  view.addEventListener('click',event=>{if(event.target===view)view.close()});
  view.addEventListener('keydown',event=>{
    if(event.target.matches('input'))return;
    if(event.key==='ArrowLeft')show(active-1);
    if(event.key==='ArrowRight')show(active+1);
  });
  window.addEventListener('hashchange',()=>{if(view.open)view.close()});
})();