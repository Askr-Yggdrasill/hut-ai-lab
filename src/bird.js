// Articulated origami hummingbird. Local X runs from beak to tail, Z from wing to wing.
// The neutral camera also defines UVs on the crystal atlas. All animation is in model space.
function createHummingbird(canvas, atlas) {
  const {sin, cos, hypot, PI, max, min, abs} = Math;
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
  const face = (a,b,c,edge=1) => tris.push({a,b,c,edge});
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

  function place(p, matrix, pose) {
    let {x,y,z,side,flex} = p;
    if (p.bone==='wing') {
      const ax=shoulder[0], ay=shoulder[1], az=shoulder[2];
      const phase=pose.phase-.69*flex;
      const beat=.5-.5*cos(phase);
      const far=side*cos(pose.yaw);
      const lift=(1-pose.energy)*max(0,-far);
      const stroke=beat*(.73*pose.energy+(1-.73*pose.energy)*beat*(.45+.55*beat));
      const flap=pose.flap*(.04+stroke)*(1-.18*lift)+pose.raise-.088*lift;
      const angle=-flap + .085*sin(phase)*flex - pose.curl*flex;
      const sweep=(.085*sin(phase-.5) + pose.fold)*flex;
      const dy=y-ay, dz=z*side-az, dx=x-ax;
      const length=dz*cos(angle)+dy*sin(angle);
      y=ay + dy*cos(angle)-dz*sin(angle);
      x=ax + dx*cos(sweep)+length*sin(sweep);
      z=side*(az+length*cos(sweep)-dx*sin(sweep));
    } else if (p.bone==='tail') {
      const wag=pose.tail*flex;
      const dx=x-rump[0], dy=y-rump[1];
      x=rump[0]+dx*cos(wag)-dy*sin(wag);
      y=rump[1]+dy*cos(wag)+dx*sin(wag);
      z=z*pose.fan+pose.rudder*flex;
    } else if (p.bone==='head' && flex) {
      const nod=pose.nod*flex;
      const dx=x-neck[0],dy=y-neck[1];
      x=neck[0]+dx*cos(nod)-dy*sin(nod);
      y=neck[1]+dy*cos(nod)+dx*sin(nod);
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
    attribute vec3 xyz;
    attribute vec2 uv;
    attribute vec3 normal, edge;
    uniform vec2 resolution;
    varying vec3 n, dist;
    varying vec2 tex;
    void main(){
      gl_Position=vec4(xyz.xy/resolution*vec2(2.,-2.)+vec2(-1.,1.), -xyz.z/2500.,1.);
      n=normal; tex=uv; dist=edge;
    }`;
  const fragmentShader = `
    precision highp float;
    uniform sampler2D atlas;
    uniform float clock, intensity, edgeScale;
    varying vec3 n, dist;
    varying vec2 tex;
    void main(){
      vec4 plate=texture2D(atlas,tex);
      vec3 color=mix(vec3(.39,.63,1.),plate.rgb,smoothstep(.04,.88,plate.a));
      vec3 eye=normalize(vec3((tex-.5)*.6,1.));
      vec3 r=reflect(-eye,normalize(n));
      float fres=pow(1.-abs(dot(eye,normalize(n))),2.);
      float beam=dot(r,vec3(.55,.26,.43))+tex.x*.84+tex.y*.39;
      float caustic=pow(.5+.5*cos(beam*12.+clock*1.58),13.);
      float iridescence=.5+.5*sin(11.*r.y+tex.x*12.+clock);
      vec3 pearl=mix(vec3(.25,.65,1.),vec3(.87,.58,1.),iridescence);
      float e=min(dist.x,min(dist.y,dist.z));
      float rim=exp(-e*edgeScale*1.1);
      color *= .95+.11*n.z;
      color += pearl*(.18*fres + caustic*(.08+intensity*.15));
      color += (.46*rim + .028*exp(-e*.1))*vec3(.83,.92,1.);
      gl_FragColor=vec4(color,1.);
    }`;
  const data = new Float32Array(tris.length * 3 * 11);
  const gl = canvas.getContext('webgl', {alpha:true,depth:true,antialias:true,premultipliedAlpha:true});
  let program, buffer, uniforms, paint;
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
    buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    for (const [name,dims,offset] of [['xyz',3,0],['uv',2,3],['normal',3,5],['edge',3,8]]) {
      const index=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,dims,gl.FLOAT,false,44,offset*4);
    }
    uniforms={};
    for(const key of ['resolution','clock','intensity','edgeScale']) uniforms[key]=gl.getUniformLocation(program,key);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  }
  canvas.addEventListener('webglcontextlost', e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',setup);
  setup();

  function drawGL(view,pose) {
    let i=0;
    for(const {a,b,c} of tris) {
      const dx=b.X-a.X,dy=b.Y-a.Y,dz=(b.Z-a.Z)*pose.scale;
      const ex=c.X-a.X,ey=c.Y-a.Y,ez=(c.Z-a.Z)*pose.scale;
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const len=hypot(nx,ny,nz)||1, area=abs(nz);
      for (const p of [a,b,c]) {
        data[i++]=p.X;data[i++]=p.Y;data[i++]=p.Z;
        data[i++]=p.u;data[i++]=p.v;
        data[i++]=nx/len;data[i++]=ny/len;data[i++]=nz/len;
        data[i++]=p===a ? area/max(1,hypot(dx-ex,dy-ey)) : 0;
        data[i++]=p===b ? area/max(1,hypot(ex,ey)) : 0;
        data[i++]=p===c ? area/max(1,hypot(dx,dy)) : 0;
      }
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.resolution,view.w,view.h);
    gl.uniform1f(uniforms.clock,view.time);
    gl.uniform1f(uniforms.intensity,pose.energy);
    gl.uniform1f(uniforms.edgeScale,max(.85,min(3,.64/pose.scale)));
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
    gl.drawArrays(gl.TRIANGLES,0,tris.length*3);
  }

  // Software projection for browsers without WebGL. Same mesh, joints and camera.
  function drawCPU(view) {
    paint ||= canvas.getContext('2d');
    const c=paint;
    c.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
    c.clearRect(0,0,view.w,view.h);
    for (const t of tris) t.depth=t.a.Z+t.b.Z+t.c.Z;
    tris.sort((a,b)=>a.depth-b.depth);
    for (const {a,b,c:p} of tris) {
      const u=(b.u-a.u)*1402,v=(b.v-a.v)*1122,r=(p.u-a.u)*1402,s=(p.v-a.v)*1122;
      const det=u*s-v*r;
      c.beginPath();c.moveTo(a.X,a.Y);c.lineTo(b.X,b.Y);c.lineTo(p.X,p.Y);c.closePath();
      c.fillStyle='#92bbff';c.fill();
      if(abs(det)>.01) {
        const m=((b.X-a.X)*s-(p.X-a.X)*v)/det;
        const n=((b.Y-a.Y)*s-(p.Y-a.Y)*v)/det;
        const k=((p.X-a.X)*u-(b.X-a.X)*r)/det;
        const l=((p.Y-a.Y)*u-(b.Y-a.Y)*r)/det;
        c.save();c.clip();
        c.transform(m,n,k,l,a.X-m*a.u*1402-k*a.v*1122,a.Y-n*a.u*1402-l*a.v*1122);
        c.drawImage(atlas,0,0);c.restore();
      }
      c.strokeStyle='#daeaff9e';c.lineWidth=.9;c.stroke();
    }
  }
  function project(pose) {
    const matrix=system(pose.pitch,pose.yaw,pose.bank);
    for (const p of vertices) place(p,matrix,pose);
  }
  function render(view,pose) {
    project(pose);
    if (gl) drawGL(view,pose); else drawCPU(view);
    return joints;
  }
  // Use the actual projected extremities to plan a smooth dolly before each turn.
  render.bounds=pose=>{
    project(pose);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const p of vertices){
      left=min(left,p.X); top=min(top,p.Y);
      right=max(right,p.X); bottom=max(bottom,p.Y);
    }
    return {left,top,right,bottom};
  };
  return render;
}
