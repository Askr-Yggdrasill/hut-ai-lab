// Articulated origami hummingbird. Local X runs from beak to tail, Z from wing to wing.
// The neutral camera also defines UVs on the crystal atlas. All animation is in model space.
function createHummingbird(canvas, atlas) {
  const {sin, cos, sqrt, PI, max, min, abs} = Math;
  const rad = PI / 180;
  const vertices = [], tris = [], joints = {};
  const system = (pitch, yaw, bank) => {
    const c = cos(pitch), s = sin(pitch), h = cos(yaw), g = sin(yaw), k = cos(bank), j = sin(bank);
    return [c*h, c*g*j-s*k, c*g*k+s*j, s*h, s*g*j+c*k, s*g*k-c*j, -g, h*j, h*k];
  };
  const ref = system(34*rad, 15*rad, 18*rad);
  function bind(u, v, span) {
    const x = u-580, y = v-530, z = (span-ref[2]*x-ref[5]*y)/ref[8];
    return [ref[0]*x+ref[3]*y+ref[6]*z, ref[1]*x+ref[4]*y+ref[7]*z, span];
  }
  function point(u, v, span = 0, side = 1, bone = 'body', flex = 0, uv) {
    const [x,y,z] = bind(u,v,span);
    const p = {x,y,z:z*side, side, bone, flex, u:(uv?.[0]??u)/1402, v:(uv?.[1]??v)/1122};
    vertices.push(p);
    return p;
  }
  const face = (a,b,c) => tris.push({a,b,c});
  const strip = (a,b,c,d) => {face(a,b,c);face(a,c,d);};
  // Crown, chin, sternum and keel share a spine. The side ridges close the volume.
  const beak = point(17,244,0,1,'head',1);
  const dorsal = [[324,318],[418,296],[488,311],[551,418],[622,458],[738,546],[825,696]];
  const belly = [[319,350],[373,417],[414,504],[459,618],[604,718],[719,759],[825,696]];
  const flank = [[330,335,24],[431,324,60],[424,375,86],[539,527,119],[619,564,135],[724,636,76],[825,696,0]];
  const neckWeight = [1,1,.88,.18,0,0,0];
  const top = dorsal.map(([x,y],i)=>point(x,y,0,1,'head',neckWeight[i]));
  const low = belly.map(([x,y],i)=>point(x,y,0,1,'head',neckWeight[i]));
  const shoulder = bind(555,512,89);
  const neck = bind(505,441,0);
  const rump = bind(738,699,0);
  joints.beak = beak;
  for (const sign of [-1,1]) {
    const flankSide = flank.map(([x,y,z],i)=>point(x,y,z,sign,'head',neckWeight[i]));
    face(beak,top[0],flankSide[0]);
    face(beak,flankSide[0],low[0]);
    for (let i=0;i<6;i++) {
      strip(top[i], top[i+1], flankSide[i+1], flankSide[i]);
      strip(low[i], low[i+1], flankSide[i+1], flankSide[i]);
    }

    // Each primary has an independent folded ridge and a delayed wrist response.
    // Columns give the leading edge, vane tip and trailing notch of each blade.
    const fingers = [
      [[892,319,347],[1371,20,615],[1280,233,530],[1000,327,395]],
      [[905,351,339],[1370,220,520],[1217,384,448],[964,402,362]],
      [[870,408,299],[1202,406,432],[1068,524,344],[884,501,269]],
      [[805,488,238],[1014,553,315],[966,596,289],[840,587,221]],
      [[753,555,195],[880,616,242],[849,644,227],[725,609,165]]
    ];
    const pin = (arr,flex,uv) => point(...arr, sign, 'wing', flex, uv);
    const root = pin([537,520,105],.015);
    const leading = pin([627,477,105],.07);
    const elbow = pin([616,557,148],.13);
    const wrist = pin([752,562,206],.28);
    const knuckle = pin([883,378,314],.48);
    face(leading,root,elbow);
    strip(leading,elbow,wrist,knuckle);
    face(root,leading,knuckle);
    const bases = [leading,elbow,elbow,elbow,elbow];
    let last;
    for (let k=0;k<fingers.length;k++) {
      const [a,b,c,d] = fingers[k];
      const flex = 1 - k*.145;
      const lead = pin(a, flex*.56), tip = pin(b,flex), notch = pin(c,flex*.83), inner = pin(d,flex*.57);
      const ridge = pin([b[0]*.59+a[0]*.41-18,b[1]*.59+c[1]*.41,b[2]*.59+a[2]*.41+24],flex*.78);
      face(bases[k],lead,ridge);
      face(lead,tip,ridge);
      face(tip,notch,ridge);
      face(notch,inner,ridge);
      face(inner,bases[k],ridge);
      if (last) strip(bases[k],last[0],last[1],lead);
      last=[inner,notch];
      if (!k) joints['tip'+sign]=tip;
    }
    face(elbow, wrist, last[0]);
    // A pair of long folded streamers, with two shorter coverts above the tail base.
    const tail = (u,v,z,weight,uv) => point(u,v,z,sign,'tail',weight,uv);
    const t0=tail(687,660,12,0);
    const t1=tail(760,612,20,.08,[806,708]);
    const t2=tail(843,771,75,.32,[860,763]);
    const t3=tail(754,778,42,.2,[781,791]);
    const t4=tail(941,842,141,.49,[944,829]);
    const tip=tail(1324,1018,327,1,[1316,1024]);
    strip(t0,t1,t2,t3);
    const fold=tail(1107,902,259,.72,[1111,904]);
    face(t1,tip,fold);face(fold,tip,t4);face(t1,fold,t4);
    face(t4,tip,t3);face(t1,t4,t2);face(t2,t4,t3);
    const shortTip=tail(950,873,104,.6,[923,935]);
    face(t0,t3,shortTip);face(t0,t2,shortTip);
    joints['tail'+sign]=tip;
  }
  // Midline feather completes the fork at the root.
  face(point(702,669),point(762,779),point(850,804,0,1,'tail',.38,[818,780]));

  function place(p, matrix, pose, facing) {
    let {x,y,z,side,flex} = p;
    if (p.bone==='wing') {
      const ax=shoulder[0], ay=shoulder[1], az=shoulder[2];
      const phase=pose.phase-.69*flex;
      const beat=.5-.5*cos(phase);
      const lift=(1-pose.energy)*max(0,-side*facing);
      const stroke=beat*(.73*pose.energy+(1-.73*pose.energy)*beat*(.45+.55*beat));
      const flap=pose.flap*(.04+stroke)*(1-.18*lift)+pose.raise-.088*lift;
      const angle=-flap + .085*sin(phase)*flex - pose.curl*flex;
      const sweep=(.085*sin(phase-.5) + pose.fold)*flex;
      const dy=y-ay, dz=z*side-az, dx=x-ax;
      const ca=cos(angle), sa=sin(angle), cs=cos(sweep), ss=sin(sweep);
      const length=dz*ca+dy*sa;
      y=ay+dy*ca-dz*sa;
      x=ax+dx*cs+length*ss;
      z=side*(az+length*cs-dx*ss);
    } else if (p.bone==='tail') {
      const wag=pose.tail*flex, c=cos(wag), s=sin(wag);
      const dx=x-rump[0], dy=y-rump[1];
      x=rump[0]+dx*c-dy*s;
      y=rump[1]+dy*c+dx*s;
      z=z*pose.fan+pose.rudder*flex;
    } else if (p.bone==='head' && flex) {
      const nod=pose.nod*flex, c=cos(nod), s=sin(nod);
      const dx=x-neck[0],dy=y-neck[1];
      x=neck[0]+dx*c-dy*s;
      y=neck[1]+dy*c+dx*s;
    }
    const xx=matrix[0]*x+matrix[1]*y+matrix[2]*z;
    const yy=matrix[3]*x+matrix[4]*y+matrix[5]*z;
    const zz=matrix[6]*x+matrix[7]*y+matrix[8]*z;
    const scale=pose.scale*4900/(4900-zz);
    p.X=pose.x+xx*scale;
    p.Y=pose.y+yy*scale;
    p.Z=zz;
  }

  const vertexShader = `
    precision highp float;
    attribute vec4 position;
    attribute vec2 uv;
    attribute vec3 normal, edge;
    uniform vec2 resolution;
    uniform float clock;
    varying vec3 dist;
    varying vec4 tex, light;
    void main(){
      gl_Position=vec4(position.xy/resolution*vec2(2.,-2.)+vec2(-1.,1.), -position.z/2500.,1.);
      // Reflect on the moving facet, not the atlas. Flipping the normal leaves the ray unchanged.
      vec3 eye=normalize(vec3((.5-uv)*.36,1.));
      float front=dot(eye,normal);
      vec3 ray=2.*front*normal-eye;
      float grazing=1.-abs(front);
      float angle=clock*.36;
      vec3 sky=vec3(.55+.23*cos(angle),.68,.22*sin(angle));
      float tilt=dot(ray,sky);
      // A second sample sees through the cut to a displaced internal facet.
      tex=vec4(uv,uv+ray.xy*vec2(.017,.021));
      light=vec4(grazing*grazing,
        tilt*.86+dot(uv,vec2(.98,.52))+sin(.5*clock)*.23,
        .5+.5*sin(dot(ray,vec3(4.2,-2.2,1.8))+3.*uv.y+angle),
        .5-.5*ray.y);
      dist=edge*position.w;
    }`;
  const fragmentShader = `
    precision highp float;
    uniform sampler2D atlas;
    uniform float intensity, edgeScale;
    varying vec3 dist;
    varying vec4 tex, light;
    void main(){
      vec4 plate=texture2D(atlas,tex.xy,-.32);
      vec4 under=texture2D(atlas,tex.zw);
      vec3 body=mix(vec3(.25,.63,1.),plate.rgb,smoothstep(.04,.88,plate.a));
      float pale=dot(body,vec3(.36,.58,.06));
      float silver=smoothstep(.63,.92,pale);
      float fres=light.x;
      float band=abs(fract(light.y)-.5);
      float facet=1.-smoothstep(.0,.130,band);
      float glint=1.-smoothstep(.0,.025,band);
      float e=min(dist.x,min(dist.y,dist.z))*edgeScale;
      float rim=1.-smoothstep(0.,1.56,e);
      float bevel=(1.-smoothstep(.0,3.8,e))*(1.-rim);
      vec3 spectrum=mix(vec3(.06,.98,1.),vec3(1.,.45,.94),light.z);
      vec3 glass=mix(body,under.rgb,under.a*(.22-.15*silver));
      glass*=mix(vec3(.71,.75,.83),vec3(1.04,1.04,1.04),glass);
      glass+=vec3(.05,.42,.46)*(.23*light.w+.09*fres);
      glass+=spectrum*(.26*bevel+.37*facet+.15*fres+.072*light.w);
      glass=mix(glass,vec3(.91,1.,1.),min(1.,rim*.91+glint*(.29+.22*intensity)));
      // Keep the blue core and the silver cuts dense. The middle tones transmit the sky.
      float depth=1.-smoothstep(.08,.51,pale);
      float alpha=.43+.16*light.w+.30*depth+.34*silver+.21*fres+.13*facet+.37*rim+.1*bevel+.21*glint;
      alpha=clamp(alpha,.0,1.);
      gl_FragColor=vec4(min(glass,vec3(1.))*alpha,alpha);
    }`;
  const count = tris.length * 3;
  const settings={alpha:true,depth:true,antialias:true,premultipliedAlpha:true};
  const gl2=canvas.getContext('webgl2',settings);
  const gl=gl2||canvas.getContext('webgl',settings);
  const data=gl?new Float32Array(count*7):null;
  let program, uniforms, paint;
  function attributes(source, usage, stride, layout) {
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,source,usage);
    for (const [name,dims,offset] of layout) {
      const index=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,dims,gl.FLOAT,false,stride*4,offset*4);
    }
  }
  function setup() {
    if (!gl) return;
    program=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    // UVs and barycentric corners never move. Stream only XYZ, altitude and normal.
    const fixed=new Float32Array(count*5);
    let i=0;
    for (const {a,b,c} of tris) {
      fixed[i]=a.u; fixed[i+1]=a.v; fixed[i+2]=1;
      fixed[i+5]=b.u; fixed[i+6]=b.v; fixed[i+8]=1;
      fixed[i+10]=c.u; fixed[i+11]=c.v; fixed[i+14]=1;
      i+=15;
    }
    attributes(fixed,gl.STATIC_DRAW,5,[['uv',2,0],['edge',3,2]]);
    attributes(data.byteLength,gl.DYNAMIC_DRAW,7,[['position',4,0],['normal',3,4]]);
    uniforms={};
    for(const key of ['resolution','clock','intensity','edgeScale']) uniforms[key]=gl.getUniformLocation(program,key);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    // Filter distant feathers across mip levels. This non-power-of-two atlas
    // must stay single-level on WebGL 1.
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl2?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    if (gl2) gl.generateMipmap(gl.TEXTURE_2D);
  }
  canvas.addEventListener('webglcontextlost', e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',setup);
  setup();

  function corner(i,p,altitude,nx,ny,nz) {
    data[i]=p.X; data[i+1]=p.Y; data[i+2]=p.Z; data[i+3]=altitude;
    data[i+4]=nx; data[i+5]=ny; data[i+6]=nz;
  }
  // A small hovering bird should not clear, multisample and blur a screenful of
  // transparent pixels. Keep projection in full-screen coordinates and move
  // only the drawing-buffer window. Integer backing pixels keep edges aligned.
  let fullW=0,fullH=0,local=false,originX=0,originY=0;
  function viewport(view) {
    if (!fullW) {gl.viewport(0,0,canvas.width,canvas.height);return;}
    const box=extents(),sx=fullW/view.w,sy=fullH/view.h,dpr=window.devicePixelRatio||1;
    // CSS transforms are composited at the actual monitor scale, even when
    // the backing dimensions have been rounded (for example at 125%).
    const cssX=fullW===Math.round(view.w*dpr)?dpr:sx, cssY=fullH===Math.round(view.h*dpr)?dpr:sy;
    const left=box.left*sx,right=box.right*sx,top=box.top*sy,bottom=box.bottom*sy;
    const side=Math.ceil(min(fullW,fullH)*.61);
    // Hysteresis keeps a wingbeat or an interrupted flight from resizing the
    // drawing buffer every frame. A full-size flight can always take over.
    local=max(right-left,bottom-top)<side*(local?.94:.57);
    const w=local?side:fullW, h=local?side:fullH;
    const resize=originX<0||canvas.width!==w||canvas.height!==h;
    if (resize) {
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      canvas.style.width=local?w/cssX+'px':'';
      canvas.style.height=local?h/cssY+'px':'';
    }
    if (resize||left<originX+5||top<originY+5||right>originX+w-5||bottom>originY+h-5) {
      originX=local?max(0,min(fullW-w,Math.round((left+right-w)/2))):0;
      originY=local?max(0,min(fullH-h,Math.round((top+bottom-h)/2))):0;
      canvas.style.transform=local?'translate3d('+originX/cssX+'px,'+originY/cssY+'px,0)':'';
    }
    gl.viewport(-originX,originY+h-fullH,fullW,fullH);
  }
  function drawGL(view,pose) {
    let i=0;
    for(const {a,b,c} of tris) {
      const dx=b.X-a.X,dy=b.Y-a.Y,dz=(b.Z-a.Z)*pose.scale;
      const ex=c.X-a.X,ey=c.Y-a.Y,ez=(c.Z-a.Z)*pose.scale;
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const len=sqrt(nx*nx+ny*ny+nz*nz)||1, area=abs(nz);
      const x=nx/len, y=ny/len, z=nz/len;
      const fx=dx-ex,fy=dy-ey;
      corner(i,a,area/sqrt(max(1,fx*fx+fy*fy)),x,y,z);
      corner(i+7,b,area/sqrt(max(1,ex*ex+ey*ey)),x,y,z);
      corner(i+14,c,area/sqrt(max(1,dx*dx+dy*dy)),x,y,z);
      i+=21;
    }
    viewport(view);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.resolution,view.w,view.h);
    gl.uniform1f(uniforms.clock,view.time);
    gl.uniform1f(uniforms.intensity,pose.energy);
    gl.uniform1f(uniforms.edgeScale,max(.85,min(3,2.25*(fullW||canvas.width)/view.w,.64/pose.scale)));
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
    gl.drawArrays(gl.TRIANGLES,0,count);
  }

  // Only the fallback needs CPU-side texture transforms. Invert each UV basis
  // once, then reuse it while the projected corners turn with the bird.
  function prepareFace({a,b,c}) {
    const x=a.u*1402,y=a.v*1122,u=b.u*1402-x,v=b.v*1122-y,r=c.u*1402-x,s=c.v*1122-y;
    const det=u*s-v*r;
    const inv=abs(det)>.01?1/det:0;
    // The transparent fringe of the atlas crosses the outermost feathers.
    const tint=a.bone==='wing' && max(a.u,b.u,c.u)>.8;
    return {a,b,c,x,y,s:s*inv,v:v*inv,u:u*inv,r:r*inv,inv,tint,depth:0};
  }
  const fallback=gl?null:tris.map(prepareFace);
  function drawCPU(view,pose) {
    paint ||= canvas.getContext('2d');
    const ctx=paint;
    ctx.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
    ctx.clearRect(0,0,view.w,view.h);
    ctx.lineJoin='round';
    ctx.strokeStyle='#deffff';
    ctx.lineWidth=max(.52,min(1.15,pose.scale*2));
    ctx.fillStyle='#8ddfff';
    for (const t of fallback) t.depth=t.a.Z+t.b.Z+t.c.Z;
    fallback.sort((a,b)=>a.depth-b.depth);
    for (const {a,b,c,x,y,u,v,r,s,inv,tint} of fallback) {
      const dx=b.X-a.X,dy=b.Y-a.Y,dz=(b.Z-a.Z)*pose.scale;
      const ex=c.X-a.X,ey=c.Y-a.Y,ez=(c.Z-a.Z)*pose.scale;
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const fres=1-abs(nz)/(sqrt(nx*nx+ny*ny+nz*nz)||1);
      ctx.beginPath(); ctx.moveTo(a.X,a.Y); ctx.lineTo(b.X,b.Y); ctx.lineTo(c.X,c.Y); ctx.closePath();
      if (tint) {ctx.globalAlpha=.39;ctx.fill();}
      ctx.globalAlpha=.69+.21*fres;
      if (inv) {
        const m=dx*s-ex*v,n=dy*s-ey*v,k=ex*u-dx*r,l=ey*u-dy*r;
        ctx.save(); ctx.clip();
        ctx.transform(m,n,k,l,a.X-m*x-k*y,a.Y-n*x-l*y);
        ctx.drawImage(atlas,0,0);
        ctx.restore();
      } else ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function project(pose) {
    const matrix=system(pose.pitch,pose.yaw,pose.bank);
    const facing=cos(pose.yaw);
    for (const p of vertices) place(p,matrix,pose,facing);
  }
  function render(view,pose) {
    project(pose);
    if (gl) drawGL(view,pose); else drawCPU(view,pose);
    return joints;
  }
  // Use the actual projected extremities to plan a smooth dolly before each turn.
  function extents(){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const p of vertices){
      left=min(left,p.X); top=min(top,p.Y);
      right=max(right,p.X); bottom=max(bottom,p.Y);
    }
    return {left,top,right,bottom};
  }
  render.bounds=pose=>{project(pose);return extents();};
  if(gl)render.resize=(w,h)=>{
    fullW=w;fullH=h;
    originX=originY=-1;
  };
  return render;
}
