/* Glyphs are sampled locally. The display uses additive point sprites with a Canvas 2D fallback. */
function createPlayground(site) {
  const { $, mobile, motion, font, exportImage, announce, compose, trace } = site;
  const section = $('#lab');
  const canvas = $('#particles');
  const input = $('#word');
  const form = $('#words');
  const random = Math.random;
  const pointer = { x: -9999, y: -9999, heat: 0, active: false };
  const pulse = { x: 0, y: 0, start: -10 };
  const props = { w: 0, h: 0, ratio: 1, count: 0, clock: 0, progress: 1 };
  let word = 'HUT', visible = false, frame = 0, last = 0, start = -10;
  let points, renderer;
  // Twenty-four moments of the actual flight form the source of the lettering.
  const ribbon=new Float32Array(48);
  let writing=2;
  const vertex = `
    precision highp float;
    attribute vec4 coords;
    attribute vec4 seeds;
    uniform vec2 viewport;
    uniform vec3 pointer, pulse;
    uniform float ratio, time, progress, scale, writing;
    uniform vec2 ribbon[24];
    varying vec3 hue;
    varying float energy, core;
    void main(){
      float a = seeds.x * 6.283185;
      float q = clamp((progress - .19 * seeds.y) * 1.24, 0., 1.);
      float p = q * q * (3. - 2. * q);
      vec2 dir = vec2(cos(a), sin(a));
      vec2 pos = mix(coords.xy, coords.zw, p);
      float phase = time * (.54 + seeds.z * .86) + a;
      pos += dir * sin(p * 3.14159) * (.08 + seeds.w * .28) * viewport.y;
      float wander = .54 + 6.7 * pow(seeds.y, 6.);
      pos += vec2(cos(phase), sin(phase * 1.24)) * wander * scale;
      float appear=1.;
      if(writing<1.3){
        float birth=.082+.627*coords.z/viewport.x+.107*seeds.w;
        float s=clamp((writing-birth)*2.87,0.,1.);
        vec2 origin=ribbon[int(floor(birth*23.))];
        pos=mix(origin,pos,s*(2.-s))+dir*viewport.y*.076*sin(3.14159*s)*seeds.y;
        appear=smoothstep(0.,.27,s);
      }
      vec2 away = pos - pointer.xy;
      float reach = min(viewport.x, viewport.y) * .17;
      float distance = length(away);
      float push = 1. - smoothstep(0., reach, distance);
      pos += (away / max(distance, 1.) + dir * .4) * push * (.48 + seeds.z) * reach * pointer.z;
      vec2 wave = pos - pulse.xy;
      float dist = length(wave);
      float front = (dist - pulse.z * viewport.x * .74) / max(35., viewport.y * .094);
      float strength = exp(-front * front) * (1. - smoothstep(.12, 1.1, pulse.z));
      pos += (wave / max(1.,dist) + .8 * dir) * strength * reach * .66;
      gl_Position = vec4((pos / viewport * 2. - 1.) * vec2(1., -1.), 0., 1.);
      float star = pow(seeds.z, 21.);
      float twinkle = .68 + .32 * sin(phase * 3.3);
      gl_PointSize = max(2., (6. + 7. * seeds.w + 28. * star) * scale * ratio * (.8 + twinkle * .3));
      core = .064 + .069 * seeds.w + .025 * star;
      energy = appear*((.59 + seeds.w * .44) * (.71 + .41 * twinkle) + strength * .34);
      hue = mix(vec3(.132,.267,1.), vec3(.42,.64,1.), seeds.x);
      hue = mix(hue, vec3(.45,.31,1.), smoothstep(.6,.9, pos.x / viewport.x) * seeds.y);
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 hue;
    varying float energy, core;
    void main() {
      float r = length(gl_PointCoord * 2. - 1.);
      float dotLight = 1. - smoothstep(core * .52, core, r);
      float glow = pow(max(1. - r, 0.), 2.34) * .45;
      vec3 col = (dotLight * (.67 + hue * .7) + hue * glow * 1.46) * energy;
      gl_FragColor = vec4(col, min(1., (dotLight + glow) * energy));
    }`;

  function gpuRenderer(gl) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [key, offset] of [['coords', 0], ['seeds', 16]]) {
      const location = gl.getAttribLocation(program, key);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 32, offset);
    }
    const u = {};
    for (const name of ['ratio','time','progress','scale','viewport','pointer','pulse','writing','ribbon[0]']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    return {
      load() {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
        gl.uniform2f(u.viewport, props.w, props.h);
        gl.uniform1f(u.ratio, props.ratio);
        gl.uniform1f(u.scale, props.scale);
      },
      draw() {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform3f(u.pointer, pointer.x, pointer.y, pointer.heat);
        gl.uniform3f(u.pulse, pulse.x, pulse.y, props.clock - pulse.start);
        gl.uniform1f(u.time, props.clock);
        gl.uniform1f(u.progress, props.progress);
        gl.uniform1f(u.writing,writing);
        if(writing<1.3)gl.uniform2fv(u['ribbon[0]'],ribbon);
        gl.drawArrays(gl.POINTS, 0, props.count);
      }
    };
  }

  function cpuRenderer() {
    const ctx = canvas.getContext('2d');
    const lights = ['#2c6bff','#32baff','#7146ff','#245aff'].map(color => {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const c = sprite.getContext('2d');
      const gradient = c.createRadialGradient(24,24,0,24,24,24);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(.09, '#c3eeffff');
      gradient.addColorStop(.17, color + '82');
      gradient.addColorStop(.4, color + '30');
      gradient.addColorStop(1, color + '00');
      c.fillStyle = gradient;
      c.fillRect(0,0,48,48);
      return sprite;
    });
    return {
      load() {
        ctx.setTransform(props.ratio,0,0,props.ratio,0,0);
        ctx.globalCompositeOperation = 'lighter';
      },
      draw() {
        const {w,h,scale,clock,progress} = props;
        const reach = Math.min(w,h) * .17;
        const age = clock - pulse.start;
        ctx.clearRect(0,0,w,h);
        for (let i = 0; i < points.length; i += 8) {
          const a = points[i+4] * Math.PI * 2, b = points[i+5], c = points[i+6], d = points[i+7];
          const k = Math.min(1,Math.max(0,(progress - .19 * b) * 1.24));
          const p = k * k * (3 - 2 * k);
          const swirl = Math.sin(p * Math.PI) * (.08 + d * .28) * h;
          const phase = clock * (.54 + c * .86) + a;
          const wander = (.9 + 9 * b ** 5) * scale;
          let x = points[i] + (points[i+2]-points[i]) * p + Math.cos(a) * swirl + Math.cos(phase) * wander;
          let y = points[i+1] + (points[i+3]-points[i+1]) * p + Math.sin(a) * swirl + Math.sin(phase * 1.24) * wander;
          if(writing<1.3){
            const birth=.082+.627*points[i+2]/w+.107*d;
            if(writing<=birth)continue;
            const n=Math.floor(birth*23)*2;
            const s=Math.min(1,(writing-birth)*2.87);
            const f=s*(2-s);
            x=ribbon[n]+(x-ribbon[n])*f+Math.cos(a)*b*h*.076*Math.sin(Math.PI*s);
            y=ribbon[n+1]+(y-ribbon[n+1])*f+Math.sin(a)*b*h*.076*Math.sin(Math.PI*s);
          }
          if (pointer.heat > .01) {
            const vx = x - pointer.x, vy = y - pointer.y;
            const distance = Math.sqrt(vx * vx + vy * vy) || 1;
            const push = Math.max(0, 1 - distance / reach) * (.48 + c) * reach * pointer.heat;
            x += (vx / distance + Math.cos(a) * .4) * push;
            y += (vy / distance + Math.sin(a) * .4) * push;
          }
          if (age < 1.1) {
            const vx = x - pulse.x, vy = y - pulse.y, distance = Math.hypot(vx,vy) || 1;
            const force = Math.max(0,1 - Math.abs(distance - age * w * .74) / (h * .12)) * (1.1-age);
            x += (vx / distance + Math.cos(a)) * force * reach * .66;
            y += (vy / distance + Math.sin(a)) * force * reach * .66;
          }
          const size = (6 + d * 7 + 30 * c ** 17) * scale * (1 + .18 * Math.sin(phase * 3.3));
          ctx.globalAlpha = .48 + .5 * d;
          ctx.drawImage(lights[(i >> 3) % 4], x - size / 2, y - size / 2, size, size);
        }
      }
    };
  }

  function sample(animate) {
    const { w, h, count } = props;
    const mask = document.createElement('canvas');
    mask.width = 1040;
    mask.height = 430;
    const pen = mask.getContext('2d', { willReadFrequently: true });
    const latin = /^[A-Za-z0-9 ]+$/.test(word);
    pen.font = latin ? 'italic 400 300px Bodoni, serif' : '600 300px ' + font;
    if(latin)pen.letterSpacing='12px';
    const metrics = pen.measureText(word);
    const boxW = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    const boxH = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const fit = Math.min(1000 / Math.max(1, boxW), 392 / Math.max(1, boxH));
    pen.scale(fit, fit);
    const ox = 12/fit + metrics.actualBoundingBoxLeft, oy = 12/fit + metrics.actualBoundingBoxAscent;
    pen.fillText(word, ox, oy);
    if (latin) {pen.lineWidth = 3.36; pen.strokeText(word, ox, oy);}
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
    const locations = [];
    for (let j = 0; j < pixels.length; j += 4) if (pixels[j+3] > 112) locations.push(j / 4);
    if (!locations.length) return false;
    const narrow = mobile.matches;
    const shear=latin?.19:0, wide=latin?1.11:1;
    const bounds=boxW*wide+shear*boxH;
    const zoom = Math.min(w * (narrow ? .86 : .526) / bounds, h * (narrow ? .205 : .224) / boxH);
    const sx = w * (narrow ? .5 : .485) - bounds * zoom / 2, sy = h * (narrow ? .409 : .429) - boxH * zoom / 2;
    const next = new Float32Array(count * 8);
    const previous = animate && points?.length === next.length;
    for (let i = 0; i < next.length; i += 8) {
      const loc = locations[Math.floor(random() * locations.length)];
      const haze = random() ** (latin ? 5.04 : 10) * Math.min(boxH * zoom * (latin ? .37 : .11), w * .04);
      const heightInGlyph=(Math.floor(loc / mask.width)-12)/fit;
      const px = sx + (((loc % mask.width) - 12) / fit * wide + (boxH-heightInGlyph)*shear) * zoom + (random() - .5) * haze * 2;
      const py = sy + (Math.floor(loc / mask.width) - 12) / fit * zoom + (random() - .5) * haze * 2;
      next[i] = previous ? points[i+2] : px;
      next[i+1] = previous ? points[i+3] : py;
      next[i+2] = px;
      next[i+3] = py;
      for (let j = 4; j < 8; j++) next[i+j] = random();
    }
    points = next;
    const area = boxW * boxH * zoom * zoom * (locations.length / (boxW * boxH * fit * fit));
    props.scale = Math.max(.335, Math.min(1.62, Math.sqrt(area / count) * (latin ? .586 : .406)));
    start = animate && !motion.matches ? props.clock : -10;
    props.progress = start < 0 ? 1 : 0;
    renderer.load();
    describe();
    return true;
  }

  function describe() {
    canvas.setAttribute('aria-label', '由发光粒子组成的 ' + word);
  }
  function prepare() {
    const w = section.clientWidth, h = section.clientHeight;
    if (props.w === w && props.h === h && renderer) return;
    props.w = w;
    props.h = h;
    props.ratio = Math.min((devicePixelRatio || 1)*1.21, 2, Math.sqrt(3900000 / (w * h)));
    canvas.width = Math.round(w * props.ratio);
    canvas.height = Math.round(h * props.ratio);
    if (!renderer) {
      const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
      renderer = gl ? gpuRenderer(gl) : cpuRenderer();
      props.gpu = Boolean(gl);
    }
    props.count = Math.floor(Math.max(3250, Math.min(props.gpu ? 42800 : 6600, w * h / (props.gpu ? 40 : 180))));
    sample(false);
    schedule();
  }

  function tick(now) {
    frame = 0;
    const delta = Math.min(.06, (now - last) / 1000);
    last = now;
    props.clock += delta;
    if(writing<1.3){
      writing=trace.progress<1?trace.progress:Math.max(writing+delta/1.78,1);
      for(let i=Math.floor(23*writing);i<24;i++){
        ribbon[i*2]=trace.x;
        ribbon[i*2+1]=trace.y;
      }
    }
    props.progress = motion.matches ? 1 : Math.min(1, (props.clock - start) / 1.3);
    pointer.heat += ((pointer.active ? 1 : 0) - pointer.heat) * (motion.matches ? 1 : 1 - Math.exp(-delta * 9));
    renderer.draw();
    if (!motion.matches) schedule();
  }
  function schedule() {
    if (!visible || frame || !renderer || document.hidden ) return;
    frame = requestAnimationFrame(tick);
  }
  function activate(show) {
    visible = show;
    pointer.active=false;
    pointer.heat=0;
    if (visible) {
      writing=trace.progress<1&&!motion.matches?0:2;
      last=0;
      start=-10;
      prepare();
      schedule();
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame=0;
    }
  }
  new ResizeObserver(() => { if (visible) prepare(); }).observe(section);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change',()=>{
    if(motion.matches){
      writing=2;
      pulse.start=-10;
    }
    schedule();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    renderer = null;
    frame = 0;
  });
  canvas.addEventListener('webglcontextrestored', prepare);

  function follow(event) {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.active = true;
    schedule();
  }
  canvas.addEventListener('pointermove', follow);
  canvas.addEventListener('pointerdown', event => {
    follow(event);
    if (!motion.matches) Object.assign(pulse, { x: pointer.x, y: pointer.y, start: props.clock });
  });
  function leave() { pointer.active = false; schedule(); }
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    writing=2;
    const previous = word;
    word = input.value.trim();
    if (!word || !sample(true)) {
      word = previous;
      input.setCustomValidity('请输入可见的文字');
      input.reportValidity();
      return;
    }
    input.value = word;
    input.blur();
    schedule();
  });

  $('.save').addEventListener('click', async () => {
    try {
      writing=2;
      props.progress=1;
      start=-10;
      pointer.heat=0;
      pulse.start=-10;
      const shot=compose(canvas.width,canvas.height);
      const pen=shot.getContext('2d');
      renderer.draw();
      pen.drawImage(canvas,0,0);
      await exportImage(shot, 'HUT-stardust');
      if(visible)announce('星光画面已生成');
    } catch {
      announce('生成失败，请重试');
    }
  });
  // Preload hidden glyphs as part of startup, out of the first user-initiated flight.
  prepare();
  if(props.gpu)renderer.draw();
  return activate;
}
