// A single camera, one live rig, no page-level bird instances.
async function flightController(initialPage, motion) {
  const atlas = document.getElementById('atlas');
  const bird = document.getElementById('bird');
  const silk = document.getElementById('silk');
  const wake = document.getElementById('wake');
  const sky = createSky(silk,wake);
  const exhibit=createGallery(document.getElementById('exhibit'),request);
  await atlas.decode();
  const render = createHummingbird(bird,atlas);
  const {PI, sin,cos,min,max,abs} = Math;
  const R=PI/180;
  const view = {w:0,h:0,time:0,dt:0,portrait:false,reduced:motion.matches};
  const mix = (a,b,t)=>a+(b-a)*t;
  const smooth = (a,b,t)=>{
    const p=min(1,max(0,(t-a)/(b-a)));
    return p*p*(3-2*p);
  };
  const pointer={x:0, y:0, targetX:0,targetY:0};
  const trace={x:0,y:0,progress:1};
  let last=0, frame=0, at=initialPage, route=null, pose=null, choice=0;
  let phase=-.81, flash=-8, lastSky=-1;
  function frameFor(page) {
    const {w,h,portrait}=view;
    const tight=w/h>.7;
    const pieces=portrait?[
      [tight?.184:.24,tight?.354:.319,tight?.217:.312,.178,-15,166,-11],
      [.609,.39,.31,.214,-23,20,3],
      [.791,.288,.236,.178,-12,16,4]
    ]:[
      [.269,.404,.169,.236,-16,166,-10],
      [.596,.402,.167,.241,-21,21,4],
      [.726,.301,.137,.187,-12,18,7]
    ];
    // Rest positions give space to the letterforms and reserve the full wing envelope.
    const wide=[
      [.57,.45,.615,.765,35,15,14],
      pieces[choice],
      [.82,.31,.102,.139,25,15,14],
      [.624,.567,.474,.62,2,23,10],
      [.252,.373,.49,.593,34,15,14]
    ];
    const tall=[
      w/h<.615?[.414,.505,.864,.423,35,11,19]:[.414,.515,.84,.407,34,15,14],
      pieces[choice],
      [.758,.197,.264,.153,27,16,15],
      [.478,.653,.711,.359,7,23,9],
      [.648,tight?.239:.228,.548,.25,-28,164,-12]
    ];
    const [x,y,sw,sh,pitch,yaw,bank]=(portrait?tall:wide)[page];
    return {x:w*x,y:h*y,scale:min(sw*w/1380,sh*h/1090),pitch:pitch*R,yaw:yaw*R,bank:bank*R};
  }

  function resize() {
    view.w=document.documentElement.clientWidth;
    view.h=document.documentElement.clientHeight;
    view.portrait=view.w<=view.h;
    for(const item of [bird,silk,wake]){
      const cap=item===bird?4250000:2300000;
      const factor=min(window.devicePixelRatio||1,item===bird?2.5:1.75,Math.sqrt(cap/(view.w*view.h)));
      item.width=Math.round(view.w*factor);
      item.height=Math.round(view.h*factor);
    }
    sky.reset();
    sky.to(at,choice,view.portrait,true);
    exhibit.to(at===1?choice:-1,true);
    route=null;
    trace.progress=1;
    pose=hover(frameFor(at),view.time,phase,0);
    lastSky=-1;
    request();
  }

  // Middle control points of a cubic flight. A turn in depth follows its tangent.
  // Reverse navigation follows the same arc, starting at the current live joint pose.
  const paths={
    '01':[[.558,.264,.078,.38],[.035,.536,.16,.224]],
    '12':[[.442,.71,.952,.606],[.936,.54,.907,.335]],
    '23':[[.813,.63,.715,.704],[.225,.343,.774,.594]],
    '30':[[.033,.616,.582,.031],[.016,.488,.91,.255]],
    '02':[[.255,.568,.973,.666],[.151,.761,.971,.639]],
    '13':[[.434,.265,.858,.268],[.962,.454,.909,.708]],
    '04':[[.534,.195,.101,.69],[.028,.408,.236,.15]],
    '14':[[.573,.207,.512,.744],[.742,.53,.122,.349]],
    '24':[[.659,.113,.488,.62],[.23,.054,.127,.431]],
    '34':[[.547,.253,.209,.648],[.112,.521,.249,.149]]
  };
  const tau=PI*2;
  function fly(plan,t) {
    const {from,end,a,b,duration,midScale,start,beats}=plan;
    const {w,h,portrait}=view;
    const u=smooth(.046,.948,t),v=1-u;
    const lift=sin(PI*smooth(0,.276,t));
    const brake=sin(PI*smooth(.677,1,t));
    const out=smooth(0,.31,t), settle=smooth(.664,1,t);
    const energy=mix(from.energy,1,out)*(1-settle);
    const depth=smooth(.015,.36,t)*(1-smooth(.632,.987,t));
    const path=k=>from[k]*v**3+3*a[k]*u*v*v+3*b[k]*u*u*v+end[k]*u**3;
    const tangent=k=>3*(v*v*(a[k]-from[k])+2*u*v*(b[k]-a[k])+u*u*(end[k]-b[k]));
    const dx=tangent('x'),dy=tangent('y');
    const span=min(w,h);
    const yaw=Math.atan2(span*.295,-dx);
    const facing=cos(yaw);
    const pitch=(.145-.82*Math.atan2(dy,abs(dx)+span*.57))*facing;
    const bank=.34*sin(tau*u)*Math.sign(a.x-from.x)-.28*sin(PI*u)*sin(yaw);
    // Ramp up over the first 18%, power through the arc, coast to a fully raised wing.
    const pulse=t<.18?t*t/.36:t>.71?.765-(1-t)**2/.58:t-.09;
    const phase=from.phase+duration*2.18*t+beats*pulse/.765;
    const rest=hover(end,start+t*duration,phase,0);
    const swing=(k,val)=>mix(mix(from[k],val,out),rest[k],settle);
    const body=cos(phase-.69);
    const yOffset=(portrait?.026:.043)*h*lift-(portrait?.016:.023)*h*brake;
    return {
      x:path('x')-.011*w*lift*Math.sign(a.x-from.x)+(rest.x-end.x)*settle,
      y:path('y')+yOffset+.014*span*body*energy*out+(rest.y-end.y)*settle,
      scale:mix(mix(from.scale,rest.scale,u),midScale,depth),
      pitch:swing('pitch',pitch+.047*sin(phase)*facing)+brake*.108*cos(rest.yaw),
      yaw:swing('yaw',yaw),bank:swing('bank',bank),
      phase,energy,accent:from.accent*(1-out),
      flap:swing('flap',1.626)+.16*brake, raise:swing('raise',.056),
      fold:swing('fold',.146+.044*sin(phase)),
      curl:swing('curl',.123*sin(phase-.35)),
      tail:swing('tail',-.061+.133*body), fan:swing('fan',.624)+.235*brake,
      rudder:swing('rudder',bank*247),nod:swing('nod',.069+.041*sin(phase))-.114*brake
    };
  }
  // Fit the whole flight, not individual wingbeats. Smooth the camera envelope
  // ahead of fast strokes, so the lens doesn't pump when a wing approaches the edge.
  function camera(plan){
    const frames=60, {w,h}=view;
    const limit=[];
    for(let i=0;i<=frames;i++){
      const t=i/frames, p=fly(plan,t);
      const {left,top,right,bottom}=render.bounds(p);
      const edge=smooth(0,.18,t)*(1-smooth(.83,1,t));
      const gutter=w*(.012+.016*edge);
      const head=h*(.06+.045*edge);
      limit.push(max(0,1-min(1,(p.x-gutter)/(p.x-left),(w-gutter-p.x)/(right-p.x),
        (p.y-head)/(p.y-top),(h-head-p.y)/(bottom-p.y))));
    }
    const curve=limit.map((_,i)=>{
      let amount=0;
      for(let j=1;j<frames;j++)amount=max(amount,limit[j]*Math.exp(-(((i-j)/7.7)**2)));
      return 1-amount*smooth(0,4,i)*smooth(0,4,frames-i);
    });
    return t=>{
      const k=t*frames,i=min(frames-1,Math.floor(k));
      return mix(curve[i],curve[i+1],k-i);
    };
  }

  function go(destination,nextPiece=choice){
    const interlude=at===1&&destination===1&&nextPiece!==choice;
    if (destination===at&&!interlude) return accent();
    const previousChoice=choice;
    choice=nextPiece;
    const {w,h,portrait,time,reduced}=view;
    const end=frameFor(destination);
    const from=pose||hover(frameFor(at),time,phase,0);
    let ax,ay,bx,by;
    if(interlude){
      // Approach each new work from the open side, tracing a different arc on the way.
      if(choice===0)[ax,ay,bx,by]=[.59,.16,.104,.49];
      if(choice===1)[ax,ay,bx,by]=previousChoice===0?[.35,.729,.698,.562]:[.456,.552,.484,.203];
      if(choice===2)[ax,ay,bx,by]=previousChoice===1?[.328,.42,.78,.756]:[.344,.124,.81,.632];
    }else{
      const forward=paths[''+at+destination];
      [ax,ay,bx,by]=(forward||paths[''+destination+at])[+portrait];
      if(!forward)[ax,ay,bx,by]=[bx,by,ax,ay];
    }
    if(route){
      // A fresh click banks from wherever the bird is, even partway through a turn.
      ax=from.x/w-.22*cos(from.yaw);
      ay=from.y/h-.12*sin(from.pitch)*cos(from.yaw);
    }
    const a={x:w*ax,y:h*ay}, b={x:w*bx,y:h*by};
    const duration=interlude?1.536:destination===4?1.64:(at===3&&destination===0)?1.96:1.78;
    const midScale=interlude?min(.00034*min(w,h),max(end.scale,from.scale)*1.46):min(.000366*min(w,h),max(end.scale,from.scale)*(destination===2||at===2?.89:.595));
    const turns=Math.round(1.99*duration+(from.phase-.32)/tau);
    const beats=turns*tau+.32-from.phase-duration*2.18;
    trace.progress=destination===2&&!reduced?0:1;
    at=destination;
    flash=-8;
    if(!reduced){
      route={start:time,duration,from,end,a,b,midScale,beats};
      route.zoom=camera(route);
    }else{route=null;pose=hover(end,time,.27,0);}
    sky.to(at,choice,portrait,reduced);
    exhibit.to(at===1?choice:-1,reduced);
    lastSky=-1;
    request();
  }

  function hover(home,time,phase,accent) {
    const v=view.reduced?0:1;
    const close=at===0&&view.w/view.h<.615;
    const beat=sin(phase),glide=cos(phase);
    const facing=cos(home.yaw),size=home.scale;
    const pitch=home.pitch+facing*((.022*beat+pointer.y*.028)*v+accent*.112);
    return {
      x:home.x+size*(sin(time*1.4)*13+pointer.x*14)*v,
      y:home.y+size*(15*cos(phase-.85)+sin(time*1.7)*9+pointer.y*13)*v,
      scale:size*(1-accent*.054+.007*glide*v),
      pitch,yaw:home.yaw+(.034*sin(time*.95)+pointer.x*.043)*v,
      bank:home.bank+(.035*beat+.028*pointer.x)*v,
      phase,energy:0,accent,
      flap:(at===3?.65:.51)+accent*.67, raise:close?-.256:-.045,
      fold:.02*beat*v,curl:.02*glide*v,
      tail:(at===1?(choice===0?.34:choice===1?.43:.23):close?.144:-.041)+.059*beat*v,
      fan:1+.075*beat*v,
      rudder:v*19*sin(time*1.8),
      nod:v*(.028*cos(phase+.8)+.039*pointer.y)
    };
  }

  function draw(now) {
    frame=0;
    const dt=last?max(0,min(.068,(now-last)/1000)):1/60;
    last=now;
    view.dt=dt;
    if(!view.reduced)view.time+=dt;
    const time=view.time;
    const v=view.reduced?0:1;
    const ease=1-Math.exp(-dt*4.8);
    pointer.x+=ease*(pointer.targetX-pointer.x);
    pointer.y+=ease*(pointer.targetY-pointer.y);
    if(route){
      const t=min(1,(time-route.start)/route.duration);
      if(at===2)trace.progress=t;
      pose=fly(route,t);
      pose.scale*=route.zoom(t);
      phase=pose.phase%tau;
      if(t>=1)route=null;
    }else{
      const accent=v*Math.exp(-3.25*max(0,time-flash))*min(1,max(0,(time-flash)*13));
      if(v)phase=(phase+dt*(2.16+.31*sin(time*.93)+accent*10.2))%tau;
      pose=hover(frameFor(at),time,v?phase:.27,accent);
    }
    const current=pose;
    if (time-lastSky>=.026||lastSky<0||current.energy>.08||!v){
      sky.drawSky({...view,dt:min(.07,time-lastSky)},current);
      lastSky=time;
    }
    const joints=render(view,current);
    if(at===2){
      trace.x=(joints.tail1.X+joints['tail-1'].X)*.5;
      trace.y=(joints.tail1.Y+joints['tail-1'].Y)*.5;
    }
    exhibit.draw(view,current,joints);
    sky.drawWake(view,current,joints);
    if (v) request();
  }
  function request() {
    if (!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function accent(){flash=view.time;request();}
  function select(index){if(at===1)go(1,index);}
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    pointer.targetX=event.clientX/view.w*2-1;
    pointer.targetY=event.clientY/view.h*2-1;
  }, {passive:true});
  document.addEventListener('pointerleave',()=>{pointer.targetX=pointer.targetY=0;});
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=0; request();});
  motion.addEventListener('change',()=>{view.reduced=motion.matches;resize();});
  bird.addEventListener('webglcontextrestored',request);
  resize();
  exhibit.warm(view);
  document.body.classList.add('ready');
  return { go, select, accent, trace, snapshot:()=>{drawStill(); return bird;} };
  function drawStill(){
    if(frame)cancelAnimationFrame(frame);
    draw(performance.now());
  }
}
