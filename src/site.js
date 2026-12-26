(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-aspect-ratio: 1/1)');
  const font = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
  const header=$('header'), menu=$('.menu');
  const sections=all('main section');
  const routes=sections.map(s=>s.id);
  const links=all('nav a');
  const studies=[
    ['生成式设计','移动光标，让花瓣随你舒展','轻触花瓣，让光丝舒展'],
    ['智能交互','轻点画面，唤起涟漪'],
    ['AI 辅助开发','左右拖动，拆解立方体']
  ];
  let artwork=0;
  const hashPage=()=>Math.max(0,routes.indexOf(location.hash.slice(1)));
  let current=hashPage();
  let engine,play,heldUntil=0,first=true;
  let lastWheel=0, wheelSum=0, absorbed=false;
  let finger=null;

  function setMenu(open){
    header.classList.toggle('expanded',open);
    menu.setAttribute('aria-expanded',String(open));
    $('main').inert=open;
  }

  function show(page, push=true) {
    const next=minPage(page);
    setMenu(false);
    if(!first && next===current) {
      engine?.accent();
      return;
    }
    if (document.activeElement?.closest('main')) document.activeElement.blur();
    current=next;
    if(push && location.hash!=='#'+routes[current])history.pushState(null,'','#'+routes[current]);
    document.title=(current===0?'':links[current].textContent+' · ')+'AI 辅助项目组 · 湖南工业大学双创实验室';
    document.body.dataset.at=current;
    document.body.style.setProperty('--reveal',first?'.05s':'.81s');
    links.forEach((link,i)=>{
      if(i===current)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    sections.forEach((section,i)=>{
      section.inert=i!==current;
      section.classList.toggle('active',i===current);
    });
    if (!first && !motion.matches) heldUntil=performance.now()+1040;
    engine?.go(current);
    play?.(current===2);
    if(current===1)labelArtwork();
    first=false;
  }

  function step(dir){
    if(header.classList.contains('expanded'))return;
    const n=current+dir;
    if(n>=0&&n<routes.length)show(n);
  }
  menu.addEventListener('click',()=>setMenu(!header.classList.contains('expanded')));
  all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    show(routes.indexOf(a.hash.slice(1)));
  }));
  addEventListener('hashchange',()=>show(hashPage(),false));
  addEventListener('resize',()=>{if (!menu.offsetWidth) setMenu(false);});
  addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      if(header.classList.contains('expanded')){setMenu(false);menu.focus();}
      else if(event.target.matches('input'))event.target.blur();
      return;
    }
    if(event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input')||header.classList.contains('expanded'))return;
    const key=event.key;
    if(current===1&&(key==='ArrowLeft'||key==='ArrowRight')){
      event.preventDefault();
      if(!event.repeat)cycle(key==='ArrowRight'?1:-1);
      return;
    }
    let target=null;
    if(['ArrowRight','ArrowDown','PageDown'].includes(key))target=current+1;
    if(['ArrowLeft','ArrowUp','PageUp'].includes(key))target=current-1;
    if(key==='Home')target=0;
    if(key==='End')target=routes.length-1;
    if(key===' '&&!event.target.closest('button,a'))target=(current+1)%routes.length;
    if (target!==null) {
      event.preventDefault();
      if(!event.repeat)show(target);
    }
  });
  motion.addEventListener('change',()=>{
    if(motion.matches){
      heldUntil=0;
      for(const animation of document.getAnimations())animation.cancel();
    }
  });
  function minPage(index){return Math.max(0,Math.min(index,routes.length-1));}
  addEventListener('wheel',event=>{
    if(event.ctrlKey||event.target.closest('input')||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
    const now=performance.now();
    const d=event.deltaY*(event.deltaMode===1?18:event.deltaMode===2?500:1);
    if(now-lastWheel>155||wheelSum*d<0){
      wheelSum=0;
      absorbed=false;
    }
    lastWheel=now;
    if(now<heldUntil||absorbed)return;
    wheelSum+=d;
    if(Math.abs(wheelSum)>=34){absorbed=true;step(Math.sign(wheelSum));}
  },{passive:true});
  // Some mobile browsers discard the first synthesized click just after a fast swipe.
  // Only consume a single, stationary fingertip release on an actual control.
  for(const control of all('button:enabled, a[href^="#"]')){
    let down;
    control.addEventListener('touchstart',e=>{
      down=e.touches.length===1?e.touches[0]:null;
    },{passive:true});
    control.addEventListener('touchcancel',()=>{down=null;},{passive:true});
    control.addEventListener('touchend',e=>{
      const p=down,q=e.changedTouches[0];
      down=null;
      if(!p||e.touches.length||!e.cancelable||e.defaultPrevented||p.identifier!==q.identifier)return;
      if(Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY)>12)return;
      e.preventDefault();
      control.click();
    },{passive:false});
  }
  addEventListener('touchstart',event=>{
    finger=null;
    if(header.classList.contains('expanded')||event.touches.length!==1||event.target.closest('input,button,a'))return;
    const {clientX:x,clientY:y}=event.touches[0];
    if(current===2&&y>innerHeight*.25&&y<innerHeight*.54)return;
    finger={x,y};
  },{passive:true});
  addEventListener('touchmove',e=>{if(e.touches.length!==1)finger=null;},{passive:true});
  addEventListener('touchcancel',()=>{finger=null;});
  addEventListener('touchend',e=>{
    if(!finger)return;
    const dx=finger.x-e.changedTouches[0].clientX,dy=finger.y-e.changedTouches[0].clientY;
    const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
    if(Math.abs(delta)>43) {
      if(current===1&&Math.abs(dx)>Math.abs(dy)){
        if(artwork!==2||finger.y>innerHeight*.71||finger.y<innerHeight*.12)cycle(Math.sign(dx));
      } else step(Math.sign(delta));
    }
    finger=null;
  },{passive:true});
  document.addEventListener('click',e=>{
    if(!e.target.closest('button,a,input,form,nav')&&current!==2&&current!==1)engine?.accent();
  });

  function labelArtwork(){
    const [title,hint,touch]=studies[artwork];
    const note=touch&&matchMedia('(pointer:coarse)').matches?touch:hint;
    $('#fieldwork').setAttribute('aria-label',title+'。'+note);
    $('.caption h2').textContent=title;
    $('.caption p').textContent=note;
    document.body.dataset.piece=artwork;
  }
  function cycle(offset){
    artwork=(artwork+3+offset)%3;
    labelArtwork();
    engine?.select(artwork);
    if(!motion.matches){
      $('.caption').animate([
        {opacity:0,translate:(offset*18)+'px 0'},
        {opacity:1,translate:'0 0'}
      ],{duration:650,easing:'cubic-bezier(.32,.69,.12,1)'});
    }
  }
  $('#former').addEventListener('click',()=>cycle(-1));
  $('#latter').addEventListener('click',()=>cycle(1));

  show(current,false);
  async function start(){
    const origin=current;
    const face=document.fonts.load('italic 400 100px Bodoni');
    engine=await flightController(origin,motion);
    if(origin!==current || artwork)engine.go(current,artwork);
    await face;
    play=createPlayground({$,mobile,motion,font,trace:engine.trace});
    play(current===2);
    requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.add('primed')));
  }
  start();
})();
