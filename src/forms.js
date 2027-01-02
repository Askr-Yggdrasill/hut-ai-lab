// Parametric surfaces for the gallery. Each sheet is built once, before any deformation.
// Curves have an implicit root at the common light source. The three rails form a curled blade.
function sculptureMesh(mode, coarse=false) {
  const grids=[],sparks=[],curves=[];
  const {cos,sin,PI}=Math;
  let vertexCount=0,faceCount=0;
  let seed=7741;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function grid(cols,rows,kind,id,fn,freckles=.03,kCorner=false){
    if(coarse){cols=Math.ceil(cols/3);rows=Math.ceil(rows/4);}
    // Count once before writing the packed buffers. Sample in construction
    // order so the procedural filaments, cells and stars keep their positions.
    grids.push({cols,rows,kind,id,fn});
    if(!coarse)faceCount+=cols*rows*6;
    for(let j=0;j<=rows;j++){
      const line=coarse&&(kind!==3||j===0)?[]:null;
      for(let i=0;i<=cols;i++){
        if(line)line.push(vertexCount*10);
        if((rand()<freckles && i/cols>.065)||(kind===3 && id<7 && kCorner && j===rows/2 && (i===0||i===cols))||(kind===5 && i===cols&&j===0))sparks.push(vertexCount);
        vertexCount++;
      }
      if(line)curves.push(line);
    }
  }
  // Coordinates in the flower's local 3D studio space, relative to the heart of the flower.
  function silk(rails,id,kind=0) {
    const sample=(rail,t,k)=>3*(1-t)**2*t*rail[k]+3*(1-t)*t*t*rail[k+3]+t**3*rail[k+6];
    // A column shares three cubic-curve samples across every row.
    const cols=coarse?33:99;
    const samples=new Float64Array((cols+1)*9);
    for(let i=0;i<=cols;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){
      samples[9*i+3*j+k]=sample(rails[j],i/cols,k);
    }
    grid(99,65,kind,id,(u,v,data,start,i)=>{
      const x=2*v-1;
      for(let k=0;k<3;k++){
        const p=i*9+k,l=samples[p],m=samples[p+3],r=samples[p+6];
        data[start+k]=m+.5*x*(r-l)+x*x*(.5*(l+r)-m);
      }
    },.084);
  }
  if(mode===0){
    const petals=[
      // Folded petals behind the core.
      [[-25,-215,-30, -226,-301,-160, -405,-205,-127],
       [-67,-139,-112,-295,-142,-292,-425,-147,-222],
       [-134,-56,-22,-351,-246,-66,-358,-99,-139]],
      [[ 43,-161,-146, 60,-348,-201,-118,-312,-40],
       [-54,-167,-167,-79,-349,-110,-210,-266,-86],
       [  4,-229,-20,-230,-278,45,-238,-217,70]],
      [[-101,-74,50, -48,-350,-150, 59,-330,-114],
       [119,-80,63,184,-444,-164,280,-307,-66],
       [107,-120,40,134,-232,180,288,-167,62]],
      [[108,-129,69,391,-355,20,528,-156,-80],
       [134,-45,-19,585,-224,-110,522,20,106],
       [80,93,54,423,-22,148,454,102,99]],
      [[190,-109,-27,491,-36,145,329,219,60],
       [156,57,-70,358,92,180,264,309,40],
       [78,141,64,170,185,230,188,299,100]],
      [[141,112,160,65,203,147,-60,208,155],
       [-9,189,156,-160,270,206,-207,292,130],
       [-175,33,106,-336,225,166,-276,246,113]],
      [[-148,-58,-83,-485,-55,-16,-585,177,77],
       [-96,108,38,-489,41,128,-501,238,84],
       [-71,129,118,-321,216,110,-362,158,150]],
      // A pair of twisting, pointed lips. The last one reaches towards the moving beak.
      [[110,-19,103,365,-229,154,538,-174,110],
       [205,-28,206,309,-169,231,543,-176,104],
       [192,123,112,338,-175,196,538,-170,113]],
      [[-134,20,111,-203,-173,113,-387,-26,61],
       [-153,141,188,-233,-49,210,-387,-26,61],
       [-67,176,118,-258,26,110,-387,-26,61]]
    ];
    petals.forEach((p,i)=>silk(p,i));
    // Fine filaments rise from the centre in front of the silk.
    for(let n=0;n<23;n++){
      const x=rand()*192-136,y=-30-108*rand(),z=rand()*74;
      const sway=sin(n);
      grid(45,2,5,n,(u,v,data,start)=>{
        data[start]=x*u*u+u*23*sway+1.38*(v-.5);
        data[start+1]=y*(1-(1-u)**2)+u*u*8*sway;
        data[start+2]=z*u;
      },.012);
    }
  }else if(mode===1){
    grid(270,183,2,0,(u,v,data,start)=>{
      const a=u*2*PI;
      data[start]=v*cos(a);
      data[start+2]=v*sin(a);
    },.095);
    const fans=[
      [[-120,-312,20,-411,-464,-100,-1048,-108,-59],
       [-168,-102,-97,-318,-552,60,-986,-42,90],
       [-367,-68,80,-597,-351,-52,-985,-97,-46]],
      [[24,-188,38,-317,-326,-166,26,-611,-110],
       [-163,-209,90,-103,-336,-13,-58,-595,-170],
       [-132,-129,-22,-257,-197,3,-137,-516,-55]],
      [[235,-159,-102,617,-426,-24,1053,-54,-78],
       [420,-26,-73,489,-522,-30,1037,-39,150],
       [390,-22,0,681,-395,-112,1001,-26,-78]]
    ];
    fans.forEach((p,i)=>silk(p,i,1));
  }else{
    // Translucent shells, cut edges and floating cells share the same pivot.
    // Rails between corresponding vertices keep the exploded view legible.
    const cage=(id,size,offset,detail)=>{
      // Detached cells tumble on different local axes. Their edges and faces stay joined.
      const ca=cos(id*1.459),sa=sin(id*1.459),cb=cos(id*.732),sb=sin(id*.732);
      const depth=.52+.43*sin(id);
      function transform(data,start,k,r,s,t,vector=false){
        let x=k===0?r:k===1?s:t, y=k===0?s:k===1?t:r, z=k===0?t:k===1?r:s;
        if(id>=7){
          const rotated=x*ca-y*sa;
          y=x*sa+y*ca;
          x=rotated*cb-z*sb;
          z=(rotated*sb+z*cb)*depth;
        }
        data[start]=vector?x:offset[0]+x*size;
        data[start+1]=vector?y:offset[1]+y*size;
        data[start+2]=vector?z:offset[2]+z*size;
      }
      for(let k=0;k<3;k++)for(const x of [-1,1])for(const y of [-1,1]){
        grid(detail,detail===1?1:6,3,id,(u,v,data,start)=>{
          transform(data,start,k,x,y,u*2-1);
          transform(data,start+7,k,0,0,1,true);
        },.011,k===0);
      }
      if(coarse)return;
      for(let k=0;k<3;k++)for(const side of [-1,1]){
        const n=detail===1?1:14;
        grid(n,n,4,id,(u,v,data,start)=>{
          transform(data,start,k,u*2-1,v*2-1,side);
        },detail===1?0:.025);
      }
    };
    const sizes=[1,.744,.538,.369,.243,.15,.086];
    sizes.forEach((size,i)=>cage(i,size,[0,0,0],56));
    if(!coarse)for(let i=0;i<6;i++){
      for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
        const line=[x,y,z],p=line.map(v=>v*sizes[i]),q=line.map(v=>v*sizes[i+1]);
        grid(14,1,6,i,(u,v,data,start)=>{
          data.set(p,start);data.set(q,start+7);
        },0);
      }
    }
    for(let n=0;n<62;n++){
      const theta=rand()*2*PI, lat=(rand()-.5)*2.14;
      const r=1.11+rand()*1.14;
      cage(7+n,.012+rand()**3*.074,[cos(theta)*cos(lat)*r,sin(lat)*r*.87,sin(theta)*cos(lat)*r],1);
    }
  }
  const data=new Float32Array(vertexCount*10);
  const indices=new Uint32Array(faceCount+sparks.length);
  indices.set(sparks,faceCount);
  let index=0,offset=0;
  for(const {cols,rows,kind,id,fn} of grids){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++,index++){
      const u=i/cols,v=j/rows,start=index*10;
      fn(u,v,data,start,i);
      data[start+3]=u; data[start+4]=v; data[start+5]=id; data[start+6]=kind;
      if(!coarse&&i&&j){
        const a=index-cols-2,b=a+1,c=index-1;
        indices[offset++]=a;indices[offset++]=c;indices[offset++]=b;
        indices[offset++]=b;indices[offset++]=c;indices[offset++]=index;
      }
    }
  }
  return {data,faces:indices.subarray(0,faceCount),sparks:indices.subarray(faceCount),curves};
}

// One tessellated surface pass, with a second draw that lights up selected vertices.
const exhibitVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 base;
layout(location=1) in vec4 info;
layout(location=2) in vec3 axis;
uniform vec2 resolution,center,extent,hand,beak;
uniform float time,px,open,impulse,spread,link;
uniform vec3 events[4];
uniform bool dust;
out vec4 st;
out vec4 shine;
out vec3 position;
out vec2 screen;
const float pi=3.14159265359;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
float hash(float n){return fract(sin(n*147.45)*413.263);}
vec3 cage(vec3 p,float i){
  float d=i<7.?i/6.:.5+.45*sin(i);
  float a=.78+.125*sin(.48*time+d*2.)+hand.x*.37;
  a+=.07*sin(3.*d+time*.27)+spread*(.2+d*1.39);
  p.xz=turn(a)*p.xz;
  p.yz=turn(.522+.14*hand.y+.085*sin(time*.62+3.*d))*p.yz;
  p.xy=turn(.29+.081*sin(time*.48+d*3.)+spread*(d-.4))*p.xy;
  p*=1.+abs(spread)*.46*d;
  p.x+=spread*(d-.45)*2.25;
  p.y+=sin(time*.53+3.*d)*.039;
  return p;
}
void main(){
  st=info;
  float u=info.x,v=info.y,i=info.z,mat=info.w;
  float seed=hash(float(gl_VertexID));
  float phase=hash(i+34.)*6.28;
  vec3 p=base;
  vec2 target;
  float h=0.,blink=0.;
  float reveal=1.-open;
  if(mat<1.5||(mat>4.5&&mat<5.5)){
    // Pressure travels from the base of each petal to the free, ruffled edge.
    bool plume=mat>.5&&mat<1.5;
    float f=time*(plume?.73:.55)+phase;
    float tip=i>7.5&&mat<.5?pow(u,3.1):0.;
    float flutter=sin(12.*v+4.*u+f)+.46*sin(23.*v-5.*u-f*.87)+.23*sin(46.*v+u*9.+f*.5);
    float ripple=sin(v*17.+f*1.2+u*6.);
    float current=sin(4.*u-f+v*3.);
    float d=(u-impulse*1.3)*4.;
    float reach=exp(-d*d);
    float affinity=exp(-length(p.xy/vec2(600.,420.)-hand)*2.2);
    float flex=(mat>4.5?0.:1.)*pow(u,1.38)*(1.-tip)*(i>6.5&&i<7.5?(1.-pow(u,5.)):1.);
    float tilt=plume?.13:.24;
    p.z+=flex*(flutter*52.+current*39.+ripple*27.);
    p.y+=flex*(flutter*8.+current*25.+sin(f+u*5.)*11.)+sin(v*9.+u*8.+f)*18.*sin(pi*u)*(mat>4.5?0.:1.);
    p.x+=flex*(ripple*7.+cos(time*.65+phase+u*1.8)*15.);
    p.z+=sin(u*3.+f)*u*41.+reach*48.*u;
    p.xz=turn(hand.x*tilt+.07*sin(.73*time+phase))*p.xz;
    p.yz=turn(-hand.y*tilt-.09*cos(.65*time+phase))*p.yz;
    p.xy=turn(.045*sin(time*.44+phase+2.*u)+reveal*(.8+u*.84))*p.xy;
    p.xy*=1.+.047*sin(f+u)+.09*affinity-.047*hand.y+.061*reach;
    p*=open*(1.-reveal*.18*cos(phase));
    p.xy*=2100./(2100.-p.z);
    target=center+p.xy*extent/(plume?vec2(1050.,224.):vec2(1.));
    vec2 goal=beak+vec2(1.-u,0.)*16.;
    target=mix(target,goal,tip*link);
    h=plume?.43:mat>4.5?1.:.34+.31*cos(7.*v+f+u*3.)+.15*sin(phase);
    blink=reach*.53+affinity*.42;
  }else if(mat<2.5){
    float a=u*2.*pi;
    float wave=1.26*time;
    float r=v*(1.+.11*sin(a*3.+wave*.36+v*7.)+.073*cos(a*5.-v*3.+wave));
    p.x=cos(a)*r; p.z=sin(a)*r;
    p.y=v*(.042*sin(4.*a-wave+v*16.)+.078*cos(3.*a+v*13.+wave*1.45)+.04*sin(a*2.-v*33.+wave));
    p.y+=.015*sin(v*77.-wave*2.)*smoothstep(.02,.39,v);
    p.y+=.033*hand.x*p.x-.02*hand.y*p.z;
    p*=open;
    target=center+vec2(p.x*extent.x,(p.z+p.y)*extent.y)*1./(1.-p.z*.165);
    for(int k=0;k<4;k++){
      vec3 e=events[k];
      float age=e.z;
      if(age>=1.29)continue;
      vec2 d=(target-e.xy)/resolution;
      float offset=length(vec2(d.x,d.y*2.1))-.68*age;
      float ring=exp(-184.*offset*offset)*(1.-smoothstep(.1,1.29,age));
      target.y+=sin(71.*offset)*ring*resolution.y*.0092;
      blink+=ring*(.103+.101*cos(offset*71.));
    }
    h=.5+.5*cos(3.*a+v*19.-wave);
  }else{
    p=cage(p,i)*open;
    bool rail=mat>5.5;
    vec3 other=rail?cage(axis,i+1.)*open:p;
    if(rail)p=mix(p,other,u);
    float near=16./(16.-p.z);
    target=center+p.xy*near*extent;
    if(mat<3.5||rail){
      vec3 along=rail?(other-cage(base,i)*open):(cage(base+axis*.1,i)*open-p);
      vec2 edge=normalize(along.xy+along.z*p.xy/(16.-p.z)+vec2(.00001));
      vec2 normal=vec2(-edge.y,edge.x);
      float width=rail?.007:i<6.5?(.071-.0074*i):.006;
      target+=normal*(v-.5)*max(vec2(1.3),width*extent*near);
    }
    h=.56+.22*p.z;
    blink=.67*pow(max(0.,cos(u*6.-time*2.+i+base.y)),12.);
  }
  position=p;
  if(dust){
    float twinkle=.5+.5*sin(1.6*time+seed*84.+phase);
    float size=1.2+seed*seed*4.2+13.*pow(seed,13.);
    if(mat>2.5&&mat<3.5)size=(i<6.5&&min(u,1.-u)<.001&&abs(v-.5)<.01)?48.-i*6.25:3.1;
    if(mat>4.5)size=7.;
    if(mat<2.5)target+=vec2(cos(phase+seed*113.+time),sin(seed*121.+time*.61))*pow(seed,4.)*22.;
    gl_PointSize=max(1.,size*px*(.72+.37*twinkle));
    blink=twinkle;
  }else gl_PointSize=1.;
  float gain=open;
  if(mat>.5&&mat<1.5)gain*=.14+.86*smoothstep(.03,.225,target.y/resolution.y);
  if(mat>2.5&&mat<4.5&&i>6.5){
    float t=target.y/resolution.y;
    gain*=smoothstep(.082,.186,t)*(1.-smoothstep(.64,.732,t))*(.43+.58*hash(i+15.));
  }
  screen=target/resolution;
  shine=vec4(h,blink,seed,gain);
  gl_Position=vec4(target/resolution*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;

const exhibitFragment=`#version 300 es
precision highp float;
in vec4 st,shine;
in vec3 position;
in vec2 screen;
uniform vec2 resolution;
uniform vec3 events[4];
out vec4 col;
uniform bool dust;
uniform float time,px;
float hash(float n){return fract(sin(n*147.45)*413.263);}
float thread(float x,float width){
  float d=abs(fract(x)-.5);
  float aa=clamp(fwidth(x)*.62,.01,.85);
  return 1.-smoothstep(width-aa,width+aa,d);
}
void main(){
  float u=st.x,v=st.y,i=st.z,m=st.w;
  float clock=time*.67+i*2.;
  vec3 blue=vec3(.102,.246,.98);
  vec3 violet=vec3(.82,.36,.94);
  vec3 cyan=vec3(.041,.97,.9);
  vec3 pearl=vec3(.69,.875,1.);
  vec3 tint=m<.5?mix(blue,violet,clamp(shine.x*.88,0.,1.)):mix(blue,cyan,smoothstep(.21,.86,shine.x));
  vec3 light;
  if(dust){
    float r=length(gl_PointCoord*2.-1.);
    float dotLight=1.-smoothstep(.01,.34,r);
    float glow=pow(max(0.,1.-r),3.);
    if(m>2.5&&m<3.5&&i<6.5){
      tint=mix(vec3(.45,.68,1.),vec3(1.,.66,.41),shine.z);
      dotLight=1.-smoothstep(0.,.156,r);
      if(min(u,1.-u)<.001&&abs(v-.5)<.01){
        vec2 q=gl_PointCoord*2.-1.;
        float a=atan(q.y,q.x)+.33+.12*sin(clock);
        float rays=pow(abs(cos(a*3.)),18.)*(1.-smoothstep(.01,.92,r));
        glow=pow(max(0.,1.-r),5.)+rays*.48;
        tint=vec3(1.,.6,.34);
      }
    }
    light=(pearl*dotLight+mix(tint,pearl,.46)*glow*.87)*(.57+.85*shine.y);
  }else if(m<1.5){
    bool plume=m>.5;
    float foldLine=sin(u*6.-clock*.2+v*10.)+.71*sin(u*12.+v*13.-clock*.53);
    float l=v*(plume?85.:79.)+.34*foldLine+.131*sin(u*21.+v*36.-clock);
    float streak=hash(floor(l)+i*513.);
    float hair=thread(l,.056)*(.15+streak*1.08);
    float beam=pow(.5+.5*cos(u*6.-time*1.4+streak*21.),3.);
    float shineLine=thread(l*.36+u*.18,.029)*(.23+.77*beam);
    float spine=thread(v*5.+.18*foldLine+u*.14,.022)*pow(.5+.5*sin(l*.14+clock+u*3.),3.);
    vec3 normal=normalize(cross(dFdx(position),dFdy(position)));
    float fold=pow(max(0.,1.-abs(normal.z)),2.);
    float sides=min(v,1.-v)/max(.00001,fwidth(v));
    float end=(1.-u)/max(.00001,fwidth(u));
    float rim=exp(-.84*min(sides,end));
    float band=.5+.5*cos(v*12.-u*4.+clock);
    float density=.073+.058*band+.348*hair+.256*shineLine+.147*spine+.545*fold;
    density+=.118*pow(max(1.-u,0.),4.)+rim*.88;
    density+=.164*exp(-.093*min(sides,end))*(.51+.49*band);
    if(plume)density*=.67;
    float gleam=pow(band,9.)*(.13+.13*sin(clock+u*5.));
    tint=mix(tint,pearl,min(.75,.64*fold+.32*rim+gleam+.15*shine.y));
    vec3 rimTint=mix(pearl,vec3(1.,.54,.94),.5+.5*sin(clock+u*4.));
    light=(tint*density+pearl*(.081*hair+.39*rim)+rimTint*(.135*spine+.046*shineLine))*(1.+shine.y*.48);
  }else if(m<2.5){
    float fade=1.-smoothstep(.74,1.,v);
    float a=6.283185*u;
    float ripple=thread(v*72.-time*.48,.058);
    float crest=thread(v*7.-time*.23+.32*sin(a*3.+time*.6+v*9.),.012);
    float sync=pow(max(0.,cos(v*34.+a*2.-time*1.8)),9.);
    float spec=.5+.5*sin(a*7.+v*16.-time*.85);
    float edge=pow(clamp(fwidth(v)*42.,0.,1.),2.);
    float power=.031+.183*ripple+.43*crest+.231*edge+shine.y*.74+.64*sync*(.31+.62*spec);
    float glimmer=0.;
    for(int k=0;k<4;k++){
      vec3 e=events[k];
      if(e.z>1.29)continue;
      vec2 d=(screen-e.xy/resolution)*vec2(1.,2.1);
      float t=length(d)-.68*e.z;
      float width=max(.0019,fwidth(v)*.33);
      float fringe=exp(-abs(t)/width)+.46*exp(-abs(t+.047)/(width*.71));
      glimmer+=(fringe+.097*exp(-abs(t)*54.))*(1.-smoothstep(.14,1.29,e.z));
    }
    light=(tint*power+pearl*(.48*crest+.099*sync+shine.y*.24)+pearl*.375*exp(-v*14.)+
      vec3(.54,1.,.92)*glimmer*.88)*fade;
  }else if(m<3.5){
    float k=abs(2.*v-1.);
    vec3 beam=mix(vec3(.18,.38,1.),vec3(.86,.82,1.),.41+.43*sin(clock+u*2.));
    float glint=thread(13.*v+.22*sin(6.*u+time),.09);
    float edge=.6*exp(-8.*k)+.47*exp(-26.*(1.-k))+.068*(1.-k);
    float node=pow(max(0.,1.-min(u,1.-u)*2.),14.);
    light=i<6.5?beam*(.079+.121*glint+edge+shine.y*.23)+vec3(1.,.67,.4)*node*.36:mix(beam,pearl,.46)*.72;
  }else if(m<4.5){
    vec3 n=normalize(cross(dFdx(position),dFdy(position)));
    float grazing=pow(1.-abs(n.z),2.);
    vec2 p=vec2(u,v)-.5;
    float edge=.5-max(abs(p.x),abs(p.y));
    float nearEdge=exp(-edge*23.);
    float diagonal=p.x-.28*p.y+.25*sin(p.y*3.+clock*.35);
    float caustic=pow(max(0.,cos(diagonal*6.+time*.44+n.x*9.)),18.);
    float shineLine=thread(diagonal*32.+n.y,.034)*nearEdge;
    float film=.022+.072*grazing+.047*nearEdge+.044*caustic+.023*shineLine;
    vec3 glass=mix(vec3(.125,.292,1.),vec3(.46,.59,1.),.5+.5*n.x);
    float hair=thread(diagonal*72.+p.x*7.,.031);
    light=glass*film*(i>6.5?2.03:1.)+pearl*.29*exp(-edge*210.);
    light+=mix(glass,pearl,.39)*hair*(caustic+.5*nearEdge)*.118;
  }else if(m<5.5){
    light=vec3(.77,.56,1.)*(.49+.21*sin(time+i))*smoothstep(.24,.67,u);
  }else{
    float traveling=pow(max(0.,cos(u*4.+i*1.9+time*2.)),11.);
    light=mix(vec3(.36,.62,1.),vec3(1.,.66,.4),traveling)*(.19+traveling*.7)*(1.-i*.103);
  }
  if(m>2.5&&m<4.5&&i<6.5)light*=1.-.14*i;
  col=vec4(light*shine.w*.63,1.);
}`;
