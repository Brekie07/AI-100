(()=>{
 const page=document.querySelector('#courtyard')
 const tour=document.querySelector('#courtyard-tour')
 const status=tour.querySelector('[role=status]')
 const close=tour.querySelector('button')
 let frame,timeout
 function clear(){
   clearTimeout(timeout)
   frame?.remove()
   frame=null
   tour.classList.remove('ready','walking')
 }
 function fail(){
   clear()
   status.innerHTML='环庭未能载入。<a href="dusk/movie.mp4" target="_blank" rel="noopener">观看成片 ↗</a>'
 }
 function open(mode){
   if(tour.open||page.hidden)return
   clear()
   status.textContent='正在载入环庭…'
   tour.showModal()
   frame=document.createElement('iframe')
   frame.title='暮光环庭 · 重建与自由漫游'
   frame.src='walk.html?'+mode+'#detail'
   tour.append(frame)
   timeout=setTimeout(fail,45000)
 }
 page.querySelector('.five-run').onclick=()=>open('assemble')
 page.querySelector('.tour-links button').onclick=()=>open('free')
 close.onclick=()=>tour.close()
 tour.onclose=()=>{if(!tour.open)clear()}
 window.addEventListener('hashchange',()=>tour.close())
 window.addEventListener('temple-leave',()=>{if(tour.open)tour.close()})
 window.addEventListener('temple-fail',e=>{if(frame&&frame.contentWindow===e.detail)fail()})
 window.addEventListener('temple-replay',()=>tour.classList.remove('walking'))
 window.addEventListener('temple-frame',e=>{
   if(!frame||frame.contentWindow!==e.detail.source)return
   clearTimeout(timeout)
   tour.classList.add('ready')
   if(e.detail.u===1){
     tour.classList.add('walking')
     frame.contentDocument.querySelector('canvas').focus({preventScroll:true})
   }
 })
})()
