(()=>{
 for(const page of document.querySelectorAll('#whiteform, #courtyard')){
 const court=page.id==='courtyard'
 const stage=page.querySelector('.five-stage'),preview=stage.querySelector('img')
 const run=page.querySelector('.five-run')
 const items=[...page.querySelectorAll('.five-strip button')]
 const caption=page.querySelector('figcaption')
 const viewer=document.querySelector('#study-view').cloneNode(true)
 viewer.id=court?'six-view':'five-view'
 viewer.setAttribute('aria-label',court?'环庭建模过程图':'罗盘白模过程图')
 document.body.append(viewer)
 const full=viewer.querySelector('img'),[prev,next,close]=viewer.querySelectorAll('button')
 const playLabel=stage.getAttribute('aria-label')
 let current=4
 function select(i){
   current=(i+items.length)%items.length
   const item=items[current],src=item.querySelector('img').getAttribute('src')
   items.forEach((el,j)=>el.setAttribute('aria-pressed',j===current))
   preview.src=src
   preview.alt=item.dataset.alt
   stage.style.setProperty('--photo','url("'+src+'")')
   stage.classList.toggle('closeup',!court&&current===2)
   caption.textContent=item.dataset.copy
   stage.setAttribute('aria-label',current===4?playLabel:'放大'+item.textContent.trim())
   if(viewer.open)large()
 }
 function large(){
   full.src=preview.src
   full.alt=preview.alt
   viewer.querySelector('output').textContent=items[current].textContent.trim()+'　'+(current+1)+' / '+items.length
 }
 items.forEach((el,i)=>{
   el.onclick=()=>select(i)
   el.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight'].includes(e.key))return
     e.preventDefault();select(i+(e.key==='ArrowLeft'?-1:1));items[current].focus()
   }
 })
 stage.onclick=()=>{
   if(current===4){run.click();return}
   large();viewer.showModal()
 }
 prev.onclick=()=>select(current-1)
 next.onclick=()=>select(current+1)
 close.onclick=()=>viewer.close()
 viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
 viewer.onkeydown=e=>{
   if(e.key==='ArrowLeft')prev.click()
   if(e.key==='ArrowRight')next.click()
 }
 window.addEventListener('hashchange',()=>{
   if(viewer.open)viewer.close()
   if(location.hash===(court?'#006':'#005'))select(4)
 })
}
})()
