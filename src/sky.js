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
  let path = [], pathFrom = [], pathGoal = [], pathTime = 0, field = 0;
  let work=0;
  let trails = [[],[],[]], embers=[];
  const steps=174;

  function curve(control,u){
    const i=min(control.length-2,floor(u*(control.length-1)));
    const a=control[max(i-1,0)],b=control[i],d=control[i+1],e=control[min(i+2,control.length-1)];
    const t=u*(control.length-1)-i;
    return [0,1].map(j => b[j]+.5*t*((d[j]-a[j])+t*((2*a[j]-5*b[j]+4*d[j]-e[j])+t*(3*(b[j]-d[j])+e[j]-a[j]))));
  }
  function strand(page,variant,u,portrait) {
    if (page===1) {
      const a=u*tau;
      if(variant===2) {
        const ring=curve([[.096,.187],[.243,.161],[.485,.414],[.748,.71],[.678,.751],
          [.395,.498],[.165,.483],[.046,.617],[.18,.666],[.568,.493],[.872,.26],
          [.951,.314],[.785,.451],[.418,.474],[.105,.31],[.096,.187]],u);
        return portrait?[.5+(ring[0]-.5)*.981,.416+(ring[1]-.44)*.769]:ring;
      }
      if(variant===1) return curve([[-.09,.38],[.205,.282],[.46,.479],[.582,.467],[.823,.332],[1.12,.291]],u);
      return portrait?curve([[-.14,.519],[-.02,.481],[.142,.386],[.228,.36]],u)
        :curve([[-.13,.32],[-.008,.351],[.136,.413],[.227,.439],[.139,.434],[.088,.474],[-.08,.592]],u);
    }
    const desktop=[
      [[-.05,.88],[.12,.842],[.31,.754],[.49,.706],[.63,.606],[.87,.515],[1.014,.391],[.934,.351],[.773,.39],[.918,.284],[1.08,.085]],
      [],
      [[-.1,.898],[.111,.846],[.253,.821],[.412,.785],[.56,.766],[.742,.691],[.894,.59],[.958,.468],[.914,.377],[.82,.316]],
      [[1.04,-.06],[.96,.11],[.77,.28],[.64,.48],[.76,.52],[.98,.34],[1.13,.09]],
      [[-.1,.67],[.23,.52],[.44,.46],[.58,.26],[.45,.33],[.67,.12]]
    ];
    const phone=[
      [[-.1,.74],[.18,.687],[.42,.617],[.705,.567],[.948,.507],[.975,.473],[.716,.48],[.882,.327],[1.11,.135]],
      [],
      [[-.15,.89],[.25,.78],[.79,.69],[1.07,.48],[.95,.31],[.73,.215]],
      [[1.1,.27],[.85,.43],[.54,.62],[.76,.71],[1.02,.6],[1.24,.49]],
      [[-.06,.43],[.36,.31],[.7,.28],[1.1,.12]]
    ];
    return curve((portrait ? phone : desktop)[page],u);
  }

  function to(page,choice,portrait,snap=false) {
    field=page;work=choice;
    pathGoal=Array.from({length:steps+1},(_,i)=>strand(page,choice,i/steps,portrait));
    if(!path.length||snap) path=pathGoal.map(p=>[...p]);
    pathFrom=path.map(p=>[...p]);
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
    const amount=portrait?103:192;
    for(let i=0;i<amount;i++){
      const [u,v,r,a]=sparkles[i];
      const t=time*(.4+r*.5)+a;
      const x=w*u+sin(t*.4)*6,y=h*v*.87+cos(t*.7)*5;
      ctx.globalAlpha=.1+(.35+.23*sin(t))*r;
      ctx.fillStyle='#99c9ff';
      const size=(r*r+.23)*min(1.5,scale/630+.45);
      ctx.fillRect(x,y,size,size);
      if (r>.89) gleam(ctx,x,y,5+r*3,.32+.22*cos(t*1.7));
    }
    pathTime=min(1,pathTime+dt*(pose.energy>.1?.76:1.08));
    const p=reduced?1:pathTime*pathTime*(3-2*pathTime);
    for(let i=0;i<=steps;i++) {
      const k=i/steps;
      const q=path[i];
      q[0]=mix(pathFrom[i][0],pathGoal[i][0],p);
      q[1]=mix(pathFrom[i][1],pathGoal[i][1],p);
      px[i]=q[0]*w + sin(time*.42+k*9)*scale*.009*(field===1?sin(PI*k):1);
      py[i]=q[1]*h + sin(time*.56+k*11)*scale*.01*(field===1?sin(PI*k):1);
      if (field===2&&i>steps-14){
        const lock=(i-steps+14)/14;
        px[i]=mix(px[i],pose.x,lock**3);py[i]=mix(py[i],pose.y,lock**3);
      }
    }
    for(let i=0;i<=steps;i++) {
      const a=i>0?i-1:field===1&&work===2?steps-1:0, b=i<steps?i+1:field===1&&work===2?1:steps;
      const dx=px[b]-px[a],dy=py[b]-py[a],l=sqrt(dx*dx+dy*dy)||1;
      nx[i]=-dy/l;ny[i]=dx/l;
    }
    const fade=1-.81*pose.energy;
    const amp=field===1?[portrait?.36:.59,.15,.48][work]:field===2?1.22:field===4?.57:1;
    ctx.lineJoin='round';
    ctx.lineCap='round';
    const unit=min(1.7,max(.7,scale/910));
    const strands=portrait?18:25;
    for(let j=-3;j<strands;j++) {
      ctx.beginPath();
      const phase=j*.95+time*(j%2===0?.44:.65);
      const width=j<0?[55,19,6][3+j]:(j%5?.66:1.22);
      ctx.lineWidth=width*unit;
      ctx.strokeStyle=j<0?'#265dff':j%5?'#4586f6':'#add5ff';
      ctx.globalAlpha=(j<0?.068:j%5?.133:.381)*fade*amp;
      let ox,oy;
      const depth=j<0?0:(.001+.032*(j/strands)**1.65)*scale*(field===1&&work===0?.65:1);
      for(let i=0;i<=steps;i++){
        const u=i/steps;
        const wave=sin(phase+u*(field===1?tau*(2+j%3):11+j*.26)) + .58*cos(u*tau*4+time*.79+phase);
        const shift=wave*depth*(field===2?1.25:1);
        const x=px[i]+nx[i]*shift,y=py[i]+ny[i]*shift;
        if(!i)ctx.moveTo(x,y);
        else if(i===steps)ctx.lineTo(x,y);
        else ctx.quadraticCurveTo(ox,oy,(x+ox)*.5,(y+oy)*.5);
        ox=x;oy=y;
      }
      ctx.stroke();
    }
    for (let i=0;i<steps;i++) gleam(ctx,px[i],py[i],40*unit,.054*fade*amp);
    const dots=field===1&&work===0?720:portrait?1450:field===2?seed.length:1960;
    ctx.fillStyle='#dff5ff';
    for(let i=0;i<dots;i++){
      const [u,a,b,r,m]=seed[i];
      const s=(u+time*(.022+m*.012))%1*steps;
      const j=floor(s),k=s-j;
      const dist=sin(time*.83+u*16+a)*b*scale*(field===2?.083:.058);
      const x=mix(px[j],px[j+1],k)+nx[j]*dist;
      const y=mix(py[j],py[j+1],k)+ny[j]*dist;
      const alpha=(.53+.4*sin(a-time*1.7))*(1-b*.43)*fade*amp;
      const size=(.62+r*1.25)*unit*(field===2?1.2:1);
      ctx.globalAlpha=min(1,alpha);
      ctx.fillRect(x,y,size,size);
      if(r>.76)gleam(ctx,x,y,6*unit,alpha*.74);
    }
    for(let i=0;i<10;i++){
      const s=(i*.1035+time*.04)%1*steps;
      const j=floor(s),k=s-j;
      const x=mix(px[j],px[j+1],k), y=mix(py[j],py[j+1],k);
      const a=(.75+.27*sin(i*23+time))*fade*amp*(field===1&&work===0?.65:1);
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

  function drawWake(view, pose, joints) {
    const {w,h,dt,time} = view;
    const heat=pose.energy, speed=max(pose.accent*.72,heat);
    const scale=min(1.5,max(.62,min(w,h)/800));
    air.setTransform(wake.width/w,0,0,wake.height/h,0,0);
    air.clearRect(0,0,w,h);
    air.globalCompositeOperation='lighter';
    const a=joints.tail1,b=joints['tail-1'];
    const keel={X:mix(pose.x,(a.X+b.X)*.5,.43),Y:mix(pose.y,(a.Y+b.Y)*.5,.43)};
    // Short glints follow the two real wingtips. A longer, calmer stream follows the keel.
    [joints.tip1,joints['tip-1'],keel].forEach(({X:x,Y:y},i)=>{
      const points=trails[i],main=i===2,life=main?.436:.123;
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
            embers.push({x:xx,y:yy,vx:d*cos(a),vy:d*sin(a),start:time,life:(main?.26:.12)+random()*.36,
              size:(random()**3*9+1.6)*scale,brightness:main?.94:.56});
          }
        }
      }
      if(points.length>1){
        const n=points.length;
        // Taper both ends as the stream dissolves. Quadratic segments avoid hard joints on slow displays.
        const passes=main?6:3;
        air.lineCap='round';air.lineJoin='round';
        for(let j=0;j<passes;j++){
          const width=(main?[35,15,4,1.45,.82,.66]:[10,2.4,.85])[j]*scale;
          const opacity=(main?[.055,.097,.23,.69,.42,.34]:[.065,.153,.46])[j];
          const p=points[n-1];
          air.globalAlpha=opacity*p.speed*max(0,1-(time-p.t)/life);
          air.strokeStyle=j<2?'#246bff':j===3?'#def6ff':'#77bcff';
          air.lineWidth=width;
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
    });
    gleam(air,a.X,a.Y,scale*(14+12*heat),.22+.18*sin(time*2)+heat*.4);
    gleam(air,b.X,b.Y,scale*(10+11*heat),.23+.16*cos(time*2)+heat*.42);
    for(let i=embers.length-1;i>=0;i--){
      const p=embers[i],elapsed=time-p.start;
      if(elapsed>p.life){embers.splice(i,1);continue;}
      gleam(air,p.x+p.vx*elapsed,p.y+p.vy*elapsed+16*elapsed*elapsed,p.size,p.brightness*(1-elapsed/p.life));
    }
    air.globalAlpha=1;
  }
  function reset(){trails=[[],[],[]];embers=[];}
  return {to,drawSky,drawWake,reset};
}
