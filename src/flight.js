// A single camera and a single rig stay alive across all chapters.
async function flightController(initialPage, motion) {
  const atlas=document.getElementById('atlas');
  const bird=document.getElementById('bird');
  const silk=document.getElementById('silk');
  const wake=document.getElementById('wake');
  const sky=createSky(silk,wake);
  const exhibit=createGallery(document.getElementById('exhibit'),request);
  await atlas.decode();
  const render=createHummingbird(bird,atlas);
  const {PI,sin,cos,min,max,abs,exp,hypot}=Math;
  const R=PI/180,tau=2*PI;
  const view={w:0,h:0,time:0,dt:0,portrait:false,reduced:motion.matches};
  const clamp=(x,lo,hi)=>min(hi,max(lo,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  function smooth(a,b,t) {
    const p=clamp((t-a)/(b-a),0,1);
    return p*p*(3-2*p);
  }
  const pointer={x:0,y:0,targetX:0,targetY:0};
  const trace={x:0,y:0,progress:1};
  let last=0,frame=0,at=initialPage,choice=0,route=null,pose=null,home;
  let phase=-.81,flash=-8,flashStart=0,lastSky=-1,deviceScale=0;

  // [centre x, centre y, maximum width, maximum height, pitch°, yaw°, bank°].
  // Width and height refer to the unfolded atlas.
  const shots=[
    {wide:[.57,.45,.615,.765,35,15,14],tall:[.414,.515,.84,.407,34,15,14],
      narrow:[.414,.505,.864,.423,35,11,19]},
    {pieces:[
      {wide:[.269,.404,.169,.236,-16,166,-10],tall:[.184,.354,.217,.178,-15,166,-11],
        narrow:[.24,.319,.312,.178,-15,166,-11]},
      {wide:[.596,.402,.167,.241,-21,21,4],tall:[.609,.39,.31,.214,-23,20,3]},
      {wide:[.726,.301,.137,.187,-12,18,7],tall:[.791,.288,.236,.178,-12,16,4]}
    ]},
    {wide:[.82,.31,.102,.139,25,15,14],tall:[.758,.197,.264,.153,27,16,15]},
    {wide:[.624,.567,.474,.62,2,23,10],tall:[.478,.653,.711,.359,7,23,9]},
    {wide:[.79,.225,.151,.201,21,29,5],tall:[.816,.178,.231,.132,21,26,6],
      narrow:[.788,.16,.217,.098,21,26,6]},
    {wide:[.454,.293,.14,.185,-15,19,4],tall:[.793,.24,.226,.138,-16,18,4]},
    {wide:[.84,.166,.101,.131,22,16,6],tall:[.782,.125,.169,.085,21,16,9],
      narrow:[.794,.141,.173,.081,22,16,7]}
  ];
  function frameFor(page) {
    const {w,h,portrait}=view;
    const shot=shots[page].pieces?.[choice]||shots[page];
    const narrow=w/h<(page===0?.615:.7);
    const [x,y,sw,sh,pitch,yaw,bank]=narrow&&shot.narrow?shot.narrow:portrait?shot.tall:shot.wide;
    const close=page===0&&narrow;
    return {
      x:w*x,y:h*y,scale:min(sw*w/1380,sh*h/1090),pitch:pitch*R,yaw:yaw*R,bank:bank*R,
      flap:page===3?.65:page>=4?.68:.51,raise:close?-.256:-.045,
      tail:page===1?[.34,.43,.23][choice]:close?.144:page===5?.29:-.041
    };
  }

  // Each shot pair can have an authored pair of control points. Other pairs
  // (including mid-air changes of destination) arc out from the live position.
  const paths={
    '01':[[.558,.264,.078,.38],[.035,.536,.16,.224]],
    '12':[[.442,.71,.952,.606],[.936,.54,.907,.335]],
    '23':[[.813,.63,.715,.704],[.225,.343,.774,.594]],
    '30':[[.033,.616,.582,.031],[.016,.488,.91,.255]],
    '02':[[.255,.568,.973,.666],[.151,.761,.971,.639]],
    '13':[[.434,.265,.858,.268],[.962,.454,.909,.708]],
    '34':[[.467,.343,.852,.528],[.233,.418,.90,.505]],
    '45':[[.642,.423,.397,.165],[.476,.226,.621,.456]],
    '56':[[.584,.13,.844,.516],[.57,.378,.48,.125]],
    '60':[[.613,.158,.358,.606],[.323,.15,.168,.453]]
  };
  function controls(destination,previous,from,end,interlude,distance) {
    const {w,h,portrait}=view;
    const forward=paths[''+at+destination],backward=paths[''+destination+at];
    let ax,ay,bx,by;
    if(!route&&interlude){
      if(choice===0)[ax,ay,bx,by]=[.59,.16,.104,.49];
      if(choice===1)[ax,ay,bx,by]=previous===0?[.35,.729,.698,.562]:[.456,.552,.484,.203];
      if(choice===2)[ax,ay,bx,by]=previous===1?[.328,.42,.78,.756]:[.344,.124,.81,.632];
    }else if(!route&&(forward||backward)){
      [ax,ay,bx,by]=(forward||backward)[+portrait];
      if(!forward)[ax,ay,bx,by]=[bx,by,ax,ay];
    }else{
      const x=from.x/w,y=from.y/h,dx=end.x/w-x,dy=end.y/h-y;
      const side=x>.5?-1:1,bend=y+dy*.5<.43?1:-1;
      const loop=1-smooth(.02,.28,distance);
      ax=x+dx*.31+side*(.055+.18*loop);
      ay=y+dy*.19+bend*(.16-.13*loop);
      bx=x+dx*.88+cos(end.yaw)*.115*(1-loop);
      by=y+dy*.75+mix(-bend*.092,bend*.21,loop);
    }
    const point=(x,y)=>({x:w*clamp(x,.05,.95),y:h*clamp(y,.085,.84)});
    return [point(ax,ay),point(bx,by)];
  }

  function hover(rest,time,phase,accent) {
    const v=view.reduced?0:1;
    const beat=sin(phase),glide=cos(phase);
    const facing=cos(rest.yaw),size=rest.scale;
    return {
      x:rest.x+size*(sin(time*1.4)*13+pointer.x*14)*v,
      y:rest.y+size*(15*cos(phase-.85)+sin(time*1.7)*9+pointer.y*13)*v,
      scale:size*(1-accent*.054+.007*glide*v),
      pitch:rest.pitch+facing*((.022*beat+pointer.y*.028)*v+accent*.112),
      yaw:rest.yaw+(.034*sin(time*.95)+pointer.x*.043)*v,
      bank:rest.bank+(.035*beat+.028*pointer.x)*v,
      phase,energy:0,accent,flap:rest.flap+accent*.67,raise:rest.raise,
      fold:.02*beat*v,curl:.02*glide*v,tail:rest.tail+.059*beat*v,
      fan:1+.075*beat*v,rudder:v*19*sin(time*1.8),
      nod:v*(.028*cos(phase+.8)+.039*pointer.y)
    };
  }

  // Integral of idle angular velocity, and of a smooth 0→1 throttle ramp.
  // Advancing phase in seconds keeps the shoulder and wrist in sync at any Hz.
  const idle=t=>2.16*t-(.31/.93)*cos(.93*t);
  function ramp(s,width){
    if(s<=0)return 0;
    if(s>=width)return s-width*.5;
    const u=s/width;
    return s*u*u*(1-u*.5);
  }
  function wingPhase(plan,s){
    const {from,start,duration,attack,release,boost,initial}=plan;
    return from.phase+idle(start+s)-idle(start)+initial*s
      +(boost-initial)*ramp(s,attack)-boost*ramp(s-duration+release,release);
  }

  // Read the instantaneous derivative only when rerouting. The sample includes
  // lens magnification, wing flex and idle drift. No chain of old routes survives.
  function velocity(){
    const dt=.00001,t=view.time;
    let before;
    if(route){
      const elapsed=t-route.start;
      if(elapsed<dt)return route.speed;
      before=fly(route,(elapsed-dt)/route.duration);
    }else{
      before=hover(home,t-dt,phase-idle(t)+idle(t-dt)-pose.accent*10.2*dt,accentAt(t-dt));
    }
    const speed={};
    for(const key in pose)speed[key]=(pose[key]-before[key])/dt;
    return speed;
  }

  // Sample two broad headings along the cubic. Blending the headings lets the
  // head lead a turn without flipping end-on as a tangent crosses vertical.
  function bearing(from,a,b,end,u){
    const v=1-u;
    const tangent=k=>3*(v*v*(a[k]-from[k])+2*u*v*(b[k]-a[k])+u*u*(end[k]-b[k]));
    const dx=tangent('x'),dy=tangent('y'),span=min(view.w,view.h);
    const yaw=Math.atan2(span*.32+.12*abs(dy),-dx);
    return {yaw,pitch:(.145-.82*Math.atan2(dy,abs(dx)+span*.57))*cos(yaw)};
  }

  function planFlight(destination,end,previous,interlude) {
    const {w,h,time}=view;
    const from=pose,speed=velocity();
    const distance=hypot((end.x-from.x)/w,(end.y-from.y)/h);
    const [a,b]=controls(destination,previous,from,end,interlude,distance);
    const duration=route?1.12+.58*distance:interlude?1.48:
      at===3&&destination===0?1.87:at>=4||destination>=4?1.39+.49*distance:1.73;
    const span=min(w,h),size=max(end.scale,from.scale);
    const near=interlude||size<.00024*span;
    const midScale=min(.00034*span,size*(near?1.34:destination===2||at===2?.89:.63));
    const attack=.24+.062*(1-from.energy),release=duration*.31;
    const initial=speed.phase-2.16-.31*sin(time*.93);
    // Finish near the upstroke; only adjust cruise cadence, never restart a beat.
    const effective=duration-(attack+release)*.5;
    const ideal=from.phase+idle(time+duration)-idle(time)+initial*attack*.5+13.4*effective;
    const boost=13.4+clamp((tau*Math.round((ideal-.42)/tau)+.42-ideal)/effective,-2.3,2.3);
    return {
      start:time,duration,from,speed,end,a,b,midScale,attack,release,initial,boost,
      turn:Math.sign(a.x-from.x)||1,
      lead:bearing(from,a,b,end,.22),glide:bearing(from,a,b,end,.69),
      inertia:coastTime(from,speed)
    };
  }
  // Limit the *distance* of the inertial drift near an edge, never the velocity
  // at the cut. This also handles a new destination behind a fast-moving bird.
  function coastTime(from,speed){
    const {w,h}=view;
    const room=(x,dx,size)=>((dx<0?x:size-x)-size*.125)/(abs(dx)+.001);
    return clamp(min(room(from.x,speed.x,w),room(from.y,speed.y,h)),.035,.19);
  }
  function fly(plan,t){
    const {from,speed,end,a,b,start,duration,attack,release,midScale,lead,glide,inertia,turn}=plan;
    const s=t*duration,u=smooth(0,1,t),v=1-u,span=min(view.w,view.h);
    const phase=wingPhase(plan,s),rest=hover(end,start+s,phase,0);
    const launch=smooth(0,attack,s),settle=smooth(duration-release,duration,s);
    const drift=inertia*(1-exp(-s/inertia));
    const follow=.075*(1-exp(-s/.075));
    const energy=clamp(mix(from.energy+speed.energy*follow,1,launch),0,1)*(1-settle);
    const lift=sin(PI*smooth(0,.28,t))*(1-from.energy);
    const brake=sin(PI*smooth(.63,1,t));
    const arc=k=>(from[k]+speed[k]*drift)*v*v*v+3*a[k]*u*v*v+3*b[k]*u*u*v+end[k]*u*u*u
      +(rest[k]-end[k])*smooth(.54,1,t);
    const carry=k=>from[k]+speed[k]*follow;
    const swing=(k,value)=>mix(mix(carry(k),value,launch),rest[k],settle);
    const body=cos(phase-.69);
    const steer=smooth(.225,.73,t);
    const yaw=mix(lead.yaw,glide.yaw,steer),facing=cos(yaw);
    const pitch=mix(lead.pitch,glide.pitch,steer);
    const bank=.32*sin(tau*u)*turn-.26*sin(PI*u)*sin(yaw);
    const attitude=(k,value)=>mix(mix(carry(k),value,smooth(0,.39,t)),rest[k],smooth(.56,1,t));
    const scale=mix(mix(carry('scale'),midScale,smooth(0,.54,t)),rest.scale,smooth(.43,1,t));
    return {
      x:arc('x')-.008*span*lift*turn,
      y:arc('y')+span*(.024*lift-.012*brake)+min(.011*span,36*midScale)*body*energy*launch,
      scale:scale*(plan.zoom?plan.zoom(t):1),
      pitch:attitude('pitch',pitch+.041*sin(phase)*facing)+brake*.085*cos(rest.yaw),
      yaw:attitude('yaw',yaw),bank:attitude('bank',bank),
      phase,energy,accent:clamp(carry('accent'),0,1)*(1-launch),
      flap:swing('flap',1.59)+.14*brake,raise:swing('raise',.056),
      fold:swing('fold',.146+.044*sin(phase)),curl:swing('curl',.123*sin(phase-.35)),
      tail:swing('tail',-.061+.133*body),fan:swing('fan',.624)+.21*brake,
      rudder:swing('rudder',bank*247),nod:swing('nod',.069+.041*sin(phase))-.105*brake
    };
  }

  // Plan the lens from projected wing and tail tips. Spread tight frames into a
  // local envelope and sample a cubic B-spline, avoiding per-stroke zoom jumps.
  function camera(plan){
    const {w,h}=view,n=Math.ceil(plan.duration*18),radius=Math.ceil(n*.3);
    const curve=new Float32Array(n+1),kernel=new Float32Array(radius+1);
    for(let i=0;i<=radius;i++)kernel[i]=1-smooth(0,radius,i);
    for(let i=1;i<n;i++){
      const t=i/n,p=fly(plan,t);
      const {left,top,right,bottom}=render.bounds(p);
      const edge=smooth(0,.18,t)*(1-smooth(.83,1,t));
      const gutter=w*(.012+.018*edge),head=h*(.054+.05*edge);
      const amount=1-min((p.x-gutter)/(p.x-left),(w-gutter-p.x)/(right-p.x),
        (p.y-head)/(p.y-top),(h-head-p.y)/(bottom-p.y));
      if(amount<=0)continue;
      for(let j=max(0,i-radius);j<=min(i+radius,n);j++){
        curve[j]=max(curve[j],min(.82,amount*1.06)*kernel[abs(j-i)]);
      }
    }
    return t=>{
      const q=t*n,i=min(n-1,Math.floor(q)),x=q-i,v=1-x;
      const amount=(curve[max(0,i-1)]*v*v*v+curve[i]*(4+x*x*(3*x-6))
        +curve[i+1]*(4+v*v*(3*v-6))+curve[min(n,i+2)]*x*x*x)/6;
      // An orientation change can put an already open wing outside the new
      // viewport. Fit that frame immediately instead of easing from the old lens.
      return 1-amount*(plan.resized?1:smooth(0,.115,t))*smooth(0,.115,1-t);
    };
  }

  function go(destination,nextPiece=choice){
    const interlude=at===1&&destination===1&&nextPiece!==choice;
    if(destination===at&&!interlude)return accent();
    const previous=choice;
    choice=nextPiece;
    const end=frameFor(destination);
    route=view.reduced?null:planFlight(destination,end,previous,interlude);
    home=end;
    at=destination;
    flash=-8;
    if(view.reduced)pose=hover(home,view.time,.27,0);
    trace.progress=at===2&&route?0:1;
    sky.to(at,choice,view.portrait,view.reduced);
    exhibit.to(at===1?choice:-1,view.reduced);
    lastSky=-1;
    request();
  }

  function resize(){
    const w=max(1,document.documentElement.clientWidth),h=max(1,document.documentElement.clientHeight);
    const dpr=window.devicePixelRatio||1;
    if(view.w===w&&view.h===h&&deviceScale===dpr&&view.reduced===motion.matches)return;
    const oldW=view.w,oldH=view.h;
    view.w=w;view.h=h;view.portrait=w<=h;view.reduced=motion.matches;
    deviceScale=dpr;
    const compact=window.navigator?.deviceMemory<=4||window.navigator?.hardwareConcurrency<=4;
    for(const item of [bird,silk,wake]){
      const cap=(item===bird?4250000:2300000)*(compact?.68:1);
      const factor=min(dpr,item===bird?2.5:1.75,Math.sqrt(cap/(w*h)));
      const width=Math.round(w*factor),height=Math.round(h*factor);
      if(item===bird&&render.resize){render.resize(width,height);continue;}
      if(item.width!==width)item.width=width;
      if(item.height!==height)item.height=height;
    }
    home=frameFor(at);
    if(route&&!view.reduced){
      // Mobile browser chrome and orientation changes must not end a flight.
      const rx=w/oldW,ry=h/oldH,rs=min(w,h)/min(oldW,oldH);
      for(const point of [route.from,route.a,route.b,route.speed]){point.x*=rx;point.y*=ry;}
      route.from.scale*=rs;
      route.speed.scale*=rs;
      route.midScale*=rs;
      route.end=home;
      route.inertia=coastTime(route.from,route.speed);
      route.resized=true;
      route.zoom=null;
      route.zoom=camera(route);
      pose=fly(route,(view.time-route.start)/route.duration);
    }else{
      route=null;
      trace.progress=1;
      flash=-8;
      if(view.reduced)phase=.27;
      pose=hover(home,view.time,phase,0);
    }
    sky.reset();
    sky.to(at,choice,view.portrait,true);
    exhibit.to(at===1?choice:-1,true);
    lastSky=-1;
    request();
  }
  function accentAt(time){
    const age=time-flash;
    return mix(flashStart,.81,smooth(0,.135,age))*(1-smooth(.135,.85,age));
  }
  let paused=false;
  function draw(now){
    frame=0;
    // At high refresh rates, idle wingbeats only need every second or third
    // refresh. Never skip an active flight or gallery gesture.
    if(last&&!route&&at!==1&&lastSky>=0&&now-last<10.5&&view.time-flash>.85){
      request();return;
    }
    const dt=last?clamp((now-last)/1000,0,.068):1/60;
    last=now;
    view.dt=dt;
    if(!view.reduced)view.time+=dt;
    const time=view.time;
    const ease=1-exp(-dt*4.8);
    pointer.x+=ease*(pointer.targetX-pointer.x);
    pointer.y+=ease*(pointer.targetY-pointer.y);
    if(route){
      // Only the last target in a burst of input needs a projection pass.
      if(!route.zoom)route.zoom=camera(route);
      const elapsed=time-route.start;
      if(at===2)trace.progress=min(1,elapsed/route.duration);
      if(elapsed<route.duration){
        pose=fly(route,elapsed/route.duration);
        phase=pose.phase;
      }else{
        const finish=route.start+route.duration;
        phase=wingPhase(route,route.duration)+idle(time)-idle(finish);
        pose=hover(home,time,phase,0);
        route=null;
      }
    }else if(!view.reduced){
      const accent=accentAt(time);
      phase+=idle(time)-idle(time-dt)+(pose.accent+accent)*5.1*dt;
      pose=hover(home,time,phase,accent);
    }
    if(time-lastSky>=.026||lastSky<0||pose.energy>.08||view.reduced){
      sky.drawSky({...view,dt:lastSky<0?dt:min(.07,time-lastSky)},pose);
      lastSky=time;
    }
    const joints=render(view,pose);
    if(at===2){
      trace.x=(joints.tail1.X+joints['tail-1'].X)*.5;
      trace.y=(joints.tail1.Y+joints['tail-1'].Y)*.5;
    }
    exhibit.draw(view,pose,joints);
    sky.drawWake(view,pose,joints);
    if(!view.reduced)request();
  }
  function request(){
    if(!frame&&!document.hidden&&!paused)frame=requestAnimationFrame(draw);
  }
  function accent(){
    if(route||view.reduced)return;
    flashStart=pose.accent;
    flash=view.time;
    request();
  }
  function select(index){if(at===1)go(1,index);}
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    pointer.targetX=event.clientX/view.w*2-1;
    pointer.targetY=event.clientY/view.h*2-1;
  },{passive:true});
  document.addEventListener('pointerleave',()=>{pointer.targetX=pointer.targetY=0;});
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{
    last=0;
    if(document.hidden){cancelAnimationFrame(frame);frame=0;}
    else request();
  });
  motion.addEventListener('change',resize);
  bird.addEventListener('webglcontextrestored',request);
  resize();
  exhibit.warm(view);
  document.body.classList.add('ready');
  function pause(covered){
    if(paused===covered)return;
    paused=covered;
    last=0;
    if(paused){cancelAnimationFrame(frame);frame=0;}
    else request();
  }
  return {go,select,accent,trace,pause};
}
