const catalog = [
  {day:1, name:'终端博客', icon:'terminal.svg', panelId:'work'},
  {day:2, name:'一天一格', mini:true, panelId:'layout'},
  {day:3, name:'BREEKKK美学', icon:'k.svg', panelId:'signature'},
  {day:4, name:'从平面到立体', icon:'dial-cover.webp', panelId:'compass'},
  {day:5, name:'悬空的罗盘', icon:'five-icon.webp', panelId:'whiteform'},
  {day:6, name:'暮光环庭', icon:'dusk/cover.webp', panelId:'courtyard'},
  {day:7, name:'五只企鹅', icon:'penguins/cover.jpg', panelId:'penguins'},
  {day:8, name:'从笔记本到云端', icon:'rim/B-01-face.webp', panelId:'rim'},
  {day:9, name:'从零做游戏', icon:'newyear/sword.svg', panelId:'newyear', special:'元旦特别三日挑战', part:1}
];
const pad = n => String(n).padStart(3, '0');
// 封面使用相同的画幅，直接取自作品的视觉元素。
function image(day){
  const ink='#212120', red='#ff6149';
  let content='';
  if(day===9){
    content='<image href="newyear/road.jpg" width="300" height="200" preserveAspectRatio="xMidYMid slice"/>';
  }else if(day===8){
    content='<rect width="300" height="200" fill="#123c3e"/><image href="rim/B-01-face.webp" x="50" y="0" width="200" height="200"/><svg width="150" height="200" overflow="hidden"><rect width="150" height="200" fill="#204c4b"/><image href="rim/L-01-face.webp" x="50" y="0" width="200" height="200"/></svg><path d="M150 0V200" stroke="#ff6149" stroke-width="2"/>';
  }else if(day===7){
    content='<image href="penguins/cover.jpg" width="300" height="200" preserveAspectRatio="xMidYMid slice"/>';
  }else if(day===6){
    content='<image href="dusk/cover.webp" width="300" height="200" preserveAspectRatio="xMidYMid slice"/>';
  }else if(day===5){
    content='<image href="five-icon.webp" width="300" height="200" preserveAspectRatio="xMidYMid slice"/>';
  }else if(day===4){
    content='<image href="dial-cover.webp" width="300" height="200"/><svg width="135" height="200" overflow="hidden"><image href="dial-line.svg" width="300" height="200"/></svg><path d="M135 0V200" stroke="#fa503a" stroke-width="2.3"/>';
  }else if(day===3){
    content='<rect width="300" height="200" fill="#101010"/><image href="signature.svg" x="28" y="28" width="244" height="144"/>';
  }else if(day===2){
    content='<rect width="300" height="200" fill="#f3f1ec"/><g transform="matrix(.72 .37 -.72 .37 150 26)">';
    for(let i=0;i<100;i++){
      const a=(i%10)*20.5, b=Math.floor(i/10)*20.5;
      const col=i<2?ink:red;
      content+='<path fill="'+col+'" d="M'+a+' '+b+'h16v16h-16Z"/>';
    }
    content+='</g>';
  }else{
    content='<rect width="300" height="200" fill="#242424"/><path d="M0 28H300" stroke="#666"/><path d="M19 14h8m8 0h8m8 0h8" stroke="#eee" stroke-width="7"/><path d="m85 75 41 37-41 37" fill="none" stroke="#fff" stroke-width="16"/><path d="M144 149h66" stroke="'+red+'" stroke-width="15"/>';
  }
  return '<svg viewBox="0 0 300 200" aria-hidden="true" preserveAspectRatio="xMidYMid slice">'+content+'</svg>';
}