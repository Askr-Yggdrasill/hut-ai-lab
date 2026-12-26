// A small additive renderer with two scales of optical bloom shared by the three works.
function galleryGL(gl,canvas) {
  function program(vertex,fragment){
    const result=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,src);gl.compileShader(s);
      gl.attachShader(result,s);gl.deleteShader(s);
    }
    gl.linkProgram(result);
    // Queue all three programs together so the GPU can link them while we create the mesh.
    let uniforms;
    return ()=>{
      if(!uniforms){
        if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result));
        uniforms={};
        const count=gl.getProgramParameter(result,gl.ACTIVE_UNIFORMS);
        for(let i=0;i<count;i++){
          const key=gl.getActiveUniform(result,i).name;
          uniforms[key.split('[')[0]]=gl.getUniformLocation(result,key);
        }
      }
      gl.useProgram(result);
      return uniforms;
    };
  }
  const surface=program(exhibitVertex,exhibitFragment);
  const vertex=`#version 300 es
  out vec2 uv;
  void main(){
    uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0.,1.);
  }`;
  const blur=program(vertex,`#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D picture;
  uniform vec2 stepSize;
  out vec4 color;
  void main(){
    vec2 a=stepSize*1.384615,b=stepSize*3.230769;
    color=texture(picture,uv)*.227027;
    color+=(texture(picture,uv+a)+texture(picture,uv-a))*.316216;
    color+=(texture(picture,uv+b)+texture(picture,uv-b))*.070270;
  }`);
  const composite=program(vertex,`#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D scene,halo,haze;
  uniform vec2 center,contact,aspect;
  uniform float power,link;
  uniform vec3 tone;
  out vec4 frag;
  void main(){
    vec3 a=texture(scene,uv).rgb;
    vec3 b=texture(halo,uv).rgb;
    vec3 c=texture(haze,uv).rgb;
    vec2 p=vec2(uv.x,1.-uv.y);
    float d=length((p-center)*aspect),e=length((p-contact)*aspect);
    vec3 v=1.38*a+.89*b+.94*c;
    v/=1.+max(0.,max(max(v.r,v.g),v.b)-.76)*.51;
    v+=tone*(exp(-d*21.)*.64+exp(-d*118.));
    v+=link*tone*(exp(-e*46.)*.45+exp(-e*146.));
    frag=vec4(v*power,1.);
  }`);
  const models=[];
  function model(id){
    if(models[id])return models[id];
    const {data,faces,sparks}=sculptureMesh(id);
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(const [k,n,offset] of [[0,3,0],[1,4,3],[2,3,7]]){
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k,n,gl.FLOAT,false,40,offset*4);
    }
    const indices=new Uint32Array(faces.length+sparks.length);
    indices.set(faces);indices.set(sparks,faces.length);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return models[id]={vao,count:faces.length,dots:sparks.length};
  }
  const plates=[1,3,3,12,12].map(d=>{
    const fb=gl.createFramebuffer(),tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return {fb,tex,d,w:0,h:0};
  });
  function target(i){
    const p=plates[i];
    if(!p){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,p.fb);
    const w=Math.ceil(canvas.width/p.d),h=Math.ceil(canvas.height/p.d);
    if(p.w!==w||p.h!==h){
      p.w=w;p.h=h;
      gl.bindTexture(gl.TEXTURE_2D,p.tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,p.tex,0);
    }
    gl.viewport(0,0,w,h);
  }
  function source(i,unit,where){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,plates[i].tex);
    gl.uniform1i(where,unit);
  }
  function soften(i,j,dx,dy){
    target(j);
    const u=blur();
    source(i,0,u.picture);
    gl.uniform2f(u.stepSize,dx/plates[j].w,dy/plates[j].h);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function draw(s){
    const {w,h,id,center,extent,hand:pos,events,time,spread,reveal,beak,link,impulse}=s;
    const geom=model(id);
    target(0);
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    const u=surface();
    gl.uniform2f(u.resolution,w,h);
    gl.uniform2fv(u.center,center);gl.uniform2fv(u.extent,extent);
    gl.uniform2fv(u.hand,pos);gl.uniform2fv(u.beak,beak);
    gl.uniform1f(u.time,time);gl.uniform1f(u.open,reveal);
    gl.uniform1f(u.link,link);
    gl.uniform1f(u.px,canvas.width/w*Math.max(.63,Math.min(1.6,Math.min(w,h)/876)));
    gl.uniform1f(u.spread,spread);gl.uniform1f(u.impulse,impulse);
    gl.uniform3fv(u.events,events);
    gl.bindVertexArray(geom.vao);
    gl.uniform1i(u.dust,0);gl.drawElements(gl.TRIANGLES,geom.count,gl.UNSIGNED_INT,0);
    gl.uniform1i(u.dust,1);gl.drawElements(gl.POINTS,geom.dots,gl.UNSIGNED_INT,4*geom.count);
    gl.bindVertexArray(null);gl.disable(gl.BLEND);
    soften(0,1,1,0);soften(1,2,0,1);
    soften(2,3,1.27,0);soften(3,4,0,1.27);
    target(-1);
    const f=composite();
    source(0,0,f.scene);source(2,1,f.halo);source(4,2,f.haze);
    gl.uniform2f(f.center,center[0]/w,center[1]/h);
    gl.uniform2f(f.contact,beak[0]/w,beak[1]/h);
    gl.uniform2f(f.aspect,w/Math.min(w,h),h/Math.min(w,h));
    gl.uniform1f(f.link,link);
    gl.uniform1f(f.power,reveal*[.94,1,1.016][id]);
    gl.uniform3fv(f.tone,[[1,.49,.82],[.28,1,1],[1,.77,.49]][id]);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {draw,model};
}

// Software rendering shares the same control points and interaction model.
// Draw translucent strips between adjacent curves and place sparks on their vertices.
function galleryCPU(canvas){
  const c=canvas.getContext('2d');
  const models=[];
  const model=i=>models[i] ||= sculptureMesh(i,true);
  const {cos,sin,PI,min,max,exp}=Math;
  const turn=(x,y,t)=>[x*cos(t)-y*sin(t),y*cos(t)+x*sin(t)];
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=64;
  const pen=sprite.getContext('2d');
  const g=pen.createRadialGradient(32,32,0,32,32,32);
  ['#fff','#fff1fc','#adcaffac','#6790ff2d','#6771ff00'].forEach((color,i)=>g.addColorStop([0,.077,.173,.41,1][i],color));
  pen.fillStyle=g;pen.fillRect(0,0,64,64);

  function draw(s){
    const {w,h,id,center,extent,hand,events,time,spread,reveal,beak,link,impulse}=s;
    const {data,curves}=model(id);
    const [cx,cy]=center;
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    c.clearRect(0,0,w,h);
    if(!reveal)return;
    c.globalCompositeOperation='lighter';
    c.lineJoin='round';
    const unit=max(.58,min(1.8,min(w,h)/875));
    function gleam(x,y,size,power){
      const r=size*unit;
      c.globalAlpha=min(1,reveal*power);c.drawImage(sprite,x-r,y-r,2*r,2*r);
    }
    function stroke(color,width,alpha) {
      c.lineWidth=width*unit;
      c.globalAlpha=min(1,alpha*reveal);
      c.strokeStyle=color;
      c.stroke();
    }
    let prev;
    const a=hand[0]*.25,b=-hand[1]*.24;
    for(const line of curves){
      const head=line[0],i=data[head+5],kind=data[head+6],v=data[head+4];
      const box=kind===3,pond=kind===2,filament=kind===5;
      const phase=time*.61+i*1.37;
      const row=new Float32Array(line.length*2);
      const d=i<7?i/6:.5+.45*sin(i);
      const roll=.29+.081*sin(time*.48+d*3)+spread*(d-.4);
      const yaw=.78+.14*sin(time*.48+d*2)+hand[0]*.37+spread*d;
      const bank=.52+hand[1]*.13+.11*sin(time*.67+d*3);
      for(let j=0;j<line.length;j++){
        const k=line[j],u=data[k+3];
        let x=data[k],y=data[k+1],z=data[k+2],r=1;
        if(box){
          [x,z]=turn(x,z,yaw);[y,z]=turn(y,z,bank);[x,y]=turn(x,y,roll);
          x+=spread*(d-.45)*2.25;
          r=16/(16-z);
        }else if(pond){
          const angle=u*2*PI;
          const radius=v*(1+.117*sin(angle*3+time*.46+v*7)+.073*cos(angle*5-v*3+time));
          x=cos(angle)*radius;z=sin(angle)*radius;
          y=z+.076*v*sin(angle*4-time+v*14)+.034*sin(v*49-time);
          r=1/(1-z*.17);
          for(let n=0;n<events.length;n+=3){
            const age=events[n+2];
            if(age>=1.29)continue;
            const dx=(x*extent[0]*r+cx-events[n])/w;
            const dy=(y*extent[1]*r+cy-events[n+1])/h;
            const delta=Math.hypot(dx,dy*2.1)-age*.68;
            y+=.049*sin(71*delta)*exp(-184*delta*delta)*max(0,1-age);
          }
        }else{
          const force=exp(-((u-impulse*1.3)**2)*16);
          let f=u*(filament?.18:1);
          y+=f*(sin(13*v+4*u+phase)*12+sin(phase+u*3)*22);
          z+=f*(sin(17*v+4*u+phase)*44+force*46);
          [x,z]=turn(x,z,a+.065*sin(.77*time+i));
          [y,z]=turn(y,z,b-.085*cos(.69*time+i));
          [x,y]=turn(x,y,(1-reveal)*(.8+u*.84));
          r=2100/(2100-z)*(1+.041*sin(phase+u)+force*.056);
        }
        x=cx+x*extent[0]*r*reveal/(kind===1?1095:1);
        y=cy+y*extent[1]*r*reveal/(kind===1?225:1);
        if(kind===0&&i===8){x+=(beak[0]-x)*u**3.1*link;y+=(beak[1]-y)*u**3.1*link;}
        row[2*j]=x;row[2*j+1]=y;
      }
      const end=row.length-2;
      if(box&&i>=7&&(row[1]<h*.106||row[1]>h*.717))continue;
      const edge=v===0||v===1;
      const power=pond?.72+.54*sin(24*v-time):box?(i<7?1-.102*i:.46):filament?.45:.56+.44*sin(phase+v*7)**2;
      const color=pond?(sin(18*v+time)>.25?'#3beada':'#457bff'):kind===1?'#54b5ff':box?'#729aff':(i%3?'#9678ff':'#6288ff');
      c.beginPath();
      c.moveTo(row[0],row[1]);
      for(let k=2;k<=end;k+=2)c.lineTo(row[k],row[k+1]);
      if(box){
        const width=i>=7?2.2:14-i*1.55;
        stroke(color,width,power*.117);
        stroke(color,width*.51,power*.17);
        stroke('#c4d3ff',i>=7?1.15:1.65,power*.69);
        if(i<7)gleam(row[0],row[1],20-i*2.1,.52);
        continue;
      }
      stroke(color,pond?8:5,(pond?.15:.116)*power);
      stroke(edge?'#dbefff':color,edge?1.4:.88,power*(edge?.68:.47));
      if(v>0&&prev&&row.length===prev.length&&!filament){
        for(let k=end;k>=0;k-=2)c.lineTo(prev[k],prev[k+1]);
        c.closePath();
        c.fillStyle=color;
        c.globalAlpha=max(0,min(1,(pond?.113:.204)*power*reveal));
        c.fill('evenodd');
      }
      if(!pond&&!filament){
        for(let j=0;j<line.length;j+=4){
          const k=2*j;
          c.beginPath();c.moveTo(row[k],row[k+1]);
          if(prev&&v>0&&prev.length===row.length)c.lineTo(prev[k],prev[k+1]);
          stroke('#dee6ff',.86,power*(k===end?.76:.057));
        }
      }
      for(let j=2;j<line.length;j++){
        const k=line[j];
        if((k*13)%113>14)continue;
        gleam(row[j*2],row[j*2+1],3+5*cos(k)**8,.3+.28*cos(time*1.4+k));
      }
      if(filament)gleam(row[end],row[end+1],6,.54);
      prev=row;
    }
    if(id===1){
      for(let n=0;n<events.length;n+=3){
        const age=events[n+2];
        if(age>=1)continue;
        c.beginPath();c.ellipse(events[n],events[n+1],age*w*.68,age*h*.326,0,0,2*PI);
        stroke('#80ffff',2.1,.63*(1-age));
      }
    }
    if(id===0)gleam(beak[0],beak[1],27,link);
    // Keep the edges of the light sculpture away from typography at both poles.
    const fade=c.createLinearGradient(0,0,0,h);
    for(const [t,color] of [[0,'#0000'],[.065,'#0002'],[.14,'#000'],[.66,'#000'],[.76,'#0000']])fade.addColorStop(t,color);
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='lighter';
    gleam(cx,cy,142,.67);
    gleam(cx,cy,49,.87);
  }
  return {draw,model};
}

function createGallery(canvas,requestFrame){
  const {min,max}=Math;
  let wanted=-1,id=-1,progress=0,render=null,clock=0,changed=-1;
  const field=document.getElementById('fieldwork');
  const pointer=[0,0], hand=[0,0];
  let push=-12,spread=0,drag=null,aim=0;
  const waves=new Float32Array(12);
  for(let j=2;j<waves.length;j+=3)waves[j]=12;
  let gl;
  function init(){
    if(render)return;
    gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false});
    render=gl?galleryGL(gl,canvas):galleryCPU(canvas);
  }
  function to(index,instant){
    wanted=index;
    if(instant){progress=index<0?0:1;id=index;}
    changed=clock;
    drag=null;pointer.fill(0);
    if(index>=0){
      init();
      render.model(index);
      if(id<0)id=index;
      aim=0;
    }
    canvas.hidden=id===-1;
  }
  function warm(view){
    // Pay shader compilation, allocation and the first draw once, before takeoff.
    init();
    if(!gl||gl.isContextLost())return;
    for(let k=0;k<3;k++)render.model(k);
    if(id<0){
      id=0;
      draw({...view,dt:0},{energy:1},{beak:{X:0,Y:0}},true);
      id=-1;
    }
  }
  function draw(view,pose,joints,preparing=false){
    if(id===-1||!render||gl?.isContextLost())return;
    const {w,h,portrait,reduced}=view;
    const dt=view.dt;
    if(!reduced)clock+=dt;
    if(!preparing&&wanted!==id){
      progress=max(0,progress-dt*2.32);
      if(progress===0)id=wanted;
      if(id<0){canvas.hidden=true;return;}
    }else if(!preparing&&progress<1&&clock-changed>.323)progress=min(1,progress+dt*.778);
    const reveal=preparing?1:progress*progress*(3-2*progress);
    const ratio=gl?min(devicePixelRatio*1.19,2.25,Math.sqrt(3350000/(w*h))):min(devicePixelRatio,1.55,Math.sqrt(2180000/(w*h)));
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    const ease=reduced?1:1-Math.exp(-dt*6);
    for(let j=0;j<2;j++)hand[j]+=(pointer[j]-hand[j])*ease;
    spread+=(aim-spread)*ease;
    if(!drag)aim*=Math.exp(-dt*2.28);
    for(let j=2;j<waves.length;j+=3)waves[j]+=dt;
    const narrow=w/h<.68;
    const flower=min(w/(narrow?1408:portrait?1532:1664),h/(portrait?1315:1135));
    const size=min(w*(portrait?.219:.154),h*(portrait?.188:.199));
    const bill=joints.beak;
    const beak=[bill.X,bill.Y];
    const base=portrait?.416:.407;
    const centers=[
      [narrow?.513:portrait?.562:.583,narrow?.442:base],
      [portrait?.479:.514,portrait?.473:.477],
      [portrait?.476:.479,base]
    ];
    const center=[centers[id][0]*w,centers[id][1]*h];
    if(id===1){
      const contact=(1-pose.energy)*reveal*.82;
      center[0]+=contact*(bill.X-center[0]);
      center[1]+=contact*(bill.Y-center[1]);
    }
    const extent=[
      [flower,flower*(narrow?1.61:portrait?1.13:1)],
      [max(w*.74,h*.525),h*(portrait?.184:.219)],
      [size,size]
    ][id];
    const link=reveal*(1-pose.energy)*(wanted===id?1:0);
    render.draw({w,h,id,time:clock,impulse:clock-push,reveal,center,extent,beak,link,hand,spread,events:waves});
  }
  function point(e){
    pointer[0]=2*e.clientX/field.clientWidth-1;
    pointer[1]=2*e.clientY/field.clientHeight-1;
    if(drag)aim=max(-1,min(1,(e.clientX-drag.x)/field.clientWidth*2.6));
    requestFrame();
  }
  field.addEventListener('pointermove',point);
  field.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return;
    point(e);push=clock;
    if(wanted===1){
      waves.copyWithin(3,0,9);
      waves.set([e.clientX,e.clientY,0]);
    }
    if(wanted===2)drag={x:e.clientX};
    field.setPointerCapture(e.pointerId);
  });
  function release(e){
    if(drag&&e.type==='pointerup'&&Math.abs(e.clientX-drag.x)<6)aim=.86;
    drag=null;
    if(e.type!=='pointerup'||e.pointerType==='touch')pointer.fill(0);
    requestFrame();
  }
  for(const type of ['pointercancel','pointerup','pointerleave'])field.addEventListener(type,release);
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{render=null;init();requestFrame();});
  return {to,draw,warm};
}
