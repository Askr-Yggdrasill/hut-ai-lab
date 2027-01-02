// Parametric light paths and the short-lived physical wake of each wingtip.
function createSky(silk, wake) {
  const ctx = silk.getContext('2d');
  const air = wake.getContext('2d');
  const { PI, cos, sin, sqrt, min, max, random, floor } = Math;
  const tau = PI*2;
  const mix=(a,b,t)=>a+(b-a)*t;
  const star = document.createElement('canvas');
  star.width=star.height=96;
  const c=star.getContext('2d');
  const gradient=c.createRadialGradient(48,48,0,48,48,48);
  ['#ffffff','#d7eefffa','#8abdff8c','#6588ff42','#4059d500'].forEach((color,i)=>gradient.addColorStop([0,.065,.18,.41,1][i],color));
  c.fillStyle=gradient;
  c.fillRect(0,0,96,96);
  const seed = Array.from({length:2750},()=>[random(),random()*tau,random()**2,random()**3,random()]);
  const sparkles = Array.from({length:210},()=>[random(),random(),random(),random()*tau]);
  const steps=174;
  const path=new Float64Array((steps+1)*2),pathFrom=path.slice(),tracks=[];
  let pathGoal,pathTime=0;
  const light={gain:1,follow:0,gallery:0,loop:0,spread:1,lab:0,dots:1960};
  const channels=Object.keys(light),origin={},target={};
  const trails=[[],[],[]],embers=[],retired=[];

  function curve(control,u){
    const i=min(control.length-2,floor(u*(control.length-1)));
    const a=control[max(i-1,0)],b=control[i],d=control[i+1],e=control[min(i+2,control.length-1)];
    const t=u*(control.length-1)-i;
    return [0,1].map(j => b[j]+.5*t*((d[j]-a[j])+t*((2*a[j]-5*b[j]+4*d[j]-e[j])+t*(3*(b[j]-d[j])+e[j]-a[j]))));
  }
  const pond=[[-.09,.38],[.205,.282],[.46,.479],[.582,.467],[.823,.332],[1.12,.291]];
  const ring=[[.096,.187],[.243,.161],[.485,.414],[.748,.71],[.678,.751],
    [.395,.498],[.165,.483],[.046,.617],[.18,.666],[.568,.493],[.872,.26],
    [.951,.314],[.785,.451],[.418,.474],[.105,.31],[.096,.187]];
  // The three detail views trace the edge of the illustration. Portrait
  // keeps the entire arc above the lower half reserved for the copy.
  const desktop=[
      [[-.05,.88],[.12,.842],[.31,.754],[.49,.706],[.63,.606],[.87,.515],[1.014,.391],[.934,.351],[.773,.39],[.918,.284],[1.08,.085]],
      [[-.13,.32],[-.008,.351],[.136,.413],[.227,.439],[.139,.434],[.088,.474],[-.08,.592]],
      [[-.1,.86],[.111,.871],[.253,.89],[.412,.893],[.56,.872],[.742,.783],[.894,.616],[.958,.468],[.914,.377],[.82,.316]],
      [[1.04,-.06],[.96,.11],[.77,.28],[.64,.48],[.76,.52],[.98,.34],[1.13,.09]],
      [[-.1,.923],[.136,.871],[.32,.82],[.512,.802],[.757,.747],[.901,.645],[.968,.487],[.925,.294],[.79,.225]],
      [[-.067,.544],[.056,.621],[.149,.708],[.274,.741],[.399,.679],[.485,.53],[.496,.395],[.454,.293]],
      [[-.075,.821],[.17,.852],[.421,.875],[.598,.836],[.713,.757],[.799,.728],[.882,.727],[.938,.687],[.974,.579],[.978,.413],[.954,.228],[.84,.166]]
  ];
  const phone=[
      [[-.1,.74],[.18,.687],[.42,.617],[.705,.567],[.948,.507],[.975,.473],[.716,.48],[.882,.327],[1.11,.135]],
      [[-.14,.519],[-.02,.481],[.142,.386],[.228,.36]],
      [[-.15,.93],[.25,.882],[.72,.833],[.94,.704],[.97,.395],[.73,.215]],
      [[1.1,.27],[.85,.43],[.54,.62],[.76,.71],[1.02,.6],[1.24,.49]],
      [[-.085,.39],[.165,.417],[.423,.447],[.676,.424],[.883,.354],[.946,.247],[.917,.196],[.8,.164]],
      [[-.075,.234],[.081,.318],[.206,.402],[.401,.436],[.623,.411],[.836,.342],[.867,.277],[.793,.24]],
      [[-.06,.423],[.151,.459],[.385,.46],[.58,.426],[.713,.374],[.82,.367],[.914,.355],[.967,.284],[.932,.174],[.79,.137]]
  ];
  function track(page,choice,portrait){
    const control=page===1&&choice?choice===1?pond:ring:(portrait?phone:desktop)[page];
    const values=new Float64Array(path.length);
    for(let i=0;i<=steps;i++){
      const [x,y]=curve(control,i/steps);
      const compact=portrait&&control===ring;
      values[i*2]=compact?.5+(x-.5)*.981:x;
      values[i*2+1]=compact?.416+(y-.44)*.769:y;
    }
    return values;
  }

  function to(page,choice,portrait,snap=false) {
    const key=page*6+(portrait?3:0)+(page===1?choice:0);
    const initial=!pathGoal;
    pathGoal=tracks[key]??=track(page,choice,portrait);
    if(initial||snap)path.set(pathGoal);
    pathFrom.set(path);
    // Restart from the last displayed values, including halfway through a
    // turn. Switching a scene must not instantly replace its light field.
    Object.assign(origin,light);
    const gallery=page===1,lab=page===2,flower=gallery&&choice===0;
    target.gain=gallery?[portrait?.36:.59,.15,.48][choice]:lab?1.22:page>=4?.76:1;
    target.follow=lab||page>=4?1:0;
    target.gallery=gallery?1:0;
    target.loop=gallery&&choice===2?1:0;
    target.spread=flower?.65:1;
    target.lab=lab?1:0;
    target.dots=flower?720:portrait?1450:lab?seed.length:1960;
    pathTime=snap?1:0;
  }

  function gleam(pen,x,y,r,alpha=1){
    pen.globalAlpha=min(1,max(0,alpha));
    pen.drawImage(star,x-r,y-r,2*r,2*r);
  }
  const px=new Float32Array(steps+1),py=new Float32Array(steps+1);
  const nx=new Float32Array(steps+1),ny=new Float32Array(steps+1);
  function drawSky(view, pose) {
    const {time,w,h,dt,portrait,reduced} = view;
    const scale=min(w,h), cx=silk.width/w, cy=silk.height/h;
    ctx.setTransform(cx,0,0,cy,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#99c9ff';
    const amount=portrait?103:192;
    for(let i=0;i<amount;i++){
      const [u,v,r,a]=sparkles[i];
      const t=time*(.4+r*.5)+a;
      const x=w*u+sin(t*.4)*6,y=h*v*.87+cos(t*.7)*5;
      ctx.globalAlpha=.1+(.35+.23*sin(t))*r;
      const size=(r*r+.23)*min(1.5,scale/630+.45);
      ctx.fillRect(x,y,size,size);
      if (r>.89) gleam(ctx,x,y,5+r*3,.32+.22*cos(t*1.7));
    }
    pathTime=min(1,pathTime+dt*(pose.energy>.1?.76:1.08));
    const p=reduced?1:pathTime*pathTime*(3-2*pathTime);
    for(const key of channels)light[key]=p===1?target[key]:mix(origin[key],target[key],p);
    const {gain:amp,follow,gallery,loop,spread,lab}=light;
    for(let i=0;i<=steps;i++) {
      const k=i/steps,j=i*2;
      const mask=gallery?mix(1,sin(PI*k),gallery):1;
      path[j]=mix(pathFrom[j],pathGoal[j],p);
      path[j+1]=mix(pathFrom[j+1],pathGoal[j+1],p);
      px[i]=path[j]*w + sin(time*.42+k*9)*scale*.009*mask;
      py[i]=path[j+1]*h + sin(time*.56+k*11)*scale*.01*mask;
      if (follow&&i>steps-14){
        const lock=follow*((i-steps+14)/14)**3;
        px[i]=mix(px[i],pose.x,lock);py[i]=mix(py[i],pose.y,lock);
      }
    }
    for(let i=0;i<=steps;i++) {
      const a=i>0?i-1:0,b=i<steps?i+1:steps;
      let dx=px[b]-px[a],dy=py[b]-py[a];
      if(loop&&(i===0||i===steps)){
        // Blend the two local tangents as a closed strand opens or closes.
        dx+=loop*(i?px[1]-px[0]:px[steps]-px[steps-1]);
        dy+=loop*(i?py[1]-py[0]:py[steps]-py[steps-1]);
      }
      const l=sqrt(dx*dx+dy*dy)||1;
      nx[i]=-dy/l;ny[i]=dx/l;
    }
    const fade=1-.81*pose.energy;
    ctx.lineJoin='round';
    ctx.lineCap='round';
    const unit=min(1.7,max(.7,scale/910));
    const strands=portrait?18:25;
    for(let j=-3;j<strands;j++) {
      const width=j<0?[55,19,6][3+j]:(j%5?.66:1.22);
      ctx.lineWidth=width*unit;
      ctx.strokeStyle=j<0?'#265dff':j%5?'#4586f6':'#add5ff';
      ctx.globalAlpha=(j<0?.068:j%5?.133:.381)*fade*amp;
      // Three widths of bloom share the exact same centre line.
      if(j===-2||j===-1){ctx.stroke();continue;}
      ctx.beginPath();
      const phase=j*.95+time*(j%2===0?.44:.65);
      const frequency=mix(11+j*.26,tau*(2+j%3),gallery);
      let ox,oy;
      const depth=j<0?0:(.001+.032*(j/strands)**1.65)*scale*spread;
      for(let i=0;i<=steps;i++){
        const u=i/steps;
        const wave=j<0?0:sin(phase+u*frequency) + .58*cos(u*tau*4+time*.79+phase);
        const shift=wave*depth*(1+lab*.25);
        const x=px[i]+nx[i]*shift,y=py[i]+ny[i]*shift;
        if(!i)ctx.moveTo(x,y);
        else if(i===steps)ctx.lineTo(x,y);
        else ctx.quadraticCurveTo(ox,oy,(x+ox)*.5,(y+oy)*.5);
        ox=x;oy=y;
      }
      ctx.stroke();
    }
    const halo=40*unit;
    for(let i=0;i<steps;i++){
      if(px[i]<-halo||px[i]>w+halo||py[i]<-halo||py[i]>h+halo)continue;
      gleam(ctx,px[i],py[i],halo,.054*fade*amp);
    }
    const dots=Math.round(light.dots),range=mix(.058,.083,lab);
    ctx.fillStyle='#dff5ff';
    for(let i=0;i<dots;i++){
      const [u,a,b,r,m]=seed[i];
      const s=(u+time*(.022+m*.012))%1*steps;
      const j=floor(s),k=s-j;
      const dist=sin(time*.83+u*16+a)*b*scale*range;
      const x=mix(px[j],px[j+1],k)+nx[j]*dist;
      const y=mix(py[j],py[j+1],k)+ny[j]*dist;
      if(x< -6*unit||x>w+6*unit||y< -6*unit||y>h+6*unit)continue;
      const alpha=(.53+.4*sin(a-time*1.7))*(1-b*.43)*fade*amp;
      const size=(.62+r*1.25)*unit*(1+lab*.2);
      ctx.globalAlpha=min(1,alpha);
      ctx.fillRect(x,y,size,size);
      if(r>.76)gleam(ctx,x,y,6*unit,alpha*.74);
    }
    for(let i=0;i<10;i++){
      const s=(i*.1035+time*.04)%1*steps;
      const j=floor(s),k=s-j;
      const x=mix(px[j],px[j+1],k), y=mix(py[j],py[j+1],k);
      const a=(.75+.27*sin(i*23+time))*fade*amp*spread;
      gleam(ctx,x,y,17*unit,a);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(-nx[j],ny[j]));
      ctx.scale(3,.36);
      gleam(ctx,0,0,13*unit,a*.95);
      ctx.restore();
      gleam(ctx,x,y,52*unit,a*.61);
    }
    ctx.globalAlpha=1;
  }

  const widths=[[10,2.4,.85],[35,15,4,1.45,.82,.66]];
  const opacity=[[.065,.153,.46],[.055,.097,.23,.69,.42,.34]];
  // At rest only the four glints move. Clear their previous pixel bounds
  // with a little antialiasing margin, even at fractional device scales.
  const glints=new Int32Array(4*4);
  let fullClear=true;
  function restGlint(i,joint,r,alpha,sx,sy){
    const {X:x,Y:y}=joint;
    glints[i]=floor((x-r)*sx)-2;
    glints[i+1]=floor((y-r)*sy)-2;
    glints[i+2]=Math.ceil(2*r*sx)+5;
    glints[i+3]=Math.ceil(2*r*sy)+5;
    gleam(air,x,y,r,alpha);
  }
  function drawWake(view, pose, joints) {
    const {w,h,dt,time} = view;
    const heat=pose.energy, speed=max(pose.accent*.72,heat);
    const scale=min(1.5,max(.62,min(w,h)/800));
    const sx=wake.width/w,sy=wake.height/h;
    air.setTransform(1,0,0,1,0,0);
    if(fullClear)air.clearRect(0,0,wake.width,wake.height);
    else for(let i=0;i<glints.length;i+=4)air.clearRect(glints[i],glints[i+1],glints[i+2],glints[i+3]);
    air.setTransform(sx,0,0,sy,0,0);
    air.globalCompositeOperation='lighter';
    const a=joints.tail1,b=joints['tail-1'];
    fullClear=!!(speed>.022||embers.length||trails[0].length||trails[1].length||trails[2].length);
    if(!fullClear){
      const r=scale*(13+16*heat);
      restGlint(0,joints.tip1,r,.34+.14*sin(time*2)+heat*.52,sx,sy);
      restGlint(4,joints['tip-1'],r,.34+.14*sin(time*2+1)+heat*.52,sx,sy);
      restGlint(8,a,scale*(14+12*heat),.22+.18*sin(time*2)+heat*.4,sx,sy);
      restGlint(12,b,scale*(10+11*heat),.23+.16*cos(time*2)+heat*.42,sx,sy);
      air.globalAlpha=1;
      return;
    }
    // Short glints follow the two real wingtips. A longer, calmer stream follows the keel.
    for(let i=0;i<3;i++){
      const points=trails[i],main=i===2,life=main?.436:.123;
      const tip=i===0?joints.tip1:joints['tip-1'];
      const x=main?mix(pose.x,(a.X+b.X)*.5,.43):tip.X;
      const y=main?mix(pose.y,(a.Y+b.Y)*.5,.43):tip.Y;
      while(points.length && time-points[0].t>life)points.shift();
      if(speed>.022){
        const prev=points.at(-1);
        if(!prev||time-prev.t>.0005){
          points.push({x,y,t:time,speed});
          const count=min(32,Math.ceil((main?635:204)*dt*speed));
          for(let k=0;k<count&&embers.length<650;k++){
            const f=k/count;
            const xx=prev?mix(prev.x,x,f):x,yy=prev?mix(prev.y,y,f):y;
            const a=random()*tau,d=(14+random()*110)*speed*scale;
            const p=retired.pop()||{};
            p.x=xx;p.y=yy;p.vx=d*cos(a);p.vy=d*sin(a);p.start=time;
            p.life=(main?.26:.12)+random()*.36;
            p.size=(random()**3*9+1.6)*scale;p.brightness=main?.94:.56;
            embers.push(p);
          }
        }
      }
      if(points.length>1){
        const n=points.length;
        // Taper both ends as the stream dissolves. Quadratic segments avoid hard joints on slow displays.
        const passes=widths[+main],alpha=opacity[+main];
        air.lineCap='round';air.lineJoin='round';
        for(let j=0;j<passes.length;j++){
          const p=points[n-1];
          air.globalAlpha=alpha[j]*p.speed*max(0,1-(time-p.t)/life);
          air.strokeStyle=j<2?'#246bff':j===3?'#def6ff':'#77bcff';
          air.lineWidth=passes[j]*scale;
          air.beginPath();
          let x0,y0;
          for(let k=0;k<n;k++){
            const a=points[k];
            const u=(time-a.t)/life;
            const wiggle=(j<2?0:(j-2))*scale*sqrt(u)*sin(5*j+u*5+time*6);
            const x1=a.x+wiggle*2,y1=a.y+wiggle*4-u*u*scale*11;
            if(!k)air.moveTo(x1,y1);
            else air.quadraticCurveTo(x0,y0,(x1+x0)*.5,(y1+y0)*.5);
            x0=x1;y0=y1;
          }
          air.lineTo(x0,y0);air.stroke();
        }
        for(let k=0;k<n;k++){
          const p=points[k],f=1-(time-p.t)/life;
          gleam(air,p.x,p.y,(main?18:12)*scale,f*f*p.speed*.26);
        }
      }
      if(!main)gleam(air,x,y,scale*(13+16*heat),.34+.14*sin(time*2+i)+heat*.52);
    }
    gleam(air,a.X,a.Y,scale*(14+12*heat),.22+.18*sin(time*2)+heat*.4);
    gleam(air,b.X,b.Y,scale*(10+11*heat),.23+.16*cos(time*2)+heat*.42);
    // Compact in one pass so repeated flights reuse the same particles
    // without splicing the list, while keeping the original draw order.
    let live=0;
    for(let i=0;i<embers.length;i++){
      const p=embers[i];
      if(time-p.start>p.life)retired.push(p);
      else embers[live++]=p;
    }
    embers.length=live;
    for(let i=live-1;i>=0;i--){
      const p=embers[i],elapsed=time-p.start;
      gleam(air,p.x+p.vx*elapsed,p.y+p.vy*elapsed+16*elapsed*elapsed,p.size,p.brightness*(1-elapsed/p.life));
    }
    air.globalAlpha=1;
  }
  function reset(){for(const list of trails)list.length=0;embers.length=0;fullClear=true;}
  return {to,drawSky,drawWake,reset};
}
