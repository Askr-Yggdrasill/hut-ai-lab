(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-aspect-ratio: 1/1)');
  const font = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
  const header=$('header'), menu=$('.menu');
  const sections=all('main section');
  const routes=sections.map(s=>s.id);
  const labels=['首页','方向','实验','关于','加入我们'];
  const links=all('nav a');
  const studies=[
    ['生成式设计','移动光标，让花瓣随你舒展','轻触花瓣，让光丝舒展'],
    ['智能交互','轻点画面，唤起涟漪'],
    ['AI 辅助开发','左右拖动，拆解立方体']
  ];
  let artwork=0;
  const interest=$('#interest'), nickname=$('#name');
  const hashPage=()=>Math.max(0,routes.indexOf(location.hash.slice(1)));
  let current=hashPage(), previous=current===4?3:current;
  let engine,play,noticeTimer,heldUntil=0,first=true;
  let lastWheel=0, wheelSum=0, absorbed=false;
  let finger=null;

  function announce(text){
    clearTimeout(noticeTimer);
    $('#notice').textContent=text;
    $('#notice').classList.add('show');
    noticeTimer=setTimeout(()=>$('#notice').classList.remove('show'),2100);
  }
  function exportImage(canvas,file) {
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>{
        if(!blob) return reject(new Error('Image unavailable'));
        const a=document.createElement('a');
        a.download=file+'.png';
        a.href=URL.createObjectURL(blob);
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        resolve();
      });
    });
  }

  function compose(w,h) {
    const shot=document.createElement('canvas');
    shot.width=w;
    shot.height=h;
    const pen=shot.getContext('2d');
    pen.fillStyle='#030d25';
    pen.fillRect(0,0,w,h);
    pen.globalAlpha=.6;
    pen.drawImage($('#night'),-.1*w,0,1.2*w,1.2*h);
    pen.globalAlpha=1;
    const sky=engine.snapshot();
    for (const layer of [$('#silk'),sky,$('#wake')]) pen.drawImage(layer,0,0,w,h);
    return shot;
  }

  function setMenu(open){
    header.classList.toggle('expanded',open);
    menu.setAttribute('aria-expanded',String(open));
    $('main').inert=open;
    $('footer').inert=open;
  }

  function show(page, push=true) {
    const next=Math.max(0,Math.min(page,4));
    setMenu(false);
    if(!first && next===current) {
      engine?.accent();
      return;
    }
    clearTimeout(noticeTimer);
    $('#notice').classList.remove('show');
    if (document.activeElement?.closest('main')) document.activeElement.blur();
    if(current!==4)previous=current;
    current=next;
    if(push && location.hash!=='#'+routes[current])history.pushState(null,'','#'+routes[current]);
    document.title=(current===0?'':labels[current]+' · ')+'AI 辅助项目组 · 湖南工业大学双创实验室';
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
    $('#more span').textContent=current===3?'回到首页':'向下探索';
    $('#prev').textContent='0'+Math.min(4,current+1);
    $('#prev').title=current?'上一幕':'最后一幕';
    $('#prev').setAttribute('aria-label',$('#prev').title);
    $('.measure i').style.transform='scaleX('+ Math.min(1,(current+1)/4)+')';
    $('#end').title=current===3?'回到首页':'最后一幕';
    $('#end').setAttribute('aria-label',$('#end').title);
    if (!first && !motion.matches) {
      $('#prev').animate([{opacity:0,translate:'0 20%'},{opacity:1,translate:'0 0'}], {duration:650,easing:'ease-out'});
      heldUntil=performance.now()+1040;
    }
    engine?.go(current);
    play?.(current===2);
    if(current===4) updateCard();
    if(current===1)labelArtwork();
    first=false;
  }

  function step(dir){
    if(current===4 || header.classList.contains('expanded'))return;
    const n=current+dir;
    if(n>=0&&n<=3)show(n);
  }
  function exit(){show(previous);}
  menu.addEventListener('click',()=>setMenu(!header.classList.contains('expanded')));
  $('.dismiss').addEventListener('click',exit);
  all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    show(routes.indexOf(a.hash.slice(1)));
  }));
  $('#more').addEventListener('click',()=>show((current+1)%4));
  $('#prev').addEventListener('click',()=>show((current+3)%4));
  $('#end').addEventListener('click',()=>show(current===3?0:3));
  addEventListener('hashchange',()=>show(hashPage(),false));
  addEventListener('resize',()=>{if (!menu.offsetWidth) setMenu(false);});
  addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      if(header.classList.contains('expanded')){setMenu(false);menu.focus();}
      else if(current===4)exit();
      else if(event.target.matches('input,select'))event.target.blur();
      return;
    }
    if(event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input,select,textarea')||current===4||header.classList.contains('expanded'))return;
    const key=event.key;
    if(current===1&&(key==='ArrowLeft'||key==='ArrowRight')){
      event.preventDefault();
      if(!event.repeat)cycle(key==='ArrowRight'?1:-1);
      return;
    }
    let target=null;
    if(['ArrowRight','ArrowDown','PageDown'].includes(key))target=minPage(current+1);
    if(['ArrowLeft','ArrowUp','PageUp'].includes(key))target=minPage(current-1);
    if(key==='Home')target=0;
    if(key==='End')target=3;
    if(key===' '&&!event.target.closest('button,a'))target=(current+1)%4;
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
  function minPage(index){return Math.max(0,Math.min(index,3));}
  addEventListener('wheel',event=>{
    if(current===4||event.ctrlKey||event.target.closest('input,select')||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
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
  for(const control of all('button, a[href^="#"]')){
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
    if(current===4||header.classList.contains('expanded')||event.touches.length!==1||event.target.closest('input,select,button,a'))return;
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
    if(!e.target.closest('button,a,input,select,form,nav')&&current!==2&&current!==1)engine?.accent();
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
    interest.value=studies[artwork][0];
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

  function updateCard() {
    const name=nickname.value.trim()||'创造者';
    $('#greeting').textContent=name;
    $('#greeting').style.setProperty('--letters',Array.from(name).length);
    $('#field').textContent=interest.value;
  }
  $('#profile').addEventListener('input',updateCard);
  interest.addEventListener('change',()=>engine?.accent());
  $('#profile').addEventListener('submit',async e=>{
    e.preventDefault();
    const card=document.createElement('canvas');
    card.width=1200;card.height=1600;
    const pen=card.getContext('2d');
    pen.drawImage($('#night'),-410,0,2420,1600);
    const fade=pen.createLinearGradient(0,820,0,1600);
    fade.addColorStop(0,'#03103200');fade.addColorStop(1,'#030e2bda');
    pen.fillStyle=fade;pen.fillRect(0,820,1200,780);
    pen.save();pen.filter='brightness(0) invert(1)';pen.drawImage($('#mark'),81,69,78,49);pen.restore();
    pen.fillStyle='white';
    pen.font='400 37px '+font;
    pen.fillText('湖南工业大学   |   双创实验室',193,105);
    pen.drawImage($('#silk'),0,57,1600,1450);
    pen.save();pen.shadowColor='#709aff';pen.shadowBlur=44;
    pen.drawImage($('#atlas'),48,145,1104,884);
    pen.restore();
    pen.font='italic 400 193px Bodoni,serif';
    pen.fillText('Hello,',78,1175);
    pen.strokeStyle='white';pen.lineWidth=1.9;
    pen.strokeText('Hello,',78,1175);
    pen.font='300 91px '+font;
    pen.letterSpacing='16px';
    pen.fillText($('#greeting').textContent,90,1340,1010);
    pen.font='350 37px '+font;
    pen.letterSpacing='8px';
    pen.fillText(interest.value+'   —   AI 辅助项目组',90,1488);
    try{await exportImage(card,'HUT-AI');if(current===4)announce('名片已生成');}
    catch{announce('请重试');}
  });

  show(current,false);
  async function start(){
    const origin=current;
    const face=document.fonts.load('italic 400 100px Bodoni');
    engine=await flightController(origin,motion);
    if(origin!==current || artwork)engine.go(current,artwork);
    await face;
    play=createPlayground({$,mobile,motion,font,exportImage,compose,announce,trace:engine.trace});
    play(current===2);
    requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.add('primed')));
  }
  start();
})();
